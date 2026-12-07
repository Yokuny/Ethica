# Identidade visual do apps/web

## Mora no primitivo, não na rota

O sistema em vigor é o **workspace visual minimalista** (AD-082), descrito em `apps/web/DESIGN.md`, com sete temas na regra 60/30/10 (AD-358) definidos em `apps/web/src/theme.css`: cada tema declara três cores de origem (principal, suporte, acento) e todo o resto é derivado. Cor sempre por token semântico: cor da paleta do Tailwind, hexadecimal e variante `dark:` são proibidos em `apps/web/src` e `packages/ui/src` (`tests/structural/theme-tokens.structural.test.ts`). Preenchimento de ação usa `bg-primary` com `text-primary-foreground`; acento desenhado sobre o fundo (ícone ativo, foco, detalhe) usa `text-highlight`/`border-highlight`; tom pastel de estado ou tipo usa `tone-<matiz>`. A identidade é aplicada em `apps/web/src/theme.css`, nos primitivos de `packages/ui/src/components/` e no shell de `apps/web/src/routes/_private/`. Rota compõe dados, não recria o tema.

Lista de itens: sempre tabela (`DataTable` + `Table*`, AD-319), na largura toda; regra completa na linha "Lista de itens" do `SKILL.md`. Filtro de visão usa `Tabs variant="line"` de `@fielddesk/ui`. `Button` e `Badge` vêm só de `@fielddesk/ui/components/*`: a ação principal fica no cabeçalho com `Button` padrão, as secundárias vão no "…" do cabeçalho (`menu` do `CardHeader`, AD-357) ou usam `outline`; remover usa `destructive`.

Em rota, `className` de identidade deve ser evitado. Classes de layout local (`grid-cols-*`, `gap-*`, `flex-1`, `col-span-*`, largura máxima) são normais. Se a mesma borda, sombra, raio ou fonte aparece em várias rotas, mova o estilo para o primitivo responsável.

Armadilha do Tailwind 4: `divide-*` sai em `:where()` (especificidade 0) e pode sumir; use `[&>*:not(:first-child)]:border-t` quando o agrupador precisa de divisores.

## Página de registro (AD-072, AD-090)

Detalhe e integração seguem um modelo só, o das telas do `iotlog-frontend-v2`, e a estética inteira mora em `apps/web/src/components/record.tsx`. A rota só escolhe os dados; não passe classe de borda, cor, fonte ou espaçamento para esses componentes. Ordem, de cima para baixo:

1. **Cabeçalho** — `RecordHeader` com `RecordHeading` (rótulo em caixa alta + título a 24px, ícone, `badge` em seguida do rótulo e linha secundária `description` opcionais). Vários pares à esquerda vão num `RecordHeadingGroup`; à direita, `RecordStatus` (bolinha + estado a 24px) ou um `RecordHeading align="end"`.
2. **Faixa** — `RecordStats` + `RecordStat`: fio em cima e embaixo, células lado a lado sem divisória, todas numa linha quando cabem e quebrando por igual quando não (AD-292), rótulo em caixa alta e valor a 24px; `render={<Link/>}` faz da célula um link, `dot` põe a bolinha de status, `description` explica o valor. Abaixo de `sm` empilha.
3. **Seções** — um `PanelGroup` por tela (`@/components/panel.js`, AD-312): os blocos recolhíveis empilhados numa moldura só, cada `Panel` com cabeçalho fino em `bg-muted` (ícone, título, ações, `empty` que desce para o fim), todos começando recolhidos e com "Expandir tudo · Recolher tudo" acima quando há mais de um. Linhas rótulo/valor dentro do `Panel` com `<ProductSpecs specs>` (`@/components/product-specs.js`: `label`, `value`, `description`, `muted`).
4. **Lista de itens do registro** — tabela dentro do `Panel` do bloco (`DataTable` + `Table*`, AD-319): dado em `TableIdentity`, valores em `TableStack`, situação em `TableStatus` (nunca só ícone), botão ou campo na última célula.

A faixa das listagens é outro visual: `RecordStats variant="band"` (superfície cinza, sem divisórias, com sparkline/régua/tendência de `ListTrendStat`).

