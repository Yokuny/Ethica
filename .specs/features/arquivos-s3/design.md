# Arquivos direto no S3 — design

**Slug**: `arquivos-s3` · **Data**: 2026-12-02 · Spec: `.specs/features/arquivos-s3/spec.md` · Decisões: AD-334 a AD-338

## Evidência colhida no planejamento (RustFS local, 2026-12-01)

Script descartável contra o `ethica-s3` (porta 19000), objetos de teste apagados depois:

| Teste | Resultado |
| --- | --- |
| PUT assinado com `signableHeaders: ['content-type','content-length']`, tipo errado | 403 `SignatureDoesNotMatch` |
| Mesmo link, corpo maior | 403 |
| PUT assinado **sem** `signableHeaders` (padrão do presigner) | assina só `content-length;host`: **tipo errado passa (200)** |
| POST com política (`content-length-range`, `eq $Content-Type`) | barra tamanho (400) e tipo (400) |
| `GetObject` com `Range: bytes=0-7` | 206, `ContentRange: bytes 0-7/<total>` e `ContentType`: uma chamada dá tamanho real, tipo e primeiros bytes |
| CORS no bucket (`PutBucketCors`) | aceito; preflight devolve `Access-Control-Allow-Origin`, **sem** `Access-Control-Allow-Credentials` |

Tudo acima foi só no RustFS. No S3 de verdade ainda não foi provado: a etiqueta do papel barrando link de outro escritório, a recusa de tipo/tamanho e o CORS (task T12), nem se o presigner da versão do repo põe `x-amz-checksum-*` no link (o que pode quebrar o PUT do navegador no S3).

O usuário do `.env.prod.local` é `ethica-files-api` (só assume o papel): não altera a stack. A atualização fica com o usuário (`plans/2026-12-02-prompt-stack-aws.md`).

## Escolhas

### PUT assinado, não POST com política (AD-334)

O navegador já sabe o tamanho exato antes de pedir o link, e o envio de hoje já é `fetch` com o arquivo no corpo (`sendFile` em `apps/web/src/lib/api/client.api.ts`). PUT assinado com `Content-Type` e `Content-Length` na assinatura limita os dois com uma URL só e o mesmo formato de envio; o POST exige montar `FormData` com os campos da política e devolve outra forma de erro. Ponto que não pode escapar: **`signableHeaders` explícito**, senão o tipo não é conferido (tabela acima).

### Link assinado pela sessão do papel do escritório

`getSignedUrl` usa o `S3Client` do escritório (`clientFor(key)` em `apps/api/src/providers/file-storage.ts`), cuja credencial é a sessão do `ethica-files-tenant` com a etiqueta `tenantId`. O link carrega o token dessa sessão: a política do papel (`tenants/${aws:PrincipalTag/tenantId}/*`) continua valendo no pedido feito pelo navegador, então um link de outro prefixo é recusado pela AWS. O link morre junto com a sessão: antes de assinar, o provider confere que a credencial do escritório vale ainda pelo menos 15 minutos e, se não, cria o cliente de novo (força sessão nova). Sessão do papel: até 1 hora (`MaxSessionDuration: 3600`).

### Confirmação por leitura parcial, não `HeadObject`

`HeadObject` só devolve o tipo que o navegador declarou. Um `GetObject` com `Range: bytes=0-15` devolve na mesma chamada o tamanho total (`ContentRange`), o tipo e os primeiros bytes, que a API compara com a assinatura do formato. Permissão: `s3:GetObject`, que o papel já tem.

Assinaturas conferidas (um mapa no contrato, ao lado dos limites):

| Tipo | Início |
| --- | --- |
| `application/pdf` | `%PDF-` |
| `image/jpeg` | `FF D8 FF` |
| `image/png` | `89 50 4E 47` |
| `image/webp` | `RIFF` … `WEBP` |
| `audio/webm` | `1A 45 DF A3` |
| `audio/mp4` | `ftyp` no byte 4 |
| `.docx`, `.xlsx`, `application/zip`, `application/x-zip-compressed` | `PK 03 04` |
| `application/msword`, `application/vnd.ms-excel` | `D0 CF 11 E0` |
| `text/plain`, `text/csv` | sem assinatura: só tamanho e tipo |

### Envio pendente e acerto sem worker

Nova collection `pending_uploads` (`packages/db/src/models/pending-upload.model.ts`), dono `identity` (é a cota do escritório, AD-038):

