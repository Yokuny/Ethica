# Disjuntor por tribunal no Datajud — Specification

**Origem**: pedido do usuário em 2026-12-06 (`docs/roadmap.md`, "Circuit breaker por tribunal no cliente Datajud do worker"). Evolução de `automacao-datajud`; registro vivo em `docs/features/automacao-datajud/feature.md`. Decisão: AD-355. Tabela de premissas confirmada pelo usuário em 2026-12-06 ("Sim, tudo"), depois de escrita.

## Problem Statement

O worker consulta o Datajud uma vez por dia, às 05:00, em lotes de até 50 processos por tribunal (AD-277, AD-303). Cada lote tenta sozinho até 12 vezes (AD-286), com espera crescente até 30 minutos, sem saber que outro lote do mesmo tribunal acabou de falhar. Quando o tribunal fica fora por algumas horas, o lote gasta as 12 tentativas em cerca de 4 horas e desiste até o dia seguinte.

## Evidence (2026-12-06)

Lido dos logs do worker na Railway (deploys de 29/11 a 06/12, 41 linhas `datajud.request`) e da fila em produção (`court_refresh_batch`, só leitura):

| Dia | Tribunal | Processos | Resultado | Tentativas |
| --- | --- | --- | --- | --- |
| 28/11 | TRT16 | 1 | respondeu | 3 |
| 29/11 | TRT16 | 1 | respondeu | 6 |
| 30/11 | TRT16 | 1 | respondeu | 4 (05:11) |
| 01/12 | TRT16 | 1 | **desistiu** | 12 (última 08:47) |
| 02/12 | TRT16 | 1 | **desistiu** | 12 (última 09:03) |
| 03/12 | TRT16 | 1 | respondeu | 6 (05:41) |
| 04/12 | TRT16 | 1 | respondeu | 1 |
| 05/12 | TRT16 | 1 | respondeu | 2 |
| 06/12 | TRT16 | 1 | respondeu | 5 (05:16; uma das cinco foi um reinício do worker, sem chamada) |

- Em 2 de 9 dias o único lote esgotou as 12 tentativas antes das 09:05 de Brasília e o processo ficou sem consulta no dia. Em 24 e 25/11 tinha passado na 9ª.
- Toda falha foi 429 `es_rejected_execution_exception` (fila de busca com 1000 a 1005 tarefas) ou 504 aos 60 s. O 429 volta em 0,6 s ou depois de 11 a 57 s. Nenhuma chamada chegou aos 120 s.
- Produção tem um escritório, um tribunal, um lote e um processo. Nenhum tribunal tem dois lotes; `WORKER_CONCURRENCY` é 1 e o worker reiniciou 17 vezes em 7 dias (deploys).
- A fila não olha o tipo do erro: 400, 401, 403 e 404 (`DatajudError`) também voltam para a fila hoje, ao contrário do que o pedido supunha. Só o `client.ts` e o teste dele usam a classe.
- **Não verificado**: se o TRT16 teria respondido mais tarde em 01/12 e 02/12. Depois da 12ª tentativa não houve chamada.

Leitura: a perda de hoje é o **limite de tentativas acabar cedo**, não lotes irmãos insistindo no tribunal (não existem). A economia de chamadas entre lotes do mesmo tribunal só aparece com mais de 50 processos num tribunal.

## Goals

- [ ] Um tribunal fora do ar de manhã ainda é consultado no mesmo dia quando volta: o lote tenta até o dia acabar, não até a 12ª tentativa.
- [ ] Quando um lote falha por recusa do Datajud, os outros lotes do mesmo tribunal esperam sem gastar chamada nem tentativa.
- [ ] Um tribunal em espera não segura os lotes dos outros.
- [ ] Nenhum lote fica na fila de um dia para o outro.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Busca na hora da API (preencher pelo número) | A pessoa está esperando e é uma chamada só; a falha já vira sugestão pela automação (AD-309). A API não lê a fila do worker. |
| Limite de consultas simultâneas por tribunal | `WORKER_CONCURRENCY` é 1 em produção; com mais, a primeira rodada faz até uma chamada por laço. |
| Resposta truncada (`truncated`) e mesmo número em dois lotes | Item próprio do roadmap. |
| Mostrar o tribunal em espera na página Automação | A lista já diz "Aguardando" (nunca consultado) e "Sem resposta do tribunal" (3 dias sem consulta); a espera de algumas horas não muda o que a pessoa faz. |
| Mudar o horário das 05:00 ou espalhar os lotes | AD-303 segue; os dados não pedem. |

## Answers to the six questions

