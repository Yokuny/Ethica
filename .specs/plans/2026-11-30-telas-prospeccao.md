# Etapa 4 — Telas da Prospecção — Plano de implementação

> **Para agentes:** executar com superpowers:subagent-driven-development, uma task por vez, um commit por task.

**Goal:** a pessoa cadastra a sua área (cidade base + raio + especialidades), vê a lista "Para assistente técnico"
com funil até virar serviço, e a lista "Para perito" com o próprio nome; a leitura do DJEN passa a ler só os tribunais
das áreas.

**Architecture:** módulo novo `apps/api/src/modules/prospecting` (dono de `ProspectArea` e `Lead`, lê
`DjenPublication`/`ProspectProcess`), que depende de `case` (varas, partes, serviços) e `identity` (pessoas) só por
service (AD-038). Models em `packages/db`; o worker lê `ProspectArea` e `Lead` direto do banco (AD-267). Web em
`apps/web/src/routes/_private/prospecting/`.

**Spec:** `.specs/features/prospeccao-djen/design.md` (seção "Etapa 4") e `.specs/features/prospeccao-djen/spec.md`.

Quatro partes, cada uma verde e enviada para a `main` sozinha (o push publica):

- **A. Base:** termos, permissão, models, área e leitura por área. Tasks 1–5.
- **B. Assistente técnico:** a lista, o funil e o fechamento. Tasks 6–8.
- **C. Perito:** a lista e o impedimento. Tasks 9–10.
- **D. Termos novos:** e-mail semanal. Task 11.

## Global Constraints

- Nome de código em inglês, termo novo no glossário (`docs/glossary.md`) antes do código (AD-139, AD-140): oportunidade = `Lead`, área = `ProspectArea`.
- Texto de tela pelo `t()`, procurando chave existente antes de criar; erro da API é chave de `API_MESSAGE_KEYS` + entrada no dicionário.
- Todo texto do web é `ItemTitle`/`ItemDescription` (AD-087); toda lista é tabela em modo servidor (AD-028, AD-319).
- Só `packages/db` importa `mongoose`; o worker não importa nada de `apps/api`.
- Permissão checada no web **e** na API (`can('prospecting', action)`).
- Nada de "Datajud"/"DJEN" em texto de tela; a tela fala de "publicações" e "tribunal".
- MVP: sem migração, sem campo opcional por compatibilidade, sem shim.
- Gate de cada task: `pnpm run check`; quando o web muda, também `(cd apps/web && pnpm run build)`.
- Commit em português no padrão `ethica-commit-standards`, scope `prospeccao-djen`, **sem** `Co-Authored-By` nem menção a LLM; `git add` por arquivo.

## Rulings do plano (divergências do design, registradas no `feature.md` ao concluir)

- **Tribunais do perito = tribunais da área.** A pessoa não escolhe tribunais à parte: o nome é procurado no tribunal inteiro de cada tribunal que a área toca. Um conceito só. Custo se errado: o perito que quiser outro tribunal cadastra uma área lá.
- **Sem "citado(a)".** A leitura só extrai peritos de nomeação e de reserva; a lista "Para perito" tem "nomeado(a)" e "na reserva". Posição na reserva não é extraída. Custo: uma citação solta não aparece.
- **"Vi" fica no navegador** (`localStorage`), não no banco. Custo: perde ao trocar de aparelho.
- **Lembrete de retorno sem sino nesta etapa.** O `Lead` guarda `followUpOn`, a lista mostra "retorno hoje/atrasado" e ordena esses primeiro; o aviso no sino vai para o roadmap (exige módulo `prospecting` nas notificações e um aviso sem `Case`). Custo: a pessoa precisa abrir a lista.
- **Sem bloqueio do pacote nesta etapa.** `ensureProspecting` é da etapa 5; até lá a Prospecção aparece para quem tem `prospecting:view`. Em produção não há publicação (403 do DJEN), então as listas ficam vazias. Custo: os escritórios de teste veem o menu antes do pacote existir.

## Review Focus

