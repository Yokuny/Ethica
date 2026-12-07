# Troca do nome do produto: de Ethica para Field Desk

Plano da feature `nome-field-desk` (AD-361). Escrito em 2026-12-07, antes de qualquer alteração de código. É
média a grande pelo critério do `AGENTS.md`: o primeiro passo de execução é a `spec.md`, e as perguntas da última
seção precisam de resposta antes dela.

## Ponto de partida

Medido na `main` em 2026-12-07 com `git grep -il ethica`:

- 802 arquivos versionados citam o nome; 659 estão em `apps/` e `packages/`.
- A maior parte é o escopo dos pacotes: `@ethica/*` aparece em 660 arquivos (`@ethica/ui`, `@ethica/contracts`,
  `@ethica/db`, `@ethica/mail`, `@ethica/datajud`, `@ethica/djen`).
- O que o usuário lê é pouco: cerca de 30 textos no dicionário do web, o título e o manifest, o e-mail da chave de
  acesso, a agenda em iCal, o nome exibido no acesso por dispositivo e a descrição da cobrança no Asaas.

Precedente no próprio repo: a troca `@crm/*` → `@ethica/*` na origem do projeto (preâmbulo de `.specs/STATE.md`) e
a feature `english-naming`, que renomeou o código inteiro em etapas com o gate verde a cada uma.

## Princípio

As etapas são separadas pela consequência, e não pela pasta: o que o usuário lê muda sem risco; o domínio muda uma
vez só e tem efeito em quem já usa; os identificadores internos mudam sem efeito para o usuário; os recursos
externos com dado ou credencial só mudam com o OK do usuário na hora. Cada etapa é um commit atômico com
`pnpm run check` verde, e `(cd apps/web && pnpm run build)` quando o web muda.

## Etapa 0 — Spec e respostas

1. Usuário responde as perguntas da última seção.
2. `.specs/features/nome-field-desk/spec.md` com os requisitos (prefixo `NOM-`), depois `tasks.md`. O design fica
   dentro da spec: não há modelo de dados novo.

## Etapa 1 — O que o usuário lê

Sem efeito em dado nem em quem já está logado. Pode ir ao ar antes do domínio novo.

- `apps/web/src/lib/helpers/translate.helper.ts`: os textos com "Ethica" e a chave `welcome_to_ethica`, que vira uma
  chave que nomeia o texto e não a marca (regra de chave genérica do `AGENTS.md`).
- `apps/web/index.html` (`<title>`) e `apps/web/public/manifest.webmanifest` (`name`, `short_name`). O manifest
  ainda diz "gestão de perícias": corrige junto para "gestão de serviços técnicos" (AD-308).
- `apps/web/public/favicon.svg` e os ícones do manifest, se a marca nova tiver símbolo (pergunta 5).
- `apps/api/src/modules/identity/auth.service.ts`: assunto e corpo do e-mail da chave de acesso e o `rpName`.
- `apps/api/src/modules/agenda/feed.service.ts`: `PRODID` e `X-WR-CALNAME` do iCal.
- `apps/api/src/providers/asaas-client.ts`: descrição da assinatura e `User-Agent`.
- `apps/api/src/modules/documents/report.service.ts`: o texto "concluído no Ethica" gravado no prazo de entrega.
- `apps/api/src/modules/documents/documents.service.ts`: nome do arquivo da exportação (`ethica-data-<data>.zip`).
- `apps/api/src/config/env.config.ts`: padrão do `GEOCODER_USER_AGENT`, que também diz "gestao de pericias".
- Páginas públicas (`paginas-publicas`): título, descrição, sobre, segurança, termos e privacidade. Os itens do
  checklist de lançamento em `docs/roadmap.md` (meta títulos, Open Graph, favicon) passam a ser feitos já com o
  nome novo, para não serem feitos duas vezes.

Conferir depois: `git grep -n "Ethica" -- apps packages` só pode devolver comentário de código e teste; e uma
busca por "perícias" nos textos de marca.

## Etapa 2 — Troca do domínio

Feita uma vez, junto com a ida para a Hosteg se as datas baterem (AD-324), para o endereço não mudar duas vezes.
Depende do usuário: domínio registrado e DNS apontado.

O que muda de configuração (tabela de produção do `RUN_BOOK.md`):

- `CORS_ORIGIN` da API passa a ser o endereço novo do web.
- `AppOrigins` da stack do bucket (CORS dos arquivos) recebe o endereço novo antes de o web mudar.
- Endereço de retorno do Asaas e o rewrite de `/api` em `vercel.json`, se a API também ganhar endereço novo.
- `MAIL_FROM`: remetente no domínio novo, com o domínio verificado no provedor de e-mail antes da troca.

O que quebra para quem já usa, e como tratar:

- **Acesso por digital, rosto ou PIN.** O identificador do acesso é o nome do site
  (`RP_ID = new URL(env.CORS_ORIGIN).hostname` em `apps/api/src/modules/identity/auth.service.ts`). No domínio
  novo, os aparelhos já cadastrados deixam de valer: a pessoa entra pela chave enviada ao e-mail e ativa o acesso
  no aparelho de novo. A spec decide se as credenciais antigas são apagadas na virada.
- **Agenda assinada no celular ou no Google.** O link da agenda leva o endereço do site
  (`calendarFeedUrl` em `apps/web/src/query/account.ts`). Quem assinou continua lendo do endereço antigo: ou o
  antigo segue respondendo por um período, ou a pessoa assina de novo.
