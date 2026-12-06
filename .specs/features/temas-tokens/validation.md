# Temas novos e sistema de tokens — validation

**Data**: 2026-12-06 · **Spec**: `.specs/features/temas-tokens/spec.md` · **Decisão**: AD-358

## Gate

- `pnpm run check`: tipos, Biome e Vitest verdes, incluindo `tests/structural/theme-tokens.structural.test.ts`.
- `(cd apps/web && pnpm run build)`: verde; o CSS gerado mantém `light-dark()` e `color-mix()`.

## How it was checked

Navegador embutido do agente, API e web locais, banco local com o volume de `pnpm --filter api run seed:volume`,
conta de teste local (RUN_BOOK.md). Contraste calculado na página a partir dos valores computados de cada token
(fórmula WCAG 2.x), com a classe de cada tema no `html`.

## Contrast (computed, all seven themes)

| Par | Pior caso entre os sete temas | Meta |
| --- | --- | --- |
| Texto de corpo, de impacto e secundário sobre fundo, superfície secundária, hover, seleção, elevada e menu lateral | ≥ 4,5 | 4,5 |
| Texto sobre o botão primário, em repouso e no hover | ≥ 4,5 | 4,5 |
| Link sobre fundo e superfícies | ≥ 4,5 | 4,5 |
| Destrutivo (texto) sobre fundo e hover | ≥ 4,5 | 4,5 |
| Status e selos `tone-*` (texto sobre o próprio fundo) | ≥ 5,6 | 4,5 |
| `--highlight` (ícone ativo, foco, contorno) sobre fundo e superfícies | ≥ 3,1 | 3 |
| Bolinha de tom (`bg-tone-*`) sobre o fundo | ≥ 2,4 | 3 (**abaixo**) |
| Série de gráfico (`--chart-1..5`) sobre o fundo | 1,7 a 3,2 | 3 (**abaixo**, pastel por AD-255) |
| Borda de campo, caixa e chave (`--input`) | 1,4 a 1,5 | 3 (**abaixo**, em aberto com o usuário) |
| Fio (`--border`) | 1,2 a 1,3 | decorativo |
| Tom sutil (`--subtle-foreground`) | 2,75 a 3,9 | decorativo |

Falhas encontradas na primeira medição e corrigidas na fórmula (não em componente): hover do botão em Creme (4,38),
destrutivo sobre superfície de hover, texto sobre a seleção em Carvão, ícone ativo do menu no acento vivo.

## Screens seen

| Tela | Desktop | Celular |
| --- | --- | --- |
| Lista de Serviços | Neve, Linho, Marinho | Céu |
| Serviço aberto | Neve, Pedra | — |
| Agenda | Neve, Linho, Marinho, Carvão | Céu |
| Dashboard | Neve, Linho, Marinho | Marinho |
| Financeiro | Neve, Creme | — |
| Notificações | Neve, Céu | — |
| Escritório (`StepList`) | Neve, Linho | Creme |
| Menu lateral e menu de tema | Pedra (e o lateral em toda tela acima) | — |
| Diálogo com foco de teclado e aviso | Linho, Carvão | — |
| Acesso | Marinho | Céu |
| Planos | Neve, Linho, Carvão | — |
| Sobre (logos de parceiros em máscara) | Marinho | — |

**Não vistos**: Minha conta, menu lateral recolhido, e as combinações de tela e tema fora da tabela. Ficaram no
`docs/roadmap.md`.

Amostra das capturas em `.specs/features/temas-tokens/validation/`.

## 60/30/10 self-critique

- O acento aparece em botão primário, dia de hoje, ícone ativo, foco e progresso: perto de 10% ou menos em toda tela
  vista. O menu lateral ativo usava o acento vivo como fundo do ícone e passou a `text-highlight`.
- Em Céu o Coral fica próximo do vermelho de erro e de atraso: anotado como ponto a decidir.
- As séries de gráfico continuam pastel e pouco contrastadas contra o fundo em todos os temas.

## Atomic proof (TKN-09)

O acento de Linho foi trocado de `#FFB020` para um rosa, só na linha `--theme-accent` do bloco `.linen`. Na lista de
Serviços e na Agenda mudaram o botão primário, o ícone ativo do menu, o dia de hoje, a linha do agora e o foco; fundo,
texto, selos, status e blocos da agenda ficaram iguais (`validation/linho-*.jpg` contra
`validation/prova-linho-acento-rosa-*.jpg`). A troca foi desfeita.

A primeira tentativa falhou: `--highlight` de Linho era um hexadecimal fixo e não acompanhou. Passou a derivar do
acento (`oklch(from var(--theme-accent) …)`) em Creme, Linho e Céu.

## Requirements

| Requisito | Resultado |
| --- | --- |
| TKN-01 a TKN-07 | Atendidos |
| TKN-08 | Texto e acento atendidos; borda de campo, bolinha de tom e série de gráfico abaixo de 3:1 (em aberto) |
| TKN-09 | Atendido |
