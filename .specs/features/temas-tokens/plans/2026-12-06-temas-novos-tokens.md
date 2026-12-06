# Temas novos e sistema de tokens

**Data**: 2026-12-06 · **Feature**: `temas` · **Pedido**: sete temas na regra 60/30/10 (principal, suporte, acento)
e um sistema de tokens único, em que tema novo é um bloco de variáveis em `apps/web/src/theme.css` e uma opção no menu.

Estado: perguntas respondidas em 2026-12-06; spec, design e tasks em `.specs/features/temas-tokens/`.

## Contraste conferido (WCAG AA: 4,5:1 em texto, 3:1 em traço e controle)

Razões calculadas **sobre a cor principal** de cada tema. Superfícies derivadas (hover, seleção, faixa) serão
reconferidas quando os tokens existirem.

| Tema | Suporte sobre principal | Acento sobre principal (link, ícone, foco) | Branco sobre acento | Principal sobre acento | Suporte sobre acento | Tinta quase preta sobre acento |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Stone / Graphite / Cobalt | 11,55 | **4,33** (texto falha, traço passa) | 5,17 | 4,33 | 2,67 | 3,5 a 4,1 |
| 2 Navy / Fog / Aqua (escuro) | 9,80 | 10,48 | 1,65 | 10,48 | 1,07 | — |
| 3 Cream / Walnut / Teal | 9,04 | **2,75** (falha texto e traço) | **3,09** | 2,75 | **3,29** | 5,2 a 6,0 |
| 4 Branco Neve / Azul Marinho / Ametista | 13,31 | 5,32 | 5,70 | 5,32 | 2,50 | — |
| 5 Linen / Navy / Amber | 13,58 | **1,55** (falha texto e traço) | **1,83** | 1,55 | 8,73 | 10,3 |
| 6 Charcoal / Slate / Mint (escuro) | 6,51 | 11,60 | 1,44 | 11,60 | 1,78 | — |
| 7 Sky / Ocean / Coral | 8,47 | **2,51** (falha texto e traço) | **2,80** | 2,51 | **3,37** | 5,6 a 6,6 |

Achados além dos que o pedido já listava:

- **Cobalt também falha como texto de link** sobre Stone (4,33:1; passa como traço). Um tom um pouco mais fechado
  (`#2850f4`, 4,96:1) resolve quase sem mudar a cor.
- **A cor de suporte não serve de texto sobre o acento** nos temas 3 e 7 (Walnut sobre Teal 3,29; Ocean sobre Coral
  3,37). "Texto escuro no botão" ali precisa ser uma tinta quase preta puxada do suporte (5,2 a 6,6:1). No tema 5 o
  Navy sobre Amber passa com folga (8,73).
- **Preenchimento sem rótulo** (barra de progresso, caixa marcada, chave ligada, hoje da agenda) precisa de 3:1
  contra o fundo. Teal (2,75), Amber (1,55) e Coral (2,51) crus não chegam.
- **Temas escuros (2 e 6)**: o acento passa em tudo; o texto sobre o botão é a cor principal (10,5 e 11,6:1).
  A cor de suporte (Fog, Slate) é texto de corpo; títulos pedem um tom mais claro derivado dela, e o texto
  secundário do tema 6 tem pouca folga (Slate sobre Charcoal é 6,51).

Tons fechados do acento (mesmo matiz, só mais escuro):

| Tema | Acento | Tom para texto de link (≥4,5:1) | Tom para traço e preenchimento sem rótulo (≥3:1) | Tom que aguenta texto branco (≥4,5:1) |
| --- | --- | --- | --- | --- |
| 1 Cobalt | `#2F5BFF` | `#2850f4` | o próprio | o próprio (5,17) |
| 3 Teal | `#0FA3A3` | `#007575` | `#069494` | `#068383` |
| 5 Amber | `#FFB020` | `#885b04` | `#af7500` | `#a16c08` |
| 7 Coral | `#FF6B5A` | `#c43327` | `#e65445` | `#d44336` |

Temas atuais (o item "Contraste das cores corrigido" do checklist de lançamento):

