---
feature: Laudo automatizado
slug: laudos
descricao: Modelos de laudo por seções sim/não com variáveis do processo, parecer técnico e exportação em PDF e Word
data: 2026-12-03
status: concluido
areas: [apps/api, apps/web, packages/contracts, packages/db]
decisoes: [AD-103, AD-107, AD-113, AD-119, AD-121, AD-123, AD-124, AD-125, AD-126, AD-127, AD-181, AD-192, AD-193, AD-332, AD-340]
spec: [.specs/features/laudos]
branches: [feat/laudos]
---

# Laudo automatizado

**Status**: concluido · **Atualizado**: 2026-12-01 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), o código é a fonte da
> verdade. Correlação com o git: `git log --oneline -i --grep='laudos'`.

## O que foi feito

- **Modelos de laudo** (`/expert-reports/templates`): biblioteca padrão (laudo pericial trabalhista e parecer técnico), só leitura e duplicável; modelos do escritório com seções numeradas pelo nível, "apenas título", quebra de página e texto "sim" e "não" num editor rico com "Inserir variável". Só admin e gestor criam e editam.
- **Iniciar laudo** (`/expert-reports/add` ou "Iniciar laudo" no detalhe da perícia): escolhe a perícia, o modelo do tipo certo e marca as seções com a variante de cada uma; o rascunho nasce com os dados do processo preenchidos.
- **Redigir** (`/expert-reports/details`): uma seção por vez, com as variáveis sem valor destacadas e apontadas; remover seção renumera.
- **Exportar** PDF e Word com capa, sumário, seções, cabeçalho e rodapé do escritório; variável sem valor bloqueia exportar e concluir.
- **Concluir**: o laudo fica só para leitura (também na API) e, com "Registrar a entrega", protocola o prazo "Entrega do laudo", lança a movimentação de entrega e avança a etapa da perícia.
- **Parecer técnico** para a perícia em que o escritório é assistente técnico, com o modelo padrão do parecer da diligência (dados preliminares, documentos dos autos, funções pelo PPP, dispositivos de proteção, medições com o perito, impugnação, quesitos complementares e suplementares, parecer e conclusão, considerações finais); as partes saem como reclamante/reclamada ou autor/réu pela justiça.

## Por que

O laudo era escrito fora do Field Desk, redigitando número, partes e datas e repetindo a fundamentação da NR-15/NR-16 (`.specs/features/laudos/spec.md`). O texto é HTML de um editor Tiptap saneado na API por uma allowlist única, a mesma que o PDF (Chromium, AD-119) e o Word sabem desenhar (AD-123, AD-125). As variáveis são resolvidas ao criar, de novo a cada abertura do rascunho (sem gravar), na exportação e na conclusão, para a tela mostrar as mesmas pendências que bloqueiam (AD-126). O número da seção é calculado pela posição e pelo nível, nunca gravado, o que torna a renumeração automática. Os modelos padrão vivem no código e o texto-base é para revisão do perito (AD-127). A IA de redação ficou fora por custo e LGPD (AD-124).

## Como

### `apps/api`

- `apps/api/src/modules/documents/` passa a ser dono de `Report` e `Template` (tabela de ownership em `apps/api/CLAUDE.md`):
  - `report.router.ts` (`/expert-reports/*`, montado em `apps/api/src/app.ts` com `express.json` de 1 MB só nesse prefixo), `report.controller.ts`, `report.schema.ts`.
  - `template.service.ts` / `template.repository.ts` — modelos do escritório, padrão só leitura, clonar, seções e reordenação.
  - `report.service.ts` / `report.repository.ts` — criar, abrir (resolve de novo), editar e remover seção, concluir (o bloqueio de rascunho é o filtro `status: 'draft'` no repository), exportar.
  - `report.library.ts` — os modelos padrão; `report.html.ts` — saneamento, resolução e pendências; `report.variables.ts` — valor de cada variável; `report.templates.ts` — HTML do PDF; `report.docx.ts` — Word com `docx` + `htmlparser2`.
  - `document.layout.ts` ganhou `headerFooter` e `textsHeaderFooter`, usados pelos PDFs antigos, pelo laudo e pelo Word.
