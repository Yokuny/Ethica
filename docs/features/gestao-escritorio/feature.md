---
feature: Gestão do escritório
slug: gestao-escritorio
descricao: Matriz de permissões por membro, diário de bordo, fase e situação da perícia, honorário do assistente técnico e início configurável
data: 2026-12-05
status: concluido
areas: [apps/api, apps/web, packages/contracts, packages/db, harness]
decisoes: [AD-103, AD-113, AD-121, AD-126, AD-133, AD-134, AD-135, AD-136, AD-137, AD-138, AD-319, AD-348]
spec: [.specs/features/gestao-escritorio]
branches: [feat/gestao-escritorio]
---

# Gestão do escritório

**Status**: concluido · **Atualizado**: 2026-11-28 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`, `harness`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), o código é a fonte da
> verdade. Correlação com o git: `git log --oneline -i --grep='gestao-escritorio'`.

## O que foi feito

- **Matriz de permissões por membro**: cada membro tem módulo × ação (ver, inserir, editar, excluir). No convite o admin escolhe o perfil (Gestor ou Operador), a matriz vem com o preset dele e pode ser ajustada; em Usuários, "Permissões" ajusta depois. O admin tem tudo e é o único em usuários, escritório, diário e exportação. Menu, rotas, botões, blocos do início e valores financeiros seguem a matriz.
- **Diário de bordo** (`/activity-log`, só admin): quem, quando, módulo, ação e registro (com link quando há detalhe) de toda escrita, exportação e entrada no sistema, com filtros de período, pessoa, módulo e ação; guarda de 1 ano. As últimas exportações do escritório vêm do diário.
- **Fase detalhada e situação da perícia**: além da etapa, uma fase opcional (ex.: "Respondendo impugnação") e a situação ativa, suspensa (desistência, destituição, acordo) ou encerrada, calculada no servidor; filtros por situação e fase na listagem. Concluir o laudo com a entrega põe a fase "aguardando manifestação das partes". Suspensa não conta como parada.
- **Assistente técnico**: na perícia de assistente, uma das partes é marcada como contratante e o honorário vira "honorário contratado", lançado no financeiro como "Honorários contratados" com o contratante na listagem e no relatório financeiro.
- **Início configurável**: "Personalizar" mostra ou esconde cada bloco permitido, por pessoa, com "Restaurar padrão"; bloco novo "Serviços parados" com as mais antigas e o link para o relatório.

## Por que

Onda 6 da gap analysis (`.specs/features/benchmark-jusperia/2026-10-31-jusperia-gap-analysis.md`). A matriz por membro com preset atende a AD-108 sem segunda camada (AD-137); as etapas ficam porque alimentam gráficos, regra de parada e laudo, e a fase entra ao lado delas com situação derivada, nunca gravada (AD-133). O diário é um middleware único que lê método e caminho, para não tocar cada controller (AD-134). O honorário do assistente reaproveita o campo e o evento do honorário fixado (AD-135). A preferência do início guarda os blocos ocultos, então bloco novo aparece sem migração (AD-136). Sem migração de dados: o sistema está em desenvolvimento e o seed foi refeito.

## Como

### `apps/api`

- `apps/api/src/middlewares/authorization.middleware.ts` — `can(module, ...actions)`; `authentication.middleware.ts` resolve `req.tenantUser.permissions` (`effectivePermissions`). Todos os routers de domínio usam `can`; o mapa está em `node .agents/skills/fielddesk-permissions/scripts/matrix.mjs api`.
- `apps/api/src/modules/identity/auth.*` — `PATCH /auth/users/:id` (nome, perfil e matriz, `gestao-membros`), sessão e diretório com permissões; `platform.service.ts`/`invite.*` levam a matriz do convite ao usuário.
- `apps/api/src/middlewares/activity-log.middleware.ts` (`describeRequest`) montado em `apps/api/src/app.ts` com `activityLogService.record`; `apps/api/src/modules/identity/activity-log.*` (`GET /tenant/activity-log`); o login registra em `auth.service.ts`; `office.service.ts` lê as exportações do diário.
- `apps/api/src/modules/case/case.service.ts` — `resolveStatusAndPhase`, contratante válido, categoria do honorário no evento; `case.repository.ts` — situação na leitura e no filtro, paradas sem suspensas; `GET /expert-cases/stalled`.
- `apps/api/src/modules/finance/transaction.*` — `contracted_fees` e contratante no enriquecimento e no relatório.
- `apps/api/src/modules/documents/report.service.ts` — fase ao concluir com a entrega; controllers de `documents` decidem valores pela matriz.
- `apps/api/src/modules/identity/preferences.*` — `hiddenBlocks`.

### `apps/web`

- `apps/web/src/query/session.ts` (`can`), `apps/web/src/routes/_private/route.tsx` (guarda central por módulo, `moduleFromRoute` em `_private/@utils/home-access.ts`); `finance/route.tsx` removido.
- `apps/web/src/routes/_private/_admin/users/` — `PermissionsMatrix`, diálogo de permissões e matriz no convite.
- `apps/web/src/routes/_private/_admin/activity-log/` — tela do diário.
- `apps/web/src/routes/_private/expert-cases/` — fase, situação, contratante e filtros; `apps/web/src/components/case-labels.ts`.
- `apps/web/src/routes/_private/index.tsx` e `@components/home-customize.tsx`, `@components/stalled-cases.tsx`, `@consts/home-blocks.ts`; `apps/web/src/query/preferences.ts` (antes em `account/@query`).

### `packages`

- `packages/contracts/src/schemas/permission.schema.ts` (módulos, ações, presets), `activityLog.schema.ts`, `case.schema.ts` (fases, situação, contratante), `account.schema.ts` (`HOME_BLOCKS`), `transaction.schema.ts` (`contracted_fees`).
- `packages/db/src/models/activity.model.ts` (TTL de 1 ano); `user.model.ts`/`invite.model.ts` (`permissions`); `case.model.ts` (`phase`, `parties[].client`); `tenant.model.ts` sem `dataExports`.

### `harness`

- `.agents/skills/fielddesk-permissions/SKILL.md` e `scripts/matrix.mjs` descrevem a matriz.

## Como testar

```
pnpm vitest run packages/contracts apps/api/src/middlewares apps/api/src/modules/identity apps/api/src/modules/pericia apps/api/src/modules/financeiro apps/web
pnpm run check && (cd apps/web && pnpm run build)
```

- Banco local: `pnpm --filter api run seed:demo`. UAT: `.specs/features/gestao-escritorio/validation.md`.

## Pendências

- [ ] Entradas do diário de ajuste de permissões e de exclusões ficam sem rótulo legível (só o id).
- [ ] A exportação ZIP (AD-122) não inclui o diário de bordo.
- [ ] Ordem dos blocos do início não é configurável.
- [ ] Trocar papel e desativar membro continuam sem rota (só no banco) — spec em `gestao-membros` (AD-148).

## Histórico

- 2026-12-05 — Validação das entregas do dia com casos de uso e falhas, no teste e na tela: `.specs/features/gestao-escritorio/plans/2026-12-05-validacao-entregas.md`.
- 2026-12-05 — O diário de bordo vai na exportação ZIP, em `historico-auditoria.csv` (AD-349, `documentos-pdf`).
- 2026-12-05 — Exclusões com nome no Histórico de auditoria: cada exclusão responde com o nome do que apagou (serviço, anexo, compromisso, lançamento, laudo, modelo, responsável técnico, prazo) e a linha da exclusão não vira link. A troca de permissões já saía com o nome do membro desde a `gestao-membros` (AD-348). Plano: `.specs/features/gestao-escritorio/plans/2026-12-05-quatro-decisoes.md`.
- 2026-11-28 — Toda lista de itens vira tabela (`DataTable` + `Table*`, no formato do Mapa do campo): Início (próximos compromissos, serviços parados), blocos do serviço (prazos, No tribunal, vistorias, laudos, financeiro, movimentações), serviços da parte, modelos de laudo, regras da Automação, escolha do serviço, recebimentos (agenda e lançamento), importação de planilha, assinaturas da vistoria, apoio no trajeto e despesa de deslocamento repetida. Saem `ItemGroup`, `ItemMedia`, `ItemSeparator`, `ItemHeader` e `ItemFooter` do `@fielddesk/ui`; a skill `fielddesk-web-standards` e o `DESIGN.md` passam a ter um formato só de lista (AD-319). Plano: `.specs/features/gestao-escritorio/plans/2026-11-28-listas-em-tabela.md`.
- 2026-11-24 — Desfeito o grupo A da simplificação em Escritório, Minha conta, Relatórios e nos hubs de Laudos e Logística: voltam `StepList`, `PageIntro`, `HubIllustration`, `LinkCard` e `InfoCard` como estavam (AD-299).
- 2026-11-24 — Faixa de números com colunas pelo número de células (linhas sempre equilibradas, medido de 390 a 1920 px), no lugar do `auto-fit` que deixava célula sozinha em larguras intermediárias (AD-298).
- 2026-11-24 — Simplificação, grupo C: `Panel` simples vira `section` direto nas 29 telas; `Panel` fica só como o bloco recolhível do detalhe do serviço; sem `max-w-4xl` no app logado. `NumberedList`, `ProductSpecs` e `DefaultFormLayout` ficam por guardarem lógica (AD-297). Plano: `.specs/features/gestao-escritorio/plans/2026-11-24-simplificar-componentes.md`.
- 2026-11-24 — Simplificação, grupo B: sai o `RecordTable*` do `record.tsx`; relatório da importação CSV e conferência das colunas em `Item` (AD-296).
- 2026-11-24 — Simplificação, grupo A: saem `PageIntro`, `HubIllustration`, `LinkCard`, `StepList` e `InfoCard`; hubs de Laudos e Logística, Conta, Escritório e Relatórios montados direto na página com `Item`/`section` (AD-295). `NumberedList` fica (tem a lógica da árvore de seções).
- 2026-11-24 — Varredura com o Playwright em 31 rotas (1440 e 390 px): controles e superfícies sem sombra; apoio do título-link da tabela afastado do sublinhado; ações do painel recolhível em linha própria no celular; título e valores longos quebram sem estourar a tela (AD-294).
- 2026-11-24 — Tabelas e listas com hierarquia: título da identidade escuro e médio, valor da célula em `ItemTitle`, apoio menor; data do compromisso e metadado dos modelos separados (AD-293).
- 2026-11-24 — Faixa de números (`RecordStats`) sem limite de colunas nem divisor vertical: tudo numa linha quando cabe, quebra por igual quando não; espaço entre o valor sublinhado e a dica; ladrilho do cabeçalho com 48px no celular (AD-292).
- 2026-11-23 — Honorário é dado do Financeiro também na API (AD-285): `proposedFeesCents`/`fixedFeesCents` saem das respostas de serviço sem `finance:view`, e gravá-los exige a ação no Financeiro (403 `no_permission`); o formulário do serviço só mostra os campos a quem pode gravar. Achado na validação local com um operador sem Financeiro (a tela escondia, a API devolvia). Teste em `apps/api/src/modules/case/case.router.e2e.test.ts`.
- 2026-11-21 — Início: Próximos compromissos e Serviços parados ficam um embaixo do outro, na largura toda, com a lista de destinos no novo desenho sem moldura, com o ladrilho de ícone e a seta animada do `LinkCard` (AD-252).
- 2026-11-24 — `LinkList` excluído: todas as listas (Início, serviço aberto, parte, agenda, novo laudo, modelos, Automação e regras) usam `ItemGroup variant="list"` + `Item` com borda, selos à direita e na largura toda, sem o `max-w-4xl` de Modelos, Automação e Regras (AD-288).
- 2026-11-24 — `ItemGroup` vira só `flex flex-col gap-2`: cada linha é um `Item` com borda própria, sem sombra e com espaço entre elas; Mapa e Rota do campo com os selos à direita, como as outras listas (AD-289).
- 2026-11-24 — Listas voltam a ter o ícone à esquerda (menos Recebimentos) e a seta ↗ na linha que leva a outra tela (AD-290).
- 2026-11-24 — Cabeçalho dos detalhes (`RecordHeading`, `apps/web/src/components/record.tsx`: serviço, laudo, modelo, vistoria, parte, novo laudo): o ícone sai solto e vai para o ladrilho do `LinkCard` (quadrado `bg-muted` de 64px, ícone de 24px), com o ícone na cor do título (`text-impact`).
- 2026-11-19 — Início: fluxo de caixa em tabela por mês com saldo e variação, largura toda; Serviços por justiça em ranking com quantidade e parcela (AD-236).
- 2026-11-15 — Início: Próximos compromissos e Serviços parados só aparecem quando há o que listar (saem os estados vazios e as chaves `commitments_appear_here`/`no_stalled_expert_cases`); a legenda Menos/Mais de Serviços por etapa vai para o cabeçalho do bloco, oposta ao título (`HeatTilesLegend`).
- 2026-11-15 — Menu "…" (`PageMenu`) no cabeçalho do Início, com "Personalizar" dentro, e em Usuários, com "Minha conta" levando a `/account`.
- 2026-11-14 — Início no visual do Dashboard: a faixa padrão (`HomeOverview`) fica igual; serviços por fase viram blocos pastel (`HeatTiles`, sai o gráfico de barras), compromissos e serviços parados lado a lado, fluxo de caixa ao lado do gráfico por justiça; o bloco "Áreas" saiu da tela.
- 2026-11-03 — Fase detalhada e situação saem: o serviço tem um status único (`rotina-servico`, AD-166); "Diário de bordo" passa a "Histórico de auditoria" na tela.
- 2026-11-01 — CRUD de membros só do admin especificado em `gestao-membros` (AD-148).
- 2026-11-01 — Caminhos e nomes de código citados aqui passam ao inglês (feature `english-naming`, AD-139/AD-140).
- 2026-11-01 — Rotas do web e da API, pastas de rota e valores da matriz e do diário passam a inglês, traduzidos no web (AD-138).
- 2026-11-01 — Implementado GES-01 a GES-06 (AD-133 a AD-137); validação em `.specs/features/gestao-escritorio/validation.md`. Divergências do design: a regra do contratante ficou só no service (refine no schema quebraria o `.pick()` da conversão de oportunidade); o bloco de paradas leva ao relatório em PDF em vez de um filtro da listagem; rótulos da matriz e do diário viraram mapas de chave literal (o teste do dicionário proíbe chave montada); `preferencesQuery` subiu para `apps/web/src/query/`; a coluna de honorários da listagem some sem `finance.view` (achado na UAT).
- 2026-11-01 — Spec criada (`.specs/features/gestao-escritorio/spec.md`).

## Referências

- Spec/design/tasks/validação: `.specs/features/gestao-escritorio/`
- Origem: `.specs/features/benchmark-jusperia/2026-10-31-jusperia-gap-analysis.md` (onda 6)