| Tema | Texto | Secundário | Sutil | Link | Texto no botão | Anel de foco | Borda de campo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Claro | 8,05 | 5,36 | **2,79** | 14,17 | 16,95 | 8,05 | **1,33** |
| Escuro | 11,99 | 6,91 | 3,67 | 9,69 | 15,15 | 6,91 | **1,57** |
| Azul | 11,56 | 6,62 | 3,94 | 9,68 | 7,55 | 7,55 | — |

O tom sutil é reservado a pista decorativa (regra do `apps/web/DESIGN.md`); a borda de campo abaixo de 3:1 é a
escolha do visual plano. Selos de status e destrutivo passam nos três (5,2 a 9,4:1).

## Varredura de cor fixa (`apps/web/src`, `packages/ui/src`)

A migrar para token:

- `packages/ui/src/components/badge.tsx` — 8 tons da paleta do Tailwind com `dark:` (selo e bolinha).
- `apps/web/src/routes/_private/agenda/@consts/calendar.ts` — 11 tipos com `dark:`.
- `apps/web/src/routes/_public/auth/@components/showcase-agenda.tsx`, `showcase-route.tsx` (com `dark:`) e
  `showcase-finance.tsx` (`#22c55e`, `#eab308`).
- `apps/web/src/routes/_private/field/@components/map-leaflet.tsx` — `#1d1c20`, `#ffffff`, `#ea580c`, `#2563eb`.
- `packages/ui/src/components/bubble.tsx` — `oklch(from var(--primary) …)` com `dark:`.
- `packages/ui/src/components/{dialog,sheet}.tsx` — véu `bg-black/25` e `bg-black/10`.
- `dark:` nos primitivos (`button`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `tabs`,
  `calendar`, `dropdown-menu`) e em `apps/web/src/routes/_public/about/index.tsx`: cerca de 35 usos sobre tokens.
- `--chart-*` só existe no `:root`: os temas escuros herdam os pastéis do claro.
- Nome de tema espalhado: `theme.css`, `main.tsx`, `index.html`, `user-menu.theme.tsx`, `sonner.tsx`.

Exceções deliberadas (ficam fixas): tinta e papel da assinatura (`signature-dialog.tsx`), fundo branco do QR Code
do Pix (`billing/payment/$paymentId`), carimbo da foto (`lib/offline/photo.ts`), ícones de marca de navegação
(`navigation-icons.tsx`).

Falta varrer: valores arbitrários (`bg-[…]`), `style` em linha, `apps/web/src/index.css` e `apps/web/public/`
(`manifest.webmanifest`).

## Perguntas

1. Os três temas atuais continuam (dez no menu) ou algum sai?
2. Como os temas aparecem no menu.
3. O nome de cada tema novo.
4. O tema padrão de quem entra pela primeira vez.
5. Botão primário nos temas 3, 5 e 7: acento vivo com tinta escura ou tom fechado com texto branco.
6. Link nos temas 1, 3, 5 e 7: tom fechado do acento ou cor de suporte com sublinhado.
7. Preenchimento sem rótulo nos temas 3, 5 e 7: tom fechado ou acento vivo com contorno.
8. Borda de campo e tom sutil: sobem para 3:1 ou ficam como estão.

## Respostas

Respondidas pelo usuário em 2026-12-06:

1. Saem os três (Claro, Escuro e Azul). Ficam só os sete novos.
2. Amostra de cores ao lado do nome, em dois grupos (Claros e Escuros).
3. Nomes pelo fundo: Pedra, Marinho, Creme, Neve, Linho, Carvão, Céu.
4. Padrão seguindo o aparelho: Neve no modo claro, Marinho no modo escuro.
5. Botão: "o máximo contraste" — acento vivo; o texto por cima é o que dá mais contraste em cada tema (branco em
   Pedra e Neve, a cor principal em Marinho e Carvão, tinta quase preta em Creme, Linho e Céu).
6. Link em Pedra, Creme, Linho e Céu: cor de suporte com o sublinhado tracejado. Em Marinho, Neve e Carvão o acento
   passa e o link fica no acento.
7. Preenchimento sem rótulo: acento vivo com contorno fino no tom fechado.
8. Borda de campo: em aberto. Primeiro tudo discreto, para o usuário ver a identidade formada e então decidir se os
   controles sobem para 3:1.