1. Dado do DJEN que quebra o `createCaseSchema` ao fechar (`court` > 20, `division` > 120, mais de 30 partes, OAB fora do padrão `^[A-Z]{2}\d{1,7}[A-Z]?$`): o preenchimento corta ou descarta o que não cabe, nunca deixa o formulário travado. Teste na task 8.
2. Pessoa sem área: as listas mostram o convite para cadastrar a área, não uma tabela vazia muda. Teste nas tasks 6 e 9.
3. Raio que pega dois estados (cidade de divisa): os tribunais dos dois estados entram. Teste na task 2.
4. Nome de perito com acento ou caixa diferente, ou com nome do meio omitido: casa por nome completo ou primeiro + último sem acento. Teste na task 2.
5. Preset `manager`: não ganha `create`/`delete` da Prospecção por herdar `ALL_PERMISSIONS`. Teste na task 1.

---

## Parte A — Base

### Task 1: Vocabulário, permissão e glossário

**Files:** `packages/contracts/src/schemas/prospecting.schema.ts`, `packages/contracts/src/schemas/permission.schema.ts` (+ teste existente da matriz), `packages/contracts/src/response/messages.ts`, `apps/web/src/lib/helpers/translate.helper.ts`, `apps/web/src/routes/_private/_admin/users/@consts/permissions-labels.ts`, `docs/glossary.md`.

**Produces:**
- `LEAD_STATUSES = ['new','analyzing','contacted','proposal_sent','closed','discarded'] as const`, `type LeadStatus`.
- `prospectAreaSchema = z.object({ ibgeCode: z.number().int(), radiusKm: z.number().int().min(10).max(500), specialties: z.array(z.enum(SPECIALTIES)).max(SPECIALTIES.length) }).strict()`, `type ProspectAreaInput`.
- `personNameKeys(name: string): string[]` — `[partyNameKey(name), partyNameKey(first + ' ' + last)]` sem repetir (nome de uma palavra só devolve um); reaproveita `partyNameKey` de `party.schema.ts`.
- `PERMISSION_MODULES` ganha `'prospecting'` (todas as ações). Preset: `manager.prospecting = ['view','update']`, `operator.prospecting = ['view','update']`.
- Na tela da matriz, as ações `create`/`delete` do módulo `prospecting` mostram "Fechar"/"Descartar" (rótulo por módulo em `permissions-labels.ts`); o módulo se chama "Prospecção".
- Glossário: `Lead` (oportunidade), `ProspectArea` (área), `DjenPublication`, `ProspectProcess`.

- [ ] Teste: `PROFILE_PERMISSIONS.manager.prospecting` é `['view','update']`; `personNameKeys('Maria da Silva Souza')` é `['maria da silva souza','maria souza']` (forma exata do `partyNameKey`); `personNameKeys('Ângela')` tem um item.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): vocabulário e permissão da Prospecção`.

### Task 2: Models e geografia

**Files:** `packages/db/src/models/prospect-area.model.ts`, `packages/db/src/models/lead.model.ts`, `packages/db/src/models/djen-publication.model.ts`, `packages/db/src/models/prospect-process.model.ts`, `packages/db/src/models/court-division.model.ts`, `packages/db/src/municipalities.ts`, `packages/db/src/index.ts`, `packages/djen/src/court-unit.ts`, testes `packages/db/src/models/djen.model.int.test.ts` e unit de `municipalities`/`court-unit`.

**Produces:**
- `ProspectArea { Tenant, User, ibgeCode, state, city, location {lat,lng}, radiusKm, specialties[] }`, índices `{Tenant:1, User:1}`.
- `Lead { Tenant, processNumber, status: LeadStatus, User? (responsável), notes?, proposalCents?, followUpOn? 'YYYY-MM-DD', specialty?: Specialty, stage?: ProspectStage, client?: 'plaintiff'|'defendant', Case?, discardedAt?, closedAt?, timestamps }`; índice único `{Tenant:1, processNumber:1}`; índice `{status:1, discardedAt:1}`.
- `djenExpertSchema` ganha `keys: [String]` (= `personNameKeys(name)`); índices `{'experts.keys':1, day:-1}` em `DjenPublication` e `{'experts.keys':1}` em `ProspectProcess`.
- `ProspectProcess` ganha `orgId: number` (obrigatório) e índice `{court:1, orgId:1}`; `DjenPublication` ganha índice `{court:1, orgId:1}`.
- `CourtDivision` ganha índice `{ibgeCode:1}`.
- `municipalitiesWithin(center: {lat,lng}, radiusKm: number): Municipality[]` em `municipalities.ts` (usa `distanceKm`).
- `courtsOfStates(states: BrazilianState[]): string[]` em `packages/djen/src/court-unit.ts` (tribunais de `COURT_STATES` que têm algum dos estados).

- [ ] Testes: `municipalitiesWithin` de Florianópolis com 10 km tem Florianópolis e São José, sem Joinville; raio de 60 km a partir de Itapiranga (SC) pega município do RS; `courtsOfStates(['SP'])` tem `TRT2`, `TRT15` e `TJSP`; o model `Lead` recusa dois do mesmo processo no mesmo escritório; os índices novos existem.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): área, oportunidade e chaves de nome do perito`.

