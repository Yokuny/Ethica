---
feature: Movimentações com as publicações do DJEN
slug: movimentacoes-djen
descricao: A seção Movimentações do serviço junta o lançado à mão, as publicações do DJEN com o texto e os movimentos do Datajud
data: 2026-12-10
status: parcial
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db, packages/djen]
decisoes: [AD-360]
spec: [.specs/features/movimentacoes-djen]
---

# Movimentações com as publicações do DJEN

**Status**: parcial · **Atualizado**: 2026-12-10 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`, `packages/djen`

> Documento vivo. A intenção está em `.specs/features/movimentacoes-djen/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='movimentacoes-djen'`.

## O que foi feito

- A página do serviço tem uma seção só para o andamento do processo, **Movimentações**; a seção "No tribunal" saiu.
- A lista junta, da mais nova para a mais antiga, três origens, cada linha com o selo da sua: lançada à mão, Diário
  de Justiça (publicação do DJEN) e tribunal (movimento em código do Datajud, os 30 mais recentes, sem ruído).
- A linha da publicação mostra o tipo da comunicação e duas linhas de um trecho que começa no ato (despacho,
  decisão, intimação), não no cabeçalho do tribunal. Clicar abre o órgão, o texto inteiro e o link do documento.
- O worker lê uma vez por dia as publicações de cada processo acompanhado pela Automação, pelo número; a primeira
  leitura traz o histórico, as seguintes só o que saiu desde a última publicação guardada.
- Publicações e movimentos do Datajud são do módulo Automação; sem ele, a seção mostra as lançadas à mão e a oferta.

## Por que

O usuário não sabia o que ia em "No tribunal" e o que ia em "Movimentações", e a lista do Datajud não dizia nada: só
o nome do movimento em código ("Expedição de documento · Outros documentos"). O texto está no DJEN (AD-304). Decisões
do usuário em 2026-12-06 (AD-360): o Datajud continua por trás (sugestões, avisos, página Automação) e os movimentos
dele ficam na mesma lista; vale para quem tem a Automação; a publicação **não** conta para serviço parado (AD-121).

## Como

- `packages/djen/src/client.ts` — `byProcess` (busca pelo número, a partir de um dia) e `publicationSummary` (o
  trecho a partir do ato).
- `packages/db/src/models/court-publication.model.ts` — `CourtPublication`, sem tenant, única por `djenId`. Separada
  da `DjenPublication`, que é da Prospecção e sai com a retenção dela (AD-326).
- `apps/worker/src/jobs/djen-cases.ts` — job `djen_read_cases`, um por dia a partir das 04:00
  (`apps/worker/src/scheduler.ts`). É do escopo do DJEN (`jobScope` em `apps/worker/src/queue/queue.ts`, AD-328): só
  o leitor com IP do Brasil o pega. Publicação cancelada não é guardada.
- `apps/api/src/modules/automation/` — `GET /automation/cases/:id/court-timeline` devolve `{ movements, publications }`
  (tipo `CourtTimeline` em `packages/contracts/src/schemas/court-process.schema.ts`); a rota `/court-process` saiu.
- `apps/web/src/routes/_private/expert-cases/details/@components/case-movements.tsx` monta a lista com
  `@utils/movement-rows.ts`.

## Como testar

- `pnpm vitest run djen-cases movement-rows case-movements automation.router client.unit queue.int`.
- Leitura real: de um IP brasileiro, rodar o worker contra o banco **local** com um serviço de número real e o módulo
  ligado; o job deve gravar as publicações em `courtpublications`.

## Pendências

- [ ] A situação "aguardando / não encontrado no tribunal" deixou de aparecer no serviço; fica só na página Automação.
- [ ] Publicação cancelada depois de guardada continua na lista: a leitura seguinte só pede do último dia em diante.
  Entra na spec `intimacoes-djen` (INT-04).
- [ ] Escala: um pedido ao DJEN por processo por dia (dois por segundo no máximo); com milhares de processos, ler
  por tribunal e dia em vez de por número.
- [ ] O trecho começa em "DESPACHO", "DECISÃO", "SENTENÇA", "ATO ORDINATÓRIO" ou "Fica(m)"; conferido na primeira
  leitura de produção (TRT16, TJRS, TJSC). Outros tribunais podem pedir outras marcas.
- [ ] Intimação de processo sigiloso vem do DJEN só com "Processo sigiloso. Para visualização do documento, consulte os
  autos digitais" e aparece assim na lista (11 das 67 primeiras, todas do TJRS): mostra a data, não o conteúdo.
- [ ] Prazo, aviso no sino e sugestão a partir da intimação: spec em `intimacoes-djen`, aguardando as respostas da perita.

## Histórico

- 2026-12-10 — Prazo e sugestão a partir da intimação e a publicação cancelada passaram para a spec
  `.specs/features/intimacoes-djen/spec.md` (feature `intimacoes-djen`).
- 2026-12-07 — Segunda passada de limpeza: a descrição do complemento do movimento (`complements[].description`), que
  ninguém lia, saiu do client do Datajud, do model e do contrato; dois `feature.md` (`painel-automacao`,
  `sugestoes-datajud`) ainda apontavam para arquivos apagados e foram corrigidos. Em produção, a descrição foi
  apagada dos movimentos do processo já gravado (`$unset` em `courtprocesses`, com o OK do usuário).
- 2026-12-07 — Limpeza do que sobrou da seção "No tribunal": a classe e a data de atualização do processo
  (`className`, `sourceUpdatedAt` do `CourtProcess`) só eram lidas pelo cabeçalho daquela seção; saíram do client do
  Datajud, do model e das duas gravações (API e worker). Em produção, os dois campos foram apagados do
  processo já gravado (`$unset` em `courtprocesses`, com o OK do usuário).
- 2026-12-06 — Conferido em tela larga (1440 px), em produção, em três serviços do TJRS: um com 12 publicações (atos
  ordinatórios do eproc e despachos, trecho a partir de "ATO ORDINATÓRIO" e "DESPACHO/DECISÃO"), a tabela com as três
  colunas sem rolagem lateral e o diálogo com o link do eproc; um só com intimações de processo sigiloso; um sem
  publicação, com a seção vazia. O trecho quebra em 28 rem (largura do `TableIdentity`) e deixa espaço livre na coluna.
  Nenhum serviço do TJRS tem movimento do Datajud ainda (aguardam a primeira consulta).
- 2026-12-06 — Conferido no navegador, em produção (login do usuário, só leitura), no serviço do TRT16: "No tribunal"
  não existe mais; Movimentações mostra 41 linhas por data (11 do Diário de Justiça, 30 do tribunal), o trecho em duas
  linhas a partir do ato e, no clique, o órgão, o texto inteiro e o link do PJe em outra aba. A descrição da seção
  passava de duas linhas e era cortada: texto encurtado. Janela estreita (550 px); em tela larga e nos serviços do
  TJRS e TJSC não foi visto.
- 2026-12-06 — As 14 publicações cujo trecho começa no início do texto foram lidas: 3 são "Lista de distribuição" e
  11 são intimações de processo sigiloso do TJRS, todas textos curtos sem cabeçalho. A regra do trecho não precisou
  de ajuste.
- 2026-12-06 — Primeira leitura em produção: leitor do DJEN reconstruído pelo usuário; o job do dia tinha falhado
  ("job desconhecido", pego pelo worker antigo na troca do deploy) e foi devolvido à fila com o OK do usuário. 11
  processos pedidos em 14 s, 67 publicações guardadas em 9 deles (TRT16, TJRS, TJSC). O trecho começa no ato em 49,
  em "Fica" em 4 e no início do texto em 14 (11 do TJRS): falta olhar essas na tela.
- 2026-12-06 — Produção: o papel `ethica-worker` do Atlas ganhou a collection `courtpublications` (feito pelo usuário,
  conferido nos privilégios do usuário do worker). Sem isso o worker não subiria, porque cria o índice ao iniciar.
- 2026-12-06 — Divergência da spec (MVD-02): o órgão saiu da linha e ficou só no diálogo, porque a linha de apoio da
  tabela mostra duas linhas e o nome da vara, igual em quase toda linha, ocupava o começo do trecho. No mesmo dia a
  ordem é publicação, lançada à mão, tribunal.
- 2026-12-06 — Implementado. Consulta real ao DJEN pelo número de um processo do TRT16: 11 publicações desde a
  distribuição, com texto inteiro e link, contra cerca de 30 linhas em código do Datajud; o filtro
  `dataDisponibilizacaoInicio` sozinho funciona. Divergência do pedido inicial ("remover a automação do Datajud desses
  valores"): perguntado, o usuário escolheu manter os movimentos do Datajud na mesma lista.

## Referências

- Spec (congelada): `.specs/features/movimentacoes-djen/`
