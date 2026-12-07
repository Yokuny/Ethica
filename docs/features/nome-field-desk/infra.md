# Troca do nome nos provedores: prompts de operação

Parte da feature `nome-field-desk` (AD-361, AD-362). O repositório já diz "Field Desk" em tudo que ele nomeia
sozinho. Falta renomear os recursos de produção, que ainda têm o nome antigo, e depois apontar o repositório
para os nomes novos (segundo envio, tasks T6 a T8 de `.specs/features/nome-field-desk/tasks.md`).

Cada bloco abaixo é um prompt pronto para o agente do navegador, um por provedor. Regras que valem para todos:

- Seguir a ordem dos passos. Apagar o recurso antigo é sempre o último passo e só depois da conferência.
- Não copiar valor de senha, chave ou token para a conversa. Chave nova vai direto do painel do provedor para
  o campo de variável da Railway.
- No fim, devolver só a lista "Devolver" do bloco: nomes e endereços, nunca segredos.

Endereços (AD-363, confirmados pelo usuário em 2026-12-07): sistema em `https://app.fielddesk.com.br`, API em
`https://api.fielddesk.com.br` e raiz `fielddesk.com.br` para o site de divulgação (`apps/site`, ainda a
criar); até lá a raiz redireciona para o sistema. O navegador fala só com o endereço do web, que repassa `/api`
para a API. O remetente `noreply@fielddesk.com.br` é escolha do agente, ainda a confirmar.

## Ordem geral

| # | Onde | Quem | Depende de |
| --- | --- | --- | --- |
| 1 | registro.br: registrar `fielddesk.com.br` | Feito pelo usuário em 2026-12-07 | nada |
| 2 | Resend: domínio de envio | Feito em 2026-12-07 | 1 |
| 3 | Vercel: projeto e domínio | Feito em 2026-12-07 | 1 |
| 4 | AWS: stack e bucket novos | Feito em 2026-12-07 | 3 (endereço do web) |
| 5 | MongoDB Atlas: usuário e papel do banco novo | Agente do navegador | nada |
| 6 | Cópia do banco `ethica` para `fielddesk` | Linha de comando, com o OK do usuário | 5 |
| 7 | Railway: nomes, endereço e variáveis | Agente do navegador | 2, 3, 4, 6 |
| 8 | Asaas: endereço do aviso de pagamento | Agente do navegador | 7 |
| 9 | Segundo envio do repositório | Agente de código | 7 |
| 10 | Apagar os recursos antigos | Cada um no seu provedor, com confirmação | 9 conferido |

O repositório no GitHub já foi renomeado para `FieldDesk` pelo agente de código, fora desta lista.

## 1. registro.br (usuário)

Feito em 2026-12-07: `fielddesk.com.br` registrado pelo usuário, com o DNS do próprio registro.br. Os
registros que os passos 2 e 3 pedem entram em DNS > Configurar endereçamento > **Modo avançado**, que aceita
registros avulsos (CNAME, TXT, MX). Os campos simples "Endereço do site" e "Servidor de e-mail" ficam vazios:
eles criam um apontamento só e não servem para `app.fielddesk.com.br` nem para a verificação do Resend.

Estado em 2026-12-07, conferido por consulta pública de DNS: a zona está no Modo avançado, delegada a
`b.sec.dns.br` e `c.sec.dns.br`, com os registros do Resend (`resend._domainkey`, `send`, `rsend`) e o `app`
da Vercel. A raiz `fielddesk.com.br` não aponta para nada. A primeira ativação do Modo avançado levou cerca de
2 horas para responder; registro novo (o `api` do passo 7) entra direto, sem voltar ao modo básico.

Resultado dos passos 2 e 3: domínio `fielddesk.com.br` verificado no Resend, na região de São Paulo, só para
envio (sem recebimento nem medição de abertura e clique); projeto `fielddesk` na Vercel respondendo em
`https://app.fielddesk.com.br` com certificado, e `/api/health` respondendo por ele. Entrar por esse endereço
só funciona depois do passo 7 (`CORS_ORIGIN`). O relatório não trouxe o endereço `.vercel.app` novo nem o
estado da ligação com o repositório.

