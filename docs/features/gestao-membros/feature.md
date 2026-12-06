---
feature: Gestão de membros pelo admin
slug: gestao-membros
descricao: Admin edita nome, perfil e permissões, desativa, reativa e exclui membros e gerencia convites pendentes, sem mexer no banco
data: 2026-11-01
status: concluido
areas: [apps/api, apps/web, packages/contracts]
decisoes: [AD-134, AD-137, AD-148, AD-333]
spec: [.specs/features/gestao-membros]
---

# Gestão de membros pelo admin

**Status**: concluido · **Atualizado**: 2026-12-06 · **Áreas**: `apps/api`,`` `apps/web`,`` `packages/contracts`

> Documento vivo. Spec, respostas, design e tasks em `.specs/features/gestao-membros/`.
> Correlação com o git: `git log --oneline -i --grep='gestao-membros'`.

## O que foi feito

- Em /users, cada pessoa tem o menu "…", menos quem está usando (ninguém desativa nem exclui a si mesmo, `own_account_locked`): **Editar** (só gestor e operador: nome, perfil e matriz num diálogo só; trocar o perfil põe o preset dele na matriz), **Desativar** ou **Reativar**, e **Excluir**. Outro admin (um sócio que saiu) pode ser desativado e excluído.
- **Desativar** encerra as sessões, as passkeys dos aparelhos e as assinaturas de push na hora e mantém o resto; **Reativar** devolve o acesso com o perfil e a matriz de antes.
- **Excluir** é definitivo (AD-333): apaga a pessoa, as sessões, as passkeys, as assinaturas de push e as chaves de acesso; o e-mail fica livre. Reenviar avisa quando o convite foi salvo mas o e-mail não saiu. O evento `user:deleted` leva a prospecção a apagar as oportunidades e as áreas da pessoa.
- **Convites pendentes** aparecem abaixo da equipe, com Reenviar (o próprio convite de novo) e Cancelar (o link deixa de valer).

## Por que

Trocar o perfil ou tirar o acesso de um membro só se fazia direto no banco. A AD-148 define o CRUD só do admin, com "remover" = desativar para manter o histórico.

## Como

- API em `apps/api/src/modules/identity/`: `auth.{router,controller,service,repository}.ts` (`/auth/users/:id`, `/auth/users/:id/active`) e `invite.*` (`/tenant/invites`). Contrato em `packages/contracts/src/schemas/permission.schema.ts`.
- Evento `user:deleted` em `apps/api/src/events/event-types.ts`, assinado por `apps/api/src/events/subscribers/prospecting.subscriber.ts`.
- Tela em `apps/web/src/routes/_private/_admin/users/` (`@components/{users-list,member-dialog,pending-invites}.tsx`, `@query/user-directory.ts`).

## Como testar

- `apps/api/src/modules/identity/auth.router.e2e.test.ts` (bloco "membros do escritório") e `invite-team.router.e2e.test.ts` (MEM-03).
- `apps/web/src/routes/_private/_admin/users/index.unit.test.tsx`.
- Na tela: entrar como admin, desativar um membro logado em outra janela (a próxima ação dele volta ao login), reativar, excluir e conferir que o e-mail pode ser convidado de novo.

## Pendências

- Nenhuma.

## Histórico

- 2026-12-01 — Conferido no navegador local (API e web próprias em 18081/15174 com o S3 local, configurações `api-s3` e `web-s3` em `.claude/launch.json`): editar troca o preset e grava, desativar apaga sessões e passkeys, reativar mantém perfil e matriz, excluir apaga pessoa, sessão, passkey, área e oportunidades, diário com rótulo. O botão de cancelar convite vira "Cancelar convite" (a confirmação tinha dois "Cancelar") e o aviso de convite enviado deixa de falar em senha.
- 2026-12-01 — A regra do admin segue a AD-148 (ninguém mexe em si mesmo), não a do `design.md`: outro admin pode ser desativado e excluído, só não editado; o menu some apenas do próprio cartão. Reenviar mostra o aviso quando o e-mail falha. O texto de Desativar avisa que os aparelhos saem do sistema.
- 2026-12-01 — Gestão de membros feita (AD-333): editar nome, perfil e matriz, desativar, reativar, excluir de vez com `user:deleted` apagando oportunidades e áreas da prospecção, e convites pendentes com Reenviar e Cancelar. Diverge da spec em dois pontos, pelas respostas do usuário (`context.md`): a exclusão existe, e trocar o perfil não pergunta, põe o preset na matriz do diálogo. `PATCH /auth/users/:id/permissions` e `permissions-dialog.tsx` saíram.
- 2026-11-01 — Spec criada (`.specs/features/gestao-membros/spec.md`).
- 2026-11-30 — Atuação da pessoa (`practice`, AD-322) obrigatória no model, no cadastro, no aceite de convite e no perfil; sessão, perfil e diretório de usuários devolvem o campo (a tela vem na etapa seguinte).
- 2026-11-30 — Telas da atuação: escolha obrigatória (começa vazia) no cadastro do escritório e no aceite do convite; em /account é o tópico 2, com o próprio Salvar; em /users aparece no cartão entre o papel e a foto ("Atuação" e o valor, `ItemDescription`/`ItemTitle`). Produção e banco local: todas as pessoas marcadas como "Perito e assistente técnico" (`both`), direto no banco, por decisão do usuário.
- 2026-11-30 — /users redesenhado como grade de retratos (referência de página de equipe editorial): foto 3:4 em tons de cinza ou iniciais, nome, papel em versalete monoespaçado e, abaixo de uma linha, os detalhes Atuação, E-mail (com copiar) ; as permissões se editam por um lápis (mesmo estilo do botão de copiar) ao lado do papel no escritório, e o admin não tem lápis porque já tem tudo. Duas colunas no celular, três e quatro em telas maiores; no celular o rótulo fica acima do valor.
- 2026-12-06 — /users: a foto do membro aparece colorida; saiu o filtro preto e branco (e o contraste no hover) dos retratos.

## Referências

- Spec (congelada): `.specs/features/gestao-membros/`
