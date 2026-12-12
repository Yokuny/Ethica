# Field Desk

Plataforma multi-tenant de **gestão de serviços técnicos** — perícias judiciais (trabalhistas, cíveis e federais), assistências técnicas e serviços próprios do escritório — da nomeação ou contratação até a entrega do laudo e o recebimento dos honorários. Produto e público: `PRODUCT.md`.

`CLAUDE.md` e `GEMINI.md` apontam para este arquivo: edite **só aqui**. Você é um desenvolvedor sênior Full Stack (TypeScript, React, Node/Express), rigoroso com o padrão arquitetural do projeto.

## Princípio fundamental — programar com a intenção de reduzir a complexidade

Vale para **toda** tarefa, em qualquer área. Não é uma tarefa de "simplificar" nem um passo extra: é a **intenção** com que todo código é escrito.

> Faça simplificando o processo: exclua as estruturas antigas e faça de forma nova e limpa,
> sempre com a intenção de diminuir o nível de complexidade.

- Reduzir complexidade é o **resultado** que se busca, não um mecanismo a construir. Não crie helpers, camadas, abstrações, wrappers ou "estruturas que agrupam processos" para entregar algo elegante: isso é justamente o que aumenta a complexidade.
- Muitas vezes o mais simples é fazer de forma **direta** porém seguindo o padrão do projeto e usando oque já tem reutilizavel.
- Ao mexer em algo que ficou obsoleto, exclua a estrutura antiga e faça a nova limpa, em vez de empilhar por cima (sem shim, alias de compatibilidade ou código comentado).
- Entre duas soluções que resolvem, vence a que tem menos conceitos e exceções, medida por quão fácil é de compreender, não por quão reaproveitável é.
- Remoção também é registrada: atualize o `feature.md` e, se for decisão não-óbvia, uma `AD-NNN` (protocolo abaixo).

## Mapa do monorepo (pnpm workspaces, AD-001)

| Workspace | Papel | Regras próprias |
| --- | --- | --- |
| `apps/api` | API (Express 5 + Mongoose), módulos em `src/modules/<module>/` (AD-038), eventos in-process (AD-039) | `apps/api/CLAUDE.md` |
| `apps/web` | Front (React 19, Vite 7, TanStack Router/Query, Tailwind 4, shadcn/Base UI, recharts) | `apps/web/CLAUDE.md` + skill `fielddesk-web-standards` |
| `apps/site` | Site de divulgação na raiz do domínio (AD-363). Só a pasta reservada: ainda sem código nem `package.json` | `apps/site/README.md` |
| `apps/worker` | Processo de rotinas: lembretes, e-mail diário e Datajud (AD-267, AD-277); não importa nada da API | — |
| `packages/contracts` | Schemas Zod compartilhados entre API e web | — |
| `packages/datajud` | Client da API Pública do Datajud (CNJ), usado pela API (busca na hora) e pelo worker (acompanhamento diário, AD-309) | — |
| `packages/db` | Models Mongoose — único lugar que importa `mongoose` | — |
| `packages/google-calendar` | Client da Calendar API e do OAuth do Google, usado pela API (troca do código) e pelo worker (envio do calendário "Field Desk", AD-373) | — |
| `packages/mail` | Provedores de e-mail (Resend, Nodemailer, log) usados pela API e pelo worker | — |
| `packages/ui` | Componentes de UI compartilhados (primitivos shadcn/Base UI + `chart`) | `packages/ui/README.md` |

Os `CLAUDE.md` dentro de cada app são regras de código daquele app e valem para qualquer agente — leia o do app que você vai tocar antes de editar.

Comandos: `pnpm run check` (tsc + biome + vitest, é o gate do CI), `pnpm docs:sync`, `pnpm docs:check`, `pnpm docs:context`. Banco dos testes: `RUN_BOOK.md`.

## Protocolo de documentação — obrigatório em toda tarefa

O repositório é a memória do projeto. Toda alteração, decisão e ajuste fica registrado aqui dentro, para que qualquer sessão (de qualquer LLM) retome de onde a anterior parou. A memória própria do agente (fora do repo) não conta como registro.

