# Leitura diária do DJEN — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O worker lê todo dia, às 04:00, as publicações do dia anterior no DJEN de todos os TRTs e TJs, guarda só as
que interessam à Prospecção (sem tenant), classificadas e agrupadas por processo, e liga cada órgão a uma vara da
base compartilhada.

**Architecture:** Pacote novo `packages/djen` (client HTTP + regras puras de classificação e de cidade do órgão, como o
`packages/datajud`); três models novos no `packages/db` (`DjenPublication`, `ProspectProcess`, `DjenReadDay`); rotina
`djen_read` no `apps/worker`. Nada de API ou tela nesta etapa (etapa 4).

**Tech Stack:** Node 24 `fetch`, Mongoose (só em `packages/db`), Vitest 4.

**Spec:** `.specs/features/prospeccao-djen/design.md` (etapa 3) · AD-323 · base de termos
`.specs/features/prospeccao-djen/termos-especialidades.md`.

## Global Constraints

- API: `https://comunicaapi.pje.jus.br/api/v1/comunicacao`, sem autenticação; parâmetros `texto`, `siglaTribunal`,
  `dataDisponibilizacaoInicio`, `dataDisponibilizacaoFim`, `pagina`, `itensPorPagina` (**50**, máximo seguro).
- A busca por `texto` é **frase exata**. Frases lidas, todas, por tribunal e dia: `perito nomeado`, `perita nomeada`,
  `nomeio como perito`, `nomeio como perita`, `nomeio o perito`, `nomeio a perita`, `nomeio perito`,
  `nomeação de perito`, `nomeio para atuar como perito`, `designo como perito`, `em caso de recusa`, `perícia`.
- Tribunais: `TRT1`…`TRT24` e os 27 TJs (`TJAC TJAL TJAM TJAP TJBA TJCE TJDFT TJES TJGO TJMA TJMG TJMS TJMT TJPA TJPB
  TJPE TJPI TJPR TJRJ TJRN TJRO TJRR TJRS TJSC TJSE TJSP TJTO`).
- Recusa por IP de fora do Brasil = HTTP **403**: a rotina para na hora e registra o dia como bloqueado (produção na
  Railway, EUA, até a migração da AD-324); nada de repetir em rajada.
- Página vazia no meio: repetir a mesma página antes de desistir; 500/429/timeout: tentar de novo com espera crescente.
- Deduplicar pelo `id` da comunicação; `texto` é HTML hostil: guardar já limpo (sem tags, `class`, `style`, `id`,
  script, `javascript:`).
- Nome de código em inglês; termos novos no `docs/glossary.md` antes do código (AD-140); só `packages/db` importa
  `mongoose`; o worker não importa nada do `apps/api` (AD-267).
- MVP: sem script de migração nem código de compatibilidade (memória do projeto, 2026-11-30).
- Gate: `pnpm run check`; commit por task na `main`; fixtures de teste **sintéticas** (nunca nomes reais de partes).

## Review Focus

1. Tribunal com mais de 10 mil resultados numa frase e dia (`count` no teto): registrar no dia e no log, nunca
   cortar em silêncio.
2. 403 no primeiro pedido: o dia fica `blocked`, nenhuma publicação gravada, a rotina não tenta os outros tribunais.
3. A mesma publicação vinda por duas frases: grava uma vez.
4. Publicação cancelada depois (`status`/`data_cancelamento`): a etapa fica marcada como cancelada, não some.
5. Órgão cujo nome não tem cidade reconhecível: a publicação é guardada com o nome do órgão e sem vara; o dia conta
   quantos ficaram sem vara.

---

### Task 1: Client do DJEN

**Files:** Create `packages/djen/{package.json,tsconfig.json,src/index.ts,src/client.ts,src/client.unit.test.ts,src/fixtures/*.json}`;
Modify raiz (workspace, `tsconfig` references e o que o `packages/datajud` também tem).

**Interfaces — Produces:**
- `type DjenItem` (os campos da API que usamos: `id, data_disponibilizacao, siglaTribunal, idOrgao, nomeOrgao,
  numero_processo, numeroprocessocommascara, nomeClasse, tipoComunicacao, texto, link, hash, status,
  data_cancelamento, motivo_cancelamento, destinatarios[{nome, polo}], destinatarioadvogados[{advogado{nome,
  numero_oab, uf_oab}}]`).
- `class DjenBlockedError extends Error` (403) e `class DjenRetryableError extends Error`.
- `createDjenClient({ baseUrl?: string; minIntervalMs?: number; fetch?: typeof fetch })` →
  `{ search(params: { court: string; text: string; day: string }): AsyncGenerator<{ items: DjenItem[]; count: number }> }`
  — pagina de 50 até acabar, uma página vazia no meio é repetida uma vez, intervalo mínimo entre pedidos.
