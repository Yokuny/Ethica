# Arquivos direto no S3 — tasks

**Slug**: `arquivos-s3` · **Data**: 2026-12-02 · Design: `.specs/features/arquivos-s3/design.md`

Um commit por task, na `main`. Gate de cada uma no fim da linha; antes do push, `pnpm run check` e, quando o web mudou, `(cd apps/web && pnpm run build)`.

| # | Task | Requisitos | Gate |
| --- | --- | --- | --- |
| T1 | **Feito no planejamento (2026-12-02).** `infra/aws/file-storage.yml`: `NoncurrentDays: 14`, parâmetro `AppOrigins` e `CorsConfiguration` condicional | ARQ-08, ARQ-09 | só leitura do YAML (`cfn-lint` não rodou); a validação real é o change set da T2 |
| T2 | **Usuário**: atualizar a stack `ethica-files` na AWS pelo prompt `plans/2026-12-02-prompt-stack-aws.md` (lifecycle agora; `AppOrigins` quando houver origem) e conferir com `get-bucket-lifecycle-configuration` e `get-bucket-cors` | ARQ-08, ARQ-09 | saída dos dois comandos |
| T3 | `case:deleted`: assinante em `automation` (apaga `CaseCourtSync`) e em `prospecting` (tira `lead.Case`) | ARQ-11 | `pnpm vitest run --project unit subscriber` + integração dos services |
| T4 | `file-storage.ts`: limite de 100 clientes (menos usado sai, `destroy()`), credencial com pelo menos 15 min antes de assinar, `signUpload` (com `signableHeaders` de tipo e tamanho), `signDownload` (nome UTF-8) e `peek` (leitura parcial); dependência `@aws-sdk/s3-request-presigner` no `apps/api` | ARQ-10 | `pnpm vitest run --project unit file-storage` |
| T5 | Contrato: assinaturas de formato ao lado dos limites, schemas de pedido/resposta de link e de confirmação; chaves `upload_not_received` e `upload_mismatch` (buscar equivalente antes) no `API_MESSAGE_KEYS` e no dicionário | ARQ-01, ARQ-03 | `pnpm vitest run --project unit translate.helper contracts` |
| T6 | `PendingUpload` em `packages/db` + `startUpload` / `finishUpload` em `office.service.ts`, com acerto dos vencidos | ARQ-02, ARQ-03, ARQ-04 | integração de `office.service` (reserva, acerto, mismatch, repetição) |
| T7 | Anexo do serviço: rotas `upload` e `confirm`, download devolve `{ url, name }`, `fileBody` sai da rota | ARQ-01, ARQ-05, ARQ-07 | e2e `case.router` |
| T8 | Mídia da vistoria: `…/media/:mediaId/upload` e `confirm`, leitura por 302 | ARQ-01, ARQ-05, ARQ-06 | e2e `inspection.router` |
| T9 | Laudo: foto do rascunho (`upload`/`confirm`, leitura por 302) e PDF anexado (`/expert-reports/file/upload` e `confirm`; `GET /:id/pdf` devolve `{ url, name }` quando o laudo é anexado); PDF gerado continua lendo pela API | ARQ-01, ARQ-05, ARQ-06, ARQ-07 | e2e `report.router` |
| T10 | Web: `uploadFile` e `getFile` com URL em `apps/web/src/lib/api/client.api.ts`; anexos, fila offline (`lib/offline/sync.ts`), fotos e PDF anexado do laudo (`query/report.ts`) | ARQ-01, ARQ-05, ARQ-07 | `pnpm vitest run --project unit client.api sync` + build do web |
| T11 | Local: CORS do RustFS no `RUN_BOOK.md`; conferência no navegador com `api-s3` + `web-s3`: anexo, foto e áudio da vistoria offline, foto do laudo, PDF anexado, download, PDF gerado com fotos, cota de volta após envio abandonado; `validation.md` | todos | navegador + `validation.md` |
| T12 | **Com OK do usuário na hora**, no bucket de produção com um escritório descartável (nunca os dados da Tamires): link de outro escritório recusado pela etiqueta, tipo e tamanho errados recusados, CORS respondendo para `AppOrigins`, e conferir que o link do presigner não leva `x-amz-checksum-*` | ARQ-01, ARQ-08, ARQ-10 | saída registrada no `validation.md` |

T3 é independente do resto e pode ir antes. T7 a T10 dependem de T4 a T6. Publicar o web de T10 em produção só depois de `AppOrigins` ter a origem do app e da T12 (design, "Riscos").
