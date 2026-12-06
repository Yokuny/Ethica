---
name: Ethica
description: Workspace operacional minimalista, com sidebar de fundo, conteúdo recuado e dados em primeiro plano.
colors:
  sidebar: "#eeeeec"
  sidebar-active: "#e0e0e1"
  canvas: "#f8f7f4"
  highlight: "#ececeb"
  raised: "#fcfcfb"
  action: "#7c3aed"
  action-hover: "#642ec2"
  action-ink: "#ffffff"
  impact: "#0f1626"
  body-ink: "#1f2a44"
  secondary-ink: "#3b455c"
  subtle-ink: "#788090"
  link: "#6d2fd9"
  border: "#dbdcdd"
  input-border: "#c8cacf"
  focus: "#7c3aed"
  destructive: "#8f3038"
  status-success-bg: "#deecdc"
  status-success-ink: "#19513b"
  status-success-dot: "#16a34a"
  status-warning-bg: "#efe8d8"
  status-warning-ink: "#554830"
  status-warning-dot: "#b98a08"
  status-error-bg: "#f8e0db"
  status-error-ink: "#66323a"
  status-error-dot: "#dc4a4a"
  status-info-bg: "#dee8f6"
  status-info-ink: "#23437c"
  status-info-dot: "#3b82f6"
  status-neutral-bg: "#e0e0e1"
  status-neutral-ink: "#1f2a44"
  status-neutral-dot: "#788090"
  chart-blue: "#75a8f9"
  chart-sage: "#6fbd7e"
  chart-sand: "#ccab67"
  chart-pale-blue: "#9cc4e2"
  chart-lilac: "#b29ffa"
typography:
  display:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.25
  headline:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.4
  title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.06em"
  numeric:
    fontFamily: "Geist Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  2xl: "16px"
  inset: "18px"
spacing:
  shell-inset: "8px"
  row-y: "10px"
  row-x: "12px"
  block-gap: "16px"
  section-gap: "40px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.action-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "32px"
    padding: "0 10px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.action-ink}"
  button-outline:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "32px"
    padding: "0 10px"
  button-field:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 12px"
  input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "4px 10px"
  sidebar-item:
    backgroundColor: "transparent"
    textColor: "{colors.body-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "32px"
  sidebar-item-active:
    backgroundColor: "{colors.sidebar-active}"
    textColor: "{colors.impact}"
  content-inset:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body-ink}"
    rounded: "{rounded.inset}"
  table-row:
    backgroundColor: "transparent"
    textColor: "{colors.body-ink}"
    typography: "{typography.title}"
    height: "48px"
  table-row-hover:
    backgroundColor: "{colors.highlight}"
  icon-tile:
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.secondary-ink}"
    rounded: "{rounded.md}"
    size: "32px"
  stats-band:
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.impact}"
    padding: "20px 16px"
  badge-success:
    backgroundColor: "{colors.status-success-bg}"
    textColor: "{colors.status-success-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  table-header:
    backgroundColor: "transparent"
    textColor: "{colors.secondary-ink}"
    typography: "{typography.label}"
    height: "40px"
---

# Design System: Ethica

## Overview

**Creative North Star: "A mesa de trabalho serena"**

O Ethica é usado em sessões longas por peritas e equipes de escritório: achar um serviço, ler em que pé ele está e agir. A sidebar forma o fundo da aplicação e o trabalho acontece numa superfície clara recuada, como uma folha sobre a mesa. Dados, filtros e ações ficam perto uns dos outros; a hierarquia vem de bordas finas, pequenas diferenças de tom e do peso do texto, nunca de sombra, gradiente ou cor de marca. O modo é Operate: leitura rápida, consistência entre telas e expectativa nativa valem mais que expressão.

A referência visual enviada pelo usuário fixa a composição. Geist Variable é a sans de tudo; Geist Mono aparece só em atalhos e números tabulares. Há sete temas na regra 60/30/10 (AD-358): Neve, Pedra, Creme, Linho e Céu (claros), Marinho e Carvão (escuros). Quem nunca escolheu segue o aparelho (Neve no claro, Marinho no escuro). As cores deste documento são as do Neve.