- `cleanText(html: string): string` — texto sem HTML, espaços colapsados.

- [ ] Testes que falham (fetch falso): pagina até a última; 403 lança `DjenBlockedError` no primeiro pedido; 500 lança
  `DjenRetryableError`; página vazia no meio é repetida; `cleanText('<p class="x" style="y">A&amp;B<script>z</script></p>')`
  é `'A&B'`.
- [ ] Implementar; `pnpm vitest run --project unit djen` → PASS; `pnpm run check`.
- [ ] Commit `feat(prospeccao-djen): client da API pública do DJEN`.

### Task 2: Regras de classificação

**Files:** Create `packages/djen/src/classify.ts`, `classify.unit.test.ts`.

**Interfaces — Produces** (funções puras sobre texto já limpo):
- `type ProspectStage = 'nomination' | 'reserve_list' | 'examination_ordered' | 'examination_scheduled' | 'report_filed' | 'expert_replaced'`.
- `type Specialty` = as chaves da tabela "Termos de classificação" da base de termos: `occupational_safety`,
  `medical`, `accounting`, `civil_construction`, `real_estate_appraisal`, `handwriting`, `mechanical_electrical`,
  `traffic_accident`, `psychology_social`, `dentistry`, `forensic_it`, `physiotherapy`.
- `classify(text: string): { stages: ProspectStage[]; specialties: Specialty[]; examinationDate?: string; deadlineDays?: number }`
  — especialidade pela profissão perto de "perit" (janela de 250 caracteres) e, sem ela, pelo assunto; os termos vêm
  da base de termos, numa constante só; sem nada → `specialties: []` ("a confirmar").
- `expertNames(text: string): { name: string; registration?: string; reserve: boolean }[]` — nomes depois de
  "nomeio (como|o|a) perit[oa]…", "perit[oa] nomead[oa]…", e a lista depois de "em caso de recusa".
- `lawyerSides(items: DjenItem[]): Map<oabKey, 'plaintiff' | 'defendant'>` — lado do advogado só quando a publicação
  tem destinatários de um polo só (`A` → `plaintiff`, `P` → `defendant`).
- `isRelevant(result) = stages.length > 0`.

