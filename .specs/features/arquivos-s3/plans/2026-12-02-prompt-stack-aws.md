# Prompt: atualizar a stack do bucket na AWS (arquivos-s3, T2)

Para o usuário rodar com uma credencial que pode alterar CloudFormation, IAM e S3 na conta `677296948879` (não a `ethica-files-api` do `.env.prod.local`). Serve no terminal (com a pasta do repo) ou colado numa sessão nova do Claude Code. Aplica a AD-335.

---

Atualize a stack `ethica-files` (região `us-east-2`) com o modelo `infra/aws/file-storage.yml` do repo Ethica, na `main` atual. Muda duas coisas: versões apagadas ou sobrescritas passam de 30 para 14 dias, e entra o parâmetro `AppOrigins` (CORS). Por enquanto `AppOrigins` fica vazio, porque o app ainda não tem domínio: o bucket continua sem CORS.

Não imprima chaves. Pare e me mostre o resultado antes de executar qualquer coisa que não seja leitura.

1. Conferir quem está logado e o estado atual:

   ```bash
   aws sts get-caller-identity --query Arn --output text
   aws cloudformation describe-stacks --stack-name ethica-files --region us-east-2 --query 'Stacks[0].StackStatus' --output text
   aws s3api get-bucket-lifecycle-configuration --bucket ethica-files-677296948879 --region us-east-2
   ```

   Se o ARN for `user/ethica-files-api`, pare: essa chave não altera a stack.

2. Criar o change set sem executar:

   ```bash
   aws cloudformation deploy \
     --stack-name ethica-files \
     --region us-east-2 \
     --template-file infra/aws/file-storage.yml \
     --capabilities CAPABILITY_NAMED_IAM \
     --no-execute-changeset
   ```

3. Ver o que muda (o comando acima imprime o nome do change set):

   ```bash
   aws cloudformation describe-change-set --stack-name ethica-files --region us-east-2 \
     --change-set-name <nome> --query 'Changes[].ResourceChange.[Action,LogicalResourceId,Replacement]' --output table
   ```

   Esperado: só `Modify FilesBucket` com `Replacement` `False`. Qualquer outra linha, ou `True`, pare e me mostre.

4. Executar e esperar:

   ```bash
   aws cloudformation execute-change-set --stack-name ethica-files --region us-east-2 --change-set-name <nome>
   aws cloudformation wait stack-update-complete --stack-name ethica-files --region us-east-2
   ```

5. Conferir:

   ```bash
   aws s3api get-bucket-lifecycle-configuration --bucket ethica-files-677296948879 --region us-east-2
   aws s3api get-bucket-cors --bucket ethica-files-677296948879 --region us-east-2
   ```

   Esperado: `"NoncurrentDays": 14`; o CORS responde `NoSuchCORSConfiguration` (ainda sem origem).

## Depois, quando houver a origem do app

Mesmo passo 2 a 5, com `--parameter-overrides AppOrigins=https://<origem-do-app>` (várias separadas por vírgula, sem barra no fim; pode ser o endereço da Vercel enquanto não houver domínio). No passo 5, `get-bucket-cors` mostra a regra `app-signed-links` com essa origem. Só depois disso o web com envio direto pode ir para produção.
