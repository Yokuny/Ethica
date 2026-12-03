# Arquivos direto no S3 — validation

**Slug**: `arquivos-s3` · **Data**: 2026-12-03 · Spec: `.specs/features/arquivos-s3/spec.md`

## Gate

`pnpm run check` verde (170 arquivos de teste, 1041 testes; um e2e de filtros de serviço estourou 5 s uma vez por causa da indexação da busca e passou ao rodar de novo) e `(cd apps/web && pnpm run build)` sem erro.

## Local (RustFS, `api-s3` + `web-s3`, conta demo `admin@pericias.example.com`)

Conferido no navegador do app chamando as funções do próprio web (`uploadFile`, `getFile`, `runSync`) contra a API e o RustFS reais. A sessão da conta demo foi criada direto no banco local (a ativação da passkey pede biometria que o navegador do app não tem).

| Requisito | Evidência |
| --- | --- |
| ARQ-01 anexo | `uploadFile` do anexo: link, PUT no RustFS e confirmação → anexo gravado com o nome `Teste direto ção.pdf` |
| ARQ-01 tipo e tamanho no bucket | PUT com `Content-Type: text/html` → 403; corpo maior que o pedido → 403; o certo → 200 |
| ARQ-03 conferência | arquivo `<html>` declarado como PDF → `upload_mismatch` ("O arquivo enviado não confere com o informado. Envie de novo."), cota igual à de antes |
| ARQ-02 cota | cota subiu 33 bytes com o anexo e voltou a 0 ao apagá-lo; laudo anexado: +125 e 0 depois de excluir |
| ARQ-07 download | `getFile` do anexo e do laudo anexado baixam direto do RustFS, mesmos bytes, nome com acento (`Laudo anexado ção.pdf`) |
| ARQ-05 repetição | foto do laudo enviada duas vezes com o mesmo id → mesmo `src`, uma mídia só |
| ARQ-06 leitura | `<img>` da foto do laudo e da foto da vistoria carregam pelo endereço da API (302 para o link) |
| PDF gerado com foto | prévia do laudo com a foto no texto: PDF cresceu e contém `/Subtype /Image` |
| Fila offline (AD-128) | foto com legenda e áudio guardados no IndexedDB, `runSync` envia os dois, a fila esvazia e a vistoria tem as duas mídias |
| ARQ-10 checksum | o link de envio não leva `x-amz-checksum-*` (também no teste unitário do provider) |
| ARQ-04 envio abandonado | coberto pela integração `apps/api/src/modules/identity/office.service.int.test.ts` (o pedido seguinte apaga o arquivo e devolve a cota); não conferido no navegador |
| ARQ-08 CORS local | preflight `OPTIONS` do `localhost:15174` com `PUT` e `content-type` → 200 com `access-control-allow-origin`; o `s3-init` do compose aplica sozinho |

## Pendente

- T2: stack `ethica-files` atualizada pelo usuário (14 dias) e `AppOrigins` com a origem do app.
- T12: prova no bucket de produção com um escritório descartável, com OK do usuário na hora: link de outro escritório recusado pela etiqueta, tipo e tamanho errados recusados, CORS para `AppOrigins`, link sem `x-amz-checksum-*`.