- **Sessão.** O cookie é do endereço antigo: todos entram de novo uma vez.
- **Links em e-mails já enviados** (convite, chave de acesso) apontam para o endereço antigo.

Proposta: manter o endereço antigo redirecionando para o novo por um período e avisar os escritórios por e-mail
antes da virada.

## Etapa 3 — Identificadores internos

Sem efeito para o usuário. É a maior em volume e a mais mecânica.

- Escopo dos pacotes: `@ethica/*` → `@fielddesk/*` nos seis `packages/*/package.json`, em todos os imports, nos
  `tsconfig`, no `vitest.config.ts`, no `Dockerfile` e no `Dockerfile.worker`; `pnpm install` para regravar o
  `pnpm-lock.yaml`. O nome do `package.json` da raiz muda junto.
- Chaves do navegador: `ethica-theme`, `ethica-theme-color` (`apps/web/index.html`, `apps/web/src/main.tsx`) e a
  versão do cache `ethica-v1` (`apps/web/public/sw.js`). A troca faz o tema escolhido voltar ao padrão uma vez em
  cada aparelho; a spec decide entre aceitar isso e ler a chave antiga uma única vez.
- Ambiente local: nome do banco `ethica` e `ethica_test` (`.env.example`, `docker-compose.yml`,
  `.github/workflows/ci.yml`, `vitest.config.ts`), nomes de container e a senha de desenvolvimento
  `ethica-dev-secret`. Quem tem banco local recria ou renomeia (como na AD-141).
- Harness: as skills `ethica-*` em `.agents/skills/` (e o symlink em `.claude/skills/`), com as citações em
  `AGENTS.md` e nos `CLAUDE.md` dos apps.
- Documentação viva: `AGENTS.md`, `PRODUCT.md`, `RUN_BOOK.md`, `docs/{architecture,glossary,partners,roadmap}.md`
  e os `feature.md`. O slug `fundacao-ethica` é identidade de feature e escopo de commits antigos: a proposta é
  mantê-lo e registrar no "Histórico" que o produto mudou de nome.

Fica de fora: as ADs já registradas, as `spec.md`, `design.md`, `tasks.md`, `validation.md` e os planos
arquivados. São registros congelados do dia em que foram escritos e continuam dizendo "Ethica".

## Etapa 4 — Recursos externos com dado ou credencial

Nada aqui muda sem o OK do usuário na hora (regra de produção do `AGENTS.md`). Todos funcionam com o nome antigo;
renomear é escolha, e a proposta é não renomear o que guarda dado.

| Recurso | Nome hoje | Renomear exige | Proposta |
| --- | --- | --- | --- |
| Bucket dos arquivos e stack na AWS | `ethica-files-…`, stack `ethica-files` | Bucket não é renomeável: seria criar outro e copiar todos os arquivos | Manter |
| Usuário e papéis de acesso ao bucket | `ethica-files-api`, `ethica-files-tenant` | Recriar e trocar as chaves em produção | Manter |
| Banco de produção | `ethica` | Copiar o banco inteiro com o sistema parado | Manter |
| Usuário do worker no banco | `ethica-worker` | Recriar e trocar a credencial | Manter |
| Serviços na Railway e projeto na Vercel | `Ethica API`, `ethica`, `ethica-api.up.railway.app`, `ethica-zeta.vercel.app` | Renomear no painel; os endereços mudam | Resolver na ida para a Hosteg (AD-324) |
| Repositório no GitHub | `Ethica` | Renomear no GitHub (o endereço antigo redireciona) e atualizar o remoto local | Renomear no fim |

O que for mantido fica anotado no `RUN_BOOK.md` como nome histórico, para ninguém estranhar depois.

## Ordem e dependências

1. Usuário: registrar `fielddesk.com.br` e responder as perguntas. Bloqueia a Etapa 2, não a 1 nem a 3.
2. Etapa 0 (spec).
3. Etapa 1, que pode ir ao ar sozinha.
4. Etapa 3, em commits por grupo (escopo dos pacotes; chaves do navegador; ambiente local; harness e docs).
5. Etapa 2, na data combinada.
6. Etapa 4, só o que o usuário aprovar.

## Perguntas em aberto para o usuário

1. O nome aparece na tela como "Field Desk", em duas palavras, ou "Fielddesk"/"FieldDesk"?
2. O sistema fica na raiz (`fielddesk.com.br`) ou num endereço próprio (`app.fielddesk.com.br`), com a raiz para
   as páginas públicas?
3. A troca do endereço acontece junto com a ida para a Hosteg ou antes, ainda na Vercel e na Railway?
4. Quem já usa o sistema hoje pode ter de ativar de novo o acesso por digital e assinar de novo a agenda. Pode ser
   assim, com aviso por e-mail, ou o endereço antigo precisa continuar funcionando por um tempo?
5. Haverá logotipo e ícone novos antes da troca dos textos, ou os textos trocam primeiro e a imagem depois?
6. O repositório no GitHub muda de nome? E o bucket, o banco e os usuários de produção podem continuar com o nome
   antigo, como proposto?
7. Qual e-mail remetente passa a valer (por exemplo `noreply@fielddesk.com.br`) e qual caixa recebe o contato e o
   relato de erro?
