# Varas e comarcas compartilhadas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `CourtDivision` vira uma base única para todos os escritórios, com município do IBGE, sugestões com votos,
nota do escritório e sem exclusão.

**Architecture:** O model perde o `Tenant`; duas coleções novas no `packages/db` (`CourtDivisionSuggestion`,
`CourtDivisionNote`); o módulo `case` da API continua dono das três. A tela `/court-divisions` mostra o valor vencedor
de cada campo, deixa sugerir e votar e guarda a nota do escritório. Um script único funde os cadastros atuais em
produção.

**Tech Stack:** Express 5, Mongoose (só em `packages/db`), Zod 4, React 19 + TanStack Query, Vitest 4.

**Spec:** `.specs/features/prospeccao-djen/design.md` (etapa 1) · AD-321 (supera AD-151).

## Global Constraints

- Nome de código em inglês, texto de tela por `t()`, consultando o dicionário antes de criar chave
  (`apps/web/src/lib/helpers/translate.helper.ts`).
- Erro da API é chave de `API_MESSAGE_KEYS` (`packages/contracts/src/response/messages.ts`).
- Só `packages/db` importa `mongoose`; um módulo só fala com o service de outro (AD-038).
- Toda lista é tabela (AD-319); todo texto é `ItemTitle`/`ItemDescription` (AD-087).
- **Ninguém exclui vara**: sem rota, sem botão, sem ação `delete` no módulo `court_divisions`.
- Um voto por escritório por sugestão; pontuação = corretos − errados; vence a maior, no empate a mais recente.
- Campos que aceitam sugestão: `name`, `court`, `city`, `address`, `phones`, `email`, `virtualDesk`.
- Parceiro novo (base de municípios) registrado em `docs/partners.md`.
- Gate: `pnpm run check` e `(cd apps/web && pnpm run build)`; commit por task, direto na `main` (AD-143).

## Review Focus

1. Sugestão de cidade que deixa a vara igual a outra (mesma UF, cidade e nome) → 409 `already_exists`, nada muda.
2. O mesmo escritório votando duas vezes na mesma sugestão → vale só o último voto.
3. Cidade sugerida que não existe no IBGE para a UF → a vara fica sem `ibgeCode`/`location` (não entra em raio), a
   sugestão vale.
4. Nota de um escritório nunca aparece para outro.
5. Script de fusão rodado duas vezes → a segunda não muda nada.

---

### Task 1: Ações por módulo na matriz de permissões

**Files:**
- Modify: `packages/contracts/src/schemas/permission.schema.ts`
- Modify: `packages/contracts/src/schemas/permission.schema.unit.test.ts`
- Modify: `apps/web/src/routes/_private/_admin/users/@components/permissions-matrix.tsx`

**Interfaces:**
- Produces: `PERMISSION_MODULE_ACTIONS: Record<PermissionModule, readonly PermissionAction[]>` (todo módulo com as
  quatro ações, `court_divisions` com `['view', 'create', 'update']`). `ALL_PERMISSIONS` e `permissionsSchema` passam
  a usá-lo. A etapa 4 acrescenta `prospecting` aqui.

- [ ] **Step 1: Testes que falham** em `permission.schema.unit.test.ts`:
  - `it('varas não têm excluir')`: `expect(ALL_PERMISSIONS.court_divisions).toEqual(['view', 'create', 'update'])`.
  - `it('recusa ação que o módulo não tem')`:
    `expect(permissionsSchema.safeParse({ court_divisions: ['view', 'delete'] }).success).toBe(false)`.
- [ ] **Step 2:** `pnpm vitest run --project unit permission.schema` → FAIL.
- [ ] **Step 3:** Criar o mapa, montar `ALL_PERMISSIONS` dele e validar cada módulo com o seu conjunto. Tirar
  `court_divisions` de quem hoje tem `TUDO` (o preset do `manager` herda do `ALL_PERMISSIONS`). Na matriz da tela, a
  célula de ação que o módulo não tem fica vazia (sem checkbox).
- [ ] **Step 4:** `pnpm vitest run --project unit permission` → PASS.
- [ ] **Step 5:** Commit `feat(contatos-varas): ações por módulo na matriz, varas sem excluir`.

### Task 2: Base de municípios do IBGE

**Files:**
- Create: `packages/db/src/data/municipalities.json` (código IBGE, nome, UF, latitude, longitude; ~5.570 linhas)
- Create: `packages/db/src/municipalities.ts`
- Test: `packages/db/src/municipalities.unit.test.ts`
- Modify: `packages/db/src/index.ts` (exporta as funções), `docs/partners.md`

**Interfaces:**
- Produces:
  - `type Municipality = { ibgeCode: number; name: string; state: BrazilianState; lat: number; lng: number }`
  - `findMunicipality(state: BrazilianState, name: string): Municipality | undefined` — sem acento e sem caixa.
  - `distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number` — haversine.

- [ ] **Step 1:** Escolher a fonte com o usuário antes de baixar (lista do IBGE com coordenadas; o IBGE publica as
  sedes municipais, e há bases derivadas públicas) e registrar em `docs/partners.md`.
