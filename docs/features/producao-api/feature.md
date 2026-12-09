---
feature: Imagem de produção da API e arquivos por perícia
slug: producao-api
descricao: API na Railway (Dockerfile com Chromium), web na Vercel e arquivos no S3 em pastas por escritório e por serviço
data: 2026-12-04
status: parcial
areas: [apps/api, apps/web, infra]
decisoes: [AD-119, AD-120, AD-129, AD-146, AD-153, AD-202, AD-339, AD-340]
spec: [.specs/features/producao-api]
---

# Imagem de produção da API e arquivos por perícia

**Status**: parcial · **Atualizado**: 2026-12-03 · **Áreas**: `apps/api`, `apps/web`, `infra`

> Documento vivo. Hospedagem feita (PRD-02, AD-153); pastas por serviço (PRD-01) feitas com as respostas da perita
> (AD-340, `.specs/features/producao-api/design.md`).
> Correlação com o git: `git log --oneline -i --grep='producao-api'`.

## O que foi feito

- Imagem de produção da API em `Dockerfile` (Node 24, Chromium, só a API e os pacotes de que ela depende, usuário sem root), publicada na Railway, com o Dockerfile e o health check em `/health` configurados em Settings do serviço.
- Web na Vercel por `vercel.json`: volta para `index.html` em qualquer rota e repassa `/api/*` para a API da Railway, em `api.fielddesk.com.br` (cookie de sessão do mesmo site, AD-153).
- Pastas por serviço (PRD-01, AD-340): tudo o que é de um serviço fica em `tenants/<t>/cases/<caseId>/` (anexos, vistoria, fotos do laudo, PDF anexado) e o do escritório em `tenants/<t>/office/` (logos). Excluir o serviço apaga a pasta inteira e as vistorias dos compromissos dele (o compromisso fica, sem o serviço); a tela mostra antes anexos, laudos, vistorias e fotos e pede "estou ciente". Vistoria só em compromisso com serviço; trocar o serviço do compromisso leva as mídias para a pasta do novo.
- Bucket S3 de produção em sa-east-1, na conta pessoal do usuário, com acesso separado por escritório garantido pela AWS (AD-202, AD-339): `infra/aws/file-storage.yml`, publicado como stack `fielddesk-files`. Com `S3_ROLE_ARN`, `apps/api/src/providers/file-storage.ts` tira o escritório da chave (`tenants/<tenantId>/…`) e usa uma sessão do papel por escritório; chave fora desse formato é recusada. Passo a passo em `RUN_BOOK.md` ("Arquivos em produção").

## Por que

Só existe a imagem de desenvolvimento, e as pastas do storage são por tipo de arquivo, não por perícia. A AD-146 organiza as chaves em tenants/<tenantId>/cases/<caseId>/… e a troca para o S3 de produção fica só nas variáveis S3_*.

## Como

- `Dockerfile` instala com `pnpm install --filter api... --filter fielddesk` e sobe `tsx src/server.ts`; variável obrigatória ausente derruba a subida com a lista no log (`apps/api/src/config/env.config.ts`).
- `VITE_API_URL=/api` na Vercel; `CORS_ORIGIN` na Railway é o endereço da Vercel (também usado nos links dos e-mails).
- Chaves montadas no módulo dono: `attachmentKey` em `apps/api/src/modules/case/case.service.ts`, `mediaKey`/`caseFolder` em `apps/api/src/modules/agenda/inspection.service.ts`, `mediaKey`/`attachedKey` em `apps/api/src/modules/documents/report.service.ts`, logos em `identity/office.service.ts` e `documents/signatory.service.ts`.
- `removeFolder` e `move` em `apps/api/src/providers/file-storage.ts` (e no bucket em memória dos testes). `caseService.deleteCase` apaga a pasta; os assinantes de `case:deleted` em `documents` e `agenda` (`inspectionService.deleteByCase`) só devolvem a cota dos próprios registros.
- `PATCH /agenda/:id` passa por `inspectionService.updateAppointment`, que move as mídias quando o serviço muda. Limite aceito: se a cópia falhar no meio, repetir o pedido não termina (o serviço já é o novo); mídia confirmada durante a troca fica na pasta do anterior, com a chave certa no registro.
- Web: `apps/web/src/routes/_private/expert-cases/details/@components/remove-case-dialog.tsx`; o registro da vistoria sem serviço mostra `inspection_requires_case`; o link do laudo anexado leva `caseId` (`apps/web/src/query/report.ts`).

