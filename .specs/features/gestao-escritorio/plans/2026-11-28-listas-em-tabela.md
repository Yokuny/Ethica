# Listas de itens em tabela (`DataTable`)

Data: 2026-11-28 · Pedido do usuário · Feature: `gestao-escritorio`

## Objetivo

Toda lista de itens do `apps/web` passa a ser renderizada como o Mapa e o Planejamento de rota do campo
(`apps/web/src/routes/_private/field/map/index.tsx`): `DataTable` + `Table*` de `@ethica/ui/components/table`,
com cabeçalho e células só de `TableIdentity`/`TableStack`/`TableStatus`/`Badge`. O `ItemGroup` + `Item` como
cartão de linha sai do sistema e da documentação de padrões, que passa a descrever um formato só.

## Regras da conversão

- Sem componente novo: cada lista monta a sua tabela direto no arquivo.
- Linha que leva a outra tela ou abre diálogo: `TableRow onClick` + `cursor-pointer` (como `parties-table`);
  sai a seta `ArrowUpRight` da linha.
- Ícone de linha (`ItemMedia variant="icon"`) vira `TableIdentity icon` só quando diz algo; situação com
  ícone (`role="img"`) vira selo `TableStatus`/`Badge` em coluna própria.
- Ação da linha (botão, `Select`) na última célula, alinhada à direita.
- Cabeçalho com chaves que já existem no dicionário.

## Arquivos

`apps/web/src/components/{case-picker,case-receipts,csv-import-report,upcoming-appointments}.tsx`,
`apps/web/src/routes/_private/@components/stalled-cases.tsx`, `automation/rules/index.tsx`,
`expert-cases/details/@components/case-{court,finance,inspections,movements,notifications,reports}.tsx`,
`expert-cases/import/@components/csv-columns-review.tsx`, `expert-reports/templates/index.tsx`,
`field/inspections/details/@components/signatures-panel.tsx`, `field/route/@components/{route-places,travel-cost}.tsx`,
`finance/@components/installments-list.tsx`, `parties/details/@components/party-cases.tsx`.

Depois: sair `ItemGroup`, `ItemMedia`, `ItemSeparator` (e o que ficar sem uso) de `packages/ui/src/components/item.tsx`;
comentários antigos em `record.tsx` e `calendar-grid.tsx`.

## Fora do escopo

`Item` que não é lista (`automation-offer`, `DefaultEmptyData`, vitrine do login) e os cartões restaurados pela
AD-299 (`InfoCard`, `LinkCard`, `StepList`).

## Documentação

- Reescrever limpo: `.agents/skills/ethica-web-standards/{SKILL.md,references/visual.md,references/page-patterns.md}`,
  `.agents/skills/ethica-item-typography/SKILL.md` (se citar), `apps/web/DESIGN.md`, `packages/ui/README.md`.
- AD-319 em `.specs/STATE.md` supersede as partes de lista das AD-288, AD-289, AD-290, AD-293 e AD-296 (só o Status delas muda).
- `docs/features/gestao-escritorio/feature.md` (Histórico) e `docs/roadmap.md`.

## Verificação

`pnpm run format`, `pnpm run check`, `(cd apps/web && pnpm run build)` e conferência na tela (1440 e 390 px).
