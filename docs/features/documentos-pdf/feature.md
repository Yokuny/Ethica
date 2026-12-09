---
feature: Base de documentos
slug: documentos-pdf
descricao: Identidade do escritório, dados profissionais, PDFs (ficha, checklist, prazos, financeiro, paradas) e exportação ZIP
data: 2026-12-09
status: concluido
areas: [apps/api, apps/web, packages/contracts, packages/db, infra]
decisoes: [AD-103, AD-107, AD-113, AD-118, AD-119, AD-120, AD-121, AD-122, AD-172, AD-216, AD-217, AD-224, AD-349]
spec: [.specs/features/documentos-pdf]
branches: [feat/documentos-pdf]
---

# Base de documentos

**Status**: concluido · **Atualizado**: 2026-11-14 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`, `infra`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), o código é a fonte da
> verdade. Correlação com o git: `git log --oneline -i --grep='documentos-pdf'`.

## O que foi feito

- **Escritório** (`/office`, só admin): nome do escritório, logo, cabeçalho e rodapé dos documentos com marcadores e com fonte, tamanho e alinhamento de cada um (PDF e Word), uso do armazenamento e exportação de dados com as últimas exportações.
- **Dados profissionais** na conta de cada usuário: CPF, registro profissional e formação.
- **PDFs** gerados no servidor com a identidade do escritório: ficha da perícia e checklist de campo (menu "…" do detalhe da perícia); cronograma de prazos, perícias paradas e relatório financeiro do período em `/reports`.
- **Movimentações** da perícia (entrega do laudo, notificação de honorários, intimação para esclarecimentos ou laudo complementar), lançadas no detalhe; definem a perícia parada.
- **Exportação** de todos os dados do tenant em ZIP de CSVs (LGPD), com registro de quem e quando.

## Por que

O perito precisava de papel para a vistoria, relatórios para o escritório e o contador e da identidade do escritório nos documentos técnicos; é também a base do laudo (`laudos`). O PDF é HTML → Chromium headless (AD-119) para que o HTML do editor do laudo vire PDF sem conversão. Arquivos do tenant ficam num storage S3 com cota de 1 GB (AD-120), decidido já para as fotos da onda 5. Cabeçalho/rodapé são texto simples com marcadores e as movimentações são lançadas à mão (AD-121); escopo e formato da exportação na AD-122. Operador não vê valores em nenhum PDF (AD-107).

## Como

### `apps/api`

- `apps/api/src/modules/documents/` — módulo novo (desde `laudos`, dono de `Report` e `Template`, AD-126): `documents.router.ts` (`/documents/*`, papéis por rota), `documents.service.ts` (junta os dados pelos services de `case`, `agenda`, `finance`, `prospecting`, `identity`; CSV e ZIP da exportação), `documents.templates.ts` (um documento = função pura dados → HTML) e `document.layout.ts` (CSS de impressão, escape, rótulos pt-BR e a troca dos marcadores no cabeçalho/rodapé).
- `apps/api/src/providers/pdf-renderer.ts` — Chromium via `puppeteer-core`, um navegador por processo, sem JavaScript na página. `apps/api/src/providers/file-storage.ts` — bucket privado S3 (`@aws-sdk/client-s3`). Os dois são criados em `apps/api/src/app.ts` e injetáveis nos testes; o CORS expõe `Content-Disposition` para o web ler o nome do arquivo.
- `apps/api/src/modules/identity/office.*` — `/tenant/office` (nome em `PUT /tenant/office/name`, texto, logo com cota reservada no mesmo update, registro de exportação, identidade para os PDFs). `account.*` ganhou `GET /me/profile` e os dados profissionais.
- `apps/api/src/modules/case/` — `POST/DELETE /expert-cases/:id/movements` e `listStalled` (regra dos 60 dias em `case.service.ts`); funções `listForExport` nos services de cada módulo e `reportPeriod`/`caseSummary` em `finance/transaction.service.ts`.

### `apps/web`

- `apps/web/src/routes/_private/_admin/office/index.tsx` — página única do escritório em etapas numeradas (`apps/web/src/components/step-list.tsx`), cada etapa com o próprio salvar; os formulários de cada etapa em `@components/`.
- `apps/web/src/routes/_private/reports/index.tsx` — uma página só em etapas (`StepList`/`StepItem`): uma etapa por relatório com Visualizar PDF e Gerar PDF (`@components/pdf-actions.tsx`) e, para quem vê o Financeiro, o período De/Até (`@components/finance-report-form.tsx`) (AD-227).
- `apps/web/src/routes/_private/expert-cases/details/` — menu de PDFs e `@components/case-movements.tsx`.
- `apps/web/src/routes/_private/account/` — dados profissionais no formulário de perfil.
- `apps/web/src/lib/api/client.api.ts` (`getFile`) e `apps/web/src/hooks/useFileDownload.ts` — download dos arquivos gerados.

### `packages`

- `packages/contracts/src/schemas/document.schema.ts` (marcadores, limites, cota, dias de perícia parada, período do relatório), `case.schema.ts` (tipos de movimentação), `account.schema.ts` (dados profissionais).
- `packages/db/src/models/tenant.model.ts` (cabeçalho, rodapé, logo, `storageBytes`, `dataExports`), `user.model.ts`, `case.model.ts` (`movements`). Sem migração: seed refeito.

### Infra

- `Dockerfile.dev` instala `chromium` e `fonts-liberation`; `docker-compose.yml` sobe `s3` (RustFS, porque as imagens públicas do MinIO saíram do Docker Hub) e `s3-init`; variáveis em `.env.example`; detalhes em `RUN_BOOK.md`.

## Como testar

```
pnpm vitest run apps/api/src/modules/documentos apps/api/src/modules/identity packages/contracts
```

- UAT: `docker compose up --build -d --renew-anon-volumes api web`, `pnpm --filter api run seed:demo`; admin em `/office` (logo, cabeçalho, exportar), detalhe de uma perícia → "…" → ficha/checklist, `/reports`; repetir como operador (sem financeiro). Evidências em `.specs/features/documentos-pdf/validation.md`.

## Pendências

- [ ] Protocolar o prazo "Entrega do laudo" ou receber parcela não lança movimentação sozinho (AD-121).
- [ ] Imagem de produção da API (hoje só existe `Dockerfile.dev`) precisa do Chromium e das variáveis `S3_*` — spec em `producao-api` (AD-146).
- [ ] Gerar PDF é síncrono na requisição; com volume, avaliar fila ou limite de páginas simultâneas.

## Histórico

- 2026-12-09 — Nome do escritório editável: primeira etapa do Escritório, com rota própria (`PUT /tenant/office/name`, só admin) e a mesma regra do cadastro (`officeNameSchema`, 3 a 120 caracteres). Ao salvar, o menu troca o nome na hora. Antes o nome só era definido no cadastro.
- 2026-12-05 — A exportação ZIP leva o `historico-auditoria.csv` com o diário de bordo do escritório (AD-349).
- 2026-12-05 — Marcador `[NUMERO_OS]` no cabeçalho e no rodapé do Escritório e de quem assina: vira a OS do serviço na ficha, no checklist e no laudo (PDF e Word); fica vazio nos documentos de vários serviços e no termo de vistoria. A lista de marcadores da tela sai de `DOCUMENT_MARKERS` (`packages/contracts/src/schemas/document.schema.ts`). Conferido na ficha local e, depois do deploy, em produção: o rodapé do escritório ETHICA passou a usar `[NUMERO_OS]` (com o OK do usuário) e a ficha sai com "OS: 024-2026-ETH".
- 2026-12-05 — PDFs falam de serviço (AD-308): "Perícias paradas" vira "Serviços parados" (arquivo `servicos-parados.pdf`, "Nenhum serviço parado.") e "Ficha da perícia" vira "Ficha do serviço", como na tela.
- 2026-12-05 — Número do processo não quebra mais nas colunas do cronograma de prazos e dos serviços parados (classe `nowrap` em `document.layout.ts`). Conferido na prévia local dos dois relatórios.
- 2026-11-15 — Relatórios vira uma página só em etapas, no desenho do Escritório: cronograma de prazos, serviços parados e relatório financeiro (só para quem vê o Financeiro), cada um com prévia e PDF; saem os cartões e as páginas `/reports/*`, e o link de serviços parados no Início leva a `/reports` (AD-227, supersede AD-216).
- 2026-11-14 — Etapas do escritório seguem o bloco `@shadcnblocks/process1` (título grande, estrela laranja, quinas vermelhas, recuo da lista); o bloco foi lido e não ficou no projeto (AD-224).
- 2026-11-14 — Escritório volta a ser uma página só, um formulário em etapas numeradas (logo, cabeçalho e rodapé, OS, responsáveis técnicos, aviso de agendamento, armazenamento, exportação), cada uma com o próprio salvar; as páginas por assunto saem (AD-224, supersede AD-217).
- 2026-11-11 — Escritório vira página de entrada com cartões (como Prospecção) e cada assunto ganha página própria: identidade dos documentos, controle de OS, responsáveis técnicos, aviso de agendamento e dados do escritório (AD-217).
- 2026-11-11 — Relatórios vira página de entrada com cartões (como Laudos) e cada relatório ganha página própria, melhor no celular; o atalho de serviços parados do Início abre direto o relatório deles (AD-216, supersede AD-211).
- 2026-11-09 — Tela Relatórios em linhas (ícone e nome, conteúdo do PDF e botões), no desenho enviado pela perita (AD-211).
- 2026-11-03 — Calibri, Cambria e Source Sans Pro no cabeçalho e no rodapé (e no layout do laudo). No PDF saem com Carlito, Caladea e Source Sans 3, instaladas no `Dockerfile`, quando a fonte original não existe no servidor.

- 2026-11-03 — Fonte, tamanho e alinhamento do cabeçalho e do rodapé passam a três ícones ao lado do nome do campo, no Escritório.

- 2026-11-03 — Cabeçalho e rodapé com fonte, tamanho e alinhamento (`headerStyle`/`footerStyle` no `Tenant`, `PDF_FONTS` em `document.layout.ts`), também no Word do laudo (AD-172).

- 2026-11-01 — Imagem de produção especificada em `producao-api` (AD-146).
- 2026-11-01 — Caminhos e nomes de código citados aqui passam ao inglês (feature `english-naming`, AD-139/AD-140).
- 2026-11-01 — `Tenant.dataExports` saiu: quem exportou vai ao diário de bordo; perícia suspensa não conta como parada; valores dos PDFs seguem a matriz (`docs/features/gestao-escritorio/feature.md`, AD-133, AD-134, AD-137).
- 2026-10-31 — O checklist de campo usa as listas de agentes e documentos do contrato (`INSPECTION_AGENTS`, `INSPECTION_DOCUMENTS`), as mesmas do registro de vistoria (`campo-vistorias`, AD-130); a cota de arquivos agora também é usada pelas mídias da vistoria.
- 2026-10-31 — `document.layout.ts` ganhou `headerFooter`/`textsHeaderFooter` para o laudo e o Word reaproveitarem; o módulo passou a ter os models do laudo (`docs/features/laudos/feature.md`).
- 2026-10-31 — Implementado DOC-01 a DOC-04 (AD-119 a AD-122); validação em `.specs/features/documentos-pdf/validation.md`. Divergências do design: storage local é RustFS em vez de MinIO (imagens públicas do MinIO indisponíveis); o CORS passou a expor `Content-Disposition`, achado na UAT.
- 2026-10-31 — Spec criada (`.specs/features/documentos-pdf/spec.md`).
