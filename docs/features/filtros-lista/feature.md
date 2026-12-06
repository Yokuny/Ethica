---
feature: Filtros das listas
slug: filtros-lista
descricao: Botão "Filtros" das listas com opções marcáveis, várias por filtro, e exportação da lista em CSV, Excel ou PDF
data: 2026-11-28
status: concluido
areas: [apps/api, apps/web, packages/contracts]
decisoes: [AD-193, AD-218, AD-223, AD-241, AD-307, AD-308, AD-350]
spec: [.specs/features/filtros-lista]
branches: [main]
---

# Filtros das listas

**Status**: concluido · **Atualizado**: 2026-11-27 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), o código é a fonte da verdade.
> Correlação com o git: `git log --oneline -i --grep='filtros-lista'`.

## O que foi feito

- No menu "…" de Serviços e do Histórico de auditoria, "Filtros prontos" aplicam um grupo de filtros pelo endereço da tela (AD-307, AD-308).
- Em Serviços, Varas e Diário de bordo, "Filtros" abre uma lista curta com o nome de cada filtro e, ao lado, o que
  está aplicado. Um clique no filtro mostra as opções dele (busca quando a lista é longa, marcação em cada opção e
  "Limpar") ou os campos (número de controle, período), com seta para voltar.
- Cada filtro de opções aceita várias opções: a lista traz o que bate com qualquer uma delas.
- Listas com um filtro só (Partes) seguem com o menu de um clique (AD-193).
- No fim da linha de filtros e busca, um ícone de exportar abre o menu: "Em tela" ou "Todos os filtrados" e o formato
  (CSV, Excel ou PDF) — em Serviços, Prazos e Alertas, Laudos, Financeiro, Partes, Oportunidades, Diário de bordo,
  Varas e busca no Datajud. Varas e Datajud já mostram tudo o que foi filtrado/carregado e só exportam o que está
  em tela (AD-223).

## Por que

A coluna de seletores empilhados ficava longa e feia; a perita enviou o desenho de lista com busca e marcação e
escolheu poder marcar várias opções por filtro (AD-218). A exportação leva a lista filtrada para planilha ou papel;
o arquivo é gerado no navegador, sem endpoint novo por lista (AD-223).

## Como

- `apps/web/src/components/data-table.tsx` — `TableFilters` com `items` (lista → passo do filtro) ou `options`
  (filtro único); `TableFilterItem` é de opções (`items`, `value[]`, `onChange`) ou de campos (`summary`, `content`).
- Filtros de cada tela: `apps/web/src/routes/_private/expert-cases/@hooks/use-cases-filters.tsx`,
  `apps/web/src/routes/_private/court-divisions/@hooks/use-court-divisions-filters.ts`,
  `apps/web/src/routes/_private/_admin/activity-log/@hooks/use-activity-log-filters.tsx`. No endereço da tela os
  filtros são listas.
- Exportação: `DataTable` com a prop `export` (`title`, `columns`, `rows` e `fetchPage` para "Todos os filtrados",
  que lê a API de 100 em 100); arquivos em `apps/web/src/lib/helpers/tableExport.helper.ts` (CSV `;` com BOM,
  `write-excel-file` e `jspdf-autotable` carregados no clique). As colunas do arquivo de cada lista ficam ao lado das
  colunas da tabela (`*ExportColumns`).
- `packages/contracts/src/schemas/query-list.schema.ts` — `queryListSchema`: a chave repete na URL e vira lista.
  Usado em `apps/api/src/modules/case/case.schema.ts`, `court-division.schema.ts` (cidades por várias UFs) e
  `packages/contracts/src/schemas/activityLog.schema.ts`; os repositórios filtram com `$in`.

## Como testar

```
pnpm vitest run packages/contracts/src/schemas/query-list.schema.unit.test.ts apps/web/src/components/data-table.unit.test.tsx
```

- UAT: Serviços → Filtros → Status → marcar duas opções; a lista traz as duas e o filtro mostra "2". Varas → UF com
  duas marcadas → Cidade lista as cidades das duas.

## Pendências

