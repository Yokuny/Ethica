# Temas novos e sistema de tokens — design

**Data**: 2026-12-06 · **Spec**: `.specs/features/temas-tokens/spec.md` · **Decisão**: AD-358 (supersede AD-237)

## Mechanism

O mecanismo é o que já existe: classe no `html`, `next-themes`, `apps/web/src/theme.css`. Nada novo entra.

- **`apps/web/src/theme.css`** tem três partes: (1) um bloco por tema, só com as cores de origem; (2) o `:root`, com
  as regras de derivação escritas uma vez (`color-mix` em `oklab` e `light-dark()`); (3) o `@theme inline`, que expõe
  os tokens ao Tailwind. As regras do `:root` e as origens do tema caem no mesmo elemento (`html`), então trocar a
  classe recalcula tudo.
- **Claro ou escuro** é `color-scheme: light | dark` no bloco do tema. O que muda de fórmula entre os dois usa
  `light-dark()`. A variante `dark:` deixa de existir no projeto (linha `@custom-variant dark` removida, nenhum uso).
- **Seguir o aparelho**: o `next-themes` (`enableSystem`, `defaultTheme="system"`) põe a classe `light` ou `dark`
  no `html`. O bloco de Neve responde a `.light, .snow` e o de Marinho a `.dark, .navy`: trocar o tema padrão é mover
  o seletor de bloco, sem mapa em JavaScript.
- **Chave salva**: `storageKey="ethica-theme"`. A chave antiga (`theme`, com `light`/`dark`/`blue`) fica órfã e todos
  caem no padrão, sem código de migração.
- **Lista de temas**: uma só, em `apps/web/src/components/user-menu.theme.tsx` (`THEMES`, em dois grupos). O
  `main.tsx` passa os nomes dela ao `ThemeProvider`.
- **Barra de status (`theme-color`)**: o `main.tsx` observa a classe do `html` e copia `--background` para a meta e
  para `localStorage['ethica-theme-color']`; o script do `index.html` aplica a classe salva (ou `light`/`dark` do
  aparelho) e essa cor antes do primeiro paint. Na primeira visita valem duas metas com `media`. O `index.html` não
  lista temas.
- **Aviso (toast)**: `packages/ui/src/components/sonner.tsx` deixa de ler o tema; as cores vêm dos tokens.
- **Amostra do menu**: cada linha tem um `span` com a classe do tema, e as três bolinhas leem `--theme-main`,
  `--theme-support` e `--theme-accent` daquele escopo. Nenhum hexadecimal no componente.

## Token system

### Declarado por tema (7 linhas)

| Token | Papel | Se eu mudar só este valor |
| --- | --- | --- |
| `color-scheme` | claro ou escuro | sombras, tom de impacto, superfície elevada, menu lateral e destrutivo trocam de fórmula; controles nativos acompanham |
| `--theme-main` | 60%: fundo | o fundo e todas as superfícies, bordas e tons pastel (misturados a ele) |
| `--theme-support` | 30%: texto | todo texto, ícone neutro, borda e a tinta das superfícies de hover |
| `--theme-accent` | 10%: preenchimento de ação | botão primário, caixa marcada, chave ligada, progresso, hoje da agenda, seleção de texto e de linha |
| `--primary-foreground` | texto e ícone sobre o acento | o rótulo do botão primário, o visto da caixa, o número do dia de hoje |
| `--highlight` | o acento desenhado sobre o fundo | ícone e aba ativos, asterisco do `StepList`, anel de foco, contorno dos preenchimentos, cursor de texto |
| `--link` | texto de link | todo `AppLink` e a utilidade `link` |

### Derivado (escrito uma vez no `:root`)