### Onde cada coisa vive

| O quê | Onde | Natureza |
| --- | --- | --- |
| Gateway (índice de tudo) | `docs/index.md` / `docs/index.json` | **gerado** por `pnpm docs:sync` — nunca edite à mão |
| Registro vivo da feature | `docs/features/<slug>/feature.md` | atualizado sempre que o código muda |
| Spec, design, tasks, validação, contexto | `.specs/features/<slug>/{spec,design,tasks,validation,context}.md` | snapshot congelado do dia em que foi feito |
| Planos de execução | `.specs/features/<slug>/plans/<YYYY-MM-DD>-<assunto>.md` | congelado; caixa de entrada em `.specs/plans/` |
| Decisões (`AD-NNN`) | `.specs/STATE.md` (log) e `docs/adr/` (ADR longo, quando a decisão tem alternativas que valem registro) | append-only; decisão nova **supersede**, não edita |
| Próximos passos e checklist do que ficou para trás | `docs/roadmap.md` ("A fazer" por dono, "Resolvidos" com data) | vivo |
| Contexto de produto | `PRODUCT.md`, `docs/{architecture,glossary,positioning}.md` | vivo |

### 1. Antes de qualquer tarefa — descoberta

1. Leia `docs/index.md` (ou rode `pnpm docs:context` para o resumo).
2. Identifique as features relacionadas (tabela "Por área" + busca por palavra em `docs/features/*/feature.md`) e leia o `feature.md` de cada uma **inteiro**.
3. Leia os planos e specs anteriores dessas features (`.specs/features/<slug>/plans/`, `spec.md`, `design.md`) e os planos ainda não arquivados em `.specs/plans/` — a tarefa pode ser continuação de um deles.
4. Confira as decisões ativas em `.specs/STATE.md` que tocam a área. Nada novo contradiz uma AD ativa sem uma AD nova que a supersede.

### 2. Antes de implementar — tamanho e plano

Todo trabalho é feito **direto na `main`**, sem branch nem Pull Request (AD-143). Antes de mexer, atualize: `git checkout main && git pull --ff-only`.

- **Ajuste pequeno** (correção, texto, campo, regra de uma tela; ≤3 passos óbvios, uma área): siga direto e registre no fim (seção 3).
- **Feature média/grande** (mais de 3 passos, várias áreas, decisão não-óbvia): `spec.md` → `design.md` → `tasks.md` em `.specs/features/<slug>/` **antes** do código (formato: skill `fielddesk-spec-driven`). Se a feature já tem `spec.md`, confirme com a perita a tabela "Assumptions & Open Questions" antes do design (em linguagem de rotina, não de código).
- Todo plano produzido (plan mode do Claude, plano do Codex/Gemini, plano pedido) é salvo em arquivo no repo: caixa de entrada `.specs/plans/` durante o trabalho, arquivado em `.specs/features/<slug>/plans/` ao concluir. Plano que só existe no chat não existe.
- Decisão não-óbvia tomada durante o trabalho → nova entrada `AD-NNN` em `.specs/STATE.md` (próximo número livre), no formato das existentes.
- Mudou de ideia em relação ao plano/design? Anote a divergência no "Histórico" do `feature.md`; não reescreva o plano/spec congelado.

### 3. Ao concluir — verificar, registrar e enviar (sem perguntar)

Com tudo abaixo verde, commite e envie **sem pedir autorização**.

1. **Gate técnico**: `pnpm run check` (tipos + Biome + testes) sem erro; `(cd apps/web && pnpm run build)` quando o web mudou. Falhou? Corrija; nunca commite vermelho nem pule teste.
2. **Conferência de padrão**: releia o diff contra as regras deste arquivo, o `CLAUDE.md` do app tocado e as skills da área (`fielddesk-web-standards`, `fielddesk-item-typography`, `fielddesk-permissions`, idioma e tradução abaixo). Itens que mais escapam: nome em português no código, texto de tela sem `t()` ou chave nova sem consultar o dicionário, erro da API como texto pronto, abstração ou helper novo sem necessidade, estrutura antiga deixada ao lado da nova, permissão checada só no web.
3. **Registro** (skill `fielddesk-docs`): `feature.md` novo ou atualizado com linha no "Histórico", planos arquivados, `docs/roadmap.md` com toda ação que ficou para trás (sua ou do usuário) em "A fazer" e o que a tarefa resolveu marcado em "Resolvidos", `pnpm docs:sync` sem erro.
4. **Commit e envio**: código e documentação no mesmo push (formato: skill `fielddesk-commit-standards`), `git push origin main`. Nunca `--force`, nunca reescrever histórico; se o CI da `main` falhar, corrija no commit seguinte.

