# Google Agenda na agenda — Design

Base: `.specs/features/google-agenda/spec.md` (GAG-01 a GAG-06, padrões das perguntas 1 a 12 aceitos em 2026-12-11).
Decisões novas: AD-373 a AD-375 (`.specs/STATE.md`). Escrito em 2026-12-11, sem código. Execução: `tasks.md`.

## 1. Overview

A agenda do Field Desk é a origem; o calendário "Field Desk" no Google de cada pessoa vinculada é uma cópia que o
`apps/worker` mantém por **reconciliação**: a cada mudança na agenda do escritório, a API marca os vínculos do
escritório e enfileira um job por vínculo; o job monta o conjunto que deveria estar no Google (o mesmo do link iCal),
compara com o que já enviou e grava só a diferença.

```
tela ──► API agenda (cria/edita/exclui compromisso, troca prazos)
              │  calendarLinkService.requestSync(tenantId)
              ▼
        CalendarLink.pendingSince + WorkerJob calendar_link_sync
              ▼
        worker: desejado (banco) × enviado (CalendarLink.sent) ──► Google Calendar API
```

Uma regra só cobre a primeira carga, a mudança, a exclusão, a repetição depois de falha e a janela de datas que anda
com o tempo. Não há evento de domínio novo nem job por tipo de operação (AD-373).

## 2. Fatos conferidos do Google (2026-12-11, referência da Calendar API v3)

| Fato | Consequência |
| --- | --- |
| O `id` do evento pode ser escolhido pelo cliente: só `a`–`v` e `0`–`9`, de 5 a 1024 caracteres, único por calendário | O id é derivado do item: `appointment<ObjectId>` e `deadline<ObjectId>` (o hex do ObjectId e os dois prefixos cabem no alfabeto). Sem mapa de ids |
| Evento apagado continua existindo como `status: cancelled` e o campo `status` é gravável | Regravar um id já apagado é um `update` com `status: confirmed`. O envio é tolerante (seção 6) e a task de validação com o Google real confirma |
| Apagar evento já apagado responde 410 | 404 e 410 ao apagar contam como feito |
| `calendar.app.created` autoriza `calendars.insert`, `calendars.delete`, `events.insert/update/delete/get` | Um escopo de calendário só |
| `rateLimitExceeded` vem como 403 ou 429; pede espera crescente | O job falha e a fila repete com a espera que já tem |

**A conferir** (não saiu de consulta à documentação nesta sessão; o subagente B confere na documentação do OAuth do
Google e a validação com a conta real confirma):

- Com só o escopo de calendário a resposta da troca não identifica a conta; com `openid` e `email` vem um `id_token`
  com `sub` e `email` (base da AD-374, confirmada pelo usuário em 2026-12-12).
- Revogar a credencial de renovação derruba toda a autorização daquela conta do Google para o Field Desk.
- A classificação de cada escopo no Console (prompt 2).
- O `update` com `status: confirmed` restaura um evento apagado. Se não restaurar, a saída é guardar no `sent` um
  sufixo de versão do id (ex.: `appointment<id>v2`).

## 3. Data Model

### `CalendarLink` (`packages/db/src/models/calendar-link.model.ts`, dono: módulo `agenda`)

Termo novo no glossário: Vínculo de calendário, `CalendarLink`.

| Campo | Tipo | Nota |
| --- | --- | --- |
| `Tenant`, `User` | ObjectId | O vínculo é da pessoa (AD-010: sempre da sessão) |
| `googleSub` | string | Identificador da conta do Google (`sub` do `id_token`); compara conta na troca de vínculo |
| `googleEmail` | string | Só para mostrar na tela |
| `refreshToken` | `EncryptedSecret` | Cifrado com `packages/db/src/crypto.helper.ts` e a chave `SECRET_ENC_KEY` |
| `calendarId` | string, opcional | Preenchido quando o worker cria o calendário |
| `status` | `active` \| `disconnected` \| `unlinking` | `CALENDAR_LINK_STATUS` no contrato |
| `sent` | mapa `eventId → { hash, htmlLink }` | O que já está no Google; `hash` é o SHA-256 do corpo enviado |
| `pendingSince` | Date, opcional | Há mudança ainda não enviada (GAG-03 AC-04) |
| `lastSyncAt` | Date, opcional | Último envio que terminou (GAG-01 AC-05) |
| `lockedUntil` | Date, opcional | Um envio por vínculo de cada vez (seção 6) |

