# Troca do nome do produto para Field Desk

Spec de 2026-12-07. Decisões: AD-361 (o nome) e AD-362 (troca inteira, sem compatibilidade, em dois envios).
Plano que a antecede: `.specs/plans/2026-12-07-troca-nome-field-desk.md`; onde os dois divergem vale esta spec.

## Problem

"Ethica" era um nome provisório e aparece em 802 arquivos: nos textos que o usuário lê, no escopo dos pacotes,
em chaves do navegador, no ambiente local, nas skills, nos documentos e nos nomes dos recursos de produção.

## Goals

- O usuário só lê "Field Desk"; o descritor é "gestão de serviços técnicos" (AD-308).
- Nenhum identificador do repositório carrega o nome antigo.
- Os recursos de produção passam a ter o nome novo, e o repositório aponta para eles.

## Non-goals

- Logotipo, ícone e identidade visual novos.
- Preservar sessão, acesso por dispositivo, agenda assinada, tema salvo ou banco local: não há usuários (AD-362).
- Reescrever ADs, specs, designs, validações e planos anteriores: são registros congelados.
- Trocar o nome do escritório de teste "ETHICA" que existe em produção: é dado, não marca.

## Requirements

- **NOM-01** Todo texto de tela, e-mail, iCal, título, manifest e descrição de cobrança diz "Field Desk"; a chave de
  tradução não leva o nome da marca.
- **NOM-02** O escopo dos pacotes é `@fielddesk/*` e o pacote da raiz é `fielddesk`, inclusive nos Dockerfiles e no
  `pnpm-lock.yaml`.
- **NOM-03** Chaves do navegador, versão do cache, banco local e de teste, containers e segredos de desenvolvimento
  usam `fielddesk`.
- **NOM-04** As skills do projeto são `fielddesk-*`, com os symlinks de `.claude/skills/` e as citações acertados.
- **NOM-05** Os documentos vivos (`AGENTS.md`, `PRODUCT.md`, `RUN_BOOK.md`, `docs/`, `CLAUDE.md` dos apps) falam
  de Field Desk; o slug `fundacao-ethica` vira `fundacao`.
- **NOM-06** Enquanto um recurso de produção não for renomeado no provedor, a linha do repositório que o nomeia
  continua com o nome real dele.
- **NOM-07** `docs/features/nome-field-desk/infra.md` traz um prompt por provedor, com nome atual, nome novo, ordem
  (criar, trocar, conferir, apagar o antigo por último) e o que devolver; nenhum pede valor de segredo de volta.
- **NOM-08** Depois da operação nos provedores, o repositório aponta para os nomes e endereços novos e
  `git grep -i ethica` fora de `.specs/` só devolve o escritório de teste e linhas datadas de histórico.

## Acceptance criteria

- **AC-01** `pnpm run check` e `(cd apps/web && pnpm run build)` verdes depois de cada envio.
- **AC-02** As duas imagens (`Dockerfile`, `Dockerfile.worker`) constroem com o pacote da raiz renomeado.
- **AC-03** Depois do primeiro envio, toda linha que `git grep -i ethica` devolve fora de `.specs/` e do lockfile
  está na lista de NOM-06, é o escritório de teste ou é registro datado da própria troca.
- **AC-04** `pnpm docs:check` verde.

## Assumptions & Open Questions

| # | Ponto | Situação |
| --- | --- | --- |
| 1 | Grafia "Field Desk" | Confirmado pelo usuário |
| 2 | Sem compatibilidade com quem já usa | Confirmado pelo usuário |
| 3 | Renomear também GitHub, Mongo e os demais recursos | Confirmado pelo usuário |
| 4 | Sistema em `app.fielddesk.com.br`, raiz para as páginas públicas | Escolha do agente, a confirmar |
| 5 | Remetente `noreply@fielddesk.com.br` | Escolha do agente, a confirmar |
| 6 | A troca do endereço não espera a Hosteg (AD-324) | Escolha do agente, a confirmar |
| 7 | Logotipo e ícone depois dos textos | Escolha do agente, a confirmar |

## Design

Sem modelo de dados nem contrato novo. A troca é textual, por regra:

- "Ethica" lido por pessoa → "Field Desk".
- `@ethica/` → `@fielddesk/`; `ethica-<skill>` → `fielddesk-<skill>`; demais formas lidas por máquina →
  `fielddesk` ou `FieldDesk`.
- Fora da regra, à mão: nomes de recursos reais de produção (NOM-06), o escritório "ETHICA", os registros da
  própria troca e todo o conteúdo de `.specs/`.
