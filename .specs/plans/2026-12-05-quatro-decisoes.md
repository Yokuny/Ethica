# Plano — as quatro pendências decididas (2026-12-05)

Escolhas do usuário sobre `.specs/plans/2026-12-05-pendencias-para-decidir.html`. Uma entrega por vez, cada uma com teste, gate, tela, AD, `feature.md`, roadmap e commit próprio.

## 1. Honorário abaixo do recebido — `prazos-recebimentos`

Regra do usuário: a regra de negócio valida e devolve o erro **antes** de gravar; só com tudo certo o serviço grava e emite o evento.

- `packages/db/src/financeReads.ts`: `receivedOnCaseFee(tenantId, caseId)`, só leitura, mesmo critério de `findFixedFee` (último lançamento `income` de `fixed_fees`/`contracted_fees` do serviço) e de `RECEIVED` (soma de `installments.amountCents`). Precedente: AD-265.
- `apps/api/src/modules/case/case.service.ts` `updateCase`: com `fixedFeesCents` novo e menor que o recebido → `CustomError('amount_below_received', 422)` antes de `caseRepository.updateCase`. A checagem do Financeiro (`updateIncome`) continua como segunda barreira.
- O cadastro já barra pagamento maior que o honorário no schema (`createCaseSchema`).
- Teste e2e: 422 e serviço inalterado.

## 2. Rosca: explicação na fatia, link na legenda, filtro de categoria — `dashboard`

- A explicação de cada categoria passa para o tooltip da fatia da rosca (mouse sobre a parte); o "?" da legenda sai.
- A linha da legenda vira link como no "Mix de serviços" (`render: <Link …/>`), para `/finance?category=…`.
- Financeiro aceita `category` na busca e mostra o filtro de forma visível, com limpar.

## 3. Cidade do escritório no laudo — `biblioteca-modelos`, `novo-laudo`

- Campo cidade/UF no escritório, onde vive a identidade dos documentos; termo no glossário.
- A data por extenso do fecho e da capa sai "Cidade/UF, 5 de dezembro de 2026." quando há cidade; sem cidade, como hoje. Sem migrar modelos salvos.

## 4. Nomes na auditoria — `gestao-escritorio`

- As rotas de exclusão que entram no diário respondem com o nome do registro apagado (chaves de `LABELS`), e a mudança de permissões com o papel.
- A exportação ZIP com o diário fica no roadmap (sem resposta do usuário).
