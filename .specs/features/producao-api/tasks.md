# Pastas por serviço no bucket (PRD-01) — tasks

**Slug**: `producao-api` · **Data**: 2026-12-03 · Design: `.specs/features/producao-api/design.md` · Decisão: AD-340

Na `main`. Antes do push, `pnpm run check` e `(cd apps/web && pnpm run build)`.

| # | Task | Gate |
| --- | --- | --- |
| T1 | Provider: `removeFolder(prefix)` (lista paginada + `DeleteObjects`) e `move(from, to)` (`CopyObject` + `DeleteObject`), no S3 e no bucket em memória | `pnpm vitest run --project unit file-storage` |
| T2 | Chaves novas em `case`, `agenda`, `documents` e `identity` (tabela do design); `startAttachedReport` recebe e confere `caseId` (contrato + `apps/web/src/query/report.ts`) | e2e `case.router`, `inspection.router`, `report.router`, int `office.service` |
| T3 | Excluir o serviço: `deleteCase` apaga a pasta; `documents` e `agenda` devolvem a cota dos próprios registros pelo `case:deleted`; vistorias saem e os compromissos perdem o serviço; `storage` sai do payload | e2e `case.router` (pasta vazia e cota de volta) |
| T4 | Vistoria só com serviço (`saveInspection`, `startMedia`) e troca de serviço move as mídias (`inspectionService.updateAppointment`) | e2e `inspection.router` / `appointment` |
| T5 | Web: diálogo de excluir com anexos, laudos, vistorias e miniaturas, e o "estou ciente"; registro da vistoria sem serviço mostra a mensagem | build do web + navegador |
| T6 | Local com `api-s3` contra o RustFS: enviar anexo e foto, conferir a chave, excluir o serviço e ver a pasta sumir | console do RustFS / listagem |
| T7 | **Com OK do usuário na hora**: mover os 7 arquivos de produção e atualizar os registros | listagem do bucket + consulta no banco |
