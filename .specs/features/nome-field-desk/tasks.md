# Tasks: troca do nome para Field Desk

Um commit por task; gate `pnpm run check` em todas, mais `(cd apps/web && pnpm run build)` quando o web muda.

## Primeiro envio: o que o repositório nomeia sozinho

- **T1** (NOM-02) Escopo `@ethica/*` → `@fielddesk/*`, pacote da raiz, Dockerfiles e `pnpm-lock.yaml`.
- **T2** (NOM-01, NOM-03) Textos lidos pelo usuário, chaves de tradução, chaves do navegador, banco local e de
  teste, containers e segredos de desenvolvimento.
- **T3** (NOM-04, NOM-05) Skills `fielddesk-*`, slug `fundacao`, documentos vivos.
- **T4** (NOM-07) `docs/features/nome-field-desk/infra.md` com os prompts por provedor.

## Operação nos provedores (usuário)

- **T5** Domínio, e-mail, Vercel, Railway, AWS, banco de produção, conforme `infra.md`, devolvendo os nomes e
  endereços novos.

## Segundo envio: depois dos provedores

- **T6** (NOM-06, NOM-08) `vercel.json`, tabela de produção do `RUN_BOOK.md`, seção de produção do `AGENTS.md` e
  linhas dos `feature.md` que nomeiam recurso real, com os nomes devolvidos em T5.
- **T7** Repositório no GitHub renomeado e remoto local atualizado.
- **T8** `validation.md`, plano arquivado em `.specs/features/nome-field-desk/plans/` e `feature.md` concluído.
