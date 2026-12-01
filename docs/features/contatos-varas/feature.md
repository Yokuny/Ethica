---
feature: Contatos das varas
slug: contatos-varas
descricao: Base de varas compartilhada por todos os escritórios, com nota própria de cada um, filtrável por UF e cidade, com importação por planilha
data: 2026-11-01
status: concluido
areas: [apps/api, apps/web, packages/contracts, packages/db]
decisoes: [AD-054, AD-118, AD-134, AD-137, AD-151, AD-193, AD-321, AD-325, AD-331]
spec: [.specs/features/contatos-varas]
---

# Contatos das varas

**Status**: concluido · **Atualizado**: 2026-12-01 · **Áreas**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`

> Documento vivo. Onde divergir de `spec.md`/`design.md` (congelados), o código é a fonte da verdade.
> Correlação com o git: `git log --oneline -i --grep='contatos-varas'`.

## O que foi feito

- **Varas** (menu Trabalho, `/court-divisions`): base única das varas do trabalho, cíveis e federais, compartilhada por todos os escritórios (cidade e coordenadas pelo IBGE), com filtro por UF, cidade e justiça e busca pelo nome. Telefone, e-mail e balcão virtual abrem direto.
- Cadastro em diálogo e edição na página da vara, `/court-divisions/details` (AD-331; ninguém exclui vara; a observação é a nota própria do escritório, que só ele vê) e **importação de planilha** (modelo para baixar; vara já cadastrada na mesma cidade é ignorada, mas a observação vira a nota de quem importou se ele ainda não tem nota nela; linha inválida é recusada com a coluna).
- **Contato da vara no detalhe da perícia** quando a comarca é uma cidade cadastrada da mesma esfera do serviço e o nome da vara cadastrada contém a vara da perícia.
- Permissão própria na matriz (`court_divisions`): admin e gestor editam, operador consulta.

## Por que

A agenda nasceu por escritório, a pedido da perita (2026-11-01, AD-151). A AD-321 a substituiu: a Prospecção precisa localizar órgãos por raio e essa base vale para todos, então a vara é uma só, sem exclusão, e a observação ficou como nota do escritório. A busca pelo nome é feita na tela sobre a lista já filtrada por UF e cidade, sem índice de busca novo (AD-054).

## Como

### `apps/api`

- `apps/api/src/modules/case/court-division.{router,controller,service,repository,schema}.ts` — lista, cidades, criar, editar, nota do escritório e importar (`parseCsv` de `import.service.ts`). Montado em `apps/api/src/app.ts`.
- `apps/api/src/middlewares/activity-log.middleware.ts` — `/court-divisions` entra no diário de bordo.

### `apps/web`

- `apps/web/src/routes/_private/court-divisions/` — página, filtros, tabela (`@components/court-divisions-table.tsx`), formulário e importação; `apps/web/src/query/court-division.ts`.
- `apps/web/src/components/court-division-contacts.tsx` — linhas de contato, usadas em `apps/web/src/routes/_private/expert-cases/details/@components/case-court-division.tsx`.
- `apps/web/src/components/csv-import-report.tsx` e `apps/web/src/lib/helpers/csvTemplate.helper.ts` — agora compartilhados com a importação de perícias.

### `packages`

- `packages/contracts/src/schemas/court-division.schema.ts` — UFs, campos, colunas e exemplo da planilha; módulo `court_divisions` em `permission.schema.ts` e `activityLog.schema.ts`.
- `packages/db/src/models/court-division.model.ts` — índice único por escritório, UF, cidade e nome, sem diferença de maiúscula e acento.

## Como testar

```
pnpm vitest run apps/api/src/modules/case/court-division packages/contracts
pnpm run check && (cd apps/web && pnpm run build)
```

- UAT: admin → Varas → Importar planilha (modelo) e Adicionar; filtrar UF e cidade; abrir uma perícia da mesma vara e cidade e ver "Contato da vara". Operador vê sem os botões. Evidências em `.specs/features/contatos-varas/validation.md`.

## Pendências

- [ ] Membro com matriz de permissões já salva antes desta feature não vê "Varas" até o admin liberar em Usuários → Permissões (o seed de demonstração já vem com o acesso).
- [ ] Voto concorrente pode se perder (lê e regrava a lista de votos) e a gravação da sugestão e do vencedor não é atômica; adiado, risco baixo.
- [ ] Base inicial de varas: vem da carga dos órgãos pelo DJEN (`prospeccao-djen`, etapa 3), no lugar da planilha dos TRTs.
- [ ] A lista devolve no máximo 500 varas e a busca pelo nome é no navegador; com a carga do DJEN, a busca precisa ir para o servidor (etapa 3).

## Histórico

- 2026-11-30 — Voto "correto" pela lista de sugestões também troca o valor apoiado pelo escritório (AD-325): tira o voto "correto" dele nos outros valores do campo e recalcula o vencedor.
- 2026-11-30 — Sem script de fusão: o sistema não foi lançado e a produção tem contas de teste, então os dados de produção são ajustados direto (decisão do usuário).
- 2026-11-30 — Revisão final da etapa 1: matriz de permissões gravada com módulo que não existe mais perde o módulo em vez de derrubar a sessão (`effectivePermissions`, `packages/contracts/src/schemas/permission.schema.ts`); um escritório apoia um valor por campo (AD-325), então sugerir um valor tira o voto "correto" dele dos outros valores do campo (voltar ao valor anterior volta de fato); a planilha grava a `observacoes` de vara já cadastrada como nota de quem importou se ele ainda não tem nota lá; a fusão recusa o `--apply` com grupos de esfera diferente sem `--accept-court-type-conflicts`; o contato da vara no detalhe do serviço filtra também pela esfera, porque o serviço não tem UF.

- 2026-11-30 — Etapa 1 da `prospeccao-djen` concluída no código: municípios do IBGE com coordenadas (`packages/db`), vara e nota compartilhadas, sugestões com votos, tela e script de fusão das varas dos escritórios (dry-run por padrão, `--apply`). A permissão passa a ter ações por módulo (vara sem excluir). Falta rodar a fusão em produção (Pendências). Plano arquivado em `.specs/features/prospeccao-djen/plans/2026-11-30-varas-compartilhadas.md`.
- 2026-11-30 — AD-321, tela: a tabela de varas não tem mais excluir; a linha abre as sugestões da vara (valor, "Confirmado por N escritórios", botões correto/errado para quem pode atualizar). "Sugerir alteração" reaproveita o formulário e envia só os campos que mudaram, com esfera e UF só leitura; a "Nota do escritório" tem ação e janela próprias (`court-division-note-dialog.tsx`), salva à parte, e some do cadastro. Componente em `apps/web/src/routes/_private/court-divisions/@components/court-division-suggestions.tsx`.
- 2026-11-30 — AD-321: editar a vara vira **sugestão com votos** (`CourtDivisionSuggestion`). O `PATCH /court-divisions/:id` aceita só os campos sugeríveis (`COURT_DIVISION_SUGGESTION_FIELDS` em `packages/contracts/src/schemas/court-division.schema.ts`; esfera e UF ficam fixas) e vale na hora; a primeira mudança de um campo guarda o valor anterior como sugestão de sistema. `GET /court-divisions/:id/suggestions` lista com pontuação, número de votos e o voto do escritório; `PUT /court-divisions/:id/suggestions/:suggestionId/vote` registra um voto por escritório (o último vale). Vence a maior pontuação (corretos − errados), no empate a mais recente, e o vencedor é gravado na vara; nome ou cidade que repetiria outra vara devolve 409 sem gravar nada. A tela de sugestões veio na entrada acima; o formulário de edição deixa de enviar esfera e UF.
- 2026-11-30 — AD-321 (supera a AD-151): a vara é uma só para todos os escritórios (sem `Tenant`), com município e coordenadas do IBGE (`ibgeCode`, `location`) e `djenOrgIds`; a observação vira nota própria de cada escritório (`CourtDivisionNote`, `PUT /court-divisions/:id/note`, lida só por quem a gravou; a coluna `observacoes` do CSV é a nota de quem importou, também na vara já cadastrada quando o escritório ainda não tem nota nela, sem trocar a que ele tem). Exclusão de vara removida. O `PATCH` segue como edição direta até virar sugestão. Migração dos dados em produção fica para o script da etapa 1 do plano `prospeccao-djen`.
- 2026-11-22 — A lista de varas vira tabela no padrão das outras listagens (vara, local e contato, menu ⋮ com editar e excluir, linha abre a edição); sai o cartão `court-division-card.tsx`. Sem paginação: a API devolve a lista filtrada inteira.
- 2026-11-05 — Varas no padrão de lista: busca pelo nome e "Filtros" (UF, cidade, esfera) na barra do `DataTable` (AD-193).
- 2026-11-03 — A seção passa a "Varas e comarcas"; base pronta dos 24 TRTs pedida pela perita e pendente em `rotina-servico` (RSV-05).
- 2026-11-01 — Implementado VAR-01 a VAR-03; validação em `.specs/features/contatos-varas/validation.md`. A justiça reaproveita a da perícia (trabalho, cível e federal) em vez de um tipo novo.
- 2026-11-01 — Spec criada (`.specs/features/contatos-varas/spec.md`).

- 2026-11-30 — Conferência no navegador (local, celular): lista, sugerir alteração (o telefone mudou na hora), lista de sugestões com "Confirmado por N", voto "Correto" no valor antigo devolvendo o telefone anterior, nota do escritório salva, esfera e UF travadas na edição.
- 2026-12-01 — Página da vara (AD-331): a linha abre `/court-divisions/details`, com os contatos na faixa de dados, o bloco Sugestões e o formulário embaixo (sugestão do que mudou e nota do escritório, um Salvar só); saíram `court-division-note-dialog.tsx` e o menu da linha, e as sugestões viraram bloco da página (`apps/web/src/routes/_private/court-divisions/details/@components/court-division-suggestions.tsx`). API: `GET /court-divisions/:id`. Cadastro e importação continuam em janela.
- 2026-12-01 — Faixa da página da vara em no máximo duas linhas: tribunal e cidade ficam só no cabeçalho, e a faixa traz telefones, e-mail, balcão virtual, endereço e a nota do escritório.
