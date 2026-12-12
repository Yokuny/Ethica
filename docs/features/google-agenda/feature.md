---
feature: Google Agenda na agenda
slug: google-agenda
descricao: A pessoa vincula a conta do Google e os compromissos e prazos do escritório chegam ao Google Agenda dela na hora
data: 2026-12-11
status: planejado
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db]
decisoes: [AD-010, AD-039, AD-169, AD-267, AD-373, AD-374, AD-375]
spec: [.specs/features/google-agenda]
---

# Google Agenda na agenda

**Status**: planejado · **Atualizado**: 2026-12-11 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`

> Documento vivo. A intenção está em `.specs/features/google-agenda/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='google-agenda'`.

## O que foi feito

- Spec, design e tasks escritos, sem código: histórias GAG-01 a GAG-06, desenho do envio por reconciliação e o roteiro de execução por subagentes.

## Por que

O link iCal de `/account` (`prazos-recebimentos`) leva a agenda ao Google com horas de atraso e pede uma configuração
escondida. O pedido de 2026-12-11 é vincular a conta do Google uma vez (em `/account` ou no menu "…" de `/agenda`) e
ter os compromissos e prazos no Google em instantes. Decidido com o usuário: só Field Desk → Google (o Google é cópia,
nada é lido de volta); a página de retorno do Google é `/agenda/google`; o rodapé do compromisso passa a agrupar as
ações secundárias num `ButtonGroup`, como o do prazo.

## Como

Sem código ainda. O desenho está em `.specs/features/google-agenda/design.md`: o vínculo de cada pessoa é o
`CalendarLink`; toda gravação de compromisso ou prazo pede o envio; o `apps/worker` compara o que deveria estar no
Google (o mesmo do link iCal) com o que já enviou e grava só a diferença (AD-373). A próxima sessão executa
`.specs/features/google-agenda/plans/2026-12-11-execucao-subagentes.md` (tasks T1 a T7). O projeto no Google Cloud é
montado pelos prompts de `.specs/features/google-agenda/google-cloud-prompts.md`.

Não desfazer sem ler: o design diverge da spec em dois pontos. A tela de permissão do Google pede também `openid` e o
e-mail da conta, para mostrar de quem é o vínculo (AD-374); e o vínculo desconectado aparece como faixa na agenda e na
conta, não como aviso da Central, que é do escritório inteiro (AD-375).

## Como testar

Seção "Testing" do `design.md`; a validação com a conta real é a T8 do `tasks.md`.

## Pendências

- [x] 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 da spec.
- [ ] Usuário: rodar os prompts 1 a 5 de `.specs/features/google-agenda/google-cloud-prompts.md` na conta do Field Desk no Google (projeto, tela de consentimento, cliente OAuth, domínio) e trazer a classificação de cada permissão (três escopos, AD-374); o prompt 6 (publicar e verificar) só com o código em produção.
- [ ] Citar o Google Agenda na política de privacidade antes da verificação.
- [x] 2026-12-11 — `design.md` e `tasks.md`.
- [x] 2026-12-12 — Usuário confirmou as duas divergências do design (AD-374 e AD-375).
- [ ] Agente: implementar T1 a T7 do `tasks.md` (inclui `docs/partners.md` e o `packages/google-calendar` no mapa do `AGENTS.md`).
- [ ] Usuário, depois do código: variáveis `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SECRET_ENC_KEY` na API e no worker, e a validação com a conta real (T8).

## Histórico

- 2026-12-12 — Usuário confirmou pedir o e-mail da conta na tela do Google (AD-374) e a faixa de desconectado na agenda e na conta (AD-375). Design ajustado: um envio por vínculo de cada vez, limpeza que não revoga com outro vínculo vivo da mesma conta, worker segue com uma tarefa por vez.
- 2026-12-11 — Design e tasks escritos (AD-373 a AD-375), com o roteiro de subagentes em `.specs/features/google-agenda/plans/2026-12-11-execucao-subagentes.md`. Divergências da spec: escopos `openid` e e-mail além do calendário (os prompts 2 e 5 do Google Cloud foram ajustados) e desconectado como faixa na agenda e na conta em vez de aviso da Central. Termo `CalendarLink` no glossário.
- 2026-12-11 — Usuário aceitou os padrões das perguntas 1 a 12 (a spec congelada segue com "No" na coluna; vale este registro). Prompts para o agente que opera o Google Cloud em `.specs/features/google-agenda/google-cloud-prompts.md`.
- 2026-12-11 — Spec escrita. Respostas do usuário no dia: direção só Field Desk → Google; "página de fallback" é o
  retorno do Google em `/agenda/google`; os botões no `ButtonGroup` são os do rodapé do compromisso.

## Referências

- Spec (congelada): `.specs/features/google-agenda/`
- Relacionadas: `agenda-eventos` (origem dos itens), `prazos-recebimentos` (link iCal)
