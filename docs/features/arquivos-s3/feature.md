---
feature: Arquivos direto no S3
slug: arquivos-s3
descricao: Navegador envia e baixa anexos, mídias da vistoria e arquivos do laudo direto do bucket por link assinado de 15 minutos
data: 2026-12-03
status: em-andamento
areas: [infra, apps/api, apps/web, packages/contracts, packages/db]
decisoes: [AD-334, AD-335, AD-336, AD-337, AD-338]
spec: [.specs/features/arquivos-s3]
---

# Arquivos direto no S3

**Status**: em-andamento · **Atualizado**: 2026-12-03 · **Áreas**: `infra`, `apps/api`, `apps/web`, `packages/contracts`, `packages/db`

> Documento vivo. Responde "o que é verdade agora e onde mexer". Onde divergir de
> `spec.md`/`design.md`/planos (escritos ANTES da implementação e congelados), **o código é a
> fonte da verdade** — e este doc aponta o arquivo exato. Correlação durável com o git:
> `git log --oneline -i --grep='arquivos-s3'` (scope do commit), não SHA.

## O que foi feito

- Planejamento completo: spec, design e tasks em `.specs/features/arquivos-s3/`.
- Modelo do bucket (`infra/aws/file-storage.yml`) já com versões apagadas em 14 dias e o parâmetro `AppOrigins` para o CORS; falta aplicar na AWS (usuário).
- Provider pronto para os links (T4): `apps/api/src/providers/file-storage.ts` assina envio (tipo e tamanho na assinatura) e download (nome UTF-8), lê o começo do arquivo (`peek`), guarda até 100 clientes de escritório e não assina com sessão que vence antes dos 15 minutos. Nenhuma rota usa ainda: os arquivos continuam passando pela API (`apps/api/src/middlewares/file-body.middleware.ts`).

## Por que

Anexos e áudios de 20 MB e PDFs de 50 MB atravessam o repasse da Vercel e a API na Railway, ocupando memória e banda só para copiar bytes. Com link assinado, a API decide quem pode e quanto cabe na cota, e o arquivo vai e volta direto do bucket (AD-334). O link é assinado pela sessão do papel do escritório, então a separação por escritório continua garantida pela AWS (AD-202).

Decisões que não devem ser desfeitas sem ler o motivo: PUT com `signableHeaders` explícito (sem isso o tipo não é conferido); cliente com `requestChecksumCalculation: 'WHEN_REQUIRED'` (sem isso o link leva o CRC32 de um corpo vazio e o bucket recusa o arquivo); confirmação por leitura parcial e não `HeadObject` (que só repete o tipo declarado); `fetch` de download recebe `{ url, name }` em vez de redirecionamento (o RustFS não manda `Access-Control-Allow-Credentials`; no S3 ainda não conferido); "Registrar a entrega" continua chamada direta (AD-337).

## Como

Planejado; o mapa ponto a ponto (o que muda e o que fica) está em `.specs/features/arquivos-s3/design.md`.

### `infra`

- `infra/aws/file-storage.yml` — `NoncurrentDays: 14`; `AppOrigins` (vazio = sem CORS) e `CorsConfiguration` condicional (AD-335).

### `apps/api`

- `apps/api/src/providers/file-storage.ts` — `signUpload`, `signDownload`, `peek`; `Map` de clientes com limite (AD-336); troca a sessão do escritório se faltar menos de 15 min para vencer.

## Como testar

Depois da implementação, pelo `tasks.md` (T11): `api-s3` + `web-s3` do `.claude/launch.json` contra o RustFS.

## Pendências

- [ ] Atualizar a stack `ethica-files` (usuário): `.specs/features/arquivos-s3/plans/2026-12-02-prompt-stack-aws.md`.
- [ ] Origem do app em produção em `AppOrigins` (sem domínio próprio ainda); antes disso o web com envio direto não vai ao ar.
- [x] T3 (`case:deleted` em automação e prospecção).
- [x] T4 (provider com links assinados).
- [ ] T5 a T12 de `.specs/features/arquivos-s3/tasks.md` (T12: prova no bucket de produção, com OK do usuário).

## Histórico

- 2026-12-03 — T4 feita: provider assina envio e download, lê o começo do arquivo e limita os clientes a 100. O teste achou que o link levava `x-amz-checksum-crc32` de corpo vazio (o S3 recusaria o envio): cliente passa a calcular checksum só quando exigido.
- 2026-12-02 — T3 feita: `case:deleted` com assinantes em `automation` e `prospecting` (AD-338); oportunidade fechada sem serviço aceita fechar de novo.
- 2026-12-02 — Planejado com o usuário (links de 15 min; origem do CORS pendente por falta de domínio; stack atualizada pelo usuário por prompt); modelo do bucket ajustado (AD-334 a AD-338).

## Referências

- Spec/design/tasks (congelados): `.specs/features/arquivos-s3/`
- Planos: `.specs/features/arquivos-s3/plans/` (prompt de origem e prompt da AWS)
- Relacionadas: `docs/features/producao-api/feature.md`, `docs/features/laudos/feature.md`, `docs/features/servico-pasta-anexos/feature.md`, `docs/features/campo-vistorias/feature.md`
