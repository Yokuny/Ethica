---
feature: Google Agenda na agenda
slug: google-agenda
descricao: A pessoa vincula a conta do Google e os compromissos e prazos do escritório chegam ao Google Agenda dela na hora
data: 2026-12-11
status: planejado
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db]
decisoes: [AD-010, AD-039, AD-169, AD-267]
spec: [.specs/features/google-agenda]
---

# Google Agenda na agenda

**Status**: planejado · **Atualizado**: 2026-12-11 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`

> Documento vivo. A intenção está em `.specs/features/google-agenda/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='google-agenda'`.

## O que foi feito

- Spec escrita, sem código: problema, histórias GAG-01 a GAG-06 e as perguntas para o usuário.

## Por que

O link iCal de `/account` (`prazos-recebimentos`) leva a agenda ao Google com horas de atraso e pede uma configuração
escondida. O pedido de 2026-12-11 é vincular a conta do Google uma vez (em `/account` ou no menu "…" de `/agenda`) e
ter os compromissos e prazos no Google em instantes. Decidido com o usuário: só Field Desk → Google (o Google é cópia,
nada é lido de volta); a página de retorno do Google é `/agenda/google`; o rodapé do compromisso passa a agrupar as
ações secundárias num `ButtonGroup`, como o do prazo.

## Como

Sem código ainda. As perguntas da spec estão respondidas (padrões aceitos em 2026-12-11); o próximo passo é o `design.md`. O projeto no Google Cloud é montado pelos prompts de `.specs/features/google-agenda/google-cloud-prompts.md`.

## Como testar

A definir no design.

## Pendências

- [x] 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 da spec.
- [ ] Usuário: rodar os prompts 1 a 5 de `.specs/features/google-agenda/google-cloud-prompts.md` na conta do Field Desk no Google (projeto, tela de consentimento, cliente OAuth, domínio) e trazer a classificação da permissão; o prompt 6 (publicar e verificar) só com o código em produção.
- [ ] Citar o Google Agenda na política de privacidade antes da verificação.
- [ ] `design.md` e `tasks.md` (liberados: perguntas respondidas); registrar o Google Agenda em `docs/partners.md` e o termo do vínculo em `docs/glossary.md` quando o código chegar.

## Histórico

- 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 (a spec congelada segue com "No" na coluna; vale este registro). Prompts para o agente que opera o Google Cloud em `.specs/features/google-agenda/google-cloud-prompts.md`.
- 2026-12-11 — Spec escrita. Respostas do usuário no dia: direção só Field Desk → Google; "página de fallback" é o
  retorno do Google em `/agenda/google`; os botões no `ButtonGroup` são os do rodapé do compromisso.

## Referências

- Spec (congelada): `.specs/features/google-agenda/`
- Relacionadas: `agenda-eventos` (origem dos itens), `prazos-recebimentos` (link iCal)
