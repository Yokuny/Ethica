# Prompts para os agentes das plataformas (arquivos-s3, T2 e ida ao ar)

Para o usuário repassar aos agentes do navegador em cada plataforma, nesta ordem. O GitHub não precisa de agente: o push e a conferência do CI ficam com a sessão do repo.

---

## 1. Vercel — descobrir a origem do app (só leitura)

> No projeto `ethica` da Vercel, abra **Settings → Domains** e me diga todos os domínios ligados ao ambiente **Production** (os `*.vercel.app` fixos e qualquer domínio próprio). Quero a lista exata, cada um no formato `https://<domínio>`, sem barra no fim. Não altere nada no projeto.

Anote a lista: ela vira o `AppOrigins` do passo 3. Os endereços de prévia (um por deploy) ficam de fora: nas prévias o envio de arquivos não funciona.

## 2. Railway — conferir as variáveis da API (só leitura)

> No projeto da Railway, abra o serviço da API do Ethica → **Variables**. Sem mostrar nenhum valor de chave, me diga:
> 1. o valor de `CORS_ORIGIN` (é um endereço, não é segredo);
> 2. se existem e estão preenchidas `S3_REGION`, `S3_BUCKET`, `S3_ROLE_ARN`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` (só "sim" ou "não" para cada uma);
> 3. se existe `S3_ENDPOINT` (deve não existir).
> Não altere nenhuma variável.

O `CORS_ORIGIN` precisa estar na lista do passo 1. Se não estiver, pare e traga os dois valores.

## 3. AWS — atualizar a stack do bucket com o CORS

> Na AWS, troque a região do console para **us-east-2 (Ohio)**: a stack não está em sa-east-1. Abra **CloudFormation → Stacks → `ethica-files`**.
>
> 1. Confira que o status é `UPDATE_COMPLETE` ou `CREATE_COMPLETE`. Se for outro, pare e me mostre.
> 2. Clique em **Update** (ou **Update stack → Make a direct update**) → **Replace existing template** → **Upload a template file** e use o arquivo `infra/aws/file-storage.yml` que eu vou anexar.
> 3. Em **Parameters**, preencha `AppOrigins` com: `<ORIGENS DO PASSO 1, separadas por vírgula, sem espaço e sem barra no fim>`. Não mexa em outro parâmetro.
> 4. Avance sem mudar as opções. Na revisão, marque a confirmação de recursos IAM com nome (`CAPABILITY_NAMED_IAM`) e escolha **criar change set** (não execute direto).
> 5. Na lista de mudanças do change set, o esperado é **uma linha só**: `Modify` em `FilesBucket`, com `Replacement` = `False`. Se aparecer outra linha, ou `Replacement` = `True`, pare e me mostre a tabela sem executar.
> 6. Se bater, execute o change set e espere o status `UPDATE_COMPLETE`.
> 7. Depois, abra **S3 → `ethica-files-677296948879` → Permissions → Cross-origin resource sharing (CORS)** e me mostre o JSON. Em **Management → Lifecycle rules**, confirme que as versões não atuais são apagadas em **14 dias**.
>
> Não crie chaves de acesso, não mude políticas IAM fora desse change set e não apague nada.

O arquivo a anexar está em `infra/aws/file-storage.yml` na pasta do repo (é o mesmo da `main`).

Resultado esperado no passo 7: uma regra `app-signed-links` com as origens do passo 1, métodos `GET`, `PUT` e `HEAD`, cabeçalho `content-type` e `MaxAgeSeconds` 3000.

## 4. De volta à sessão do repo

Com o passo 3 confirmado, avise a sessão do Claude Code. Ela faz:

1. preflight de CORS das origens contra o bucket (só leitura);
2. `git push origin main` dos commits locais de `arquivos-s3` (Railway e Vercel publicam sozinhos);
3. confere o CI da `main` e, com o app no ar, um anexo, uma foto pela vistoria e o download, num escritório de teste (nunca os dados da Tamires).
