---
feature: Intimações do DJEN nos serviços cadastrados
slug: intimacoes-djen
descricao: A intimação do DJEN que pede algo do escritório vira sugestão de prazo no serviço, com a aprovação da pessoa
data: 2026-12-10
status: planejado
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db, packages/djen]
decisoes: [AD-268, AD-282, AD-320, AD-328, AD-360]
spec: [.specs/features/intimacoes-djen]
---

# Intimações do DJEN nos serviços cadastrados

**Status**: planejado · **Atualizado**: 2026-12-10 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`, `packages/djen`

> Documento vivo. A intenção está em `.specs/features/intimacoes-djen/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='intimacoes-djen'`.

## O que foi feito

- Spec escrita, sem código: problema, histórias e as perguntas para a perita e para o usuário.

## Por que

A publicação do DJEN já aparece em Movimentações do serviço (`movimentacoes-djen`, AD-360), mas fica parada ali: a
perita precisa ler cada uma, decidir se é para ela e lançar o prazo à mão. É a parte de intimações da Automação DJEN
(AD-320), puxada para a frente a pedido do usuário (2026-12-06). Toda mudança nasce como sugestão (AD-268).

## Como

Sem código ainda. O design começa depois das respostas da tabela "Assumptions & Open Questions" da spec.

## Como testar

A definir no design.

## Pendências

- [ ] Perita: responder as questões 1 a 14 da spec (como reconhece a intimação dela, tipos, prazo de cada um, contagem).
- [ ] Usuário: responder as questões 15 (plano que libera) e 16 (quantos dias a leitura volta para ver cancelamentos).
- [ ] `design.md` e `tasks.md` depois das respostas.

## Histórico

- 2026-12-10 — Spec escrita a partir das 69 publicações de produção (só padrões, sem textos reais no repositório): o
  tipo da comunicação não separa nada (66 são "Intimação"), a maioria é das partes, o mesmo processo cita outros
  peritos e o prazo da perita costuma vir escrito no despacho. Inclui a publicação cancelada depois de guardada
  (pendência de `movimentacoes-djen`).

## Referências

- Spec (congelada): `.specs/features/intimacoes-djen/`
