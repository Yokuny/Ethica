---
feature: Temas
slug: temas
descricao: Sete temas na regra 60/30/10 escolhidos no menu do usuário; cada tema declara três cores e o resto é derivado
data: 2026-12-06
status: parcial
areas: [apps/web, packages/ui, tests]
decisoes: [AD-237, AD-358, AD-359]
spec: [.specs/features/temas, .specs/features/temas-tokens]
---

# Temas

**Status**: parcial · **Atualizado**: 2026-12-06 · **Áreas**: `apps/web`, `packages/ui`, `tests`

> Documento vivo. Requisitos e desenho em `.specs/features/temas-tokens/` (AD-358); a primeira versão, de três temas,
> está em `.specs/features/temas/` (AD-237, superada). Correlação com o git: `git log --oneline -i --grep='temas'`.

## O que foi feito

- Sete temas no menu do usuário (rodapé do menu lateral → **Tema**), em dois grupos com amostra das três cores:
  **Claros** (Neve, Pedra, Creme, Linho, Céu) e **Escuros** (Marinho, Carvão). **Automático** segue o aparelho e é o
  padrão de quem nunca escolheu: Neve no modo claro, Marinho no escuro. A escolha fica no aparelho, a tela não pisca
  outro tema ao abrir e a barra de status do celular acompanha o fundo.
- Cada tema tem três cores na regra 60/30/10: a principal é o fundo, a de suporte é o texto e o acento é a ação
  (botão primário, caixa marcada, dia de hoje, progresso, ícone ativo, foco).
- Selos, blocos da agenda, status, gráficos, mapa e as vitrines da tela de acesso se ajustam sozinhos a qualquer
  tema. A assinatura da vistoria, o QR Code do Pix e o carimbo da foto continuam com cor fixa.

## Por que

Pedido do usuário (2026-12-06): sete temas novos e um sistema de tokens em que qualquer ajuste de cor seja atômico e
criar um tema não peça mexer em componente. A versão anterior (AD-237) declarava cerca de vinte cores por tema e
espalhava cor fixa com `dark:` pelos componentes.

## Como

- `apps/web/src/theme.css` — um bloco por tema com `color-scheme`, `--theme-main`, `--theme-support`,
  `--theme-accent`, `--primary-foreground`, `--highlight` e `--link`; o `:root` deriva todo o resto; o
  `@theme inline` expõe ao Tailwind; a utilidade `tone-<matiz>` faz selo e bloco da agenda.
- `apps/web/src/components/user-menu.theme.tsx` — a única lista de temas (`THEMES`) e as opções do menu.
- `apps/web/src/main.tsx` — `ThemeProvider` do `next-themes` (segue o aparelho, chave `ethica-theme`) e a cópia do
  fundo para a `theme-color`.
- `apps/web/index.html` — aplica o tema e a `theme-color` salvos antes do primeiro paint.
- `tests/structural/theme-tokens.structural.test.ts` — trava cor da paleta, hexadecimal e `dark:` em `apps/web/src`
  e `packages/ui/src`, com a lista de exceções.
- `apps/web/DESIGN.md` — tabela de tokens e regra 60/30/10.

**Tema novo**: um bloco em `apps/web/src/theme.css`, o nome em `THEMES` e a chave no dicionário. **Cor nova em
tela**: token (`bg-primary` para preenchimento de ação, `text-highlight` para o acento desenhado, `tone-<matiz>`
para pastel, `bg-status-*` para estado).

## Como testar

- `pnpm vitest run --project structural theme-tokens`.
- Manual: menu do usuário → **Tema** → cada um dos sete e Automático; recarregue a página (não pode piscar outro
  tema). Confira lista de Serviços, um serviço aberto, Agenda, Dashboard, Financeiro, Escritório e a tela de acesso.
- Prova atômica: troque `--theme-accent` de um tema e veja mudar só o que é ação.

## Pendências

- [ ] Decidir se as séries de gráfico deixam de ser pastel e se a bolinha de tom dos selos escurece.
- [ ] Olhar cada tema nas telas que só passaram pela varredura automática de contraste (tabela em
  `.specs/features/temas-tokens/validation.md`): a conta do texto está feita, falta o olho na composição.
- [ ] Céu: o Coral do acento fica perto do vermelho de erro e de atraso.
- [x] 2026-12-06 — Telas logadas conferidas no navegador (pendência da primeira versão).

Limitações aceitas: pede navegador com `light-dark()` (2024 em diante); quem tinha Claro, Escuro ou Azul salvo voltou
ao padrão do aparelho.

## Histórico

- 2026-12-06 — Um token de borda só (AD-359): saem `--input` e `--sidebar-border`; campo, tabela, cartão, divisória
  e sidebar usam `--border`, discreto (15% do texto no fundo). O usuário viu as bordas em 3:1 e recusou.
- 2026-12-06 — O fio (`--border`: tabela, cartão, painel, divisória) sobe também para 3:1, a pedido do usuário depois
  de ver a borda de controle; `--input` passa a apontar para ele.
- 2026-12-06 — Borda de controle (`--input`: campo, caixa, chave, botão de contorno, grupo de botões) sobe para 3:1
  a pedido do usuário, para comparar com a discreta: de 3,0 a 5,1:1 sobre o fundo, o popover e o cinza de destaque
  nos sete temas. A bolinha da chave desligada passa à cor do fundo e a busca dentro do seletor ao cinza de destaque.
- 2026-12-06 — Sete temas 60/30/10 e tokens derivados (AD-358, supersede AD-237); spec, design e validação em
  `.specs/features/temas-tokens/`. Saíram Claro, Escuro e Azul, a variante `dark:` e toda cor fixa de componente.
  Divergências do plano: `--highlight` de Creme, Linho e Céu passou de hexadecimal fixo a derivado do acento (a prova
  atômica falhou na primeira tentativa); a opção **Automático** entrou no menu sem ter sido perguntada; os logos de
  parceiros de `/about` viraram máscara na cor do texto.
  Uma varredura automática de contraste em todas as telas e temas corrigiu ainda os blocos de calor, a descrição do
  `StepList`, o horário do bloco da agenda e a aba ativa do celular.
- 2026-11-20 — Spec (`.specs/features/temas/spec.md`) e implementação (AD-237). Divergência da spec: as vitrines da
  tela de acesso também ganharam tons escuros (mapa e agenda de exemplo); o `next-themes` deixou de gravar
  `color-scheme` em linha, porque gravava `light` no Azul.
