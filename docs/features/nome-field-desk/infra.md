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
| 5 | MongoDB Atlas: projeto e cluster novos | Feito em 2026-12-07 | nada |
| 6 | Cópia do banco para o cluster novo | Feito em 2026-12-07 | 5 |
| 7 | Railway: nomes, endereço e variáveis | Feito em 2026-12-07 | 2, 3, 4, 6 |
| 8 | Asaas: endereço do aviso de pagamento | Feito em 2026-12-07 | 7 |
| 9 | Segundo envio do repositório | Feito em 2026-12-07 | 7 |
| 10 | Apagar os recursos antigos | AWS e Atlas feitos em 2026-12-07; falta o endereço gerado da Railway | 9 conferido |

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
passo 7. A cópia levou só a versão atual de cada arquivo. Com a Railway no bucket novo, os dois buckets
seguiam iguais (o `aws s3 sync` não tinha nada a levar) e, com a autorização do usuário, o bucket antigo foi
esvaziado com as versões e apagado junto com a stack `ethica-files`, o usuário e a chave antigos. A AWS CLI foi instalada na máquina do usuário (`brew install awscli`).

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

Por último, o bucket antigo é esvaziado com as versões e a stack `ethica-files` é apagada (feito em
2026-12-07). Essa exclusão não tem volta.

## 5. MongoDB Atlas: projeto e cluster novos

O cluster de produção se chama `ethica-cluster`, e o nome faz parte do endereço de conexão; o Atlas não
renomeia cluster. Por isso o banco não é copiado dentro do mesmo cluster: nasce um projeto `FieldDesk` com o
cluster `fielddesk-cluster`, e a cópia vai de um cluster para o outro (AD-364).

```
Você está operando o painel do MongoDB Atlas (cloud.mongodb.com) na conta já logada.

Situação atual: existe um projeto com o cluster de produção "ethica-cluster" (AWS, região São Paulo,
sa-east-1), com o banco "ethica".

Objetivo: criar um projeto novo chamado "FieldDesk" com um cluster equivalente chamado "fielddesk-cluster",
vazio, pronto para receber uma cópia do banco. A cópia é feita depois, fora do painel.

Parte 1: ler o projeto atual, sem alterar nada
1. Abra o projeto do cluster "ethica-cluster" e anote: o tipo do cluster (M0, Flex, M10...), a versão do
   MongoDB, o provedor e a região.
2. Em Database Access, anote os usuários de banco e o papel de cada um (só nomes).
3. Em Network Access, anote a lista de endereços liberados.

Parte 2: criar o projeto novo
4. Na mesma organização, crie o projeto "FieldDesk".
5. Nele, crie o cluster "fielddesk-cluster": provedor AWS, região São Paulo (sa-east-1), mesmo tipo e mesma
   versão do MongoDB do cluster atual. Se a tela oferecer carregar dados de exemplo, recuse. Se a região São
   Paulo não estiver disponível para esse tipo, pare e informe, sem escolher outra região.
6. Em Network Access, crie as mesmas entradas anotadas no passo 3.
7. Em Database Access > Custom Roles, crie o papel "fielddesk-worker" com estas permissões, todas no banco
   "fielddesk":
   - find: collections tenants, users, prospect_areas, transactions, cases
   - find, insert, update: collection court_divisions
   - find, remove: collection leads
   - find, insert, update, createIndex, remove: collections workerjobs, djenpublications, courtprocesses,
     notifications, courtpublications, courtsyncdays, casecourtsyncs, pushsubscriptions, djenreaddays,
     workerheartbeats, notificationdeliveries, prospectprocesses
8. Crie o usuário de banco "fielddesk-worker" com o papel "fielddesk-worker".
9. Para cada outro usuário anotado no passo 2, crie no projeto novo um usuário com o mesmo papel. Onde o nome
   tiver "ethica", use "fielddesk"; os demais nomes ficam iguais.
10. Use senha gerada pelo painel em todos os usuários. Não mostre nenhuma senha na conversa: pare em cada
    uma para o usuário copiar direto da tela.
11. Espere o cluster ficar ativo e anote o endereço dele (a parte depois do "@" na cadeia de conexão, por
    exemplo fielddesk-cluster.xxxxx.mongodb.net), sem usuário nem senha.
12. Não altere nem apague nada no projeto antigo.

Devolver:
- tipo, versão e região do cluster antigo e do novo;
- o endereço do cluster novo, sem usuário nem senha;
- os nomes dos usuários criados e o papel de cada um;
- as entradas de Network Access criadas;
- qualquer passo que não foi possível fazer.
```

