# Tasks — movimentacoes-djen

Gate de cada task: `pnpm run check`; a última também `(cd apps/web && pnpm run build)`.

- [x] **T1** `packages/djen`: `byProcess` no client e `publicationSummary`, com teste unitário. (MVD-02, MVD-04)
- [x] **T2** `packages/db` + `packages/contracts`: model `CourtPublication` e tipos `CourtPublication` e
  `CourtTimeline`. (MVD-04)
- [x] **T3** `apps/worker`: job `djen_read_cases`, agendador e `jobScope` com os dois jobs do DJEN, com teste de
  integração. (MVD-04, MVD-05)
- [x] **T4** `apps/api`: `GET /automation/cases/:id/court-timeline` no lugar de `/court-process`. (MVD-01, MVD-06)
- [x] **T5** `apps/web`: Movimentações com as três origens e o diálogo da publicação; `case-court.tsx` apagado.
  (MVD-01, MVD-02, MVD-03, MVD-06, MVD-07)
- [x] **T6** Registro: `feature.md`, AD-360, glossário, roadmap, `apps/api/CLAUDE.md`, `pnpm docs:sync`.
