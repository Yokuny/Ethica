# RUN_BOOK — subir o Field Desk localmente (Docker Compose + MongoDB Atlas Local)

Sobe mongo (Atlas Local), `api` e `web` em containers, com hot-reload do código-fonte via bind mount. Uso local/dev. O banco é **sempre o motor MongoDB Atlas** (com Atlas Search): em dev e nos testes é o container `mongodb/mongodb-atlas-local:8` do compose; em produção, um cluster hospedado (AD-059).

## Pré-requisitos

- Docker Desktop rodando, Node 24+ e pnpm 11 (`corepack enable`).
- Arquivo `.env` na raiz: `cp .env.example .env`.
- Para o Datajud (worker e busca do processo pelo número na API): `DATAJUD_API_KEY` com a chave pública vigente do CNJ (https://datajud-wiki.cnj.jus.br/api-publica/acesso), a mesma no `.env`, no serviço da API e no worker da Railway. O CNJ avisa que a chave "poderá ser alterada a qualquer momento", sem data: se o Datajud começar a responder 401, compare com a da wiki e troque nos três lugares. Sem ela, o resto do app funciona e o acompanhamento no tribunal fica desligado.

## Subir o ambiente

```bash
docker compose up --build -d
docker compose logs -f api web
```

`--build` só na primeira vez ou depois de mudar dependências (`package.json`/lockfile).

## Rodar fora do Docker (só o banco no compose)

```bash
docker compose up -d mongo
pnpm install
pnpm dev:api                             # http://localhost:18080
pnpm dev:web                             # http://localhost:15173
pnpm dev:worker                          # lembretes e e-mail; /health em http://localhost:18090
```

Os scripts da API carregam o `.env` da raiz (`--env-file-if-exists`); o web lê o mesmo arquivo via `envDir` do `vite.config.ts`. A porta do web é fixa (`strictPort`) porque o `CORS_ORIGIN` da API só aceita `http://localhost:15173`.

## Serviços

| Serviço | URL | Healthcheck |
| --- | --- | --- |
| web (Vite) | http://localhost:15173 | — |
| api | http://localhost:18080 | `curl localhost:18080/health` |
| worker (AD-267) | http://localhost:18090 | `curl localhost:18090/health` (200 com o banco conectado e o heartbeat em dia); `/metrics` para o Prometheus |
| mongo (Atlas Local) | `localhost:37017` (host) / `mongo:27017` (rede do compose) | `docker compose ps` mostra `healthy` |
| s3 (RustFS, AD-120) | `localhost:19000` (API S3) · console `http://localhost:19001` (`fielddesk` / `fielddesk-dev-secret`) | o `s3-init` termina com sucesso depois de criar o bucket `ethica` |

Worker (AD-267): fala com a API só pelo banco. Com `DATAJUD_API_KEY` no `.env`, consulta uma vez por dia, a partir das 05:00 (AD-303), os processos (TRT e TRF) dos escritórios com o plano com Automação (AD-277); com `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` (gere com `npx web-push generate-vapid-keys`; a API usa só a pública), manda o resumo do dia por push aos aparelhos ligados em Conta → Notificações — o push só funciona no build de produção, onde o service worker roda (AD-280). De hora em hora cria os avisos de vencimento financeiro e, a partir das 07:00 de São Paulo, manda o e-mail do dia a quem ainda não recebeu (trava `NotificationDelivery`, uma por pessoa e dia). Em dev, `MAIL_PROVIDER=log` deixa o e-mail só no log. A fila é a collection `workerjobs`; um job preso volta sozinho quando o lease vence.

PDFs (AD-119) usam o Chromium instalado na imagem `Dockerfile.dev` (`CHROMIUM_PATH`). Fora do Docker, aponte `CHROMIUM_PATH` para um Chrome/Chromium local e suba o `s3` com `docker compose up -d s3 s3-init` para enviar o logo (sem `S3_BUCKET` o logo fica desligado e os PDFs saem sem ele).

Campo (AD-128, AD-131): o mapa geocodifica pelo Nominatim público (`GEOCODER_URL`, `GEOCODER_USER_AGENT`) e desenha a rota pelo OSRM público, os dois a partir da rede do container e do navegador. O app só recarrega sem conexão no build de produção, porque o service worker não roda no dev server. O `.env` local tem `NODE_ENV=development`, que o Vite aplica ao build; para testar o PWA, use `NODE_ENV=production pnpm --filter web run build` e `pnpm --filter web exec vite preview`.

## Dados de demonstração

```bash
pnpm --filter api run seed:demo
# ou: docker compose exec api /app/node_modules/.bin/tsx scripts/seed-demo.ts
```

Cria o tenant **Perícias Demo** com perícias em várias etapas, agenda, seis meses de lançamentos (datas relativas a hoje). Logins sem senha (AD-155): `admin@pericias.example.com`, `manager@pericias.example.com`, `operator@pericias.example.com`. Em `http://localhost:15173/auth`, informe o e-mail; com `MAIL_PROVIDER=log` o código de 6 dígitos e o link saem no log da API (`docker compose logs api | grep mail.log_send`). Rodar de novo apaga e recria só esse tenant.

### Volume para conferência visual

```bash
pnpm --filter api run seed:volume <e-mail do login>
```

Enche o escritório de um login que já existe com dados para conferir as telas: 80 serviços (perícias trabalhistas, cíveis e federais, assistências técnicas e tipos do escritório, em fases e status variados, um quarto deles só com os campos obrigatórios para mostrar o "Não preenchido"), partes, advogados, varas, prazos e alertas, 70 compromissos na agenda (alguns hoje, para a rota do campo), 14 meses de lançamentos e laudos. As OS continuam a sequência do escritório. Só acrescenta: cada execução cria registros novos e nada é apagado. Recusa rodar com `NODE_ENV=production`.

```bash
pnpm --filter api run seed:templates <e-mail do login>
```

Enche a biblioteca do escritório com 19 modelos: uma cópia de cada modelo padrão e modelos de laudo e de parecer em todas as áreas (trabalhista, cível, federal, assistência técnica, os tipos próprios `Parceria`, `Vistoria cautelar`, `Laudo de avaliação` e `Consultoria`, e sem área), alguns com diagramação própria. Também só acrescenta e recusa rodar em produção.

## Conta de teste em tela

**Conta em uso para conferir as telas: `felipe.vni@hotmail.com`** (escritório com volume de dados no banco local). Em `http://localhost:15173/auth`, informe o e-mail; o código de 6 dígitos sai no log da API (`mail.log_send`, com `MAIL_PROVIDER=log`) e, confirmado, a tela pede a passkey do aparelho (AD-220). Para conferência automática com o Playwright, o Chromium cria a passkey com o autenticador virtual (CDP `WebAuthn.addVirtualAuthenticator`) e o script guarda o `storageState`; use sempre o mesmo `userAgent`, porque a sessão é presa ao aparelho e um `User-Agent` diferente derruba todas as sessões do usuário. **Atenção:** cada conta tem uma passkey de computador e uma de celular (APA-05, `apps/api/src/modules/identity/auth.service.ts`); a passkey virtual do Playwright, criada com um `userAgent` de computador, **substitui a passkey do seu computador e encerra as sessões dele** — depois de usar o Playwright, entre de novo pelo e-mail no seu navegador (o que, por sua vez, derruba a sessão do Playwright). Para conferir sem perder a sua sessão, use outra conta de teste. O mesmo vale para o navegador do app de agente: emular celular troca o `User-Agent` e encerra as sessões da conta que estava logada; confira o layout de celular só estreitando a janela.

Conta antiga, ainda válida:

Conta criada pelo cadastro aberto em 2026-11-04 para testar o sistema pela tela, sem os dados do `seed:demo`. Vive só no banco local (`fielddesk` em `localhost:37017`); `docker compose down -v` a apaga e basta refazer o cadastro com os mesmos dados.

| Campo | Valor |
| --- | --- |
| E-mail (login) | `a@a.com` |
| Nome | Perita Teste |
| Escritório | Escritório Teste |
| CNPJ | `98765432000198` (fictício, dígitos válidos) |
| Papel | admin |

O escritório tem os mesmos dados de demonstração do `seed:demo` (seis serviços em fases diferentes, prazos, agenda com vistorias hoje, lançamentos de seis meses, um laudo em rascunho; as oportunidades da época saíram com a Prospecção, AD-281), gerados em 2026-11-04 com datas relativas àquele dia.

Não há senha (AD-155): em `http://localhost:15173/auth`, informe o e-mail e use o código de 6 dígitos que sai no log da API (`mail.log_send`, com `MAIL_PROVIDER=log`). A sessão dura 30 dias.

## Primeiro acesso (tenant real)

O caminho normal é o **cadastro aberto** (AD-155): a pessoa informa um e-mail novo em `/auth`, confirma com a chave enviada e cria o próprio escritório (vira admin). O roteiro abaixo é o da plataforma, para criar um escritório e convidar o admin dele.

1. Seed do admin de plataforma (idempotente): `pnpm --filter api run seed:platform-admin` → `admin@platform.local` (sem senha).
2. Login e cookie — pedir a chave e confirmar com o código que sai no e-mail (ou no log com `MAIL_PROVIDER=log`):
   ```bash
   curl -X POST http://localhost:18080/auth/access-key \
     -H 'Content-Type: application/json' -d '{"email":"admin@platform.local"}'
   curl -c /tmp/fielddesk.cookies -X POST http://localhost:18080/auth/access-key/verify \
     -H 'Content-Type: application/json' -d '{"email":"admin@platform.local","code":"<CÓDIGO>"}'
   ```
3. Criar o tenant (`document` = CNPJ com 14 dígitos, único):
   ```bash
   curl -b /tmp/fielddesk.cookies -X POST http://localhost:18080/platform/tenants \
     -H 'Content-Type: application/json' -d '{"name":"Perícias Silva","document":"11222333000181"}'
   ```
4. Convidar o admin do tenant:
   ```bash
   curl -b /tmp/fielddesk.cookies -X POST http://localhost:18080/platform/tenants/<TENANT_ID>/invites \
     -H 'Content-Type: application/json' -d '{"email":"voce@teste.local","role":"admin"}'
   ```
5. O link do convite sai no log (`MAIL_PROVIDER=log`): `grep mail.log_send` na saída da API → abra `http://localhost:15173/invite?token=...`.

## Banco de dados

**Regra única:** o banco de testes é o banco da `MONGODB_URI` com sufixo `_test`, no mesmo servidor (`.../fielddesk` → `.../fielddesk_test`, AD-065).

| Ambiente | Servidor | Banco |
| --- | --- | --- |
| Dev local | serviço `mongo` do compose, `localhost:37017` | `fielddesk` |
| Testes (local e CI) | o mesmo servidor do dev | `fielddesk_test` |
| Produção | cluster hospedado no MongoDB Atlas (`mongodb+srv://...`) | `ethica` |

- Índices do Atlas Search (busca de serviços e de partes) não são índices Mongoose: a API cria ou atualiza os dois a cada subida, em segundo plano (AD-191). Logo após subir o container o `mongot` pode levar alguns segundos: se o log mostrar `search_indexes.failed` com `SearchIndexManagementHostUnreachable`, reinicie a API.
- `docker compose down -v` apaga o banco local.

### Testes

```bash
docker compose up -d mongo     # integration/e2e precisam do banco
pnpm vitest run                # tudo
pnpm vitest run --project unit --project structural   # sem banco
pnpm run check                 # gate do CI: tsc + biome + vitest
pnpm docs:check                # gateway de documentação em dia
```

- O nome do banco de testes contém `test`; a suíte recusa a URI do app e recusa apagar banco sem `test` no nome.
- `integration` e `e2e` rodam em sequência no mesmo banco: não rode duas suítes ao mesmo tempo.

## Arquivos em produção (S3, AD-202, AD-339)

Infra em `infra/aws/file-storage.yml`, stack `ethica-files` em **sa-east-1** na conta pessoal do usuário (838329745472): bucket privado `ethica-files-838329745472`, usuário `ethica-files-api` sem acesso direto e papel `ethica-files-tenant`, que a API assume por escritório com a etiqueta `tenantId` e só alcança `tenants/<tenantId>/`. Todos os nomes saem do nome da stack. O modelo recusa outra região (toda a infra fica em São Paulo, AD-339).

- Login de administrador na CLI: `aws login --profile yokuny` (conta 838329745472, região padrão sa-east-1). Os projetos do `settings.aws.com` não servem para o Field Desk: só oferecem us-east-2, eu-north-1 e ap-southeast-2 (AD-339). Conferir antes de qualquer comando: `aws sts get-caller-identity --profile yokuny --query Account --output text`.
- Publicar ou atualizar a infra: `aws cloudformation deploy --stack-name ethica-files --template-file infra/aws/file-storage.yml --capabilities CAPABILITY_NAMED_IAM --region sa-east-1 --profile yokuny --parameter-overrides AppOrigins=https://ethica-zeta.vercel.app`. Para revisar antes, `create-change-set` + `describe-change-set`.
- Variáveis do serviço da API na Railway (o worker não usa o bucket): `S3_REGION=sa-east-1`, `S3_BUCKET` (saída `BucketName`), `S3_ROLE_ARN` (saída `TenantRoleArn`), `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` (chave de `ethica-files-api`). Sem `S3_ENDPOINT`. Sem `S3_BUCKET` o envio fica desligado. As mesmas no `.env.prod.local`.
- Trocar a chave: `aws iam create-access-key --user-name ethica-files-api`, atualizar as duas variáveis, publicar e só então `aws iam delete-access-key` da antiga. O usuário aceita no máximo duas chaves.
- Conferir uso: `aws iam list-access-keys --user-name ethica-files-api` e `aws iam get-access-key-last-used --access-key-id <id>`.
- Dev e testes não assumem papel: sem `S3_ROLE_ARN`, a API usa a chave do RustFS direto.
- O navegador envia e baixa os arquivos direto do bucket por link assinado de 15 minutos (AD-334), então o bucket precisa de CORS para a origem do app: parâmetro `AppOrigins` da stack (`--parameter-overrides AppOrigins=https://<origem>`; vazio = sem CORS, e o envio direto não funciona). Local, o `s3-init` do compose já aplica o CORS para `http://localhost:15173` e `http://localhost:15174`.
- Para conferir no navegador contra o RustFS: `api-s3` + `web-s3` do `.claude/launch.json` (web em `http://localhost:15174`).

## Trocar o nome do produto na infra

O produto se chamava "Ethica" e passou a Field Desk (AD-361, AD-362). O repositório já foi trocado; os recursos abaixo ainda têm o nome antigo até a operação nos provedores, descrita passo a passo em `docs/features/nome-field-desk/infra.md`. Esta tabela é o retrato de hoje e sai quando a troca terminar:

| Onde | Hoje | Como trocar |
| --- | --- | --- |
| AWS (conta 838329745472, sa-east-1) | stack `ethica-files` → bucket `ethica-files-838329745472`, usuário `ethica-files-api`, papel `ethica-files-tenant` | Publicar o mesmo modelo com outra `--stack-name` (ex.: `<nome>-files`), copiar os objetos com o tipo original (`aws s3 sync s3://<antigo> s3://<novo>` mantém o `Content-Type` dentro da mesma conta), criar a chave do usuário novo, trocar as cinco `S3_*` na Railway e no `.env.prod.local`, conferir e só então esvaziar o bucket antigo (versões incluídas, `DeletionPolicy: Retain`) e apagar a stack antiga. O banco guarda só o caminho (`tenants/<tenantId>/…`), sem o nome do bucket. |
| CORS do bucket | `AppOrigins=https://ethica-zeta.vercel.app` | Domínio novo do web entra no `AppOrigins` (atualizar a stack) antes de o web mudar de endereço. |
| Railway | serviços `Ethica API` e `worker`, domínio `ethica-api.up.railway.app` | Domínio novo da API → `vercel.json` (rewrite de `/api`). |
| Vercel | projeto `ethica`, domínio `ethica-zeta.vercel.app` | Domínio novo → `CORS_ORIGIN` da API, `AppOrigins` do bucket e retorno do Asaas (`/billing`). |
| Atlas | cluster em `SA_EAST_1`, banco `ethica`, usuário e papel `ethica-worker` | Nome do banco está na `MONGODB_URI`; trocar é copiar o banco para `fielddesk` e recriar o usuário e o papel (AD-362). |

## Comandos úteis

```bash
docker compose ps
docker compose restart api
docker compose down          # os dados ficam no volume mongo-atlas-data
```

## Limitações conhecidas

- `/auth/signin` tem rate limit de 5 tentativas/15 min por e-mail+IP; a busca no Datajud, 60/15 min por tenant+IP.
- As imagens públicas do MinIO saíram do Docker Hub; o storage local é o RustFS (S3 compatível). Em produção, o S3 da AWS (seção "Arquivos em produção").
- A consulta ao Datajud segue a documentação pública; validar com a chave real (AD-105).