### Task 3: Leitura por área e retenção que protege o funil

**Files:** `apps/worker/src/jobs/djen-read.ts`, `apps/worker/src/jobs/djen-read.int.test.ts`.

**Consumes:** task 2.

- `keep` grava `experts[].keys = personNameKeys(name)` e `orgId` no `ProspectProcess`.
- `planDjenRead(now)` deixa de ter o default `DJEN_COURTS`: os tribunais são `courtsOfStates` dos estados de `municipalitiesWithin` de cada `ProspectArea` (união, sem repetir). Sem área nenhuma, não enfileira nada. O parâmetro `courts` continua só para teste.
- Retenção: os processos vencidos que têm `Lead` com `status ≠ 'discarded'` ficam; `Lead` descartado há mais de 90 dias (`discardedAt`) é apagado antes da conta.

- [ ] Testes: sem área, `jobs === 0`; com uma área em Florianópolis 50 km, só `TRT12` e `TJSC`; processo vencido com `Lead` aberto fica, sem `Lead` sai, com `Lead` descartado há 91 dias sai junto com o `Lead`; a publicação gravada tem `experts[0].keys`.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): leitura só dos tribunais das áreas e retenção que guarda o funil`.

### Task 4: API — áreas e cidade do órgão

**Files:** `apps/api/src/modules/prospecting/{prospecting.router.ts,prospecting.controller.ts,prospecting.service.ts,prospecting.repository.ts,prospecting.schema.ts,prospecting.router.e2e.test.ts}`, `apps/api/src/modules/schema.registry.ts`, registro do router em `apps/api/src/app.ts`, `apps/api/src/modules/case/court-division.service.ts` (+ repository), `apps/api/package.json` (dependência `@ethica/djen`).

Rotas (todas com `validToken`, `tenantAssignmentCheck`):
- `GET /prospecting/areas` (`view`): as áreas da pessoa logada, cada uma com `divisions` (quantas varas), `courts` (tribunais) e `pendingOrgans` (órgãos dos tribunais da área sem vara: `{court, orgId, orgName}` distintos de `DjenPublication` sem `CourtDivision`, no máximo 50).
- `POST /prospecting/areas` (`update`), `PUT /prospecting/areas/:id` (`update`), `DELETE /prospecting/areas/:id` (`update`): só a própria área; `ibgeCode` desconhecido → `400 municipality_not_found`; área de outra pessoa → `404 not_found`.
- `POST /prospecting/organs` (`update`) `{court, orgId, ibgeCode}`: liga o órgão a uma vara. `courtDivisionService.linkDjenOrgan({court, orgId, orgName, state, city, ibgeCode, location})` acha a vara do mesmo nome e cidade (como o worker) ou cria, com `$addToSet djenOrgIds`; depois o repository do prospecting põe o `CourtDivision` em `DjenPublication` e `ProspectProcess` com `{court, orgId}` sem vara. Responde `204`.

- [ ] E2E: criar, listar (com contagem de varas e tribunais), editar, apagar a própria área; não mexe na de outra pessoa; operador sem `view` toma 403; confirmar órgão cria a vara e liga publicação e processo.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): API das áreas e da cidade do órgão`.

### Task 5: Web — menu, tela das áreas e "Partes e advogados"

**Files:** `apps/web/src/routes/_private/prospecting/index.tsx` (hub com as abas das listas — nesta task só o esqueleto e o convite para cadastrar área), `apps/web/src/routes/_private/prospecting/areas/index.tsx` + `@components`/`@hooks`, `apps/web/src/query/prospecting.ts`, `apps/web/src/routes/_private/@consts/home-sections.ts`, `apps/web/src/routes/_private/@utils/home-access.ts`, dicionário.

