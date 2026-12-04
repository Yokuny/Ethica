# Pastas por serviço no bucket (PRD-01 da `producao-api`) — ponto de partida

Contexto para uma sessão nova continuar sem a conversa de 2026-12-03. Feature dona: `producao-api` (`docs/features/producao-api/feature.md`), spec em `.specs/features/producao-api/spec.md` (história "P1: Arquivos por escritório e perícia — PRD-01"). Ainda não há `design.md` nem `tasks.md`.

## Objetivo

Todo arquivo de um serviço fica sob `tenants/<tenantId>/cases/<caseId>/…`, e o que é do escritório sob `tenants/<tenantId>/office/…`, para que excluir o serviço apague a pasta inteira e devolva a cota de uma vez.

## Estado do código hoje (quem monta cada chave)

| Arquivo | Chave atual | Onde |
| --- | --- | --- |
| Anexo do serviço | `tenants/<t>/expert-cases/<caseId>/<uploadId>` | `apps/api/src/modules/case/case.service.ts` |
| Foto, áudio e assinatura da vistoria | `tenants/<t>/inspections/<appointmentId>/<mediaId>` | `apps/api/src/modules/agenda/inspection.service.ts` |
| Foto do rascunho do laudo | `tenants/<t>/reports/<reportId>/<mediaId>` | `apps/api/src/modules/documents/report.service.ts` (`mediaKey`) |
| PDF de laudo anexado | `tenants/<t>/reports/files/<uploadId>.pdf` | `report.service.ts` (`attachedKey`) |
| Logo do escritório | `tenants/<t>/logo/<timestamp>.png` | `apps/api/src/modules/identity/office.service.ts` |
| Logo do responsável técnico | `tenants/<t>/signatories/<id>/<timestamp>.png` | `apps/api/src/modules/documents/signatory.service.ts` |

A chave completa fica gravada no registro (anexo, mídia, laudo, logo), então mudar o formato só afeta arquivos novos; os antigos precisam ser movidos e o registro atualizado. Excluir o serviço hoje apaga arquivo por arquivo: `case:deleted` chega a `documents` (laudos, AD-332) e a `agenda`; anexos pelo `case`. Envio direto ao bucket por link assinado e cota no envio: `docs/features/arquivos-s3/feature.md` (AD-334).

## Antes do design (AGENTS.md, passo 2)

A tabela "Assumptions & Open Questions" da spec está toda "No". Confirmar com a perita, em linguagem de rotina, pelo menos: pastas por serviço e do escritório; excluir o serviço apaga a pasta inteira; PDF/Word do laudo continuam gerados na hora (não gravados). Linhas da tabela que já estão feitas e não precisam de pergunta: troca para S3 (feita, AD-202/AD-339), imagem de produção (feita, AD-153), variáveis obrigatórias.

Pontos que o design precisa resolver:
- A vistoria (`Inspection`) é do compromisso (`Appointment`), e o `Case` é **opcional** nos dois models (`packages/db/src/models/{inspection,appointment}.model.ts`): decidir onde fica a mídia de uma vistoria sem serviço (ex.: `tenants/<t>/appointments/<appointmentId>/…`) e o que acontece se o compromisso ganhar ou trocar de serviço depois.
- Laudo anexado ainda sem serviço no momento do envio? Conferir `startAttachedReport` (o `caseId` vem na confirmação).
- Excluir por prefixo: o papel por escritório só lista com prefixo `tenants/<tenantId>/…` (AD-202), o que basta; listar e apagar em lote (`DeleteObjects`) no provider.
- Versões: o bucket guarda versões apagadas por 14 dias (AD-335); a cota é lógica (`storageBytes`).

## Perguntas levadas à perita (2026-12-03, aguardando resposta)

Levantadas numa sessão de descoberta a partir do código; entre parênteses, a sugestão se ela não tiver preferência.

1. Tudo o que é de um serviço fica junto (anexos, fotos, áudios e assinaturas da vistoria, fotos do laudo, PDF de laudo anexado); o que é do escritório fica à parte (logo do escritório e dos responsáveis técnicos). (Sim.)
2. Hoje, excluir o serviço apaga anexos e laudos, mas a vistoria do compromisso continua com fotos, áudios e assinaturas ocupando espaço sem aparecer em serviço nenhum. Ao excluir o serviço, apagar também a vistoria dele? (Apagar a vistoria inteira e devolver o espaço; o compromisso fica na agenda, sem o serviço.)
3. Vistoria em compromisso sem serviço (ex.: reunião) acontece na rotina? (Aceitar vistoria só em compromisso ligado a um serviço.)
4. Trocar o serviço de um compromisso que já tem fotos: os arquivos acompanham o compromisso para o serviço novo? (Sim.)
5. PDF e Word do laudo continuam montados na hora, sem guardar; só o PDF anexado fica guardado. (Sim.)

Ajuste só de código, sem pergunta: o pedido do link do laudo anexado passa a levar o serviço (a tela já sabe qual é).

## Produção

- Hoje há **7 arquivos** reais em produção, todos do escritório `6ae91fd8e1b6cc090c0572ab` ("ETHICA"): 6 mídias de vistoria e 1 logo. Mover agora é barato. Memória do usuário: no MVP, ajustar direto em produção, sem scripts de migração permanentes, preservando os dados da Tamires; toda gravação em produção pede o OK do usuário na hora (`AGENTS.md`, "Acesso à produção").
- AWS: conta pessoal 838329745472, stack `ethica-files` em sa-east-1, bucket `ethica-files-838329745472` (AD-339). Administração pelo `aws login --profile yokuny`; a chave do `.env.prod.local` é a da API (só assume o papel por escritório).
- Mongo de produção: `PROD_MONGODB_URI` (leitura; não lê `pending_uploads`) e `PROD_ADMIN_MONGODB_URI` no `.env.prod.local`, lidos por parser (a URI tem `&`), sem imprimir valores.

## Onde rodar

Numa sessão **local** do Claude Code nesta pasta (`/Users/yokuny/Documents/GitHub/Ethica`): uma sessão na nuvem não tem o `.env.prod.local` nem o `aws login --profile yokuny` e não tem permissão de push em `Yokuny/Ethica`.

## Fluxo esperado

Feature média (várias áreas, decisão não-óbvia): `spec.md` confirmada → `design.md` → `tasks.md` (skill `ethica-spec-driven`) → código → `pnpm run check` + build do web se mudar → registro (skill `ethica-docs`) → commit e push na `main` (skill `ethica-commit-standards`, sem menção a LLM). Decisão nova vira `AD-340` em `.specs/STATE.md` (supersede a parte de chaves da AD-146 se mudar o formato).
