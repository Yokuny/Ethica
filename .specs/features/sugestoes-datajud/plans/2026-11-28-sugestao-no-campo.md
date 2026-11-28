# Sugestão simulada no campo — 2026-11-28

Feature: `sugestoes-datajud` (evolução da SGD-01 e do D7 do design). Pedido do usuário: ao clicar no botão de
sugestão (borda roxa e rosa) do `CardAction` do detalhe do serviço, a página leva a pessoa ao campo que vai mudar ou
ser preenchido, mostra nele o valor novo antes de gravar e os botões Aceitar e Rejeitar.

## Decisão

- O popover do `SuggestionButton` sai (AD-318). O botão do cabeçalho e os botões ao lado do dado mostram as sugestões
  **no próprio campo** e rolam até a primeira; nada muda até Aprovar (AD-268). Aprovar e Rejeitar seguem pelo
  `SuggestionActions` (mesma regra de permissão e o diálogo de recebimento, AD-269).
- Com várias pendentes, um clique mostra todas, cada uma no seu campo, e leva à primeira da página. Fica assim até a
  pessoa decidir ou sair da página. Clicar de novo leva de novo à primeira.
- Cada campo: o valor novo no lugar do atual, o atual riscado, de onde veio (movimento e data no tribunal) e
  Rejeitar/Aprovar. Duas sugestões no mesmo campo: uma caixa para cada.
- Lugares no detalhe do serviço: situação (cabeçalho), fase (faixa), vara e data de autuação (grupo Juízo; o
  preenchimento é uma sugestão só: o valor nos dois campos e os botões uma vez, pelos campos que ainda estão vazios,
  `caseFillOf`), cancelar prazos (bloco Prazos) e registrar recebimento (bloco Financeiro). O bloco que tem a
  sugestão abre sozinho (`Panel reveal`).
- Detalhe do lançamento: o mesmo, com o recebimento logo abaixo da faixa.

## Passos

1. `apps/web/src/components/suggestion-button.tsx`: `SuggestionButton` vira botão simples (`onClick`);
   `SuggestionPreview` (a caixa no campo) e `scrollToSuggestion`.
2. `apps/web/src/components/panel.tsx`: `reveal` (contador, como o "Expandir tudo") abre o bloco.
3. `expert-cases/details` (página, `case-details-view`, `case-notifications`, `case-finance`) e `finance/details`.
4. Testes do botão e do detalhe; `pnpm run check`, build do web; registro (AD-318, `feature.md`, roadmap).