## Como testar

- Imagem: `docker build -t fielddesk-api-prod .` e `docker run` com `PORT`, `MONGODB_URI`, `SESSION_JWT_SECRET` e `CORS_ORIGIN`; `/health`, login do seed e PDF de um laudo.
- Pastas por serviço: e2e de `inspection.router` (vistoria sem serviço recusada, troca de serviço move o arquivo, exclusão do serviço leva pasta, vistoria e cota) e de `report.router`; `removeFolder` e `move` conferidos contra o RustFS local em 2026-12-03.
- Infra do bucket e troca do nome provisório: `RUN_BOOK.md` ("Arquivos em produção" e "Trocar o nome do produto na infra"). Isolamento conferido em 2026-11-09 com chave temporária (apagada depois): o usuário sozinho não acessa o bucket; sessão sem etiqueta ou com etiqueta extra é recusada; a sessão do escritório `t1` grava, lê, lista e apaga em `tenants/t1/` e é barrada em `tenants/t2/`, `tenants/t1x/` e na listagem do bucket inteiro; sem credencial, o arquivo não abre.

## Pendências

- [x] Perguntas confirmadas com a perita (2026-12-03), `design.md`, `tasks.md` e implementação (AD-340).
- [x] 7 arquivos de produção movidos para as chaves novas (2026-12-04, T7, com OK do usuário).
- [x] Conferido no navegador local contra o RustFS (`.specs/features/producao-api/validation.md`).
- [x] Railway, Vercel e Atlas no ar; o repasse `/api` do `vercel.json` chega à API da Railway (conferido em 2026-12-03).
- [x] Envio ligado na Railway com o bucket de sa-east-1 e chave nova (2026-12-03, AD-339); logo, anexo e fotos da vistoria conferidos em produção.

## Histórico