Feito em 2026-12-07: projeto `FieldDesk` com o cluster `fielddesk-cluster` (M0, MongoDB 8.0.39, AWS
`sa-east-1`, igual ao antigo), endereço `fielddesk-cluster.4fwjtgf.mongodb.net`, vazio. Usuários de banco:
`fielddesk-worker` (papel `fielddesk-worker`) e `yokuny` (`atlasAdmin`, no lugar de `felipevni_db_user`, por
escolha do usuário). Network Access igual ao do projeto antigo. O projeto antigo não foi tocado.

Depois do agente, o usuário grava no `.env.prod.local` a linha `NEW_ADMIN_MONGODB_URI=` com a cadeia de conexão
do usuário administrador do cluster novo, terminando em `/fielddesk`. O valor não passa pela conversa.

## 6. Cópia do banco (linha de comando)

Feito em 2026-12-07: `mongodump` e `mongorestore` rodados pelo container `mongodb/mongodb-atlas-local:8` (a
máquina não tem as ferramentas instaladas), 36.158 documentos, nenhuma falha. Conferido depois: 36 collections
com os mesmos nomes, mesma contagem em cada uma e os mesmos 125 índices; o usuário `fielddesk-worker` lê o que
deve e é recusado fora do papel. O `.env.prod.local` tem as cadeias do cluster novo em `NEW_ADMIN_MONGODB_URI`
e `NEW_PROD_MONGODB_URI`, ao lado das antigas; depois do passo 7 as novas tomam os nomes `PROD_*` e as antigas
saem. Até o passo 7 a API e o worker seguem gravando no banco antigo: o que mudar nesse intervalo só chega ao
novo repetindo a cópia (apagar o banco `fielddesk` e restaurar de novo) logo antes de trocar as variáveis.

A cópia lê o cluster antigo e grava no novo, que está vazio. O usuário deu o OK em 2026-12-07; o agente de
código a roda assim que a `NEW_ADMIN_MONGODB_URI` existir, lendo as duas cadeias do `.env.prod.local` sem
imprimir os valores. Tamanho medido em 2026-12-07: 36 collections, cerca de 36 mil documentos, 153 MB.

1. `mongodump` do banco `ethica` no cluster antigo, para uma pasta fora do repositório.
2. `mongorestore` no cluster novo com `--nsFrom 'ethica.*' --nsTo 'fielddesk.*'`.
3. Conferir a contagem de documentos de cada collection nos dois lados.
4. Os dois índices de busca (`case_text` em `cases` e `party_text` em `parties`) não vêm na cópia: a API os
   cria ao subir (AD-191), no passo 7.
5. A `MONGODB_URI` passa a ser a do cluster novo, banco `fielddesk`, em quatro lugares: serviço da API e
   serviço do worker na Railway (passo 7), `.env.djen.local` e `.env.prod.local` na máquina do usuário.

Entre a cópia e a troca das variáveis ninguém deve gravar no banco antigo: com só testadores, basta avisar.
O projeto antigo do Atlas só é apagado no passo 10.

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
   - MAIL_FROM = Field Desk <noreply@fielddesk.com.br>
   - S3_BUCKET = fielddesk-files-838329745472
   - S3_ROLE_ARN = (valor informado pelo usuário, saída TenantRoleArn da stack nova)
   - S3_ACCESS_KEY_ID e S3_SECRET_ACCESS_KEY = o usuário cola direto no campo; não leia nem repita o valor
   - MONGODB_URI = o usuário cola direto no campo a cadeia de conexão do cluster novo "fielddesk-cluster",
     com o banco "fielddesk" no fim; não leia nem repita o valor
4. No serviço "worker", em Variables, altere:
   - APP_URL = https://app.fielddesk.com.br
   - MAIL_FROM = Field Desk <noreply@fielddesk.com.br>
   - MONGODB_URI = o usuário cola direto no campo a cadeia de conexão do cluster novo, com o usuário de
     banco "fielddesk-worker" e o banco "fielddesk" no fim; não leia nem repita o valor
