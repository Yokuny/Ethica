# Pastas por serviço no bucket (PRD-01) — validation

**Data**: 2026-12-03 · Design: `.specs/features/producao-api/design.md` · Decisão: AD-340

Local, com `api-s3` + `web-s3` contra o RustFS. A sessão do escritório local foi criada direto no banco (a passkey pede biometria que o navegador do app não tem); serviço, compromissos e arquivos de teste criados pelas rotas reais e apagados no fim.

| Item | Resultado |
| --- | --- |
| Foto da vistoria (link, envio, confirmação) | chave `tenants/<t>/cases/<caseId>/inspections/<appointmentId>/<mediaId>` |
| PDF de laudo anexado com `caseId` no pedido do link | chave `tenants/<t>/cases/<caseId>/reports/files/<uploadId>.pdf`, laudo criado |
| Mídia em compromisso sem serviço | `inspection_requires_case` |
| Diálogo de excluir | descrição inteira, laudo e vistoria listados, miniaturas das duas fotos, "Remover" desabilitado até marcar "estou ciente" |
| Excluir o serviço | pasta vazia no RustFS (0 objetos), vistoria e laudo fora do banco, compromisso na agenda sem o serviço |
| Registro de vistoria de compromisso sem serviço | mensagem no lugar do formulário |
| `removeFolder` e `move` no provider contra o RustFS | cópia com o tipo original, origem apagada, pasta apagada e a vizinha intacta |
| Testes | `pnpm run check` verde; e2e de `inspection.router` (sem serviço, troca de serviço, exclusão) e `report.router` |

Produção (2026-12-04, com OK do usuário): sob o papel por escritório, cópia, listagem e `DeleteObjects` num escritório fictício (`tenants/check340/`, 2 objetos, 0 depois); os 7 arquivos do escritório ETHICA copiados com tamanho, tipo e ETag iguais, chaves trocadas em `inspections.media.key` e `tenants.logo.key`, chaves antigas apagadas. Na tela, no Chrome do usuário: fotos no painel do serviço e na vistoria, fotos e assinatura no PDF do termo, logo no Escritório. O bucket do escritório ficou só com `cases/6aea…d2/inspections/…` (6) e `office/logo/…` (1).