- `apps/api/src/modules/notifications/notification.service.ts` — `fileReportDelivery`; o título "Entrega do laudo" é `REPORT_DELIVERY_TITLE` em `packages/contracts/src/schemas/notification.schema.ts`.
- `apps/api/src/modules/case/case.service.ts` emite `case:deleted`; `apps/api/src/events/subscribers/documents.subscriber.ts` exclui os laudos.
- `apps/api/scripts/seed-demo.ts` — modelo do escritório e um laudo em rascunho.

### `apps/web`

- `apps/web/src/routes/_private/expert-reports/` — hub, `list/`, `add/` (seletor de perícia e árvore de seções), `details/` (navegação de seções, editor da seção, diálogo de conclusão) e `templates/` (lista, criar/duplicar, `details/` com o formulário de seção).
- `apps/web/src/components/rich-text-editor.tsx` — Tiptap com a barra, "Inserir variável" e o destaque dos marcadores; `report-labels.ts` — rótulos das variáveis e do status.
- `apps/web/src/query/report.ts`; `canManageReportTemplates` em `apps/web/src/query/session.ts`.
- `apps/web/src/routes/_private/expert-cases/details/@components/case-reports.tsx` — painel de laudos no detalhe da perícia; "Laudos" no grupo "Trabalho" da navegação.

### `packages`

- `packages/contracts/src/schemas/report.schema.ts` — tipos, status, variantes, `REPORT_VARIABLES`, `REPORT_HTML_TAGS`, `numberSections` e os schemas de entrada; chaves de erro em `packages/contracts/src/response/messages.ts`.
- `packages/db/src/models/{report,template}.model.ts`. Sem migração: seed refeito.

## Como testar

```
pnpm vitest run apps/api/src/modules/documentos packages/contracts
pnpm run check && (cd apps/web && pnpm run build)
```

- Dependências novas: `docker compose up --build -d --renew-anon-volumes api web` e `pnpm --filter api run seed:demo`.
- UAT: admin inicia um laudo a partir de uma perícia trabalhista, edita, exporta PDF e Word e conclui com a entrega; gestor duplica o modelo padrão e cria um parecer técnico na perícia cível; operador vê os modelos só para leitura. Evidências em `.specs/features/laudos/validation.md`.

## Pendências

- [ ] Redação com IA (LAU-04): provedor, limite por tenant e LGPD numa spec própria (AD-124) — adiada (AD-145).
- [ ] Texto-base da biblioteca NR-15/NR-16 precisa de revisão técnica e jurídica; atualizar é deploy (AD-127).
- [ ] Sumário do PDF sem número de página (o Word tem, AD-125).
- [ ] Laudo concluído por engano não reabre; só sai excluindo a perícia (AD-126) — spec em `laudo-vistoria` (AD-149).

## Histórico

