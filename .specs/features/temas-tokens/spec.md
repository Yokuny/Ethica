# Temas novos e sistema de tokens — spec

**Data**: 2026-12-06 · **Feature viva**: `docs/features/temas/feature.md` · **Estende**: `.specs/features/temas/spec.md`
(congelado, AD-237) · **Pedido**: usuário ("sete temas novos na regra 60/30/10; um sistema de tokens simples e único,
para que qualquer ajuste de cor seja atômico").

## Problem

Os três temas de hoje declaram, cada um, cerca de vinte cores soltas; selos, blocos da agenda e vitrines usam cor
fixa da paleta do Tailwind com contraparte `dark:`, e o nome dos temas escuros está escrito em cinco arquivos. Criar
um tema pede mexer em componente, e trocar uma cor não vale no sistema todo.

## Goals

- Sete temas, cada um com três cores de origem: principal (60%, fundo), suporte (30%, texto) e acento (10%, ação).
- Tema novo = um bloco de variáveis em `apps/web/src/theme.css` + uma opção no menu.
- Contraste WCAG AA conferido com conta em cada tema.

## Requirements

- **TKN-01** Sete temas: Pedra (`#ECEBE6` / `#2A2D34` / `#2F5BFF`), Marinho (`#0F1B2D` / `#B8C4D6` / `#37E0D0`), Creme
  (`#F6F1E7` / `#5A3A22` / `#0FA3A3`), Neve (`#F8F7F4` / `#1F2A44` / `#7C3AED`), Linho (`#F1ECE3` / `#14213D` /
  `#FFB020`), Carvão (`#1D1E22` / `#94A3BB` / `#5EF0B8`) e Céu (`#EAF4FB` / `#0B4A6F` / `#FF6B5A`). Claro, Escuro e
  Azul saem.
- **TKN-02** Cada tema declara só: as três cores de origem, o texto sobre o acento, o acento desenhado sobre o fundo,
  a cor do link e se é claro ou escuro. Todo o resto (superfícies, borda, texto secundário, hover, seleção, foco, menu
  lateral, gráficos, status, sombras) deriva dessas cores, numa regra só.
- **TKN-03** Nenhum componente conhece tema: só token semântico. Sem cor da paleta do Tailwind, sem hexadecimal e sem
  variante `dark:` em `apps/web/src` e `packages/ui/src`, fora das exceções listadas no design. Um teste estrutural
  trava a regra.
- **TKN-04** Tema escuro é declarado uma vez, no bloco do tema (`color-scheme`). Nada no código lista nomes de temas
  escuros; o aviso (toast) lê os tokens e não recebe claro/escuro.
- **TKN-05** O acento tem dois tokens: preenchimento (com o texto por cima) e acento sobre o fundo (ícone ativo, anel
  de foco, contorno do preenchimento, detalhe de destaque), cada um declarado por tema.
- **TKN-06** Menu **Tema**: Automático (segue o aparelho) e os sete temas em dois grupos, Claros e Escuros, cada
  linha com a amostra das três cores e o nome.
- **TKN-07** Quem nunca escolheu segue o aparelho: Neve no modo claro, Marinho no modo escuro. A escolha fica no
  aparelho; a tela não pisca outro tema ao abrir e a barra de status do celular acompanha o fundo.
- **TKN-08** Contraste: texto ≥ 4,5:1 e traço ou controle ≥ 3:1 em cada tema, sobre o fundo e sobre as superfícies
  de hover e seleção. Texto sobre o acento é o de maior contraste em cada tema. Em Pedra, Creme, Linho e Céu o link
  usa a cor de suporte sublinhada. Preenchimento sem rótulo leva contorno fino no acento sobre o fundo.
- **TKN-09** Trocar o acento de um tema por outra cor muda tudo o que é ação e nada mais (prova por screenshot).

## Assumptions & Open Questions

| # | Ponto | Situação |
| --- | --- | --- |
| 1 | Os três temas atuais saem | Confirmado pelo usuário em 2026-12-06 |
| 2 | Menu com amostra, em dois grupos | Confirmado |
| 3 | Nomes pelo fundo | Confirmado |
| 4 | Padrão segue o aparelho (Neve / Marinho) | Confirmado |
| 5 | Botão com o máximo contraste; link na cor de suporte onde o acento não passa; contorno no preenchimento | Confirmado |
| 6 | Borda de campo, caixa e chave a 3:1 | **Em aberto**: nasce discreta; o usuário decide depois de ver os temas |
| 7 | Opção "Automático" no menu | Suposição do agente: sem ela, quem escolhe um tema não volta a seguir o aparelho |
| 8 | Quem tinha Claro, Escuro ou Azul salvo cai no padrão | Decorre do item 1 |

## Out of Scope

- Preferência de tema salva na conta (continua no aparelho).
- Ícones do app instalado e cores do `manifest.webmanifest` por tema.
- Mudar estrutura, tipografia ou layout de qualquer tela.
