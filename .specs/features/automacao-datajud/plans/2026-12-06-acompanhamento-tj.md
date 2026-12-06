# Acompanhamento dos processos de TJ (perícias cíveis)

**Data**: 2026-12-06 · **Feature**: `automacao-datajud` · **Decisão**: AD-353 · **Estado**: concluído.

## Por que existe

A AD-277 deixou os TJ de fora porque em 2026-11-22 eles recusavam toda consulta; os cíveis entrariam "quando houver fixture de TJ". O usuário pediu em 2026-12-06 para fechar essa dívida.

## O que foi medido (2026-12-06, máquina local, chave pública do CNJ)

| Pergunta | Resultado |
| --- | --- |
| O TJ responde? | TJRS, TJSP, TJSC, TJMG e TJDFT devolveram dados; TJMS e TJPR só 504/429 nas tentativas do dia |
| Formato | O mesmo dos TRT e TRF: `numeroProcesso`, `grau`, `classe`, `orgaoJulgador`, `dataAjuizamento`, `assuntos`, `movimentos` com `complementosTabelados` |
| Busca do lote (`terms` em `numeroProcesso`) | TJRS: 3 respostas limpas em 4; TJSP: 1 em 4 (as outras 504/429); TJSC: 1 em 5 (3 parciais, 1 504); 25 a 60 s cada |
| Códigos das regras | Presentes nos TJ (TJRS, TJSC, TJSP): 12548, 12165, 12176, 12169, 848, 466, 898, com `codigo` e `valor` numéricos. O alvará no movimento 60 com o complemento 73 foi visto num movimento só no TJRS; no TJSC e no TJDFT a busca achou documentos, mas as amostras não trouxeram o movimento |
| Nome do índice | `api_publica_tjdf` não existe (404); o do Distrito Federal é `api_publica_tjdft` |
| Atraso do índice (maior `dataHoraUltimaAtualizacao`) | TJSC, TJRS e TJDFT: 2026-10-16; TJSP: 2026-10-26; TJMG: 2026-11-09; TRT16 e TRF4: 2026-11-08 |

## O que mudou

1. `packages/contracts/src/schemas/court-process.schema.ts`: `TRACKED_COURT_TYPES` excluído; todo número de TRT, TRF ou TJ é acompanhado. O tribunal do DF passa a `TJDFT`.
2. `packages/db/src/workerReads.ts` e `apps/api/src/modules/automation/automation.service.ts`: sem o filtro de esfera.
3. Fixture real `packages/datajud/src/fixtures/tjrs-batch-by-number.json` (dois processos públicos do TJRS, um com alvará) e teste do client.
4. Textos da página Automação sem "trabalhistas e federais".

## O que fica

- Conferir com a perita as regras nos processos cíveis: o 12548 "Expedição de alvará de levantamento" é comum nos TJ e hoje só gera o aviso de pagamento em andamento (AD-274), não a sugestão de recebimento; o trânsito em julgado como hora de cobrar foi confirmado só para trabalhista e federal.
- O atraso do índice do CNJ (de 4 a 7 semanas no dia da medição) chega igual ao aviso; não há o que fazer do nosso lado.
- TJ com o cluster sobrecarregado (TJSP, TJSC, TJMS, TJPR) depende das 12 tentativas do dia (AD-286); o disjuntor por tribunal segue no roadmap.
