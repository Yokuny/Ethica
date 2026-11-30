# Etapa 5 da Prospecção — pacote completo (2026-11-30)

Design: `.specs/features/prospeccao-djen/design.md`, "Etapa 5". Pedido do usuário: "Siga para a etapa 5".

## O que muda

1. **Contrato** (`packages/contracts/src/schemas/billing.schema.ts`): planos `complete_monthly` (R$ 120,00) e
   `complete_yearly` (R$ 1.224,00) na assinatura do cartão; entram em `AUTOMATION_PLANS` (o pacote inclui a Automação
   processual), em `YEARLY_PLANS` o anual e numa lista nova `PROSPECTING_PLANS`; `hasProspecting(tenant)` ao lado de
   `hasAutomation`; `prospectingUntil` no `BillingView`.
2. **Banco**: `Tenant.prospectingUntil`.
3. **API**:
   - `billing.repository`: `extendAccess`/`revokeAccess` recebem os módulos do plano (`{ automation, prospecting }`)
     em vez do booleano; `findProspectingUntil`.
   - `billing.service`: `grant` só considera aplicado quando todas as datas do plano já cobrem o período;
     `ensureProspecting` (403 `prospecting_required`) e `prospectingUntil` no `BillingView`.
   - Sessão: `TenantView.prospectingUntil`.
   - Prospecção: todas as rotas passam por `requireProspecting`, como a Automação.
   - `prospecting_required` em `API_MESSAGE_KEYS` e no dicionário.
4. **Worker** (`djen-read.ts`, `courtsOfAreas`): só áreas de pessoas ativas de escritórios com o pacote em dia
   (pacote vencido: a área para de contar; as oportunidades ficam).
5. **Web**:
   - `hasProspectingSession`; `AutomationOffer` vira `PlanOffer` com o módulo (`automation` | `prospecting`), mesmo
     visual; a página da Prospecção e a de áreas mostram a oferta no lugar do conteúdo, sem chamar a API.
   - `/billing?upgrade=automation|prospecting` mostra só os planos que liberam aquele módulo e volta ao app quando
     ele liga (o `upgrade=true` antigo sai).
   - Cartões `complete_monthly`/`complete_yearly` (incluem o "Mensal + Automação"), com recursos que dizem o que
     fazem, sem nome de fonte; a comparação ganha o grupo "Módulos" com check ou traço por plano.
6. Testes: e2e da Prospecção sem o pacote (403) e da cobrança do pacote (estende as duas datas); worker ignora área
   de escritório sem o pacote; web da tela de planos com o pacote.
7. Registro: AD nova (pacote grava `automationUntil` e `prospectingUntil`; `upgrade` por módulo), `feature.md`,
   `tasks.md` (etapa 5 concluída), roadmap.

Fora: aviso de vencimento do pacote no sino (a Automação tem um; o da Prospecção fica no roadmap).