O sistema tem componentes padrão para as composições que se repetem (cabeçalho de registro, faixa de números, hub de módulo, página de configuração em etapas, cartões de registro pequeno, blocos recolhíveis). Quando existe um componente padrão para o caso, a tela usa ele; quando não existe, a tela compõe direto com os primitivos de `@ethica/ui` (`Item`, `ItemTitle`, `ItemDescription`, `Button`, `Badge`) em vez de criar um wrapper novo que fixe desenho.

**Key Characteristics:**
- Sidebar pastel ao fundo, painel de trabalho recuado com raio de 18px, sem faixa superior.
- Uma cor de ação por tema (o acento, 10% da tela); cor semântica só em status.
- Tipografia por `ItemTitle`/`ItemDescription`; captions em caixa alta com tracking.
- Plano: profundidade por tom e borda, sem sombra em controles e superfícies.
- Conteúdo na largura toda do painel; a faixa de números logo abaixo do cabeçalho.
- Indicadores só com dado real (AD-083).

## Colors

Cada tema é feito de três cores, na proporção 60/30/10: a **principal** (60%) é o fundo, a de **suporte** (30%) é o texto e o **acento** (10%) é a ação. Pastéis de status e de gráfico usam matizes fixos, misturados ao fundo e ao texto do tema.

### O sistema de tokens

Um tema é um bloco em `apps/web/src/theme.css` com sete linhas; todo o resto é derivado uma vez no `:root` (`color-mix` e `light-dark()`). Tema novo = um bloco + uma opção em `apps/web/src/components/user-menu.theme.tsx`. Nenhum componente conhece tema: sem cor da paleta do Tailwind, sem hexadecimal e sem `dark:` (`tests/structural/theme-tokens.structural.test.ts`).

| Declarado no tema | Papel | Classe |
| --- | --- | --- |
| `color-scheme` | claro ou escuro; troca as fórmulas que dependem disso | — |
| `--theme-main` | 60%: fundo e base de toda superfície | `bg-background` |
| `--theme-support` | 30%: texto, ícone neutro, tinta das bordas | `text-foreground` |
| `--theme-accent` | 10%: preenchimento de ação | `bg-primary` |
| `--primary-foreground` | texto e ícone sobre o acento | `text-primary-foreground` |
| `--highlight` | o acento desenhado sobre o fundo: ícone e aba ativos, foco, contorno de preenchimento, detalhe | `text-highlight`, `border-highlight` |
| `--link` | texto de link | `text-link`, `link` |

Derivados (fórmulas em `apps/web/src/theme.css`): superfícies (`--surface-secondary`, `--surface-raised`, `--accent`, `--selection`, `--sidebar*`), texto (`--impact`, `--text-secondary`, `--subtle-foreground`), fios (`--border`, `--input`), ação (`--primary-hover`, `--ring`), `--destructive`, status (`--status-*`), séries (`--chart-1..5`) e sombras. Selo e bloco da agenda usam a utilidade `tone-<matiz>` (fundo, texto e anel de um tom pastel); a bolinha é `bg-tone-<matiz>`.

### Os sete temas

| Tema | Principal | Suporte | Acento |
| --- | --- | --- | --- |
| Neve (padrão claro) | Off White | Navy | Violet |
| Pedra | Stone | Graphite | Cobalt |
| Creme | Cream | Cocoa | Teal |
| Linho | Linen | Navy Black | Amber |
| Céu | Sky Tint | Deep Ocean | Coral |
| Marinho (padrão escuro) | Deep Navy | Cool Gray | Cyan |
| Carvão | Charcoal | Slate | Mint |

Os valores estão nos blocos de `apps/web/src/theme.css`.