- [ ] **Step 2: Testes que falham**:
  - `findMunicipality('SP', 'sao paulo')?.ibgeCode` é `3550308`; `findMunicipality('SC', 'Joinville')?.ibgeCode` é
    `4209102`; `findMunicipality('SP', 'Joinville')` é `undefined`.
  - `distanceKm` de São Paulo a Joinville entre `370` e `400`.
- [ ] **Step 3:** `pnpm vitest run --project unit municipalities` → FAIL; implementar (mapa por `UF + nome dobrado`
  montado uma vez no import); → PASS.
- [ ] **Step 4:** Commit `feat(contatos-varas): municípios do IBGE com coordenadas`.

### Task 3: Vara compartilhada, nota do escritório e sem exclusão

**Files:**
- Modify: `packages/db/src/models/court-division.model.ts` (sem `Tenant` e sem `notes`; `ibgeCode?: number`,
  `location?: { lat: number; lng: number }`, `djenOrgIds: number[]` default `[]`; índice único
  `{ state, city, name }` com `COURT_DIVISION_COLLATION`)
- Create: `packages/db/src/models/court-division-note.model.ts` (`Tenant`, `CourtDivision`, `text`; único
  `{ Tenant, CourtDivision }`)
- Modify: `apps/api/src/modules/case/court-division.{repository,service,controller,router,schema}.ts`,
  `packages/contracts/src/schemas/court-division.schema.ts` (`notes` sai dos campos da vara; `noteSchema` novo)
- Modify: `tests/structural/module-boundary.structural.test.ts` (`DB_OWNERSHIP.case` ganha `CourtDivisionNote` e
  `CourtDivisionSuggestion`), `apps/api/CLAUDE.md` (tabela de ownership)
- Test: `apps/api/src/modules/case/court-division.router.e2e.test.ts`

**Interfaces:**
- Produces:
  - `CourtDivisionRecord` sem `notes`, com `ibgeCode?`, `location?` e `note?: string` (a do escritório que lê).
  - `PUT /court-divisions/:id/note` body `{ text: string }` (vazio apaga) → `204`; permissão `court_divisions:update`.
  - `courtDivisionService.createCourtDivision(tenantId, data)` grava `ibgeCode`/`location` por
    `findMunicipality(state, city)`; `tenantId` só para a nota vinda do CSV.
  - `DELETE /court-divisions/:id` deixa de existir.

- [ ] **Step 1: Testes que falham** no e2e:
  - `it('vara criada por um escritório aparece para outro')`: escritório A cria `DIVISION`; B lista com
    `state=SP` e recebe 1 item com o mesmo `id`.
  - `it('a mesma vara de novo devolve 409')`: B cria `DIVISION` → `409`, `message: 'already_exists'`.
  - `it('nota é só do escritório')`: A faz `PUT /:id/note { text: 'balcão às 13h' }`; A lista e vê `note`; B lista e
    não vê `note`.
  - `it('não exclui vara')`: `DELETE /:id` → `404`.
  - `it('grava o município do IBGE')`: a vara de São Paulo volta com `ibgeCode: 3550308` e `location` preenchida.
  - `it('CSV: observacoes vira a nota de quem importou')`.
- [ ] **Step 2:** `pnpm vitest run --project e2e court-division` → FAIL.
- [ ] **Step 3:** Implementar: repository sem filtro de tenant na vara (lista, cidades, criação, atualização);
  nota por `$in` dos ids listados (uma consulta); remover `remove`/`deleteCourtDivision`/rota. O `PATCH /:id` sai
  nesta task (vira sugestão na task 4) — até lá o e2e de edição fica para a task 4.
- [ ] **Step 4:** `pnpm vitest run --project e2e court-division && pnpm vitest run --project structural` → PASS.
- [ ] **Step 5:** Commit `feat(contatos-varas): vara compartilhada entre escritórios, nota do escritório e sem excluir`.

### Task 4: Sugestões e votos

**Files:**
- Create: `packages/db/src/models/court-division-suggestion.model.ts`
- Create: `apps/api/src/modules/case/court-division.suggestion.ts` (arquivo de apoio puro: escolher o vencedor)
- Test: `apps/api/src/modules/case/court-division.suggestion.unit.test.ts`
- Modify: `apps/api/src/modules/case/court-division.{repository,service,controller,router,schema}.ts`,
  `packages/contracts/src/schemas/court-division.schema.ts`, `apps/api/src/modules/schema.registry.ts`
- Test: `apps/api/src/modules/case/court-division.router.e2e.test.ts`