Painéis (Início e Dashboard): a faixa `band` no topo, seções em `section` direto na página com o título em `ItemTitle` `text-base font-medium text-impact` (sem caixa nem borda, AD-297) e contagens por grupo em `HeatTiles` (`apps/web/src/components/heat-tiles.tsx`, blocos em tom pastel proporcional à quantidade). Os gráficos usam a paleta pastel `--chart-1..5`.

## Altura dos controles (AD-093)

Há duas alturas de controle, e o contexto escolhe qual, não o componente:

| Contexto | Altura | Componentes |
| --- | --- | --- |
| **Ação** — barra de ferramentas, cabeçalho, rodapé de formulário, menus | `h-8` | `Button` (`size` padrão / `icon`), `ToggleGroup`, `ButtonGroup`, `SelectTrigger size="compact"` |
| **Campo** — dentro de formulário ou grade de filtros, ao lado de um `Input` | `h-11` | `Input`, `SelectTrigger` (padrão), `Button size="field"` (gatilho de data, ação colada num input) |

Por quê: o `Input` é `h-11` para ser confortável de preencher e tocar; a interface em volta (ações de página) fica em `h-8`, mais leve. Controles numa mesma linha devem ter a mesma altura — um `Select` de `h-11` entre botões de `h-8` fica desproporcional, e um botão de `h-8` colado num input de `h-11` fica desalinhado. Por isso cada primitivo traz a variação do outro contexto: o padrão de cada um é o seu contexto natural (`Button` é ação, `Select` é campo) e a prop `size` cobre o caso oposto. Os valores ficam nos primitivos (`packages/ui/src/components/{button,select,input,toggle-group}.tsx`); a rota escolhe `size`, nunca passa `h-*` por `className`.

## Cor e tipografia

Os tokens semânticos ficam em `apps/web/src/theme.css`. `--background` é o canvas; `--surface-secondary` destaca um item sem cor forte; `--surface-raised` atende menus; `--primary` é o preenchimento de ação e `--highlight` o acento sobre o fundo; `--ring` é foco; `--status-*` e `--tone-*` guardam os tons de estado e de tipo. `--subtle-foreground` serve a pistas decorativas; informação pequena legível usa `--text-secondary`. Consulte o CSS para as fórmulas e aliases Tailwind atuais.

Corpo, títulos, navegação e controles usam Geist Variable. Rótulos descritivos curtos e cabeçalhos de tabela usam Geist sans em caixa alta; Geist Mono fica reservado a atalhos e dados tabulares. Em texto de tela, use `ItemTitle` ou `ItemDescription` com classes locais pequenas quando necessário, conforme a skill `fielddesk-item-typography`. `Label` aplica o estilo de caption em formulários. Tema novo é um bloco em `apps/web/src/theme.css` e uma opção em `apps/web/src/components/user-menu.theme.tsx`; não crie variante por tema em componente.

## Links e navegação

- Link de texto para outra tela usa `AppLink` (`@/components/app-link.js`, AD-089): azul escuro dessaturado (`--link`), sublinhado tracejado sempre visível e `ArrowUpRight` ao final, sobre `ItemTitle` ou `ItemDescription` (`as="description"`). Na célula de `RecordStat` o estilo vem da classe `link`. Link só com ícone precisa de nome acessível.
- Tabela: a linha inteira leva ao destino do item (detalhe, agenda no dia, diálogo); link dentro da linha só quando o destino é outro registro (`TableIdentity link={{ to, search }}`, que não propaga o clique para a linha).
- Desktop navega pela sidebar do shell (`apps/web/src/routes/_private/@components/workspace-navigation.tsx`) e pelo breadcrumb da faixa de `Card asPage`. Mobile usa o drawer da sidebar e `apps/web/src/components/mobile-dock.tsx`.
- Toda lista usa `DataTable` e os primitivos `Table*`: toolbar compacta, cabeçalho mono, hover em superfície secundária, seleção em `--selection`, scroll horizontal interno e estados de loading/erro/vazio claros.
- Preserve consultas, URL, permissões, status semânticos e ações reais ao mudar o visual. Não invente colunas ou métricas a partir da referência.