### Primary
- **Acento** (action): botão primário, caixa marcada, chave ligada, dia de hoje na agenda, progresso. O hover é o **Acento de Hover** (action-hover). O texto por cima (action-ink) é o de maior contraste em cada tema.
- **Acento sobre o fundo** (focus, `--highlight`): ícone e aba ativos, asterisco e cantos do `StepList`, anel de foco, linha do agora, contorno fino dos preenchimentos sem rótulo. Nos temas em que o acento vivo não tem contraste sobre o fundo (Creme, Linho, Céu), é um tom fechado do mesmo matiz.

### Neutral
- **Fundo da Sidebar** (sidebar): a superfície externa do shell.
- **Cinza de Hover** (sidebar-active): hover e item ativo do menu e desabilitado.
- **Seleção**: linha de tabela selecionada e texto selecionado, um tom do acento.
- **Canvas** (canvas): o painel principal, o `Card` da página e o campo de texto.
- **Cinza de Destaque** (highlight): faixa de números, ladrilho de ícone, superfície secundária.
- **Elevado** (raised): menus, popovers e controles que sobem sobre a página.
- **Tinta de Impacto** (impact): títulos de registro, valores de maior peso, nome principal da linha da tabela, ícone do cabeçalho do registro.
- **Tinta do Corpo** (body-ink): texto padrão e navegação.
- **Tinta Secundária** (secondary-ink): metadados e apoio pequeno que precisa ser lido.
- **Tom Sutil** (subtle-ink): só pistas decorativas não essenciais.
- **Link** (link): a cor do `AppLink`. É o acento onde ele tem contraste de texto (Neve, Marinho, Carvão) e a cor de suporte, sempre sublinhada, nos demais.
- **Fio** (border): borda de 1px, discreta. **Fio do Campo** (input-border): borda de 1px dos controles, em 3:1 ou mais sobre o fundo.

### Status e gráficos
- Status de domínio em pares fundo/tinta pastel com bolinha indicadora: sucesso (status-success-*), atenção (status-warning-*), erro (status-error-*), informação (status-info-*) e neutro (status-neutral-*). O `Badge` de `packages/ui/src/components/badge.tsx` e os blocos da agenda usam `tone-<matiz>`.
- Série de gráficos pastel (chart-blue, chart-sage, chart-sand, chart-pale-blue, chart-lilac), na ordem, para identidade das partes; o que é agrupado ou sem classe fica cinza. Verde é dinheiro entrando, vermelho saindo, roxo previsto (AD-255).
- **Vermelho Contido** (destructive): só ação destrutiva e erro, em fundo de 10% no botão.

### Contraste
Texto em 4,5:1 ou mais sobre o fundo e sobre as superfícies de hover e de seleção; acento sobre o fundo em 3:1 ou mais. Borda de campo, caixa, chave e botão de contorno em 3:1 ou mais (em comparação com a versão discreta). Séries de gráfico ficam abaixo de 3:1 por escolha ainda em aberto. Medidas em `.specs/features/temas-tokens/validation.md`.

### Named Rules
**The One Voice Rule.** A única cor de ação é o acento do tema, e ele ocupa perto de 10% da tela. Cor fora dele aparece só para dizer estado.

**The Three Colors Rule.** Mudar a cara de um tema é mudar uma das três cores dele; se um ajuste pede mexer em componente, o token está faltando.

**The Readable Small Text Rule.** Texto pequeno necessário à tarefa usa a Tinta Secundária, nunca o Tom Sutil.

## Typography

**Body Font:** Geist Variable (com `ui-sans-serif, system-ui, sans-serif`)
**Mono:** Geist Mono Variable, só em atalhos (`Kbd`) e números tabulares

**Character:** uma sans neutra e precisa em todos os papéis; a hierarquia vem de tamanho, peso e tom, não de troca de família.

