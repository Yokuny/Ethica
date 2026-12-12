# Google Agenda na agenda — tasks

Base: `design.md` desta pasta (AD-373 a AD-375). Um commit por task, direto na `main` (AD-143). Gate de cada commit:
`pnpm run check`; nas que mexem no web, também `(cd apps/web && pnpm run build)`.

A execução é em **ondas de subagentes** com arquivos que não se cruzam; o roteiro do orquestrador e o texto de cada
subagente estão em `plans/2026-12-11-execucao-subagentes.md`. Subagente não commita: o orquestrador roda o gate no fim
da onda e commita task por task.

Tudo até a T7 roda com o Google simulado (client falso). Só a T8 precisa do cliente OAuth do usuário.

## Onda 1 — fundação (2 subagentes em paralelo)

**T1 — Contrato, banco e fila** (subagente A) · `feat(google-agenda): contrato, model e fila do vínculo`

- `packages/contracts/src/schemas/calendar-link.schema.ts`: `CALENDAR_LINK_STATUS`, schema da resposta do estado,
  schema do corpo `{ code, state }`, `calendarEventId(kind, id)`; export no `index.ts` e no registry.
- `packages/contracts/src/schemas/calendar-entry.schema.ts`: `externalCalendarItems` (design, seção 5), com teste.
  O `feed.service.ts` ainda não muda aqui (é da T3).
- `packages/contracts/src/response/messages.ts`: `calendar_link_not_configured`, `calendar_link_state_invalid`,
  `calendar_link_failed`, com a tradução no dicionário (`apps/web/src/lib/helpers/translate.helper.ts`).
- `packages/db/src/models/calendar-link.model.ts` + `calendar-link.model.int.test.ts`; export em
  `packages/db/src/index.ts` (e nos índices criados no boot, se o arquivo listar os models).
- `packages/db/src/workerQueue.ts`: `enqueueWorkerJob`, movido de `apps/worker/src/queue/queue.ts`; o worker inteiro
  passa a importar do `@fielddesk/db` e a função antiga é apagada (sem reexport).
- `packages/db/src/crypto.helper.ts`: mensagens sem `CHANNEL_ENC_KEY`.
- `apps/api/src/config/env.config.ts` e `apps/worker/src/config/env.config.ts`: `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`, `SECRET_ENC_KEY` (opcionais); exemplos de `.env` e `RUN_BOOK.md`.
- Gate do subagente: `pnpm vitest run packages/contracts packages/db apps/worker` + `pnpm -r exec tsc --noEmit`.

**T2 — Pacote do client do Google** (subagente B) · `feat(google-agenda): client da Calendar API`

- `packages/google-calendar/` no molde de `packages/datajud` (design, seção 4), com `client.unit.test.ts`.
- Dependência `@fielddesk/google-calendar` em `apps/api/package.json` e `apps/worker/package.json`; `pnpm install`
  (único dono do `pnpm-lock.yaml` na feature).
- Linha do Google Agenda em `docs/partners.md`.
- Gate do subagente: `pnpm vitest run packages/google-calendar`.

## Onda 2 — três trilhas em paralelo

Na onda paralela ninguém roda `integration` nem `e2e` (banco de teste único, limpo a cada rodada): o orquestrador
roda os dois em série no fim da onda e devolve a falha ao subagente dono.

**T3 — API** (subagente C) · `feat(google-agenda): rotas do vínculo e pedido de envio`

- `apps/api/src/modules/agenda/calendar-link.{controller,service,repository,schema}.ts` e as cinco rotas em
  `appointment.router.ts`, antes de `/:id` (design, seção 5); schemas locais no `schema.registry.ts`.
- Provider `googleCalendar` em `apps/api/src/app.ts` (`buildApp`), opcional.
- `requestSync` chamado em `appointment.service.ts` e em `events/subscribers/agenda.subscriber.ts`; `user:deleted`.
- `feed.service.ts` passa a usar `externalCalendarItems`; `TYPE_LABEL` e `description` antigos apagados.
- `DB_OWNERSHIP` (`tests/structural/module-boundary.structural.test.ts`) e `apps/api/CLAUDE.md` (dono do
  `CalendarLink`, grafo, rotas).
