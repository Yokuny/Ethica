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

## Produção (T12, 2026-12-03, com OK do usuário)

Bucket de produção pelo provider real (`createS3FileStorage` com o papel por escritório), dois escritórios descartáveis de id aleatório (`tenants/t12-…/`), sem tocar o banco. Os objetos criados foram apagados no fim.

| Conferência | Resultado |
| --- | --- |
| Link de envio | sem `x-amz-checksum-*`; `X-Amz-SignedHeaders=content-length;content-type;host`; `X-Amz-Expires=900`; leva o token da sessão do papel |
| Tipo errado no PUT | 403 |
| Tamanho errado no PUT | 403 |
| PUT certo | 200 |
| Link assinado pela sessão do escritório A para chave do escritório B | 403 (etiqueta `tenantId`, AD-202) |
| `peek` antes do envio | `null` (o S3 respondeu `NoSuchKey`, não 403): confirmar antes de enviar dá 409, não 500 |
| `peek` depois | tamanho 34, tipo `application/pdf`, começo `%PDF-` |
| Download assinado | 200, mesmos bytes, `Content-Disposition` com `filename*=UTF-8''Laudo%20t%C3%A9cnico.pdf` |
| Gravação pela API (`put` com checksum só quando exigido) | grava e lê de volta |
| CORS | preflight 403 sem `access-control-allow-origin`: esperado, a stack ainda não tem `AppOrigins` |
| Limpeza | os dois objetos saíram (ficam só como versão apagada, que vence pelo lifecycle) |

## Produção em sa-east-1 (T12 de novo, 2026-12-03, AD-339)

Bucket `ethica-files-838329745472` (conta pessoal, sa-east-1) pelo provider real com a chave nova do `.env.prod.local` (a mesma da Railway), escritórios descartáveis `tenants/t12-…/`, objetos apagados no fim.

| Conferência | Resultado |
| --- | --- |
| Link de envio | host `ethica-files-838329745472.s3.sa-east-1.amazonaws.com`; sem checksum; `content-length;content-type;host`; 900 s |
| Tipo errado / tamanho errado / PUT certo | 403 / 403 / 200 |
| `peek` antes / depois | `null` / 28 bytes, `application/pdf`, `%PDF-` |
| Download assinado | 200, mesmos bytes, `filename*=UTF-8''Laudo%20a%C3%A7%C3%A3o.pdf` |
| `put`/`get` da API | grava e lê |
| Arquivo copiado do bucket antigo | logo do escritório lido pela sessão do papel: 439226 bytes, `image/png` |
| Cópia dos 7 arquivos | tamanho, tipo e MD5 iguais aos do bucket antigo |
| CORS | preflight de `https://ethica-zeta.vercel.app` com `PUT` e `content-type` → 200 com `Access-Control-Allow-Origin` |

A separação entre escritórios é do mesmo modelo conferido em 2026-11-09 e na T12 de us-east-2.

## Pendente

- Com o push: uma foto `<img>` seguindo o 302 pelo repasse da Vercel até o bucket, e anexo, foto da vistoria e download num escritório de teste.