Índices: `{ Tenant: 1, status: 1 }`; `{ googleSub: 1 }`; único e parcial em `{ User: 1 }` para `status` em
`active`/`disconnected` (um vínculo vivo por pessoa; os `unlinking` são restos à espera da limpeza). O filtro parcial
usa `$in`, aceito a partir do MongoDB 6 (o local é o 8; conferir a versão do Atlas de produção antes do deploy).

O `sent` fica dentro do documento: a janela (60 dias atrás, 365 à frente) limita o tamanho a poucas centenas de itens
por escritório, e cada item gravado é um `$set` de uma chave.

### Fila

`enqueue` sai de `apps/worker/src/queue/queue.ts` e passa para `packages/db/src/workerQueue.ts` (`enqueueWorkerJob`),
porque a API passa a enfileirar. O worker importa do `@fielddesk/db`; a função antiga é apagada, sem reexport. Função
sem model exposto: qualquer módulo importa (regra dos helpers sem dono de `apps/api/CLAUDE.md`).

`dedupeKey` é único para sempre (o índice não olha o status e o job pronto só sai em 30 dias), então a chave do job de
envio leva o instante: `calendar_link_sync:<linkId>:<balde de 10 s>`, com `runAt` no fim do balde. Várias mudanças no
mesmo balde viram um job; uma mudança depois do balde cria outro. Prioridade 1 (a mais alta da fila).

### Variáveis de ambiente (API e worker, todas opcionais)

`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SECRET_ENC_KEY` (32 bytes em base64; `openssl rand -base64 32`; a mesma
nos dois serviços). Sem as três, a API responde `available: false` e a tela não mostra o vínculo; o worker termina os
jobs sem fazer nada (como o Datajud sem chave). A mensagem de erro do `crypto.helper.ts` deixa de citar
`CHANNEL_ENC_KEY`.

## 4. Pacote `packages/google-calendar` (`@fielddesk/google-calendar`)

Molde do `packages/datajud`: `fetch` puro, sem SDK, `fetch` injetável para teste. Usado pela API (troca do código) e
pelo worker (o resto).

```ts
createGoogleCalendarClient({ clientId, clientSecret, fetch? }) => {
  authorizationUrl({ redirectUri, state }): string            // access_type=offline, prompt=consent, escopos da AD-374
  exchangeCode({ code, redirectUri }): Promise<{ refreshToken, sub, email }>   // lê sub e email do id_token
  refreshAccessToken(refreshToken): Promise<string>
  revoke(refreshToken): Promise<void>
  createCalendar(accessToken, { summary, timeZone }): Promise<string>           // devolve o calendarId
  deleteCalendar(accessToken, calendarId): Promise<void>
  upsertEvent(accessToken, calendarId, event, known: boolean): Promise<{ htmlLink }>
  deleteEvent(accessToken, calendarId, eventId): Promise<void>
}
```

Erros com classe própria do pacote, como no Datajud: `GoogleAuthError` (`invalid_grant`: a permissão foi tirada),
`GoogleNotFoundError` (calendário inexistente), `GoogleRetryableError` (tempo esgotado, 429, 403 de limite, 5xx) e
`GoogleError` (o resto). Nenhum log leva token nem código.

`upsertEvent`: com `known` faz `PUT events/<id>`; 404 cai para `POST events`. Sem `known` faz `POST`; 409 cai para
`PUT`. O corpo leva sempre `status: 'confirmed'`. 404 no `POST` é calendário inexistente (`GoogleNotFoundError`).

## 5. API (`apps/api/src/modules/agenda/calendar-link.*`)

Camadas no padrão AD-284: `calendar-link.{controller,service,repository,schema}.ts`, rotas no
`appointment.router.ts` (mesmo prefixo `/agenda`), **antes** de `/:id`. O client do Google é provider injetado em
`buildApp` (`deps.googleCalendar`, opcional), como `geocoder` e `mail`. `CalendarLink` entra na coluna do `agenda` em
`DB_OWNERSHIP` (`tests/structural/module-boundary.structural.test.ts`) e em `apps/api/CLAUDE.md`.

| Rota | Permissão | Faz |
| --- | --- | --- |
| `GET /agenda/calendar-link` | `agenda` `view` | `{ available, link?: { googleEmail, status, lastSyncAt?, pending } }`; `unlinking` conta como sem vínculo |
| `POST /agenda/calendar-link/authorization` | `agenda` `view` | `{ url }` da tela de permissão do Google |
| `POST /agenda/calendar-link` | `agenda` `view` | corpo `{ code, state }`; troca o código, grava o vínculo, enfileira a primeira carga; devolve o mesmo do `GET` |
| `DELETE /agenda/calendar-link` | `agenda` `view` | marca `unlinking` e enfileira a limpeza; 204 |
| `GET /agenda/calendar-link/event-url?kind=&id=` | `agenda` `view` | `{ url? }`: o `htmlLink` do `sent` daquele item, para "Abrir no Google Agenda" |