## 2. Resend

```
Você está operando o painel do Resend (resend.com) na conta já logada.

Objetivo: preparar o envio de e-mail pelo domínio fielddesk.com.br.

Passos:
1. Em Domains, adicione o domínio fielddesk.com.br, na região mais próxima do Brasil que o painel oferecer.
2. Copie a lista de registros de DNS que o Resend pede (tipo, nome e valor de cada um).
3. Abra o painel de DNS do domínio fielddesk.com.br (registro.br, já logado) e crie exatamente esses registros.
4. Volte ao Resend e peça a verificação. Espere o estado "Verified".
5. Não crie chave de API nova: a chave atual continua valendo. Não apague o domínio antigo.

Não mostre nem copie nenhuma chave de API.

Devolver:
- estado do domínio fielddesk.com.br no Resend;
- a lista dos registros de DNS criados (tipo e nome, sem necessidade do valor);
- qualquer registro que o painel de DNS tenha recusado.
```

## 3. Vercel

```
Você está operando o painel da Vercel (vercel.com) na conta já logada.

Situação atual: existe um projeto chamado "ethica", publicado em ethica-zeta.vercel.app, ligado a um
repositório do GitHub.

Objetivo: o projeto passa a se chamar "fielddesk" e a responder em app.fielddesk.com.br.

Passos:
1. Em Settings > General do projeto "ethica", troque o nome do projeto para "fielddesk".
2. Em Settings > Domains, adicione o domínio app.fielddesk.com.br.
3. Copie o registro de DNS que a Vercel pede para esse domínio e crie-o no painel de DNS de fielddesk.com.br
   (registro.br, já logado).
4. Espere a Vercel mostrar o domínio como válido, com certificado emitido.
5. Anote o endereço .vercel.app que o projeto passou a ter depois da troca de nome.
6. Não remova o domínio ethica-zeta.vercel.app nem altere variáveis de ambiente.
7. Em Settings > Git, confira se o repositório ligado continua conectado (o repositório foi renomeado no
   GitHub; a ligação costuma acompanhar sozinha).

Devolver:
- nome final do projeto;
- o endereço .vercel.app novo;
- se app.fielddesk.com.br está válido e com certificado;
- se a ligação com o repositório está ativa.
```

## 4. AWS: stack e bucket novos (linha de comando)

Feito em 2026-12-07, com o OK do usuário: stack `fielddesk-files` criada em `sa-east-1` com
`AppOrigins=https://app.fielddesk.com.br`, os 7 arquivos copiados (listagem dos dois buckets idêntica em nome,
tamanho e ETag) e a chave do usuário `fielddesk-files-api` criada e gravada direto no `.env.prod.local`, que
passou a apontar para o bucket e o papel novos. A chave antiga saiu desse arquivo e segue só na Railway até o
passo 7. A cópia levou só a versão atual de cada arquivo. O usuário já autorizou apagar a stack antiga; ela
fica até a Railway trocar de bucket, para o que os testadores enviarem nesse intervalo não se perder, e antes
de apagar roda-se o `aws s3 sync` de novo. A AWS CLI foi instalada na máquina do usuário (`brew install awscli`).

O bucket não tem renomeação: é um bucket novo, cópia dos arquivos e exclusão do antigo. Todos os nomes saem do
nome da stack (`infra/aws/file-storage.yml`), então a stack nova `fielddesk-files` cria o bucket
`fielddesk-files-838329745472`, o usuário `fielddesk-files-api` e o papel `fielddesk-files-tenant`. Exige o
login de administrador (`aws login --profile yokuny`); a chave `ethica-files-api` do `.env.prod.local` não tem
essa permissão. O agente de código roda estes comandos quando o usuário der o OK na hora.

```bash
aws sts get-caller-identity --profile yokuny --query Account --output text
```

```bash
aws cloudformation deploy --stack-name fielddesk-files --template-file infra/aws/file-storage.yml --capabilities CAPABILITY_NAMED_IAM --region sa-east-1 --profile yokuny --parameter-overrides AppOrigins=https://app.fielddesk.com.br
```

