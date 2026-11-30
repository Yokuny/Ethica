---
feature: Gestão de membros pelo admin
slug: gestao-membros
descricao: Admin edita nome e perfil, desativa e reativa membros e gerencia convites pendentes, sem mexer no banco
data: 2026-11-01
status: planejado
areas: [apps/api, apps/web, packages/contracts]
decisoes: [AD-134, AD-137, AD-148]
spec: [.specs/features/gestao-membros]
---

# Gestão de membros pelo admin

**Status**: planejado · **Atualizado**: 2026-11-01 · **Áreas**: `apps/api`,`` `apps/web`,`` `packages/contracts`

> Documento vivo. Ainda não implementado: a intenção e os requisitos estão em
> `.specs/features/gestao-membros/spec.md` (perguntas em aberto a confirmar com a perita antes do design).
> Correlação com o git: `git log --oneline -i --grep='gestao-membros'`.

## O que foi feito

- Nada ainda: só a spec.

## Por que

Trocar o perfil ou tirar o acesso de um membro só se fazia direto no banco. A AD-148 define o CRUD só do admin, com "remover" = desativar para manter o histórico.

## Como

A definir no `design.md`.

## Como testar

A definir no `tasks.md`.

## Pendências

- [ ] Confirmar com a perita a tabela "Assumptions & Open Questions" da spec.
- [ ] `design.md` e `tasks.md` (skill `ethica-spec-driven`).
- [ ] Implementação, validação e UAT.

## Histórico

- 2026-11-01 — Spec criada (`.specs/features/gestao-membros/spec.md`).
- 2026-11-30 — Atuação da pessoa (`practice`, AD-322) obrigatória no model, no cadastro, no aceite de convite e no perfil; sessão, perfil e diretório de usuários devolvem o campo (a tela vem na etapa seguinte).
- 2026-11-30 — Telas da atuação: escolha obrigatória (começa vazia) no cadastro do escritório e no aceite do convite; em /account é o tópico 2, com o próprio Salvar; em /users aparece no cartão entre o papel e a foto ("Atuação" e o valor, `ItemDescription`/`ItemTitle`). Produção e banco local: todas as pessoas marcadas como "Perito e assistente técnico" (`both`), direto no banco, por decisão do usuário.
- 2026-11-30 — /users redesenhado como grade de retratos (referência de página de equipe editorial): foto 3:4 em tons de cinza ou iniciais, nome, papel em versalete monoespaçado e, abaixo de uma linha, os detalhes Atuação, E-mail (com copiar) ; as permissões se editam por um lápis (mesmo estilo do botão de copiar) ao lado do papel no escritório, e o admin não tem lápis porque já tem tudo. Duas colunas no celular, três e quatro em telas maiores; no celular o rótulo fica acima do valor.

## Referências

- Spec (congelada): `.specs/features/gestao-membros/`