Schemas de entrada no `calendar-link.schema.ts` e no `apiSchemaRegistry`; forma da resposta em
`packages/contracts/src/schemas/calendar-link.schema.ts` (`CALENDAR_LINK_STATUS`, `calendarLinkStatusSchema`,
`calendarEventId(kind, id)`), compartilhada com o web e o worker.

### Pedido de vínculo (GAG-01 AC-04)

O `state` é um JWT assinado com `SESSION_JWT_SECRET` (biblioteca que a API já usa), com `{ purpose: 'calendar_link',
session: <id da sessão> }` e validade de 10 minutos. Na volta, a API confere assinatura, validade e se a sessão do
`state` é a que está fazendo o pedido. Sem coleção nova: o uso único vem do próprio código do Google, que só troca uma
vez. `redirect_uri` é `${CORS_ORIGIN}/agenda/google`, o mesmo valor na ida e na troca.

Erros (chaves novas em `API_MESSAGE_KEYS` e no dicionário): `calendar_link_not_configured` (503),
`calendar_link_state_invalid` (400: sem pedido, vencido ou de outra sessão), `calendar_link_failed` (502: o Google
recusou a troca ou não devolveu credencial de renovação).

### Gravar o vínculo (GAG-01 AC-06)

- Sem vínculo vivo: cria `active`.
- Vínculo vivo da **mesma** conta (`googleSub`): atualiza a credencial e volta a `active`, mantendo `calendarId` e
  `sent` (é o "Vincular de novo" depois de desconectado).
- Vínculo vivo de **outra** conta: o antigo vira `unlinking` (limpeza pelo worker) e nasce um novo.

Depois, `pendingSince = agora` e um job `calendar_link_sync`.

### Quando pedir envio

`calendarLinkService.requestSync(tenantId)`: lista os vínculos `active` do escritório (consulta indexada; sem
vínculo, termina), grava `pendingSince = agora` em todos e enfileira um job por vínculo. Nunca propaga erro: falha vira log
(GAG-03 AC-04). Chamado, depois da gravação, em:

| Onde | Cobre |
| --- | --- |
| `appointment.service.ts`: `createAppointment`, `updateAppointment`, `deleteAppointment`, `saveCaseInspection`, `unlinkCase` | Tela da agenda, Logística, data da perícia do serviço, serviço excluído |
| `events/subscribers/agenda.subscriber.ts`: depois de `syncOrigin` (origem diferente de lançamento) e no `case:deleted` | Prazos (criar, mudar, resolver, excluir, sugestão aprovada) e os prazos do serviço excluído |

Mesmo módulo, chamada direta: a AD-039 pede evento só entre módulos. Mudança que altera só o texto do evento (número
do processo, nome das partes) chega no próximo envio ou na varredura de hora em hora.

`user:deleted` (subscriber da agenda): o vínculo da pessoa vira `unlinking` e a limpeza é enfileirada (GAG-04 AC-03).
Pessoa desativada: o worker confere a pessoa a cada envio (seção 6).

### Texto do evento, igual ao do iCal

`TYPE_LABEL` e `description` saem de `feed.service.ts` para uma função pura em
`packages/contracts/src/schemas/calendar-entry.schema.ts`: `externalCalendarItems({ appointments, deadlines,
summaries })`, que devolve a lista neutra `{ key, title, description, location?, start/end | day, done }`.
`buildIcs` passa a montar o `VEVENT` a partir dela (saída idêntica, os testes atuais continuam passando) e o worker
monta o evento do Google. A estrutura antiga no feed é apagada.

## 6. Worker (`apps/worker/src/jobs/calendar-link.ts`)

Recebe o client do Google e a chave de cifra em `buildHandlers` (opcionais). As leituras do conjunto desejado entram em
`packages/db/src/workerReads.ts`, espelhando o feed: compromissos da janela (60 dias atrás, 365 à frente) que não
estão cancelados, prazos pendentes e o resumo dos serviços (rótulo e partes).

### `calendar_link_sync` `{ linkId }`

0. Toma a vez do vínculo: `findOneAndUpdate` que só passa com `lockedUntil` ausente ou vencido e grava 10 minutos à
   frente. Não passou: outro envio do mesmo vínculo está rodando; termina (o que está rodando cuida do resto no passo
   8). No fim, com sucesso ou erro, solta a vez.