```bash
aws s3 sync s3://ethica-files-838329745472 s3://fielddesk-files-838329745472 --region sa-east-1 --profile yokuny
```

Depois: conferir a contagem de objetos nos dois buckets, e criar a chave do usuário novo
(`aws iam create-access-key --user-name fielddesk-files-api`), que vai direto para a Railway no passo 7. As
saídas `BucketName` e `TenantRoleArn` da stack nova são os valores de `S3_BUCKET` e `S3_ROLE_ARN`.

Por último, só depois do passo 9 conferido e com confirmação do usuário na hora: esvaziar o bucket antigo com
as versões e apagar a stack `ethica-files`. Essa exclusão não tem volta.

## 5. MongoDB Atlas: acesso ao banco novo

```
Você está operando o painel do MongoDB Atlas (cloud.mongodb.com) na conta já logada, no projeto e cluster de
produção (região SA_EAST_1).

Situação atual: o banco de produção se chama "ethica". Existe um papel personalizado chamado "ethica-worker"
e um usuário de banco "ethica-worker" que usa esse papel, com permissões limitadas a collections do banco
"ethica".

Objetivo: deixar pronto o acesso equivalente para um banco novo chamado "fielddesk". O banco em si é criado
depois, por cópia, fora do painel.

Passos:
1. Em Database Access > Custom Roles, abra o papel "ethica-worker" e anote todas as ações e as collections em
   que cada uma vale.
2. Crie um papel personalizado "fielddesk-worker" com exatamente as mesmas ações e collections, trocando só o
   nome do banco de "ethica" para "fielddesk".
3. Crie um usuário de banco "fielddesk-worker" com o papel "fielddesk-worker" e senha gerada pelo painel.
   Não mostre a senha na conversa: o usuário vai copiá-la direto do painel para onde ela é usada.
4. Não altere nem apague o papel e o usuário "ethica-worker".
5. Liste os usuários de banco que existem e o papel de cada um (só nomes).

Devolver:
- a lista de ações e collections do papel "fielddesk-worker" criado;
- os nomes dos usuários de banco e seus papéis;
- o nome do cluster.
```

## 6. Cópia do banco (linha de comando)

O Atlas não renomeia banco. A cópia grava em produção, então o agente de código só a roda com o OK do usuário
na hora, com a `PROD_ADMIN_MONGODB_URI` do `.env.prod.local` lida sem imprimir o valor:

1. `mongodump` do banco `ethica` para uma pasta fora do repositório.
2. `mongorestore` com `--nsFrom 'ethica.*' --nsTo 'fielddesk.*'`.
3. Conferir a contagem de documentos de cada collection nos dois bancos.
4. Criar os índices de busca no banco novo (`scripts/provision-search-indexes.ts` apontado para ele): índice de
   busca não vem na cópia.
5. A `MONGODB_URI` passa a terminar em `/fielddesk` em quatro lugares: serviço da API e serviço do worker na
   Railway (passo 7), `.env.djen.local` e `.env.prod.local` na máquina do usuário.

Entre a cópia e a troca das variáveis ninguém deve gravar no banco antigo: com só testadores, basta avisar.
O banco `ethica` só é apagado no passo 10.

## 7. Railway