| Campo | |
| --- | --- |
| `Tenant` | escritório |
| `key` | chave no bucket, única |
| `bytes`, `mime` | o que o link permite |
| `expiresAt` | pedido + 30 min (link de 15 + folga) |

`apps/api/src/modules/identity/office.service.ts` ganha três funções e nada mais:

- `startUpload(storage, tenantId, { key, mime, bytes })` → acerta os pendentes vencidos do escritório (apaga o arquivo do bucket, ignora "não existe", devolve a cota, apaga o pendente); se já há pendente com a mesma chave, só assina de novo; senão reserva a cota e cria o pendente. Devolve `{ url, headers }`.
- `finishUpload(storage, tenantId, key)` → sem pendente: `not_found` (venceu ou já confirmado; quem chama trata a repetição, ver abaixo). Lê o começo do arquivo; ausente: `upload_not_received` (409, o navegador pode reenviar com o mesmo link enquanto vale). Tamanho, tipo ou assinatura diferentes: apaga o arquivo, devolve a cota, apaga o pendente, `upload_mismatch` (422). Bateu: apaga o pendente e devolve `{ bytes, mime }`. A cota fica reservada: passa a ser do arquivo.
- `reserveFile` / `returnFile` continuam para os fluxos que seguem pela API (logos).

Se gravar a referência falhar depois do `finishUpload`, o fluxo apaga o arquivo e devolve a cota, como hoje (`releaseAttachment`, `removeMedia`).

O acerto preguiçoso só roda quando o escritório pede outro link; um pendente esquecido segura a cota até lá. Aceito: a cota só pesa quando o escritório envia, e é justamente aí que o acerto roda.

### Repetição sem duplicar (fila offline, reenvio)

- Mídia da vistoria e foto do laudo já têm `mediaId` gerado no aparelho: a chave é determinística. Pedir o link de uma mídia já gravada devolve `{ done: true }` sem link; confirmar uma mídia já gravada devolve o registro atual.
- Anexo do serviço e PDF anexado: o id (`randomUUID`) nasce no pedido do link e volta ao navegador; confirmar de novo um id já gravado devolve o registro atual.

### Leitura

| Onde aparece | Como lê | Por quê |
| --- | --- | --- |
| `<img>`/`<audio>` (foto e assinatura da vistoria, foto do laudo) | mesmo endereço da API, resposta **302** para o link assinado | endereços já gravados no HTML dos laudos (`photo-grid-dialog.tsx`, `rich-text-editor.tsx`) seguem valendo; `<img>` não usa CORS |
| Download por `fetch` (anexo, PDF anexado; `useFileDownload`, `pdf-preview-dialog`) | API devolve JSON `{ url, name }`; `getFile` em `client.api.ts` baixa a URL **sem** credencial | `fetch` com `credentials: 'include'` seguindo redirecionamento até o bucket exige `Access-Control-Allow-Credentials`, que o RustFS não manda; a mudança fica num lugar só (`getFile`) e as telas não mudam |
| PDF/Word gerado, fotos dentro do PDF, logos, ZIP | continuam por `storage.get` na API | a API monta o arquivo |

O link de leitura leva `ResponseContentDisposition` com o nome (`filename*` UTF-8) para quem abrir direto.

### CORS

`infra/aws/file-storage.yml` ganha o parâmetro `AppOrigins` (lista, vazio por padrão) e `CorsConfiguration` só quando ele tem valor: `GET`, `PUT`, `HEAD`; cabeçalhos `content-type`; `MaxAge 3000`. Enquanto não há domínio próprio, produção fica sem CORS e o envio direto não funciona lá: a implementação só vai ao ar depois que `AppOrigins` tiver a origem (pode ser o endereço da Vercel). Local: `RUN_BOOK.md` ganha o `PutBucketCors` do bucket `ethica` para `http://localhost:15173` e `http://localhost:15174`.

### Clientes por escritório

No `Map` de `file-storage.ts`: ler move a entrada para o fim (`delete` + `set`); passou de 100 escritórios, apaga o primeiro e chama `client.destroy()`. Sem classe nem camada nova.

### `case:deleted`

- `apps/api/src/events/subscribers/automation.subscriber.ts` (novo) → `automationService.removeByCase(tenantId, caseId)` apaga o `CaseCourtSync`.
- `apps/api/src/events/subscribers/prospecting.subscriber.ts` (já ouve `user:deleted`) ganha `case:deleted` → `prospectingService.unlinkCase(tenantId, caseId)` tira o campo `Case` do `Lead` (`packages/db/src/models/lead.model.ts`).