1. Vínculo não existe: fim. `unlinking`: **limpeza**. `disconnected`: fim.
2. Pessoa excluída, desativada ou sem papel: **limpeza**. Escritório fechado (`isTenantOpen`): fim, fica pendente.
3. Guarda o `pendingSince` lido. Monta o desejado e o hash de cada corpo; compara com `sent`.
4. Nada a fazer e já existe calendário: grava `lastSyncAt`, limpa `pendingSince` e termina sem chamar o Google.
5. Renova o token de acesso. `GoogleAuthError`: `status = disconnected`, fim.
6. Sem `calendarId`: cria o calendário "Field Desk" (fuso `America/Sao_Paulo`), grava o id e zera o `sent`.
7. Para cada item novo ou mudado, `upsertEvent` e grava `sent.<id>`; para cada id do `sent` fora do desejado,
   `deleteEvent` e tira do `sent`. `GoogleNotFoundError`: `status = disconnected`, fim (GAG-03 AC-05).
   `GoogleRetryableError`: propaga, a fila repete; o que já foi gravado no `sent` não é reenviado (GAG-02 AC-03).
8. Grava `lastSyncAt` e limpa `pendingSince` só se ainda for o valor lido no passo 3. Se mudou (houve gravação
   durante o envio), enfileira outro `calendar_link_sync`.

Corpo do evento: compromisso com `start`/`end` em `dateTime`; prazo de dia inteiro (`date`, fim no dia seguinte,
`transparency: 'transparent'`). `summary`, `location` e `description` vêm de `externalCalendarItems`; a descrição do
Google ganha no fim "Altere no Field Desk: <link>" (`${APP_URL}/agenda`, com o parâmetro que abre o item quando ele
existir na rota). `reminders: { useDefault: true }` (pergunta 12).

### Limpeza (desvincular)

Renova o token, apaga o calendário (404 conta como feito), revoga a credencial e apaga o documento do vínculo.
Credencial já inválida: só apaga o documento. **Não revoga** se existir outro vínculo vivo com o mesmo `googleSub`
(a pessoa desvinculou e vinculou a mesma conta antes de a limpeza rodar, ou duas pessoas usam a mesma conta): a
revogação derrubaria a autorização do vínculo vivo. Falha temporária do Google: a fila repete; enquanto isso a tela já
mostra a pessoa como sem vínculo. A troca para a **mesma** conta com o vínculo ainda vivo atualiza o documento em vez
de limpar (seção 5).

### `calendar_link_sweep` (agendador, de hora em hora, `dedupeKey` com a janela)

Enfileira um `calendar_link_sync` para cada vínculo `active` ou `unlinking`. Cobre: envio que esgotou as tentativas,
janela de datas que andou, texto que mudou sem passar pela agenda, pessoa desativada e limpeza que falhou. Vínculo sem
diferença não chama o Google (passo 4).

### Prazo de 1 minuto (GAG-03 AC-01)

Balde de 10 s + leitura da fila (`WORKER_POLL_MS`, 1 s) + o envio. O que pode atrasar é um job longo na frente: na
Railway o worker roda com `WORKER_DJEN=skip` (AD-328), então a leitura de horas do DJEN não está nele; sobra o lote do
Datajud da madrugada, que pode segurar um envio feito naquela hora até o lote terminar (trade-off aceito: o worker
segue com `WORKER_CONCURRENCY=1`, que mantém a varredura de lembretes e o e-mail diário em ordem). Garantia no resto do
dia: prioridade 1, a mais alta da fila.

## 7. Web (`apps/web`)

- `apps/web/src/query/calendar-link.ts`: estado, pedir a URL, concluir, desvincular, URL do evento.
- `apps/web/src/routes/_private/agenda/google/index.tsx` (GAG-01 AC-03): lê `code`, `state` e `error` da URL, chama
  `POST /agenda/calendar-link` **uma vez** (o código do Google só troca uma vez; proteger do efeito duplo do modo
  estrito) e mostra andamento, vinculado (e-mail e "Ir para a agenda"), recusado (`error=access_denied`) ou erro,
  os dois últimos com "Tentar de novo". Página `Card asPage`, textos por `t()`.
