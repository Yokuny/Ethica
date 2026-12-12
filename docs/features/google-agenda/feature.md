---
feature: Google Agenda na agenda
slug: google-agenda
descricao: A pessoa vincula a conta do Google e os compromissos e prazos do escritório chegam ao Google Agenda dela na hora
data: 2026-12-12
status: parcial
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db, packages/google-calendar]
decisoes: [AD-010, AD-039, AD-137, AD-169, AD-267, AD-373, AD-374, AD-375, AD-376]
spec: [.specs/features/google-agenda]
---

# Google Agenda na agenda

**Status**: parcial · **Atualizado**: 2026-12-12 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`, `packages/google-calendar`

> Documento vivo. A intenção está em `.specs/features/google-agenda/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='google-agenda'`.

## O que foi feito

- Vincular a conta do Google em `/account` (antes do link iCal, que fica como o caminho para Outlook e Apple) e no menu "…" de `/agenda`; a volta do Google cai em `/agenda/google`, que troca o código uma vez só.
- O `apps/worker` mantém um calendário "Field Desk" na conta de cada pessoa vinculada com os compromissos e prazos do escritório (o mesmo conjunto do link iCal), enviando só a diferença.
- Desvincular apaga o calendário do Google e revoga a autorização; pessoa excluída, desativada ou sem a agenda na matriz de permissões cai na mesma limpeza.
- Vínculo desconectado (permissão tirada ou calendário apagado no Google) aparece como faixa em `/agenda` e em `/account`, com "Vincular de novo".
- Rodapé do compromisso no padrão do diálogo do prazo (`ButtonGroup`), com "Abrir no Google Agenda" nos dois diálogos quando o item já está no Google.
- Parágrafo do Google Agenda na política de privacidade.
- Tudo testado com o Google simulado; falta a validação com a conta real (T8).

## Por que

O link iCal de `/account` (`prazos-recebimentos`) leva a agenda ao Google com horas de atraso e pede uma configuração
escondida. O pedido de 2026-12-11 é vincular a conta do Google uma vez (em `/account` ou no menu "…" de `/agenda`) e
ter os compromissos e prazos no Google em instantes. Decidido com o usuário: só Field Desk → Google (o Google é cópia,
nada é lido de volta); a página de retorno do Google é `/agenda/google`; o rodapé do compromisso passa a agrupar as
ações secundárias num `ButtonGroup`, como o do prazo.

## Como

- **Vínculo**: model `CalendarLink` (`packages/db/src/models/calendar-link.model.ts`, dono: módulo `agenda`), um vivo por pessoa (índice único parcial, MongoDB 6 ou mais novo). A credencial de renovação fica cifrada com `SECRET_ENC_KEY` (`packages/db/src/crypto.helper.ts`).
- **Client do Google**: `packages/google-calendar/src/client.ts`, `fetch` puro no molde do `packages/datajud`, com classes de erro próprias. Pede o escopo `calendar.app.created` mais `openid` e o e-mail (AD-374); a troca recusa a resposta sem o escopo do calendário.
- **API**: `apps/api/src/modules/agenda/calendar-link.*` e as rotas em `appointment.router.ts`. O `state` do pedido é um JWT de 10 minutos preso ao hash do token da sessão. `calendarLinkService.requestSync` é chamado depois de toda gravação de compromisso (`appointment.service.ts`) e de prazo (`events/subscribers/agenda.subscriber.ts`), sem esperar e sem propagar erro (AD-373). Sem `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SECRET_ENC_KEY`, o `GET` devolve `available: false` e a tela não mostra nada do Google; desvincular funciona mesmo assim.
- **Worker**: `apps/worker/src/jobs/calendar-link.ts` (`calendar_link_sync` e a varredura `calendar_link_sweep`, de hora em hora). Texto do evento por `externalCalendarItems` (`packages/contracts/src/schemas/calendar-entry.schema.ts`), o mesmo do feed iCal; id do evento por `calendarEventId`. O `sent` guarda o hash de cada corpo enviado.
- **Fila**: `enqueueWorkerJob` saiu do worker para `packages/db/src/workerQueue.ts`, porque a API passou a enfileirar.
- **Web**: `apps/web/src/components/calendar-link-actions.tsx`, `apps/web/src/query/calendar-link.ts` e `apps/web/src/routes/_private/agenda/google/index.tsx`.

Não desfazer sem ler: o design diverge da spec em dois pontos. A tela de permissão do Google pede também `openid` e o
e-mail da conta, para mostrar de quem é o vínculo (AD-374); e o vínculo desconectado aparece como faixa na agenda e na
conta, não como aviso da Central, que é do escritório inteiro (AD-375).

Limitação aceita: se a criação do calendário estourar o tempo depois de o Google criá-lo, a repetição cria um segundo
calendário "Field Desk" (os eventos não duplicam, o id é fixo).

## Como testar

Testes: `packages/google-calendar/src/client.unit.test.ts`, `apps/api/src/modules/agenda/calendar-link.*.test.ts`,
`apps/worker/src/jobs/calendar-link.int.test.ts`, `packages/db/src/models/calendar-link.model.int.test.ts` e os testes
de `apps/web/src/routes/_private/agenda/google/` e `account-calendar-feed`. Evidências em
`.specs/features/google-agenda/validation.md`. Com a conta real: T8 do `tasks.md`.

## Pendências

- [x] 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 da spec.
- [ ] Usuário: rodar os prompts 1 a 5 de `.specs/features/google-agenda/google-cloud-prompts.md` na conta do Field Desk no Google (projeto, tela de consentimento, cliente OAuth, domínio) e trazer a classificação de cada permissão (três escopos, AD-374); o prompt 6 (publicar e verificar) só com o código em produção.
- [x] 2026-12-12 — Google Agenda citado na política de privacidade (`apps/web/src/routes/_public/privacy/index.tsx`).
- [x] 2026-12-11 — `design.md` e `tasks.md`.
- [x] 2026-12-12 — Usuário confirmou as duas divergências do design (AD-374 e AD-375).
- [x] 2026-12-12 — Agente: T1 a T7 do `tasks.md` (inclui `docs/partners.md` e o `packages/google-calendar` no mapa do `AGENTS.md`).
- [ ] Usuário: variáveis `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SECRET_ENC_KEY` no `.env` local e na API e no worker da Railway.
- [x] 2026-12-12 — Atlas de produção é MongoDB 8.0 (o índice parcial do `CalendarLink` pede 6 ou mais novo).
- [ ] Usuário: validação com a conta real (T8), incluindo se regravar um evento apagado o restaura (AD-373; se não restaurar, a saída do design é um sufixo de versão no id), se a página de retorno segue em "vinculado" depois de tirar o código da URL (o teste simula a navegação) e se vincular com o calendário desmarcado falha com a mensagem certa (depende de o Google devolver `scope` na troca).
- [ ] Usuário: confirmar a AD-376 (quem perde a agenda na matriz de permissões tem o calendário do Google apagado e a autorização revogada), decidida pelo agente na revisão.
- [ ] Agente: pular só o evento com 400 e desconectar no 401/403 (hoje qualquer erro definitivo pula o evento).
- [ ] Usuário: conferir na tela o rodapé do compromisso e do prazo em 360 px e no tema claro (no navegador do agente a emulação de celular derruba a sessão e a passkey não abre).

## Histórico

- 2026-12-12 — T1 a T7 implementadas pelo roteiro de subagentes, com o Google simulado. Divergências do design: o item neutro de `externalCalendarItems` leva também `kind` e `id`; o `state` leva o hash do token da sessão (o `TenantUser` não traz o id da sessão); calendário apagado no Google também zera `calendarId` e `sent`, para o "Vincular de novo" criar outro; o link da descrição abre o dia (`?date=`) e, no compromisso, o próprio item (`&appointmentId=`); a confirmação de desvincular fica no componente pai (o menu desmonta o filho). A revisão do diff trouxe: troca do código exige o escopo do calendário, limpeza que apaga a credencial mesmo com chave trocada ou erro definitivo, quem perde a agenda na matriz sai do Google (AD-376), evento recusado é pulado, desvincular sem o Google configurado e a página de retorno tira o código usado da URL. Os Dockerfiles copiam o pacote novo.
- 2026-12-12 — Usuário confirmou pedir o e-mail da conta na tela do Google (AD-374) e a faixa de desconectado na agenda e na conta (AD-375). Design ajustado: um envio por vínculo de cada vez, limpeza que não revoga com outro vínculo vivo da mesma conta, worker segue com uma tarefa por vez.
- 2026-12-11 — Design e tasks escritos (AD-373 a AD-375), com o roteiro de subagentes em `.specs/features/google-agenda/plans/2026-12-11-execucao-subagentes.md`. Divergências da spec: escopos `openid` e e-mail além do calendário (os prompts 2 e 5 do Google Cloud foram ajustados) e desconectado como faixa na agenda e na conta em vez de aviso da Central. Termo `CalendarLink` no glossário.
- 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 (a spec congelada segue com "No" na coluna; vale este registro). Prompts para o agente que opera o Google Cloud em `.specs/features/google-agenda/google-cloud-prompts.md`.
- 2026-12-11 — Spec escrita. Respostas do usuário no dia: direção só Field Desk → Google; "página de fallback" é o
  retorno do Google em `/agenda/google`; os botões no `ButtonGroup` são os do rodapé do compromisso.

## Referências

- Spec (congelada): `.specs/features/google-agenda/`
- Relacionadas: `agenda-eventos` (origem dos itens), `prazos-recebimentos` (link iCal)
