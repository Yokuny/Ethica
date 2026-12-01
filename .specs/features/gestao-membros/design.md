# Gestão de membros — Design

Spec: `.specs/features/gestao-membros/spec.md` · respostas: `context.md` · decisões: AD-148, AD-333.

## Regra comum

Todas as rotas são do admin (`isAdmin`, AD-137) e valem só para **membro** (gestor ou operador). O admin do escritório não é editado, desativado nem excluído por elas: isso cobre "o admin não mexe em si mesmo" e evita o escritório sem admin (`422 admin_has_all_permissions`, chave que já existe).

## API (`apps/api/src/modules/identity/`)

| Rota | Efeito |
| --- | --- |
| `PATCH /auth/users/:id` | Grava nome, perfil e matriz de uma vez (`updateMemberSchema`). **Substitui** `PATCH /auth/users/:id/permissions`, que sai. |
| `PATCH /auth/users/:id/active` | `{ active }`. Desativar grava `active: false`, encerra as sessões e apaga as assinaturas de push da pessoa. Reativar só volta `active: true`, com o perfil e a matriz que ela tinha. |
| `DELETE /auth/users/:id` | Apaga o `User`, as sessões, as passkeys e as assinaturas de push, e emite `user:deleted`. |
| `GET /tenant/invites` | Convites `pending` não vencidos do escritório (e-mail, perfil, matriz, datas). |
| `DELETE /tenant/invites/:id` | Cancela: `status: 'revoked'`, o link deixa de valer. |

Reenviar não ganha rota: o `POST /tenant/invites` com o mesmo e-mail já revoga o pendente e emite outro (FND-13). O web reenvia com o perfil e a matriz que a lista devolve.

## Evento `user:deleted` (AD-039)

A resposta da exclusão não usa o que a prospecção apaga, e `identity` não depende de ninguém: a exclusão emite `user:deleted { tenantId, userId }` e o assinante `prospecting` apaga as oportunidades (`Lead.User`) e as áreas (`ProspectArea.User`) da pessoa.

O que continua apontando para o id e passa a ficar sem nome (referência ausente vira campo ausente): diário de bordo, autor do laudo, quem leu ou decidiu uma notificação, aviso às partes do compromisso. O e-mail fica livre para um convite novo.

## Diário de bordo

Vem do middleware (AD-134): `/auth/*` e `/tenant/invites` já são o módulo `users`. Para a linha ter rótulo, as respostas devolvem o membro (`name`, `email`) ou o convite (`email`).

## Web (`apps/web/src/routes/_private/_admin/users/`)

- O lápis do cartão vira um menu "…" (membro): **Editar**, **Desativar**/**Reativar**, **Excluir**.
- **Editar** é o diálogo que já existia para as permissões, agora com nome e perfil acima da matriz (substitui `permissions-dialog.tsx`). Trocar o perfil põe na matriz o preset do perfil novo.
- Desativar e Excluir pedem confirmação (`ConfirmDialog`); a de Excluir diz que é definitivo e que as oportunidades da prospecção saem junto.
- Abaixo da grade, **Convites pendentes** (só quando há algum): e-mail, perfil, validade, com Reenviar e Cancelar.