- Um componente só para o vínculo, usado nos dois lugares: `apps/web/src/components/calendar-link-actions.tsx`
  (vincular, ou conta + último envio + envio pendente + desvincular com `ConfirmDialog`).
  - `/account`: `account-calendar-feed.tsx` mostra primeiro o Google e depois o link iCal, apresentado como o caminho
    para Outlook e Apple (GAG-06).
  - `/agenda`: itens no menu "…", abaixo do filtro de tipo (GAG-01 AC-01, GAG-04 AC-01).
- Desconectado (AD-375): faixa de aviso no topo de `/agenda` e na seção de `/account`, com "Vincular de novo".
- Rodapé do compromisso (`appointment-detail.tsx`) no padrão do `notification-dialog.tsx`: "Remover" à esquerda;
  `ButtonGroup` com "Cancelar compromisso" e "Editar"; "Marcar como concluído" fora (GAG-05 AC-01). Com vínculo
  `active` e URL do evento, o grupo ganha "Abrir no Google Agenda" (link em aba nova); o diálogo do prazo ganha o
  mesmo botão no grupo dele (AC-02). `flex-wrap` no celular (AC-03).
- `available: false`: nada do Google aparece; a seção de `/account` fica como hoje.
- Política de privacidade (`apps/web/src/routes/_public/privacy/index.tsx`): parágrafo do Google Agenda (o que é
  enviado, que nada é lido do Google, como desvincular). Exigência da verificação do Google.
- "Google Agenda" em tela é nome do destino, não crédito; o parceiro entra em `docs/partners.md`.

## 8. Requirement Mapping

| Requisito | Onde |
| --- | --- |
| GAG-01 | Seções 5 (rotas, `state`, gravar o vínculo) e 7 (página de retorno, componente do vínculo) |
| GAG-02 | Seção 6, passos 3 a 8; texto na seção 5 |
| GAG-03 | `requestSync` (seção 5), job e varredura (seção 6), faixa de desconectado (seção 7) |
| GAG-04 | `DELETE`, `user:deleted`, limpeza (seções 5 e 6) |
| GAG-05, GAG-06 | Seção 7 |

## 9. Divergências da spec (registradas no "Histórico" do `feature.md`)

| Spec | Design | Motivo |
| --- | --- | --- |
| A tela de permissão pede só o calendário do app | Pede também `openid` e `email` (AD-374) | Sem eles não há como mostrar o e-mail da conta (AC-03, AC-05) nem saber se o novo vínculo é da mesma conta |
| Desconectado gera aviso na Central (GAG-03 AC-05) | Faixa em `/agenda` e em `/account` (AD-375, confirmada pelo usuário em 2026-12-12) | Aviso da Central é do escritório inteiro (`readBy`, AD-263); aviso de uma pessoa só pediria destinatário na Central, no e-mail diário e no push |
| "Um assinante de eventos enfileira" | Chamada direta dentro do módulo `agenda` (AD-373) | Quem muda e quem envia estão no mesmo módulo |

## 10. Testing

| Camada | Teste | Google |
| --- | --- | --- |
| `packages/google-calendar` | `client.unit.test.ts`: URL de autorização, troca, renovação, `upsertEvent` nos quatro caminhos, classes de erro | `fetch` falso |
| `packages/contracts` | `externalCalendarItems`, `calendarEventId` (alfabeto e tamanho) | — |
| `packages/db` | `calendar-link.model.int.test.ts` (índice único parcial), `workerQueue` | — |
| `apps/api` | `calendar-link.service.unit.test.ts` (`state`, mesma conta × outra conta, `requestSync` não propaga erro); `calendar-link.router.e2e.test.ts` (rotas, permissão, `available: false`); `feed.service.unit.test.ts` sem mudança de saída | client falso injetado |
| `apps/worker` | `calendar-link.int.test.ts`: dois envios do mesmo vínculo ao mesmo tempo (um só cria calendário), limpeza com outro vínculo vivo da mesma conta (não revoga), primeira carga, repetição sem duplicar, mudança, exclusão, cancelado sai, desconectado, limpeza, pessoa desativada, escritório fechado | client falso |
| `apps/web` | página de retorno (três estados, uma chamada só), rodapé do compromisso, seção de `/account` | API simulada |
| Manual, com o cliente OAuth real | vincular, primeira carga, criar/editar/cancelar/reativar/excluir, desvincular, tirar a permissão no Google | real (task final, depende do usuário) |

Banco de teste: `integration` e `e2e` usam um banco só (`RUN_BOOK.md`, "Banco de dados"), limpo a cada rodada. Dois
subagentes não rodam esses projetos ao mesmo tempo: na onda paralela cada um roda `unit` e `structural`, e o
orquestrador roda `integration` e `e2e` em série no fim.