### Hierarchy
- **Display** (600, 24px, 1.25): título do registro no `RecordHeading`, estado no `RecordStatus` e valor da faixa de destaques entre fios.
- **Headline** (500, 16px, 1.4, Tinta de Impacto): título de seção dos painéis do Início e do Dashboard.
- **Title** (600, 14px, 1.375): `ItemTitle` — nome de linha, título de bloco, valor. Variações (`font-medium`, `font-normal`, `tabular-nums`) são classes locais no próprio `ItemTitle`.
- **Body** (400, 14px, 1.5): `ItemDescription` em Tinta Secundária; corta em duas linhas por padrão (`line-clamp-none` quando o texto precisa aparecer inteiro).
- **Control** (500, 13px): botões, campos, abas e menu.
- **Label** (500, 11px, tracking 0.06em, caixa alta): captions da faixa de destaques, cabeçalho de tabela e título de bloco simples. A preferência de texto grande sobe para 12px.

### Named Rules
**The Two Wrappers Rule.** Todo texto de tela é `ItemTitle` ou `ItemDescription` (AD-087); a tag muda por `render` quando a semântica pede (`h2`, `dt`, `dd`, `label`, `Link`).

**The Data Over Label Rule.** Em lista, tabela e faixa, o dado é `ItemTitle` e o rótulo ou contexto é `ItemDescription` (AD-293): o número se lê antes da palavra que o explica.

## Layout

No desktop, a sidebar ocupa 18rem e fica ao fundo; o `SidebarInset` recebe 8px de recuo em cima, à direita e embaixo, borda fina e raio de 18px. Não há faixa superior: o gatilho da sidebar fica no cabeçalho dela e a conta no rodapé. No celular a sidebar vira drawer, aberto pela célula "Menu" do `MobileDock`.

`Card asPage` compõe cada página. O `CardHeader` é uma linha: o breadcrumb com ícone do módulo é o título, a descrição em uma frase logo abaixo, e as ações à direita (ação primária, depois o menu "…" do `PageMenu`); não há botão voltar. Abaixo, nesta ordem: abas de recorte (`Tabs variant="line"`), a faixa de indicadores (`RecordStats variant="band"`) colada no cabeçalho e fora do `CardContent`, na largura toda do painel (Início, Serviços, Dashboard — AD-292), e o conteúdo. Não se repete uma segunda faixa no meio da página.

O conteúdo ocupa a largura toda do painel: tabelas e blocos não levam `max-w-*`. A exceção é o hub de módulo, cuja introdução e cartões de destino formam uma coluna de leitura (`max-w-4xl`, AD-094). As páginas públicas (site, login, cobrança) centralizam o conteúdo em `max-w-6xl`.

Ritmo: 16px dentro de um bloco, 40px entre seções do Início e do Dashboard. Toda lista de itens é tabela (AD-319); a listagem da página tem toolbar de uma linha (Filtros em popover e busca sem moldura), rolagem horizontal interna quando as colunas não cabem, e busca, filtros, ordenação e paginação na URL.

### Named Rules
**The Balanced Strip Rule.** A faixa de números tem colunas pelo número de células e pela largura da própria faixa, não da janela (4 → 2 e 4 a partir de `@3xl`; 5 → 3 e 5 a partir de `@4xl`; 6 → 3 e 6 a partir de `@6xl`): as linhas ficam sempre equilibradas e nenhuma célula fica sozinha. Cada célula é um filho direto, sem fragmento. No celular a faixa cinza tem duas colunas e a última célula ímpar ocupa a linha. A variação ("+12%") fica dentro do selo da tendência, ao lado do rótulo (AD-298, AD-300).

## Elevation & Depth

O sistema é plano. A profundidade vem do tom (sidebar atrás, canvas na frente, destaque cinza dentro) e da borda de 1px. Botão, campo, seletor, grupo de botões, tabela, cartão, grade da agenda e o próprio painel principal não têm sombra (AD-294). Sombra existe só onde há sobreposição de verdade, com deslocamento curto e opacidade baixa.

### Shadow Vocabulary
- **Sobreposição curta** (`shadow-md`): menus e popovers.
- **Diálogo** (`shadow-lg`): diálogos e drawers.
- **Sobre o mapa** (`shadow-sm`): controles flutuando sobre o mapa e a sidebar flutuante.

