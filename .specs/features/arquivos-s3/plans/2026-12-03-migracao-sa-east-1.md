# Migração do bucket para sa-east-1 (AD-339)

Pedido do usuário em 2026-12-03: tudo em São Paulo, antes de publicar o envio direto (AD-334). Substitui o passo 3 de `.specs/features/arquivos-s3/plans/2026-12-03-prompts-plataformas.md` (atualizar a stack de us-east-2), que não será executado.

Fora de sa-east-1 hoje: só o bucket (us-east-2). O Atlas já está em `SA_EAST_1`; API e worker na Railway ficam nos EUA até a Hosteg (AD-324), porque a Railway não tem Brasil; a Vercel só serve estático.

## Passos

| # | Passo | Quem |
| --- | --- | --- |
| 1 | `aws login --profile yokuny` (sessão de administrador da conta, a da chave da API não altera stack) | usuário |
| 2 | Criar a stack `ethica-files-sa` em sa-east-1 com `infra/aws/file-storage.yml`, `AppOrigins=https://ethica-zeta.vercel.app` e `CAPABILITY_NAMED_IAM`, conferindo o change set antes (só criações) | sessão do repo |
| 3 | Copiar os objetos: `aws s3 sync s3://ethica-files-677296948879 s3://ethica-files-sa-<conta> --source-region us-east-2 --region sa-east-1` | sessão do repo |
| 4 | Conferir por escritório: quantidade de chaves, total de bytes, tipo (`Content-Type`) de uma amostra e o `storageBytes` do escritório (só leitura no Mongo) | sessão do repo |
| 5 | Criar a chave de acesso do usuário `ethica-files-sa-api` no console e trocar de uma vez, só no serviço da API da Railway: `S3_REGION=sa-east-1`, `S3_BUCKET`, `S3_ROLE_ARN`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`; as mesmas no `.env.prod.local`. O segredo não passa pelo chat | usuário |
| 6 | Depois do redeploy, `sync` de novo (pega o que entrou no bucket antigo no meio) | sessão do repo |
| 7 | Com o código antigo ainda no ar, abrir um arquivo existente de um escritório de teste | sessão do repo |
| 8 | Refazer a prova da T12 e o preflight de CORS contra o bucket novo | sessão do repo |
| 9 | Push dos commits de `arquivos-s3`, CI e conferência em produção (anexo, foto da vistoria, download, imagem pelo 302) | sessão do repo |
| 10 | Depois de alguns dias sem erro: apagar a chave de `ethica-files-api`, esvaziar o bucket antigo (versões incluídas) e apagar a stack `ethica-files` de us-east-2 | usuário (roadmap) |

O worker não usa o bucket. As chaves gravadas no banco são só o caminho (`tenants/<tenantId>/…`), sem o nome do bucket: nada muda no Mongo.
