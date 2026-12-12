# Google Agenda — execução por subagentes

Roteiro da sessão que implementa `google-agenda`. Fontes: `.specs/features/google-agenda/{spec,design,tasks}.md` e
AD-373 a AD-375. Escrito em 2026-12-11.

## Roteiro do orquestrador

1. `git checkout main && git pull --ff-only`. Leia `AGENTS.md`, o `design.md` e o `tasks.md` inteiros, e
   `docs/features/google-agenda/feature.md`. As perguntas da spec já estão respondidas: não pergunte de novo.
2. **Onda 1**: dispare os subagentes A (T1) e B (T2) na mesma mensagem (só o A usa o banco de teste). Quando os dois terminarem: leia o diff,
   rode `pnpm run check`, corrija o que faltar e commite T1 e T2 em separado (`git add` por arquivo).
3. **Onda 2**: dispare C (T3), D (T4) e E (T5) na mesma mensagem. Ao fim: diff, `pnpm run check` (é aqui que
   `integration` e `e2e` rodam pela primeira vez; falhou, devolva ao subagente dono com `SendMessage` ou corrija),
   `(cd apps/web && pnpm run build)`, commits T3, T4 e T5 em separado.
4. **Onda 3**: T6 (um subagente revisor lê `git diff <commit antes da T1>..HEAD` contra o `design.md` e as regras;
   você confere a tela no navegador) e T7 (registro, skill `fielddesk-docs`). `git push origin main`.
5. Pare na T8: ela depende do usuário. Diga o que ele precisa fazer (lista "Depende do usuário" do `tasks.md`).

Regras da sessão:

- Subagente **não commita, não faz push, não roda `pnpm install`** (só o B) e não toca arquivo fora da lista dele. Se
  precisar de algo fora, para e relata.
- Na mesma onda os subagentes dividem a árvore de trabalho: cada um roda só os testes do seu escopo. O `tsc` de todo
  o repo pode falhar por arquivo de outro subagente ainda pela metade; o gate completo é seu, no fim da onda.
- Commits sem `Co-Authored-By` nem menção a LLM (skill `fielddesk-commit-standards`). O PDF solto em
  `.specs/features/intimacoes-djen/` não é desta tarefa: não adicione.
- Nenhum segredo em código, log, teste ou documento. Os testes usam client falso; nenhuma chamada real ao Google.
- Context7 para dúvida de biblioteca (TanStack Router, Mongoose). Se falhar, siga a skill `fielddesk-mcp`.
- Divergiu do design? Não reescreva o design: anote no "Histórico" do `feature.md` e, se for decisão, AD nova.

## Texto comum a todo subagente (cole antes do texto de cada um)

```text
Você implementa uma parte da feature google-agenda do Field Desk, direto na árvore de trabalho da main, ao lado de
outros subagentes que mexem em outros arquivos.

Antes de escrever: leia AGENTS.md, .specs/features/google-agenda/design.md inteiro e a sua task em
.specs/features/google-agenda/tasks.md. Leia também o CLAUDE.md do app que você vai tocar.

Regras:
- Mexa só nos arquivos da sua lista. Precisa de outro? Pare e relate, não edite.
- Não commite, não faça push, não rode pnpm install, não mude o lockfile.
- Código e nomes em inglês; texto de tela em pt-BR por t(); erro da API é chave de API_MESSAGE_KEYS.
- Faça direto e simples, no padrão dos arquivos vizinhos. Sem helper, camada ou abstração nova além do design.
  Estrutura que ficou obsoleta é apagada, sem reexport nem código comentado.
- Nenhum segredo em código, log ou teste. Nenhuma chamada real ao Google: use fetch ou client falso.
- Rode o gate da sua task e corrija até passar. Erro de tipo em arquivo que não é seu: relate, não conserte.

Relatório final: arquivos criados e alterados, o que o gate mostrou, o que divergiu do design e por quê, e o que
ficou pendente.
```

## Subagente A — T1, contrato, banco e fila

```text
[texto comum]

Sua task: T1. Arquivos seus: packages/contracts/** , packages/db/** (menos workerReads.ts),
apps/worker/src/queue/queue.ts e os arquivos do worker que importam `enqueue` (só a troca do import),
apps/api/src/config/env.config.ts, apps/worker/src/config/env.config.ts, os .env de exemplo, RUN_BOOK.md e, em
apps/web/src/lib/helpers/translate.helper.ts, só as três chaves de erro novas.

Pontos de atenção:
- calendarEventId(kind, id) devolve `appointment<id>` ou `deadline<id>`; teste que o resultado só tem a–v e 0–9.
- externalCalendarItems reproduz exatamente o título, a descrição e o local que apps/api/src/modules/agenda/
  feed.service.ts monta hoje (TYPE_LABEL e description), como lista neutra. Não altere o feed.service.ts: outro
  subagente troca depois. Receba os dados já carregados; a função é pura.
- CalendarLink: campos e índices da seção 3 do design. O índice único em User é parcial (status active ou
  disconnected, com $in: MongoDB 6 ou mais novo). Teste de integração: segundo vínculo vivo da mesma pessoa falha; um unlinking ao lado de um active
  passa.
- enqueueWorkerJob: mesma assinatura e mesmo comportamento do enqueue atual (duplicate key devolve false). Mova,
  não copie; troque todos os imports do worker; confira os testes do worker.
- Env: as três variáveis são opcionais (optionalSecret). Não valide o tamanho da chave no env: o crypto.helper já
  valida no uso.

Gate: pnpm vitest run packages/contracts packages/db apps/worker && pnpm -r exec tsc --noEmit
```