| Token | De onde deriva | Se eu mudar só este valor |
| --- | --- | --- |
| `--background` (`--card`) | principal | o canvas de toda página |
| `--surface-secondary` (`--secondary`, `--muted`) | principal + 5 a 6% de suporte | faixa de números, ladrilho de ícone, cabeçalho de painel, hover de linha |
| `--surface-raised` (`--popover`) | claro: principal + branco; escuro: principal + suporte | menus, popovers, diálogos, avisos |
| `--accent` (`--disabled`) | principal + 9 a 11% de suporte | hover e item ativo de menu e de botão neutro; fundo do desabilitado |
| `--selection` | principal + acento | linha de tabela selecionada, texto selecionado |
| `--foreground` | suporte | texto de corpo e navegação |
| `--impact` | suporte puxado ao preto (claro) ou ao branco (escuro) | títulos, valores, nome principal da linha |
| `--text-secondary` (`--muted-foreground`) | suporte + principal | metadados e descrições |
| `--subtle-foreground` | suporte + principal (mais fundo) | pistas decorativas, placeholder desabilitado |
| `--border` / `--input` | principal + suporte | fios e divisórias / borda de campo, caixa e chave |
| `--primary` / `--primary-hover` | acento / acento puxado ao preto ou ao branco | preenchimentos de ação e o hover deles |
| `--ring` | `--highlight` | anel de foco |
| `--destructive` | fixo por esquema (`light-dark`) | botão e texto destrutivos, campo inválido |
| `--tone-*` (13 matizes) | fixos, valem em todo tema | a cor de um tom em selo, bloco da agenda, bolinha, status e gráfico |
| `--status-*` | `--tone-*` misturado ao fundo (fundo, borda) e ao impacto (texto) | os pares de estado (sucesso, atenção, erro, informação, neutro) |
| `--chart-1..5` | `--tone-*` misturado ao fundo | as séries de gráfico e roscas |
| `--sidebar*` | principal + suporte (claro) ou + preto (escuro) | o fundo do shell e o item ativo do menu |
| `--shadow-*` | preto com opacidade por esquema | sobreposição de menus e diálogos |

Utilidade nova: `tone-<matiz>` (fundo, texto e anel de um tom pastel, derivados do tema) para selos e blocos da
agenda; `bg-tone-<matiz>` é a bolinha. Tokens que saem por não terem uso próprio: nenhum dos nomes semânticos
existentes muda (os componentes continuam em `bg-primary`, `text-foreground`, `bg-status-*`).

### Revisão contra o pedido (segunda passada)

- `--highlight` e `--link` são dois tokens porque o usuário escolheu link na cor de suporte em quatro temas, onde o
  ícone ativo e o foco continuam no acento (fechado). Juntos, o foco viraria cinza nesses temas.
- `--ring` aponta para `--highlight`, não tem valor próprio: foco é acento.
- `--selection` passou a derivar do acento ("seleção" é ação, pelo pedido), não mais de um cinza.
- Não há token por componente, nem token de véu: o véu de diálogo e drawer é preto translúcido em qualquer tema.
- Os matizes de `--tone-*` não derivam das três cores (verde é verde em qualquer tema, AD-255); o que deriva é a
  mistura com o fundo e com o texto do tema, que os harmoniza.

## Contrast

Tabela dos pares de origem e dos tons fechados em `.specs/features/temas-tokens/plans/` (plano arquivado). Valores
declarados por tema:

| Tema | `--primary-foreground` (razão sobre o acento) | `--highlight` (razão sobre o fundo) | `--link` |
| --- | --- | --- | --- |
| Pedra | branco (5,2) | o acento (4,3) | suporte |
| Marinho | a cor principal (10,5) | o acento (10,5) | o acento |
| Creme | tinta quase preta do suporte (≈6) | tom fechado do Teal (≥3) | suporte |
| Neve | branco (5,7) | o acento (5,3) | o acento |
| Linho | tinta quase preta do suporte (≈10,8) | tom fechado do Amber (≥3) | suporte |
| Carvão | a cor principal (11,6) | o acento (11,6) | o acento |
| Céu | tinta quase preta do suporte (≈6,6) | tom fechado do Coral (≥3) | suporte |

As razões dos tokens derivados são medidas no navegador, com os valores computados, e ficam no `validation.md`.

## Fixed colors: what moves and what stays

Movem para token: `packages/ui/src/components/badge.tsx` e `apps/web/src/routes/_private/agenda/@consts/calendar.ts`
(utilidade `tone-*`), as vitrines `showcase-{agenda,route,finance}.tsx`, `map-leaflet.tsx`, `bubble.tsx`, a borda da
sugestão em `apps/web/src/index.css`, os `dark:` dos primitivos e de `_public/about`.

Ficam fixas, por representarem um objeto do mundo e não a interface: tinta e papel da assinatura da vistoria, fundo
branco do QR Code do Pix, carimbo da foto (`apps/web/src/lib/offline/photo.ts`), ícones de marca de navegação
(`navigation-icons.tsx`), o véu preto de `dialog.tsx` e `sheet.tsx`, e os seletores `[stroke="#ccc"]` do recharts em
`chart.tsx`. O teste estrutural lista essas exceções por arquivo.

## Trade-offs

- `light-dark()` e `color-mix()` pedem navegador de 2024 em diante (Safari 17.5). Aceito: o app já usa cor relativa
  `oklch(from …)`.
- Quem tinha um tema salvo volta ao padrão do aparelho.
- A `theme-color` de quem escolheu um tema vem de um valor guardado; se o fundo do tema mudar no CSS, ela se corrige
  na primeira carga.
- O link deixa de ter a cor de ação em quatro temas (escolha do usuário pelo contraste).
