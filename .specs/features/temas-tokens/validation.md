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

## Automated sweep (every theme, every screen)

Um script na página percorre todo texto visível, compõe o fundo real (ancestrais e opacidade) e calcula a razão em
cada um dos sete temas, com as transições desligadas. Limite: 4,5:1 (3:1 para texto grande).

- **Desktop (1024px)**: Início, Serviços, serviço aberto, Agenda, Dashboard, Financeiro, Notificações, Escritório,
  Minha conta, Usuários, Laudos, Logística, Relatórios, Automação, Partes, Varas, Prospecção, Histórico, Planos e
  Sobre.
- **Celular (375px)**: Início, Serviços, serviço aberto, Agenda, Dashboard, Financeiro, Notificações, Escritório,
  Minha conta, Usuários, Logística e a tela de acesso.

Resultado final: nenhum texto abaixo do limite nos sete temas, fora os estados esmaecidos de propósito (compromisso
concluído ou cancelado, campo "Não preenchido", bloco vazio, a 60% de opacidade), que são anteriores a esta tarefa e
ficaram como estão.

O que a varredura achou e foi corrigido:

| Onde | Problema | Correção |
| --- | --- | --- |
| Blocos de calor do Início e do mês a mês (`apps/web/src/components/heat-tiles.tsx`) | texto secundário sobre o degrau mais forte: 3,4 a 4,3 em Creme, Céu e Carvão | texto sobre o bloco em `text-impact` |
| Descrição das etapas (`apps/web/src/components/step-list.tsx`: Escritório, Minha conta, Relatórios) | texto a 50%: 2,5 a 3,4 em todos | passa à tinta secundária do tema |
| Horário dentro do bloco da agenda | texto a 70%: 3,0 a 3,8 | opacidade removida |
| Rótulos da lista de Usuários no celular | texto a 60% | opacidade removida |
| Aba ativa do celular (`apps/web/src/components/mobile-dock.tsx`) | rótulo no acento: 3,8 a 4,4 em Pedra, Creme, Linho e Céu | rótulo em `text-impact`, ícone no acento |
| Subtítulo da ajuda dos planos | texto a 70% | opacidade removida |

O script não mede ícone, borda, gráfico nem texto sobre imagem; esses pares estão na tabela de contraste acima.

## Screens seen (by eye)

| Tela | Desktop | Celular |
| --- | --- | --- |
| Início | — | Neve |
| Lista de Serviços | Neve, Linho, Marinho | Céu, Carvão |
| Serviço aberto | Neve, Pedra | — |
| Agenda | Neve, Linho, Marinho, Carvão | Céu, Pedra |
| Dashboard | Neve, Linho, Marinho | Marinho |
| Financeiro | Neve, Creme, Carvão | — |
| Notificações | Neve, Céu | — |
| Escritório (`StepList`) | Neve, Linho | Creme |
| Minha conta | Creme | Linho |
| Menu lateral recolhido | Carvão | — |
| Menu de tema | Pedra | — |
| Diálogo com foco de teclado e aviso | Linho, Carvão | — |
| Acesso | Marinho | Céu, Marinho |
| Planos | Neve, Linho, Carvão | — |
| Sobre (logos de parceiros em máscara) | Marinho | — |

As combinações fora desta tabela passaram pela varredura automática, mas não foram vistas a olho: composição,
proporção do acento e harmonia nelas ficam para a conferência do usuário (`docs/roadmap.md`).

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