- Tela "Minhas áreas": `StepList` ou tabela com cada área (cidade/UF, raio, especialidades, nº de varas, tribunais) e um `Dialog` de criar/editar (cidade por busca na lista de municípios já usada nas varas, raio em km com padrão 200, especialidades em checkbox, todas marcadas por padrão).
- Bloco "Órgãos sem cidade": cada `pendingOrgan` com o nome e um seletor de cidade → `POST /prospecting/organs`.
- Menu "Prospecção" para quem tem `prospecting:view`.
- `/parties`: título e item de menu passam a "Partes e advogados" (troca o valor da chave usada no título/menu ou cria `parties_and_lawyers`, conforme o dicionário).

- [ ] Teste unit do componente do formulário (valores padrão, envio) e da regra de acesso do menu.
- [ ] Gate + build, conferir a tela no navegador local, commit `feat(prospeccao-djen): tela das áreas e Partes e advogados`.
- [ ] **Fim da parte A:** `feature.md` (Histórico), roadmap, `pnpm docs:sync`, push.

## Parte B — Assistente técnico

### Task 6: API — lista "Para assistente técnico"

**Files:** `apps/api/src/modules/prospecting/*`, `apps/api/src/modules/case/party.service.ts` (contagem por OAB).

`GET /prospecting/assistance` (`view`), query `{ page, pageSize, scope: 'mine'|'office' = 'mine', hideUnconfirmed?: boolean, status?: LeadStatus }`:
- Varas: `CourtDivision` com `ibgeCode` em `municipalitiesWithin` das áreas (as minhas, ou de todos do escritório no `scope=office`; quem é `practice: 'none'` vê sempre o escritório). Especialidades = união das áreas.
- Processos: `ProspectProcess` nessas varas, com etapa aberta (`closesOn >= hoje` e `!cancelled`), especialidade na lista **ou** vazia ("a confirmar", some com `hideUnconfirmed`). Ordem: `Lead.followUpOn <= hoje` primeiro, depois o menor `closesOn` aberto (aggregation com `$filter`/`$min`).
- Fora da lista: processo cujos `experts.keys` batem com um perito do escritório (`practice` `court_expert`/`both`) **e** o registro bate com o `professionalRegistration` dele; se só o nome bate, fica com `impediment: 'possible'`.
- Cada linha: processo, tribunal, vara e distância (km da cidade base mais próxima), etapa aberta e `closesOn`, especialidades (ou a do `Lead`), partes e advogados por lado, perito do juízo, `lead` (status, responsável, retorno) e, por advogado, `workedWith` = nº de serviços do escritório com uma parte `lawyer` de mesma OAB (`normalizeOab(state + oab)`).
- Sem área: `{ items: [], total: 0, needsArea: true }`.

- [ ] E2E com processos montados no banco: dentro e fora do raio, etapa vencida some, impedimento tira o processo, homônimo fica com aviso, `workedWith` conta, ordem pelo prazo, `needsArea`.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): lista para assistente técnico`.

### Task 7: API — funil

`PUT /prospecting/leads/:processNumber` (`update`) `{ status?: Exclude<LeadStatus,'closed'|'discarded'>, userId?, notes?, proposalCents?, followUpOn?, specialty?, stage? }` cria ou atualiza o `Lead` do escritório (processo tem de existir em `ProspectProcess` → senão `404 not_found`).
`POST /prospecting/leads/:processNumber/discard` (`delete`): `status 'discarded'`, `discardedAt`.
`POST /prospecting/leads/:processNumber/close` (`create`) `{ caseId, client: 'plaintiff'|'defendant' }`: confere com `caseService` que o serviço é do escritório e de `technical_assistance`, grava `status 'closed'`, `Case`, `closedAt`.
`GET /prospecting/leads/:processNumber/prefill` (`create`): o `CreateCase` pronto para o formulário — `serviceType 'technical_assistance'`, `processNumber`, `court` (≤20), `division`/`district` da vara (≤120), `courtType` pelo tribunal, `subject` = `className` ou "Assistência técnica" (≤500), partes e advogados por lado (no máximo 30; OAB que não passa no `oabSchema` vai sem OAB; advogado sem lado fica fora), `client` não marcado.

- [ ] E2E: criar e mover; descartar sem `delete` → 403; fechar com serviço de outro escritório → 404; prefill respeita os limites com um processo de 40 partes e uma vara de 150 caracteres e passa no `createCaseSchema`.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): funil da oportunidade e fechamento`.

### Task 8: Web — lista e funil

