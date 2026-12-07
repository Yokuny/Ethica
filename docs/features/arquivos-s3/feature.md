---
feature: Arquivos direto no S3
slug: arquivos-s3
descricao: Navegador envia e baixa anexos, mídias da vistoria e arquivos do laudo direto do bucket por link assinado de 15 minutos
data: 2026-12-03
status: concluido
areas: [infra, apps/api, apps/web, packages/contracts, packages/db]
decisoes: [AD-334, AD-335, AD-336, AD-337, AD-338, AD-339]
spec: [.specs/features/arquivos-s3]
---

# Arquivos direto no S3

**Status**: concluido · **Atualizado**: 2026-12-03 · **Áreas**: `infra`, `apps/api`, `apps/web`, `packages/contracts`, `packages/db`

> Documento vivo. Responde "o que é verdade agora e onde mexer". Onde divergir de
> `spec.md`/`design.md`/planos (escritos ANTES da implementação e congelados), **o código é a
> fonte da verdade** — e este doc aponta o arquivo exato. Correlação durável com o git:
> `git log --oneline -i --grep='arquivos-s3'` (scope do commit), não SHA.

## O que foi feito

- Anexo do serviço, foto, áudio e assinatura da vistoria (inclusive a fila offline), foto do rascunho do laudo e PDF de laudo anexado vão do navegador direto ao bucket em três passos: pedir o link (tipo e tamanho), enviar, confirmar. A API reserva a cota no pedido e, na confirmação, lê o começo do arquivo e confere tamanho, tipo e formato; não bateu, o arquivo sai e a cota volta.
- Envio pedido e nunca confirmado fica como pendente (`pending_uploads`) e é acertado no próximo pedido de link do escritório.
- Leitura: `<img>`/`<audio>` continuam no endereço da API, que responde 302 para o link assinado; download de anexo e de laudo anexado recebe `{ url, name }` e o navegador baixa do bucket.
- Continuam pela API: logos, importações (CSV, PDF), PDF e Word gerados, fotos dentro do PDF e ZIP.
- `application/vnd.ms-excel` não tem conferência de formato, só de tamanho e tipo: o Windows manda CSV com esse tipo (`packages/contracts/src/schemas/document.schema.ts`).
- Modelo do bucket com versões apagadas em 14 dias e o parâmetro `AppOrigins` para o CORS, publicado em sa-east-1 na conta pessoal do usuário com `AppOrigins=https://app.fielddesk.com.br` (AD-339, AD-362). Local, o `s3-init` do compose aplica o CORS.
- No ar desde 2026-12-03 (push com a stack de sa-east-1 já com CORS, AD-339).

## Por que

Anexos e áudios de 20 MB e PDFs de 50 MB atravessam o repasse da Vercel e a API na Railway, ocupando memória e banda só para copiar bytes. Com link assinado, a API decide quem pode e quanto cabe na cota, e o arquivo vai e volta direto do bucket (AD-334). O link é assinado pela sessão do papel do escritório, então a separação por escritório continua garantida pela AWS (AD-202).

Decisões que não devem ser desfeitas sem ler o motivo: PUT com `signableHeaders` explícito (sem isso o tipo não é conferido); cliente com `requestChecksumCalculation: 'WHEN_REQUIRED'` (sem isso o link leva o CRC32 de um corpo vazio e o bucket recusa o arquivo); confirmação por leitura parcial e não `HeadObject` (que só repete o tipo declarado); `fetch` de download recebe `{ url, name }` em vez de redirecionamento (o RustFS não manda `Access-Control-Allow-Credentials`; no S3 ainda não conferido); o redirecionamento das imagens sai com `max-age=600`, menor que a validade do link; "Registrar a entrega" continua chamada direta (AD-337).

## Como

Mapa ponto a ponto em `.specs/features/arquivos-s3/design.md`; onde a implementação mudou, ver "Histórico".

### `infra`

- `infra/aws/file-storage.yml` — `NoncurrentDays: 14`; `AppOrigins` (vazio = sem CORS) e `CorsConfiguration` condicional (AD-335).
- `docker-compose.yml` — `s3-init` cria o bucket local e aplica o CORS de `localhost:15173` e `15174`.

### `packages/contracts` e `packages/db`

- `packages/contracts/src/schemas/document.schema.ts` — `fileUploadSchema`, `FILE_SIGNATURES` e `matchesFileSignature`; chaves `upload_not_received` e `upload_mismatch` em `packages/contracts/src/response/messages.ts`.
- `packages/db/src/models/pending-upload.model.ts` — envio pendente (dono `identity`).

### `apps/api`

- `apps/api/src/providers/file-storage.ts` — `signUpload`, `signDownload`, `peek`; `Map` de clientes com limite (AD-336); troca a sessão do escritório se faltar menos de 15 min para vencer. `apps/api/src/providers/memory-file-storage.ts` é o bucket em memória dos testes.
- `apps/api/src/modules/identity/office.service.ts` — `startUpload` (acerta vencidos, reserva, assina) e `finishUpload` (confere).
- Rotas: `POST /expert-cases/:id/attachments/upload` e `/:uploadId/confirm`; `POST /inspections/:appointmentId/media/:mediaId/upload` e `/confirm`; `POST /expert-reports/:id/media/:mediaId/upload` e `/confirm`; `POST /expert-reports/file/upload` e `/file/:uploadId/confirm`. Leitura em `case.controller.ts`, `inspection.controller.ts` e `report.controller.ts` (`reportPdf` devolve `{ url, name }` só para o laudo anexado).