- 2026-12-03 — Fotos do rascunho e PDF anexado passam a ficar na pasta do serviço (`tenants/<t>/cases/<caseId>/reports/…`); excluir o serviço apaga a pasta inteira e o assinante só devolve a cota (AD-340, `producao-api`).
- 2026-12-02 — "Registrar a entrega" continua chamada direta, sem evento `report:delivered` (AD-337); fotos do rascunho e PDF anexado vão direto ao bucket no plano de `arquivos-s3` (AD-334).
- 2026-12-01 — Conferido com o S3 local: excluir o serviço removeu do bucket o anexo do serviço, o PDF do laudo anexado e a foto do rascunho, e a cota do escritório voltou a zero.
- 2026-12-01 — Excluir o serviço agora remove do bucket o PDF anexado e as fotos dos laudos dele e devolve a cota do escritório; antes só os documentos saíam do banco (AD-332).
- 2026-11-25 — Abas com a contagem ao lado (Todos e cada situação): `GET /expert-reports` devolve `counts` por situação no mesmo `aggregate` da lista. O número é um `Badge` no tamanho padrão, com a cor da situação (`REPORT_STATUS_VARIANT`; Todos em `info`).
- 2026-11-22 — Caminhos de prazo atualizados para `Notification` (`central-notificacoes`, AD-263).
- 2026-11-09 — O modelo padrão de impugnação sai da biblioteca (AD-207, `biblioteca-modelos`).
- 2026-11-09 — Modelos em Biblioteca padrão e Biblioteca do escritório por área, importar PDF/Word e layout da perita como padrão em `biblioteca-modelos` (AD-203 a AD-205); o modelo de impugnação passa a se chamar "Impugnação de laudo pericial trabalhista".
- 2026-11-09 — Modelos de parecer técnico completados com os modelos da perita: o "Parecer técnico" ganha dados preliminares, documentos dos autos considerados, funções exercidas, dispositivos de proteção, parecer técnico e conclusão e considerações finais; novo modelo padrão "Parecer técnico de impugnação" (`standard-technical-objection`, texto-base de periculosidade por eletricidade, NR-16 Anexo 4 e NR-10). Dados do caso de origem viraram variáveis ou campos entre parênteses.
- 2026-11-05 — A situação volta às abas acima da lista (AD-193).
- 2026-11-05 — Lista ordena pelo clique nas colunas Modelo, Situação e Atualizado em; a situação sai das abas e vai para "Filtros"; a tabela passa ao molde de colunas (`@utils/report-columns.tsx`) (AD-192).
- 2026-11-04 — **Detalhes do modelo** (ex.: "limpeza de banheiros") ao salvar o laudo como modelo, ao criar e em "Editar nome e detalhes" no "…" do modelo; aparecem na lista de modelos e na escolha do modelo do laudo (AD-181). `Template.details`; `PATCH /expert-reports/templates/:id` passa a gravar nome e detalhes.
- 2026-11-03 — Laudo feito fora do Field Desk anexado em PDF, concluído com a entrega e salvável como modelo, em `anexar-laudo` (AD-179).
- 2026-11-03 — Iniciar laudo aceita qualquer modelo; o tipo do documento vem do modelo (`partes-servico`, AD-165).
- 2026-11-03 — Novo laudo com OS, responsável técnico, modelo trabalhista da perita, editor em rolagem, item novo, "Faz parte do laudo" e layout em `novo-laudo` (AD-161 a AD-163); modelos padrão viram lista.
- 2026-11-01 — Seções e modelo editáveis no rascunho e marcar subseção marca a seção-mãe (resolve a pendência da numeração) em `laudo-montagem` (LMO-01).
- 2026-11-01 — Reabrir e excluir laudo concluído e fotos/anotações da vistoria no laudo especificados em `laudo-vistoria` (AD-149).
- 2026-11-01 — Caminhos e nomes de código citados aqui passam ao inglês (feature `english-naming`, AD-139/AD-140).
- 2026-11-01 — Concluir com a entrega também põe a fase "aguardando manifestação das partes"; modelos seguem a permissão `templates` da matriz (`docs/features/gestao-escritorio/feature.md`, AD-133, AD-137).
- 2026-10-31 — Fotos da vistoria no laudo (`img` restrito às mídias do tenant, no PDF e no Word) e variáveis de campo da última vistoria feita, usadas no modelo padrão em "Metodologia e vistoria" e "Atividades exercidas" (`docs/features/campo-vistorias/feature.md`, AD-129, AD-130).
- 2026-10-31 — Implementado LAU-01, LAU-02, LAU-03, LAU-05 e LAU-06 (AD-123 a AD-127); validação em `.specs/features/laudos/validation.md`. Divergências do design: o rascunho passou a ser resolvido de novo a cada abertura (achado na UAT: a tela mostrava pendência que a exportação já resolvia); o limite de 1 MB do JSON ficou no prefixo `/expert-reports` em `app.ts`, porque o parser global corre antes da rota; `[DATA_VISTORIA]` lê `appointmentService.listByCase` em vez de uma função nova; o status do laudo tem rótulo próprio ("Concluído") em vez da chave `completed` da perícia.
- 2026-10-31 — Pendência atualizada: a base de documentos (`documentos-pdf`, AD-119 a AD-122) está pronta para o laudo reaproveitar.
- 2026-10-31 — Spec criada (`.specs/features/laudos/spec.md`).