5. Publique as alterações e espere os dois serviços ficarem no ar.
6. Abra https://api.fielddesk.com.br/health e confira que responde.

Não mostre o valor de nenhuma variável na conversa.

Devolver:
- nome final do projeto e dos serviços;
- se api.fielddesk.com.br está válido e com certificado;
- o resultado do /health;
- qualquer variável que não foi possível alterar.
```

Resultado (2026-12-07): projeto `Field Desk`, serviços `Field Desk API` e `worker`, e
`https://api.fielddesk.com.br/health` respondendo com certificado (registros CNAME `api` e TXT
`_railway-verify.api` no registro.br). A API subiu no banco novo: o índice de busca que só ela cria já existe
no cluster novo. O worker da Railway e o leitor local do DJEN
(`docker-compose.djen.yml`) só trocaram de banco às 23:47 UTC, depois de corrigida a `MONGODB_URI` de cada um;
o que eles criaram no banco antigo nesse intervalo foi levado para o novo por inclusão, e a comparação final
dos dois bancos não achou nada só no antigo. No `.env.prod.local`, `PROD_MONGODB_URI` e
`PROD_ADMIN_MONGODB_URI` já são as do cluster novo. As chaves `S3_*` da API não têm conferência
por fora: confirmam-se abrindo ou enviando um arquivo no sistema.

`ASAAS_RETURN_URL` não existe no serviço da API, de propósito: o Asaas recusa cobrança com endereço de retorno
enquanto o domínio não estiver cadastrado na conta (`apps/api/src/config/env.config.ts`). Entra com
`https://app.fielddesk.com.br/billing` quando o domínio for cadastrado no Asaas.

O endereço gerado `ethica-api.up.railway.app` continua respondendo ao lado do novo. Ele só é removido no passo
10, depois de a Vercel publicar o `vercel.json` novo e de o Asaas enviar os avisos para o endereço novo.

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

Resultado (2026-12-07): o webhook fica na conta de produção do Asaas (o sandbox não tem nenhum). Só o endereço
mudou, para `https://api.fielddesk.com.br/billing/webhook`; segue ativado, sem fila interrompida. O nome dele
no painel ainda é "Ethica billing".

## 9. Segundo envio do repositório (agente de código)

Feito em 2026-12-07, com o que os blocos devolveram (a `validation.md` e o plano arquivado ficam para o
fechamento, depois do passo 10):

- `vercel.json`: destino do rewrite de `/api` passa a ser `https://api.fielddesk.com.br/:path*`.
- `RUN_BOOK.md`: seções "Arquivos em produção" e "Banco de dados" com os nomes novos.
- `AGENTS.md`: seção "Acesso à produção" com o usuário novo do bucket.
- `docker-compose.djen.yml`, `docs/roadmap.md` (itens abertos) e os `feature.md` que nomeiam recurso real.
- `.specs/features/nome-field-desk/validation.md` e o plano arquivado.

## 10. Apagar os recursos antigos

Só depois de o sistema conferido no endereço novo, e cada exclusão com confirmação do usuário na hora:

- AWS: feito em 2026-12-07 (bucket `ethica-files-838329745472` esvaziado com as versões e stack `ethica-files`
  apagada).
- Railway: remover o endereço gerado `ethica-api.up.railway.app` do serviço da API. Liberado: a Vercel já
  publicou o `vercel.json` novo e o webhook do Asaas já aponta para `api.fielddesk.com.br`.
- Atlas: feito em 2026-12-07 (cluster `ethica-cluster` encerrado e projeto `Ethica` apagado, depois de os dois
  workers estarem no banco novo e de nada ter ficado só no antigo). A organização ainda se chama "Ethica".
- Vercel: remover o domínio `ethica-zeta.vercel.app`, se ainda existir.
- Resend: remover o domínio de envio antigo, se houver um.

## O que não muda

- O escritório de teste chamado "ETHICA" em produção: é um dado cadastrado, e o usuário o renomeia pela tela se
  quiser.
- As cópias de segurança antigas em `ethica-backups`, na máquina do usuário.
