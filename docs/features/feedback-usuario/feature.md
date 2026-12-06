---
feature: Feedback do usuário
slug: feedback-usuario
descricao: Relatar um problema ou sugerir melhoria pelos três pontinhos de toda página logada, com contexto e imagem, por e-mail ao Ethica
data: 2026-12-06
status: planejado
areas: [apps/web, apps/api, packages/contracts, packages/mail]
decisoes: [AD-354]
spec: [.specs/features/feedback-usuario]
---

# Feedback do usuário

**Status**: planejado · **Atualizado**: 2026-12-06 · **Áreas**: `apps/web`, `apps/api`, `packages/contracts`, `packages/mail`

> Documento vivo. Ainda não implementado: a intenção e os requisitos estão em
> `.specs/features/feedback-usuario/spec.md` (padrões ainda não confirmados na tabela "Assumptions & Open Questions").
> Correlação com o git: `git log --oneline -i --grep='feedback-usuario'`.

## O que foi feito

- Nada ainda: só a spec.

## Por que

Quem usa o Ethica não tem como avisar de um problema ou dar uma ideia de dentro do sistema; o único caminho é o Contato público, feito para o visitante e sem o contexto de quem está logado. O relato chega ao Ethica **só por e-mail**, sem ficar guardado e sem retorno a quem relatou (AD-354): não desfazer sem ler a decisão.

## Como

A definir no `design.md`. Ponto de partida: o menu `apps/web/src/components/page-menu.tsx` e o envio do módulo `apps/api/src/modules/contact/`.

## Como testar

A definir no `tasks.md`.

## Pendências

- [ ] Confirmar os padrões ainda "No" da tabela "Assumptions & Open Questions" da spec (caixa de destino, responder para, tamanho da descrição, o que é falha do sistema, páginas sem cabeçalho, quantidade e tamanho das imagens)..
- [ ] `design.md` e `tasks.md` (skill `ethica-spec-driven`).
- [ ] Implementação, validação e UAT.
- [ ] Política de privacidade citar os dados do relato (texto com o advogado, junto com o de `paginas-publicas`).

## Histórico

- 2026-12-06 — Usuário confirmou: os três pontinhos ficam só nas páginas de `apps/web/src/routes/_private`; fora delas (tela de planos com acesso vencido, páginas públicas) não há relato, quem precisar usa o Contato (linha "Escritório com acesso vencido" da spec).
- 2026-12-06 — Usuário confirmou: o endereço da tela vai inteiro no e-mail, com filtros e o texto digitado na busca (linha "Dado de cliente no relato" da spec, que fica congelada como "No"). A Política de privacidade continua precisando citar o relato.
- 2026-12-06 — Spec criada com as respostas do usuário; termo `Feedback` no glossário e AD-354.

## Referências

- Spec (congelada): `.specs/features/feedback-usuario/`
