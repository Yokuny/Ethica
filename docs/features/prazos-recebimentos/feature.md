---
feature: Prazos e recebimentos
slug: prazos-recebimentos
descricao: Vários prazos por perícia com protocolo, recebimento parcial de honorários, feed iCal e aviso de prazo por e-mail
data: 2026-12-05
status: concluido
areas: [apps/api, apps/web, packages/contracts, packages/db]
decisoes: [AD-103, AD-106, AD-107, AD-109, AD-110, AD-111, AD-112, AD-113, AD-192, AD-200, AD-201, AD-283, AD-345]
spec: [.specs/features/prazos-recebimentos]
branches: [feat/prazos-recebimentos]
---

# Prazos e recebimentos

**Status**: concluido · **Atualizado**: 2026-12-05 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), **o código é a fonte da verdade**.
> Correlação com o git: `git log --oneline -i --grep='prazos-recebimentos'`.

## O que foi feito

- O honorário fixado ou contratado não fica abaixo do que já foi recebido: ao editar o serviço, a API confere o recebido antes de gravar e devolve `amount_below_received` (422) sem mudar nada (AD-345, leitura `receivedOnCaseFee` em `packages/db/src/financeReads.ts`).
- Cada perícia tem vários prazos (título, vencimento, observações) que o perito protocola com a data de entrega, marca como perdidos ou reabre; o prazo do laudo do cadastro vira o prazo "Entrega do laudo".
- A listagem de perícias mostra o próximo prazo pendente com os selos "Vencido" e "Vence em breve" (até 15 dias); a faixa de indicadores e o início contam prazos vencidos e que vencem em até 15 dias.
- A agenda mostra os prazos pendentes no calendário (dia inteiro) e abre o prazo para protocolar.
- Honorários recebem parcelas (valor, data, conta) com saldo, status parcial e estorno; honorário não é excluído nem cancelado, e o fluxo de caixa conta o recebido pela data de cada parcela.
- Ao abrir um compromisso ou prazo na agenda, admin e manager veem os recebimentos da perícia (honorários, recebido, saldo e parcelas).
- Cada pessoa gera na conta um link secreto do feed iCal (compromissos e prazos) para assinar no Google, Outlook ou Apple, e liga ou desliga o e-mail diário de prazos (07:00, prazos que vencem em 15 dias, hoje e os vencidos ontem).

## Por que

Prazo perdido e honorário esquecido são as duas maiores dores do perito (`PRODUCT.md`). O prazo é entidade própria no módulo `case` porque tem semântica de protocolo e é um dia, não um instante (AD-109, supersede a parte de agenda da AD-106). O honorário guarda as parcelas e deriva o status delas; por decisão do usuário ele nunca é excluído nem cancelado, e o juízo alterar o valor atualiza o lançamento existente (AD-111). O aviso por e-mail é escolha de cada pessoa, sem chave no tenant (AD-110). Não houve migração: só o seed foi atualizado (AD-112).

## Como

### `apps/api`

- `apps/api/src/modules/notifications/` (desde AD-263; antes `case/deadline.*`) — CRUD de prazo em `/notifications` (`/expert-cases/deadlines`, `/expert-cases/:id/deadlines`, `/expert-cases/deadlines/:deadlineId`).
- `apps/api/src/modules/case/case.service.ts` — cria "Entrega do laudo", apaga os prazos ao excluir a perícia, anexa `nextDue` na listagem (pelas leituras de `packages/db/src/notificationReads.ts`, AD-265); `findSummariesByIds` (número e partes) para os outros módulos.
- `apps/api/src/modules/finance/transaction.repository.ts` — parcelas e status do honorário no próprio update (pipeline), resumo e fluxo pelas parcelas.
- `apps/api/src/modules/finance/transaction.service.ts` — regras do honorário (sem excluir/cancelar, valor ≥ recebido) e `postFixedFees` que atualiza o existente.
- `apps/api/src/modules/agenda/feed.{service,controller,schema}.ts` — `GET /agenda/feed/:token.ics` público, `.ics` montado à mão, rate limit por token (`apps/api/src/middlewares/rate-limit.middleware.ts`).
- `apps/api/src/modules/agenda/deadlineReminder.service.ts` + `apps/api/src/server.ts` — consolidado diário às 07:00 com timer em memória.
- `apps/api/src/modules/identity/account.*` — `/me/calendar-feed` (gerar, status, revogar) e destinatários do aviso; `preferences.*` com `deadlineReminderEmail`.
- Removidos: evento `case:created`, `events/subscribers/agenda.subscriber.ts`, `createReportDeadline`.

### `apps/web`

