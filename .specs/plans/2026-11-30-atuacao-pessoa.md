# Atuação da pessoa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda pessoa tem uma atuação obrigatória (perito, assistente técnico, ambos ou não atua como técnico),
escolhida no cadastro e no convite, editável em /account e visível em /users.

**Architecture:** Campo `practice` obrigatório no `User` (`packages/db`), enum em `packages/contracts`, gravado pelo
`identity` da API no cadastro do escritório, no aceite do convite e no perfil; o web pede nos três formulários e
mostra na lista de usuários. Sem migração gradual: os usuários de produção são preenchidos direto no banco, sem script.

**Tech Stack:** Express 5, Mongoose, Zod 4, React 19 + TanStack Query, Vitest 4.

**Spec:** `.specs/features/prospeccao-djen/design.md` (etapa 2) · AD-322.

## Global Constraints

- Valores: `PRACTICES = ['court_expert', 'technical_assistant', 'both', 'none'] as const` (os dois primeiros iguais à
  Atuação do glossário, AD-140).
- Rótulos de tela: Perito, Assistente técnico, Perito e assistente técnico, Não atua como técnico (pelo `t()`,
  consultando o dicionário).
- Campo obrigatório no model e nos três schemas de entrada; nenhum default, nenhum "vazio".
- Só a própria pessoa altera (em /account); /users só mostra.
- Gate: `pnpm run check` e `(cd apps/web && pnpm run build)`; commit por task na `main`.

## Review Focus

1. Cadastro do escritório ou aceite de convite sem `practice` → 400 com a chave de validação, nada criado.
2. Valor fora da lista → 400.
3. Admin tentando mudar a atuação de outra pessoa → não há rota para isso (o perfil é só o de quem está logado).
4. A sessão (`GET /auth/session`) devolve `practice`, para as telas da etapa 4 saberem quais listas mostrar.

---

### Task 1: Campo na API, nos contratos e nos testes

**Files:**
- Modify: `packages/contracts/src/schemas/account.schema.ts` (`PRACTICES`, `Practice`; `practice` em
  `updateProfileSchema`, opcional no parcial mas nunca vazio), `packages/contracts/src/schemas/access.schema.ts`
  (`signupSchema.practice` obrigatório), `packages/contracts/src/schemas/acceptInvite.schema.ts` (obrigatório)
- Modify: `packages/db/src/models/user.model.ts` (`practice: { type: String, enum: PRACTICES, required: true }`)
- Modify: `apps/api/src/modules/identity/auth.repository.ts` (`createOfficeWithAdmin({ …, practice })`),
  `invite.repository.ts` (`createUserFromInvite({ …, practice })`), os services e controllers que passam esses dados,
  a resposta da sessão e a do diretório de usuários
- Modify: todos os testes que criam `User` (34 arquivos: `grep -rln "User.create" apps packages tests`) com
  `practice: 'court_expert'`
- Test: e2e de signup, aceite de convite e perfil (os que já existem em `apps/api/src/modules/identity/`)

**Interfaces:**
- Produces: `practice: Practice` na sessão (`GET /auth/session`), no perfil (`GET/PATCH /account`) e em cada item do
  diretório de usuários.

- [ ] **Step 1: Testes que falham**: signup sem `practice` → 400; signup com `practice: 'both'` cria o admin com
  `both`; aceite de convite idem; `PATCH /account { practice: 'none' }` muda e a sessão devolve `none`; diretório
  devolve `practice` de cada um.
- [ ] **Step 2:** `pnpm vitest run --project e2e identity` → FAIL; implementar; atualizar as fixtures; → PASS.
- [ ] **Step 3:** `pnpm run check` → PASS.
- [ ] **Step 4:** Commit `feat(gestao-membros): atuação obrigatória da pessoa na API`.

### Task 2: Telas

**Files:**
- Modify: formulário de cadastro do escritório, formulário de aceite do convite, `apps/web/src/routes/_private/account/`
  (perfil), `apps/web/src/routes/_private/_admin/users/@components/users-list.tsx` (coluna "Atuação"),
  `apps/web/src/lib/helpers/translate.helper.ts`
- Test: os `*.unit.test.tsx` das telas tocadas

- [ ] **Step 1: Testes que falham**: o cadastro não envia sem escolher a atuação; a lista de usuários mostra o
  rótulo de cada pessoa.
- [ ] **Step 2:** Implementar (um `Select` com as quatro opções, o mesmo componente nos três formulários);
  `pnpm vitest run --project unit` → PASS; `(cd apps/web && pnpm run build)`.
- [ ] **Step 3:** Conferir no navegador: cadastro, convite, /account, /users.
- [ ] **Step 4:** Commit `feat(gestao-membros): escolher a atuação no cadastro, no convite e no perfil`.

### Task 3: Usuários de produção

**Files:**
Sem script: o controller grava `practice` direto no banco de produção, depois de perguntar ao usuário o valor de cada pessoa.

- [ ] **Step 1:** Listar os usuários de produção sem `practice` (nome, escritório, papel). **Mostrar ao
  usuário e pedir o valor de cada pessoa** (o sistema não sabe quem é perito). Normalizar no mesmo passo o que o
  usuário apontar (nomes, registro profissional).
- [ ] **Step 2:** Gravar `practice` direto no banco com as respostas; listar de novo: zero pendentes.
- [ ] **Step 3:** Commit `chore(gestao-membros): atuação dos usuários de produção`.

### Task 4: Registro

- [ ] `docs/features/gestao-membros/feature.md` (ou a feature de conta/usuários que for a dona, achada pelo
  `docs/index.md`), `docs/glossary.md` (Atuação da pessoa = `practice` do `User`), `docs/roadmap.md`,
  `pnpm docs:sync`, arquivar este plano em `.specs/features/prospeccao-djen/plans/`.
- [ ] Commit `docs(gestao-membros): atuação da pessoa registrada`.
