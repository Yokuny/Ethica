---
feature: Troca do nome do produto para Field Desk
slug: nome-field-desk
descricao: Troca o nome provisório Ethica por Field Desk em telas, e-mails, domínio, código e documentação
data: 2026-12-07
status: planejado
areas: [apps/web, apps/api, apps/worker, packages/contracts, packages/db, packages/ui, packages/mail, infra, harness, docs]
decisoes: [AD-361, AD-308, AD-324]
---

# Troca do nome do produto para Field Desk

**Status**: planejado · **Atualizado**: 2026-12-07 · **Áreas**: `apps/web`, `apps/api`, `apps/worker`, `packages/*`, `infra`, `harness`, `docs`

> Documento vivo. Ainda não implementado: só a decisão (AD-361) e o plano
> (`.specs/plans/2026-12-07-troca-nome-field-desk.md`) existem. O código e os demais documentos continuam
> dizendo "Ethica". Correlação com o git: `git log --oneline -i --grep='nome-field-desk'`.

## O que foi feito

- Nada no produto ainda: o nome foi decidido e a troca foi planejada.

## Por que

"Ethica" era um nome provisório. O usuário escolheu **Field Desk**, no domínio `fielddesk.com.br`, depois de
quatro rodadas de nomes: o produto é gestor de serviços técnicos, não só de perícias (AD-308), e o nome novo
descreve as duas metades do trabalho, o campo e o escritório. O que foi conferido no dia da escolha e os
limites dessa conferência estão na AD-361.

O ponto que um leitor futuro não deve subestimar: o nome aparece em pouco texto de tela, mas o **endereço do
site** segura o acesso por digital, rosto ou PIN e o link da agenda de quem já usa. Por isso o plano separa a
troca dos textos da troca do domínio, e propõe fazer a do domínio uma vez só, junto com a ida para a Hosteg
(AD-324).

## Como

A definir na `spec.md`. O plano divide o trabalho em quatro etapas pela consequência de cada uma: o que o
usuário lê, a troca do domínio, os identificadores internos (`@ethica/*`, skills, chaves do navegador, banco
local) e os recursos externos com dado ou credencial, que a proposta é não renomear.

## Como testar

A definir no `tasks.md`.

## Pendências

- [ ] Usuário: registrar `fielddesk.com.br` no registro.br.
- [ ] Usuário: busca por radical no INPI e decisão sobre o pedido de registro da marca.
- [ ] Usuário: responder as perguntas em aberto do plano (grafia, endereço do sistema, data da troca, o que renomear fora do código).
- [ ] `spec.md` e `tasks.md` (skill `ethica-spec-driven`).
- [ ] Implementação por etapas, validação e UAT.

## Histórico

- 2026-12-07 — Nome Field Desk decidido pelo usuário e plano da troca escrito (AD-361, `.specs/plans/2026-12-07-troca-nome-field-desk.md`).

## Referências

- Decisão: AD-361 em `.specs/STATE.md`.
- Plano: `.specs/plans/2026-12-07-troca-nome-field-desk.md` (na caixa de entrada até a troca ser concluída).