- `apps/web/src/routes/_private/expert-cases/details/@components/case-notifications.tsx` e `notification-form.tsx` — painel de prazos do detalhe.
- `apps/web/src/components/notification-dialog.tsx` e `notification-labels.ts` — leitura/ações do prazo e selos, usados por perícias e agenda.
- `apps/web/src/routes/_private/expert-cases/@utils/case-columns.tsx` — coluna "Próximo prazo".
- `apps/web/src/routes/_private/agenda/@components/{calendar-event,month-view,time-grid-view}.tsx` — prazos no calendário.
- `apps/web/src/components/receipt-form.tsx` — registrar recebimento (Financeiro e detalhe do serviço); `apps/web/src/routes/_private/finance/@components/installments-list.tsx` — lista e estorno.
- `apps/web/src/routes/_private/expert-cases/details/@components/case-finance.tsx` — "Registrar recebimento" no Financeiro do serviço, no honorário fixado ou contratado em aberto (`openFee` de `@utils/case-finance.ts`).
- `apps/web/src/routes/_private/account/@components/{account-deadline-reminder,account-calendar-feed}.tsx` — seções da conta.
- `apps/web/src/components/case-receipts.tsx` — recebimentos da perícia nos diálogos da agenda; `canSeeFinance` em `apps/web/src/query/session.ts`.
- `apps/web/src/query/notification.ts` — dados de prazo.

### `packages/contracts`

- `packages/contracts/src/schemas/notification.schema.ts`; `transaction.schema.ts` (`createInstallmentSchema`, status `partial`); chaves de erro em `packages/contracts/src/response/messages.ts`.

### `packages/db`

- `packages/db/src/models/notification.model.ts`; `transaction.model.ts` (`installments`); `user.model.ts` (`calendarFeedTokenHash`, `preferences.deadlineReminderEmail`).

## Como testar

```
docker compose up -d mongo
pnpm vitest run apps/api/src/modules/pericia apps/api/src/modules/financeiro apps/api/src/modules/agenda
pnpm run check && (cd apps/web && pnpm run build)
```

- UAT: `pnpm --filter api run seed:demo`, entrar como `admin@pericias.example.com`; no detalhe de uma perícia protocolar um prazo; na agenda ver os prazos no mês; no financeiro registrar e estornar um recebimento do honorário parcial; em "Minha conta" gerar o link do calendário e abri-lo (`.ics`).

## Pendências

- [x] UAT visual das telas com os três logins do `ACC.md` (perícias, detalhe, agenda, financeiro, conta; operador sem financeiro).
- [ ] Assinatura real do feed num Google Agenda e envio por SMTP real.
- [ ] Aviso diário roda num timer em memória: com mais de uma réplica da API, mandaria e-mail duplicado; API fora do ar às 07:00 perde o dia — spec em `avisos-notificacoes` (AD-147).
- [ ] Juízo reduzir o honorário fixado abaixo do já recebido só aparece no log (`domain_event.handler_failed`).

## Histórico

- 2026-12-12 — Prazos e alertas pendentes vão também para o Google Agenda de quem vinculou a conta (`google-agenda`); toda troca de prazo pede o envio pelo `agenda.subscriber.ts`. Em `/account` o Google vem primeiro e o link iCal fica como o caminho para Outlook e Apple; o diálogo do prazo e do alerta ganha "Abrir no Google Agenda".
- 2026-12-05 — Zerar o honorário fixado com valor já recebido também é recusado (o `0` pulava a checagem da AD-345). Achado na validação `.specs/features/gestao-escritorio/plans/2026-12-05-validacao-entregas.md`.
- 2026-12-05 — Honorário abaixo do recebido recusado na edição do serviço, antes de gravar e de emitir `case:fixed_fees`; antes o serviço gravava e a recusa do Financeiro ficava só no log, com os valores diferentes (AD-345).
- 2026-11-26 — Pedido da perita: o recebimento lançado como receita nova somava ao honorário em vez de abater. "Registrar recebimento" passa a aparecer no Financeiro do serviço, ao lado de "Lançar despesa" (honorário fixado ou contratado em aberto, quem tem `finance` update), e no diálogo do lançamento, na seção Recebimentos (troca o diálogo pelo do recebimento); antes só existia no menu da linha da tabela. O formulário sai de `finance/@components/` para `apps/web/src/components/receipt-form.tsx` (hook junto, sai `use-receipt-form.ts`). Honorários prévios seguem lançamento à parte (pergunta à perita no roadmap).
- 2026-11-24 — Recebimentos do serviço na agenda (`apps/web/src/components/case-receipts.tsx`): valor em destaque com a descrição abaixo, Recebido e Saldo a receber como rótulo sobre valor, e cada parcela com o valor em destaque e data e conta em tom fraco.
- 2026-11-23 — Testes de falha do Financeiro (AD-283): três mudanças simultâneas do honorário fixado criavam três receitas e agora criam uma (`dedupeKey` `case_fee:<caseId>` com índice único); data impossível (`2026-02-30`) e valor acima de R$ 1 bilhão param na borda com 400. Também cobertos: parcelas simultâneas nunca passam do valor, outro escritório é 404 em toda operação, honorário anulado não recebe parcela, banco fora devolve `internal_error` sem detalhe. Volume medido à parte (20 mil lançamentos): lista, resumo, fluxo, painel e categorias abaixo de 70 ms.