| # | Pergunta | Resposta |
| --- | --- | --- |
| 1 | Vale fazer agora? | **Sim, a parte que os logs pedem**: o limite passar de 12 tentativas para o fim do dia (DJT-01, DJT-02). A espera dos lotes irmãos (DJT-03) não tem efeito com os dados de hoje; entra junto por ser uma consulta na fila e porque os TJ acabaram de entrar (AD-353), mas pode ficar para depois sem perda. |
| 2 | Onde o estado mora? | Na própria fila, no banco: o "tribunal aberto" é o `runAt` dos lotes dele. Sem collection nova e sem estado em memória, que os 17 reinícios da semana apagariam. |
| 3 | Lote devolvido gasta tentativa? | O lote que **não chamou** não gasta: ele nem é retirado da fila, só tem o `runAt` empurrado. O lote que chamou e falhou gasta a dele. O que impede a fila eterna é o dia: lote de um dia que já acabou termina sem chamar. |
| 4 | Valores | Abre na **primeira** falha (a recusa é a regra: metade das chamadas ou mais). A consulta de teste é o próprio lote que falhou, na espera que a fila já tem (1, 2, 4, 8, 16 e depois 30 minutos, com variação de 15 a 45), que cresce a cada falha seguida. Os irmãos esperam **60 minutos** a contar da última falha, mais que a maior espera do lote de teste, para nunca acordarem antes dele; quando o tribunal responde, são liberados na hora. |
| 5 | Busca na hora entra? | Não (Out of Scope). |
| 6 | Log, métricas e tela | Uma linha `worker.court_held` (tribunal, até quando, quantos lotes esperam) e `expired: true` no lote que o dia encerrou. Sem métrica nova: `datajud_requests_total{court,outcome}` já mostra o tribunal recusando. Tela sem mudança. |

## What it gives up (against the request as written)

- **"N falhas seguidas"**: não há contador. Qualquer recusa do Datajud segura os irmãos; a espera curta do começo (1 minuto) faz o papel do N.
- **"O período cresce a cada reabertura"**: cresce o intervalo entre as consultas de teste (o backoff da fila, até 30 minutos); os irmãos não têm período próprio, esperam até o teste passar.
- **Menos chamadas a um tribunal fora o dia inteiro**: com um lote por tribunal sobe de 12 para cerca de 40 chamadas no dia (uma a cada 30 minutos, cada uma ocupando o cluster do CNJ por até 60 s). Cai só para tribunal com vários lotes: de 12 por lote para as mesmas 40 no total.
- **"Uma única consulta de teste"**: vale com um laço (produção). Com `WORKER_CONCURRENCY` maior, até uma por laço.
- **Estado por tribunal em métrica**: não existe; lê-se na fila (`runAt` dos lotes) e no log.

## Requirements

### DJT-01 — O lote tenta até o dia acabar

**Story**: como escritório com a Automação, quero que o processo seja consultado no dia mesmo que o tribunal passe a manhã fora.

1. WHEN o lote falha THE SYSTEM SHALL devolvê-lo à fila com a espera atual (até 30 minutos) enquanto o dia do lote for hoje, com `BATCH_MAX_ATTEMPTS` cobrindo o dia inteiro (48: uma a cada 30 minutos por 24 horas).
2. WHEN a consulta responde THE SYSTEM SHALL gravar como hoje (linha de base, avisos, sugestões), sem diferença.

### DJT-02 — O lote não passa do dia

1. WHEN um lote é retirado da fila e o dia dele (`payload.day`, em Brasília) já não é hoje THE SYSTEM SHALL encerrá-lo sem chamar o Datajud e escrever `worker.court_refresh_batch` com `expired: true`.
2. THE SYSTEM SHALL deixar a rodada das 05:00 do dia seguinte recriar o lote, como hoje.

### DJT-03 — Os outros lotes do tribunal esperam

1. WHEN um lote falha com `DatajudRetryableError` THE SYSTEM SHALL empurrar para daqui a 60 minutos o `runAt` dos lotes `court_refresh_batch` do mesmo tribunal que estão na fila com `runAt` anterior a isso, sem mexer em `attempts`.
2. WHEN o lote falha por outro erro (banco, código) THE SYSTEM SHALL NOT segurar os irmãos.
3. THE SYSTEM SHALL NOT alterar lotes de outros tribunais nem outros tipos de job.
4. WHEN a espera é aplicada THE SYSTEM SHALL escrever `worker.court_held` com `court`, `day`, `until` e `batches` (quantos lotes foram empurrados).
5. WHEN a consulta de um lote responde THE SYSTEM SHALL trazer para agora o `runAt` dos lotes do mesmo tribunal que estão na fila esperando.