### `fileDelivery` fica chamada direta

AD-039: evento só para efeito cuja resposta não depende. "Registrar a entrega" muda a fase e o prazo que a tela mostra logo depois de concluir o laudo; com evento, a falha ficaria só no log e a fase poderia aparecer atrasada. Fica como está (AD-337).

## Mapa de cada ponto

| Ponto | Hoje | Depois |
| --- | --- | --- |
| Anexo do serviço (`case.service.ts` `addAttachment`, `POST /expert-cases/:id/attachments` com `fileBody`; web em `apps/web/src/query/case.ts`) | corpo pela API | `POST /expert-cases/:id/attachments/upload` → `{ attachmentId, url, headers }`; `POST /expert-cases/:id/attachments/:attachmentId/confirm`; `fileBody` sai da rota |
| Download do anexo (`getAttachment`) | bytes | JSON `{ url, name }` |
| Excluir anexo / serviço | `remove` + `returnFile` | igual |
| Mídia da vistoria, inclusive assinatura (`type=signature`) (`inspection.service.ts` `uploadMedia`, `PUT /inspections/:appointmentId/media/:mediaId`) | `PUT …/media/:mediaId` com corpo | `PUT …/media/:mediaId/upload` (`type`, `caption`, `mime`, `bytes`) → `{ url, headers }` ou `{ done }`; `POST …/media/:mediaId/confirm` |
| Leitura da mídia (`getMedia`) | bytes | 302 |
| Foto do laudo no PDF (`readReportPhoto`, `readPhoto`) | `storage.get` | igual |
| Foto do rascunho (`report.service.ts` `uploadMedia`) | corpo | `…/media/:mediaId/upload` + `confirm`, mesmo `src` devolvido |
| Leitura da foto do laudo (`getMedia`, hoje com `Cache-Control: … immutable` de 1 ano) | bytes | 302 com `Cache-Control: private, max-age=600` (menor que a validade do link) |
| PDF anexado (`attachReport`, `POST /expert-reports/file`) | corpo, confere `%PDF-` | `POST /expert-reports/file/upload` → `{ fileId, url, headers }`; `POST /expert-reports/file/:fileId/confirm` (`caseId`, `name`, `recordDelivery`); `fileBody` sai da rota |
| Download e prévia do PDF anexado (`GET /expert-reports/:id/pdf` → `generatePdf` → `attachedPdf`; único chamador é `reportPdf` em `report.controller.ts`) | bytes | JSON `{ url, name }` só quando o laudo é anexado; o laudo gerado continua devolvendo o PDF montado. `getFile` distingue pelo `Content-Type` da resposta |
| Modelo a partir do PDF anexado (`attachedAsTemplate`) | `storage.get` | igual |
| Logos (`office.service.ts`, `signatory.service.ts`) | corpo e bytes | igual |
| Importações (`fileBody` de CSV e PDF) | corpo | igual |
| `deleteByCase`, `deleteReport`, `removeAppointment` | `remove` + `returnFile` | igual |
| Web: `sendFile` nos quatro fluxos (`query/report.ts`, `lib/offline/sync.ts`, anexos do serviço) | um `fetch` à API | `uploadFile(path, file, type)` em `client.api.ts`: pede o link, envia, confirma |
| Web: `getFile` | blob da API | se a resposta é JSON com `url`, baixa a URL sem credencial |

`FileStorage` (`apps/api/src/providers/file-storage.ts`) ganha `signUpload(key, mime, bytes)`, `signDownload(key, name?)` e `peek(key)` (leitura parcial: `{ bytes, mime, head } | null`). Os e2e já declaram um `FileStorage` falso (`case-attachment.router.e2e.test.ts`, `report.router.e2e.test.ts`, `office.router.e2e.test.ts`) e ganham as três funções.

## Chaves de erro novas

`upload_not_received` (409) e `upload_mismatch` (422) em `API_MESSAGE_KEYS` e no dicionário, depois de buscar se já existe chave equivalente.

## Riscos

- Produção sem CORS até haver origem em `AppOrigins`: não publicar o web novo antes.
- Redirecionamento guardado em cache além da validade do link quebraria a imagem: o 302 sai com `max-age` menor que 15 minutos.
- Link vazado vale 15 minutos e só para aquela chave; o PUT pode sobrescrever a mesma chave até vencer, mesmo depois de confirmado (a versão anterior fica 14 dias). Aceito.