- 2026-11-22 — Caminhos de prazo atualizados para `Notification` (`central-notificacoes`, AD-263).
- 2026-11-22 — Editar um honorário pelo formulário dava erro 500: o form manda a categoria, que pede a remoção de `categoryName`, e o `$unset` ia dentro do `$set` do pipeline do `updateIncome` (`apps/api/src/modules/finance/transaction.repository.ts`). Agora a remoção é um estágio `$unset` próprio; e2e cobre o PATCH com todos os campos.
- 2026-11-15 — Lista do Financeiro: receita com seta para cima em verde, despesa com seta para baixo em vermelho (estavam invertidas e cinza; `iconTone` no `TableIdentity`).
- 2026-11-15 — Recebimentos do lançamento (`apps/web/src/routes/_private/finance/@components/installments-list.tsx`), com os centavos esmaecidos passa ao `InfoCard`/`InfoCardList` (`apps/web/src/components/info-card.tsx`, AD-225): moldura cinza com cartões que crescem até ocupar toda a largura da linha, valor em destaque, linha de apoio e ações no rodapé; o `LinkList` sai dessa lista. Ajuste (AD-226): um cartão por linha, cada um com toda a largura; antes os cartões dividiam a linha.
- 2026-11-10 — Financeiro vira só a lista de lançamentos em `/finance`, sem a página de entrada nem `/finance/reports`; resumo e gráficos foram para o Dashboard (AD-215).
- 2026-11-06 — Tela Relatórios ganha "Visualizar PDF" em cada relatório, com o download dentro da visualização; a janela é a mesma do laudo (`apps/web/src/components/pdf-preview-dialog.tsx`).
- 2026-11-06 — Relatório financeiro usa Receita, Despesa e Saldo líquido; tabelas só com linhas horizontais, texto à esquerda e datas e valores centralizados.
- 2026-11-06 — Campo "Data do pagamento" em despesas e receitas; quitar e receber pedem a data em vez de assumir hoje (AD-201). A lista de recebimentos volta a mostrar a data de cada um.
- 2026-11-06 — Relatório financeiro na ordem pedida pela perita: Data, OS, Descrição, Contratante, Honorário fixado e Valor recebido (em A receber, Valor a receber). Pago e A pagar ficam sem o honorário; saem as colunas Serviço e Categoria.
- 2026-11-06 — Receita e despesa podem ser anuladas e reativadas: ficam na lista com R$ 0,00 e não contam em nenhum total. O relatório financeiro passa a trazer contratante, serviço e OS (AD-200).
- 2026-11-05 — Lançamentos: ordenar pelo clique nas colunas Lançamento, Valor e Vencimento; filtros de natureza e situação em botões colados com a cor do selo (AD-192).
- 2026-11-04 — Prazo ganha o tipo Alerta (lembrete concluível) e a seção Prazos e Alertas: feature `prazos-alertas` (AD-189).
- 2026-11-03 — Prazos e recebimentos chegam à agenda por evento; sai a leitura direta dos prazos pela agenda (`agenda-eventos`, AD-169).
- 2026-11-01 — Varredura agendada no lugar do timer, aviso financeiro e push especificados em `avisos-notificacoes` (AD-147).
- 2026-11-01 — Caminhos e nomes de código citados aqui passam ao inglês (feature `english-naming`, AD-139/AD-140).
- 2026-11-01 — Honorário do assistente técnico lançado como `contracted_fees`, o mesmo automático por perícia (`docs/features/gestao-escritorio/feature.md`, AD-135).
- 2026-10-31 — Valores de domínio em inglês no back-end e chaves de tradução em inglês (AD-113); recebimentos da perícia no detalhe do evento da agenda; UAT visual feita.
- 2026-10-31 — Implementado (AD-109 a AD-112). Divergências do design: chaves de erro em inglês no padrão do contrato; T1+T2 e T5+T6 em um commit cada; PRZ-04.3 (liga/desliga no tenant) trocado por preferência por usuário (AD-110).
- 2026-10-31 — Spec criada (`.specs/features/prazos-recebimentos/spec.md`).

## Referências

- Spec/design/tasks/validação: `.specs/features/prazos-recebimentos/`
- Origem: `.specs/features/benchmark-jusperia/2026-10-31-jusperia-gap-analysis.md` (onda 1)