## Subagente B — T2, client do Google

```text
[texto comum]

Sua task: T2. Arquivos seus: packages/google-calendar/** (novo), a linha de dependência em apps/api/package.json e
apps/worker/package.json, pnpm-lock.yaml (você é o único que roda pnpm install) e docs/partners.md.

Molde: packages/datajud (package.json, index.ts, client.ts, classes de erro, teste com fetch falso). Interface: a da
seção 4 do design. Endereços: https://accounts.google.com/o/oauth2/v2/auth, https://oauth2.googleapis.com/token,
https://oauth2.googleapis.com/revoke, https://www.googleapis.com/calendar/v3. Confira parâmetros e corpos na
documentação atual (Context7: /websites/developers_google_workspace_calendar_api_v3_reference) antes de escrever.

Pontos de atenção:
- authorizationUrl: response_type=code, access_type=offline, prompt=consent, include_granted_scopes fora, escopos
  `https://www.googleapis.com/auth/calendar.app.created openid email`.
- exchangeCode: lê sub e email do payload do id_token (veio direto do Google por TLS: decodificar basta, sem
  validar assinatura). Sem refresh_token na resposta é erro.
- upsertEvent: os quatro caminhos da seção 4 (known → PUT, 404 → POST; novo → POST, 409 → PUT), corpo sempre com
  status confirmed. deleteEvent: 404 e 410 são sucesso.
- Classes de erro: invalid_grant → GoogleAuthError; 404 de calendário → GoogleNotFoundError; tempo esgotado, 429,
  5xx e 403 com reason rateLimitExceeded ou userRateLimitExceeded → GoogleRetryableError.
- Confira na documentação do OAuth do Google os três itens "A conferir" da seção 2 do design (id_token com sub
  e email, alcance da revogação) e diga no relatório o que achou.
- Tempo limite por chamada (AbortSignal.timeout). Nenhuma mensagem de erro carrega token, código ou segredo.

Gate: pnpm vitest run packages/google-calendar
```

## Subagente C — T3, API

```text
[texto comum]