### DJT-04 — Recusa que não muda no dia encerra o lote

1. WHEN o Datajud responde 400, 401, 403 ou 404 (`DatajudError`) THE SYSTEM SHALL encerrar o lote sem nova tentativa no dia e escrever `worker.court_refresh_batch` com `refused: true`; a linha `datajud.request` já traz o status.

## Design (inline)

Tudo no worker, sem tocar `packages/datajud` (cliente compartilhado com a API) nem o model `WorkerJob`.

- `apps/worker/src/jobs/court-refresh.ts`
  - `BATCH_MAX_ATTEMPTS` 12 → 48, com o comentário do porquê (DJT-01).
  - `COURT_HOLD_MS = 60 * 60_000` (acima dos 45 minutos de espera máxima da fila mais os 120 s da chamada) e `holdCourt(court, until)`: `WorkerJob.updateMany({ kind: 'court_refresh_batch', status: 'queued', 'payload.court': court, runAt: { $lt: until } }, { $set: { runAt: until } })`; devolve quantos mudou. O lote que falhou está `running` e fica de fora; a `fail` da fila dá a espera dele.
  - `releaseCourt(court, now)`: o mesmo filtro com `runAt: { $gt: now }` → `runAt: now`.
- `apps/worker/src/jobs/index.ts`, handler `court_refresh_batch`
  - antes de chamar: `batch.day !== dateInDisplayTz(now)` → log com `expired: true` e fim (DJT-02);
  - `catch` de `DatajudRetryableError`: `holdCourt`, log `worker.court_held`, relança o erro (DJT-03);
  - `catch` de `DatajudError`: log com `refused: true` e fim, sem relançar (DJT-04);
  - depois do sucesso: `releaseCourt` (DJT-03.5).
- `apps/worker/src/queue/queue.ts`: sem mudança. Empurrar o `runAt` de quem está na fila é o que a fila já sabe fazer; não há caminho novo de "devolver sem contar".

Por que não um disjuntor clássico em memória (fechado, aberto, meio aberto): pede contador, três estados e um jeito de devolver job sem contar tentativa, e perde o estado a cada deploy. Por que não uma collection de estado por tribunal: é o `runAt` com outro nome.

Casos de borda:

| Caso | Comportamento |
| --- | --- |
| Lote de teste falha 48 vezes | Termina `failed`; um irmão acorda em até 60 minutos e vira o teste, recomeçando a espera em 1 minuto. O dia encerra todos. |
| Erro de código ou de banco num lote | Tenta 48 vezes no dia em vez de 12, sem segurar os irmãos. Cada tentativa refaz a chamada ao Datajud (a consulta é o primeiro passo do lote): até 48 chamadas no dia por um erro nosso. |
| Chave do CNJ trocada (401) ou índice que não existe (404) | Uma chamada por lote no dia, em vez de 12 (DJT-04). |
| Lote em espera cruza a meia-noite | Acorda, vê o dia vencido e termina (DJT-02). |
| Deploy no meio | Nada se perde: o estado é o `runAt`. |
| Irmãos liberados juntos depois do sucesso | O tribunal acabou de responder; se um falhar, empurra os outros de novo. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Fazer agora | Sim: DJT-01 e DJT-02 pelos dois dias perdidos; DJT-03 junto | Logs de 28/11 a 06/12 | **No** |
| Estado na fila (`runAt`), sem contador nem estados | Sim | Menos conceitos; sobrevive a deploy | **No** |
| Abre na primeira falha; irmãos esperam o lote de teste passar (até 60 minutos por falha) | Sim | A recusa é a regra; o backoff do lote de teste já cresce | **No** |
| Tribunal fora o dia inteiro recebe cerca de 40 chamadas (hoje 12) | Sim | É o preço de não desistir às 09:00 | **No** |
| 400/401/403/404 encerram o lote do dia em vez de voltar para a fila | Sim | Não mudam no dia; hoje gastam 12 chamadas | **No** |
| Limite do dia à meia-noite de Brasília | Sim | É o `day` do lote; a rodada seguinte é às 05:00 | No |
| Supersede o limite de 12 da AD-286 | Sim | O limite passa a ser o dia | No |

## Success Criteria

- Teste de integração: lote de ontem termina sem chamar o client; falha retryable empurra o irmão do mesmo tribunal e não o de outro; falha de outro tipo não empurra ninguém; `attempts` do irmão não muda; sucesso libera o irmão; `DatajudError` encerra o lote sem relançar.
- Em produção, nos logs: nenhum `worker.job_failed` com `final: true` de `court_refresh_batch` antes das 23:00 de Brasília; `worker.court_held` aparece quando houver tribunal com dois lotes.