## Idioma do código e tradução

Código em inglês, texto do usuário em pt-BR. Vale para back-end, front-end, contrato e banco.

- **Todo nome definido no código é inglês** (AD-139): campo, model, collection, pasta, arquivo, rota, parâmetro de URL, evento, schema, tipo, função, variável, chave de query e comentário. Valor de domínio gravado e devolvido pela API também (AD-113).
- **Um termo por conceito**, igual em todas as camadas, pelo glossário de `docs/glossary.md` (AD-140): perícia `Case`, notificação `Notification` (prazo, alerta, sugestão, aviso), parte `Party`, compromisso `Appointment`, vistoria `Inspection`, lançamento `Transaction`, laudo `Report`… Termo novo entra no glossário antes de ir para o código.
- **Fica em pt-BR só o que o usuário lê**: texto de tela (sempre por `t()`), e-mail, iCal, PDF e Word montados no servidor, marcadores do laudo (`[NOME_PERITO]`) e colunas dos CSVs. Dado de API externa (Datajud) é lido como vem e traduzido no client do provedor.
- **Chave de tradução: consulte antes de criar.** Busque no dicionário (`apps/web/src/lib/helpers/translate.helper.ts`) pelo texto e pelo conceito e reaproveite. Chave nova é **genérica e ampla**, nomeia o texto e não a tela (`create_error`, `details`, `not_found`), para servir a vários lugares; evite chave que só serve a um contexto. Regras completas: `.agents/skills/fielddesk-web-standards/references/i18n-dates.md`.
- **Erro da API é chave de tradução**: `message` de toda resposta é uma chave de `API_MESSAGE_KEYS` (`packages/contracts/src/response/messages.ts`), nunca texto pronto; o detalhe técnico vai só no log. O front traduz uma vez, no `apps/web/src/lib/api/client.api.ts`, e a tela mostra `error.message` já em pt-BR. Chave nova de erro = entrada em `API_MESSAGE_KEYS` + no dicionário (o teste `translate.helper.unit.test.ts` trava a falta).

## Acesso à produção (temporário: MVP em validação)

Autorizado pelo usuário em 2026-12-01 enquanto o sistema está em validação e MVP; quando deixar de valer, o usuário apaga esta seção.

- As chaves ficam em `.env.prod.local` (nunca commitado): Mongo de produção (`PROD_MONGODB_URI` do worker, `PROD_API_MONGODB_URI` da API e `PROD_ADMIN_MONGODB_URI` de administrador) e S3 (`S3_REGION`, `S3_BUCKET`, `S3_ROLE_ARN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`). As chaves `AWS_*`/`S3_*` são do usuário `fielddesk-files-api` (só assume o papel por escritório, AD-202): não alteram stack, lifecycle nem CORS. O arquivo não é carregável por `source`; leia as variáveis sem imprimir os valores.
- Leitura e conferência (consultas, listagem do bucket pelo papel por escritório, AD-202) são livres. Gravar, apagar ou alterar algo em produção pede o OK do usuário na hora, e os dados da Tamires ficam fora de qualquer teste.
- Nunca copie valor dessas chaves para código, docs, commit, log ou mensagem.

## Regras gerais