- Testes: `calendar-link.service.unit.test.ts`, `calendar-link.router.e2e.test.ts`; `feed.service.unit.test.ts` verde
  sem mudar o esperado.
- Gate do subagente: `pnpm vitest run --project unit --project structural apps/api tests/structural` (os testes
  `int` e `e2e` ele escreve, mas quem roda é o orquestrador, em série: banco de teste único).

**T4 — Worker** (subagente D) · `feat(google-agenda): envio e limpeza pelo worker`

- Leituras do conjunto desejado em `packages/db/src/workerReads.ts` (único dono deste arquivo na onda 2).
- `apps/worker/src/jobs/calendar-link.ts`: envio, limpeza e varredura (design, seção 6);
  `apps/worker/src/jobs/index.ts`, `apps/worker/src/server.ts` (client e chave) e `apps/worker/src/scheduler.ts`.
- Teste `apps/worker/src/jobs/calendar-link.int.test.ts` com client falso (casos da seção 10 do design).
- Gate do subagente: `pnpm vitest run --project unit apps/worker packages/db` (o `int` quem roda é o orquestrador).

**T5 — Web** (subagente E) · `feat(google-agenda): vincular o Google na agenda e na conta`

- `apps/web/src/query/calendar-link.ts`; `apps/web/src/components/calendar-link-actions.tsx`.
- `apps/web/src/routes/_private/agenda/google/index.tsx` (página de retorno) com teste.
- `/account` (`account-calendar-feed.tsx`: Google primeiro, iCal depois) e menu "…" + faixa de desconectado em
  `apps/web/src/routes/_private/agenda/index.tsx`.
- Chaves de tela no dicionário (consultar antes; genéricas: `link_account`, `unlink`, `last_sync`…).

Rodapé e privacidade (mesma task, mesmo commit: os dois trechos mexem no dicionário):

- `appointment-detail.tsx` no padrão do `notification-dialog.tsx`; "Abrir no Google Agenda" nos dois diálogos.
- Parágrafo do Google Agenda em `apps/web/src/routes/_public/privacy/index.tsx`.
- Gate do subagente: `pnpm vitest run --project unit apps/web` e `(cd apps/web && pnpm run build)`.

## Onda 3 — orquestrador

**T6 — Gate, revisão e conferência na tela**

- `pnpm run check` e o build do web; revisão do diff contra `AGENTS.md`, `apps/api/CLAUDE.md`, `apps/web/CLAUDE.md` e
  as skills (`fielddesk-web-standards`, `fielddesk-item-typography`, `fielddesk-permissions`). Um subagente revisor
  lê o diff inteiro contra o `design.md`.
- Navegador local sem as variáveis do Google: nada do Google aparece e `/account` segue como hoje. Com variáveis de
  teste (client falso não serve aqui): ver T8.
- Rodapé do compromisso e do prazo em desktop e 360 px, tema claro e escuro.

**T7 — Registro** · `docs(google-agenda): registra a implementação do vínculo`

- `docs/features/google-agenda/feature.md` (status `parcial` até a T8; `packages/google-calendar` entra em `areas` agora que o workspace existe), `docs/features/agenda-eventos/feature.md` e
  `docs/features/prazos-recebimentos/feature.md` (linha no "Histórico"), `docs/architecture.md` se listar pacotes e
  jobs, mapa do monorepo no `AGENTS.md` (`packages/google-calendar`), `docs/roadmap.md`, `validation.md` desta pasta,
  `pnpm docs:sync`. Push.

## Depende do usuário

**T8 — Validação com o Google real** (depois dos prompts 1 a 5 de `google-cloud-prompts.md` e das variáveis locais)

- Vincular, primeira carga, criar, editar, cancelar, voltar a agendado (confirma a restauração do evento apagado da
  AD-373), excluir, desvincular (o Field Desk some dos apps com acesso à conta), vincular de novo a mesma conta logo
  em seguida, tirar a permissão no Google e ver a faixa de desconectado.
- Trazer a classificação do escopo (prompt 2) para o `feature.md`.
- Railway: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SECRET_ENC_KEY` na API e no worker; conferir que o Atlas de
  produção é MongoDB 6 ou mais novo (índice parcial do `CalendarLink`).
- Prompt 6 (publicar e verificar) só depois de validado em produção.
