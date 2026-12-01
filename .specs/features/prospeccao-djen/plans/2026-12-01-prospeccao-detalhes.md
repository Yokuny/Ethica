# Prospecção: página de detalhes do processo

Pedido do usuário (2026-12-01): tirar as colunas Partes e Advogados das listas e abrir cada processo numa página
`/prospecting/details`, no lugar do diálogo, com o padrão do detalhe do lançamento (leitura em cima, formulário
aberto embaixo, Salvar no cabeçalho e no rodapé, AD-312).

## Passos

1. API: `GET /prospecting/leads/:processNumber` (visualizar Prospecção, pacote exigido) devolve o processo lido
   (tribunal, órgão, vara quando houver, classe, especialidades, etapas, partes, advogados com "já trabalhou junto",
   peritos, publicações recentes) e a oportunidade do escritório. Vara e etapa aberta são opcionais: quem chega pela
   aba "Para perito" pode não ter nenhuma das duas. Processo desconhecido = 404. Testes e2e.
2. Web: `prospecting/details/index.tsx` sob o `route.tsx` (o bloqueio do pacote vale). Leitura com `RecordHeader`,
   `RecordStats` e `PanelGroup`, com Partes, Advogados (busca Google/Instagram/LinkedIn, OAB e lado, selo "já
   trabalhou junto"), Peritos e Publicações em tabela. Embaixo, o formulário da oportunidade para quem tem
   `prospecting.update`; Descartar e Fechar no rodapé. Sai o `lead-dialog.tsx`; o `CloseLeadDialog` fica (é uma escolha).
3. Listas: saem as colunas Partes e Advogados nas duas abas; a linha abre o detalhe.
4. AD nova estendendo a edição na página de detalhe (AD-312) à oportunidade da Prospecção.
5. Conferir no navegador, gate, registro e push.