A opacidade das sombras é definida uma vez por esquema (claro ou escuro) em `apps/web/src/theme.css`.

### Named Rules
**The Flat Surface Rule.** Se o elemento está na página e não sobre ela, ele não tem sombra. Separe com borda e tom.

## Shapes

Raio base de 10px. Controles usam 8px, selos 6px, cartões de destino e de registro 14px, o grupo de cartões de registro 16px e o inset do shell 18px. Bordas de 1px discretas. Ladrilhos de ícone são quadrados arredondados em Cinza de Destaque: 32px na célula principal da tabela, 48px (celular) a 64px no cabeçalho do registro e no cartão de destino. Fios separam toolbar, cabeçalho, linhas e rodapé sem aninhar cartão dentro de cartão.

## Components

### Buttons
- **Shape:** cantos levemente arredondados (8px), 32px de altura; a variante `field` tem 44px para alinhar ao lado de campos.
- **Primary:** Acento do tema com o texto de maior contraste por cima, mudando de tom no hover; só uma ação primária por cabeçalho.
- **Outline:** canvas com borda de campo; ações secundárias e botões dentro de blocos.
- **Ghost / Destructive:** ghost para ações de baixa ênfase dentro de linhas; destrutivo em vermelho contido a 10% de fundo.
- **Focus:** borda e anel finos no Acento sobre o fundo; sem sombra em nenhum estado.

### Chips / Badges
- **Style:** selo de 6px de raio, texto de controle em peso médio, fundo pastel com anel interno da mesma família; pode levar a bolinha de status (`BadgeIndicator`).
- **Uso:** estado do registro, tipo do compromisso, alerta de prazo. Na tabela, na coluna de situação (`TableStatus`).

### Inputs / Fields
- **Style:** 44px, canvas, borda de campo de 1px, raio de 8px, texto de controle; placeholder em Tinta Secundária.
- **Focus:** borda no Acento sobre o fundo com anel de 3px a 20%.
- **Error / Disabled:** borda e anel em vermelho contido; desabilitado em Cinza de Destaque com opacidade reduzida.

### Navigation
- Sidebar com itens de 32px, ícone e texto de controle; hover e ativo em Cinza de Hover, ativo com mais peso, Tinta de Impacto e ícone no Acento sobre o fundo. Recolhida, alinha gatilho, busca, links e conta em caixas de 32px. No celular, o `MobileDock` leva Início, Serviços, Agenda, Logística e Menu.

### Lists
- **Toda lista de itens é tabela** (AD-319), em qualquer lugar: listagem, bloco do registro, Início, diálogo. Não existe lista de cartões de linha.

### Tables
- `DataTable` + `Table*` integrado ao painel ou ao bloco: cabeçalho em caption, linhas de 48px, hover em Cinza de Destaque, seleção no tom de Seleção. A célula principal (`TableIdentity`) tem avatar ou ladrilho de ícone e o nome em `ItemTitle` médio na Tinta de Impacto; as demais (`TableStack`) têm o valor em `ItemTitle` regular e o apoio em `ItemDescription` menor (AD-293). Selos de estado e tipo em `TableStatus`; botão ou campo da linha na última célula, à direita. A linha inteira leva ao destino do item; só leva link dentro quando o destino é outro registro.

### Record page
- `apps/web/src/components/record.tsx` (AD-090): `RecordHeader` com `RecordHeading` (ladrilho de ícone na cor do título, caption em caixa alta e título Display) e `RecordStatus` à direita; logo abaixo, a faixa de destaques entre fios (`RecordStats`) sem divisória vertical, com a Balanced Strip Rule. Depois as seções: `ProductSpecs` (grupos recolhíveis rótulo/valor com "Expandir tudo · Recolher tudo", AD-091) e os blocos recolhíveis `Panel` (borda, ícone, título, ações, "Não preenchido" esmaecido e no fim da página, AD-172, AD-238). Listas de itens do registro são tabelas dentro do bloco (AD-319).