Sua task: T3. A T1 e a T2 já estão commitadas. Arquivos seus: apps/api/** (menos config/env.config.ts, já pronto),
tests/structural/module-boundary.structural.test.ts e apps/api/CLAUDE.md. Leia apps/api/CLAUDE.md inteiro e a skill
fielddesk-permissions antes.

Pontos de atenção:
- Camadas no padrão AD-284; o model CalendarLink só no calendar-link.repository.ts. Rotas novas antes de `/:id` no
  appointment.router.ts, todas com validToken, tenantAssignmentCheck e can('agenda', 'view').
- Client do Google como provider opcional do buildApp (veja como geocoder e mail entram em AgendaRouterDeps). Sem
  ele ou sem SECRET_ENC_KEY: GET devolve available false e as outras rotas respondem calendar_link_not_configured.
- state: JWT com SESSION_JWT_SECRET, purpose calendar_link, id da sessão, 10 minutos. Veja em
  middlewares/authentication.middleware.ts o que identifica a sessão no request.
- Gravar o vínculo: os três casos da seção 5 (sem vínculo, mesma conta, outra conta).
- requestSync grava pendingSince = agora em todos os vínculos active, nunca propaga erro e não atrasa a
  resposta: falha vira log JSON, como os handlers do event bus.
  dedupeKey e runAt do job: seção 3 do design. Chamadas: tabela "Quando pedir envio".
- feed.service.ts passa a usar externalCalendarItems; apague TYPE_LABEL e description dali. O esperado de
  feed.service.unit.test.ts não muda.
- A resposta de GET nunca traz credencial, calendarId nem o mapa sent.
- Testes: service (state inválido, vencido, de outra sessão; mesma conta × outra conta; requestSync com erro não
  quebra createAppointment) e e2e das rotas com client falso injetado.

Gate: pnpm vitest run --project unit --project structural apps/api tests/structural
Escreva os testes int e e2e, mas não rode: o banco de teste é um só e outro subagente trabalha ao mesmo tempo. O
orquestrador roda e devolve a falha.
```

## Subagente D — T4, worker

```text
[texto comum]

Sua task: T4. A T1 e a T2 já estão commitadas. Arquivos seus: apps/worker/** (menos config/env.config.ts e
queue/queue.ts, já prontos) e packages/db/src/workerReads.ts (com o teste dele).

Pontos de atenção:
- Os passos do job calendar_link_sync, da limpeza e da varredura estão na seção 6 do design; siga a ordem,
  inclusive a vez do vínculo (lockedUntil) e a regra de não revogar com outro vínculo vivo do mesmo googleSub.
- Conjunto desejado: espelhe apps/api/src/modules/agenda/feed.service.ts (generateFeed): compromissos da janela não
  cancelados e os mesmos prazos pendentes que notificationService.listPending devolve; resumo do serviço com rótulo
  e partes. Texto por externalCalendarItems (@fielddesk/contracts); id por calendarEventId.
- Hash: SHA-256 do JSON do corpo enviado. Grave sent.<id> a cada evento, para a repetição não reenviar.
- Sem diferença e com calendário: não renova token nem chama o Google.
- Link no fim da descrição: confira em apps/web/src/routes/_private/agenda/index.tsx quais parâmetros de busca
  existem (appointmentId, date) e use os que abrem o item; sem parâmetro, só /agenda.
- Sem client ou sem chave: os handlers terminam sem fazer nada. Decifre a credencial só dentro do job.
- scheduler.ts: calendar_link_sweep de hora em hora, dedupeKey com a janela, no padrão dos outros.
- Teste de integração com client falso: primeira carga; repetir não duplica; mudança regrava só o item; exclusão e
  cancelamento apagam; invalid_grant e calendário inexistente desconectam; limpeza apaga calendário, revoga e some
  com o documento; pessoa desativada cai na limpeza; escritório fechado não envia; falha temporária no meio preserva
  o sent.

Gate: pnpm vitest run --project unit apps/worker packages/db
Escreva o teste int, mas não rode: o banco de teste é um só e outro subagente trabalha ao mesmo tempo. O
orquestrador roda e devolve a falha.
```

## Subagente E — T5, web

```text
[texto comum]

Sua task: T5 (vínculo, depois rodapé e privacidade). A T1 e a T2 já estão commitadas; a API (T3) está sendo escrita em paralelo: use as rotas
e a forma da resposta do design (seção 5) e de packages/contracts/src/schemas/calendar-link.schema.ts. Arquivos
seus: apps/web/**. Antes de escrever, carregue as skills fielddesk-web-standards e fielddesk-item-typography e leia
apps/web/CLAUDE.md.

Pontos de atenção:
- Página de retorno em apps/web/src/routes/_private/agenda/google/index.tsx: o código do Google só troca uma vez.
  Garanta uma chamada só mesmo com o efeito duplo do modo estrito. Três estados finais (seção 7 do design).
- Um componente do vínculo (apps/web/src/components/calendar-link-actions.tsx) usado em /account e no menu "…" de
  /agenda. Vincular: pede a URL à API e navega para ela (window.location.assign).
- Desvincular com ConfirmDialog dizendo que o calendário "Field Desk" some do Google.
- available false: nada do Google aparece.
- Chaves de tradução: procure antes no dicionário; chave nova é genérica. "Google Agenda" é nome do destino.
- Rodapé do appointment-detail.tsx igual ao do apps/web/src/components/notification-dialog.tsx; "Abrir no
  Google Agenda" é link em aba nova, só com vínculo active e URL devolvida pela API; vale nos dois diálogos.
- Política de privacidade: um parágrafo curto, no tom dos vizinhos (o que é enviado, que nada é lido do Google,
  como desvincular).
- Testes: página de retorno (três estados, uma chamada), rodapé do compromisso, seção de /account.

Gate: pnpm vitest run --project unit apps/web && (cd apps/web && pnpm run build)
```

## Subagente revisor — T6

```text
Revise o diff da feature google-agenda do Field Desk: git diff <commit antes da T1>..HEAD. Só leitura.

Leia antes: AGENTS.md, .specs/features/google-agenda/design.md, apps/api/CLAUDE.md, apps/web/CLAUDE.md.

Procure, nesta ordem: (1) credencial, token ou código do Google em log, resposta da API, erro ou teste; (2) caminho
de gravação de compromisso ou prazo que não chama requestSync; (3) requestSync capaz de quebrar ou atrasar a ação da
pessoa; (4) rota do vínculo sem permissão ou que aceita escritório vindo do navegador; (5) passos do job fora da
ordem do design, reenvio que duplica, limpeza que deixa credencial no banco; (6) regra do repo quebrada: nome em
português no código, texto de tela sem t(), erro como texto pronto, estrutura antiga ao lado da nova, helper ou
camada além do design.

Devolva uma lista ordenada por gravidade, com arquivo e linha, o cenário que falha e a correção sugerida. Sem achado
num item, diga que conferiu.
```
