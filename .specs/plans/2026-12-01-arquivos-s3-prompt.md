# Prompt: planejar os arquivos direto no S3 e o ajuste do bucket

Prompt para abrir uma sessão nova, sem contexto. Cole o bloco abaixo inteiro.

---

Você vai **planejar**, sem implementar nada nesta sessão, um conjunto de mudanças no armazenamento de arquivos do Ethica. Siga o `AGENTS.md`: descoberta → `spec.md` → `design.md` → `tasks.md` (skill `ethica-spec-driven`) em `.specs/features/arquivos-s3/`, decisões novas como `AD-NNN` em `.specs/STATE.md`, registro pela skill `ethica-docs`, commit e push na `main`. Antes de escrever a spec, me mostre em linguagem simples as perguntas em aberto e espere as respostas.

## Como é hoje (leia antes)

- Decisões: AD-120 (bucket privado; local é RustFS), AD-146 (chaves `tenants/<tenantId>/...`), AD-202 (bucket `ethica-files-*` em us-east-2; o usuário IAM `ethica-files-api` só assume o papel `ethica-files-tenant` com a etiqueta `tenantId`, e o papel só alcança `tenants/<tenantId>/`), AD-332 (excluir o serviço apaga os arquivos dos laudos e devolve a cota). Procure em `.specs/STATE.md`.
- Features: `docs/features/producao-api/feature.md`, `docs/features/laudos/feature.md`, `docs/features/servico-pasta-anexos/feature.md`, `docs/features/campo-vistorias/feature.md`.
- Provider: `apps/api/src/providers/file-storage.ts` (`put`, `get`, `remove`; um `S3Client` por escritório num `Map` que nunca descarta).
- Todo arquivo passa pela API: o corpo chega por `apps/api/src/middlewares/file-body.middleware.ts` (raw) e a leitura devolve os bytes. Quem usa: `rg -n "storage\??\.(get|put|remove)" apps/api/src` (anexos do serviço em `case.service.ts`, fotos da vistoria em `inspection.service.ts`, PDF e fotos do laudo em `report.service.ts`, logos em `signatory.service.ts` e `office.service.ts`).
- Cota: `officeService.reserveFile` / `returnFile` (`apps/api/src/modules/identity/office.service.ts`), sobre `Tenant.storageBytes`. Hoje a API sabe o tamanho real porque recebe os bytes.
- Infra: `infra/aws/file-storage.yml` (stack `ethica-files`). Versões apagadas ou sobrescritas ficam `NoncurrentDays: 30`. Não há CORS no bucket.
- Local: `.claude/launch.json` tem `api-s3` (porta 18081) e `web-s3` (15174) apontando para o RustFS (`ethica-s3`, porta 19000).

## O que planejar

1. **Links temporários assinados (presigned URLs).** O navegador envia e baixa os arquivos direto do S3; a API confere escritório e permissão e devolve um link de poucos minutos.
   - Envio: reservar a cota antes, conferir depois o tamanho e o tipo reais (HeadObject) e devolver a cota se o envio não acontecer ou não bater. Limite de tamanho e tipo no próprio link (POST assinado com condições, ou PUT com `Content-Length`); escolha e registre por quê.
   - Leitura: link assinado no lugar dos bytes. O que a própria API monta continua passando por ela (PDF do laudo gerado no servidor, logo dentro do PDF, ZIP de exportação).
   - O link é assinado com a credencial do papel do escritório (AD-202): confirmar que a etiqueta continua protegendo.
   - CORS no bucket só para os domínios do app, no `infra/aws/file-storage.yml`; local no RustFS.
   - Mapear cada ponto da lista acima: o que muda, o que fica.
2. **Versões apagadas guardadas 14 dias em vez de 30** (`NoncurrentDays: 14` no `.yml`). Registrar como AD nova que supersede só esse ponto da AD-202.
3. **Limite no `Map` de clientes por escritório** em `file-storage.ts` (descartar os menos usados), sem criar camada nova.
4. **`case:deleted` sem assinante** em `automation` e `prospecting` (`docs/roadmap.md`, "Código que ficou para trás").
5. **Evento `report:delivered`** em vez da chamada direta a `fileDelivery` em `report.service.ts`: avaliar e me trazer a recomendação (está no roadmap como decisão com a perita).

Fora do escopo: trocar a chave de acesso da Railway (fica com o usuário).

## Acesso à AWS

- Siga a seção "Acesso à produção" do `AGENTS.md` (ler é livre; gravar ou alterar pede meu OK na hora; nunca imprimir chaves; dados da Tamires fora de testes).
- `.env.prod.local` não carrega com `source` (a URI do Mongo tem `&`): leia as variáveis com um parser e exporte-as só para o comando.
- **Atenção:** as chaves `AWS_*` e `S3_*` de lá hoje são do usuário `ethica-files-api`, que **não** pode ler nem alterar a stack, o lifecycle nem o CORS. Para aplicar os itens 1 (CORS) e 2 é preciso uma credencial com permissão de CloudFormation e S3 na conta, ou eu atualizo a stack pelo console. Confira com `aws sts get-caller-identity` qual usuário está no arquivo antes de tentar, e me peça se for o restrito.
- No plano, a atualização da stack é um passo com meu OK, com o `aws cloudformation deploy` (ou change set) e a conferência depois (`get-bucket-lifecycle-configuration`, `get-bucket-cors`).

## Entregáveis desta sessão

- Perguntas em aberto respondidas comigo.
- `.specs/features/arquivos-s3/{spec,design,tasks}.md`, ADs novas no `.specs/STATE.md`, `docs/features/arquivos-s3/feature.md` como `planejado`, itens do roadmap apontando para a feature e este prompt arquivado em `.specs/features/arquivos-s3/plans/`.
- `pnpm docs:sync` sem erro, commit e push.