**Interfaces:**
- Produces:
  - Model `CourtDivisionSuggestion`: `CourtDivision`, `field` (`COURT_DIVISION_SUGGESTION_FIELDS`), `value: string`,
    `Tenant?` (ausente = valor que já estava, origem sistema), `votes: { Tenant; correct: boolean }[]`,
    `score: number`, `createdAt`; único `{ CourtDivision, field, value }` (collation).
  - `pickWinner(items: { value: string; score: number; createdAt: Date }[]): string` em `court-division.suggestion.ts`.
  - `PATCH /court-divisions/:id` body = campos sugeríveis (parcial) → `200` com a vara já com os vencedores. Para cada
    campo que muda: se o campo ainda não tem sugestões, grava o valor atual como sugestão de sistema (score 0); grava
    a sugestão nova com o voto correto de quem sugeriu; recalcula e grava o vencedor na vara (`city` recalcula
    `ibgeCode`/`location`).
  - `GET /court-divisions/:id/suggestions` → `{ field, value, score, votes: number, myVote?: boolean, id }[]`.
  - `PUT /court-divisions/:id/suggestions/:suggestionId/vote` body `{ correct: boolean }` → a vara atualizada.
  - Todas com `court_divisions:update`, exceto o `GET` (`view`).

- [ ] **Step 1: Testes que falham** (`court-division.suggestion.unit.test.ts`):
  - `pickWinner([{ value: 'a', score: 1, createdAt: d1 }, { value: 'b', score: 1, createdAt: d2 }])` é `'b'` quando
    `d2 > d1`; com `score` 2 em `'a'` é `'a'`.
- [ ] **Step 2: Testes que falham** (e2e):
  - `it('sugestão vale na hora')`: A sugere `phones: '(11) 4000-0000'` → a resposta e a lista de B mostram o novo.
  - `it('votos errados devolvem o valor anterior')`: B e C votam `correct: false` na sugestão de A → a vara volta
    ao telefone anterior.
  - `it('um voto por escritório')`: B vota `true` duas vezes → `votes: 1`.
  - `it('cidade que duplica outra vara devolve 409')` (Review Focus 1).
  - `it('cidade fora do IBGE tira o município')` (Review Focus 3).
- [ ] **Step 3:** `pnpm vitest run --project unit court-division --project e2e court-division` → FAIL; implementar;
  → PASS.
- [ ] **Step 4:** Commit `feat(contatos-varas): sugestões com votos nos campos da vara`.

### Task 5: Tela de varas e comarcas

**Files:**
- Modify: `apps/web/src/query/court-division.ts` (sem `del`; `note`, sugestões, voto)
- Modify: `apps/web/src/routes/_private/court-divisions/@components/court-divisions-table.tsx`,
  `court-division-form.tsx`, `@hooks/use-court-division-form.ts`, `@utils/court-division-export-columns.ts`
- Create: `apps/web/src/routes/_private/court-divisions/@components/court-division-suggestions.tsx`
- Modify: `apps/web/src/lib/helpers/translate.helper.ts`
- Test: `apps/web/src/routes/_private/court-divisions/@components/court-division-suggestions.unit.test.tsx`

**Interfaces:**
- Consumes: as rotas da task 3 e 4.

- [ ] **Step 1: Teste que falha**: a lista de sugestões de um campo mostra cada valor com "confirmado por N" e os
  botões correto/errado; clicar chama a mutação de voto com `{ correct }`.
- [ ] **Step 2:** `pnpm vitest run --project unit court-division-suggestions` → FAIL; implementar: sem ação de
  excluir na tabela; editar vira "sugerir" (mesmo formulário, envia só o que mudou); campo "Nota do escritório" no
  lugar de Observações; abrir as sugestões de um campo pelo detalhe da vara; → PASS.
- [ ] **Step 3:** `(cd apps/web && pnpm run build)`; conferir no navegador: criar, sugerir, votar, nota.
- [ ] **Step 4:** Commit `feat(contatos-varas): sugerir e votar nos dados da vara, nota do escritório`.

### Task 6: Fusão dos cadastros atuais em produção

**Files:**
- Create: `scripts/once/2026-12-court-divisions-shared.mjs`

- [ ] **Step 1:** Script com `--dry-run` (padrão) e `--apply`: agrupa as varas por UF + cidade + nome (sem acento e
  sem caixa); a mais antiga fica; para cada campo com valores diferentes cria sugestões com o voto correto de cada
  escritório que tinha o valor; `notes` vira `CourtDivisionNote`; preenche `ibgeCode`/`location`; apaga as
  duplicadas, o campo `Tenant` e o índice antigo `{ Tenant, state, city, name }`, cria o novo. Idempotente
  (Review Focus 5).
- [ ] **Step 2:** Rodar `--dry-run` contra produção e **mostrar ao usuário** o resumo (varas antes/depois, conflitos
  por campo, notas). Só com o ok dele rodar `--apply`.
- [ ] **Step 3:** Rodar o `--dry-run` de novo: zero mudanças.
- [ ] **Step 4:** Commit `chore(contatos-varas): fusão das varas dos escritórios numa base só` (com o resumo no
  corpo da mensagem).

### Task 7: Registro

- [ ] `docs/features/contatos-varas/feature.md` (Histórico, o que mudou e a AD-321); `docs/features/rotina-servico/feature.md`
  (a RSV-05 sai: a carga dos órgãos vem da leitura do DJEN na etapa 3); `docs/glossary.md` (Vara compartilhada,
  sugestão, nota do escritório); `docs/roadmap.md`; `pnpm docs:sync`; arquivar este plano em
  `.specs/features/prospeccao-djen/plans/`.
- [ ] Commit `docs(contatos-varas): base compartilhada de varas registrada`.
