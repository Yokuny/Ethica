# Feedback do usuário — tasks

**Slug**: `feedback-usuario` · **Data**: 2026-12-06 · Design: `.specs/features/feedback-usuario/design.md`

Um commit por task, na `main`. Gate de cada uma no fim da linha; antes do push, `pnpm run check` e `(cd apps/web && pnpm run build)`.

| # | Task | Requisitos | Gate |
| --- | --- | --- | --- |
| T1 | `packages/mail`: quarto argumento `options` (`replyTo`, `attachments`) nos três provedores; o de log não imprime o conteúdo do anexo | FDB-02, FDB-04 | `pnpm vitest run --project unit mailProvider` |
| T2 | Contrato `feedbackSchema` (limites como constantes exportadas) no registry; API: módulo `feedback`, `ADMIN_EMAIL` em `env.config.ts` e `.env.example`, leitor de 22 MB em `/feedback`, `feedbackRateLimit` (janela e `skipFailedRequests` no fábrica), dependência `feedback` → `identity` em `apps/api/CLAUDE.md` e no teste estrutural se preciso | FDB-02, FDB-03, FDB-04, FDB-07, FDB-08 | `pnpm vitest run apps/api/src/modules/feedback tests/structural packages/contracts` |
| T3 | Web: `FeedbackDialog` (descrição, imagens escolhidas ou coladas com miniatura e remover, aviso do que vai junto, erro mantém o conteúdo), `query/feedback.ts`, versão no `vite.config.ts`, chaves no dicionário | FDB-02, FDB-03, FDB-04, FDB-08 | `pnpm vitest run --project unit feedback-dialog translate.helper` |
| T4 | Web: `CardHeader` com `menu` e `PageMenu` com os dois itens em toda rota de `_private`; as 10 páginas passam os itens por `menu`; teste estrutural das páginas; skill `ethica-web-standards` atualizada | FDB-01 | `pnpm vitest run --project unit page-card` + `--project structural private-pages` |
| T5 | Web: classificação da falha em `client.api.ts`, `toast.helper.ts` com "Enviar erro", troca do import nos arquivos, escuta do evento no layout logado, teste estrutural do import | FDB-06 | `pnpm vitest run --project unit client.api toast.helper` + estrutural |
| T6 | Web: `ErrorScreen` como `defaultErrorComponent` | FDB-05 | `pnpm vitest run --project unit error-screen` |
| T7 | Conferência no navegador (menu em páginas de cada tipo, envio com imagem pelo provedor de log, aviso com "Enviar erro", tela de erro), `validation.md`, `feature.md`, roadmap, AD-356/AD-357, `pnpm docs:sync` | todos | `pnpm run check` + build do web |

T3 depende do contrato da T2. T4 a T6 dependem da T3.