- [ ] Testes que falham com textos sintéticos, um por etapa e por especialidade (incluindo "nomeio o perito Fulano,
  CPF…" → sem especialidade; "insalubridade" sem profissão → `occupational_safety`; "engenheiro civil" + "vícios
  construtivos" → `civil_construction`), `expertNames` com lista de reserva e `lawyerSides` com um e dois polos.
- [ ] Implementar; testes → PASS; commit `feat(prospeccao-djen): classificação das publicações por regras`.

### Task 3: Cidade do órgão

**Files:** Create `packages/djen/src/court-unit.ts`, `court-unit.unit.test.ts`.

**Interfaces — Produces:**
- `COURT_STATES: Record<string, BrazilianState[]>` — UF de cada TJ e de cada TRT (TRT2 e TRT15 `SP`; TRT8 `PA AP`;
  TRT10 `DF TO`; TRT11 `AM RR`; TRT14 `RO AC`; os demais, a UF da sede).
- `courtTypeOf(court: string): CourtType` — TRT → `labor`, TJ → `civil`.
- `cityOfUnit(court: string, unitName: string): { state: BrazilianState; city: string } | undefined` — tira a cidade
  do nome ("… de Santo André", "… da Comarca de São Bernardo do Campo", "Catalão - 2ª Vara de Família", "… da
  Capital" → capital da UF) e confere com `findMunicipality` nas UFs do tribunal.

- [ ] Testes que falham: os quatro formatos acima, um nome sem cidade (`undefined`), cidade de outra UF (`undefined`).
- [ ] Implementar; testes → PASS; commit `feat(prospeccao-djen): cidade do órgão pelo nome e o IBGE`.

### Task 4: Models e glossário

**Files:** Create `packages/db/src/models/{djen-publication,prospect-process,djen-read-day}.model.ts` (+ testes de
model se o padrão do pacote tiver); Modify `packages/db/src/index.ts` (exports, `syncWorkerIndexes`, `syncIndexes`),
`docs/glossary.md`.

**Interfaces — Produces** (sem `Tenant`, AD-323):
- `DjenPublication`: `djenId` (único), `court`, `orgId`, `orgName`, `CourtDivision?`, `processNumber`, `className?`,
  `day` (`YYYY-MM-DD`), `kind`, `text` (limpo), `link?`, `certificateHash?`, `parties[{name, side}]`,
  `lawyers[{name, oab, state, side?}]`, `stages`, `specialties`, `experts[{name, registration?, reserve}]`,
  `cancelledAt?`, `cancelReason?`; índices `{ processNumber: 1, day: -1 }`, `{ court: 1, day: -1 }`.
- `ProspectProcess`: `processNumber` (único), `court`, `CourtDivision?`, `orgName`, `className?`, `specialties`,
  `stages[{ stage, day, closesOn, DjenPublication, cancelled }]`, `parties`, `lawyers` (com o lado quando conhecido),
  `experts`, `lastDay`; índices `{ lastDay: -1 }`, `{ CourtDivision: 1, lastDay: -1 }`.
- `DjenReadDay`: `day` (único), `status: 'done' | 'partial' | 'blocked'`, `courts[{ court, read, kept, capped }]`,
  `withoutDivision`, `startedAt`, `finishedAt?`.
- Glossário: Publicação do DJEN (`DjenPublication`), Processo prospectado (`ProspectProcess`), Leitura do dia
  (`DjenReadDay`), Etapa da prospecção (`ProspectStage`), Especialidade (`Specialty`).

- [ ] Teste de model (único em `djenId`/`processNumber`) que falha; implementar; `pnpm run check` → PASS.
- [ ] Commit `feat(prospeccao-djen): publicações e processos do DJEN sem tenant`.

### Task 5: Rotina `djen_read` no worker

**Files:** Create `apps/worker/src/jobs/djen-read.ts`, `djen-read.int.test.ts`; Modify `apps/worker/src/jobs/index.ts`,
`apps/worker/src/scheduler.ts` (`DJEN_READ_HOUR = 4`, `dedupeKey: djen_read:${day}`), `apps/worker/src/server.ts`
(cria o client), `apps/worker/src/config/env.config.ts` (só se precisar de `DJEN_BASE_URL` opcional para os testes).

**Interfaces — Consumes:** Tasks 1–4. **Produces:** `readDjen(deps: { djen: DjenClient }, now: Date): Promise<DjenReadDay>`.

Fluxo: dia a ler = ontem (fuso de exibição); se não existe nenhum `DjenReadDay` `done`, lê os **15 dias anteriores**
(carga inicial). Para cada tribunal e frase: busca, deduplica por `djenId`, classifica, descarta o que não é
relevante, resolve a vara (por `orgId` em `CourtDivision.djenOrgIds`; senão `cityOfUnit` + cria a vara com
`djenOrgIds: [orgId]`; sem cidade, fica sem vara), grava a publicação (upsert por `djenId`, atualizando cancelamento)
e atualiza o `ProspectProcess` (etapas com `closesOn`: nomeação/perícia determinada = dia + 15; perícia marcada = a
data da perícia; laudo entregue = dia + prazo escrito ou 15). `DjenBlockedError` → dia `blocked` e fim. Ao terminar,
apaga publicações e processos com `lastDay` de mais de 90 dias (a etapa 4 vai proteger os que têm `Lead`).

- [ ] Teste de integração que falha (client falso, banco de teste): grava só as relevantes; a mesma publicação por
  duas frases grava uma vez; cria a vara pela cidade e reaproveita na segunda vez; 403 → `blocked` sem gravar; primeira
  execução lê 15 dias; `count` no teto marca `capped`; cancelamento marca a etapa.
- [ ] Implementar; `pnpm vitest run --project integration djen-read` → PASS; `pnpm run check`.
- [ ] Rodar uma vez de verdade, do computador local (IP no Brasil), contra o banco **local**, com um tribunal pequeno,
  e anotar no relatório quantas publicações, processos e varas saíram.
- [ ] Commit `feat(prospeccao-djen): leitura diária do DJEN no worker`.

### Task 6: Registro

- [ ] `docs/features/prospeccao-djen/feature.md` (o que foi feito, como testar, pendências: produção só depois da
  Hosteg; sugestão de termos novos e a tela ficam para a etapa 4), `.specs/features/prospeccao-djen/tasks.md` (etapa 3
  concluída), `docs/roadmap.md`, `docs/partners.md` (DJEN/CNJ como fonte), `pnpm docs:sync`; arquivar este plano em
  `.specs/features/prospeccao-djen/plans/`.
- [ ] Commit `docs(prospeccao-djen): leitura do DJEN registrada`.

## Divergências do design (decididas no plano)

- Lê **todos** os TRTs e TJs, não só os tribunais das áreas: as áreas só existem na etapa 4, e a base pronta faz uma
  área nova aparecer na hora. Custo: ~51 tribunais × 12 frases por dia; reavaliar se a leitura passar das 07:00.
- Guarda só publicação **relevante** (com etapa), já limpa; o resto não é gravado (LGPD e espaço).
- Órgão sem cidade reconhecível não vira vara (a vara exige cidade); a confirmação manual fica para a etapa 4.
- O e-mail semanal de termos novos fica para depois da etapa 4.