**Files:** `apps/web/src/routes/_private/prospecting/index.tsx` (aba "Para assistente técnico"), `@components`, `@hooks`, `apps/web/src/query/prospecting.ts`, `apps/web/src/routes/_private/expert-cases/add/` (busca `lead`).

- Tabela servidor com as colunas da task 6, filtro "Minhas áreas / Todo o escritório", "Esconder a confirmar", situação; selo "especialidade a confirmar", "possível impedimento", "retorno hoje".
- Por advogado: atalhos de busca abrindo nova aba com `nome + OAB` (Google, Instagram, LinkedIn) e selo "já trabalhamos juntos (N)".
- Linha → `Dialog` do funil: situação, responsável, anotações, valor da proposta, retorno, especialidade e etapa do escritório; "Descartar" (só com `delete`); "Fechar" (só com `create`) pergunta o lado do cliente e vai para `/expert-cases/add?lead=<processNumber>&client=<lado>`.
- `/expert-cases/add` com `lead`: carrega o prefill, `form.reset`, marca o cliente do lado escolhido (a primeira parte daquele lado), e no sucesso chama `close` antes de navegar.

- [ ] Testes unit: colunas e selos; o add com `lead` preenche e chama `close`.
- [ ] Gate + build + conferir no navegador, commit `feat(prospeccao-djen): tela para assistente técnico`.
- [ ] **Fim da parte B:** registro e push.

## Parte C — Perito

### Task 9: API — lista "Para perito"

`GET /prospecting/expert` (`view`), query `{ page, pageSize, scope: 'mine'|'office' = 'mine' }`:
- Pessoas: eu (se `court_expert`/`both`) ou os peritos do escritório (`scope=office`, ou sempre quando `practice: 'none'`).
- Publicações de `DjenPublication` dos tribunais das áreas (das pessoas consideradas, ou de todas as do escritório), dos últimos 15 dias, com `experts.keys` em `personNameKeys` delas, não canceladas, mais recentes primeiro.
- Cada linha: pessoa, `role: 'nominated' | 'reserve'`, `possibleHomonym` (registro ausente no texto ou diferente do `professionalRegistration`), processo, tribunal, vara, data, link, trecho (até 400 caracteres em volta do nome), `impediment` (o escritório tem serviço `technical_assistance` com esse `processNumber`), advogados com `workedWith` (só histórico).
- Sem área: `needsArea: true`.

- [ ] E2E: casa nome sem acento e com nome do meio omitido; homônimo; impedimento; outro escritório não aparece.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): lista para perito`.

### Task 10: Web — lista "Para perito"

Aba "Para perito" no hub (aparece para `court_expert`/`both`/`none`; a aba de assistente para `technical_assistant`/`both`/`none`; aba inicial pela atuação). Tabela servidor; selos "nomeado(a)", "na reserva", "possível homônimo", "impedimento"; "Vi" no `localStorage` (`prospecting:seen:<publicationId>`) esmaece a linha; atalho "Cadastrar serviço" → `/expert-cases/add` com `processNumber`, `court` e `serviceType 'expert_examination'` por search params.

- [ ] Testes unit, gate + build + navegador, commit `feat(prospeccao-djen): tela para perito`.
- [ ] **Fim da parte C:** registro e push.

## Parte D — Termos novos

### Task 11: E-mail semanal de termos novos

**Files:** `apps/worker/src/jobs/djen-terms.ts` (+ unit), `apps/worker/src/jobs/index.ts`, `apps/worker/src/scheduler.ts`, `apps/worker/src/config/env.config.ts` (`TERMS_INBOX` opcional).

- Toda segunda, às 08:00 (dedupeKey `djen_terms:<semana ISO>`): publicações dos últimos 7 dias com etapa e sem especialidade; conta as palavras e pares (sem acento, sem palavras vazias, ≥ 4 letras) que aparecem nos 120 caracteres depois de "perit"; tira os que já estão nos termos da classificação; manda as 30 mais frequentes com 2 exemplos cada para `TERMS_INBOX`. Sem `TERMS_INBOX`, só registra no log.
- [ ] Teste unit da contagem (palavra vazia e termo conhecido ficam fora); teste do agendamento.
- [ ] Implementar, gate, commit `feat(prospeccao-djen): e-mail semanal de termos novos`.
- [ ] **Fim da etapa:** `feature.md`, `tasks.md` (etapa 4 concluída), roadmap, arquivar este plano em `.specs/features/prospeccao-djen/plans/`, `pnpm docs:sync`, push.