- 2026-12-08 — A API ganhou usuário de banco próprio, `fielddesk-api`, com `readWrite` só no banco `fielddesk` (conferido: cria collection, índice e índice de busca), no lugar do administrador do cluster. O deploy de 2026-12-07 tinha falhado porque a `MONGODB_URI` da API ficou com um usuário sem permissão de criar collections; o de 2026-12-08 12:48 UTC subiu. Qual usuário a API usa não tem conferência por fora (o cluster gratuito não lista as conexões por usuário). Cadeia no `.env.prod.local` como `PROD_API_MONGODB_URI`.
- 2026-12-04 — Conferido em produção no Chrome do usuário (Claude in Chrome): fotos do `002-2026-ETH` no painel do serviço e no registro da vistoria, fotos e assinatura dentro do PDF do termo e logo na tela do Escritório, todos lidos das chaves novas.
- 2026-12-04 — Conferência em produção pelo painel de navegador do app não deu: os dados do serviço `002-2026-ETH` carregaram, mas cada `<img>` das fotos respondeu `invalid_session` e as sessões do usuário sumiram do banco (o painel manda as imagens com outro aparelho, e o `device_mismatch` revoga todas). As fotos e o logo ficam para conferir no navegador do usuário.
- 2026-12-04 — Com OK do usuário, os 7 arquivos de produção do escritório ETHICA (6 fotos da vistoria do `002-2026-ETH` e o logo) foram copiados para as pastas novas pela chave da API sob o papel do escritório, conferidos (tamanho, tipo e ETag), atualizados no banco e apagados da chave antiga. Antes, cópia, listagem e exclusão em lote conferidas sob o papel num escritório fictício (`tenants/check340/`, apagado; as versões somem em 14 dias).
- 2026-12-03 — Pastas por serviço (PRD-01, AD-340), com as respostas da perita às cinco perguntas: chaves novas, exclusão da pasta inteira com a vistoria, diálogo com o que sai e "estou ciente", vistoria só com serviço, mídias acompanham a troca de serviço, link do laudo anexado com o serviço. Divergências da spec: as subpastas ganham `attachments/` e os logos vão para `office/`; os arquivos já gravados em produção são movidos à mão (a spec deixava migração fora de escopo). O `storage` saiu do payload do `case:deleted` (parte da AD-332).
- 2026-12-03 — Bucket migrado para sa-east-1 na conta pessoal do usuário (AD-339): o projeto da AWS de us-east-2 só oferece três regiões fora do Brasil. Stack `ethica-files` nova, 7 arquivos copiados com o tipo original e conferidos byte a byte, variáveis `S3_*` trocadas na Railway. O isolamento conferido em 2026-11-09 vale para o mesmo modelo.
- 2026-12-02 — Bucket: versões apagadas em 14 dias e parâmetro `AppOrigins` (CORS) no `infra/aws/file-storage.yml`, a aplicar na AWS; arquivos direto no bucket por link assinado planejados em `arquivos-s3` (AD-334, AD-335).
- 2026-11-22 — A configuração da Railway (Dockerfile, healthcheck `/health`, reinício em falha, 1 réplica) passou do `railway.json` para Settings do serviço, porque o config-as-code deixa de valer em 01/12/2026; o arquivo saiu do repositório.
- 2026-11-09 — Provider assume o papel por escritório quando há `S3_ROLE_ARN` (`@aws-sdk/credential-providers`); conferido contra o bucket real (gravar, ler e apagar em `tenants/live-check/`). Railway já tem `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` e `S3_ROLE_ARN`; falta `S3_BUCKET`. Plano: `.specs/features/producao-api/plans/2026-11-09-s3-acesso-por-escritorio.md`.
- 2026-11-09 — Bucket `ethica-files-677296948879`, usuário `ethica-files-api` e papel `ethica-files-tenant` criados na AWS (us-east-2) por `infra/aws/file-storage.yml` (AD-202). Divergência da AD-146: a troca para o S3 deixa de ser só configuração, porque o acesso por escritório passa pela AWS.

- 2026-11-02 — SMTP passa a ser obrigatório em produção (AD-156): com o acesso só por e-mail (`docs/features/acesso-email/feature.md`), a API não sobe sem `MAIL_PROVIDER=nodemailer`, `SMTP_HOST` e `SMTP_FROM`. Divergência da spec, que tratava o SMTP como opcional.
- 2026-11-01 — Spec criada (`.specs/features/producao-api/spec.md`).
- 2026-11-02 — `/metrics` deixa de existir em produção (`apps/api/src/app.ts`): a API é pública e nada coleta as métricas lá; em dev e nos testes continua.
- 2026-11-02 — A API lê a porta de `PORT` (Railway) antes de `API_PORT` em `apps/api/src/config/env.config.ts`, qualquer que seja o comando de início; o `Dockerfile` volta a chamar o `tsx` direto.
- 2026-11-02 — `vercel.json` sai de `apps/web` para a raiz (com o comando de montagem do web), porque o projeto da Vercel monta a partir da raiz do repositório; a AD-153 cita o caminho antigo.
- 2026-11-01 — A imagem passa a escutar na `PORT` injetada pela Railway (sem configurar `API_PORT`); `MONGODB_URI` do Atlas precisa do nome do banco.
- 2026-11-01 — Hospedagem Railway + Vercel (AD-153). Divergência da spec: a imagem roda `tsx` em vez de compilar com `tsc` em multi-stage, e a hospedagem, que estava fora de escopo, foi decidida.

## Referências

- Spec (congelada): `.specs/features/producao-api/`
- 2026-11-11 — Produção aceita o Resend como provedor de e-mail (AD-219): `MAIL_PROVIDER=resend` + `RESEND_API_KEY` + `MAIL_FROM` (ou SMTP com `SMTP_HOST` + `MAIL_FROM`).