- [x] Conferir na tela os "Filtros prontos" de Serviços e do Histórico de auditoria (2026-12-06).
- [ ] Conferir as telas no celular (não foi possível abrir o sistema local nesta sessão).
- [ ] Conferir a exportação na tela real (botão, menu e os três arquivos) — a sessão de 2026-11-14 não conseguiu
  entrar no sistema local; o componente tem teste e os arquivos foram gerados à parte.

## Histórico

- 2026-12-06 — Coluna `fit` das listas (OS, data, valor, tipo) volta a ficar em uma linha: o `text-pretty` do título do `TableStack` define `text-wrap` e desfazia o `whitespace-nowrap`; agora o título leva `text-nowrap` quando a coluna é `fit` (`apps/web/src/components/data-table.tsx`). Achado na conferência na tela local, junto com os filtros prontos de Serviços e do Histórico, a "Visão completa" e o tooltip da coluna Serviço em Notificações, conferidos.
- 2026-12-05 — Filtros em lista na URL (Serviços, Notificações, Varas, Automação, Histórico de auditoria) com valor fora do formato abrem a lista sem aquele filtro, em vez de "Something went wrong!" (AD-350). Validação `.specs/features/gestao-escritorio/plans/2026-12-05-validacao-entregas.md`.
- 2026-11-28 — "Visão completa" no fim dos "Filtros prontos" de Serviços: limpa todos os filtros e a busca (o `clearFilters` de `use-cases-search`). Correção: nome cortado em uma linha no título de uma célula (contratante em Serviços) passava por cima da coluna seguinte porque o `ItemTitle` é `w-fit`; o `TableStack` limita o título a `max-w-full` (`apps/web/src/components/data-table.tsx`).
- 2026-11-27 — Filtro "Tipo de serviço" com um parâmetro só, `serviceType` (AD-310, `servico-enums`); "Serviços finalizados" passa a trazer as Parcerias finalizadas.
- 2026-11-27 — Filtros prontos de Serviços falam só de serviço (AD-308): "Serviços em andamento" e "Serviços finalizados" no lugar de "Ocultar finalizados", "Perícias em andamento" e "Assistências técnicas em andamento". Ambos usam o filtro novo **Situação** (Em andamento / Finalizados) do "Filtros", com `situation` na API (`apps/api/src/modules/case/case.repository.ts`).
- 2026-11-27 — "Filtros prontos" no menu "…" de Serviços ("Ocultar finalizados", "Perícias em andamento", "Assistências técnicas em andamento") e do Histórico de auditoria (Hoje, Últimos 7 dias, Exclusões, Entradas no sistema, Financeiro), em vez de filtro salvo (AD-307). O pronto escreve só as suas chaves no endereço da tela, somando aos filtros já aplicados; "Filtros" mostra e "Limpar" remove. Listas em `@consts/*-presets.ts` de cada tela; `toCalendarDate` passa a ser exportado de `apps/web/src/components/date-picker.tsx` (o `range-picker` da Logística usa o mesmo). Sem conferência na tela: o login local pede passkey.
- 2026-11-27 — "Marcar todas" e "Limpar" sobem para logo abaixo da busca do filtro, antes das opções (antes ficavam no fim do quadro).
- 2026-11-27 — Pedido da perita: filtrar "todas as opções, exceto". Cada filtro de opções ganha "Marcar todas" ao lado de "Limpar" (`TableFilterChecklist` em `apps/web/src/components/data-table.tsx`): marca todas e a pessoa desmarca as exceções; com todas menos algumas marcadas, o resumo do filtro mostra "Todas, exceto <opção>" (ou quantas ficaram de fora). Sem mudança na API: a lista segue filtrando pelas opções marcadas. Vale para todas as listas com "Filtros".
- 2026-11-20 — Todas as listas com a mesma regra de largura de coluna (`TableStack width`: `fit` em uma linha, `text` na faixa de texto longo) e selo de status em uma linha (AD-241). Sem conferência na tela: o login local pede passkey.
- 2026-11-19 — `ToggleGroup` sem divisores entre os itens: uma borda só na barra e a caixa tingida só no marcado (AD-235).
- 2026-11-14 — Exportar lista em CSV, Excel ou PDF, em tela ou todos os filtrados (AD-223).
- 2026-11-11 — Criada: lista de filtros com opções marcáveis, várias por filtro (AD-218).