### `apps/web`

- `apps/web/src/lib/api/client.api.ts` — `uploadFile` (link, envio ao bucket, confirmação) e `getFile` (baixa o link quando a API devolve `{ url, name }`); `sendFile` ficou só para importações e logos. Usam: `query/case.ts`, `query/report.ts`, `lib/offline/sync.ts`.

## Como testar

`api-s3` + `web-s3` do `.claude/launch.json` contra o RustFS (web em `http://localhost:15174`); o que foi conferido está em `.specs/features/arquivos-s3/validation.md`.

## Pendências

- [x] Stack com CORS: em vez de atualizar a de us-east-2, stack nova em sa-east-1 com `AppOrigins=https://ethica-zeta.vercel.app` (AD-339).
- [x] Projeto antigo da AWS ("Ready Set Build", conta 677296948879) fechado em 2026-12-03, com o bucket de us-east-2 e a chave que apareceu em conversas; reabrível pelo suporte por 90 dias.
- [x] T3 (`case:deleted` em automação e prospecção).
- [x] T4 (provider com links assinados).
- [x] T5 a T11 (contrato, envio pendente, rotas, web e conferência local).
- [x] Commits de T7 a T11 na `main` (2026-12-03), depois da stack com CORS.
- [x] T12 no bucket de produção: tipo e tamanho errados, outro escritório, link sem checksum, `peek` sem arquivo e download conferidos (`validation.md`).
- [x] CORS da origem do app conferido no bucket de sa-east-1.
- [x] Conferido em produção (2026-12-03, serviço de teste no escritório do usuário): anexo enviado, baixado com os mesmos bytes e apagado com a cota de volta; fotos da vistoria carregando pelo 302; sem envio pendente sobrando. Sobras de teste apagadas do bucket.

## Histórico

- 2026-12-03 — Projetos "Ready Set Build" (conta do bucket antigo) e "knk" (vazio) fechados no settings.aws.com; perfil `ethica` saiu da AWS CLI e o `yokuny` passou a usar sa-east-1.
- 2026-12-03 — Conferido em produção pelo usuário (anexo, download, exclusão e fotos da vistoria), cota e envios pendentes conferidos no banco, versões de teste apagadas do bucket. Concluída; fica só fechar o projeto antigo da AWS.
- 2026-12-03 — Tudo em São Paulo (AD-339): o projeto da AWS só libera us-east-2, então o bucket foi para uma stack nova em sa-east-1 na conta pessoal do usuário, já com o CORS da Vercel; 7 arquivos copiados e conferidos byte a byte, `S3_*` trocadas na Railway. Os passos 3 a 10 de `plans/2026-12-03-migracao-sa-east-1.md` e o projeto novo de `plans/2026-12-03-prompts-sa-east-1.md` não foram feitos (a AWS não oferece sa-east-1 em projetos).
- 2026-12-03 — T12 no bucket de produção com escritórios descartáveis, com OK do usuário: o bucket recusa tipo e tamanho errados e chave de outro escritório, o link sai sem checksum e o arquivo ausente responde `NoSuchKey`. CORS ainda sem resposta, à espera do `AppOrigins`.
- 2026-12-03 — T5 a T11 feitas. Divergências do design: o pedido do link é `POST` também na mídia (era `PUT`), para o web ter uma função só; o anexo e o laudo anexado confirmam em `/:uploadId/confirm` (não `:attachmentId`), e o nome vai na confirmação; o CORS local entrou no `s3-init` do compose em vez de um passo manual no `RUN_BOOK.md`. Conferido no navegador contra o RustFS (`validation.md`). Commits das rotas e do web seguram o push até o bucket de produção ter CORS.
- 2026-12-03 — T4 feita: provider assina envio e download, lê o começo do arquivo e limita os clientes a 100. O teste achou que o link levava `x-amz-checksum-crc32` de corpo vazio (o S3 recusaria o envio): cliente passa a calcular checksum só quando exigido.
- 2026-12-02 — T3 feita: `case:deleted` com assinantes em `automation` e `prospecting` (AD-338); oportunidade fechada sem serviço aceita fechar de novo.
- 2026-12-02 — Planejado com o usuário (links de 15 min; origem do CORS pendente por falta de domínio; stack atualizada pelo usuário por prompt); modelo do bucket ajustado (AD-334 a AD-338).

## Referências

- Spec/design/tasks (congelados): `.specs/features/arquivos-s3/`
- Planos: `.specs/features/arquivos-s3/plans/` (prompt de origem e prompt da AWS)
- Relacionadas: `docs/features/producao-api/feature.md`, `docs/features/laudos/feature.md`, `docs/features/servico-pasta-anexos/feature.md`, `docs/features/campo-vistorias/feature.md`
