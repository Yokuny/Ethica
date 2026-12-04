# Pastas por serviço no bucket (PRD-01) — design

**Slug**: `producao-api` · **Data**: 2026-12-03 · Spec: `.specs/features/producao-api/spec.md` (história PRD-01) · Ponto de partida: `.specs/features/producao-api/plans/2026-12-03-pastas-por-servico.md` · Decisão: AD-340

## Respostas da perita (2026-12-03)

| # | Pergunta | Resposta |
| --- | --- | --- |
| 1 | Tudo o que é do serviço junto; o que é do escritório à parte | Concordo |
| 2 | Excluir o serviço apaga também a vistoria (fotos, áudios, assinaturas) e devolve o espaço; o compromisso fica na agenda, sem o serviço | Concordo, mas antes **apresentar os dados e as imagens** que vão sair e **confirmar que a pessoa está ciente** de que apaga o serviço e os dados ligados a ele |
| 3 | Vistoria em compromisso sem serviço | Aceitar vistoria **só** em compromisso ligado a um serviço |
| 4 | Trocar o serviço de um compromisso com fotos: os arquivos acompanham | Sim |
| 5 | PDF e Word do laudo continuam montados na hora; só o PDF anexado fica guardado | Sim |

Com isso a tabela "Assumptions & Open Questions" da spec vale como escrita para as pastas, a exclusão e os arquivos do laudo. A forma das subpastas muda um pouco (abaixo).

## Chaves

Quem grava monta a chave no próprio módulo e grava a chave inteira no registro (como hoje); a leitura sempre usa a chave gravada.

| Arquivo | Chave nova | Onde |
| --- | --- | --- |
| Anexo do serviço | `tenants/<t>/cases/<caseId>/attachments/<uploadId>` | `apps/api/src/modules/case/case.service.ts` (`attachmentKey`) |
| Foto, áudio, assinatura da vistoria | `tenants/<t>/cases/<caseId>/inspections/<appointmentId>/<mediaId>` | `apps/api/src/modules/agenda/inspection.service.ts` (`mediaKey`) |
| Foto do rascunho do laudo | `tenants/<t>/cases/<caseId>/reports/<reportId>/<mediaId>` | `apps/api/src/modules/documents/report.service.ts` (`mediaKey`) |
| PDF de laudo anexado | `tenants/<t>/cases/<caseId>/reports/files/<uploadId>.pdf` | `report.service.ts` (`attachedKey`) |
| Logo do escritório | `tenants/<t>/office/logo/<timestamp>.png` | `apps/api/src/modules/identity/office.service.ts` |
| Logo do responsável técnico | `tenants/<t>/office/signatories/<id>/<timestamp>.png` | `apps/api/src/modules/documents/signatory.service.ts` |

- Laudo anexado: o pedido do link (`POST /expert-reports/file/upload`) passa a levar `caseId` (o web já sabe o serviço), conferido como do escritório; a confirmação monta a mesma chave com o `caseId` dela, então confirmar com outro serviço não acha o envio (`not_found`).
- Foto do rascunho: o laudo já tem `caseId`; `editable()` devolve o laudo.

## Excluir o serviço

- Provider ganha `removeFolder(prefix)`: `ListObjectsV2` paginado + `DeleteObjects` em lotes de até 1000. O papel por escritório já lista com prefixo `tenants/<t>/…` e apaga objetos (AD-202); nada muda na stack. Bucket em memória dos testes ganha o mesmo.
- `caseService.deleteCase` apaga a pasta `tenants/<t>/cases/<caseId>/` **uma vez**, depois de apagar o registro, e devolve à cota os bytes dos anexos. Cada módulo continua devolvendo a cota dos próprios registros, pelo `case:deleted`:
  - `documents`: apaga os laudos e devolve os bytes do PDF anexado e das fotos (sem `remove` por arquivo).
  - `agenda` (novo): apaga as vistorias dos compromissos do serviço, devolve os bytes das mídias e tira o `caseId` dos compromissos, que ficam na agenda sem serviço.
- Como ninguém mais apaga arquivo no assinante, o `storage` sai do payload do `case:deleted` (supersede essa parte da AD-332).
- Envio pendente dentro da pasta: o acerto do próximo pedido de link tenta apagar um arquivo que já não existe (sem erro) e devolve a reserva.
- Versões: o bucket guarda as apagadas por 14 dias (AD-335); a cota é lógica e volta na hora.

### Tela de excluir (resposta 2)

O `ConfirmDialog` do detalhe do serviço passa a mostrar, antes do botão, o que sai junto, lido das consultas que a página já usa (sem rota nova):

- anexos (`legalCase.attachments`, nomes);
- laudos (`reportsQuery({ caseId })`, títulos);
- vistorias (`caseInspectionsQuery(caseId)`, título e data) com as **miniaturas das fotos**;
- frase de que compromissos e lançamentos ficam, sem o serviço.

O botão "Remover" só libera depois de marcar "Estou ciente de que o serviço e os dados ligados a ele serão apagados" (checkbox). Textos por `t()`, falando de serviço (AD-308).

## Vistoria só com serviço (resposta 3)

- `inspectionService.saveInspection` e `startMedia` recusam compromisso sem serviço com a chave que já existe, `inspection_requires_case` (422).
- O registro da vistoria no web (`apps/web/src/routes/_private/field/inspections/details/index.tsx`) mostra a mensagem em vez do formulário quando o compromisso não tem serviço.
- O `updateAppointmentSchema` não consegue tirar o serviço (só trocar), então não há caso de "desligar" a trocar.

## Trocar o serviço do compromisso (resposta 4)

- Provider ganha `move(from, to)`: `CopyObject` (mantém o tipo) + `DeleteObject`, dentro do mesmo escritório (o papel lê e grava no prefixo, AD-202).
- `PATCH /agenda/:id` passa por `inspectionService.updateAppointment(storage, …)` (como a exclusão já passa por `removeAppointment`): atualiza o compromisso e, se o `caseId` mudou e há vistoria, move cada mídia para a pasta do serviço novo e grava a chave nova e o `Case` da vistoria. Fotos dentro do texto do laudo continuam pela rota `/inspections/<appointmentId>/media/<mediaId>`, que não muda.

## Produção

7 arquivos, todos do escritório ETHICA (`6ae91fd8e1b6cc090c0572ab`): 6 mídias da vistoria do serviço `002-2026-ETH` e 1 logo. Depois do código no ar, com o OK do usuário na hora: copiar cada um para a chave nova (mesmo tipo), conferir o tamanho, trocar a chave no registro (`inspections.media.key`, `tenants.logo.key`) e apagar a antiga. Sem script permanente (divergência da spec, que deixava migração fora; registrada no `feature.md`).

## Riscos

- Um envio de mídia em andamento durante a troca de serviço confirma na chave antiga, que o `move` não viu: o arquivo fica na pasta do serviço anterior. Aceito (raro, e o registro guarda a chave certa para ler).
- `DeleteObjects` exige `Content-MD5` ou checksum; com `requestChecksumCalculation: 'WHEN_REQUIRED'` o SDK manda o checksum por ser exigido. Conferir no RustFS e no bucket real.
