# Troca do nome do produto para Field Desk — validation

**Slug**: `nome-field-desk` · **Data**: 2026-12-07 · Spec: `.specs/features/nome-field-desk/spec.md`

## Gate

`pnpm run check` verde no segundo envio (181 arquivos de teste, 1124 testes) e `pnpm docs:check` verde a cada
envio (AC-01, AC-04). O web foi construído pela Vercel a cada envio, com sucesso. As duas imagens constroem com o
pacote da raiz renomeado (AC-02): a do worker na Railway e nesta máquina (`docker-compose.djen.yml`), a da API na
Railway (último build bom em 2026-12-07 19:31 UTC).

## Repositório

| Requisito | Evidência |
| --- | --- |
| NOM-01 a NOM-05 | primeiro envio; título "Field Desk" em `https://app.fielddesk.com.br` e e-mail da chave de acesso enviado por `noreply@fielddesk.com.br` |
| NOM-06, NOM-08 | `git grep -il ethica` fora de `.specs/`, dos `feature.md`, do índice, do roadmap e dos ADRs devolve só `docs/features/nome-field-desk/infra.md` (registro da troca); nas partes vivas dos `feature.md` e do roadmap sobram o escritório de teste "ETHICA", linhas datadas e os dois rótulos ainda não renomeados (webhook "Ethica billing" no Asaas e organização "Ethica" no Atlas) |
| NOM-07 | um prompt por provedor em `docs/features/nome-field-desk/infra.md`; nenhum pede segredo de volta |

## Provedores (conferido por fora, sem os painéis)

| Onde | Evidência |
| --- | --- |
| DNS | registros de Resend, Vercel (`app`) e Railway (`api`, `_railway-verify.api`) respondendo no DNS do registro.br |
| Vercel | `https://app.fielddesk.com.br/api/health` 200; status "Vercel: success" em cada commit do repositório `FieldDesk` |
| Railway | `https://api.fielddesk.com.br/health` 200 com certificado; `ethica-api.up.railway.app/health` 404 depois de removido |
| AWS | stack `fielddesk-files` com 7 objetos iguais aos do bucket antigo (chave, tamanho e ETag) antes de apagar; depois, stack `ethica-files` inexistente, `head-bucket` do bucket antigo 404 e usuário `ethica-files-api` inexistente |
| Atlas | 36 collections com as mesmas contagens e 125 índices iguais depois da cópia; índice de busca criado pela API no cluster novo; papel `fielddesk-worker` com as mesmas permissões do `ethica-worker`; sinal de vida do worker da Railway e do leitor local do DJEN chegando só no banco novo; comparação final sem documento só no banco antigo |
| Asaas | webhook da conta de produção em `https://api.fielddesk.com.br/billing/webhook`, ativado (relato do agente do navegador) |

## Não conferido

- Entrada no sistema, digital e abertura de arquivo em `app.fielddesk.com.br` pelo usuário (confirma as chaves `S3_*` da Railway): sem retorno até o fechamento.
- Um deploy manual da API na Railway falhou no build em 2026-12-07 23:35 UTC e a publicação ativa seguiu a anterior. O mesmo `Dockerfile`, no commit atual, passou por todos os passos do build nesta máquina (`linux/amd64`); o log da Railway não foi lido.
- Projeto antigo do Atlas apagado e organização: só pelo relato do agente do navegador.
- UAT visual (título da aba, tela de entrada, e-mail, tour).
