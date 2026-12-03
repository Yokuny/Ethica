# Prompts da migração para um projeto novo em sa-east-1 (AD-339)

O projeto atual da AWS ("Ready Set Build", conta 677296948879) só libera us-east-2: uma política da organização da AWS nega as outras regiões. Decisão do usuário em 2026-12-03: criar um projeto novo em sa-east-1, refazer tudo nele e apagar o antigo. Substitui os passos 2 a 10 de `.specs/features/arquivos-s3/plans/2026-12-03-migracao-sa-east-1.md`.

Os 7 arquivos do bucket antigo já foram baixados com o tipo de cada um (cópia local temporária da sessão), então o projeto antigo não é mais necessário para a cópia.

Ordem: 1 (agente AWS) → 2 (terminal) → sessão do repo cria a stack e sobe os arquivos → 3 (agente AWS) → 4 (agente Railway) → sessão do repo confere → 5 (agente AWS, só depois da conferência).

## 1. AWS — criar o projeto (agente no Chrome)

> Em https://settings.aws.com/projects, clique em **Criar projeto**. Nome: `Ethica`. Região: **América do Sul (São Paulo) — sa-east-1**; se a tela não oferecer sa-east-1, pare e me mostre as opções sem criar nada. Mantenha o plano gratuito e não ative "recursos avançados". Não mexa no projeto "Ready Set Build". Quando o projeto novo estiver **Active**, me diga o número da conta (12 dígitos) dele e a região que aparece.

## 2. Terminal — login da CLI no projeto novo (usuário)

```bash
aws login --region sa-east-1 --profile ethica --remote
```

Abrir o link no Chrome, escolher **Sign in** no cartão do projeto **Ethica** (não no "Ready Set Build"), colar o código e responder `y` se perguntar por sobrescrever o perfil. A sessão do repo cria a stack `ethica-files` em sa-east-1 com `AppOrigins=https://ethica-zeta.vercel.app`, sobe os 7 arquivos com o tipo original e confere.

## 3. AWS — chave de acesso da API (agente no Chrome, depois da stack)

> No console do projeto **Ethica** (conta `<conta nova>`), abra **IAM → Users → `ethica-files-api` → Security credentials → Create access key**, caso de uso "Application running outside AWS", descrição `railway`. Copie o Access key ID e o Secret e vá direto ao passo da Railway com eles. **Não escreva o segredo no chat nem em nenhum lugar além das variáveis da Railway** (o usuário guarda uma cópia na própria nota). Não crie outra chave nem mude políticas.

## 4. Railway — trocar as variáveis da API (agente no Chrome)

> No projeto da Railway, serviço **Ethica API** (não o `worker`) → **Variables**. Troque de uma vez, numa única alteração:
> - `S3_REGION` = `sa-east-1`
> - `S3_BUCKET` = `ethica-files-<conta nova>`
> - `S3_ROLE_ARN` = `arn:aws:iam::<conta nova>:role/ethica-files-tenant`
> - `S3_ACCESS_KEY_ID` = a chave criada no passo 3
> - `S3_SECRET_ACCESS_KEY` = o segredo criado no passo 3
>
> Não crie `S3_ENDPOINT` e não mexa em outras variáveis. Aplique e espere o deploy ficar **Active/Success**. Me diga só que terminou e o status do deploy, sem mostrar valores de chave.

O usuário atualiza as mesmas cinco no `.env.prod.local` (as `AWS_*` com a mesma chave).

## 5. AWS — apagar o projeto antigo (agente no Chrome, só depois da conferência em produção)

> Em https://settings.aws.com/projects, abra o projeto **Ready Set Build** (conta 677296948879) e feche/exclua o projeto pela opção da própria página. Antes de confirmar, me mostre o aviso da AWS (o que acontece com a conta e em quanto tempo) e espere meu OK. Não toque no projeto **Ethica**.

Fechar o projeto fecha a conta 677296948879: some o bucket antigo, o usuário `ethica-files-api` antigo e a chave que apareceu no chat.
