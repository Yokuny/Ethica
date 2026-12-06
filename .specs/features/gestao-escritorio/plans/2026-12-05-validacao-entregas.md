# Validação das entregas de 2026-12-05 — casos de uso e cenários de falha

Pedido do usuário: pensar nos casos de uso e nas falhas de tudo que entrou hoje e validar no teste e na tela.
Ambiente da tela: web `http://localhost:15174` + API `18081` (`web-s3`/`api-s3` do `.claude/launch.json`, com Chromium e S3 local).
Legenda do resultado: ✅ passou · ❌ falhou (corrigido no mesmo dia, ver coluna) · — não se aplica.

## A. Motivo ao rejeitar uma sugestão (`automacao-datajud`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| A1 | Rejeitar com motivo | sugestão `rejected`, motivo gravado | tela + unit |
| A2 | Rejeitar sem motivo | rejeita igual | unit |
| A3 | Motivo com mais de 300 caracteres | form barra; API responde 400 | tela + API |
| A4 | Cancelar o diálogo | nada enviado, sugestão segue pendente | tela |
| A5 | Rejeitar sugestão já decidida | recusado, nada muda | API |

## B. Honorário abaixo do recebido (`prazos-recebimentos`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| B1 | Honorário novo menor que o recebido | 422 `amount_below_received`, serviço e lançamento intactos, mensagem em pt-BR | e2e + tela |
| B2 | Igual ao recebido | grava, lançamento atualizado | e2e |
| B3 | Maior | grava, lançamento atualizado | tela |
| B4 | Zerar o honorário com recebimento | recusado como B1 | e2e |
| B5 | Sem recebimento, qualquer valor (inclusive 0) | grava | e2e |
| B6 | Edição sem mexer no honorário | não consulta nem recusa | unit |

## C. Rosca do Dashboard e filtro Categoria (`dashboard`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| C1 | Mouse sobre a fatia | tooltip com categoria, valor e explicação, acima do total central | tela |
| C2 | Clique na linha da legenda | Financeiro com natureza e categoria filtradas | tela + unit |
| C3 | "Filtros" mostra a categoria marcada e o contador | tela |
| C4 | Trocar a natureza para a outra | categoria da outra natureza cai | tela |
| C5 | Limpar filtros (lista vazia) | categoria sai | tela |
| C6 | Categoria inválida na URL | lista abre sem o filtro, sem tela de erro | tela |
| C7 | API filtra pela categoria | só lançamentos da categoria | API |

## D. Cidade do escritório no laudo (`biblioteca-modelos`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| D1 | Cidade preenchida | fecho e capa "Cidade/UF, 5 de dezembro de 2026." | unit + PDF na tela |
| D2 | Cidade em branco | data sozinha, como antes | unit |
| D3 | Mais de 80 caracteres | form barra; API 400 | tela + e2e |
| D4 | `[CIDADE]` num modelo | sai a cidade | unit |
| D5 | Exportar Word | mesma data com cidade | tela |

## E. Nomes na auditoria (`gestao-escritorio`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| E1 | Excluir serviço, anexo, compromisso, lançamento, laudo, modelo, responsável técnico, prazo | linha "Excluiu" com o nome | tela + e2e |
| E2 | Linha de exclusão | não é link | tela |
| E3 | Exclusão recusada (404, honorário 409) | nada no diário | e2e |
| E4 | Edição de permissões do membro | linha com o nome do membro | tela |

## F. Histórico na exportação ZIP (`documentos-pdf`)

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| F1 | Admin exporta | ZIP com `historico-auditoria.csv` | e2e + tela |
| F2 | Operador | 403 | e2e |
| F3 | Nome com `;` e aspas | CSV escapado | e2e |

## G. Visualizar PDF

| # | Caso | Esperado | Como |
| --- | --- | --- | --- |
| G1 | Visualizar PDF do laudo | abre o PDF | tela |
| G2 | Chromium ausente | mensagem de erro, sem travar a tela | já visto no 18080 |

## Resultado (2026-12-05)

Gate: `pnpm run check` com 173 arquivos e 1059 testes, build do web sem erro. Tela em `localhost:15174` (API `18081`).

| Caso | Resultado | Prova |
| --- | --- | --- |
| A1 | ✅ | tela: rejeitada com "Movimento de teste, não muda a fase" gravado |
| A2 | ✅ | `apps/web/src/components/suggestions-list.unit.test.tsx` |
| A3 | ❌→✅ | barrava, mas com "motivo inválido"; agora "motivo muito longo (até 300 caracteres)" na tela; API 400 no e2e de `notifications` |
| A4 | ✅ | tela: cancelar não envia, sugestão segue pendente |
| A5 | ✅ | e2e: rejeitar de novo dá 404 e o motivo não muda |
| B1 | ✅ | tela: "O valor não pode ficar abaixo do que já foi recebido.", serviço sem mudança; e2e |
| B2, B3 | ✅ | e2e (igual ao recebido grava e atualiza o lançamento) |
| B4 | ❌→✅ | zerar o honorário passava (o `0` pulava a checagem); corrigido em `case.service.ts` e coberto no e2e |
| B5 | ✅ | e2e novo: sem recebimento, zerar grava |
| B6 | ✅ | unit de `case.service` |
| C1 | ✅ | tela: tooltip "Honorários prévios · R$ 34.650,00" com a explicação |
| C2, C7 | ✅ | tela: Deslocamento abre `?kind=expense&category=travel`, só lançamentos de Deslocamento |
| C3, C4 | ✅ | tela: "Filtros 1"; trocar para Receita derruba a categoria de despesa |
| C5 | ✅ | tela: "Limpar filtros" na lista vazia volta a lista inteira |
| C6 | ❌→✅ | categoria inválida na URL dava "Something went wrong!"; agora abre sem o filtro (`transactions.interface.unit.test.ts`) |
| D1, G1 | ✅ | tela: capa do PDF com "Itajaí/SC, 5 de dezembro de 2026" |
| D2, D4 | ✅ | `report.unit.test.ts` |
| D3 | ✅ | tela: "cidade muito longa", nada gravado; e2e novo: API 400 |
| D5 | — | Word usa as mesmas variáveis do PDF (`report.variables.ts`); não baixado na tela |
| E1 | ✅ | e2e novo com serviço, compromisso, lançamento, prazo, modelo, responsável técnico e laudo; anexo no e2e de anexos; tela: compromisso e serviço excluídos pela interface |
| E2 | ✅ | tela: a linha "Excluiu" não é link |
| E3 | ✅ | e2e: 404 e honorário (409) não entram no diário |
| E4 | ✅ | tela: permissão do "Operador QA" trocada e desfeita; diário com o nome |
| F1, F3 | ✅ | ZIP lido no navegador: `historico-auditoria.csv` com as exclusões nomeadas; e2e |
| F2 | ✅ | e2e: operador 403 |
| G2 | ✅ | sem Chromium, a prévia mostra o erro e a tela segue usável |

Falha achada fora da matriz: `?action=delete` escrito à mão no Histórico de auditoria dava "Something went wrong!". Os filtros em lista de Serviços, Notificações, Varas, Automação e Histórico passam a ignorar valor fora do formato (`.catch(undefined)`, `activityLog.interface.unit.test.ts`).