```
Você está operando o painel da Railway (railway.app) na conta já logada, no projeto de produção que tem dois
serviços: "Ethica API" e "worker". O endereço público da API hoje é ethica-api.up.railway.app.

Objetivo: trocar os nomes e o endereço para Field Desk e apontar os serviços para os recursos novos.

Passos:
1. Renomeie o projeto para "Field Desk" e o serviço "Ethica API" para "Field Desk API". O serviço "worker"
   mantém o nome.
2. No serviço da API, em Settings > Networking, adicione o domínio próprio api.fielddesk.com.br. Copie os
   registros de DNS que a Railway pede. Abra o painel do registro.br (já logado), entre no domínio
   fielddesk.com.br, vá em DNS > Configurar endereçamento > Modo avançado e crie esses registros. Volte à
   Railway e espere o domínio aparecer como válido, com certificado. Não remova nem altere o endereço gerado
   ethica-api.up.railway.app.
3. No serviço da API, em Variables, altere:
   - CORS_ORIGIN = https://app.fielddesk.com.br
   - ASAAS_RETURN_URL = https://app.fielddesk.com.br/billing
   - MAIL_FROM = Field Desk <noreply@fielddesk.com.br>
   - S3_BUCKET = fielddesk-files-838329745472
   - S3_ROLE_ARN = (valor informado pelo usuário, saída TenantRoleArn da stack nova)
   - S3_ACCESS_KEY_ID e S3_SECRET_ACCESS_KEY = o usuário cola direto no campo; não leia nem repita o valor
   - MONGODB_URI = o usuário ajusta direto no campo, trocando só o nome do banco no fim do endereço de
     "ethica" para "fielddesk"; não leia nem repita o valor
4. No serviço "worker", em Variables, altere:
   - APP_URL = https://app.fielddesk.com.br
   - MAIL_FROM = Field Desk <noreply@fielddesk.com.br>
   - MONGODB_URI = o usuário ajusta direto no campo, com o usuário de banco "fielddesk-worker" e o banco
     "fielddesk"; não leia nem repita o valor
5. Publique as alterações e espere os dois serviços ficarem no ar.
6. Abra https://api.fielddesk.com.br/health e confira que responde.

Não mostre o valor de nenhuma variável na conversa.

Devolver:
- nome final do projeto e dos serviços;
- se api.fielddesk.com.br está válido e com certificado;
- o resultado do /health;
- qualquer variável que não foi possível alterar.
```

O endereço gerado `ethica-api.up.railway.app` continua respondendo ao lado do novo, e o `vercel.json` aponta
para ele até o passo 9: a API não fica fora do ar na troca. Ele só é removido no passo 10.

## 8. Asaas

```
Você está operando o painel do Asaas na conta já logada.

Situação atual: existe um webhook de cobrança que envia os avisos de pagamento para o endereço antigo da API,
terminado em /billing/webhook.

Objetivo: o webhook passa a enviar para o endereço novo da API.

Passos:
1. Em Integrações > Webhooks, abra o webhook de cobrança existente.
2. Troque só o endereço para https://api.fielddesk.com.br/billing/webhook.
3. Não altere o token de autenticação, os eventos nem a versão. Não crie outro webhook.
4. Salve e, se o painel oferecer, envie um evento de teste.

Não mostre o token na conversa.

Devolver:
- o endereço final configurado;
- o resultado do evento de teste, se houve.
```

Se o Asaas de produção ainda estiver no ambiente de testes (sandbox), o mesmo vale para o painel do sandbox.

## 9. Segundo envio do repositório (agente de código)

Com o que os blocos devolveram:

- `vercel.json`: destino do rewrite de `/api` passa a ser `https://api.fielddesk.com.br/:path*`.
- `RUN_BOOK.md`: seções "Arquivos em produção" e "Banco de dados" com os nomes novos.
- `AGENTS.md`: seção "Acesso à produção" com o usuário novo do bucket.
- `docker-compose.djen.yml`, `docs/roadmap.md` (itens abertos) e os `feature.md` que nomeiam recurso real.
- `.specs/features/nome-field-desk/validation.md` e o plano arquivado.

## 10. Apagar os recursos antigos

Só depois de o sistema conferido no endereço novo, e cada exclusão com confirmação do usuário na hora:

- AWS: esvaziar `ethica-files-838329745472` (com as versões) e apagar a stack `ethica-files`.
- Atlas: apagar o banco `ethica`, o usuário e o papel `ethica-worker`.
- Vercel: remover o domínio `ethica-zeta.vercel.app`, se ainda existir.
- Railway: remover o endereço gerado `ethica-api.up.railway.app` do serviço da API.
- Resend: remover o domínio de envio antigo, se houver um.

## O que não muda

- O escritório de teste chamado "ETHICA" em produção: é um dado cadastrado, e o usuário o renomeia pela tela se
  quiser.
- As cópias de segurança antigas em `ethica-backups`, na máquina do usuário.
