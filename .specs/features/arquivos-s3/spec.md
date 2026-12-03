# Arquivos direto no S3 — spec

**Slug**: `arquivos-s3` · **Prefixo**: `ARQ` · **Data**: 2026-12-02 · **Status**: planejado

Origem: prompt `.specs/features/arquivos-s3/plans/2026-12-01-arquivos-s3-prompt.md`; perguntas respondidas pelo usuário em 2026-12-02 (tabela no fim). Decisões: AD-334 a AD-338.

## Problem

Todo arquivo do escritório passa pela API: o navegador envia o corpo inteiro (`apps/api/src/middlewares/file-body.middleware.ts`) e a API devolve os bytes na leitura. Isso ocupa memória e banda da API na Railway e do repasse da Vercel (`vercel.json`) com áudios de 20 MB, anexos de 20 MB e PDFs de 50 MB, e o tempo do envio de uma foto do campo depende de dois saltos em vez de um.

Junto, ficaram pendências da mesma área: versões apagadas guardadas 30 dias (espaço pago além da cota), o `Map` de clientes por escritório em `apps/api/src/providers/file-storage.ts` que nunca descarta, `case:deleted` sem assinante em `automation` e `prospecting`, e a avaliação de trocar `fileDelivery` por evento.

## Goals

- O navegador envia e baixa os arquivos guardados do escritório **direto do bucket**, por link assinado de 15 minutos; a API só confere escritório, permissão e cota e assina o link.
- A cota continua exata: reservada ao pedir o link, conferida com o tamanho e o tipo reais depois do envio e devolvida quando o envio não acontece ou não bate.
- A separação por escritório continua garantida pela AWS (AD-202): o link é assinado com a sessão do papel etiquetada com o `tenantId`.
- Bucket com versões apagadas por 14 dias e CORS só para as origens do app.

## Out of Scope

- Trocar a chave de acesso da Railway (fica com o usuário).
- Logos do escritório e do responsável (até 512 KB, a API lê os bytes para o PDF) e importações (CSV, PDF de ata, PDF de modelo, extração do processo): continuam pelo corpo da requisição.
- O que a API monta continua passando por ela: PDF e Word do laudo gerados no servidor, logo e fotos dentro do PDF, ZIP de exportação.
- Domínio próprio do app: não existe ainda; o CORS de produção fica pendente dele (ver ARQ-06).

## Requirements

### Envio direto

- **ARQ-01** Anexo do serviço, foto/áudio/assinatura da vistoria, foto do rascunho do laudo e PDF de laudo anexado são enviados pelo navegador direto ao bucket, em três passos: pedir o link (com nome, tipo e tamanho), enviar, confirmar.
  - AC: o link só aceita exatamente o tipo e o tamanho pedidos; outro tipo ou outro tamanho é recusado pelo próprio bucket.
  - AC: tipo fora da lista ou tamanho acima do limite da feature (`packages/contracts`) é recusado já ao pedir o link, com a mesma chave de erro de hoje (`unsupported_file_type`, `file_too_large`).
- **ARQ-02** Ao pedir o link a API reserva a cota (`storage_quota_exceeded` se não couber) e guarda o envio como pendente.
- **ARQ-03** Ao confirmar, a API lê o começo do arquivo no bucket e confere tamanho real, tipo declarado e assinatura dos primeiros bytes (PDF `%PDF-`, JPEG, PNG, WebM, MP4, e os demais tipos do anexo pela lista do contrato). Não bateu: apaga o arquivo, devolve a cota e responde erro. Bateu: grava a referência como hoje.
- **ARQ-04** Envio pedido e nunca confirmado (aba fechada, internet caiu) devolve a cota: ao pedir um link novo, a API acerta os pendentes vencidos do mesmo escritório (apaga o que sobrou no bucket e devolve a cota). Sem rotina no worker.
- **ARQ-05** Os três passos podem ser repetidos sem duplicar arquivo nem cota (fila offline da vistoria, AD-128; reenvio da foto do laudo, LMO-05).

### Leitura direta

- **ARQ-06** Foto e áudio mostrados em `<img>`/`<audio>` (endereços gravados no texto do laudo, `/expert-reports/:id/media/:mediaId`, e da vistoria) continuam no mesmo endereço da API, que responde com redirecionamento para o link assinado. Endereços já gravados nos laudos seguem funcionando.
- **ARQ-07** Download de anexo e do PDF de laudo anexado: a API devolve o link assinado e o navegador baixa direto do bucket, mantendo o nome do arquivo.

### Bucket e provider

- **ARQ-08** CORS do bucket só para as origens do app (parâmetro da stack); local no RustFS. Enquanto o app não tem domínio próprio, a origem de produção fica pendente no roadmap.
- **ARQ-09** Versões apagadas ou sobrescritas ficam 14 dias (`NoncurrentDays: 14`).
- **ARQ-10** O `Map` de clientes por escritório tem limite e descarta o menos usado; o link nunca é assinado com credencial que vença antes dos 15 minutos.

### Pendências do roadmap

- **ARQ-11** Excluir o serviço apaga o acompanhamento do tribunal dele (`CaseCourtSync`) e tira da oportunidade de prospecção o vínculo com o serviço; a oportunidade continua.
- **ARQ-12** "Registrar a entrega" do laudo continua chamada direta (não vira evento `report:delivered`).

## Assumptions & Open Questions

| # | Pergunta | Resposta (2026-12-02) |
| --- | --- | --- |
| 1 | O que vai direto ao bucket | Anexos, mídia da vistoria, fotos do laudo e PDF anexado; logos e importações ficam pela API — concordou |
| 2 | Validade dos links | 15 minutos |
| 3 | Origens do CORS | Sem domínio por enquanto: anotar como pendência |
| 4 | Envio não confirmado | Pendente acertado no próximo pedido de link do escritório — concordou |
| 5 | Conferir o conteúdo real | Sim, leitura dos primeiros bytes ao confirmar — concordou |
| 6 | Fila offline em três passos repetíveis | Concordou |
| 7 | Atualizar a stack | O usuário roda na AWS dele, por prompt (`plans/2026-12-02-prompt-stack-aws.md`) |
| 8 | `report:delivered` | Manter a chamada direta — concordou |
| 9 | `case:deleted` em automação e prospecção | Apagar o acompanhamento e tirar o vínculo da oportunidade — concordou |
