# Disjuntor por tribunal no Datajud — Tasks

Spec: `.specs/features/disjuntor-datajud/spec.md`. Só começa depois de o usuário confirmar a tabela "Assumptions & Open Questions" (AD-355 passa de `proposed` a `active`).

| # | Task | Requisito | Arquivos | Gate |
| --- | --- | --- | --- | --- |
| 1 | Lote tenta até o dia acabar e não passa do dia: `BATCH_MAX_ATTEMPTS` 48, guarda do dia no handler com `expired: true`; testes | DJT-01, DJT-02 | `apps/worker/src/jobs/court-refresh.ts`, `apps/worker/src/jobs/index.ts`, `apps/worker/src/jobs/court-refresh.int.test.ts` | `pnpm vitest run --project integration court-refresh` |
| 2 | Irmãos do tribunal esperam o lote de teste: `holdCourt` (60 minutos) na falha retryable, `releaseCourt` no sucesso, log `worker.court_held`; `DatajudError` encerra o lote com `refused: true`; testes (mesmo tribunal, outro tribunal, erro de outro tipo, `attempts` intacto, liberação) | DJT-03, DJT-04 | os mesmos | `pnpm vitest run --project integration court-refresh` |
| 3 | Registro: `docs/features/automacao-datajud/feature.md` (o que foi feito, histórico, pendências), `docs/roadmap.md` (disjuntor em Resolvidos; conferir os logs em A fazer), AD-355 `active`, `pnpm docs:sync` | — | docs | `pnpm run check` |

Fora das tasks: nada em `packages/datajud`, `packages/db` nem `apps/worker/src/queue/queue.ts`.