### Stats band
- `RecordStats variant="band"` em Cinza de Destaque, sem divisórias: caption de controle, valor a 22px em peso normal, dica pequena ao lado, sparkline, régua de traços da proporção e seta de tendência tingida (verde bom, vermelho ruim) quando há série real; `ListTrendStat` acrescenta o tooltip "?" com a comparação. Célula que navega leva o estilo de link no valor e a seta.

### Signature compositions
- **Hub de módulo** (`PageIntro` + `HubIllustration` + `LinkCardList`/`LinkCard`, AD-094/AD-299): introdução com ilustração e recursos, depois cartões de destino de 14px de raio com ladrilho de 64px, título, apoio "A / B" e seta que sobe na diagonal no hover.
- **Página de configuração** (`StepList`/`StepItem`, AD-224/AD-299): título grande com asterisco na cor de ação à esquerda, fixo a partir de `lg`; etapas numeradas à direita entre fios, cada uma com o próprio formulário. Usada em Escritório, Minha conta e Relatórios.
- **Cartões de registro** (`InfoCardList`/`InfoCard`, AD-225/AD-226): moldura cinza de 16px com cartões de 14px, um por linha, valor em destaque com cauda esmaecida, selo e ações no rodapé. Exceção fechada da AD-299: só metas do ano, responsáveis técnicos e aparelhos; lista nova é tabela (AD-319).
- **Contagem por grupo** (`HeatTiles`): blocos em tom pastel proporcional à quantidade, com a legenda Menos/Mais.

### Links
- `AppLink` é o único link de texto: `Link` sobre `ItemTitle` ou `ItemDescription`, cor de Link do tema, sublinhado tracejado sempre visível e `ArrowUpRight` ao final (AD-089). Texto abaixo de um valor sublinhado mantém pelo menos 6px de folga.

## Do's and Don'ts

### Do:
- **Do** definir identidade em `apps/web/src/theme.css` e nos primitivos; a rota compõe dados e layout local.
- **Do** usar o componente padrão quando ele existe para o caso (hub, página em etapas, cabeçalho e faixa do registro, blocos recolhíveis, tabela de itens); sem componente padrão, compor direto com `ItemTitle`/`ItemDescription` e os `Table*` na página em vez de criar um wrapper que fixe desenho.
- **Do** colocar a faixa de números logo abaixo do cabeçalho, fora do `CardContent`, na largura toda.
- **Do** separar dado e contexto: número em `ItemTitle`, rótulo em `ItemDescription`.
- **Do** conferir 1440px e 390px na tela de verdade, com o Playwright logado (RUN_BOOK.md, "Conta de teste em tela"): sem rolagem lateral, sem célula sozinha numa faixa, sem texto colado em sublinhado, sem sombra em controle; e hover, foco, loading, erro e vazio.
- **Do** preservar consultas, permissões, URLs e comportamento das ações ao redesenhar uma tela.

### Don't:
- **Don't** pôr sombra em botão, campo, cartão, tabela ou no painel principal.
- **Don't** montar lista de itens como cartões empilhados: lista é tabela (AD-319).
- **Don't** limitar com `max-w-*` lista, tabela ou bloco do app logado; só o hub de módulo tem coluna de leitura.
- **Don't** usar cor da paleta do Tailwind, hexadecimal ou a variante `dark:` em componente: só token (AD-358).
- **Don't** dar a um detalhe de destaque uma cor própria: ele usa `text-highlight`/`border-highlight`, o acento do tema (AD-358).
- **Don't** usar `text-primary` para desenhar o acento sobre o fundo: `bg-primary` é preenchimento, `text-highlight` é traço e texto.
- **Don't** recriar `Button`, `Badge` ou abas em `apps/web`: existem só em `@ethica/ui`.
- **Don't** usar o Tom Sutil em texto pequeno que precisa ser lido, nem mono para corpo ou rótulos.
- **Don't** inventar companhia, cargo, cidade, séries temporais ou ações em lote para preencher a tela.
