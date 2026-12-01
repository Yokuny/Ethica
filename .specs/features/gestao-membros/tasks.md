# Gestão de membros — Tasks

Design: `.specs/features/gestao-membros/design.md`.

| # | Tarefa | Verificação |
| --- | --- | --- |
| T1 | Contrato: `updateMemberSchema` e `memberActiveSchema` no lugar de `updatePermissionsSchema`; registry | `tsc`, `schema-registry.structural` |
| T2 | API: editar membro, ativar/desativar, excluir (com `user:deleted`), sair a rota de permissões | e2e de `auth.router` |
| T3 | API: listar e cancelar convites pendentes | e2e de `invite-team.router` |
| T4 | Evento `user:deleted` → `prospecting` apaga oportunidades e áreas | e2e da exclusão |
| T5 | Web: menu do cartão, diálogo Editar, confirmações, Convites pendentes, chaves de tradução | `tsc`, testes de tela, build |
| T6 | Registro: `feature.md`, AD-333, roadmap, `apps/api/CLAUDE.md` (evento e grafo) | `pnpm docs:sync` |