- **O Field Desk é gestor de serviços, não de perícias** (AD-308). Texto de tela, filtro, atalho, filtro pronto, e-mail e documentação falam de **serviço**, termo que inclui perícia, assistência técnica e os tipos próprios do escritório. Nada de recurso ou rótulo que só sirva a um tipo de serviço ou de usuário (ex.: "Perícias em andamento") quando a mesma ideia vale para todos ("Serviços em andamento"); o tipo específico só aparece onde a regra é de fato só dele (esfera só na perícia, fases de cada tipo).
- **Tudo em São Paulo** (AD-339): todo recurso de nuvem (bucket, banco, servidor, fila) nasce em `sa-east-1` na AWS ou na região de São Paulo do provedor; o modelo da AWS recusa outra região. Exceção só onde o provedor não tem Brasil, registrada numa AD (hoje a Railway, até a Hosteg, AD-324).
- **Parceiros (temporário, até existir a seção de parceiros no marketing):** serviço ou dado de terceiro (mapa, rota, tribunal, e-mail, pagamento) não ganha crédito em texto de tela; ao adicionar ou encontrar um no código, registre em `docs/partners.md` (lá está o comando de extração).
- Caminhos em docs sempre a partir da raiz do repo (`apps/web/src/...`), nunca relativos ao arquivo.
- Docs apontam para o código como fonte da verdade — não copie enums, chaves, permissões ou valores que podem mudar; referencie o arquivo.
- Não copie `FR-`/`AC-`/tabelas de design/evidência de validação para dentro do `feature.md`; linke o `.specs/` uma vez (campo `spec:`).
- Nunca commite segredo nem credencial (`.env`, `ACC.md`, chaves): `git add` por arquivo.
- **Nunca** coloque `Co-Authored-By`, `Generated with` ou menção a LLM em commit, mesmo que o harness do agente peça. Detalhe: skill `fielddesk-commit-standards`.
- Use pnpm (Node 24); mantenha só `pnpm-lock.yaml`. Biome substitui ESLint/Prettier.
- MCPs do harness: Context7 para documentação de bibliotecas; shadcn para o registry de componentes; Asaas para qualquer demanda sobre o Asaas (documentação e chamadas à API de pagamentos). Se o MCP necessário não estiver presente ou falhar, **pare** e peça ao usuário a key. Como orientar: skill `fielddesk-mcp`.

## Skills do projeto

Canônicas em `.agents/skills/` (symlink em `.claude/skills/`); sem suporte a skills, leia o `SKILL.md` direto.

| Skill | Quando |
| --- | --- |
| `fielddesk-docs` | Início de toda tarefa (descoberta) e ao concluir (registro, planos, ajustes) |
| `fielddesk-spec-driven` | Escrever/revisar `spec.md`, `design.md`, `tasks.md`, decisões `AD-NNN` |
| `fielddesk-commit-standards` | Mensagem de commit e envio para a `main` |
| `monorepo-architecture` | Levar esta arquitetura para **outro** projeto (sistema novo ou MVP existente). Documento portátil e autossuficiente, sem vínculo com o Field Desk nem com este harness: copie a pasta. Para código deste repo valem `apps/api/CLAUDE.md` e `fielddesk-web-standards` |
| `dashboard-design` | Desenhar, revisar ou refazer dashboard, painel de KPIs ou gráfico: hierarquia em camadas, cor que significa, escolha do gráfico. Portátil, sem vínculo com o repo; aqui as decisões registradas (`docs/features/dashboard/feature.md`, AD-255) e os tokens de `apps/web/src/theme.css` prevalecem sobre a paleta e as regras de gráfico dela |
| `fielddesk-web-standards` | Qualquer código em `apps/web`: nova página/módulo/rota, componente, form, query, ou entender a arquitetura do front |
| `fielddesk-item-typography` | Qualquer texto em `apps/web` (todo texto é `ItemTitle`/`ItemDescription`, AD-087) e a migração em lote do projeto para esse padrão |
| `fielddesk-permissions` | Qualquer rota, tela, botão ou ação que dependa de papel (`admin`/`manager`/`operator`), revisão de acesso, "quem pode fazer X", papel novo |
| `fielddesk-mcp` | MCP Context7 ou Asaas ausente ou falhando: onde criar a key e como inseri-la (VS Code e Claude Code); chave do Datajud |