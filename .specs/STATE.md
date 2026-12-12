# STATE

## Decisions

Decisões de nível de projeto. Toda feature futura conforma ou supersede.

O Ethica nasceu da base do **checkduplo** (repo `CRM`). As decisões herdadas **mantêm o número
original** (AD-010 … AD-098) para que as referências espalhadas em código, skills e docs
continuem válidas; o texto foi ajustado só nos nomes (`crm-api` → `api`, `@crm/*` → `@ethica/*`).
Quando uma herdada cita módulo, tela ou arquivo que não veio para o Ethica (clientes, processos,
inbox, kanban, Asaas, `ai-gateway`, `field-engine`), vale o **princípio** da decisão, aplicado ao
equivalente daqui. Decisões novas do Ethica começam em AD-102.

### AD-001
- **Decision**: Monorepo pnpm workspaces — `apps/{api,web}` + `packages/{contracts,db,ui}`.
- **Reason**: contratos Zod e tipos compartilhados entre API e web sem duplicar; um único gate (`pnpm run check`) para o repo inteiro.
- **Trade-off**: CI roda tudo a cada PR; permissão de repositório vira tudo-ou-nada.
- **Scope**: todo o projeto.
- **Date**: 2026-10-29
- **Status**: active

### AD-010
- **Decision**: Tenant sempre injetado no servidor — nunca em `input_schema` de tool, nunca no corpo da requisição. Acesso a dados no `ai-kit` passa por `TenantScopedRepo` que exige `Tenant` no filtro.
- **Reason**: vazamento entre tenants é a falha mais cara do sistema; o padrão já está provado no `ToolContext` do DentalEase.
- **Trade-off**: nenhum relevante — é restrição estrutural barata.
- **Scope**: todo o projeto. Teste estrutural obrigatório no CI.
- **Date**: 2026-09-02
- **Status**: active

### AD-014
- **Decision**: Sessão de token único verificada no banco — o cookie httpOnly `refreshToken` é a credencial de todo request; não existe access token separado.
- **Reason**: o contrato de sessão exige carregar `tenantUser` do banco em toda requisição (FND-05), então um access token curto não pouparia leitura; pouparia apenas a verificação de assinatura, ao custo de rotação, corrida de 401 e fila de retry no cliente.
- **Trade-off**: cada request faz duas leituras (`sessions` + `users`/`tenants`); sem stateless. Em troca, papel revogado, usuário desativado e tenant suspenso passam a valer no request seguinte.
- **Scope**: `api`, `apps/web`, `packages/contracts`.
- **Date**: 2026-09-02
- **Status**: active

### AD-015
- **Decision**: Vitest 4 é o único runner de testes do monorepo, configurado por `projects` na raiz.
- **Reason**: o gate de testes decide se uma task fechou, e um runner só cobre back-ends, packages isomórficos e o `web` sem transform ts-jest nem atrito de ESM em pnpm workspace.
- **Trade-off**: desvio do Jest + ts-jest do `DentalEase-BackEnd` — os testes portados de lá precisam de tradução de API (mínima) e o padrão de referência deixa de ser copiável literalmente.
- **Scope**: todo o projeto, incluindo `evals/`.
- **Date**: 2026-09-02
- **Status**: active

### AD-016
- **Decision**: E-mail é globalmente único e um `User` pertence a exatamente um `Tenant`; `isPlatformAdmin` é a única exceção a ter `Tenant` ausente.
- **Reason**: `POST /auth/signin` recebe só e-mail e senha e nenhum requisito prevê seletor de empresa no login; unicidade global mantém a resolução de identidade determinística.
- **Trade-off**: a mesma pessoa atuando em duas empresas precisa de dois e-mails. Suportar identidade compartilhada depois exige seletor de tenant no login e migração do índice.
- **Scope**: `api`, `packages/db`, `packages/contracts`.
- **Date**: 2026-09-02
- **Status**: active

### AD-017
- **Decision**: Convenção concreta de testes do monorepo — Vitest `projects` nomeados `unit` / `integration` / `e2e` / `structural`; arquivos colocados por sufixo (`*.unit.test.ts`, `*.int.test.ts`, `*.e2e.test.ts`, `*.structural.test.ts`, `*.unit.test.tsx` no `web`), sem diretório `__test__` separado. Gates: Quick = `pnpm vitest run --project unit --project structural`; Full = `pnpm vitest run`; Build = `pnpm -r exec tsc --noEmit && pnpm biome check . && pnpm vitest run`.
- **Reason**: AD-015 fixou o runner único; faltava a convenção de nomes de `project` e os comandos de gate que toda feature futura reusa sem reinventar — decidido com o usuário na fase Tasks da feature 1, na ausência de qualquer teste pré-existente no repo.
- **Trade-off**: renomear um `project` exige atualizar todo `Location Pattern` já escrito em specs futuros; um arquivo de teste fora do sufixo esperado não roda em nenhum project (falso-negativo silencioso).
- **Scope**: todo o projeto.
- **Date**: 2026-09-02
- **Status**: active

### AD-018
- **Decision**: Um único `.env` na raiz do monorepo para todo dev local — backends leem `process.env` direto; `apps/web` lê o mesmo arquivo via `envDir: '../../'` no `vite.config.ts` (nunca `.env` duplicado por app). Cada app Node expõe `"dev": "tsx watch src/server.ts"` no seu `package.json`. Dado de bootstrap que não pode vir de rota (ex.: primeiro `isPlatformAdmin`) é seed idempotente em `apps/<app>/scripts/`, nunca endpoint.
- **Reason**: nenhuma task da feature 1 cobriu como o ambiente de dev realmente sobe (só testes automatizados contra `MongoMemoryServer`/apps mínimos via supertest) — sem isso `pnpm dev` não funcionava em nenhum dos 3 apps e o percurso manual do Success Criteria do spec (convite → senha → login → área privada no navegador) não rodava. Descoberto e corrigido pelo orquestrador na verificação pós-Execute da feature 1.
- **Trade-off**: variáveis de ambiente perdem isolamento por app — nomes precisam ser únicos globalmente (o front já usa prefixo `VITE_` para isso). Um seed script por dado de bootstrap é mais uma peça de tooling para manter, mas evita abrir uma segunda via de escrita para um campo que uma rota nunca deveria aceitar (AD-010).
- **Scope**: todo o projeto — toda feature futura que adicionar um app Node ou telas no `web` segue esta convenção sem redecidir.
- **Date**: 2026-09-03
- **Status**: active

### AD-028
- **Decision**: Any table component in `apps/web` uses `@tanstack/react-table` in manual/server mode (`manualPagination: true, manualSorting: true, manualFiltering: true`) — client-side slicing/sorting/filtering over an already-fetched page is never acceptable, regardless of expected dataset size.
- **Reason**: Decided during `crm-web-shell` Design after finding that the reference repo's own convenience `DataTable<T>` (`../DentalEase/DentalEase/src/components/ui/data-table.tsx`) is actually 100% client-side despite its name — porting it as-is would have violated WEB-01 AC2/AC3's explicit server-side requirement. Recorded as a standing convention so a future feature doesn't rediscover or re-litigate this the same way.
- **Trade-off**: every list screen must carry its filter/sort/page state in a place the server call can read (URL search params or component state) instead of handing a full dataset to a convenience component — slightly more wiring per screen, in exchange for never accidentally loading a full collection into the browser.
- **Scope**: `apps/web`, any future table/list screen.
- **Date**: 2026-09-05
- **Status**: active

### AD-030
- **Decision**: `apps/web` adopts TanStack Router's file-based routing (`@tanstack/router-plugin`'s `tanstackRouter()` vite plugin + `createFileRoute()`), converging the manual `createRoute`+`router.tsx` `addChildren` composition feature 1 introduced onto the file-based convention `CLAUDE.md` already documents as mandatory (directory + `index.tsx`, `staticData`, no `.`-nested filenames). Every route that identifies a specific record resolves it via `search` params (`validateSearch`), never a dynamic path segment (`$id`) — `details.tsx` is the fixed name for a single-record view/edit screen, `add/index.tsx` for a create screen. A directory prefixed with `_` (e.g. `_private`) is a pathless layout requiring a matching `<name>.tsx` layout file; `_public` had no such file and no shared layout component, so `auth`/`invite` move to plain top-level directories (`auth/index.tsx`, `invite/index.tsx`) instead of inventing an unneeded pathless group.
- **Reason**: Confirmed with the user during `crm-web-shell` Execute (before Batch 2), after finding `CLAUDE.md`'s routing section (`createFileRoute`, `staticData`, explicit ban on `$id` for details — "use details.tsx com search: { id }") was never actually adopted by feature 1 (`foundation-tenancy-auth` shipped `createRoute`+manual composition instead), and this feature's own Design phase continued that gap (`$customerId`/`$processId` in its original Routes table) without cross-checking `CLAUDE.md`. `crm-web-shell` is the first feature adding a meaningful volume of new `apps/web` routes (6, vs. feature 1's 3) — the natural point to correct this before more routes accumulate on the wrong convention, rather than migrating later at higher cost. The reference `../DentalEase/DentalEase` already uses this exact plugin+convention (`@tanstack/router-plugin@1.168.18` resolved in its lockfile), confirming `CLAUDE.md`'s routing section was transcribed from it.
- **Trade-off**: rewrites all 4 of feature 1's existing route files (`_private.tsx`, `_private/index.tsx`, `_public/auth/index.tsx`→`auth/index.tsx`, `_public/invite/index.tsx`→`invite/index.tsx`) plus `router.tsx`, adds a new dependency (`@tanstack/router-plugin`) and a generated `routeTree.gen.ts`; every future `apps/web` route follows this from now on — no more manual composition, no more `$id` path segments for a record detail.
- **Scope**: `apps/web`, every future feature that adds a route.
- **Date**: 2026-09-05
- **Status**: active; o arquivo de layout `<nome>.tsx` ao lado da pasta `_nome/` e `details.tsx` como arquivo foram superseded pela AD-066

### AD-031
- **Decision**: CI via GitHub Actions (`.github/workflows/ci.yml`), um único job (`build-gate`) que roda em todo push/PR para `main`, executando exatamente o script `check` da raiz (`pnpm -r exec tsc --noEmit && pnpm biome check . && pnpm vitest run` — o próprio Build gate do AD-017, sem comando novo). `packageManager` (pnpm) já fixado em `package.json`; Node fica em `lts/*` (nenhuma versão de Node era fixada em lugar nenhum do repo antes desta decisão — sem precedente para fixar um número específico).
- **Reason**: `ai-gateway`'s AC AIG-43 ("golden set — gate 100% determinístico no CI") expôs que nenhuma das 4 features anteriores jamais configurou CI — achado pelo Verifier independente da feature (`validation.md`, iteração 1). Discutido e confirmado com o usuário: em vez de tratar como um fix isolado só de `ai-gateway`, resolve a lacuna de uma vez para o projeto inteiro, já que o Build gate (AD-017) é o mesmo para toda feature — um único workflow cobre todas.
- **Trade-off**: nenhuma versão de Node fixada (`lts/*` muda sozinho quando o GitHub atualiza a LTS corrente) — aceito por não haver nenhum precedente de pin no repo; fixar um número específico agora seria uma decisão nova sem base. Binário do `mongodb-memory-server` baixa da rede a cada run (sem cache) — aceitável para o volume atual de testes, revisar se o tempo de CI virar gargalo. Risco pré-existente conhecido: `apps/api`/`ai-gateway` `integration`/`e2e` projects compartilham uma única instância de `MongoMemoryServer` (`vitest.config.ts`), causando um flake intermitente já documentado — a CI pode eventualmente mostrar 1 run vermelho sem regressão real; revisitar se a taxa de flake virar incômodo prático.
- **Scope**: todo o projeto — todo push/PR para `main`, toda feature futura.
- **Date**: 2026-09-07
- **Status**: active
- **Follow-up (mesmo dia)**: `pnpm biome check .` rodava vermelho na PRIMEIRA execução do workflow — o erro de formatação pré-existente de `.specs/lessons.json` (nunca corrigido, arquivo machine-owned) tornaria a CI permanentemente vermelha, achado pelo Verifier na iteração 2 do `ai-gateway`. Corrigido com um override em `biome.json` excluindo o arquivo do linter/formatter/assist (mesmo padrão já usado para `**/*.gen.ts`), commit `4805e4b`.

### AD-036
- **Decision**: Convenção de tempo do projeto, nascida em `scheduling` e válida para toda feature futura: (1) **instante** é sempre gravado em UTC, sem exceção; (2) **regra recorrente** (ex.: "seg a sex, 08:00") não é instante e não tem UTC próprio — é gravada como hora de parede (`HH:mm`) e interpretada numa constante única de exibição, `DISPLAY_TIMEZONE = 'America/Sao_Paulo'`, exportada por `packages/db/src/scheduling.ts`; (3) a conversão hora de parede ↔ instante resolve o offset pelo `Intl.DateTimeFormat` com `timeZoneName: 'longOffset'` **na data alvo**, em duas passadas, nunca por offset fixo em string; (4) a conversão para horário local acontece só na borda de apresentação (tela e texto que a IA envia), em nenhuma outra camada. `contextBuild.ts` passa a importar `DISPLAY_TIMEZONE` em vez de repetir a string `'America/Sao_Paulo'` que já carrega hoje.
- **Reason**: Instrução literal do usuário na sessão de Discuss de `scheduling` ("evitar fuso, sempre o fuso vai ser em +0 e apenas no momento de apresentação deve ser calculado e aplicado o timezone partindo do +0"), com a ressalva técnica de que a grade semanal não é um instante — converter a regra recorrente para UTC na gravação deforma o dado (uma janela 21:00–23:00 local vira o dia seguinte em UTC e muda o dia da semana gravado, verificado por execução). O offset resolvido por `Intl` em vez de `-03:00` cravado (o que a referência DentalEase faz) mantém o cálculo correto se o horário de verão brasileiro voltar, e já funciona para outros fusos sem reescrita.
- **Trade-off**: Não existe fuso por tenant — um tenant fora do horário de Brasília (Manaus, Rio Branco) vê horários deslocados; aceito explicitamente pelo usuário. Como a matemática já resolve offset por data e por fuso nomeado, adotar fuso por tenant depois é trocar a constante por um campo, não reescrever o cálculo. Toda leitura de "agora" no domínio de agenda tem que passar pelos helpers, não por `new Date().getHours()`, sob pena de reintroduzir hora local do servidor.
- **Scope**: todo o projeto — `packages/db` (`scheduling.ts`), `packages/ai-kit` (`contextBuild.ts`), `apps/api`, `apps/web`, e qualquer feature futura que grave data/hora.
- **Date**: 2026-09-10
- **Status**: active
- **Correção (fase Tasks, 2026-09-11)**: o item (2) acima dizia que `DISPLAY_TIMEZONE` é exportada por `packages/db/src/scheduling.ts`. Ao planejar as telas, o grafo de dependências mostrou que o `apps/web` depende só de `@ethica/contracts`/`@ethica/field-engine` e nunca de `@ethica/db` — importar `packages/db` levaria Mongoose para o bundle do navegador —, e o front precisa da mesma constante para exibir horário igual ao que a IA escreve, qualquer que seja o fuso do navegador. A constante passa a ser exportada por **`packages/contracts`** (o único pacote sem dependência `@crm`, importado pelos dois backends e pelo `web`); `packages/db/src/scheduling.ts` e `contextBuild.ts` a importam de lá. Consequência de fronteira, no mesmo espírito do item (4): a API do operador recebe data e hora **em hora de parede** (`YYYY-MM-DD` + `HH:mm`) e o servidor converte para UTC com a implementação única de `packages/db`; o `apps/web` só formata UTC → exibição, nunca converte no sentido contrário.

### AD-038
- **Decision**: `apps/api` é organizado em **módulos contidos** em `src/modules/<modulo>/` (`identity`, `field-template`, `customer`, `process`, `product`, `order`, `payments`, `inbox`, `scheduling`, `kanban`). Cada módulo carrega todas as suas camadas: router, controller, service, repository e testes colocalizados. Tem também uma camada de schema por entidade (`<entidade>.schema.ts`), que concentra schemas Zod de entrada locais, re-export dos schemas de `@ethica/contracts` usados, tipos `z.infer` e tipos de saída/record. Um arquivo não-teste de um módulo só importa de outro módulo o `*.service.ts` ou o `*.schema.ts`. Dado de banco de outro módulo só chega via service do dono. Cada model/transição do `@ethica/db` tem um único módulo dono (tabela em `.specs/features/api-modules/design.md`). O grafo entre módulos é acíclico. Schemas locais do app são registrados em `modules/schema.registry.ts`, e o structural AD-010 valida a união com `@ethica/contracts`. A camada compartilhada (`config/ middlewares/ providers/ metrics/ events/`) não importa de `modules/`, exceto o composition root (`app.ts`/`server.ts`) e `events/subscribers/`. Tudo isso é verificado por `tests/structural/module-boundary.structural.test.ts`.
- **Reason**: Pedido explícito do usuário (feature `api-modules`). As camadas técnicas espalhavam cada domínio por 4 pastas, e schemas/tipos ficavam soltos nos routers. Services e repositories liam dados de outros domínios direto, com fronteiras só implícitas.
- **Trade-off**: O enriquecimento cross-módulo (nomes/telefone/payment) sai do repository e vai para o service consumidor, via service do dono: uma consulta `$in` por collection, mesma contagem de round-trips, mas mais código de junção no service. Transições multi-collection de `packages/db` (AD-033/AD-035) ficam fora da regra. `auth`, `platform` e `invite` viram um módulo só (`identity`) porque dividem User/Session/Tenant/Invite.
- **Scope**: `apps/api`; toda feature futura do api cria ou estende um módulo.
- **Date**: 2026-09-19
- **Status**: active

### AD-039
- **Decision**: Efeitos colaterais entre módulos do `api` cujo resultado a resposta HTTP não usa são **eventos de domínio in-process**. Eles passam por `src/events/`, com a mesma estrutura de `DentalEase-BackEnd/src/events`: `DomainEventBus` tipado sobre `EventEmitter` (`emit`/`on`/`off`), `DomainEventMap` em `event-types.ts`, `subscribers/*.subscriber.ts` que chamam o service do módulo consumidor e `registerAllSubscribers()` idempotente, chamado em `buildApp()`. É fire-and-forget: um handler que rejeita é logado como JSON `domain_event.handler_failed` e nunca chega ao emissor. Services importam só `events/event-bus.js`. Primeiro evento: `tenant:provisioned` → seed do template padrão de customer.
- **Reason**: Pedido explícito do usuário, espelhando o DentalEase. O emissor não conhece o consumidor, e a regra "módulo só fala com service de outro módulo" (AD-038) não precisa virar dependência de ida e volta.
- **Trade-off**: Sem garantia de entrega nem retry: um handler que falha só deixa log. Por isso, processo cujo resultado a resposta precisa continua chamada síncrona ao service do outro módulo (ex.: `notice` do cancel/reschedule de appointment). Não substitui nem contradiz AD-002: o bus é interno ao processo do `api`, sem broker nem evento entre serviços.
- **Scope**: `apps/api`.
- **Date**: 2026-09-19
- **Status**: active

### AD-054
- **Decision**: Busca de texto passa a usar MongoDB Atlas Search (`$search`), e não `$text` nem `$regex`: o operador `contains` dos segmentos e a busca `q` de cliente e produto. O banco **migra para Atlas** e o **dev local também roda Atlas Search**, trocando a imagem Docker do serviço `mongo` por uma que embute Atlas Search (candidata `mongodb/mongodb-atlas-local`, a confirmar na execução) em vez de depender da versão do Mongo. Índices de busca são provisionados por script idempotente versionado no repo, não por Mongoose. A busca fica atrás de uma interface `TextSearch`; no `$search` o filtro de tenant vai em `compound.filter`, primeiro estágio. Sem fallback silencioso para regex: banco sem suporte = `search_unavailable`. `mongodb-memory-server` não executa `$search`, então os testes de busca rodam contra a imagem Atlas local ou contra dublê da interface, e a busca só é dada como verificada contra Atlas real. Vector Search é do RAG (ADR-0043), fora daqui.
- **Reason**: pedido do usuário (2026-10-10). O repositório tinha só dois `RegExp` escapados e nenhum `$text`.
- **Trade-off**: semântica por termos analisados difere de substring (rótulo "contém termos"); o corte de produção (VM → Atlas) é operação do usuário, fora do código; testes de busca ganham dependência de Docker ou de dublê; as listas de cliente e produto mudam de comportamento quando `q` migrar.
- **Scope**: `docker-compose.yml`, `RUN_BOOK.md`, `packages/db`, `apps/api/src/modules/customer`, `apps/api/src/modules/product`. Complementa ADR-0043.
- **Date**: 2026-10-10
- **Status**: active (aprovada pelo usuário em 2026-10-10); a parte dos testes com dublê de regex foi superseded pela AD-056; a parte do dev local com imagem Docker Atlas Search foi superseded pela AD-056 e **restabelecida pela AD-059** (Atlas Local em dev e testes, cluster hospedado só em produção)

### AD-059
- **Decision**: O padrão único de banco passa a ser o **motor** MongoDB Atlas (Atlas Search) em todos os ambientes, mas **local onde for dev ou teste** e hospedado só em produção. (1) **Dev local**: o serviço `mongo` volta ao `docker-compose.yml` com `mongodb/mongodb-atlas-local:8` (healthcheck, volume `mongo-atlas-data`, porta de host 37017); `api`, `ai-gateway` e `web` dependem dele e recebem `MONGODB_URI=mongodb://mongo:27017/crm?directConnection=true` por `environment`, que se sobrepõe ao `.env`. (2) **Testes locais**: o mesmo container, banco `crm_test`, por `MONGODB_TEST_URI=mongodb://localhost:37017/crm_test?directConnection=true`; as guardas da AD-056 (nome com `test`, URI diferente da `MONGODB_URI`, limpeza recusa banco sem `test`) seguem como estão. (3) **CI**: inalterado (container `mongodb-atlas-local`, serviço `mongo-test`, sem secret). (4) **Produção**: o único ambiente em que a `MONGODB_URI` é a connection string `mongodb+srv://` do cluster hospedado no MongoDB Atlas; ela não entra no `.env.example` como valor de dev nem no compose. (5) Nenhuma mudança de código de busca: `$search`, `SEARCH_INDEXES` e `search:provision` continuam (AD-054). Mudaram só compose, `.env.example`, `RUN_BOOK.md`, mensagens e comentários.
- **Reason**: pedido do usuário (2026-10-11): a AD-056 leu "Atlas em todos os ambientes" como cluster hospedado em dev e em teste, o contrário do pretendido. O que se queria era um padrão de tecnologia (Atlas Search em todo lugar), não de hospedagem: dev e testes locais num Atlas em Docker, produção no cluster do MongoDB. Evita dois clusters na nuvem, credencial no `.env` de dev e o limite de índices do tier gratuito.
- **Trade-off**: volta um serviço pesado ao compose (imagem maior, mais memória, ~30 s para ficar `healthy`); o volume `mongo-data` do `mongo:8` não abre na imagem Atlas Local (dump/restore, como previsto na AD-055 item 10); dev e testes dividem a instância, então a limpeza dos testes só é segura pela guarda do nome `test`.
- **Scope**: `docker-compose.yml`, `.env.example`, `RUN_BOOK.md`, `apps/api/CLAUDE.md`, `packages/db/src/testDatabase.ts`, `packages/db/tests/setup/globalSetup.ts`, `apps/api/scripts/provision-search-indexes.ts`, `vitest.config.ts`, `evals/replay/cli.ts`, `docs/adr/0013-evals-golden-set-e-replay.md`. **Supersede** da AD-056 os itens (1), (2) e (5) e a parte do item (4) que previa cluster de teste na nuvem; mantém o restante (3, guardas, CI).
- **Date**: 2026-10-11
- **Status**: active; os itens (2) e (3) foram superseded pela AD-065

### AD-065
- **Decision**: O banco de testes é **derivado** da `MONGODB_URI`: mesmo servidor, banco `<banco>_test` (`mongodb://localhost:37017/crm` → `.../crm_test`). `MONGODB_TEST_URI` vira override opcional e some do `.env`/`.env.example`. A derivação só vale para `mongodb://` em `localhost`, `127.0.0.1` ou `mongo`; `mongodb+srv://` nunca é derivado. Guardas mantidas (nome com `test`, URI diferente da do app, limpeza recusa banco sem `test`). O CI expõe o serviço `mongo-test` na porta `37017` e define só `MONGODB_URI`, igual ao dev. A regra fica escrita só em `RUN_BOOK.md#banco-de-dados`; código, compose, CI e `CLAUDE.md` apenas apontam para lá.
- **Reason**: pedido do usuário (2026-10-11): duas variáveis, portas diferentes (27017 no CI e na URI fictícia do vitest, 37017 no dev) e a mesma explicação repetida em ~12 arquivos geravam divergência.
- **Trade-off**: dev e testes dependem de `MONGODB_URI` apontar para um servidor local; quem testar contra servidor remoto precisa definir `MONGODB_TEST_URI` explicitamente.
- **Scope**: `packages/db/src/testDatabase.ts`, `packages/db/tests/setup/globalSetup.ts`, `vitest.config.ts`, `.github/workflows/ci.yml`, `.env.example`, `docker-compose.yml`, `RUN_BOOK.md`, `apps/api/CLAUDE.md`, `evals/replay/cli.ts`, `docs/adr/0013-evals-golden-set-e-replay.md`. **Supersede** da AD-059 os itens (2) e (3).
- **Date**: 2026-10-11
- **Status**: active

### AD-066
- **Decision**: Padrão único de rotas do `apps/web`, documentado na skill `ethica-web-standards` (fonte única; `apps/web/CLAUDE.md` só aponta para ela). (1) Toda rota é pasta + `index.tsx`: detalhe em `details/index.tsx` (`?id=`), nunca `details.tsx`. (2) Layout pathless é `route.tsx` dentro da própria pasta (`_private/route.tsx`, `_public/route.tsx`, `_private/_admin/route.tsx`); nenhum arquivo de rota fica ao lado de pasta homônima. (3) `@components/@utils/@interface` pertencem à rota do mesmo nível: usado só por uma rota filha desce para o `@` dela; usado por 2+ rotas irmãs fica no `@` do pai; usado por outro módulo sobe para `src/components/` ou `src/lib/`. Todas as rotas existentes foram migradas.
- **Reason**: pedido do usuário (2026-10-11): o padrão estava documentado no `apps/web/CLAUDE.md` mas não era seguido (`kanban/details.tsx` ao lado de `kanban/details/`, `_admin.tsx` ao lado de `_admin/`, `professionals/@components/` servindo o `details`), e o próprio CLAUDE.md citava caminhos inexistentes (`@/components/ui/*`). Padrões trazidos do `iotlog-frontend-v2-standards`, projeto com a mesma stack.
- **Trade-off**: IDs de `createFileRoute` dos detalhes ganham barra final (`/_private/x/details/`); URLs e links não mudam. Form compartilhado entre `add` e `details` continua no `@` do pai, e não no do `details`.
- **Scope**: `apps/web/src/routes/`, `apps/web/src/components/order-status.ts`, `apps/web/CLAUDE.md`, `.agents/skills/ethica-web-standards/`, `AGENTS.md`. **Supersede** parte da AD-030 (layout `<nome>.tsx` ao lado de `_nome/`, `details.tsx` como arquivo).
- **Date**: 2026-10-11
- **Status**: active

### AD-067
- **Decision**: Complementa a AD-066: rotas do `apps/web` separam responsabilidades em `@components/` (visual), `@consts/` (valores fixos), `@hooks/` (orquestração de formulário/search), `@interface/` (schemas de search e tipos locais), `@query/` (factories de dados locais) e `@utils/` (funções puras). `index.tsx` compõe a tela. As pastas seguem o nível de uso da AD-066 e só são criadas com conteúdo real. Queries de entidades usadas por 2+ rotas permanecem em `src/query/<entidade>.ts`; não há imports entre módulos de rotas. Hooks de formulário reúnem `useForm`, resolver do contrato, mutation e submit, sem substituir factories `queryOptions` por hooks de busca. O molde de estados mantém `Card asPage` montado, filtros em `CardContent`, e resolve loading → erro com retry → vazio filtrado com limpeza ou vazio inicial → conteúdo com dados prontos.
- **Reason**: pedido do usuário (2026-10-11) para padronizar o conteúdo das páginas após a migração de pastas da AD-066, preservando comportamento, visual e asserções dos testes existentes. A skill precisa definir a separação antes do inventário e da migração por módulo.
- **Trade-off**: extração cria arquivos locais adicionais e exige atualizar imports/mocks; evita concentrar formulário, navegação e factories no `index.tsx`. `@query/` exige verificar consumidores antes de mover dados compartilhados.
- **Scope**: `apps/web/src/routes/`, `.agents/skills/ethica-web-standards/`. Fonte única dos moldes: `SKILL.md` e `references/{data-layer,page-patterns}.md` da skill.
- **Date**: 2026-10-11
- **Status**: active

### AD-068
- **Decision**: O shell privado desktop de `apps/web` passa a oferecer navegação lateral persistente por áreas do CRM, destacando a rota atual. A navegação é montada apenas com rotas existentes e obedece as mesmas regras de acesso da home; em mobile continua a dock atual. O acabamento visual mais suave fica restrito ao shell do `apps/web` e ao tema default Emerald Mauve, sem alterar `@ethica/ui` compartilhado com `apps/site` nem as escolhas de tema salvas pelo usuário.
- **Reason**: Pedido do usuário (2026-10-12) para enriquecer a interface do CRM usando padrões de navegação de CRMs modernos, incluindo RD Station, devido à dependência de breadcrumb/home no desktop e à baixa hierarquia visual relatada. As áreas e permissões já existem, então orientação consistente não exige novo domínio ou endpoint.
- **Trade-off**: Navegação persistente usa largura no desktop e requer manutenção quando uma nova área de topo é adicionada. Um conjunto único de rotas existentes evita links inválidos e estados duplicados.
- **Scope**: `apps/web` (shell privado, navegação, tokens e home). Supersede as restrições visuais da AD-027 apenas quanto ao acabamento do shell web; preserva stack, componentes, identidade verde, padrões de rota, formulários e regras do site.
- **Date**: 2026-10-12
- **Status**: active

### AD-070
- **Decision**: Supersede a AD-037. `apps/web` pode usar `Dialog` (`packages/ui/src/components/dialog.tsx`) para criar, editar e agir sobre registro, ou uma página `/add` com `apps/web/src/components/default-form-layout.tsx`; a escolha é feita caso a caso, com o usuário. Os painéis inline existentes (agendamento/bloqueio do calendário, ações do quadro kanban) são legado a migrar, não padrão a copiar.
- **Reason**: Pedido do usuário (2026-10-14) para tirar a proibição de `Dialog` e levar a edição dos painéis inline para `Dialog` ou `/add`, junto do redesign Workspace (AD-069).
- **Trade-off**: Dois padrões de criação/edição coexistem (Dialog e `/add`) e cada tela precisa justificar o seu; em troca, o conteúdo da página deixa de ser empurrado por formulários abertos no meio dela.
- **Scope**: `apps/web`. Plano de entrada: `.specs/plans/2026-10-14-telas-de-dados-e-dialogs.md`.
- **Date**: 2026-10-14
- **Status**: active

### AD-072
- **Decision**: Página de registro do `apps/web` (detalhes de entidade, relatórios, integrações) segue o layout final de três telas do `iotlog-frontend-v2` (`service-management/fas/details`, `fas/filled-os/@components/os-details.tsx`, `maintenance/list-os-done/view`): cabeçalho com rótulo em caixa alta e título a 24px, faixa de destaques com valores a 24px e seções colapsáveis de linhas rótulo/valor, em `apps/web/src/components/record.tsx`. Supersede a parte da AD-071 que mantinha a escala Workspace sem exceção tipográfica; o diretório de usuários da AD-071 continua.
- **Reason**: O usuário apontou essas telas como a versão final desejada para o layout de apresentação de dados.
- **Trade-off**: Uma exceção de escala no DESIGN.md (24px em título e valores dessas páginas) e um segundo vocabulário visual de leitura além de `Item`/`Panel`; em troca, as 12 telas falam a mesma língua e reaproveitam um componente só. Adaptações ao tema: `secondary` do IOT vira `muted` (no CRM `secondary` é a tinta azul) e a faixa usa `tabular-nums` da Inter em vez da mono.
- **Scope**: `apps/web/src/components/record.tsx`, `packages/ui/src/components/collapsible.tsx`, telas listadas em `docs/features/web-registro-dialogs/feature.md`.
- **Date**: 2026-10-14
- **Status**: active; a forma visual da faixa `RecordStats` foi superseded by AD-090

### AD-075
- **Decision**: Todo cartão de redirecionamento do `apps/web` (atalho de hub, contador do dia, primeiros passos, tarefa prioritária, registro relacionado do cliente, próxima ação, evento da jornada, board do kanban, template de campos, integração e indicador de relatório) é uma linha de `LinkList`/`LinkListItem` (`apps/web/src/components/link-list.tsx`), a partir da referência `cards.html` do usuário: moldura cinza envolvendo um cartão branco, linhas com ladrilho de ícone, título (ou número de destaque com `size="xl"`) + selos, rótulo e botão de seta. A linha inteira é o link; sem `render`, a linha é estática e sem seta. `columns` (1–4) quebra em grade a partir de `sm`. Nos relatórios, substitui a faixa `RecordStats`/`RecordStat` da AD-072 para os indicadores; o nome acessível do link passa a começar pelo valor.
- **Reason**: Pedido do usuário (2026-10-14): um componente só para todos os cartões de redirecionamento, com o layout da referência.
- **Trade-off**: O título da linha não leva o sublinhado tracejado da AD-074 (o botão de seta é o sinal de link, como já era no `Item` com `render={<Link/>}`); os relatórios perdem a faixa de destaques entre fios. `ItemGroup` segue para listas que não são destinos.
- **Scope**: `apps/web/src/components/link-list.tsx` e as telas citadas; testes de relatório ajustados ao novo nome acessível.
- **Date**: 2026-10-14
- **Status**: active; supersede a AD-072 só no uso de `RecordStats` para indicadores de relatório

### AD-077
- **Decision**: Toda listagem em tabela do `apps/web` usa o painel `DataTable` (`apps/web/src/components/data-table.tsx`), a partir do `table.html` do usuário (um data-grid): cartão com a toolbar de busca/filtros no topo, fio, tabela encostada nas bordas e paginação (`TablePagination`) como rodapé abaixo de um fio. O loading e o estado vazio ficam dentro do painel, com respiro. Os primitivos `Table*` de `packages/ui/src/components/table.tsx` seguem a referência: cabeçalho sem faixa (só fio inferior, texto secundário, 32px), linha com hover `muted/40` e fio na célula (`border-separate`), célula `px-2 py-1.5`, primeira/última coluna com 16px de borda. Fora do `DataTable` a tabela mantém a própria moldura; dentro dele (`in-data-[slot=data-table]`) a perde. Coluna ordenável usa `DataTableSortButton` (botão fantasma com seta dupla, ou seta da direção) e `aria-sort` via `sortAria` no `<th>`. Aplicado em clientes, tarefas, processos, catálogo e pedidos.
- **Reason**: Pedido do usuário (2026-10-14): tornar o design do `table.html` a tabela padrão do sistema.
- **Trade-off**: A família tipográfica dos primitivos continua a do sistema (AD-073), não o `text-sm` sans da referência. Toolbar de colunas, ações em lote, seleção por checkbox e colunas fixas da referência ficaram de fora — nenhuma listagem tem esses recursos. As outras tabelas (importação, conhecimento, profissionais, espaços, conversas, itens do pedido, pagamentos) ganham o novo estilo de cabeçalho/linha pelos primitivos, mas ainda não estão no painel `DataTable`.
- **Scope**: `apps/web/src/components/{data-table,table-pagination}.tsx`, `packages/ui/src/components/table.tsx`; páginas e `@components/*-table.tsx` de `customers/list`, `activities/list`, `processes/list`, `products`, `orders`. Supersede a linha "Tables" do `apps/web/DESIGN.md`.
- **Date**: 2026-10-14
- **Status**: active

### AD-078
- **Decision**: O conteúdo das células de toda tabela do `apps/web` segue as linhas-modelo do usuário (`line.html`, `premium line.html`), com as peças de `apps/web/src/components/data-table.tsx`: `TableIdentity` na coluna principal (avatar com iniciais para pessoa/empresa, ladrilho de ícone para coisa; título 500 em uma linha, link quando navega; linha de apoio em 12px), `TableStack` para valor + linha de apoio (data/hora, tempo/desde, total/quantidade), `TableIconText` para ícone + texto discreto, `TableStatus` (selo suave com bolinha; `variant` para status de domínio, `color` para status do tenant) e `TableRowActions`/`TableRowAction` (menu ⋮ que não propaga o clique da linha). Dentro do `DataTable` a linha tem 56px. `ItemDescription` ganha `size="sm"` (12px). Ícone por tipo de tarefa em `ACTIVITY_TYPE_ICON` (`apps/web/src/components/activity-labels.ts`). Aplicado em clientes (nome + documento, telefone, status, cliente desde, menu Detalhes/Novo processo/Nova tarefa), tarefas, processos, catálogo e pedidos.
- **Reason**: Pedido do usuário (2026-10-14): a AD-077 copiou só a moldura da tabela; o principal era a apresentação do conteúdo do `TableBody`.
- **Trade-off**: Texto longo corta em uma linha com reticências (o valor completo fica no detalhe). No celular a identidade tem largura mínima de 176px e a tabela rola de lado em vez de espremer as colunas. Atraso da próxima ação do processo virou texto na linha de apoio ("Atrasada · prazo"), não selo. Checkbox de seleção e variação percentual da referência ficaram de fora — nenhuma listagem tem esses dados.
- **Scope**: `apps/web/src/components/{data-table,activity-labels}.tsx`, `packages/ui/src/components/{item,table}.tsx`; colunas/tabelas de `customers/list`, `activities/list`, `processes/list`, `products`, `orders`; dois testes de `processes/list` ajustados (responsável fora do `td` direto, atraso na linha de apoio).
- **Date**: 2026-10-14
- **Status**: active

### AD-079
- **Decision**: Ação irreversível (remover, arquivar, rejeitar) no `apps/web` nunca dispara no primeiro clique: abre o `ConfirmDialog` (`apps/web/src/components/confirm-dialog.tsx`, sobre o `FormDialog`). Formulário curto de ação sobre um registro (cancelar, remarcar, reabrir tarefa; motivo da rejeição de pedido) também é `FormDialog`, não bloco inline na página.
- **Reason**: Pedido do usuário (2026-10-15): cliente, produto, rejeição de pedido, card e coluna do kanban apagavam sem confirmação, e alguns formulários ainda empurravam a página.
- **Trade-off**: Um clique a mais em cada remoção. Rejeitar pedido na lista e na inbox só confirma (sem motivo); o motivo continua só no detalhe do pedido. Fora do escopo, por já estarem em Dialog: confirmação em dois cliques de `saved-views`, remoção de bloqueio e cancelar/remarcar agendamento.
- **Scope**: `confirm-dialog.tsx`; `customers|products|orders|activities|kanban|inbox` e `_admin/{custom_fields,integrations/knowledge}` (`details/`); testes ajustados para o clique de confirmação.
- **Date**: 2026-10-15
- **Status**: active; estende a AD-070

### AD-083
- **Decision**: Supersede a AD-082 nos pontos de fonte, topo e indicadores. Geist + Geist Mono substituem Inter/IBM Plex Mono; captions, cabeçalhos de tabela e rótulos de grupo voltam a sans. A faixa superior (breadcrumb + menus) é removida: `SidebarTrigger` e menu de usuário vivem na sidebar, o breadcrumb é o título do `CardHeader`, na mesma linha das ações. Recortes salvos viram abas. Listagens de clientes, tarefas, processos, catálogo e pedidos exibem KPIs por contagem real vindos de endpoints `GET /<entidade>/stats`. `Button`, `Badge` e abas existem só em `@ethica/ui`; os wrappers de `apps/web/src/components` são removidos. AD-073 (ItemTitle/ItemDescription) segue valendo.
- **Reason**: O usuário quer o resultado idêntico à referência e menos componentes customizados, com identidade nos componentes base.
- **Trade-off**: Os endpoints de stats mostram o panorama do tenant (não o recorte da tela); sparklines e ações em lote seguem fora até haver dados/fluxos.
- **Scope**: `apps/web`, `packages/ui`, `packages/contracts`, `apps/api` (módulos customer, activity, process, product, order).
- **Date**: 2026-10-16
- **Status**: active

### AD-085
- **Decision**: Supersede AD-084 no período de comparação. A faixa da lista de clientes mostra a série diária dos últimos 30 dias e compara o volume de novos registros nos 30 dias anteriores; os status seguem como fotografia atual e não recebem tendência sem histórico próprio.
- **Reason**: O usuário definiu a janela desejada como 30 dias contra os 30 dias anteriores.
- **Trade-off**: A tendência cobre criação de clientes, não mudanças de status. Quando o período anterior não tem registros, a direção continua visível, mas não há percentual.
- **Scope**: `apps/api/src/modules/customer/`, `packages/contracts/src/schemas/listStats.schema.ts`, `apps/web/src/components/record.tsx` e listagem de clientes.
- **Date**: 2026-10-17
- **Status**: active

### AD-086
- **Decision**: Supersede AD-083 apenas na exclusão de sparklines das listagens. Indicadores de catálogo, tarefas, processos e pedidos podem mostrar séries diárias de eventos reais, com 30 dias de exibição e comparação por período anterior ou pela média diária dos 30 dias anteriores. O número principal permanece a contagem atual. Tooltips nomeiam o evento medido; estados sem histórico de transição confiável continuam como fotografia atual e podem usar régua de proporção. As janelas desta extensão seguem `DISPLAY_TIMEZONE`; a série de clientes passa a usar o mesmo helper temporal.
- **Reason**: O usuário pediu a linguagem visual de clientes nas demais listagens e média diária para tarefas e processos; modelos existentes guardam datas de criação e de alguns marcos, mas não todos os snapshots de estado.
- **Trade-off**: Uma série de registros que estão atualmente num estado não reconstrói o estado daquele dia. Reabertura e mudança de estado removem o registro da coorte atual; a descrição do tooltip evita chamá-la de snapshot histórico.
- **Scope**: `packages/db/src/dailyTrend.ts`, `packages/contracts/src/schemas/listStats.schema.ts`, stats dos módulos customer/product/activity/process/order e faixas correspondentes em `apps/web`.
- **Date**: 2026-10-17
- **Status**: active

### AD-087
- **Decision**: Supersede a AD-074 na API de texto. Todo texto visível de `apps/web` continua em `ItemTitle` ou `ItemDescription`, com família, tamanho, peso e cor padrão nos dois primitivos. Variações pontuais usam `className` diretamente no uso, sem props tipográficas (`size`, `weight`, `tone`, `caption`, `clamp`, `multiline`, `nowrap`, `link`, `arrow`). `as` mantém a tag semântica e `render` compõe links e botões. Setas de redirecionamento são ícones explícitos no conteúdo. A direção visual vigente de AD-082/083 permanece.
- **Reason**: O usuário pediu a simplicidade do padrão DentalEase: uma base visual sólida com estilização local pequena, sem uma matriz de variantes no componente compartilhado.
- **Trade-off**: Ajustes visuais locais ficam explícitos em cada consumidor e não têm a uniformidade rígida das props anteriores. A varredura de tipografia verifica wrappers de texto e deixa de rejeitar classes nos dois componentes.
- **Scope**: `packages/ui/src/components/{item,form,label}.tsx`, `apps/web/src/**`, `.agents/skills/{ethica-item-typography,ethica-web-standards}/`, `apps/web/DESIGN.md`.
- **Date**: 2026-10-17
- **Status**: active

### AD-088
- **Decision**: Supersede a AD-087 apenas no `as`. `ItemTitle` renderiza `div` e `ItemDescription` renderiza `p`; `as`, `htmlFor` e o tipo `TextTag` saem dos dois. `render` fica como único ponto de troca de tag, para a semântica que pede (`h2`, `dt`, `dd`, `legend`, `label`) e para compor `Link`/`a`/`button`. Onde antes havia `as="span|div|p"` o componente é usado direto. `h1` como tag padrão do título foi descartado: o título está em quase todo texto de peso (células, `dt`/`dd`, itens de menu) e `h1` em `button`/`dt`/`span` é HTML inválido.
- **Reason**: O usuário pediu menos props e a simplicidade do DentalEase, onde o título é `div` e a descrição `p`, sem `as`.
- **Trade-off**: Texto que ficava em `span` dentro de botão ou linha corrida passa a ser bloco (`p`/`div`); `label`, `h2` e `legend` por `render` pedem `biome-ignore` pontual, porque o Biome não enxerga o conteúdo através do `render`.
- **Scope**: `packages/ui/src/components/{item,label,form}.tsx`, `apps/web/src/**`, `.agents/skills/ethica-item-typography/SKILL.md`.
- **Date**: 2026-10-17
- **Status**: active

### AD-089
- **Decision**: Todo link de texto para outra tela usa `AppLink` (`apps/web/src/components/app-link.tsx`): `<Link/>` de verdade sobre `ItemTitle` (padrão) ou `ItemDescription` (`as="description"`), com a classe `link` (`apps/web/src/theme.css`: cor `--link` `#1c2638`, azul escuro quase preto e pouco saturado, sublinhado `dashed` sempre visível) e `ArrowUpRight` ao final. Não se monta mais `ItemTitle render={<Link/>}` + seta à mão. Cada célula de `RecordStat` que leva a outra tela ganha o mesmo estilo. Em tabela, a linha inteira abre o detalhe do próprio registro (`onClick` na `TableRow` + `cursor-pointer`) e a coluna de identidade só leva `link` (`TableIdentity`) quando o destino é outro registro (ex.: o comprador em Pedidos); esse link não propaga o clique para a linha. Supersede só a parte de link da AD-087 (`text-impact hover:underline`); a AD-087 segue valendo para o resto do texto.
- **Reason**: o usuário viu o mesmo link com estilos diferentes (sem sublinhado, sem seta, só no hover) conforme a tela, e links na tabela que só respondiam ao clique no texto.
- **Trade-off**: `AppLink` fixa a seta e o sublinhado; um link de voltar ou sem destino de registro continua `ItemTitle` com a classe `link` e sem seta. Linha de tabela clicável e link na linha convivem: o link só existe quando o destino difere da linha.
- **Scope**: `apps/web/src/components/{app-link,data-table,record}.tsx`, `apps/web/src/theme.css`, `apps/web/src/routes/_private/**` (links de registro), `apps/web/DESIGN.md`, `.agents/skills/{ethica-item-typography,ethica-web-standards}/`.
- **Date**: 2026-10-17
- **Status**: active

### AD-090
- **Decision**: A página de registro do `apps/web` passa a ter um modelo só, o das telas do `iotlog-frontend-v2` (`maintenance/list-os-done/view`, `fas/filled-os/@components/os-details.tsx`), com toda a estética dentro de `apps/web/src/components/record.tsx`: (1) `RecordStats` padrão (`variant="ruled"`) é a faixa entre fios em cima e embaixo, com divisória vertical entre as células a partir de `md`, rótulo em caixa alta (caption) e valor a 24px; (2) `RecordHeadingGroup` põe vários pares rótulo/título lado a lado no cabeçalho (ex.: ordem + embarcação); (3) `RecordTable`/`RecordTableRow`/`RecordTableCell`/`RecordTableMedia` são a lista livre do checklist da OS concluída: título a 24px, linhas entre fios, ícone de situação tingido e células rótulo-sobre-valor alinhadas em colunas. A faixa de indicadores das listagens (sparkline, régua, tendência) continua com a superfície cinza da AD-083/086, agora explícita em `variant="band"`. A tela só passa dados: nenhum `className` de identidade nos usos. Supersede a forma visual da faixa da AD-072 (superfície cinza sem divisórias nos detalhes); o resto da AD-072 segue.
- **Reason**: o usuário comparou o render atual (faixa cinza sem fios nem divisórias) com as telas do IOT e pediu o modelo do IOT, mais rico, num componente base que espalhe a mesma estética pelo sistema.
- **Trade-off**: dois visuais para `RecordStats` (`ruled` nos registros, `band` nas listagens) em vez de um, para não perder as sparklines e réguas das listagens. `RecordTable` é `<table>` sem cabeçalho (o rótulo vai em cada célula, como no IOT), o que repete o rótulo por linha em troca de leitura sem olhar para o topo. Faixa com mais células que colunas quebra linha e a divisória da primeira célula da linha nova fica à esquerda.
- **Ajuste (2026-10-18)**: `RecordHeading` ganha `badge` (selo ao lado do rótulo) e o detalhe do cliente usa o par da direita do cabeçalho para "Cliente desde", com telefone, status e contagens do `/overview` na faixa.
- **Scope**: `apps/web/src/components/record.tsx`, as cinco `*-overview.tsx` das listagens (`variant="band"`), `apps/web/src/routes/_private/_admin/custom_fields/details/@components/template-view.tsx` (campos em `RecordTable`), `apps/web/DESIGN.md`, `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-10-17
- **Status**: active

### AD-091
- **Decision**: Grupos de leitura com rótulo/valor nos detalhes usam `ProductSpecs` (`apps/web/src/components/product-specs.tsx`), o bloco `@shadcnblocks/product-specs1` com os dados de exemplo removidos: "Expandir tudo · Recolher tudo" à direita, cada grupo em cartão `rounded-lg border` com ícone, nome, ação opcional e uma tabela simples (rótulo `text-muted-foreground` em metade da largura, valor `font-medium`). O grupo aceita `description` sob o rótulo, `children` no lugar das linhas (formulário, tabela de itens, vazio, erro, carregando) e `footer` (paginação). A tela passa os grupos como dados num único `ProductSpecs`. Aplicado em processo (histórico + valores com o formulário de edição dentro do grupo), tarefa, produto, pedido, etapas do modelo de campos e cliente (informações + próxima ação, processos, conversas, pedidos e agendamentos do `/overview`). Supersede o `RecordSections`/`RecordSection`/`RecordField`/`RecordEntry` da AD-072/AD-090; cabeçalho e faixa (`RecordHeader`, `RecordStats`) e o `RecordTable` dos campos seguem.
- **Reason**: o usuário comparou o render adaptado ao design system (cartão dentro de cartão pelo `Table` do `@ethica/ui`, título a 24px, embrulhos tipográficos) com o bloco instalado puro e pediu o bloco como está, sem os textos de exemplo, com menos estrutura.
- **Trade-off**: os textos do componente são `span`/`td` como no bloco, fora da regra de `ItemTitle`/`ItemDescription` (AD-073/AD-088); o `Table` do `@ethica/ui` não é usado nas linhas (ele traz moldura própria) e a tabela de itens do pedido perde a moldura por `data-slot="data-table"`. O `CLI` do shadcn pede para sobrescrever `collapsible`/`table` do `@ethica/ui` e adiciona um pacote `cn` falso: o componente foi trazido à mão, sem aceitar essas mudanças. 
- **Ajuste (2026-10-18)**: `RecordSections`/`RecordSection`/`RecordField`/`RecordEntry` saíram de `record.tsx`; os últimos usos (modelos aprovados do WhatsApp e grade semanal do profissional) viraram grupos do `ProductSpecs`.
- **Scope**: `apps/web/src/components/{product-specs,record}.tsx`, `apps/web/src/routes/_private/{processes,activities,products,orders,customers}/details/@components/`, `apps/web/src/routes/_private/_admin/integrations/whatsapp/index.tsx`, `apps/web/src/routes/_private/schedule/professionals/details/@components/professional-details-view.tsx`, `apps/web/src/routes/_private/_admin/custom_fields/details/@components/template-view.tsx`, `apps/web/components.json` (registro `@shadcnblocks`).
- **Date**: 2026-10-18
- **Status**: active

### AD-092
- **Decision**: `DefaultEmptyData` (`apps/web/src/components/default-empty-data.tsx`) tem só `title`, `description` e `action`. Sem moldura de cartão: ilustração isométrica (do `default exemple.html`), título, descrição e no máximo uma ação, sem borda. Padrões: título "não encontrado" e descrição "altere a filtragem ou adicione novos dados". "Tentar de novo" e "limpar filtros" são `Button` passados em `action` pela tela.
- **Reason**: o `reason` (empty/filtered/error), o texto legado e os callbacks `onRetry`/`onClearFilters` geravam ramificações no componente; a tela diz diretamente o que mostrar.
- **Trade-off**: cada tela com erro ou filtro monta o próprio botão; a descrição padrão não combina com erro de carga, então telas de erro podem passar `description`.
- **Scope**: `apps/web/src/components/default-empty-data.tsx` e todos os usos em `apps/web/src/routes/`. Supersede o `reason` do ENR-01.
- **Date**: 2026-10-18
- **Status**: active

### AD-093
- **Decision**: Controles têm duas alturas escolhidas pelo contexto: **ação** `h-8` (barra de ferramentas, cabeçalho, rodapé, menus) e **campo** `h-11` (formulário/grade de filtros, ao lado de `Input`). Cada primitivo tem como padrão o seu contexto natural e uma `size` para o oposto: `Button` padrão `h-8` + `size="field"` `h-11`; `SelectTrigger` padrão `h-11` + `size="compact"` `h-8` (nova); `Input` só `h-11`; `ToggleGroup` só `h-8`. Regra e motivação em `.agents/skills/ethica-web-standards/references/visual.md` ("Altura dos controles").
- **Reason**: o `SelectTrigger` só tinha `default` (`h-11`) e `sm` (`h-7`), então os filtros da barra do calendário ficavam mais altos que o `ToggleGroup` e os botões da mesma linha.
- **Trade-off**: os nomes não são simétricos (`field` no Button, `compact` no Select) porque o padrão de cada componente segue o uso dominante; trocar o padrão do Select exigiria `size` em ~40 formulários.
- **Scope**: `packages/ui/src/components/select.tsx`, `apps/web/src/routes/_private/schedule/calendar/@components/calendar-toolbar.tsx`.
- **Date**: 2026-10-18
- **Status**: active

### AD-094
- **Decision**: Página-hub que lista destinos (kanban `/kanban`, modelos de campos `/custom_fields`) abre com `PageIntro` (`apps/web/src/components/page-intro.tsx`) e lista os destinos em `LinkCardList`/`LinkCard` (`apps/web/src/components/link-card.tsx`), a partir do `cards-aligh.html` do usuário. `PageIntro`: título e descrição da página, depois um cartão com ilustração à esquerda (decorativa, `aria-hidden`), título e texto do que a tela permite e uma linha de recursos com ícone. `LinkCard`: linha sem moldura, separada por fio, com ladrilho de ícone quadrado, título, linha de apoio "A / B" (`meta`) e `ArrowUpRight`; a linha inteira é o link (`render={<Link/>}`). Nessas telas o `CardHeader` leva só o título e a ação principal (`CardAction`, mesmo padrão das listas), a descrição vive na introdução, e o conteúdo fica em coluna `max-w-4xl` alinhada à esquerda com `pb-24` no fim. Supersede a AD-075 só para essas duas telas: `LinkList`/`LinkListItem` segue nos demais cartões de redirecionamento.
- **Reason**: o usuário achou os cartões em grade de `LinkList` pobres e trouxe um layout de listagem (vaga em destaque + linhas) para dar à página uma introdução e uma lista mais limpa e premium.
- **Trade-off**: a ilustração de cada página é um componente próprio (`fields-illustration.tsx`, `boards-illustration.tsx`) em vez de foto; o bloco "em destaque" do modelo (selo, local, botão "Apply") não foi reproduzido porque não há dado equivalente; `LinkCard` não tem selos nem avatar, diferente do `LinkListItem`.
- **Scope**: `apps/web/src/components/{link-card,page-intro}.tsx`, `apps/web/src/routes/_private/_admin/custom_fields/index.tsx` (e `@components/fields-illustration.tsx`), `apps/web/src/routes/_private/kanban/index.tsx` (e `@components/boards-illustration.tsx`); remove `template-list.tsx` e `use-templates-page.ts`.
- **Date**: 2026-10-19
- **Status**: active

### AD-095
- **Decision**: Todo `index.tsx` que redireciona para as páginas de um módulo (`/customers`, `/activities`, `/processes`, `/schedule`, `/kanban`, `/custom_fields`) segue o mesmo molde: `PageIntro` + `LinkCardList`/`LinkCard` (`apps/web/src/components/link-card.tsx`), usados direto. `LinkCard` é um cartão com moldura (`rounded-xl border`, ladrilho de ícone, título, apoio opcional, `ArrowUpRight`) em grade de duas colunas a partir de `sm`; o cartão do `PageIntro` tem altura fixa (`lg:h-80`, `min-h-152` no mobile) para ficar igual em todos os hubs. Supersede a AD-094 só no formato da lista (linhas separadas por fio viram grade de cartões) e o `ItemGroup`/`Item` dos hubs de módulo. `LinkList`/`LinkListItem` segue nos cartões de redirecionamento da home e dos relatórios.
- **Reason**: o usuário aprovou o novo layout (`design.html`, com o recorte do ladrilho tirado do `dusk-team-1` da Tailark) e pediu que ele seja o padrão dessas páginas.
- **Trade-off**: altura fixa exige que texto novo do `PageIntro` caiba nela; os hubs não mostram descrição por destino, só ícone e título.
- **Scope**: `apps/web/src/components/{link-card,page-intro}.tsx`, `apps/web/src/routes/_private/{customers,activities,processes,schedule,kanban}/index.tsx`, `apps/web/src/routes/_private/_admin/custom_fields/index.tsx`, `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-10-19
- **Status**: active

### AD-097
- **Decision**: A conta da pessoa logada (`/account`: foto, nome, senha) escreve só em `/me/*` (`PATCH /me/profile`, `PUT /me/password`, `PUT`/`DELETE /me/avatar`, módulo `identity`, `account.*`). A foto é recortada e reduzida no navegador para 256×256 WebP (JPEG se o navegador não codifica WebP) e guardada no próprio `User` como data URL (`avatar`, `select: false`) com `avatarUpdatedAt`; `GET /auth/users/:id/avatar` devolve os bytes (mesmo tenant, `Cache-Control: immutable`) e `GET /auth/users`, `/auth/users/directory` e `/auth/session` trazem só `avatar` = caminho com `?v=`. No `apps/web`, o responsável de qualquer item aparece com `UserChip` (`apps/web/src/components/user-chip.tsx`, a partir do `@reui/c-avatar-25`: pílula com borda, avatar e o nome no lugar da contagem), que acha a foto pelo `assignee` no `usersQuery` (já em cache, agora com `staleTime` de 5 min); os endpoints de tarefa, processo, card e conversa não mudam. Tarefas mostram o responsável também no escopo "minhas" (sai o `showAssignee`).
- **Reason**: o usuário pediu foto, nome e senha editáveis e o avatar do responsável em todo kanban e lista; o nome já vinha resolvido, mas o escopo "minhas" escondia o responsável.
- **Trade-off**: a foto mora no Mongo (sem S3/CDN), limitada a 100 mil caracteres para caber no `express.json` padrão; a imagem é carregada por `<img>` com o cookie da sessão, então segue a mesma regra de cookie cross-site das demais chamadas. Trocar a senha encerra as outras sessões da pessoa. O componente foi trazido à mão (o CLI do shadcn sobrescreveria o `avatar` do `@ethica/ui`).
- **Scope**: `packages/db/src/models/user.model.ts`, `packages/contracts/src/schemas/account.schema.ts`, `apps/api/src/modules/identity/{account.*,auth.*}`, `apps/web/src/components/{user-chip,user-menu}.tsx`, `apps/web/src/routes/_private/account/`, kanbans e listas de tarefas, processos, quadros e inbox. Spec em `.specs/features/user-account/`.
- **Date**: 2026-10-19
- **Status**: active

### AD-098
- **Decision**: Tenant `suspended` é barrado em `authenticateSession` (`apps/api/src/middlewares/authentication.middleware.ts`) com `403 tenant_suspended` no request seguinte, inclusive em `GET /auth/session` e no handshake do WebSocket do inbox; `provisioned` continua passando. `POST /auth/signout` segue sem `validToken`, então sair funciona com o tenant suspenso. No `apps/web`, o guard de `_private` manda esse caso para a tela pública `/suspended` (explicação + "Sair") em vez de `/auth`. Toda rota de tenant exige papel: `/customers` (exceto o DELETE, que é `isAdmin`), `/processes`, `/activities`, `/saved-views`, a leitura de `/field-templates` e `GET /channels/templates` passam a usar `canOperate`; usuário com `role: []` recebe 403 em tudo do tenant.
- **Reason**: a AD-014 prometia que a suspensão valia no request seguinte e o código ignorava `status`; as rotas sem guarda eram a exceção ao padrão `canOperate` do resto da API. O usuário escolheu 403 (a sessão é válida, voltar ao login só repetiria o ciclo), só `suspended` (`provisioned` precisa do aceite do primeiro admin) e uma tela dedicada.
- **Trade-off**: um usuário sem papel não vê mais nem a lista de clientes; o web distingue o caso comparando a mensagem traduzida de `tenant_suspended`, já que `/auth/session` não tem outra causa de 403.
- **Scope**: `apps/api/src/middlewares/authentication.middleware.ts`, routers de `customer`, `process`, `activity`, `saved-view`, `field-template` e `inbox/channel`, `packages/contracts/src/response/messages.ts`, `apps/web/src/routes/_private/route.tsx`, `apps/web/src/routes/_public/suspended/`, `.agents/skills/ethica-permissions/SKILL.md`.
- **Date**: 2026-10-23
- **Status**: active

### AD-102
- **Decision**: Fundação do Ethica (gestão de perícias judiciais trabalhistas, cíveis e federais + prospecção via Datajud) a partir da base do checkduplo: harness (AGENTS/CLAUDE/GEMINI, skills `ethica-*`, hooks, CI, docs gateway), arquitetura do back (módulos contidos + event bus) e do front (rotas pasta+`index.tsx`, pastas `@`, componentes default), identidade visual e configurações. Só `apps/api` e `apps/web` nesta fase; o domínio de CRM (clientes, processos, inbox, pedidos, kanban, campos dinâmicos, IA do WhatsApp) **não** veio. Domínio inicial: módulos `pericia`, `agenda`, `financeiro`, `prospeccao` + `identity` portado.
- **Reason**: o usuário quer começar a criar páginas e processos novos já com os padrões e a identidade do projeto de referência, sem herdar domínio que não é dele.
- **Trade-off**: algumas ADs herdadas citam telas que não existem aqui; valem pelo princípio (ver cabeçalho). Campos dinâmicos por tenant (AD-003/AD-019 do checkduplo) ficaram de fora — perícia tem schema fixo.
- **Scope**: todo o projeto; `.specs/plans/2026-10-29-fundacao-ethica.md`, `docs/features/fundacao-ethica/feature.md`.
- **Date**: 2026-10-29
- **Status**: active

### AD-103
- **Decision**: Complementa a AD-036. **Data de calendário** (prazo do laudo, data da nomeação, vencimento e liquidação de lançamento) trafega e é gravada como texto `YYYY-MM-DD` no fuso de exibição, não como instante. Só o que tem hora (início/fim de compromisso) é `Date` em UTC; a entrada de hora continua em hora de parede (`date` + `time`) convertida no service com `wallClockToUtc` (`packages/db/src/time.ts`). Schemas em `packages/contracts/src/schemas/date.schema.ts`.
- **Reason**: prazo judicial é um dia, não um instante; gravar meia-noite UTC mudaria o dia na tela (UTC−3). Texto `YYYY-MM-DD` ordena e compara lexicograficamente, então filtros de vencido/próximos 7 dias são `$lt`/`$lte` simples.
- **Trade-off**: duas representações de tempo no banco; quem cria campo novo precisa escolher (dia → `YYYY-MM-DD`, momento → `Date`).
- **Scope**: `packages/contracts`, `packages/db/src/models/{pericia,lancamento}.model.ts`, `apps/web/src/components/date-picker.tsx`.
- **Date**: 2026-10-29
- **Status**: active

### AD-104
- **Decision**: Gráficos com **recharts 3** através do primitivo `chart` do `packages/ui` (`ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, molde do shadcn). Cores sempre por token (`var(--chart-1..5)`, `var(--destructive)`) via `config`; a tela passa dados prontos. Gráfico usado por 2+ módulos mora em `apps/web/src/components/` (ex.: `fluxo-financeiro-chart.tsx`).
- **Reason**: o checkduplo não tinha biblioteca de gráfico (só sparkline em SVG); o pedido inclui gráficos de fluxo de caixa e distribuição de perícias. recharts é o que o `chart` do shadcn usa e casa com os tokens do tema.
- **Trade-off**: +~100 kB no bundle das telas com gráfico (code splitting por rota limita o impacto).
- **Scope**: `packages/ui/src/components/chart.tsx`, `apps/web/src/components/fluxo-financeiro-chart.tsx`, `apps/web/src/routes/_private/{index,financeiro/relatorios}`.
- **Date**: 2026-10-29
- **Status**: active

### AD-105
- **Decision**: Prospecção usa a **API Pública do Datajud (CNJ)** chamada só pelo `apps/api` (`providers/datajudClient.ts`, injetado em `buildApp`), com a chave em `DATAJUD_API_KEY` (sem chave ⇒ 503 `datajud_not_configured`, o resto do app funciona). A busca é `POST /prospeccao/datajud/search` (por tribunal, termo em movimentos/assuntos/classe, órgão julgador; paginação `search_after`), com rate limit por tenant+IP, e **não persiste** resultado. O que interessa vira `Oportunidade` (collection própria, única por tenant+número); converter cria a `Pericia` por chamada direta ao `periciaService` (a resposta precisa do id) e marca a oportunidade `convertida`.
- **Reason**: o Datajud tem cota e é a fonte da verdade do processo; guardar só o que o perito escolheu evita espelhar o índice do CNJ. A chave nunca vai ao front.
- **Trade-off**: o formato da consulta Elasticsearch (`multi_match` em `movimentos.nome`/`assuntos.nome`/`classe.nome`, ordenação por `@timestamp`) segue a documentação pública e precisa ser validado contra a API real com chave; não há busca por data de ajuizamento ainda.
- **Scope**: `apps/api/src/providers/datajudClient.ts`, `apps/api/src/modules/prospeccao/`, `packages/contracts/src/schemas/prospeccao.schema.ts`, `apps/web/src/routes/_private/prospeccao/`.
- **Date**: 2026-10-29
- **Status**: superseded by AD-281

### AD-106
- **Decision**: Efeitos entre módulos do domínio por evento (AD-039): `pericia:created` com `prazoLaudo` ⇒ a `agenda` cria o compromisso automático "Entrega do laudo" (18:00 do dia do prazo, `origem: 'automatico'`); `pericia:honorarios_fixados` (valor fixado novo ou alterado) ⇒ o `financeiro` lança a receita prevista `honorarios_fixados` com vencimento em 30 dias. Grafo de dependência: `agenda`, `financeiro` e `prospeccao` dependem do service de `pericia`; `pericia` não depende de ninguém. Enriquecimento com número do processo é uma consulta `$in` por lote (`findNumerosByIds`).
- **Reason**: a resposta de criar/editar perícia não usa o compromisso nem o lançamento; o evento mantém `pericia` sem conhecer os consumidores e evita ciclo.
- **Trade-off**: falha do subscriber só aparece no log (`domain_event.handler_failed`); alterar o honorário fixado de novo cria um segundo lançamento (o anterior fica para o perito cancelar).
- **Scope**: `apps/api/src/events/`, `apps/api/src/modules/{pericia,agenda,financeiro}`.
- **Date**: 2026-10-29
- **Status**: active; a parte `pericia:created` ⇒ compromisso "Entrega do laudo" foi superseded pela AD-109, e o trade-off do segundo lançamento ao alterar o honorário fixado foi superseded pela AD-111

### AD-107
- **Decision**: O financeiro (`/financeiro/*` na API e no web) é restrito a `admin` e `manager`; perícias, agenda e prospecção são de qualquer papel do tenant (`canOperate`); excluir perícia é só `admin`. No web, a guarda é o `route.tsx` de layout de `financeiro/` e os blocos financeiros da home/detalhe somem para `operator`.
- **Reason**: honorários e despesas são dado sensível do escritório; a operação (vistoria, prazo, prospecção) é trabalho de toda a equipe.
- **Trade-off**: operador não vê se a perícia já foi paga; se precisar, é um booleano na resposta da perícia, não acesso ao financeiro.
- **Scope**: `apps/api/src/modules/financeiro/lancamento.router.ts`, `apps/web/src/routes/_private/financeiro/route.tsx`, `apps/web/src/routes/_private/@utils/home-access.ts`.
- **Date**: 2026-10-29
- **Status**: superseded by AD-137 (papéis de domínio viram a matriz de permissões)

### AD-108
- **Decision**: Permissões do tenant passam a ser uma **matriz perfil × módulo × ação** (acessar, visualizar, editar, inserir, excluir). Os perfis de equipe (equivalentes a "equipe técnica" e "secretaria") têm valores pré-selecionados diferentes, e o cadastro de um membro sempre passa pela etapa de conferir/ajustar as permissões. O primeiro acesso do escritório é administrador e é quem gerencia as permissões dos perfis.
- **Reason**: definido pelo usuário em 2026-10-31 a partir do benchmark da Jusperia; os papéis fixos não cobrem escritórios em que a secretaria cuida do financeiro e da agenda e a equipe técnica cuida de perícias e laudos.
- **Trade-off**: substitui a checagem por papel fixo (`checkRole`, `canOperate`) por consulta à matriz em toda rota e tela; quando aceita, supersede a parte de AD-107 que fixa o financeiro em `admin`/`manager`. Precisa de spec própria e de migração dos usuários atuais.
- **Scope**: `apps/api/src/modules/identity/`, `apps/api/src/middlewares/`, `apps/web` (guardas de rota e ações), `.agents/skills/ethica-permissions/SKILL.md`; origem `.specs/features/benchmark-jusperia/2026-10-31-jusperia-inventario.md`.
- **Date**: 2026-10-31
- **Status**: superseded by AD-137

### AD-109
- **Decision**: Prazo processual é entidade própria: collection `Prazo` no módulo `pericia` (dono do model), com título, vencimento `YYYY-MM-DD` (AD-103), status `pendente`/`protocolado`/`perdido`, data de protocolo e observações; vários por perícia. O `prazoLaudo` informado no cadastro da perícia cria, na mesma chamada do `periciaService`, o prazo "Entrega do laudo" pendente, e deixa de ser campo gravado na `Pericia` (faixa de indicadores e "próximo prazo" da listagem passam a ler os prazos). A agenda mostra os prazos pendentes no calendário e no feed iCal lendo do `periciaService` (grafo `agenda → pericia` inalterado). O compromisso perde o tipo `prazo`, e o evento `pericia:created` com o subscriber da agenda é removido (ficou sem consumidor). Excluir a perícia exclui os prazos dela.
- **Reason**: escolha do usuário em 2026-10-31. Prazo tem semântica de protocolo (entregue/perdido, data de entrega) que compromisso não tem, e é um dia, não um instante com hora; guardar como compromisso de 18:00 deformava o dado. Criar o prazo no mesmo módulo dispensa evento.
- **Trade-off**: duas fontes no calendário (compromissos e prazos), juntadas na tela e no feed; a perícia deixa de carregar o prazo do laudo como campo, então quem precisa dele consulta os prazos.
- **Scope**: `packages/db/src/models/{prazo,pericia,compromisso}.model.ts`, `packages/contracts/src/schemas/{prazo,pericia,compromisso}.schema.ts`, `apps/api/src/modules/{pericia,agenda}/`, `apps/api/src/events/`, `apps/web/src/routes/_private/{pericias,agenda}/`. Supersede da AD-106 a parte `pericia:created` ⇒ compromisso "Entrega do laudo"; origem `.specs/features/prazos-recebimentos/spec.md`.
- **Date**: 2026-10-31
- **Status**: active (entidade `Prazo`/`Deadline` superseded by AD-263; prazo do laudo sem evento superseded by AD-264)

### AD-110
- **Decision**: O aviso de prazo por e-mail é uma preferência **por usuário**: todo usuário com papel no tenant (qualquer papel) liga ou desliga o próprio aviso na tela de conta, começando ligado. Não há liga/desliga no tenant. O envio é um consolidado diário às 07:00 de `America/Sao_Paulo` (AD-036) com os prazos pendentes que vencem em 15 dias, no dia e venceram ontem; prazo protocolado ou perdido sai do aviso. Tenant suspenso (AD-098) não recebe.
- **Reason**: escolha do usuário em 2026-10-31; prazo é operacional (perícias e agenda são de qualquer papel, AD-107), e cada pessoa decide se quer o e-mail. Uma só chave elimina a combinação tenant × usuário.
- **Trade-off**: o admin não consegue silenciar o escritório inteiro de uma vez; supersede o critério 3 de PRZ-04 da spec ("o tenant desliga os avisos"), registrado como divergência no `feature.md`.
- **Scope**: `packages/db/src/models/user.model.ts`, `apps/api/src/modules/{identity,pericia}/`, `apps/api/src/providers/mail/`, `apps/web/src/routes/_private/account/`.
- **Date**: 2026-10-31
- **Status**: active (disparo por timer às 07:00 superseded by AD-147)

### AD-111
- **Decision**: Honorário (lançamento de `natureza: receita`) **não é excluído nem cancelado**. Recebe parcelas (valor, data, conta/observação) gravadas dentro do lançamento; o status é derivado da soma das parcelas: `previsto` (nenhuma), `parcial` (menor que o valor) ou `liquidado` (igual ao valor). Parcela que excede o saldo é recusada; estorno é por parcela e recalcula o status. Resumo e fluxo de caixa contam o recebido pela data de cada parcela. Quando o juízo altera o honorário fixado, o lançamento automático existente da perícia passa a ter o valor novo, recusado se ficar abaixo do já recebido, em vez de criar um segundo lançamento. Despesa continua como hoje (excluir, cancelar, liquidar com data única).
- **Reason**: escolha do usuário em 2026-10-31 ("não é permitido excluir honorários, apenas alterar o status para pagamento parcial e pagamento total"); dinheiro que entrou na conta não pode sumir do fluxo de caixa. Sem cancelar, o lançamento duplicado da AD-106 deixaria de ter saída, então a alteração do valor atualiza o existente.
- **Trade-off**: um honorário lançado por engano fica no histórico (corrige-se editando descrição/valor/vencimento); receita e despesa passam a ter regras de status diferentes no mesmo model. Supersede o trade-off da AD-106 sobre o segundo lançamento.
- **Scope**: `packages/db/src/models/lancamento.model.ts`, `packages/contracts/src/schemas/lancamento.schema.ts`, `apps/api/src/modules/financeiro/`, `apps/api/src/events/subscribers/financeiro.subscriber.ts`, `apps/web/src/routes/_private/financeiro/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-112
- **Decision**: A troca de modelo da feature `prazos-recebimentos` (prazo do laudo vira `Prazo`, compromisso perde o tipo `prazo`, lançamento ganha parcelas) **não tem script de migração**; só o `apps/api/scripts/seed-demo.ts` é atualizado para o modelo novo.
- **Reason**: escolha do usuário em 2026-10-31; ainda não há tenant real, só o seed de demonstração.
- **Trade-off**: um banco local antigo precisa ser recriado com o seed; se surgir dado real antes do deploy, a migração vira tarefa própria.
- **Scope**: `apps/api/scripts/seed-demo.ts`.
- **Date**: 2026-10-31
- **Status**: active

### AD-113
- **Decision**: Todo valor de domínio que o back-end grava e devolve é uma **chave em inglês**: status, tipos, categorias, naturezas, atuação, justiça, status de oportunidade, origem do compromisso, chaves dos indicadores (`ListStats.groups[].key`) e assuntos técnicos do Datajud (`packages/contracts/src/schemas/*.schema.ts`), além das chaves de mensagem da API (já em inglês). O `apps/web` traduz tudo com `t()` antes de mostrar, e **todas** as chaves do dicionário (`apps/web/src/lib/helpers/translate.helper.ts`) são inglês; o texto em pt-BR fica só nos valores do dicionário. Exceções: o nome do assunto no Datajud fica no client (`apps/api/src/providers/datajudClient.ts`), porque a API do CNJ indexa em português; o e-mail de prazos e o feed iCal são montados no servidor para clientes externos e seguem em português. Nomes de campos, coleções e rotas continuam como estão. Sem migração: o seed foi refeito, como na AD-112.
- **Reason**: pedido do usuário em 2026-10-31 ("tudo em inglês no back-end, retorna em inglês e é traduzido antes da apresentação"). Valor em português usado como chave de tradução misturava dado e texto de tela.
- **Trade-off**: um banco local antigo precisa ser recriado com o seed; quem consulta o Mongo direto vê inglês. Chaves iguais de domínios diferentes (`canceled` no compromisso e no lançamento) compartilham o texto traduzido.
- **Scope**: `packages/contracts/src/schemas/`, `packages/db/src/models/compromisso.model.ts`, `apps/api` (repositories, services, seed, testes), `apps/web` (labels, `translate.helper.ts`), `apps/api/src/providers/datajudClient.ts`.
- **Date**: 2026-10-31
- **Status**: active (nomes de rotas superseded by AD-138; nomes de campo e collections superseded by AD-139)

### AD-114
- **Decision**: A extração de dados do PDF da ata/despacho é feita por **regras sobre a camada de texto** do PDF, no `apps/api`: `unpdf` extrai o texto e `extrairAta` (expressões regulares e rótulos do PJe) monta o rascunho. Sem modelo de IA (nem no servidor, nem colando prompt/JSON de IA externa) e sem OCR: PDF escaneado sem texto é recusado com `pdf_without_text`. O PDF não é gravado.
- **Reason**: escolha do usuário em 2026-10-31. Sem custo por documento e sem enviar dado pessoal do processo a terceiro (LGPD). A IA externa colada já tinha sido descartada na spec.
- **Trade-off**: número, vara, datas e partes rotuladas saem bem; objeto e prazos em texto livre variam por tribunal e caem em "faltando" para o perito preencher. Trocar por IA depois é trocar `extrairAta` mantendo a resposta `{ draft, missing, warnings }`.
- **Scope**: `apps/api/src/modules/pericia/importacao.*`, `apps/api/package.json` (`unpdf`); origem `.specs/features/importacao-processos/spec.md`.
- **Date**: 2026-10-31
- **Status**: active

### AD-115
- **Decision**: Defaults da importação confirmados pelo usuário: (1) o PDF só preenche o formulário de cadastro, o perito confere e salva; (2) CSV com separador `;`, UTF-8 com ou sem BOM, datas `DD/MM/AAAA` ou `AAAA-MM-DD`; (3) o lote importa as linhas válidas e devolve relatório por linha (recusada com motivo, já cadastrada ignorada), sem parar; (4) parte é reaproveitada por CPF/CNPJ, advogado por OAB e, sem documento, pelo nome exato (espaços normalizados) e tipo; (5) período imprescrito sugerido quando há autuação: início = mais recente entre (autuação − 5 anos) e admissão, fim = demissão (ou a autuação, sem demissão).
- **Reason**: respostas do usuário em 2026-10-31 à tabela "Assumptions & Open Questions" da spec.
- **Trade-off**: duas pessoas homônimas sem documento viram o mesmo cadastro; o fim do período sem demissão é uma aproximação que o perito ajusta.
- **Scope**: `apps/api/src/modules/pericia/{importacao,parte,pericia}.service.ts`, `packages/contracts/src/schemas/{pericia,importacao}.schema.ts`.
- **Date**: 2026-10-31
- **Status**: active (modelo fixo de colunas superseded by AD-167)

### AD-116
- **Decision**: A feature `importacao-processos` entra inteira nesta rodada: IMP-01 (PDF), IMP-02 (CSV), IMP-03 (partes e advogados reutilizáveis) e IMP-04 (dados auxiliares trabalhistas).
- **Reason**: escolha do usuário em 2026-10-31. Fazer só o P1 obrigaria PDF e CSV a gravar autor/réu como texto e refazer a importação quando as partes virassem cadastro.
- **Trade-off**: PR maior, com troca de model da perícia.
- **Scope**: `.specs/features/importacao-processos/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-117
- **Decision**: Partes e advogados são uma collection `Parte` do módulo `pericia`, com `tipo` `party`/`lawyer` (documento CPF/CNPJ para parte, OAB para advogado, e-mail, telefone). A perícia guarda `partes: [{ Parte, polo: plaintiff|defendant, tipo, nome }]`, com o nome copiado para a busca da listagem e o resumo do feed/aviso; renomear a parte atualiza as cópias. Os campos de texto `autor`/`reu` saem do model, do contrato e do índice de busca. Sem migração: o seed é refeito (como AD-112/AD-113). Sem exclusão de parte nesta rodada.
- **Reason**: um só cadastro para os dois tipos mantém uma tela, uma busca e uma regra de reaproveitamento; a cópia do nome evita consulta extra na listagem, no feed e no aviso e mantém a busca por parte no Atlas Search.
- **Trade-off**: o nome existe em dois lugares (sincronizado só pela edição da parte); banco local antigo precisa do seed; parte criada por engano fica até existir exclusão/mesclagem.
- **Scope**: `packages/db/src/models/{parte,pericia}.model.ts`, `packages/db/src/textSearch.ts`, `packages/contracts/src/schemas/{parte,pericia}.schema.ts`, `apps/api/src/modules/pericia/`, `apps/api/scripts/seed-demo.ts`, `apps/web/src/routes/_private/{pericias,partes}/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-118
- **Decision**: Arquivo de importação vai **no corpo da requisição** com o próprio tipo (`application/pdf` até 10 MB, `text/csv` até 2 MB e 1000 linhas), com `express.raw`/`express.text` só na rota, sem multipart e sem armazenamento. Na importação, **justiça e tribunal saem do número CNJ** (`J`=5 ⇒ `labor`/`TRTnn`, 4 ⇒ `federal`/`TRFn`, 8 ⇒ `civil`/`TJ` + UF); outros segmentos são recusados na linha do CSV e ficam em branco no rascunho do PDF.
- **Reason**: um arquivo por requisição dispensa biblioteca de multipart e decisão de storage (ainda aberta na gap analysis); o número CNJ já codifica o órgão, então a planilha não precisa de colunas que poderiam contradizê-lo.
- **Trade-off**: o `express.json` global (100 kB) não serve para arquivo; cada rota de arquivo declara o seu parser e limite.
- **Scope**: `apps/api/src/modules/pericia/pericia.router.ts`, `apps/api/src/modules/pericia/importacao.service.ts`, `apps/web/src/lib/api/client.api.ts`.
- **Date**: 2026-10-31
- **Status**: active

### AD-119
- **Decision**: PDF é gerado no `apps/api` por **HTML → PDF com Chromium headless** (`puppeteer-core` + pacote `chromium` do Debian na imagem `Dockerfile.dev`). O provider `apps/api/src/providers/pdf/` abre um navegador por processo na primeira geração e o reaproveita (uma página por documento); é injetável em `buildApp` como `datajud`, e os testes usam um renderizador falso. Os documentos são funções TS que devolvem HTML no módulo novo `documentos`, que só lê os services de `pericia`, `agenda`, `financeiro`, `prospeccao` e `identity`. Cabeçalho e rodapé usam o `headerTemplate`/`footerTemplate` do Chromium (número da página e total nativos).
- **Reason**: escolha do usuário em 2026-10-31. HTML/CSS resolve tabela, assinatura e matriz do checklist sem desenhar coordenadas, e o HTML do editor do laudo (onda 4) vira PDF sem conversão.
- **Trade-off**: a imagem da API cresce algumas centenas de MB e cada geração custa memória do navegador; o PDF não é testável fora do container (os testes conferem o HTML).
- **Scope**: `Dockerfile.dev`, `apps/api/package.json`, `apps/api/src/providers/pdf/`, `apps/api/src/modules/documentos/`, `apps/api/src/app.ts`; origem `.specs/features/documentos-pdf/spec.md` e gap analysis §3 decisão 2.
- **Date**: 2026-10-31
- **Status**: active

### AD-120
- **Decision**: Arquivos do tenant ficam em **storage de objetos compatível com S3** (RustFS no docker local, já que as imagens públicas do MinIO saíram do Docker Hub; S3 ou R2 em produção) via `@aws-sdk/client-s3`, num bucket privado com chaves `tenants/<tenantId>/...`, servidos só pela API (sem URL pública ou assinada). Cota de **1 GB por tenant**, contada em `Tenant.storageBytes` e reservada no mesmo update que grava a referência do arquivo. O logo é o primeiro arquivo: PNG reduzido no navegador (até 600 px) e enviado no corpo da requisição como na AD-118, até 512 KB. Sem S3 configurado, o envio responde `storage_not_configured` (503) e os PDFs saem sem logo.
- **Reason**: escolha do usuário em 2026-10-31: decidir o armazenamento uma vez, já para as fotos de vistoria da onda 5, em vez de guardar o logo no Mongo como o avatar.
- **Trade-off**: mais um serviço no docker e credenciais no ambiente; a cota só conta o que a API grava (arquivo apagado fora da API não devolve espaço).
- **Scope**: `docker-compose.yml`, `.env.example`, `apps/api/src/providers/storage/`, `apps/api/src/config/env.config.ts`, `packages/db/src/models/tenant.model.ts`, `apps/api/src/modules/identity/`; origem gap analysis §3 decisão 3.
- **Date**: 2026-10-31
- **Status**: active

### AD-121
- **Decision**: Defaults da `documentos-pdf` confirmados pelo usuário: (1) cabeçalho e rodapé são **texto simples de várias linhas** com os marcadores `[LOGO]`, `[NOME_PERITO]` (quem gera o documento), `[PAGINA_ATUAL]` e `[TOTAL_PAGINAS]`; o editor rico fica para o laudo; (2) relatório financeiro só para `admin`/`manager` e nenhum valor financeiro em PDF gerado por `operator` (AD-107); (3) **movimentações** são uma lista dentro da perícia (`movimentacoes: [{ tipo, data, observacoes }]`, tipos `report_filed`, `fees_notice`, `clarification_summons`, `supplementary_report_summons`), lançadas no detalhe por qualquer papel; perícia **parada** = etapa diferente de `completed`/`declined` e a última movimentação (sem nenhuma, a nomeação; sem nomeação, o cadastro) há mais de 60 dias.
- **Reason**: respostas do usuário em 2026-10-31 à tabela "Assumptions & Open Questions" da spec. Texto simples dispensa decidir o editor agora; movimentação lançada à mão é a fonte única e exata da data.
- **Trade-off**: protocolar o prazo "Entrega do laudo" ou receber uma parcela não lança movimentação sozinho; o perito lança as duas coisas.
- **Scope**: `packages/contracts/src/schemas/{pericia,documento}.schema.ts`, `packages/db/src/models/pericia.model.ts`, `apps/api/src/modules/{pericia,documentos}/`, `apps/web/src/routes/_private/pericias/details/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-122
- **Decision**: A `documentos-pdf` entra inteira nesta rodada (DOC-01 a DOC-04). A exportação é um ZIP (`fflate`) com um CSV por entidade do tenant, separador `;` e UTF-8 com BOM (mesmo formato da importação, AD-115), valores de domínio na chave em inglês (AD-113) e usuários sem senha nem hashes; cada exportação grava quem e quando em `Tenant.dataExports` (as 20 últimas), mostradas ao admin.
- **Reason**: escolha do usuário em 2026-10-31; depois da base de PDF os relatórios são pequenos, e a exportação atende a portabilidade da LGPD.
- **Trade-off**: PR maior; o registro de exportação fica no tenant até existir o diário de bordo (onda 6).
- **Scope**: `.specs/features/documentos-pdf/`, `apps/api/src/modules/documentos/`, `packages/db/src/models/tenant.model.ts`.
- **Date**: 2026-10-31
- **Status**: active

### AD-123
- **Decision**: O texto do laudo e dos modelos é editado com **Tiptap 3** no `apps/web` (StarterKit reduzido + tabela): parágrafo, títulos de nível 3 e 4, negrito, itálico, sublinhado, listas e tabela simples; sem link, imagem, cor, código ou HTML livre. A API **saneia todo HTML gravado** com `sanitize-html` e uma allowlist única (`LAUDO_HTML_TAGS` em `packages/contracts/src/schemas/laudo.schema.ts`, sem atributos além de `colspan`/`rowspan`), a mesma que o PDF e o Word sabem desenhar.
- **Reason**: escolha do usuário em 2026-10-31. Tiptap é headless (estiliza com Tailwind, convive com Base UI) e gera HTML semântico que o Chromium (AD-119) renderiza sem conversão; o saneamento no servidor fecha a porta para HTML forjado pela API, já que o PDF é montado por concatenação.
- **Trade-off**: +~150 kB no bundle da tela do editor (code splitting por rota); formatação fora da allowlist some ao salvar (colar do Word perde cor e fonte).
- **Scope**: `apps/web/src/components/rich-text-editor.tsx`, `apps/web/package.json`, `apps/api/src/modules/documentos/laudo.html.ts`, `apps/api/package.json`, `packages/contracts/src/schemas/laudo.schema.ts`; origem `.specs/features/laudos/spec.md`.
- **Date**: 2026-10-31
- **Status**: active

### AD-124
- **Decision**: A redação com IA (LAU-04) **fica fora desta rodada**. Nenhum texto do laudo sai do Ethica; provedor, limite por tenant e tratamento LGPD serão decididos numa spec própria antes de qualquer código.
- **Reason**: escolha do usuário em 2026-10-31, coerente com a AD-114 (sem IA por custo e LGPD); o laudo traz dado de saúde do periciando.
- **Trade-off**: o diferencial de "melhorar a redação" do concorrente fica para depois; a biblioteca padrão (LAU-05) reduz a redação do zero.
- **Scope**: `.specs/features/laudos/spec.md` (LAU-04 adiada), `docs/features/laudos/feature.md` (pendência).
- **Date**: 2026-10-31
- **Status**: active

### AD-125
- **Decision**: O laudo é exportado em **Word com a biblioteca `docx`** no `apps/api`, montado a partir do mesmo HTML saneado (AD-123) lido com `htmlparser2`: cada tag da allowlist vira o elemento equivalente do Word (parágrafo, título, lista, tabela, negrito/itálico/sublinhado). O arquivo tem capa, sumário (campo do Word, atualizado ao abrir), seções com os títulos numerados como estilos de título, quebra de página por seção, cabeçalho/rodapé do escritório com logo e os marcadores da AD-121 (`[PAGINA_ATUAL]`/`[TOTAL_PAGINAS]` viram campos de página). O PDF segue o HTML → Chromium (AD-119); o sumário do PDF lista as seções sem número de página.
- **Reason**: escolha do usuário em 2026-10-31. Mapear só as tags permitidas dá controle sobre cabeçalho, sumário e numeração, que conversores HTML → DOCX não garantem.
- **Trade-off**: fidelidade de estrutura, não de pixel, entre PDF e Word; tag nova na allowlist exige mapear nos dois. Sumário com página só no Word.
- **Scope**: `apps/api/src/modules/documentos/laudo.docx.ts`, `apps/api/package.json`.
- **Date**: 2026-10-31
- **Status**: active

### AD-126
- **Decision**: Defaults da spec de `laudos` confirmados pelo usuário, com o modelo de dados: (1) `ModeloLaudo` e `Laudo` são collections do módulo `documentos` (dono dos models, reaproveita layout e identidade); a seção tem título, **nível** (1 a 3), "apenas título", quebra de página e texto "sim"/"não" em HTML; a **numeração** ("2.1") é calculada pela posição e pelo nível, nunca gravada, e é o "código" da spec, o que torna a renumeração automática ao remover; (2) os **modelos padrão** (laudo pericial e parecer técnico) são constantes no código, listados para todo tenant como somente leitura e clonáveis; o laudo copia as seções na criação, então alterar o modelo não altera laudo existente; (3) **variáveis** são marcadores `[NOME]` da lista `LAUDO_VARIAVEIS` (`packages/contracts/src/schemas/laudo.schema.ts`), resolvidos com os dados da perícia, de quem gera e do escritório ao criar, de novo a cada abertura do rascunho (sem gravar; salvar a seção grava o texto já resolvido), na exportação e na conclusão (que grava o texto final), para que a tela mostre as mesmas pendências que bloqueiam; marcador da lista ainda sem valor bloqueia **exportar e concluir** (422 `laudo_unresolved_variables`, com as seções); (4) `draft` → `completed`, só leitura no servidor; concluir oferece registrar a entrega: protocola o prazo pendente "Entrega do laudo", lança a movimentação `report_filed` com a data do dia e avança a etapa para `report_delivered` quando ela ainda é anterior; (5) modelos só por `admin`/`manager`, laudo por qualquer papel (AD-107); laudo concluído não é excluído; (6) excluir a perícia exclui os laudos dela pelo evento `pericia:deleted` (o módulo `pericia` não conhece `documentos`).
- **Reason**: respostas do usuário em 2026-10-31 à tabela "Assumptions & Open Questions" da spec. Número calculado elimina a renumeração manual; modelo padrão em código dispensa semear cada tenant e mantém o texto atualizável por deploy.
- **Trade-off**: o texto resolvido fica gravado (perícia alterada depois da abertura só reflete em marcadores ainda não resolvidos); a exclusão em cascata é assíncrona (falha só no log, `domain_event.handler_failed`); laudo concluído por engano só sai excluindo a perícia.
- **Scope**: `packages/db/src/models/{laudo,modeloLaudo}.model.ts`, `packages/contracts/src/schemas/laudo.schema.ts`, `apps/api/src/modules/documentos/`, `apps/api/src/modules/pericia/{pericia,prazo}.service.ts`, `apps/api/src/events/`, `apps/web/src/routes/_private/laudos/`, `tests/structural/module-boundary.structural.test.ts`.
- **Date**: 2026-10-31
- **Status**: active (laudo concluído só leitura e não excluível superseded by AD-149)

### AD-127
- **Decision**: A feature `laudos` entra nesta rodada com LAU-01, LAU-02, LAU-03, LAU-05 e LAU-06 (LAU-04 fora, AD-124). A biblioteca padrão trabalhista traz todas as seções (identificação, objetivo, metodologia, NR-15 anexos 1 a 14, NR-16, quesitos do reclamante, da reclamada e do juízo, conclusão, honorários e encerramento) com **texto-base curto** citando a norma, em variante "sim" e "não", e um aviso de que deve ser revisado pelo perito; o parecer técnico tem seções próprias (medições com o perito, quesitos complementares e suplementares, impugnação do laudo pericial). A denominação das partes vem da justiça: trabalhista reclamante/reclamada, cível e federal autor/réu (`[DENOMINACAO_AUTOR]`, `[DENOMINACAO_REU]`).
- **Reason**: escolha do usuário em 2026-10-31. O texto-base dá um laudo utilizável no primeiro dia sem afirmar conteúdo técnico como definitivo.
- **Trade-off**: o texto-base não substitui a revisão técnica e jurídica; atualizar a biblioteca é deploy, não tela.
- **Scope**: `apps/api/src/modules/documentos/laudo.biblioteca.ts`, `.specs/features/laudos/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-128
- **Decision**: A tela de campo (`/campo`) funciona **sem conexão**: o `apps/web` vira PWA instalável (manifest + service worker escrito à mão em `apps/web/public/sw.js`, registrado só no build de produção, que guarda o app e responde a navegação com o `index.html` em cache) e guarda no **IndexedDB** (`idb-keyval`) a rota do dia, o rascunho de cada registro de vistoria e as mídias ainda não enviadas. Ao voltar a conexão, a fila é enviada sozinha e a tela mostra o que sincronizou e o que falhou. Cada registro tem `versao`: salvar com versão antiga responde **409** `inspection_conflict` com a versão do servidor, e a tela mostra as duas para o perito escolher; nada é sobrescrito em silêncio. Mídia tem id gerado no aparelho (UUID), então reenviar não duplica.
- **Reason**: escolha do usuário em 2026-10-31; vistoria acontece em subsolo, zona rural e indústria sem sinal, e o concorrente perde dado nessa situação. Service worker à mão (cache dos assets com hash + fallback de navegação) tem menos conceitos que um plugin de build.
- **Trade-off**: o recarregamento sem conexão só funciona no build de produção (o dev server do Vite não usa o service worker); o aparelho guarda dado pessoal da vistoria até sincronizar; conflito exige decisão do perito.
- **Scope**: `apps/web/public/{sw.js,manifest.webmanifest}`, `apps/web/index.html`, `apps/web/src/main.tsx`, `apps/web/src/routes/_private/campo/`, `apps/api/src/modules/agenda/vistoria.*`; origem `.specs/features/campo-vistorias/spec.md`.
- **Date**: 2026-10-31
- **Status**: active

### AD-129
- **Decision**: Mídias da vistoria ficam no storage S3 do tenant (AD-120) com chave `tenants/<tenantId>/vistorias/<compromissoId>/<midiaId>`, contadas na cota de 1 GB e devolvidas ao excluir. **Foto**: reduzida no navegador (lado maior 1600 px, JPEG) com carimbo de endereço, data e hora, até 2 MB e 30 por vistoria, com legenda. **Áudio**: gravado no navegador (`MediaRecorder`), até 20 MB e 10 por vistoria, **sem transcrição** (IA segue a AD-124). **Assinatura**: desenho na tela em PNG até 200 KB. O arquivo vai no corpo da requisição com o próprio tipo (AD-118). **Foto no laudo**: complementa a AD-123 — a allowlist ganha `img` com `src` restrito a `/vistorias/<compromissoId>/midias/<midiaId>` (outra origem ou caminho é removido no saneamento) e `alt` como legenda; o PDF recebe a foto em data URL (o Chromium segue sem rede e sem JavaScript) e o Word em `ImageRun`, ambos só com mídia do próprio tenant.
- **Reason**: escolha do usuário em 2026-10-31 (fotos e áudio sem transcrição, foto no laudo). Reduzir no navegador economiza cota e envio em rede móvel; a allowlist restrita mantém o HTML do laudo seguro.
- **Trade-off**: foto em 1600 px não serve para ampliação de detalhe; áudio do Safari e do Chrome têm formatos diferentes (`audio/mp4` × `audio/webm`), aceitos os dois; laudo com muitas fotos pesa no PDF e no Word.
- **Scope**: `apps/api/src/modules/agenda/vistoria.*`, `apps/api/src/modules/identity/office.*` (reserva e devolução de cota), `apps/api/src/modules/documentos/laudo.{html,templates,docx,service}.ts`, `packages/contracts/src/schemas/{vistoria,laudo}.schema.ts`, `apps/web/src/components/rich-text-editor.tsx`.
- **Date**: 2026-10-31
- **Status**: active (forma da chave no storage superseded by AD-146)

### AD-130
- **Decision**: O registro de vistoria é a collection `Vistoria` do módulo `agenda`, uma por compromisso (o `compromisso` continua sendo o evento da agenda), com: presentes (nome, qualidade, e-mail, assinatura), paradigmas por polo (nome, função, período, trabalhou junto), funções (título, anos, local) com a versão do reclamante e a da reclamada (atividades, frequência, tempo de exposição), agentes Sim/Não com EPI e observação (lista fixa `VISTORIA_AGENTES`, a mesma do checklist de campo), documentos solicitados (`VISTORIA_DOCUMENTOS` + livres), observações internas (não vão ao laudo) e mídias. O formulário é gravado inteiro (`PUT` com `versao`, AD-128). Status rápido: feita → `done`; adiada/ausente → `canceled` com `motivo` `postponed`/`absent` no compromisso. O laudo ganha variáveis lidas da **última vistoria feita** da perícia (`[HORA_VISTORIA]`, `[PRESENTES_VISTORIA]`, `[PARADIGMAS_AUTOR]`, `[PARADIGMAS_REU]`, `[FUNCOES_AUTOR]`, `[FUNCOES_REU]`, `[AGENTES_PRESENTES]`, `[AGENTES_AUSENTES]`, `[DOCUMENTOS_SOLICITADOS]`), montadas a partir do mesmo tipo do contrato que o formulário grava, com teste de ponta a ponta até o PDF. Excluir o compromisso exclui o registro e as mídias (devolvendo a cota); excluir a perícia mantém o compromisso e o registro sem o vínculo, como já acontece com a agenda.
- **Reason**: escolha do usuário em 2026-10-31. Uma só definição de campo no contrato evita o defeito do concorrente (formulário grava uma chave, laudo lê outra). O compromisso já é o evento; o registro é o conteúdo colhido.
- **Trade-off**: variáveis de lista viram texto corrido (separado por "; "), não tabela; vistoria sem perícia ligada não alimenta laudo.
- **Scope**: `packages/db/src/models/{vistoria,compromisso}.model.ts`, `packages/contracts/src/schemas/{vistoria,compromisso,laudo}.schema.ts`, `apps/api/src/modules/agenda/`, `apps/api/src/modules/documentos/{laudo.variaveis,documentos.templates}.ts`.
- **Date**: 2026-10-31
- **Status**: active

### AD-131
- **Decision**: **Mapa do dia** (`/campo/mapa`) com Leaflet e tiles do OpenStreetMap (atribuição na tela). O endereço do compromisso é geocodificado pela **API** com o Nominatim (provider `apps/api/src/providers/geocoder.ts`, injetado em `buildApp`, uma requisição por segundo, User-Agent próprio) e as coordenadas ficam gravadas no compromisso até o endereço mudar. O ponto de partida é a localização do aparelho ou um endereço digitado (guardado no `localStorage`). A ordem é a do **vizinho mais próximo** (Haversine) calculada no navegador, com reordenação manual, aviso de conflito de horário e a rota desenhada pelo **OSRM público** chamado do navegador (sem rota, ficam as linhas retas e os links Maps/Waze). **Aviso de agendamento** às partes por e-mail pelo `MailProvider`: modelo de assunto e corpo no escritório (só admin edita, marcadores `[TIPO_EVENTO] [DATA] [HORA] [ENDERECO] [NUMERO_PROCESSO] [NOME_PERITO] [VARA] [COMARCA]`), enviado a partes e advogados da perícia com e-mail cadastrado, por qualquer papel, com o envio registrado no compromisso (quem, quando, para quem).
- **Reason**: escolha do usuário em 2026-10-31 ("tudo, com OpenStreetMap"): sem custo nem chave; o concorrente só gera `mailto:` e não registra o aviso.
- **Trade-off**: Nominatim e OSRM públicos têm limite de uso e nenhuma garantia de disponibilidade (com volume, trocar por serviço pago ou próprio é trocar o provider); geocodificação de endereço brasileiro incompleto pode errar o ponto, e o perito corrige pela ordem manual.
- **Scope**: `apps/api/src/providers/geocoder.ts`, `apps/api/src/config/env.config.ts`, `apps/api/src/modules/agenda/`, `apps/api/src/modules/identity/office.*`, `packages/db/src/models/{compromisso,tenant}.model.ts`, `apps/web/src/routes/_private/campo/mapa/`, `apps/web/src/routes/_private/_admin/office/`.
- **Date**: 2026-10-31
- **Status**: active (OSRM público pelo navegador e partida no localStorage superseded by AD-150)

### AD-132
- **Decision**: A feature `campo-vistorias` entra nesta rodada com CAM-01 a CAM-09, menos a transcrição de áudio (CAM-07.2, fora pela AD-124 até decisão própria). Tela `/campo` no mesmo `apps/web`, mesmo login e mesma API; qualquer papel do tenant registra vistoria, mídias e aviso (AD-107).
- **Reason**: escolha do usuário em 2026-10-31.
- **Trade-off**: PR grande, com PWA, mídia, mapa e e-mail na mesma rodada.
- **Scope**: `.specs/features/campo-vistorias/`.
- **Date**: 2026-10-31
- **Status**: active

### AD-133
- **Decision**: A perícia mantém as 8 etapas (`PERICIA_STATUS`) e ganha uma **fase detalhada** opcional (`fase`) de lista fixa agrupada por etapa (`PERICIA_FASES_POR_ETAPA` em `packages/contracts/src/schemas/pericia.schema.ts`), mais três fases de **suspensão** (desistência, destituição, acordo) válidas em qualquer etapa aberta. A **situação** (`active`/`suspended`/`closed`) é derivada no servidor e nunca gravada: `closed` nas etapas `completed`/`declined`, `suspended` numa fase de suspensão, `active` no resto. Escolher uma fase de etapa ajusta a etapa; mudar só a etapa apaga a fase que não cabe nela; fase e etapa incoerentes no mesmo pedido são recusadas (422 `phase_stage_mismatch`). As rodadas numeradas do concorrente ("impugnação 1–4") viram uma fase só. Concluir o laudo com a entrega (AD-126) põe a etapa `report_delivered` e a fase `awaiting_objections`. Perícia suspensa sai da regra de perícia parada (AD-121).
- **Reason**: escolha do usuário em 2026-11-01 (gestao-escritorio, pergunta 1). As etapas alimentam gráficos, a regra de parada e o laudo; trocar o enum mexeria em tudo. Situação derivada não fica incoerente, ao contrário do concorrente, que só a aplica no cliente.
- **Trade-off**: duas noções (etapa e fase) na mesma tela; a fase é opcional.
- **Scope**: `packages/contracts/src/schemas/pericia.schema.ts`, `packages/db/src/models/pericia.model.ts`, `apps/api/src/modules/pericia/`, `apps/api/src/modules/documentos/laudo.service.ts`, `apps/web/src/routes/_private/pericias/`.
- **Date**: 2026-11-01
- **Status**: active (fase e situação superseded by AD-166)

### AD-134
- **Decision**: **Diário de bordo** é a collection `Atividade` do módulo `identity` (dono, junto do tenant e dos usuários): quem (id e nome gravado), quando, módulo, ação, recurso e o registro afetado (id e rótulo legível). Registra **só escrita** bem-sucedida (POST/PUT/PATCH/DELETE com status < 400), a exportação de dados e a entrada no sistema. A gravação é **um middleware HTTP único** (`apps/api/src/middlewares/diario.middleware.ts`) montado em `app.ts` com a função de gravar injetada (a camada compartilhada não importa módulos): ao terminar a resposta, deduz módulo, recurso e ação pelo caminho e pelo método, o registro pelo primeiro id do caminho ou pelo `id` da resposta e o rótulo pelo corpo da resposta; nunca bloqueia nem derruba a ação (falha só vai ao log). Uma requisição é uma entrada (importação CSV em lote = uma entrada). Guarda de **1 ano** por índice TTL. Só `admin` consulta (`GET /tenant/diario`, paginado no servidor). Substitui `Tenant.dataExports` (AD-122): as últimas exportações do escritório passam a ser lidas do diário.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 2). Um middleware cobre todas as rotas de escrita sem tocar cada controller nem criar dezenas de eventos; o recorte por escrita e o TTL limitam volume e atendem a LGPD.
- **Trade-off**: o rótulo depende do que a resposta devolve (exclusão fica só com o id); ação nova com caminho fora do padrão precisa de uma linha no mapa do middleware.
- **Scope**: `packages/db/src/models/atividade.model.ts`, `apps/api/src/middlewares/diario.middleware.ts`, `apps/api/src/modules/identity/diario.*`, `apps/api/src/modules/identity/office.*`, `apps/web/src/routes/_private/_admin/diario/`.
- **Date**: 2026-11-01
- **Status**: active (o membro nunca apagado e a pergunta ao trocar o perfil superseded by AD-333)

### AD-135
- **Decision**: Na perícia em que o escritório é **assistente técnico** (`papel: technical_assistant`), o **contratante** é uma das partes ou advogados já ligados à perícia (marca `contratante` na entrada de `partes`, no máximo uma) e o campo de honorário definido (`honorariosFixadosCents`) passa a ser o **honorário contratado**. O evento `pericia:honorarios_fixados` leva a categoria: `fixed_fees` (fixado pelo juízo) ou `contracted_fees` (contratado, categoria nova de receita); o financeiro lança ou atualiza a receita com as regras da AD-111. Listagem do financeiro e relatório financeiro mostram o contratante (lido pelo `periciaService.findResumosByIds`). Operador vê o contratante na perícia, sem valores (AD-107/AD-137).
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 3). O assistente não tem honorário fixado pelo juízo; reaproveitar o campo e o evento evita um segundo caminho de receita.
- **Trade-off**: o nome do campo (`honorariosFixadosCents`) fica genérico para os dois papéis; a tela troca o rótulo pelo papel.
- **Scope**: `packages/contracts/src/schemas/{parte,pericia,lancamento}.schema.ts`, `apps/api/src/modules/{pericia,financeiro,documentos}/`, `apps/web/src/routes/_private/{pericias,financeiro}/`.
- **Date**: 2026-11-01
- **Status**: active

### AD-136
- **Decision**: O **início é configurável por usuário**: a preferência `preferences.blocosOcultos` (lista de chaves de `HOME_BLOCOS` em `packages/contracts/src/schemas/account.schema.ts`) guarda os blocos escondidos, então bloco novo aparece por padrão, chave desconhecida é ignorada e "Restaurar padrão" esvazia a lista. Blocos: indicadores, próximos compromissos, fluxo de caixa, perícias paradas (novo), perícias por etapa, perícias por justiça e atalhos. Bloco que o usuário não pode ver pela matriz (AD-137) nunca é oferecido nem mostrado. O bloco "Perícias paradas" usa a mesma regra do PDF (AD-121) via `GET /pericias/paradas` e leva ao relatório.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 3). Guardar o que está oculto, e não o que está visível, dispensa migração quando surge bloco novo.
- **Trade-off**: sem ordenação dos blocos nesta rodada.
- **Scope**: `apps/api/src/modules/identity/preferences.*`, `apps/web/src/routes/_private/index.tsx`, `apps/api/src/modules/pericia/pericia.router.ts`.
- **Date**: 2026-11-01
- **Status**: active

### AD-137
- **Decision**: Aceita a AD-108 com a forma: **matriz de permissões por membro** (`User.permissoes` e `Invite.permissoes`: módulo → ações), com módulos `pericias` (inclui prazos, movimentações e importação), `partes`, `agenda` (inclui campo e vistorias), `laudos`, `modelos` (de laudo), `financeiro`, `prospeccao` e `relatorios`, e **quatro ações** `view`, `create`, `update`, `delete` (acessar e visualizar são uma só: sem `view` o módulo some do menu). O `admin` tem tudo sempre e é o único que gerencia usuários, escritório, diário e permissões (essas áreas ficam fora da matriz). No convite, o admin escolhe o perfil (`manager` = Gestor, `operator` = Operador), a matriz vem com o **preset do perfil** (`PERFIL_PERMISSOES` em `packages/contracts/src/schemas/permissao.schema.ts`, que reproduz a AD-107: gestor com tudo menos excluir perícia; operador sem financeiro, sem excluir perícia e só lendo modelos) e pode ser ajustada; depois, o admin ajusta em Usuários (`PATCH /auth/users/:id/permissoes`). A API checa com `can(modulo, acao)` (`apps/api/src/middlewares/authorization.middleware.ts`) a partir de `req.tenantUser.permissoes`, resolvidas do banco a cada requisição; o web lê as mesmas permissões em `GET /auth/session` e esconde menu, rota e ações. Usuário sem o campo lê o preset do papel (sem migração: o sistema está em desenvolvimento e o seed é refeito). Entram nesta rodada GES-01 a GES-06.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 4 e rodada de complemento): matriz junto, sem migração; por membro com preset do perfil; quatro ações.
- **Trade-off**: troca a guarda de papel fixo de todas as rotas de domínio; o papel continua existindo só para dizer quem é admin e qual preset usar.
- **Scope**: `packages/contracts/src/schemas/permissao.schema.ts`, `packages/db/src/models/{user,invite}.model.ts`, `apps/api/src/middlewares/`, todos os `*.router.ts` de domínio, `apps/api/src/modules/identity/`, `apps/web` (sessão, navegação, guardas, convite e usuários), `.agents/skills/ethica-permissions/SKILL.md`. Supersede a AD-108 (proposta) e, na parte de papéis de domínio, a AD-107.
- **Date**: 2026-11-01
- **Status**: active

### AD-138
- **Decision**: Todo nome que vira URL ou valor gravado é **inglês**, traduzido no web: as pastas de rota do `apps/web` (`/expert-cases`, `/parties`, `/agenda`, `/field`, `/expert-reports` e `/expert-reports/templates`, `/finance` com `/entries` e `/reports`, `/prospecting` com `/search` e `/opportunities`, `/reports`, `/activity-log`) e as rotas da API com seus sub-recursos (`/expert-cases` com `/deadlines`, `/movements`, `/stalled`; `/parties`; `/inspections` com `/day`, `/media`; `/finance` com `/summary`, `/flow`, `/categories`, `/entries`, `/installments`; `/documents` com `/sheet`; `/expert-reports` com `/templates`, `/sections`, `/move`, `/complete`; `/prospecting/opportunities` com `/convert`; `/agenda/:id/notice`; `/tenant/office/schedule-notice`; `/tenant/activity-log`; `/auth/users/:id/permissions`). Os módulos da matriz e do diário viram `expert_cases`, `parties`, `agenda`, `expert_reports`, `report_templates`, `finance`, `prospecting`, `reports`, `office`, `users`, `account`. Nomes de campo, collections e pastas de módulo da API seguem como estão (AD-113).
- **Reason**: pedido do usuário em 2026-11-01: nenhum valor em português, nem no nome das pastas que geram rotas.
- **Trade-off**: links e favoritos antigos deixam de funcionar (sistema em desenvolvimento, sem redirecionamento); a foto do laudo passa a exigir `src` em `/inspections/<id>/media/<id>`, e laudos com a URL antiga perdem a foto (seed refeito).
- **Scope**: `apps/web/src/routes/`, todos os `*.router.ts`, `apps/api/src/middlewares/diario.middleware.ts`, `packages/contracts/src/schemas/{permissao,diario,laudo}.schema.ts`, `apps/web/public/{sw.js,manifest.webmanifest}`. Supersede, na AD-113, a parte que mantinha os nomes de rotas.
- **Date**: 2026-11-01
- **Status**: active (nomes de campo, collections e pastas de módulo superseded by AD-139)

### AD-139
- **Decision**: A padronização em inglês (`english-naming`) cobre **todo nome definido no código**: campos de model, de contrato, de payload HTTP e de evento; parâmetros de busca da URL e de query da API; models e collections; pastas e arquivos de módulo da API, do contrato, do db e do web; identificadores (schemas, tipos, constantes, funções, hooks, componentes, chaves de query, nomes de evento); índices de busca, prefixo do S3 e chaves do IndexedDB; e os **comentários** do código. Ficam em pt-BR só o texto lido pelo usuário: tela pelo `t()` (as poucas chaves do dicionário com termo em português seguem o glossário da AD-140), e-mail, feed iCal, PDF e Word montados no servidor, os marcadores do laudo (`[NUMERO_PROCESSO]`…, digitados pelo perito no modelo), os cabeçalhos e nomes de arquivo dos CSVs de importação e exportação, e o nome do assunto no client do Datajud (AD-113). Documentação (`docs/`, `.specs/`, skills) segue em português, citando os nomes novos.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 1 da spec `english-naming`): um código só em inglês, sem tradução de cabeça entre camadas.
- **Trade-off**: ~1.800 linhas de comentário reescritas; o histórico do git perde o rastro simples de nome (`git log --follow` cobre os arquivos movidos).
- **Scope**: `apps/api`, `apps/web`, `packages/contracts`, `packages/db`, `tests/`. Supersede, na AD-113 e na AD-138, a parte que mantinha nomes de campo, collections e pastas de módulo em português.
- **Date**: 2026-11-01
- **Status**: active

### AD-140
- **Decision**: Glossário único de tradução (variante curta), aplicado igual em todas as camadas: perícia `Case`, número do processo `processNumber`, laudo `Report`, modelo de laudo `Template`, vistoria `Inspection`, compromisso `Appointment`, prazo `Deadline`, honorário `fee`, parcela `installment`, lançamento `Transaction`, parte `Party`, polo `side`, contratante `client`, movimentação `movement`, oportunidade `Opportunity`, atividade/diário `Activity`, justiça `courtType`, nomeação `nomination` (para não colidir com `Appointment`); a tabela completa e o mapa campo a campo ficam em `.specs/features/english-naming/design.md`. Convenções: data de calendário (AD-103) com sufixo `Date`, instante com `At`, dinheiro com `Cents`; campo-ref segue maiúsculo com o nome do model (`Case`, `Party`). Palavra reservada do JavaScript nunca vira nome de variável: a perícia isolada como variável é `legalCase` (plural `cases`), a classe processual é `caseClass`. Rotas (AD-138) e valores gravados (AD-113) **não mudam**: `/expert-cases`, `/expert-reports`, `/finance/entries` e os módulos da matriz `expert_cases`, `expert_reports`, `report_templates` continuam como estão.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 2): nomes curtos. `nomination` evita que `appointmentDate` (nomeação) se confunda com o model `Appointment`.
- **Trade-off**: o nome do model e o da rota divergem em três lugares (`Case` × `/expert-cases`, `Report` × `/expert-reports`, `Transaction` × `/finance/entries`); "report" passa a significar laudo no código, e os relatórios em PDF continuam sendo `documents`.
- **Scope**: todo o código (ver AD-139).
- **Date**: 2026-11-01
- **Status**: active

### AD-141
- **Decision**: Renomear collections, campos, índices de busca e prefixo do S3 **sem migração**: o banco local é recriado com `pnpm --filter api run seed:demo` e os índices com `pnpm --filter api run search:provision`; collections antigas ficam órfãs até o banco ser recriado.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 3); sistema em desenvolvimento, sem dado de produção (como AD-112, AD-113, AD-117).
- **Trade-off**: banco local antigo precisa ser recriado; mídias de vistoria e logos já enviados ao S3 com o prefixo antigo deixam de ser achados.
- **Scope**: `packages/db`, `apps/api/scripts/`, `apps/api/src/modules/agenda/` (prefixo do S3).
- **Date**: 2026-11-01
- **Status**: active

### AD-142
- **Decision**: A padronização sai num **PR único** (`refactor/english-naming`), com um commit por fatia de domínio, cada uma atravessando db, contrato, API e web e com `pnpm run check` verde: perícia (casos, partes, prazos, movimentações, importação) → agenda (compromissos, vistorias, campo) → financeiro → laudos e documentos → prospecção → identity (diário, permissões, preferências, escritório) → campos comuns → comentários. A base do PR é `feat/gestao-escritorio` enquanto o PR #9 não entra na `main`; depois, retarget para a `main`.
- **Reason**: escolha do usuário em 2026-11-01 (pergunta 4): uma revisão só, com histórico legível por domínio e cada passo compilando.
- **Trade-off**: PR grande; um conflito com outra branch aberta toca muitos arquivos.
- **Scope**: processo de entrega da feature `english-naming`.
- **Date**: 2026-11-01
- **Status**: active

### AD-143
- **Decision**: A partir de 2026-11-01 o Ethica é desenvolvido pela **própria perita** (engenheira, usuária final do produto, sem formação em programação) com um agente de IA. Fluxo: cada ajuste pedido por ela é implementado **direto na `main`**, sem branch nem Pull Request; depois de `pnpm run check` verde (mais `pnpm run build` do web quando o web muda), da conferência do diff contra as regras e skills do projeto e da funcionalidade validada com ela, o agente **commita e faz `git push origin main` sem perguntar**, com a documentação no mesmo commit. Toda entrega termina com o endereço local de teste (`http://localhost:15173`) se o sistema estiver no ar, ou com a pergunta se ela quer que o agente o suba. O agente fala com ela em pt-BR e em termos do dia a dia da perícia, nunca de código, e pergunta só sobre comportamento do sistema. Nada disso relaxa a arquitetura: se o pedido exigir quebrar uma regra ou AD ativa, o agente para e explica a escolha em linguagem simples antes de qualquer código.
- **Reason**: escolha do usuário em 2026-11-01: a perita conhece o processo e é quem valida; branch, PR e revisão por outra pessoa não existem nesse arranjo e só travariam o trabalho.
- **Trade-off**: sem revisão humana de código, a qualidade depende do gate (`pnpm run check`, CI no push da `main`) e do agente seguir as skills; um commit quebrado vai direto para a `main` (o CI acusa e o agente corrige no commit seguinte, sem reescrever histórico).
- **Scope**: `AGENTS.md` (protocolo, seções 2 e 3), `CLAUDE.md`, `.agents/skills/ethica-commit-standards/SKILL.md`, `.agents/skills/ethica-docs/SKILL.md`. Substitui o fluxo de branch + PR de toda tarefa; a AD-142 vale só para o histórico da `english-naming`.
- **Date**: 2026-11-01
- **Status**: active

### AD-144
- **Decision**: O escritório (tenant) é cadastrado **só com CNPJ**; perito pessoa física (CPF) não é suportado. `provisionTenantSchema` continua exigindo 14 dígitos.
- **Reason**: escolha do usuário em 2026-11-01, fechando a pendência de `fundacao-ethica` ("Tenant com CPF").
- **Trade-off**: perito sem empresa aberta não usa o Ethica como escritório próprio.
- **Scope**: `packages/contracts/src/schemas/provisionTenant.schema.ts`, `docs/features/fundacao-ethica/feature.md`.
- **Date**: 2026-11-01
- **Status**: superseded by AD-244 (CPF ou CNPJ)

### AD-145
- **Decision**: Não serão escritos testes e2e de router para `case`, `agenda`, `finance` e `prospecting` além dos que já existem; a cobertura atual (unit de service e provider, e2e já presentes) é suficiente. IA (redação do laudo, transcrição do áudio, leitura do PDF da ata — AD-124, AD-114) e a validação do Datajud com a chave real (AD-105) ficam para uma rodada posterior.
- **Reason**: escolha do usuário em 2026-11-01; a prioridade é validar e corrigir o que já existe com a perita e entregar as frentes de laudo, avisos, rotas, membros e produção.
- **Trade-off**: regressão de rota nesses módulos aparece no UAT, não no CI.
- **Scope**: `docs/features/fundacao-ethica/feature.md`, `docs/roadmap.md`.
- **Date**: 2026-11-01
- **Status**: active (Datajud com a chave real superseded by AD-271)

### AD-146
- **Decision**: As chaves do storage S3 (AD-120) passam a ser **por escritório e por perícia**: `tenants/<tenantId>/office/…` para o que é do escritório (logo) e `tenants/<tenantId>/cases/<caseId>/…` para o que é da perícia, com subpasta por tipo (`inspections/<appointmentId>/<mediaId>`, `reports/<reportId>/…`). Excluir a perícia apaga a pasta dela e devolve a cota. A troca do RustFS local para o bucket S3 de produção é **só configuração** (`S3_*`), sem código. Detalhe e perguntas em aberto em `.specs/features/producao-api/spec.md`.
- **Reason**: escolha do usuário em 2026-11-01 ("pastas separadas por tenant e agrupadas por perícia, usadas dentro dos laudos"; "estruture para depois só mudar a conexão").
- **Trade-off**: arquivos de dev gravados na chave antiga ficam órfãos (sem migração, seed refeito, AD-141).
- **Scope**: `apps/api/src/providers/fileStorage.ts`, `apps/api/src/modules/{agenda,identity,documents}/`, `apps/api/src/events/`, `RUN_BOOK.md`. Supersede a forma da chave da AD-129 (`tenants/<tenantId>/inspections/…`).
- **Date**: 2026-11-01
- **Status**: active

### AD-147
- **Decision**: Os avisos (prazos hoje; financeiro e push em `avisos-notificacoes`) passam a sair de uma **varredura agendada** (cron no processo da API, a cada hora) que envia a partir das 07:00 de `America/Sao_Paulo` o que ainda não foi enviado no dia, com cada envio (pessoa × dia × tipo) gravado no banco com índice único como trava. O `setTimeout` encadeado de `apps/api/src/server.ts` sai. Detalhe em `.specs/features/avisos-notificacoes/spec.md`.
- **Reason**: escolha do usuário em 2026-11-01 ("cron job no servidor a cada x tempo verificando se tem coisa com vencimento próximo"); recupera o dia perdido com a API fora do ar e evita duplicidade com mais de uma réplica.
- **Trade-off**: uma collection a mais só para a trava; o aviso pode chegar até uma hora depois das 07:00 quando a API volta.
- **Scope**: `apps/api/src/server.ts`, `apps/api/src/modules/agenda/deadlineReminder.service.ts`, `packages/db`. Supersede, na AD-110, o disparo único às 07:00 por timer (preferência por usuário e conteúdo do aviso continuam).
- **Date**: 2026-11-01
- **Status**: active (local da varredura superseded by AD-267; trava pessoa a pessoa em toda rodada superseded by AD-342)

### AD-148
- **Decision**: Membros do escritório têm CRUD **só do admin**: convidar (já existe), editar nome e perfil, desativar e reativar, e cancelar ou reenviar convite pendente. "Remover" é **desativar** (`User.active: false`, sessões encerradas): o membro nunca é apagado, para o diário de bordo e os registros em que é responsável continuarem legíveis. O admin não desativa a si mesmo nem troca o próprio perfil. Detalhe em `.specs/features/gestao-membros/spec.md`.
- **Reason**: escolha do usuário em 2026-11-01 ("crie o CRUD apenas para o admin"); AD-137 já reserva usuários ao admin.
- **Trade-off**: e-mail de membro desativado continua ocupado (não dá para convidar o mesmo e-mail como membro novo; reativa-se o antigo).
- **Scope**: `apps/api/src/modules/identity/`, `apps/web/src/routes/_private/_admin/users/`, `packages/contracts`.
- **Date**: 2026-11-01
- **Status**: active (o membro nunca apagado e a pergunta ao trocar o perfil superseded by AD-333)

### AD-149
- **Decision**: Laudo concluído pode ser **reaberto** ("Editar laudo") por quem tem `expert_reports` `update`: volta a rascunho sem desfazer prazo protocolado, movimentação de entrega nem etapa da perícia. Laudo (rascunho ou concluído) pode ser **excluído** por quem tem `expert_reports` `delete`, só depois de digitar o número do processo no diálogo de confirmação. Detalhe em `.specs/features/laudo-vistoria/spec.md`.
- **Reason**: escolha do usuário em 2026-11-01 ("o laudo pode ser concluído sem querer; excluir pode existir, mas depende de confirmação explícita").
- **Trade-off**: laudo concluído deixa de ser imutável; quem precisa da versão entregue guarda o PDF exportado.
- **Scope**: `apps/api/src/modules/documents/report.*`, `apps/web/src/routes/_private/expert-reports/details/`. Supersede, na AD-126, "laudo concluído é só leitura" e "laudo concluído não é excluído".
- **Date**: 2026-11-01
- **Status**: active

### AD-150
- **Decision**: O mapa do dia ganha **ponto de partida escolhido** (localização, endereço do escritório ou endereço digitado, lembrado por pessoa no servidor) e a rota pelas ruas passa a vir de um **OSRM próprio** (container com o mapa do OpenStreetMap) chamado **pela API** por um provider (`ROUTING_URL`), no lugar do OSRM público chamado do navegador. Sem serviço configurado, o mapa mostra linhas retas e os atalhos Maps/Waze. Detalhe em `.specs/features/rotas-vistoria/spec.md`.
- **Reason**: escolha do usuário em 2026-11-01 ("rotas de vistoria partindo de um endereço digitado, com serviço de rota próprio").
- **Trade-off**: o container de rota pede vários GB de RAM para o mapa do Brasil; o geocode continua no Nominatim por provider (trocável por configuração).
- **Scope**: `apps/api/src/providers/`, `apps/api/src/modules/agenda/`, `apps/api/src/modules/identity/office.*`, `apps/web/src/routes/_private/field/map/`, `docker-compose.yml`. Supersede, na AD-131, o OSRM público pelo navegador e o endereço de partida no `localStorage`.
- **Date**: 2026-11-01
- **Status**: active (ponto de partida: endereço no servidor e opção "Escritório" superseded by AD-372)

### AD-151
- **Decision**: A agenda de contatos das varas (do trabalho e cíveis) é um **cadastro do escritório**, que começa vazio e cresce pela tela ou por planilha; o Ethica não mantém uma base nacional pronta. Detalhe em `.specs/features/contatos-varas/spec.md`.
- **Reason**: escolha da perita em 2026-11-01; não há fonte oficial única com os contatos de todas as varas, e uma base raspada dos sites dos tribunais ficaria incompleta e desatualizada.
- **Trade-off**: a agenda é útil aos poucos; uma base inicial pode ser carregada por planilha quando houver.
- **Scope**: `apps/api/src/modules/case/`, `apps/web`, `packages/contracts`, `packages/db`.
- **Date**: 2026-11-01
- **Status**: superseded by AD-321

### AD-152
- **Decision**: O pré-preenchimento do laudo pelo PDF do processo completo (quesitos, dados trabalhistas, pedidos da inicial) é feito por **regras sobre o texto**, como a ata (AD-114), sem IA; o que não for achado é listado e nada já escrito é apagado. Enviar modelo próprio em Word fica fora por ora. Detalhe em `.specs/features/laudo-montagem/spec.md`.
- **Reason**: pedido da perita em 2026-11-01; IA segue adiada por custo e LGPD (AD-124).
- **Trade-off**: a leitura varia por tribunal e pela forma de redigir os quesitos; a perita confere tudo.
- **Scope**: `apps/api/src/modules/documents/`, `apps/api/src/modules/case/import.service.ts`, `apps/web/src/routes/_private/expert-reports/`.
- **Date**: 2026-11-01
- **Status**: active

### AD-153
- **Decision**: Produção inicial: API na **Railway** pela imagem `Dockerfile` da raiz (Node 24 + Chromium, roda `tsx src/server.ts` sem etapa de compilação, uma réplica) e web estático na **Vercel** (`apps/web`), os dois com deploy a cada push na `main`. O web chama a API por `/api` no próprio domínio da Vercel, que repassa para a Railway (`apps/web/vercel.json`), em vez de chamar o domínio da Railway direto. Banco no MongoDB Atlas hospedado (AD-059). Passo a passo em `RUN_BOOK.md`.
- **Reason**: pedido em 2026-11-01 ("por enquanto pode ser na Railway, deploy pelos commits na main, front na Vercel sem domínio"). Sem domínio próprio, `vercel.app` e `railway.app` são sites diferentes e o Safari/iPhone bloqueia o cookie de sessão entre eles; pelo repasse o cookie é do mesmo site. Os pacotes do monorepo exportam `.ts`, e compilar exigiria mudar as exportações de todos.
- **Trade-off**: cada chamada passa pela Vercel antes da Railway (um salto a mais); o domínio da Railway fica escrito no `vercel.json` e precisa ser trocado se mudar; `tsx` compila na subida (alguns segundos a mais no boot). Com domínio próprio, basta apontar `api.` e `app.` do mesmo domínio.
- **Scope**: `Dockerfile`, `.dockerignore`, `railway.json`, `apps/web/vercel.json`, `RUN_BOOK.md`. Na spec de `producao-api`, substitui o "`Dockerfile` multi-stage com `tsc`" por `tsx` e decide a hospedagem que estava fora de escopo.
- **Date**: 2026-11-01
- **Status**: active

### AD-154
- **Decision**: O fluxo da AD-143 deixa de validar na tela local e de terminar a entrega com o endereço `http://localhost:15173` ou a pergunta de subir o sistema. Ao concluir: gate técnico, conferência de padrão, registro e push na `main`, sem apresentar o resultado. Publicação na nuvem não é descrita no harness.
- **Reason**: pedido do usuário em 2026-11-02: o sistema já está na nuvem, tudo que entra na `main` é publicado, e a perita testa na produção pedindo ajustes ao agente.
- **Trade-off**: o comportamento na tela é conferido pela perita depois da publicação, não pelo agente antes do push; o gate técnico e o CI seguem como rede de segurança.
- **Scope**: `AGENTS.md` (seções "Com quem você trabalha" e protocolo, passo 3), `CLAUDE.md`, `RUN_BOOK.md`, `docs/architecture.md`. Supersede, na AD-143, a validação com a perita antes do envio e o endereço local no fim de toda entrega.
- **Date**: 2026-11-02
- **Status**: active

### AD-155
- **Decision**: O Ethica deixa de ter senha. Entrar e se cadastrar é pela **chave de acesso enviada ao e-mail** (`AccessKey` em `packages/db`, dono `identity`): botão com link de uso único e código de 6 dígitos no mesmo e-mail, válidos por 15 minutos, uma chave viva por e-mail e 5 tentativas de código. `POST /auth/access-key` responde igual com ou sem conta; `POST /auth/access-key/verify` abre a sessão ou, para e-mail sem conta, devolve um bilhete de 30 minutos para `POST /auth/signup`, que cria o escritório **ativo** com a pessoa como admin (**cadastro aberto**). O convite pede só o nome. A sessão passa a 30 dias. Saem `User.password`, `POST /auth/signin`, `PUT /me/password`, o bcrypt e as senhas dos scripts de carga. Detalhe em `.specs/features/acesso-email/spec.md`.
- **Reason**: pedido da perita em 2026-11-02 ("transferirmos a segurança de login ao provedor de email do usuario"); ela escolheu link e código, cadastro aberto e 30 dias.
- **Trade-off**: quem perde o acesso ao e-mail perde o acesso ao Ethica; entrar depende de o e-mail chegar (SMTP, AD-156). Qualquer pessoa pode criar um escritório; o CNPJ continua único e obrigatório (AD-144). "Passkey" biométrica (WebAuthn) fica fora.
- **Scope**: `packages/db/src/models/{access-key,user}.model.ts`, `packages/contracts/src/schemas/{access,acceptInvite,account}.schema.ts`, `apps/api/src/modules/identity/{auth,invite,account}.*`, `apps/api/src/config/cookie.config.ts`, `apps/api/scripts/`, `apps/web/src/routes/_public/{auth,invite}/`, `apps/web/src/routes/_private/account/`.
- **Date**: 2026-11-02
- **Status**: active (cadastro aberto e gratuito superseded by AD-230)

### AD-156
- **Decision**: Em produção (`NODE_ENV=production`) a API recusa subir sem `MAIL_PROVIDER=nodemailer`, `SMTP_HOST` e `SMTP_FROM` (`apps/api/src/config/env.config.ts`).
- **Reason**: com o acesso só por e-mail (AD-155), uma API sem SMTP real ficaria no ar sem ninguém conseguir entrar; falhar na subida mantém a versão anterior rodando na Railway (o deploy novo não passa no healthcheck).
- **Trade-off**: o deploy que traz a AD-155 só entra no ar depois que o SMTP for configurado na Railway. Na spec de `producao-api`, o SMTP deixa de ser opcional.
- **Scope**: `apps/api/src/config/env.config.ts`.
- **Date**: 2026-11-02
- **Status**: active

### AD-157
- **Decision**: Enquanto o envio de e-mail estiver bloqueado na Railway (plano Hobby não libera SMTP), a tela `/auth` ganha o "Cadastro de teste": e-mail + senha por conta. E-mail novo segue para o passo "Criar escritório" (mesmo ticket da AD-155, agora carregando o hash da senha) e vira admin; e-mail com senha entra direto. Supersede parcialmente a AD-155 (a senha volta, só para essas contas).
- **Reason**: pedido do dono do produto para usar o sistema em produção sem esperar o e-mail. Senha por conta (e não uma senha única de teste) foi a escolha dele.
- **Trade-off**: a rota é pública: qualquer pessoa cria conta de teste com qualquer e-mail, sem provar que é dona dele, e esse e-mail fica ocupado para o cadastro pela chave. Conta criada pela chave não tem senha e nunca entra por aqui. Hash com `crypto.scrypt` (sem dependência nova), `select: false`. Remover a tela e `User.passwordHash` quando o envio de e-mail funcionar.
- **Scope**: `packages/db/src/models/user.model.ts`, `packages/contracts/src/schemas/access.schema.ts`, `apps/api/src/modules/identity/auth.*`, `apps/web/src/routes/_public/auth/`.
- **Date**: 2026-11-02
- **Status**: superseded by AD-220

### AD-158
- **Decision**: A seção "Perícias" passa a "Serviços" só no texto da tela (o código segue `Case`). O tipo de serviço é uma lista única: os judiciais são `courtType` × `role`; o tipo criado pelo escritório é `courtType: 'other'` + `Case.serviceType` (nome), sem coleção própria — a lista vem dos nomes já usados (`GET /expert-cases/service-types`). No tipo do escritório, número do processo e tribunal são opcionais; o índice único do número vira parcial (só quando existe) e o `Case` passa a `syncIndexes()` na subida. Status do serviço (`serviceStatus`: proposta enviada, em andamento, entregue, com pendência, cancelado) é campo próprio, ao lado de etapa e fase (AD-133), que continuam.
- **Reason**: pedido da perita (2026-11-02): serviços que não são nomeação judicial e um status simples. Ela escolheu manter as etapas e deixar o número opcional só no tipo novo.
- **Trade-off**: `processNumber` opcional em todo o sistema: quem mostra o serviço usa `caseLabel` (número ou, sem ele, o objeto). Tipo do escritório não é renomeado nem excluído; existe enquanto um serviço o usa. Laudo de tipo `other` usa Requerente/Requerido.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/web/src/routes/_private/expert-cases/`, `apps/web/src/components/case-labels.ts`.
- **Date**: 2026-11-02
- **Status**: active (status do serviço superseded by AD-166; `courtType: 'other'` superseded by AD-177; tipo/atuação/fase digitados superseded by AD-310)

### AD-159
- **Decision**: Categorias de despesa: deslocamento, equipamentos, terceiros, materiais, taxas, alimentação e outras; categoria criada pelo escritório é `other_expenses` + `Transaction.categoryName`, com a lista dos nomes já usados (`GET /finance/expense-names`). Pagamento (Sim, Não, Parcial) e honorário líquido do serviço são calculados na tela pelos lançamentos do serviço, sem campo gravado: base = honorário fixado/contratado ou, sem ele, o proposto; líquido = base − despesas não canceladas; pago quando o recebido alcança a base (sem base, quando todo honorário lançado foi recebido).
- **Reason**: pedido da perita (2026-11-02); ela escolheu o pagamento automático pelos recebimentos e o líquido sobre o honorário fixado/contratado.
- **Trade-off**: o relatório por categoria soma as categorias novas em "Outras despesas". Trocar a categoria de um lançamento apaga o nome criado.
- **Scope**: `packages/contracts/src/schemas/transaction.schema.ts`, `packages/db/src/models/transaction.model.ts`, `apps/api/src/modules/finance/`, `apps/web/src/routes/_private/expert-cases/details/`, `apps/web/src/components/expense-category-field.tsx`.
- **Date**: 2026-11-02
- **Status**: active

### AD-160
- **Decision**: Data, hora e local da perícia no cadastro do serviço (`inspection`, só na criação) viram um compromisso de perícia de 1 hora ligado ao serviço, pelo evento `case:inspection_scheduled` consumido em `events/subscribers/agenda.subscriber.ts`. O local aceita endereço ou coordenada "lat, long"; `appointment.service.geocode` grava a coordenada digitada sem chamar o geocodificador.
- **Reason**: pedido da perita (2026-11-02). Evento porque `agenda` depende de `case` e a resposta do cadastro não usa o compromisso (AD-039).
- **Trade-off**: se o compromisso falhar, o serviço fica salvo e a falha só vai para o log; a data se ajusta depois na agenda. Duração fixa de 1 hora.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `apps/api/src/modules/case/case.service.ts`, `apps/api/src/events/`, `apps/api/src/modules/agenda/appointment.service.ts`.
- **Date**: 2026-11-02
- **Status**: active (evento `case:inspection_scheduled` superseded by AD-169)

### AD-161
- **Decision**: Número de controle de OS por serviço (`Case.serviceOrder`, índice único parcial por tenant). A sequência do escritório (sigla + ano + último número) é a coleção `ServiceOrderSequence`, dona `case`: o cadastro sem OS digitada toma o próximo número num único update com pipeline (ano diferente volta a 1), formato `SIGLA-AAAA-NNN`. Só serviços novos são numerados; a OS se digita ou corrige no serviço. `GET|PUT /expert-cases/service-order` (`PUT` só admin), configurada na tela do Escritório.
- **Reason**: pedido da perita (2026-11-03), que escolheu sigla + ano + sequência e numerar só os novos. A sequência fica no `case` porque é ele quem numera e `case` não depende de ninguém (AD-106).
- **Trade-off**: a configuração aparece no Escritório mas não mora no `Tenant`. Serviços antigos ficam sem OS até alguém digitar.
- **Scope**: `packages/db/src/models/service-order.model.ts`, `packages/db/src/models/case.model.ts`, `packages/contracts/src/schemas/{case,document}.schema.ts`, `apps/api/src/modules/case/`, `apps/web/src/routes/_private/_admin/office/`.
- **Date**: 2026-11-03
- **Status**: active

### AD-162
- **Decision**: Responsável técnico do laudo = `Signatory` (coleção do `documents`): nome, CPF, registro, formação, telefone, logo (no storage, pela cota do escritório, AD-120), cabeçalho e rodapé; sem acesso ao Ethica. `Report.Signatory` opcional: com ele, capa, abertura, assinatura, `[PERITO_*]`, logo, cabeçalho e rodapé saem dele (vazio cai no do escritório); sem ele, de quem gera o arquivo (AD-126). Cadastra quem pode criar laudo (`expert_reports`).
- **Reason**: pedido da perita (2026-11-03): o responsável técnico pode não ser a dona da conta; ela escolheu "só cadastro".
- **Trade-off**: excluir o responsável faz o laudo dele voltar para quem gera o arquivo. Não há histórico de quem assinou cada versão.
- **Scope**: `packages/db/src/models/signatory.model.ts`, `apps/api/src/modules/documents/signatory.*`, `apps/api/src/modules/documents/report.service.ts`, `apps/web/src/components/signatory-dialog.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-163
- **Decision**: Modelos padrão viram lista (`REPORT_DEFAULT_TEMPLATES`, id → tipo; o primeiro do tipo é o sugerido), com o "Laudo pericial trabalhista" da perita (`standard-labor-report`). Seção ganha `unnumbered` (modelo e laudo) e, no laudo, `included` ("Faz parte do laudo": fica no rascunho, não sai nem bloqueia). Item novo no laudo (`POST /expert-reports/:id/sections`) não vem do modelo e sobrevive à troca de seções do mesmo modelo, depois do item do modelo que o precedia. Layout (`reportLayoutSchema`: fonte, tamanho, entrelinha, espaço entre parágrafos, margens, cor dos títulos, capa, sumário, abertura/assinatura) mora no modelo e é copiado para o laudo, que muda o seu; o PDF recebe as margens pelo `PdfDocument.margin`.
- **Reason**: pedido da perita (2026-11-03) com o laudo dela como modelo e o protótipo com "Faz parte do laudo" e "Adicionar item". Só Times e Arial porque o Chromium do servidor tem Liberation Serif/Sans.
- **Trade-off**: mudar o layout do modelo não muda laudos já criados. Supersede, na AD-126, "um modelo padrão por tipo".
- **Scope**: `packages/contracts/src/schemas/report.schema.ts`, `packages/db/src/models/{report,template}.model.ts`, `apps/api/src/modules/documents/`, `apps/api/src/providers/pdfRenderer.ts`, `apps/web/src/routes/_private/expert-reports/`, `apps/web/src/components/numbered-list.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-164
- **Decision**: Partes sem repetição (PSV-05): `Party.nameKey` (nome sem maiúscula, acento e espaço repetido) e `crea` normalizado. `resolveParties` acha por CPF/CNPJ, OAB ou CREA e, sem achar, pelo `nameKey` do mesmo tipo quando o cadastro não tem documento diferente; completa documento e contatos que faltam, nunca sobrescreve. `POST /parties/merge-duplicates` (admin) junta os cadastros antigos do mesmo tipo e nome no mais antigo e move as perícias; documentos diferentes = pessoas diferentes, mantidas. No serviço, o advogado é da parte que vem logo antes dele no mesmo polo (ordem da lista, sem campo novo); o PDF já lê nessa ordem e agora traz CREA, e-mail e telefone.
- **Reason**: pedido da perita (2026-11-03): advogados dentro da parte, cada nome uma vez, CREA e contatos lidos do processo.
- **Trade-off**: homônimos sem documento viram um cadastro só; quem precisar separar edita depois. Reordenar as partes por fora da tela muda quem representa quem.
- **Scope**: `packages/contracts/src/schemas/party.schema.ts`, `packages/db/src/models/party.model.ts`, `apps/api/src/modules/case/{party.service,party.repository,case.repository,import.service}.ts`, `apps/web/src/routes/_private/expert-cases/@components/case-parties-fields.tsx`, `apps/web/src/routes/_private/parties/`. Supersede, na AD-115, "sem documento, pelo nome exato".
- **Date**: 2026-11-03
- **Status**: active

### AD-165
- **Decision**: O laudo iniciado pelo serviço aceita qualquer modelo cadastrado, e o tipo do documento (laudo ou parecer) é o do modelo escolhido; trocar o modelo de um rascunho segue exigindo o mesmo tipo. O cadastro do serviço perde o bloco "Dados do laudo trabalhista" (os dados seguem no serviço e vêm pelo "Preencher pelo processo" do laudo) e a data/hora da perícia ficam opcionais (com data, a hora é pedida; sem data, não há compromisso); o local da perícia vira o local do serviço quando ele não tem.
- **Reason**: pedido da perita (2026-11-03).
- **Trade-off**: um assistente técnico pode iniciar um laudo pericial e vice-versa; a escolha é dela. Supersede, na LAU-06 (AD-126), o tipo pela atuação.
- **Scope**: `apps/api/src/modules/documents/report.service.ts`, `apps/api/src/modules/case/case.service.ts`, `packages/contracts/src/schemas/case.schema.ts`, `apps/web/src/routes/_private/expert-reports/`, `apps/web/src/routes/_private/expert-cases/@components/case-form-fields.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-166
- **Decision**: O serviço tem **um status só** (`Case.status`, `CASE_STATUS`): nomeado – aguardando aceite, proposta de honorários enviada, honorários aceitos – aguardando data da perícia, perícia agendada, perícia realizada – laudo em elaboração, laudo entregue, esclarecimentos/impugnação, aguardando pagamento, concluído, suspenso, recusado/cancelado. Saem a fase detalhada e a situação derivada (AD-133) e o `serviceStatus` (AD-158). Fechados = concluído e recusado; parados excluem também o suspenso. Os dados antigos são convertidos na subida da API (`migrateCaseStatus` em `packages/db/src/models/case.model.ts`, idempotente). O rótulo de tela não é o valor (`CASE_STATUS_KEY` em `apps/web/src/components/case-labels.ts`), porque `completed`/`declined` têm outro texto em outros domínios.
- **Reason**: a perita aprovou a lista sugerida em 2026-11-03; três classificações ao mesmo tempo se repetiam.
- **Trade-off**: a conversão perde a fase detalhada (ex.: "Respondendo impugnação" vira só esclarecimentos/impugnação). Supersede, na AD-133, fase e situação; na AD-158, o status do serviço.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/server.ts`, `apps/api/src/modules/case/`, `apps/api/src/modules/documents/`, `apps/web/src/components/case-labels.ts`, `apps/web/src/routes/_private/expert-cases/`.
- **Date**: 2026-11-03
- **Status**: active (status único superseded by AD-178: fase + status)

### AD-167
- **Decision**: Importação de planilha de **qualquer modelo** (RSV-04): cada coluna é ligada a um campo pelo nome (`suggestCsvField`, sinônimos em `packages/contracts/src/schemas/import.schema.ts`, sem diferença de maiúscula, acento e pontuação); a perita confere as colunas numa tela (! no que não foi reconhecido com certeza) e a importação recebe o campo de cada coluna em `?fields=`. Separador `;`, `,` ou tabulação; arquivo do Excel em Windows-1252 é lido no navegador. Valor ilegível fica em branco e vai para Observações com "(!)"; coluna sem campo vai para Observações como "Coluna: valor". Sem objeto, o tipo de serviço vira o objeto. Sem IA (AD-114 segue).
- **Reason**: escolha da perita em 2026-11-03 (conferir só as colunas, não linha a linha).
- **Trade-off**: o arquivo é enviado duas vezes (colunas e importação), sem guardar nada no servidor entre os dois. Supersede, na AD-115, o modelo fixo de colunas.
- **Scope**: `packages/contracts/src/schemas/import.schema.ts`, `apps/api/src/modules/case/import.*`, `apps/web/src/routes/_private/expert-cases/import/`.
- **Date**: 2026-11-03
- **Status**: active

### AD-168
- **Decision**: O PDF do processo usa as partes do **último cabeçalho com os dois polos** (o último despacho) ou, sem ele, do primeiro (a petição inicial); a data de nomeação é a **mais recente** das frases que nomeiam perito; o prazo do laudo não é mais preenchido pelo PDF (aviso `deadline_calculated` removido). O detalhe do serviço mostra cada cadastro uma vez por polo e tipo, o que corrige os serviços já gravados com repetição.
- **Reason**: pedido da perita (2026-11-03): partes repetidas no detalhe, renomeação no mesmo processo e prazo digitado por ela.
- **Trade-off**: parte incluída num documento antigo e ausente do último cabeçalho fica de fora; a perita acrescenta na tela.
- **Scope**: `apps/api/src/modules/case/import.service.ts`, `apps/api/src/modules/case/case.repository.ts`.
- **Date**: 2026-11-03
- **Status**: active

### AD-169
- **Decision**: Agenda por eventos. Quem tem data avisa a agenda pelo evento único `agenda:entries_synced` (origem = fonte + id, e a lista completa dos itens dela); a agenda substitui os itens daquela origem a cada aviso (lista vazia = origem apagada). Itens de dia inteiro ficam em `CalendarEntry` (dono `agenda`): prazo, honorário a receber, despesa e recebimento, com estado aberto, feito (protocolado/pago), perdido ou cancelado, e continuam no dia depois de pagos ou cancelados. A perícia do serviço (`inspection` no aviso, com hora) vira o compromisso de perícia automático do serviço, criado no cadastro e movido na edição. Os mapeamentos origem → itens são funções puras em `packages/contracts/src/schemas/calendar-entry.schema.ts`, usadas por quem emite e pelo preenchimento inicial (`backfillCalendarEntries`, na subida, só com a coleção vazia). Itens do financeiro só para quem vê o financeiro (AD-137). Sai `case:inspection_scheduled` e a rota `GET /expert-cases/deadlines` (a agenda não lê mais os prazos do `case`). O feed iCal segue com compromissos e prazos pendentes.
- **Reason**: pedido de 2026-11-03: data da perícia, financeiro e outras datas na agenda, com a agenda por eventos aceitando vários tipos; respostas: as quatro origens, pago fica marcado, "planilha" é a agenda.
- **Trade-off**: a agenda guarda uma cópia; um aviso perdido (falha do handler, só no log, AD-039) deixa a cópia desatualizada até a próxima mudança da origem. Prazos apagados junto com o serviço saem pelo `case:deleted`.
- **Scope**: `packages/contracts/src/schemas/calendar-entry.schema.ts`, `packages/db/src/models/calendar-entry.model.ts`, `apps/api/src/events/`, `apps/api/src/modules/agenda/calendar-entry.*`, `apps/api/src/modules/{case,finance}/`, `apps/web/src/routes/_private/agenda/`.
- **Date**: 2026-11-03
- **Status**: active (origem `deadline` → `notification` adjusted by AD-266)

### AD-170
- **Decision**: O laudo vira modelo do escritório pelo "…" (Salvar como modelo): entram só os itens que fazem parte do laudo, com o texto escrito na variante que o item usa (a outra variante vem do modelo original, se ainda existir), o layout do laudo e o tipo. O texto já resolvido com os dados do serviço volta aos marcadores (`[NUMERO_PROCESSO]`, nomes, datas) quando o valor tem 8 caracteres ou mais. Marcar/desmarcar "Faz parte do laudo" (e a escolha de itens do modelo) leva junto os subitens do tópico; marcar também marca os tópicos acima.
- **Reason**: pedido da perita (2026-11-03): montar um laudo genérico, escolhendo tópicos, e reaproveitar como modelo; o tópico desmarcado deixava os subitens marcados.
- **Trade-off**: valor curto (comarca, "Réu") fica escrito no modelo para não trocar palavras comuns do texto; a perita corrige no modelo. O laudo continua ligado ao modelo de onde nasceu.
- **Scope**: `apps/api/src/modules/documents/report.service.ts` (`saveAsTemplate`, `updateSection`), `packages/contracts/src/schemas/report.schema.ts` (`sectionFamily`), `apps/web/src/routes/_private/expert-reports/details/index.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-171
- **Decision**: No laudo, cada item tem na própria linha as setas de subir/descer, "Faz parte do laudo" e um "…" com Editar título, Adicionar item abaixo, Adicionar subitem e Remover; o item aberto só edita o texto. A seta move o item com os subitens e troca com o vizinho do mesmo nível, sem sair do tópico em que está. Item novo entra depois dos subitens do item escolhido (antes entrava logo abaixo e "roubava" os subitens). Ao refazer a escolha de itens do modelo, item criado no laudo cujo item de referência saiu fica depois do item acima que ficou (antes sumia).
- **Reason**: pedido da perita (2026-11-03): editar título de item e subitem, adicionar item e subitem e reordenar por setas.
- **Trade-off**: subitem não muda de tópico pelas setas (remove e cria no outro). Refazer a escolha de itens do modelo volta os itens do modelo à ordem do modelo.
- **Scope**: `apps/api/src/modules/documents/report.service.ts` (`moveSection`, `addSection`, `chooseSections`), `apps/web/src/routes/_private/expert-reports/details/@components/report-sections-list.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-172
- **Decision**: Cabeçalho e rodapé do escritório têm fonte (Times, Arial), tamanho e alinhamento próprios (`headerStyle`/`footerStyle` no `Tenant`, sem eles Arial 8,5 centralizado), aplicados no PDF e no Word; o responsável técnico usa a formatação do escritório. A sequência de OS tem um padrão com os marcadores `[SIGLA]`, `[ANO]`, `[NUMERO]` e os dígitos do número (sugerido `[SIGLA]-[ANO]-[NUMERO]`, 3 dígitos); sem `[ANO]` o número não volta a 1 em janeiro. Todo bloco de expandir/recolher (`ProductSpecs`, `NumberedList`) começa recolhido; na lista do laudo a linha inteira abre o item e "Faz parte do laudo" aparece uma vez acima da lista. Sair do "Novo laudo" com o serviço escolhido pergunta se salva como rascunho.
- **Reason**: pedido da perita (2026-11-03): formatar cabeçalho/rodapé, OS fora do padrão sugerido, tudo recolhido, itens do laudo difíceis de abrir e rótulo repetido, e não perder o novo laudo ao trocar de tela.
- **Trade-off**: a formatação é uma só por escritório (o responsável técnico tem texto próprio, não formatação própria). Sequência antiga sem padrão lê como o sugerido, sem migração. O aviso de saída não cobre fechar a aba (o navegador só mostra o aviso padrão dele).
- **Scope**: `packages/contracts/src/schemas/document.schema.ts`, `packages/db/src/models/{tenant,service-order}.model.ts`, `apps/api/src/modules/documents/{document.layout,report.docx}.ts`, `apps/api/src/modules/case/service-order.repository.ts`, `apps/web/src/components/{numbered-list,product-specs}.tsx`, `apps/web/src/routes/_private/_admin/office/`, `apps/web/src/routes/_private/expert-reports/add/index.tsx`.
- **Date**: 2026-11-03
- **Status**: active

### AD-173
- **Decision**: O "Preencher com PDF ou ZIP" do cadastro do serviço aceita um ZIP com os PDFs do processo dividido em partes: o servidor abre o ZIP, lê só os `.pdf` na ordem do nome do arquivo ("parte 2" antes de "parte 10"), junta o texto e monta um rascunho só. ZIP sem PDF é recusado (`zip_without_pdf`); o total descompactado tem teto de 200 MB.
- **Reason**: pedido da perita (2026-11-03): processo baixado do PJe em várias partes.
- **Trade-off**: só ZIP (RAR e 7z não). Parte escaneada sem texto não ajuda a preencher; o rascunho sai do texto das outras partes. O arquivo não fica guardado, como o PDF (AD-114).
- **Scope**: `apps/api/src/modules/case/import.service.ts` (`extractPdfText`), `apps/api/src/modules/case/case.router.ts`, `apps/web/src/routes/_private/expert-cases/add/`.
- **Date**: 2026-11-03
- **Status**: superseded by AD-183

### AD-174
- **Decision**: O título de cada parte do laudo aparece do mesmo jeito na tela (laudo, modelo e escolha de itens), no PDF e no Word: item (nível 1) todo em maiúsculas; subitem com a primeira letra maiúscula e o resto como foi digitado (`sectionTitle` em `packages/contracts/src/schemas/report.schema.ts`). O título gravado não muda; a regra é aplicada ao mostrar. Substitui o `text-transform: uppercase` que só o título do item no corpo do PDF tinha (o sumário do PDF e o Word mostravam como digitado).
- **Reason**: pedido da perita (2026-11-03), com o laudo ETH-2026-008 como referência de formatação.
- **Trade-off**: o subitem não é passado para minúsculas, senão siglas como NR-15, PPP e LTCAT quebrariam; um subitem digitado todo em maiúsculas continua assim.
- **Scope**: `packages/contracts/src/schemas/report.schema.ts`, `apps/api/src/modules/documents/report.templates.ts`, `apps/api/src/modules/documents/report.docx.ts`, `apps/web/src/routes/_private/expert-reports/`.
- **Date**: 2026-11-03
- **Status**: active

### AD-175
- **Decision**: O laudo guarda quem gravou por último (`Report.UpdatedBy`), atualizado em toda escrita do rascunho e na conclusão; a lista devolve `updatedById` e o nome (`updatedByName`, uma consulta `$in` aos usuários) e mostra o nome abaixo da data em "Atualizado em". As escritas do repositório recebem `{ tenantId, userId }` em vez de só o tenant. A lista também traz tribunal e vara do resumo da perícia (`CaseSummary.court`/`division`). Envio de foto não conta como atualização (a foto só entra no laudo quando o texto do item é salvo).
- **Reason**: pedido da perita (2026-11-03): saber quem mexeu por último em cada rascunho.
- **Trade-off**: laudos gravados antes deste campo ficam sem nome até a próxima edição; não se usa o diário de bordo (AD-134) porque ele expira em 1 ano e depende do caminho da requisição.
- **Scope**: `packages/db/src/models/report.model.ts`, `apps/api/src/modules/documents/report.{repository,service,schema}.ts`, `apps/api/src/modules/case/case.{repository,schema}.ts`, `apps/web/src/routes/_private/expert-reports/list/`.
- **Date**: 2026-11-03
- **Status**: active

### AD-176
- **Decision**: No tipo de serviço do escritório (`courtType: 'other'`, AD-158) a atuação e o status podem ser digitados: `role: 'other'` + `Case.roleName` e `status: 'custom'` + `Case.statusName` (status digitado conta como em aberto; Concluído e Cancelado continuam `completed`/`declined`). O serviço ganha `Case.contractor` (nome, CPF/CNPJ, telefone, e-mail, endereço), campo do serviço e não parte do cadastro (AD-117). A consistência tipo × campos é `validServiceType` (contrato), checada no cadastro e com o resultado final da edição; virar judicial apaga nome do tipo, atuação e status digitados e contratante. A data de entrega cria o prazo "Entrega do serviço". O cadastro aceita honorário contratado e `payment` (valor ≤ honorário, data): `case:fixed_fees` leva `received` e o financeiro lança o recebimento; só `finance:create` envia pagamento (403). `GET /expert-cases/service-types` devolve `roleName` e os `statuses` digitados de cada tipo.
- **Reason**: pedido da perita (2026-11-03): serviço contratado por cliente, sem processo nem rotina judicial; ela escolheu os campos, "escolher ou digitar" para atuação e status, Concluído/Cancelado fixos e a entrega como prazo com aviso.
- **Trade-off**: contratante obrigatório só no formulário (a importação por PDF/planilha cria o tipo sem ele); serviços do tipo próprio já cadastrados mantêm o status da rotina judicial até serem trocados; o prazo "Entrega do serviço" não é protocolado sozinho ao concluir um laudo (só "Entrega do laudo" é); pagamento só no cadastro.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/api/src/modules/finance/transaction.service.ts`, `apps/api/src/events/event-types.ts`, `apps/api/src/modules/documents/documents.templates.ts`, `apps/web/src/routes/_private/expert-cases/`, `apps/web/src/components/case-labels.ts`.
- **Date**: 2026-11-03
- **Status**: active (`status: 'custom'`/`statusName` superseded by AD-178: `phase: 'custom'`/`phaseName`; tipo/atuação/fase digitados superseded by AD-310)

### AD-177
- **Decision**: O cadastro separa **Esfera** de **Tipo de serviço**. `Case.courtType` vira a esfera (`labor`, `civil`, `federal`, `extrajudicial`, obrigatória); sai o `other` da AD-158, convertido para `extrajudicial` na subida (`migrateCases`). O tipo é Perícia (`role: court_expert`), Assistência técnica (`technical_assistant`), **Parceria** (`partnership`, novo papel) ou um tipo do escritório (`serviceType`). Tipo próprio = tem nome de tipo ou é parceria (`isOwnType`), e só ele usa o formulário de contratante, status e atuação abertos (AD-176). Perícia e assistência exigem processo, tribunal e esfera de tribunal. Na edição, `null` apaga: os campos do tipo próprio ao virar judicial e as datas apagadas ("Limpar data" no `DatePicker`). A lista filtra por esfera, tipo (`role` ou `serviceType`) e período de entrega (prazo "Entrega do laudo"/"Entrega do serviço", com aviso na tela). "Serviços em aberto" passa a contar o status digitado.
- **Reason**: pedido da perita (2026-11-03): esfera e tipo à parte, parceria, filtros por todos os tipos e por período, e data que volta a ficar em branco. Ela escolheu a data de entrega no filtro, parceria como tipo novo, esfera também no tipo novo (com extrajudicial) e dois filtros.
- **Trade-off**: tipos do escritório antigos ficam com esfera Extrajudicial até alguém trocar; perícia ou assistência não podem ser extrajudiciais; apagar a data da perícia na edição continua sem mover/remover o compromisso (só o cadastro e a troca de data movem).
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/api/src/modules/documents/`, `apps/web/src/components/{case-labels.ts,date-picker.tsx}`, `apps/web/src/routes/_private/expert-cases/`.
- **Date**: 2026-11-03
- **Status**: active (esfera Extrajudicial, esfera fora da perícia e Parceria superseded by AD-178; tipo/atuação/fase digitados superseded by AD-310)

### AD-178
- **Decision**: O serviço tem **fase** e **status** separados. `Case.phase` (`CASE_PHASES`, em grupos `CASE_PHASE_GROUPS`: inicial, de perdas, final, de recebimento, auxiliares) é a lista da perita; no tipo do escritório, `phase: 'custom'` + `Case.phaseName` (substitui `status: 'custom'`/`statusName`), além de "Honorários recebidos". `Case.status` vira `active | suspended | canceled`. Encerrado = `canceled` ou fase de perdas ou `fees_received` (`isCaseClosed`); parado só com `active` e fase aberta. Tipo de serviço: Perícia, Assistência técnica, tipos do escritório e Cadastrar novo; **Esfera** (`courtType`, `labor | civil | federal`, agora opcional) só e obrigatória na perícia. Assistência técnica usa o formulário de contratante (`usesContractor`), sem processo obrigatório. Saem a esfera Extrajudicial e o papel `partnership`. Conversão na subida (`migrateCases`): status antigo → fase + status (tabela em `.specs/features/fase-servico/design.md`), Extrajudicial → sem esfera, Parceria → tipo do escritório "Parceria" (`role: other`, `roleName: 'Parceria'`). Data da nomeação obrigatória só no formulário da perícia (`validNominationDate`).
- **Reason**: pedido da perita (2026-11-03) com a lista de fases do sistema que ela usava; ela escolheu assistência com contratante, fases digitadas no tipo novo, perdas como encerramento e processo, tribunal e data da nomeação obrigatórios.
- **Trade-off**: serviços antigos suspensos ou recusados perdem a etapa (voltam para "Aguardando agendamento perícia"); assistência antiga perde a esfera na primeira edição; laudo de assistência técnica sem esfera chama as partes de Requerente/Requerido; a importação de PDF/planilha cria sem data da nomeação.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/api/src/modules/documents/`, `apps/web/src/components/case-labels.ts`, `apps/web/src/routes/_private/expert-cases/`, `apps/web/src/routes/_private/@components/cases-phase-chart.tsx`.
- **Date**: 2026-11-03
- **Status**: active (lista de fases ampliada por AD-180; tipo/atuação/fase digitados superseded by AD-310; assistência sem processo, vara e partes na tela superseded by AD-327)

### AD-179
- **Decision**: Laudo feito fora do Ethica entra pelo PDF: `Report.file` (`key`, `name`, `bytes`) marca o laudo **anexado**, que nasce `completed`, sem itens, com o tipo pelo papel no serviço (`reportRoleType`) e o nome do arquivo em `templateName`. `POST /expert-reports/file` recebe o PDF no corpo (AD-118) e os dados na query; a cota é reservada antes (AD-120). "Registrar a entrega" é o mesmo trecho de concluir (`fileDelivery`). `GET /:id/pdf` devolve o arquivo enviado e o Word responde 404. Excluir aceita rascunho **ou** anexado (`report.repository.remove`); concluído no Ethica continua não saindo (AD-126). Salvar como modelo o anexado lê o texto do PDF e separa títulos numerados em itens pelo nível do número (`templateSectionsFromText`).
- **Reason**: pedido da perita (2026-11-03): anexar ou importar laudo no serviço; ela escolheu importar = anexar PDF com a pergunta de salvar como modelo, concluído com a entrega e botões lado a lado.
- **Trade-off**: o anexado não se edita nem exporta Word; títulos fora do padrão numerado viram texto; PDF escaneado não vira modelo; excluir não reabre o prazo cumprido.
- **Scope**: `packages/db/src/models/report.model.ts`, `apps/api/src/modules/documents/report.{service,repository,schema,router,controller,attachment}.ts`, `apps/web/src/routes/_private/expert-cases/details/@components/`, `apps/web/src/routes/_private/expert-reports/`.
- **Date**: 2026-11-03
- **Status**: active

### AD-180
- **Decision**: A fase inicial ganha `nomination_accepted`, `fee_proposal`, `document_request` (no começo), `inspection_scheduled` e `inspection_done` (no fim); novo grupo `intermediate` (entre inicial e de perdas) com `drafting_report`, `pending_documents` e `reviewing_report`. `awaiting_expert_report` sai: `migrateCases` passa os serviços nele para `drafting_report`; `reviewing_report` muda de grupo e de rótulo ("Laudo em revisão"). Concluir o laudo com a entrega avança de qualquer fase inicial ou intermediária. A importação de planilha reconhece os nomes novos. Mesma lista na perícia e na assistência técnica.
- **Reason**: pedido da perita (2026-11-04); ela escolheu trocar as fases antigas parecidas pelas novas e manter a mesma lista para perícia e assistência.
- **Trade-off**: "Aguardando perícia" segue ao lado de "Perícia agendada"; a planilha com "perícia realizada" passa a cair em "Perícia realizada", não mais no laudo.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/import.service.ts`, `apps/api/src/modules/documents/{document.layout,report.service}.ts`, `apps/web/src/components/case-labels.ts`.
- **Date**: 2026-11-04
- **Status**: active

### AD-181
- **Decision**: O modelo do escritório tem **detalhes** (`Template.details`, texto livre de até 300 caracteres, opcional) para separar modelos do mesmo anexo da NR por atividade. Entram ao salvar o laudo como modelo (`POST /expert-reports/:id/template`, também o anexado), ao criar e no `PATCH /expert-reports/templates/:id`, que passa de "renomear" a "nome e detalhes" (detalhe vazio é apagado). Aparecem na lista de modelos, no título do modelo e na escolha do modelo ao criar o laudo. O diálogo `SaveTemplateDialog` serve a salvar e a editar.
- **Reason**: pedido da perita (2026-11-04): guardar modelos pré-preenchidos e pré-embasados por atividade ("Laudo de insalubridade Anexo 14" — "limpeza de banheiros").
- **Trade-off**: os detalhes não entram na busca nem no laudo gerado; duplicar um modelo não copia os detalhes.
- **Scope**: `packages/contracts/src/schemas/report.schema.ts`, `packages/db/src/models/template.model.ts`, `apps/api/src/modules/documents/{template.repository,template.service,report.service,report.controller,report.router}.ts`, `apps/web/src/routes/_private/expert-reports/`.
- **Date**: 2026-11-04
- **Status**: active

### AD-182
- **Decision**: Largura das colunas das listas por regra única nos blocos de célula (`apps/web/src/components/data-table.tsx`): o título da coluna principal (`TableIdentity`: número do processo, nome) não quebra nem é cortado até `max-w-md`, então a coluna ganha a largura dele; o texto de apoio e os valores de `TableStack` aparecem inteiros, quebrando em linhas (`line-clamp-none`, `text-pretty`) dentro de `max-w-md`. Saem a largura fixa da coluna principal (`max-w-56`/`72`/`96`) e o corte em uma linha com "…".
- **Reason**: pedido da perita (2026-11-04), com foto da lista de laudos: o número do processo aparecia cortado enquanto sobrava espaço nas outras colunas; vale para todas as listas.
- **Trade-off**: linhas com muitas partes ficam mais altas; um título acima de `max-w-md` (descrição longa de lançamento) ainda termina em "…".
- **Scope**: `apps/web/src/components/data-table.tsx` (todas as listas que usam `TableIdentity`/`TableStack`).
- **Date**: 2026-11-04
- **Status**: active

### AD-183
- **Decision**: O "Preencher com PDF" do cadastro do serviço aceita **vários PDFs** numa janela em três etapas (arquivos → escolher valores → preencher). Cada PDF é lido sozinho pela rota de sempre (`POST /expert-cases/import/pdf`) e, onde os arquivos trazem valores diferentes, a perita escolhe qual entra em cada campo; as partes achadas são marcadas uma a uma. O ZIP sai: supersede **AD-173** (`zip_without_pdf` removido).
- **Reason**: pedido da perita (2026-11-04).
- **Trade-off**: um campo só existe se algum PDF sozinho o trouxer (o texto dos arquivos não é juntado). Os arquivos são lidos um por vez.
- **Scope**: `apps/api/src/modules/case/{import.service,case.router}.ts`, `packages/contracts/src/response/messages.ts`, `apps/web/src/routes/_private/expert-cases/add/`.
- **Date**: 2026-11-04
- **Status**: active

### AD-184
- **Decision**: A lista de Serviços passa às colunas Controle (OS), Serviço, Contratante, Tipo de serviço, Cliente | Comarca, Fase do serviço, Próximo prazo e Honorários. Na perícia, Contratante mostra autor e réu e Cliente | Comarca mostra tribunal e vara; nos demais tipos (`usesContractor`), Contratante mostra o nome do contratante e Cliente | Comarca seus contatos (documento, telefone, e-mail, endereço). As colunas de texto longo têm a mesma faixa de largura (`min-w-48 max-w-60`, `className` novo em `TableStack`/`TableStatus`) e a fase quebra dentro do selo, para a linha terminar parelha; o dado continua inteiro (AD-182). O filtro "Número de controle" compara a OS exata (`serviceOrder` no `GET /expert-cases`), sem busca por trecho.
- **Reason**: pedido da perita (2026-11-04), com foto da lista.
- **Trade-off**: a OS precisa ser digitada inteira no filtro; buscar por trecho exigiria pôr a OS no índice de busca do Atlas (AD-054).
- **Scope**: `apps/web/src/routes/_private/expert-cases/`, `apps/web/src/components/data-table.tsx`, `apps/api/src/modules/case/{case.schema,case.repository}.ts`.
- **Date**: 2026-11-04
- **Status**: active; o filtro exato e os contatos na coluna Cliente | Comarca foram superseded pela AD-185

### AD-185
- **Decision**: O filtro "Número de controle" acha a OS por qualquer pedaço (só o `[NUMERO]`, como `7` ou `0007`, ou parte da OS) pelo Atlas Search: `serviceOrder` entra no índice `case_text` (também na busca da lista) e cada pedaço digitado entre "-", "/" ou espaço precisa aparecer na OS. Supersede a parte "OS exata" da **AD-184**. Na coluna Cliente | Comarca, os tipos que não são perícia mostram só o nome do contratante (sai a lista de contatos da AD-184).
- **Reason**: pedido da perita (2026-11-04).
- **Trade-off**: o índice de busca muda: cada banco precisa rodar `pnpm --filter api run search:provision` (produção inclusive); até lá o filtro por OS volta vazio. `7` também acha `TS-2026-0017`.
- **Scope**: `packages/db/src/textSearch.ts`, `apps/api/src/modules/case/{case.schema,case.repository}.ts`, `apps/web/src/routes/_private/expert-cases/@utils/case-columns.tsx`.
- **Date**: 2026-11-04
- **Status**: active

### AD-186
- **Decision**: A Assistência técnica (sem tipo do escritório) tem lista própria de fases, sem grupos (`TECHNICAL_ASSISTANCE_PHASES`), que reusa `fees_received` da perícia; `casePhases(role)` dá a lista de cada tipo e `validServiceType` recusa fase da outra. Assistência nova começa em `assistance_hired`. Encerram a assistência `fees_received` e `assistance_settlement` (`CASE_CLOSED_PHASES`); "Assistência finalizada" fica em aberto. Entregue a partir de `technical_opinion_delivered`; concluir o parecer com a entrega leva a ela. Na subida, assistência com fase fora da lista vai para `assistance_hired`. O tipo do escritório segue sem restrição de fase (pode guardar fase antiga, AD-178).
- **Reason**: pedido da perita (2026-11-04); escolhas dela: já cadastradas para "Contratado", três sugestões aceitas, encerramento só com honorários recebidos (ou acordo).
- **Trade-off**: assistências antigas perdem a fase da perícia em que estavam; planilha com fase da perícia numa assistência deixa a fase em branco.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/api/src/modules/documents/{report.service,document.layout}.ts`, `apps/web/src/components/case-labels.ts`, `apps/web/src/routes/_private/expert-cases/@components/`, `apps/web/src/routes/_private/@components/cases-phase-chart.tsx`.
- **Date**: 2026-11-04
- **Status**: active

### AD-187
- **Decision**: O número de controle (OS) nunca se repete no escritório: além do índice único que já valia para serviço aberto ou encerrado, a OS é gravada em maiúsculas (`ts-1` = `TS-1`; as já gravadas são convertidas na subida, menos a que repetiria outra), o número de um serviço **excluído** fica guardado em `RetiredServiceOrder` (`retired_service_orders`, dono `case`) e é recusado digitado ou na edição (`service_order_taken`), e a sequência do escritório pula o número já usado.
- **Reason**: pedido da perita (2026-11-04); escolha dela: número de serviço excluído nunca mais é usado.
- **Trade-off**: coleção nova só para os números excluídos; uma OS minúscula que repetiria outra na conversão fica como estava (o índice único impede a troca).
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/{service-order,case}.model.ts`, `apps/api/src/modules/case/{case.service,case.repository,service-order.repository}.ts`, `tests/structural/module-boundary.structural.test.ts`, `apps/api/CLAUDE.md`.
- **Date**: 2026-11-04
- **Status**: active

### AD-188
- **Decision**: A lista de Serviços ordena por Data do cadastro (padrão, mais novo primeiro), Nome (número do processo ou, sem ele, o objeto), Tipo (perícia, assistência técnica, depois os tipos do escritório por nome) e Data da modificação, crescente ou decrescente (`sort`/`order` no `GET /expert-cases`, guardados na URL). A listagem passa a ser uma agregação só, com ou sem busca; empate vai pelo cadastro mais novo.
- **Reason**: pedido da perita (2026-11-04); "Data" é a do cadastro (escolha dela).
- **Trade-off**: o nome ordena em minúsculas mas não ignora acento (o `$search` não combina com collation).
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `apps/api/src/modules/case/{case.schema,case.repository}.ts`, `apps/web/src/routes/_private/expert-cases/`.
- **Date**: 2026-11-04
- **Status**: active

### AD-189
- **Decision**: "Prazos e Alertas" reaproveita o `Deadline` (AD-109) com o campo `kind` (`deadline` | `alert`, padrão `deadline`, sem conversão dos existentes) e o status novo `done`, só do alerta; prazo segue `pending`/`filed`/`missed` (`validDeadlineStatus`, `invalid_deadline_status`). A seção lista de todos os serviços por situação (`GET /expert-cases/deadlines`, pendentes por vencimento crescente, os outros decrescente), com o acesso de Serviços. Alerta entra na agenda, no aviso diário e nos números de prazos; a entrega do laudo não protocola alerta. O formulário de prazo e a escolha do serviço passam a `apps/web/src/components/`.
- **Reason**: pedido da perita (2026-11-04); escolhas dela: alerta é lembrete que só se conclui; lista abre só com pendentes.
- **Trade-off**: prazo e alerta dividem a coleção e os números do topo; o tipo não muda depois de criado.
- **Scope**: `packages/contracts/src/schemas/{deadline,calendar-entry}.schema.ts`, `packages/db/src/models/deadline.model.ts`, `apps/api/src/modules/case/`, `apps/web/src/routes/_private/deadlines/`, `apps/web/src/components/`, menu e início.
- **Date**: 2026-11-04
- **Status**: active (entidade `Deadline` superseded by AD-263; regras de tela continuam)

### AD-190
- **Decision**: (1) Selos de criticidade dos prazos e alertas pendentes pelos dias até o vencimento: **Atrasado** (venceu, vermelho), **Urgente** (hoje até 5 dias, laranja), **Vence em breve** (6 a 10, amarelo), **Atenção** (11 a 30, azul), sem selo depois de 30 (`deadlineAlert` em `apps/web/src/components/deadline-labels.ts`); o número "Vencem em até 15 dias" e o aviso diário por e-mail seguem com os 15 dias da AD-109. (2) Títulos aprovados por tipo de serviço na lista suspensa do novo prazo ou alerta (perícia, assistência técnica e o tipo do escritório "Parceria"; os outros tipos do escritório só escrevem à mão), cada um já marca Prazo ou Alerta; "Escrever outro" volta ao tipo e título digitados. O título gravado é o texto em pt-BR. (3) Indicador da OS na seção Serviços com a próxima OS (prévia da sequência, sem consumir o número, pulando o já usado) e a última usada (`GET /expert-cases/service-order/preview`). (4) Ordenar a lista por número de controle, com os serviços sem OS no fim nas duas direções. (5) A escolha do serviço no novo prazo/alerta mostra e busca a OS (a busca já cobria a OS, AD-185).
- **Reason**: pedido da perita (2026-11-04); escolhas dela: escala 0/5/10/30 dias e nenhuma lista para os outros tipos do escritório.
- **Trade-off**: "Vence em breve" (6 a 10 dias) e o número "Vencem em até 15 dias" usam faixas diferentes; os títulos sugeridos ficam no front.
- **Scope**: `apps/web/src/components/{deadline-labels,deadline-form,case-picker}.tsx`, `apps/web/src/routes/_private/expert-cases/@components/{cases-service-order,cases-sort}.tsx`, `apps/api/src/modules/case/{case.service,case.repository,case.controller,case.router,case.schema}.ts`, `packages/contracts/src/schemas/case.schema.ts`.
- **Date**: 2026-11-04
- **Status**: active

### AD-191
- **Decision**: Os índices do Atlas Search (`SEARCH_INDEXES`, AD-054) são criados ou atualizados pela própria API a cada subida (`provisionSearch` em `apps/api/src/server.ts`), em segundo plano, logo depois do `syncIndexes`; um banco sem Atlas Search só registra `search_indexes.failed`. Sai o script manual `search:provision` (`apps/api/scripts/provision-search-indexes.ts`). Supersede a parte "provisionados por script" da **AD-054** e o passo manual citado na **AD-185**.
- **Reason**: apontado pelo usuário (2026-11-04): a busca pela OS na escolha do serviço não funcionava no sistema publicado porque a mudança do índice (AD-185) dependia de alguém rodar o script no banco de produção; buscar é processo do sistema, não passo de infraestrutura.
- **Trade-off**: logo depois de um campo novo entrar na busca, o índice leva alguns segundos para ficar pronto e a busca por esse campo volta vazia nesse intervalo.
- **Scope**: `apps/api/src/server.ts`, `apps/api/src/server.int.test.ts`, `apps/api/package.json`, `apps/api/scripts/provision-search-indexes.ts` (removido), `packages/db/src/textSearch.ts`, `RUN_BOOK.md`.
- **Date**: 2026-11-04
- **Status**: active

### AD-192
- **Decision**: (1) As listas de Serviços, Laudos, Partes e Lançamentos ordenam pelo **clique no título da coluna** (crescente → decrescente → volta à ordem padrão), sempre no servidor (`sort`/`order` no `GET` de cada lista, valores em `CASE_LIST_SORTS`, `REPORT_LIST_SORTS`, `PARTY_LIST_SORTS`, `TRANSACTION_LIST_SORTS` de `@ethica/contracts`) e guardado na URL. Na tabela, coluna ordenável é a que tem `accessorFn` e o `id` igual ao valor do servidor; o estado de ordenação do TanStack Table vira `sort`/`order` da URL, e o `TableHead sort` desenha a seta. Sai o "Ordenar por" de Serviços (`cases-sort.tsx`) e, com ele, a ordem por Data da modificação (sem coluna na lista); a Data do cadastro segue como padrão sem coluna. Supersede a parte de controle da **AD-188** (o seletor) e mantém os critérios dela. (2) Filtros de lista ficam no botão "Filtros" (`TableFilters` + `TableFilterSelect` de `apps/web/src/components/data-table.tsx`): situação dos Laudos e tipo das Partes saem das abas, situação de Prazos e Alertas sai do seletor solto, tipo da Agenda sai do seletor solto. Os filtros rápidos de Lançamentos ficam na barra, como botões colados. (3) `ToggleGroup` (`packages/ui`) vira barra de botões colados em todo o app; os filtros de Lançamentos levam a cor do selo da tabela (ponto colorido e fundo quando marcado). (4) Agenda: visualização Dia/Semana/Mês vira lista suspensa ao lado da navegação; o período mostra o mês abreviado grande e o ano menor ("Nov 2026").
- **Reason**: pedido do usuário (2026-11-05): ordenar pela coluna e um só jeito de filtrar em todas as listas.
- **Trade-off**: ordem por Data da modificação deixa de existir em Serviços; o nome das partes ordena com acento como gravado (a busca do Atlas não combina com collation).
- **Scope**: `packages/contracts/src/schemas/{case,party,report,transaction}.schema.ts`, `packages/ui/src/components/toggle-group.tsx`, `apps/api/src/modules/{case,documents,finance}/`, `apps/web/src/components/{data-table.tsx,transaction-labels.ts}`, `apps/web/src/routes/_private/{expert-cases,expert-reports/list,parties,finance/entries,deadlines,agenda}/`.
- **Date**: 2026-11-05
- **Status**: active

### AD-193
- **Decision**: Ajusta a parte (2) e (4) da **AD-192**. (1) Situação dos Laudos e situação de Prazos e Alertas voltam a ser **abas** acima da lista (Prazos sem "Todos": abre em Pendentes). (2) Lista com um filtro só abre os valores com **um clique** em "Filtros" (`TableFilters options`: menu com "Todos" e as opções, a escolhida marcada) — Partes por tipo; com vários filtros segue o popover de seletores (`content`). (3) Varas segue o padrão de lista: busca pelo nome e "Filtros" (UF, cidade, esfera) na barra do `DataTable`, cartões dentro dele. (4) Agenda montada direto na página (sai `calendar-toolbar.tsx`): no cabeçalho, seletor de tipo, seletor Dia/Semana/Mês e Novo compromisso; acima do calendário, o mês/ano e, à direita dele, a navegação (anterior, hoje, próximo).
- **Reason**: pedido do usuário (2026-11-05), revendo a AD-192 na tela.
- **Trade-off**: a situação de Laudos e Prazos fica nas abas e não conta no número do botão "Filtros"; o tipo da Agenda é seletor no cabeçalho, não "Filtros".
- **Scope**: `apps/web/src/components/data-table.tsx`, `apps/web/src/routes/_private/{expert-reports/list,deadlines,parties,court-divisions,agenda}/`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-05
- **Status**: active (abas de situação de Prazos e Alertas superseded by AD-282)

### AD-194
- **Decision**: (1) Navegação de período (anterior, hoje, próximo) num só contorno, sem divisórias internas, em `apps/web/src/components/period-nav.tsx`, usada pela Agenda e pelo Campo (no Campo, o botão do meio mostra o dia e volta para hoje). (2) Campo com duas visualizações na mesma tela (`view` na URL, `map` | `list`, seletor no cabeçalho): **Mapa** é a padrão e sempre aparece, mesmo sem vistoria no dia, centrado na próxima vistoria agendada do dia com endereço localizado (ou na primeira parada); sem nenhuma, no local padrão. Sai a rota `/field/map`; o mapa vira `field/@components/field-map.tsx`. (3) Local padrão: a cidade do escritório; como o escritório ainda não tem cidade no cadastro, São Paulo.
- **Reason**: pedido do usuário (2026-11-05); escolhas dele: abrir no mapa e, sem vistoria, a cidade do escritório.
- **Trade-off**: o mapa centra na próxima vistoria em vez de enquadrar todas as paradas; as outras ficam fora da tela até arrastar ou afastar.
- **Scope**: `apps/web/src/components/period-nav.tsx`, `apps/web/src/routes/_private/{agenda,field}/`.
- **Date**: 2026-11-05
- **Status**: active; o item (2) (duas visualizações numa tela, sem `/field/map`) foi superseded pela AD-239

### AD-195
- **Decision**: A Lista do Campo **não vira tabela**: fica em duas colunas a partir da tela grande, o dia à esquerda (data em destaque, quantidade de compromissos, navegação e estado da conexão, fixos ao rolar) e os compromissos à direita como linhas separadas por um traço, sem moldura de cartão: número do processo, título grande, partes e local, selos, horário em pílula e os botões (Google Maps, Waze, feita, adiada, ausente, registro). No celular tudo empilha, com o horário no topo de cada compromisso. O Mapa segue igual (AD-194).
- **Reason**: pedido do usuário (2026-11-05), com o layout de referência colado por ele. Tabela foi descartada: a tela é usada no celular, cada compromisso tem seis botões de toque e a lista é de um dia só, sem busca, filtros nem páginas.
- **Trade-off**: a Lista do Campo tem visual próprio, diferente das listagens em tabela; a data aparece no título e na navegação.
- **Scope**: `apps/web/src/routes/_private/field/{index.tsx,@components/field-card.tsx}`.
- **Date**: 2026-11-05
- **Status**: active

### AD-196
- **Decision**: Refina a **AD-178**. As fases da perícia passam de 34 para 20: juntam as redundantes (as 8 de impugnação viram Responder impugnação e Aguardando retorno das Partes, sem o número da rodada; as 3 de esclarecimentos viram Esclarecimentos; aprovação e assinatura entram em Laudo em revisão; Aguardando perícia entra em Perícia agendada) e os nomes ficam curtos. `migrateCases` leva cada serviço salvo à fase que ficou no lugar (`MERGED_PHASES`).
- **Reason**: pedido da perita (2026-11-05): "juntar fases redundantes, resumir o comprimento da frase e apresentar as opções de forma mais objetiva".
- **Trade-off**: a fase deixa de dizer em qual rodada de impugnação o serviço está.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/import.service.ts`, `apps/api/src/modules/documents/document.layout.ts`, `apps/web/src/components/case-labels.ts`.
- **Date**: 2026-11-05
- **Status**: active

### AD-197
- **Decision**: Anexos do serviço ficam no próprio `Case` (`attachments`, com `key`, `name`, `mime`, `bytes`) e no storage do tenant (AD-120), em `/expert-cases/:id/attachments`, com a permissão do serviço. O arquivo sempre sai como download. No cadastro os arquivos esperam na tela e sobem depois de salvar; a falha de um deles avisa e não desfaz o serviço. Excluir o serviço apaga os arquivos e devolve a cota. `folderUrl` só aceita `http`/`https`.
- **Reason**: pedido da perita (2026-11-05); vários arquivos por serviço foi escolha dela. Sem coleção nova: o anexo só existe dentro do serviço.
- **Trade-off**: um arquivo que falha ao subir exige anexar de novo na edição; o limite de 20 MB e 30 por serviço protege a cota de 1 GB.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `packages/db/src/models/case.model.ts`, `apps/api/src/modules/case/`, `apps/web/src/routes/_private/expert-cases/`, `apps/web/src/query/case.ts`.
- **Date**: 2026-11-05
- **Status**: active

### AD-198
- **Decision**: Nos projetos `integration` e `e2e`, o servidor que o supertest abre com `listen(0)` escuta só em `127.0.0.1` (`packages/db/tests/setup/loopback.ts`, por `setupFiles`), usando `_listen2`.
- **Reason**: a falha intermitente da suíte não era defeito do sistema. O supertest escuta em todos os endereços e chama `127.0.0.1`; no macOS, a porta sorteada pode ser a de outro programa que já escuta em `127.0.0.1`, e esse programa responde no lugar da API (404, sem `body.data`, sem nada no log da API). Reproduzido com 410 portas ocupadas: 18 falhas por rodada antes; 0 depois, em 10 rodadas de `pnpm run check`.
- **Trade-off**: `_listen2` é interno do Node (o `listen()` público com endereço só abre a porta no tick seguinte, e o supertest lê `address()` na hora). Se o Node o remover, todo teste com supertest quebra de forma visível.
- **Scope**: `packages/db/tests/setup/loopback.ts`, `vitest.config.ts`.
- **Date**: 2026-11-06
- **Status**: active

### AD-199
- **Decision**: Refina a **AD-178**. "Parceria" e "Serviço particular" são tipos do escritório sempre oferecidos, mesmo antes do primeiro serviço (`FIXED_OWN_TYPES` em `apps/web/src/components/case-labels.ts`); os demais continuam vindo dos nomes já usados. Seguem como tipo do escritório: contratante, atuação e fases digitadas, sem nova categoria no banco.
- **Reason**: pedido da perita (2026-11-06): opção fixa para serviço particular, sem regime de parceria; ela escolheu o nome "Serviço particular", que não se confunde com a seção Serviços.
- **Trade-off**: o nome fica gravado em cada serviço; trocá-lo depois exige atualizar os salvos. Sem títulos sugeridos de prazo e alerta, que continuam digitados nesse tipo.
- **Scope**: `apps/web/src/components/{case-labels,deadline-labels}.ts`.
- **Date**: 2026-11-06
- **Status**: active (tipo/atuação/fase digitados superseded by AD-310)

### AD-200
- **Decision**: Refina a **AD-111**: receita também pode ser **anulada**. Anular grava `status: 'canceled'` em receita ou despesa, guarda valor e parcelas e tira o lançamento de todos os totais, da agenda e do relatório; a tela mostra R$ 0,00, "Anulado" e o valor anulado. Reativar devolve o status pelas parcelas (receita) ou pela data de pagamento (despesa). Enquanto anulada, a receita não recebe parcela e, mesmo editada, continua anulada. "Serviço particular" começa com a Atuação vazia e obrigatória (`role: 'other'` sem `roleName`). O relatório financeiro traz data, descrição (na receita, o objeto do serviço), contratante, serviço, OS, categoria e valor.
- **Reason**: pedido da perita (2026-11-06); ela escolheu poder reativar e tirar as perícias canceladas do gráfico do Dashboard.
- **Trade-off**: o honorário no cadastro do serviço não muda ao anular o lançamento; só o Financeiro deixa de contar.
- **Scope**: `apps/api/src/modules/finance/`, `apps/api/src/modules/documents/documents.templates.ts`, `apps/api/src/modules/case/case.repository.ts`, `packages/contracts/src/schemas/{case,transaction,calendar-entry}.schema.ts`, `apps/web/src/routes/_private/finance/entries/`, `apps/web/src/components/transaction-labels.ts`, `apps/web/src/routes/_private/expert-cases/`.
- **Date**: 2026-11-06
- **Status**: active (tipo/atuação/fase digitados superseded by AD-310)

### AD-201
- **Decision**: O dia em que o dinheiro entrou ou saiu é sempre informado, nunca presumido: "Data do pagamento" no cadastro e na edição da despesa, no novo lançamento de receita e na despesa do serviço (`settledDate`, opcional; preenchida, a despesa nasce paga e a receita nasce com um recebimento do valor inteiro). "Marcar como pago" e "Registrar recebimento" pedem a data e não vêm mais preenchidos com hoje. Reabrir uma despesa apaga a data de pagamento.
- **Reason**: pedido da perita (2026-11-06): a data da atualização pode ser posterior ao pagamento real, o que levou um recebimento de outubro a contar em novembro.
- **Trade-off**: um passo a mais ao quitar. Recebimento já salvo continua sendo corrigido por estorno e novo registro.
- **Scope**: `packages/contracts/src/schemas/transaction.schema.ts`, `apps/api/src/modules/finance/`, `apps/web/src/routes/_private/finance/entries/`, `apps/web/src/routes/_private/expert-cases/details/@components/expense-form.tsx`.
- **Date**: 2026-11-06
- **Status**: active

### AD-202
- **Decision**: O storage de produção é o bucket S3 privado `ethica-files-677296948879` na região **us-east-2** (projeto da AWS na nova experiência), criado pelo modelo `infra/aws/file-storage.yml` (stack `ethica-files`). A separação por escritório é garantida **pela própria AWS**, não só pelo código: o usuário IAM `ethica-files-api` (chave de acesso na Railway) não tem acesso ao bucket e só pode assumir o papel `ethica-files-tenant` com uma única etiqueta de sessão, `tenantId`; o papel só lê, grava, apaga e lista em `tenants/<tenantId da etiqueta>/`. Bucket sem acesso público, criptografado, só HTTPS, com versões: versão sobrescrita ou apagada fica 30 dias e depois some.
- **Reason**: pedido do usuário em 2026-11-09 ("bucket S3, IAM e regras ... separados no mínimo por tenant"). Um erro de código que montasse a chave com o escritório errado passa a ser barrado pela AWS. A API fica na Railway, fora da AWS, por isso a identidade é um usuário com chave e não um papel de máquina.
- **Trade-off**: supersede da **AD-146** só a frase "a troca para o S3 de produção é só configuração": o provider (`apps/api/src/providers/fileStorage.ts`) precisa assumir o papel por escritório (credencial temporária de até 1 hora, guardada por escritório) antes de ler ou gravar; isso entra no plano de implementação. A forma das chaves da AD-146 continua igual. A etiqueta protege contra erro de código, não contra a chave vazada, que pode assumir o papel com qualquer escritório. A chave de acesso não está no modelo (o segredo não passa pelo CloudFormation) e só é criada ao configurar a Railway. Versões antigas ocupam espaço por 30 dias além da cota lógica do escritório.
- **Scope**: `infra/aws/file-storage.yml`, `docs/features/producao-api/feature.md`; a seguir `apps/api/src/providers/fileStorage.ts`, `apps/api/src/config/env.config.ts`, `RUN_BOOK.md`.
- **Date**: 2026-11-09
- **Status**: active

### AD-203
- **Decision**: O layout do laudo da perita (anexo de 2026-11-09, laudo `ETH-2026-001`) vira o `REPORT_LAYOUT_DEFAULT`: Source Sans, entrelinha 1,15, 6 pt entre parágrafos, títulos `#1b2a4a`, capa, sumário e abertura ao juiz ligados. A capa passa a ter logo do escritório, título grande ("LAUDO TÉCNICO PERICIAL"/"PARECER TÉCNICO"), "Diligência pericial de [data da vistoria]" e o local, quadro Processo/OS/Juízo/partes/papel → nome, data por extenso e assinatura à direita; abertura com "Processo:" em negrito e título centralizado; fecho "É o laudo."/"É o parecer." em negrito; item de nível 1 em maiúsculas com traço embaixo; sumário com título à esquerda e traço. Vale no PDF e no Word. Os quatro modelos padrão e todo modelo novo do escritório (em branco ou importado) nascem com ele; quem quiser outro muda no "Layout".
- **Reason**: pedido da perita (BIB-06): "use o layout padrão personalizável em anexo"; ela escolheu o mesmo layout para os modelos importados.
- **Trade-off**: modelo ou laudo sem layout gravado (anteriores a NLA-06) passa a sair no layout novo. A cidade antes da data ("Itajaí/SC, ...") do anexo não existe no cadastro, então sai só a data por extenso. Cabeçalho e rodapé continuam os do Escritório.
- **Scope**: `packages/contracts/src/schemas/report.schema.ts`, `apps/api/src/modules/documents/{report.templates,report.docx,report.library}.ts`.
- **Date**: 2026-11-09
- **Status**: active

### AD-204
- **Decision**: Modelo do escritório tem **área de atuação** (`Template.area`, texto opcional): as chaves `labor`, `civil`, `federal` (esfera da perícia), `technical_assistance`, ou o nome do tipo próprio de serviço (texto em pt-BR, inclusive "Parceria" e "Serviço particular"). `caseArea(case)` dá a área de um serviço (tipo próprio > assistência técnica > esfera). A tela Modelos tem as abas Biblioteca padrão e Biblioteca do escritório; a do escritório agrupa por área (chaves na ordem, tipos próprios em ordem alfabética, "Sem área"). Salvar laudo como modelo grava a área do serviço; ao escolher o modelo do laudo, os da área do serviço vêm primeiro. A Biblioteca padrão tem Laudo pericial trabalhista, Parecer técnico, Impugnação de laudo pericial trabalhista e Laudo pericial (NR-15 e NR-16), com área fixa; "Usar no escritório" é o duplicar, com o nome do modelo padrão.
- **Reason**: pedido da perita (BIB-01 a BIB-03, BIB-05); ela escolheu a área pelos tipos de serviço e manter o modelo NR-15/NR-16.
- **Trade-off**: guardar o nome do tipo próprio liga o modelo pelo texto: renomear um tipo próprio não move os modelos. Uma coleção de áreas seria mais um cadastro para manter.
- **Scope**: `packages/db/src/models/template.model.ts`, `packages/contracts/src/schemas/report.schema.ts`, `apps/api/src/modules/documents/`, `apps/web/src/routes/_private/expert-reports/templates/`, `apps/web/src/components/report-labels.ts`.
- **Date**: 2026-11-09
- **Status**: active

### AD-205
- **Decision**: "Importar modelo" (`POST /expert-reports/templates/file?name=&type=&area=`, arquivo no corpo, permissão `report_templates:create`) aceita PDF com texto e Word `.docx`. O PDF segue as regras do anexar laudo (ANL-04); o `.docx` é lido sem biblioteca nova, com o `fflate` (zip) e o `htmlparser2` (XML) já instalados: estilo de título do Word (`heading N` ou nível de tópico) ou título numerado abre item; negrito, itálico, sublinhado, listas (numerada ou com marcador) e tabelas viram o HTML do item. Nos dois, o sumário é ignorado (linhas com pontilhado, estilo de sumário do Word e título sem texto que se repete depois).
- **Reason**: pedido da perita (BIB-04); ela escolheu PDF e Word. O anexo mostrou um modelo em que linhas do sumário viraram itens.
- **Trade-off**: imagens do Word ficam de fora (as fotos vêm da vistoria ou do laudo); `.doc` antigo e PDF escaneado não importam.
- **Scope**: `apps/api/src/modules/documents/{report.attachment,template.service,report.router}.ts`.
- **Date**: 2026-11-09
- **Status**: active

### AD-206
- **Decision**: No laudo e no parecer (PDF e Word), quando o escritório (ou o responsável técnico do laudo) não escreveu cabeçalho ou rodapé próprio em Escritório, sai o desenho do laudo da perita montado com os dados de **quem assina** e a logo do escritório (ou do responsável): cabeçalho com nome em maiúsculas na cor dos títulos, papel (Perito(a) do Juízo/Assistente Técnico(a)) e formação (registro) à esquerda, logo à direita e traço embaixo; rodapé com nº do processo, nome e formação · registro · telefone à esquerda e o número da página à direita, com traço em cima. Cabeçalho e rodapé são independentes: o que o escritório escreveu continua valendo. Os outros PDFs (ficha, relatórios) seguem o padrão antigo (AD-121). `AccountView` ganha `phone`, preenchido só pelo responsável técnico (o usuário não tem telefone).
- **Reason**: pedido da perita (2026-11-09): o anexo é só modelo; cabeçalho, rodapé e logo vêm das informações do usuário e do escritório. Ela escolheu o desenho do anexo com os dados do usuário, valendo o texto de Escritório quando personalizado.
- **Trade-off**: escritório que quer o desenho novo e já tinha texto próprio precisa apagar o texto em Escritório. O telefone só aparece com responsável técnico.
- **Scope**: `apps/api/src/modules/documents/{report.templates,report.docx,signatory.service}.ts`, `apps/api/src/modules/identity/account.schema.ts`.
- **Date**: 2026-11-09
- **Status**: active

### AD-207
- **Decision**: Supersede, na **AD-204**, a lista da Biblioteca padrão: sai o modelo "Impugnação de laudo pericial trabalhista" (`standard-technical-objection`); ficam Laudo pericial trabalhista, Parecer técnico e Laudo pericial (NR-15 e NR-16). O modelo aberto (padrão ou do escritório) ganha **Visualizar PDF** (`GET /expert-reports/templates/:id/pdf`, permissão `report_templates:view`): o mesmo PDF do laudo, no layout do modelo, com a identidade do escritório e o usuário logado assinando; sem serviço, os dados do serviço e as variáveis do texto saem como marcadores (`[NUMERO_PROCESSO]`), mostrando onde entram. Cada item sai no texto "sim" (ou no "não", quando só ele tem texto).
- **Reason**: pedido da perita (2026-11-09).
- **Trade-off**: laudo já criado do modelo de impugnação continua abrindo e exportando (as seções ficam no laudo), mas não troca mais de seções pelo modelo, que não existe. A visualização mostra todos os itens do modelo, inclusive os que num laudo ficariam de fora.
- **Scope**: `apps/api/src/modules/documents/{report.library,report.service,report.router,report.controller}.ts`, `packages/contracts/src/schemas/report.schema.ts`, `apps/web/src/routes/_private/expert-reports/templates/details/index.tsx`, `apps/web/src/components/pdf-preview-dialog.tsx`.
- **Date**: 2026-11-09
- **Status**: active

### AD-208
- **Decision**: O Campo (`/field`) ganha o **período**: Dia (padrão, todos os compromissos, como antes), Semana (segunda a domingo), Mês ou Ano, estes só com as **vistorias**. A navegação anda um período por vez; o mapa mostra as vistorias do período e a lista abaixo dele vai na ordem de data e hora, com a data junto da hora fora do dia (também na Listagem). A rota `/inspections/day?date=` vira `/inspections/period?from=&to=&type=` (ambas as pontas incluídas, até 366 dias); a cópia no aparelho para usar sem conexão passa a ser por período (`period:<de>_<até>_<tipo>`).
- **Reason**: pedido da perita (2026-11-09, CPE-01): filtrar por semana, mês e ano e ver as perícias agendadas em lista abaixo do mapa; ela escolheu só as vistorias no período.
- **Trade-off**: a cópia antiga do dia guardada no aparelho (`day:<data>`) deixa de ser lida; o Campo só abre sem conexão um período já aberto depois desta versão. Ordem por proximidade e rota no mapa continuam valendo, mesmo misturando dias.
- **Scope**: `apps/api/src/modules/agenda/inspection.{router,controller,service,schema}.ts`, `apps/web/src/routes/_private/field/`, `apps/web/src/query/inspection.ts`, `apps/web/src/lib/offline/store.ts`.
- **Date**: 2026-11-09
- **Status**: active; o período fixo e a regra "fora do dia, só vistorias" foram superseded pela AD-239

### AD-209
- **Decision**: Menu lateral em quatro grupos além de Visão geral: **Trabalho** (Serviços, Prazos e Alertas, Agenda, Campo, Laudos), **Cadastros** (Partes, Varas e comarcas), **Gestão** (Prospecção, Financeiro, Dashboard, Relatórios) e Configurações. A ordem dos cartões do Início segue a mesma (`HOME_SECTIONS`). O ícone de Serviços passa do martelo (`Gavel`) para a maleta (`BriefcaseBusiness`) em todo lugar que representa um serviço (menu, barra do celular, listas e escolha de serviço).
- **Reason**: pedido da perita (2026-11-09): Partes, Varas e comarcas e Prospecção não eram rotina de trabalho; ela escolheu "Cadastros" para as fichas de consulta e Prospecção em Gestão, como captação de serviços.
- **Trade-off**: nenhum além da mudança de lugar dos itens.
- **Scope**: `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `apps/web/src/routes/_private/@consts/home-sections.ts`, ícones em `apps/web/src/components/` e nas listas de serviço.
- **Date**: 2026-11-09
- **Status**: active

### AD-210
- **Decision**: No Controle de OS (Escritório), os campos aparecem na **ordem do padrão** escolhido, numa linha, com o separador do padrão entre eles: `[SIGLA]-[ANO]-[NUMERO]` mostra Sigla – Ano – Último número usado; `[NUMERO]-[ANO]-[SIGLA]` mostra Último número – Ano – Sigla. Marcador fora do padrão some, como antes. Em "Personalizar padrão da OS", "Padrões prontos" troca o antigo "Usar o padrão sugerido" por um botão para cada um dos dois padrões; o texto livre do padrão continua.
- **Reason**: pedido da perita (2026-11-09).
- **Trade-off**: nenhum; o número salvo e a sequência não mudam.
- **Scope**: `apps/web/src/routes/_private/_admin/office/@components/office-service-order.tsx`.
- **Date**: 2026-11-09
- **Status**: active

### AD-211
- **Decision**: A tela Relatórios segue o bloco de serviços que a perita enviou: título e descrição grandes numa coluna central (`max-w-2xl`) e uma linha por relatório, separada por traço, com ícone e nome, o que o PDF traz (três linhas curtas) e os botões Visualizar PDF e Gerar PDF à direita; o financeiro mostra as datas De/Até e os botões embaixo da linha. Supersede, na AD-209, a ordem de Gestão: Financeiro, Relatórios, Dashboard, Prospecção (menu e cartões do Início).
- **Reason**: pedido da perita (2026-11-09).
- **Trade-off**: nenhum; os PDFs são os mesmos.
- **Scope**: `apps/web/src/routes/_private/reports/index.tsx`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `apps/web/src/routes/_private/@consts/home-sections.ts`.
- **Date**: 2026-11-09
- **Status**: superseded by AD-216

### AD-212
- **Decision**: O mapa do Campo ganha o bloco **Custo de deslocamento**, todo no web: quilometragem total (preenchida com a distância da rota do OSRM, que agora também devolve os km; editável e mantida se a perita digitar), média km/L, preço do combustível e pedágios; combustível = km ÷ km/L × preço, total = combustível + pedágios e custo por km. "Incluir a volta ao ponto de partida" fecha a rota no ponto de partida (só com "Partir da minha localização"). "Lançar como despesa" (permissão `finance:create`) cria, pela rota já existente `POST /finance/entries`, uma despesa `travel` a pagar com vencimento hoje: em uma OS escolhida ou dividida em partes iguais entre as OS marcadas da rota (o centavo que sobra fica na primeira), descrição "Deslocamento — N km (i/n)". Primitivo `RadioGroup` do shadcn entra em `packages/ui`.
- **Reason**: pedido da perita (2026-11-09, CDE-01 a CDE-03); ela escolheu os km da rota editáveis e a despesa numa OS ou dividida entre OS da mesma rota.
- **Trade-off**: um lançamento por OS, feitos em sequência pela tela: se um falhar no meio, os anteriores ficam (o aviso mostra o erro e eles aparecem no Financeiro). Pedágio é digitado (não há fonte aberta de tarifas). Os dados do veículo não ficam guardados.
- **Scope**: `apps/web/src/routes/_private/field/` (`@components/travel-cost.tsx`, `@hooks/use-travel-cost.ts`, `@utils/travel-cost.ts`, `field-map.tsx`), `packages/ui/src/components/radio-group.tsx`.
- **Date**: 2026-11-09
- **Status**: active; o vencimento hoje e a duplicidade refinados pela AD-301

### AD-213
- **Decision**: "Lugares no trajeto" no mapa do Campo: restaurante, hotel, pousada, borracharia e oficina mecânica até 2 km da rota, consultados direto do navegador na Overpass API pública do OpenStreetMap (sem chave, como o OSRM e o Nominatim da AD-131), com a rota amostrada em até 20 pontos; marcados em laranja no mapa e listados com nome, endereço e atalhos para Google Maps e Waze.
- **Reason**: pedido da perita (2026-11-09, CDE-04); ela escolheu os lugares no mapa do Campo.
- **Trade-off**: o servidor público pode demorar (na conferência levou de 30 a 60 s); a consulta espera até 60 s e mostra "Não foi possível buscar os lugares agora" se falhar. Lugares sem nome no OpenStreetMap não aparecem.
- **Scope**: `apps/web/src/routes/_private/field/@utils/route-places.ts`, `@components/route-places.tsx`, `map-leaflet.tsx`.
- **Date**: 2026-11-09
- **Status**: active

### AD-214
- **Decision**: Abaixo do mapa do Campo, duas colunas (empilhadas no celular): à esquerda o **Custo de deslocamento** num cartão com título pequeno e ícone, mesmos campos (em duas colunas), resultado e lançamento; à direita o **Apoio no trajeto**: tipos como etiquetas que ligam e desligam (restaurante, hotel, pousada, borracharia, oficina mecânica e posto de combustível; os cinco primeiros ligados), distância da rota (1, 2 ou 5 km) e "Buscar no trajeto" (a busca só corre no clique); resultados com ícone do tipo, endereço e atalhos para Google Maps e Waze, também marcados no mapa; e "Procurar também no Google Maps" com os links "meio do caminho" e "perto do destino" para cada tipo. Supersede, na AD-213, a forma da consulta: uma busca ao longo da linha da rota (até 40 pontos) por chave de etiqueta do OpenStreetMap, no máximo três, em vez de uma por ponto e tipo; cada servidor tem 45 s e, se o principal falhar, tenta o espelho `overpass.kumi.systems`.
- **Reason**: pedido da perita (2026-11-09), com uma imagem de referência: manter o custo à esquerda e incluir o apoio no trajeto à direita.
- **Trade-off**: os servidores públicos do OpenStreetMap limitam o uso por endereço; na conferência o principal passou a recusar depois de buscas pesadas e o espelho demorou além de 45 s, então a busca ao vivo do formato novo não foi confirmada (o formato da consulta é coberto por teste). Os links do Google Maps funcionam sempre.
- **Scope**: `apps/web/src/routes/_private/field/@components/{route-places,travel-cost,field-map}.tsx`, `apps/web/src/routes/_private/field/@utils/route-places.ts`.
- **Date**: 2026-11-09
- **Status**: active

### AD-215
- **Decision**: O **Financeiro** passa a ser só a lista de lançamentos (receitas e despesas), aberta direto em `/finance`, sem a página de entrada com dois cartões. O resumo do dinheiro (a receber, atrasado, recebido e despesas do mês), o fluxo de caixa (6 ou 12 meses) e os totais por categoria saem do Financeiro e da sub-página `/finance/reports` (excluída) e vão para o **Dashboard**, visíveis só para quem vê o Financeiro (AD-137). O "Honorários a receber" da faixa do Dashboard sai, porque o resumo já mostra "A receber".
- **Reason**: pedido da perita (2026-11-10): "a seção Financeiro será apenas a relação de lançamento de despesas e receitas".
- **Trade-off**: links antigos para `/finance/entries` e `/finance/reports` deixam de existir; os atalhos internos (perícia, agenda, início) já apontam para `/finance`. A API continua em `/finance/entries`.
- **Scope**: `apps/web/src/routes/_private/finance/`, `apps/web/src/routes/_private/dashboard/`.
- **Date**: 2026-11-10
- **Status**: active

### AD-216
- **Decision**: **Relatórios** vira página de entrada no molde de Laudos (apresentação com ilustração e um cartão por relatório), e cada relatório ganha página própria: `/reports/deadlines` (cronograma de prazos), `/reports/stalled` (serviços parados) e `/reports/finance` (relatório financeiro, De/Até). Cada página tem o nome grande, a lista do que o PDF traz e, embaixo, Visualizar PDF e Gerar PDF (lado a lado no celular). O cartão e a página do financeiro só para quem vê o Financeiro (AD-107, AD-137): a guarda única mapeia `/reports/finance` para o módulo `finance`. Supersede a AD-211 (todas as linhas numa tela só).
- **Reason**: pedido da perita (2026-11-11): a tela em linhas não ficava boa no celular.
- **Trade-off**: um clique a mais até o PDF; os PDFs são os mesmos.
- **Scope**: `apps/web/src/routes/_private/reports/`, `apps/web/src/routes/_private/@utils/home-access.ts`, `apps/web/src/routes/_private/@components/stalled-cases.tsx`.
- **Date**: 2026-11-11
- **Status**: superseded by AD-227

### AD-217
- **Decision**: **Escritório** (`/office`, só admin) vira página de entrada no molde de Prospecção (apresentação com ilustração e um cartão por assunto), e cada assunto ganha página própria: `/office/documents` (logo, cabeçalho e rodapé), `/office/service-order` (controle de OS), `/office/signatories` (responsáveis técnicos), `/office/scheduling-notice` (aviso de agendamento) e `/office/data` (armazenamento e exportação). As páginas herdam a guarda de admin do `_admin`.
- **Reason**: pedido da perita (2026-11-11): "faça o mesmo" de Relatórios (AD-216) para o Escritório.
- **Trade-off**: um clique a mais até cada ajuste; logo e cabeçalho/rodapé ficam juntos, e armazenamento com exportação, por serem o mesmo assunto.
- **Scope**: `apps/web/src/routes/_private/_admin/office/`.
- **Date**: 2026-11-11
- **Status**: superseded by AD-224

### AD-218
- **Decision**: Nas listas com vários filtros (Serviços, Varas, Diário de bordo), "Filtros" abre uma **lista com o nome de cada filtro** (e o valor aplicado ao lado); um clique mostra as opções daquele filtro no desenho enviado pela perita (busca quando há 8 ou mais, caixa de marcar, "Limpar") ou os campos dele (número de controle, período), com seta para voltar. Cada filtro de opções aceita **várias opções** (qualquer uma serve): na API a chave repete na URL (`queryListSchema`) e o banco filtra com `$in`. Supersede a parte (2) da AD-193 só no caso de vários filtros (sai o popover de seletores); filtro único segue igual.
- **Reason**: pedido da perita (2026-11-11): o popover de seletores "está muito feio"; escolheu a lista de filtros e várias opções por filtro.
- **Trade-off**: um clique a mais para chegar às opções; endereços antigos com um filtro em texto (`?status=x`) deixam de valer na tela.
- **Scope**: `apps/web/src/components/data-table.tsx`, `apps/web/src/routes/_private/{expert-cases,court-divisions,_admin/activity-log}/`, `apps/api/src/modules/{case,identity}/`, `packages/contracts/src/schemas/{query-list,activityLog}.schema.ts`.
- **Date**: 2026-11-11
- **Status**: active

### AD-219
- **Decision**: Novo provedor de e-mail **Resend** (`MAIL_PROVIDER=resend`), que envia pela API HTTPS do Resend (`apps/api/src/providers/mail/resend.mailProvider.ts`, `fetch` direto, sem SDK). O remetente passa a ser `MAIL_FROM`, comum ao Resend e ao SMTP (sai `SMTP_FROM`). Produção exige `MAIL_FROM` e, conforme o provedor, `RESEND_API_KEY` (resend) ou `SMTP_HOST` (nodemailer). Supersede a AD-156 só na exigência de SMTP: segue obrigatório um provedor real em produção.
- **Reason**: a Railway bloqueia SMTP no plano atual, e o acesso é só pela chave enviada ao e-mail (AD-155); HTTPS passa.
- **Trade-off**: depende de domínio verificado no Resend; uma variável renomeada (`SMTP_FROM` → `MAIL_FROM`).
- **Scope**: `apps/api/src/providers/mail/`, `apps/api/src/app.ts`, `apps/api/src/config/env.config.ts`, `.env.example`.
- **Date**: 2026-11-11
- **Status**: active

### AD-220
- **Decision**: Toda sessão nasce de uma **passkey do aparelho** (WebAuthn, autenticador da plataforma, verificação do usuário obrigatória). O e-mail (AD-155) segue provando a identidade, mas a chave confirmada não abre mais sessão: leva ao registro obrigatório da passkey. Cada pessoa tem no máximo uma passkey de computador e uma de celular; criar outra do mesmo tipo apaga a anterior e encerra as sessões dela. Passkey sincronizada (iCloud/Google) é aceita. Sai o cadastro de teste com senha (AD-157). Supersede da AD-155 o trecho "Passkey biométrica (WebAuthn) fica fora" e substitui por completo a AD-157. Detalhe em `.specs/features/acesso-aparelho/spec.md`.
- **Reason**: pedido em 2026-11-12: acesso só pelo e-mail, mas preso ao aparelho em que a pessoa entrou; escolhidos passkey obrigatória, um computador + um celular e aceitar passkey sincronizada (recusar deixaria iPhone e Mac de fora).
- **Trade-off**: aparelho sem biometria nem PIN não entra. A passkey fica presa ao domínio do front: trocar o domínio (hoje o provisório da Vercel) invalida todas e cada pessoa entra de novo pelo e-mail. Passkey sincronizada prende à conta Apple/Google, não ao chip do aparelho; sem prova de TPM. Dependência nova: `@simplewebauthn/server` e `@simplewebauthn/browser`.
- **Scope**: `packages/db/src/models/{passkey,session,user}.model.ts`, `packages/contracts/src/schemas/access.schema.ts`, `apps/api/src/modules/identity/{auth,invite,account}.*`, `apps/api/src/config/env.config.ts`, `apps/web/src/routes/_public/{auth,invite}/`, `apps/web/src/routes/_private/account/`.
- **Date**: 2026-11-12
- **Status**: active

### AD-221
- **Decision**: Sai a skill `tlc-spec-driven` (`.claude/skills/tlc-spec-driven/`) e, com ela, a camada de lições do Verifier (`.specs/LESSONS.md`, `.specs/lessons.json`, mantidas só pelo script da skill) e o override do Biome para `lessons.json`. O fluxo spec → design → tasks → `validation.md` segue descrito só na skill `ethica-spec-driven`. Snapshots congelados em `.specs/features/` que citam a skill ficam como estão.
- **Reason**: skill sem uso; manter referência a ela e arquivos gerados por um script que não existe mais só confunde quem retoma o trabalho.
- **Trade-off**: a única lição registrada (L-001, candidata: teste de agregação por período precisa de um registro fora do período) deixa de ter arquivo próprio; continua citada em `.specs/features/prazos-recebimentos/validation.md`.
- **Scope**: `AGENTS.md`, `.agents/skills/ethica-spec-driven/SKILL.md`, `.agents/skills/ethica-docs/SKILL.md`, `biome.json`, `.specs/`.
- **Date**: 2026-11-14
- **Status**: active

### AD-222
- **Decision**: As variáveis do provedor de e-mail escolhido são exigidas em **qualquer** ambiente, não só em produção: `MAIL_PROVIDER=resend` sem `RESEND_API_KEY`/`MAIL_FROM` ou `nodemailer` sem `SMTP_HOST`/`MAIL_FROM` derruba a subida da API. Só a produção recusa `log`. Os nomes são os mesmos no `.env` local e na Railway; muda só o valor de `MAIL_PROVIDER` (local `nodemailer` pelo Zoho, produção `resend`). Complementa a AD-219.
- **Reason**: o `.env` local seguia com `SMTP_FROM` (renomeada para `MAIL_FROM` na AD-219); fora de produção a API subia com remetente vazio e o Zoho recusava cada envio (`550 Sender is not allowed to relay`), só descoberto na hora do login.
- **Trade-off**: quem roda local com provedor real precisa do conjunto completo de variáveis; o padrão `log` segue sem exigir nada.
- **Scope**: `apps/api/src/config/env.config.ts`, `.env.example`.
- **Date**: 2026-11-14
- **Status**: active

### AD-223
- **Decision**: As listas exportam o que está em tela ou todos os registros dos filtros atuais em CSV, Excel (.xlsx) ou PDF, gerados **no navegador**: ícone no fim da linha de filtros do `DataTable` (prop `export`), um menu com "Em tela"/"Todos os filtrados" e o formato. "Todos os filtrados" lê as páginas da própria API de listagem de 100 em 100 (o limite delas); listas que já trazem tudo (Varas, busca no Datajud) só têm "Em tela". Excel por `write-excel-file` e PDF por `jspdf` + `jspdf-autotable`, carregados só no clique. Cada tela define as colunas do arquivo (texto por célula) ao lado das colunas da tabela; valores só para quem vê o financeiro (AD-137).
- **Reason**: pedido da perita; a perita escolheu gerar no navegador em vez de um endpoint de PDF no `documents` (AD-119), sem endpoint novo por lista.
- **Trade-off**: o PDF da lista é simples (título, data e tabela), sem cabeçalho/logo do escritório; "Todos os filtrados" faz uma chamada por 100 registros; duas dependências novas no web (fora do bundle inicial).
- **Scope**: `apps/web/src/components/data-table.tsx`, `apps/web/src/lib/helpers/tableExport.helper.ts`, colunas de exportação em cada lista (`apps/web/src/routes/_private/**`).
- **Date**: 2026-11-14
- **Status**: active

### AD-224
- **Decision**: **Escritório** (`/office`, só admin) volta a ser uma página só, um formulário em etapas numeradas: logo, cabeçalho e rodapé, controle de OS, responsáveis técnicos, aviso de agendamento, armazenamento e exportação. O título fica fixo à esquerda a partir de `lg` e as etapas correm à direita separadas por fio, pelo primitivo `StepList`/`StepItem` (`apps/web/src/components/step-list.tsx`), extraído do bloco `@shadcnblocks/process1` (estrela laranja e quinas vermelhas do bloco mantidas, exceção pedida à AD-082; o botão de contato do bloco fica de fora). Cada etapa salva pela própria rota da API (`/tenant/office`, `/tenant/office/logo`, `/tenant/office/schedule-notice`, `/expert-cases/service-order`, responsáveis técnicos e `/documents/export`), por isso o botão de salvar fica em cada etapa e não no cabeçalho. As sub-rotas `/office/*` e o `office-section-page.tsx` saem.
- **Reason**: pedido da perita (2026-11-14), com o desenho de referência de etapas numeradas.
- **Trade-off**: página longa em vez de uma por assunto; salvar não é único, cada etapa grava sozinha.
- **Scope**: `apps/web/src/routes/_private/_admin/office/`, `apps/web/src/components/step-list.tsx`.
- **Date**: 2026-11-14
- **Status**: active

### AD-225
- **Decision**: lista de registros pequenos dentro de uma etapa ou bloco (aparelhos com acesso, responsáveis técnicos, recebimentos do lançamento) usa `InfoCardList` + `InfoCard` (`apps/web/src/components/info-card.tsx`), extraído do bloco de indicadores de referência da perita (moldura cinza com painéis brancos): valor em destaque com cauda esmaecida opcional (centavos), linha de apoio, selo à esquerda e ações à direita no rodapé. Os cartões crescem (`grow`) e quebram linha, então sempre ocupam toda a largura, última linha inclusive. Substitui `ItemGroup`/`Item` e `LinkList` estático nesses três lugares; `LinkList` segue para cartões que levam a outra tela (AD-075).
- **Reason**: pedido da perita (2026-11-15): as listas estavam com desenho ruim e os cartões devem ocupar toda a horizontal.
- **Trade-off**: mais um primitivo de lista; fica restrito a registro com ação no próprio cartão, sem destino.
- **Scope**: `apps/web/src/components/info-card.tsx`, `account-devices.tsx`, `office-signatories.tsx`, `installments-list.tsx`.
- **Date**: 2026-11-15
- **Status**: superseded by AD-226 (layout)

### AD-226
- **Decision**: o `InfoCardList` passa a ter um cartão por linha, cada cartão com toda a largura do bloco; sai a quebra lado a lado da AD-225 (cartões que cresciam a partir de 240px e dividiam a linha). O resto da AD-225 continua.
- **Reason**: a perita (2026-11-15) conferiu os responsáveis técnicos em `/office` e eles dividiam a linha em vez de ocupar toda a horizontal.
- **Trade-off**: lista mais alta quando há muitos registros.
- **Scope**: `apps/web/src/components/info-card.tsx`.
- **Date**: 2026-11-15
- **Status**: active

### AD-227
- **Decision**: **Relatórios** (`/reports`) vira uma página só, no mesmo desenho em etapas do Escritório (`StepList`/`StepItem`, AD-224): à esquerda o título fixo, à direita uma etapa por relatório (cronograma de prazos, serviços parados e, para quem vê o Financeiro, relatório financeiro com De/Até), cada uma com o que o PDF traz e os botões Visualizar PDF e Gerar PDF. Saem a apresentação com ilustração, os cartões e as páginas `/reports/deadlines`, `/reports/stalled` e `/reports/finance` (com o `report-page.tsx`); a guarda deixa de mapear `/reports/finance`, e a etapa do financeiro só aparece para quem tem o módulo `finance` (a API já barra o PDF). Supersede a AD-216.
- **Reason**: pedido da perita (2026-11-15): Relatórios no mesmo padrão do Escritório.
- **Trade-off**: página mais longa; nenhum endereço próprio por relatório.
- **Scope**: `apps/web/src/routes/_private/reports/`, `apps/web/src/routes/_private/@utils/home-access.ts`, `apps/web/src/routes/_private/@components/stalled-cases.tsx`.
- **Date**: 2026-11-15
- **Status**: active

### AD-228
- **Decision**: no Dashboard, o gráfico de colunas por ano dá lugar a **Serviços por mês**: os últimos 12 meses até o atual (mês sem serviço é coluna zero), contando **todos os serviços** (perícia, assistência técnica e tipos do escritório), sem os cancelados, pelo mês da nomeação ou, sem ela, do cadastro. Sai o gráfico **Honorários recebidos por ano**: o recebido mês a mês já é a série "Recebido" do Fluxo de caixa. `GET /expert-cases/dashboard` devolve `byMonth` no lugar de `courtExpertByYear`; `GET /finance/dashboard` devolve `receivedCents` (total recebido, para a faixa) no lugar de `receivedByYear`. `shiftMonth` passa a viver em `packages/db/src/time.ts`. Refina DSH-04 e DSH-05 de `.specs/features/dashboard/spec.md`.
- **Reason**: pedido da perita (2026-11-15): visão anual não faz sentido, no máximo mensal; e o gráfico é de serviços, não de perícias.
- **Trade-off**: some a comparação entre anos; serviço nomeado há mais de 12 meses só conta nos totais.
- **Scope**: `apps/api/src/modules/case/case.{repository,schema,service}.ts`, `apps/api/src/modules/finance/transaction.{repository,schema,service}.ts`, `packages/db/src/time.ts`, `apps/web/src/routes/_private/dashboard/`.
- **Date**: 2026-11-15
- **Status**: active

### AD-229
- **Decision**: o calendário da Agenda segue o visual da agenda do DentalEase: blocos em tom pastel sem borda, **cor só pelo tipo** do item (mapa `TYPE_COLORS` em `apps/web/src/routes/_private/agenda/@consts/calendar.ts`; ninguém escolhe cor), e a bolinha da cor ao lado de cada tipo no filtro faz de legenda. Dia/Semana: cabeçalho "seg 16" com hoje em círculo grafite, hora escrita sobre a linha, grade a partir das 6h (antes se houver compromisso mais cedo) na altura da tela, linha do agora, fim de semana esmaecido. Mês: até 3 itens por dia somando prazos/financeiro e compromissos, cada um em uma linha, o resto em "+N Mais". Clicar no vazio de um dia abre Novo compromisso nesse dia. Acima do calendário fica o dia em destaque ("15 domingo", mês e ano menores) e, à direita, a navegação e Dia/Semana/Mês; no cabeçalho da página ficam o tipo e Novo compromisso. Supersede a parte (4) da **AD-193**.
- **Reason**: pedido do usuário (2026-11-15), com a agenda do DentalEase como referência e a cor presa ao tipo.
- **Trade-off**: sem cor por pessoa nem arrastar para remarcar (o DentalEase tem os dois); hoje em grafite, não em azul, pela identidade do Ethica (AD-082).
- **Scope**: `apps/web/src/routes/_private/agenda/` (`index.tsx`, `@consts/calendar.ts`, `@components/{calendar-event,calendar-grid,month-view,time-grid-view}.tsx`, `@utils/calendar-grid.utils.ts`).
- **Date**: 2026-11-15
- **Status**: active

### AD-230
- **Decision**: O cadastro deixa de ser aberto e gratuito: criar o escritório termina numa **assinatura** paga no Asaas, com o e-mail confirmado antes. O acesso é uma data só, `Tenant.accessUntil`: o cadastro grava "agora" (sem acesso) e cada pagamento confirmado pelo webhook do Asaas a estende com `$max` (teste R$ 6 = 7 dias sem carência; mensal R$ 60, anual R$ 612 e mensalidade avulsa R$ 60 = período + 5 dias de carência). Sem a data, nada muda (escritórios de teste, seed, plataforma). Fechado = o mesmo 403 `tenant_suspended` e a tela `/suspended`, agora com os planos e Pagar; a regra única é `isTenantOpen`/`openTenantFilter` (`packages/db/src/models/tenant.model.ts`), lida pela sessão, pelo feed iCal e pelo aviso diário. Tudo é pago na **fatura do Asaas** (`invoiceUrl`): assinatura no cartão (`/v3/subscriptions`, uma viva por escritório), teste e avulsa por boleto, PIX ou cartão (`/v3/payments`, `UNDEFINED`). O checkout do Asaas (`/v3/checkouts`) ficou de fora: não aceita boleto nem o cliente já cadastrado. `/billing` usa `validSession`, a sessão sem a barreira do acesso. Supersede a parte de **cadastro aberto** da AD-155. Detalhe em `.specs/features/cadastro-checkout/design.md`.
- **Reason**: pedido de 2026-11-18: cadastro junto do pagamento, falha no pagamento leva à mesma tela da mensalidade vencida; planos, carência e formas de pagamento escolhidos no mesmo dia. Uma data em vez de status novo: teste que acaba, carência e cadastro não pago terminam sem evento do Asaas, então não precisam de rotina diária.
- **Trade-off**: o acesso só volta quando o webhook chega (o retorno do navegador não confirma pagamento; a tela de planos reconsulta a cada 10 s); o e-mail e o CNPJ de um cadastro não pago ficam presos a esse escritório até ele pagar; avulsa paga antes do fim conta a partir do dia do pagamento (não soma ao que resta); estorno e chargeback não tiram o acesso; cancelar a assinatura é pelo suporte. Escritório suspenso pela plataforma não chega nem a `/billing`. O retorno automático da fatura (`ASAAS_RETURN_URL`) só funciona com o domínio cadastrado na conta Asaas, que recusa toda cobrança com retorno sem ele; o cadastro passa a conferir o dígito do CNPJ, que o Asaas exige.
- **Scope**: `packages/db/src/models/tenant.model.ts`, `packages/contracts/src/schemas/billing.schema.ts`, `apps/api/src/modules/identity/{billing,auth,account}.*`, `apps/api/src/middlewares/authentication.middleware.ts`, `apps/api/src/providers/asaasClient.ts`, `apps/web/src/routes/_public/{auth,suspended}/`.
- **Date**: 2026-11-18
- **Status**: active (teste sem carência superseded by AD-231; 7 dias superseded by AD-247; uma assinatura viva superseded, só para o módulo premium, by AD-270)

### AD-231
- **Decision**: O teste (R$ 6) também tem os 5 dias de carência: o acesso vai até o início do dia (pagamento + 7 + 5 dias). Supersede a parte "teste = 7 dias sem carência" da **AD-230**.
- **Reason**: escolha do usuário em 2026-11-18 ("7 dias e com carência no teste").
- **Trade-off**: o teste dá 12 dias de uso antes de pedir o plano.
- **Scope**: `apps/api/src/modules/identity/billing.service.ts` (`accessUntilFor`), `packages/contracts/src/schemas/billing.schema.ts`.
- **Date**: 2026-11-18
- **Status**: active (7 dias superseded by AD-247)

### AD-232
- **Decision**: Estorno (`PAYMENT_REFUNDED`) e chargeback (`PAYMENT_CHARGEBACK_REQUESTED`) de uma cobrança do Ethica devolvem o acesso ao **início do período que ela pagou**, com `$min` em `Tenant.accessUntil`: vencimento, na renovação da assinatura; dia do pagamento, no teste e na avulsa. Disputa de chargeback vencida volta como pagamento confirmado e devolve o acesso pela regra da AD-230. Estorno parcial não muda nada. Evento sem efeito vai ao log `billing.payment_ignored`.
- **Reason**: pedido do usuário em 2026-11-18; segue a data única de acesso da AD-230, sem guardar cada pagamento.
- **Trade-off**: com dois pagamentos valendo ao mesmo tempo (avulsa + assinatura), estornar um fecha o acesso mesmo com o outro pago; resolver exigiria guardar os pagamentos no banco.
- **Scope**: `apps/api/src/modules/identity/billing.{service,repository}.ts`.
- **Date**: 2026-11-18
- **Status**: active (trade-off superseded by AD-341)

### AD-233
- **Decision**: O tour guiado do primeiro acesso usa o `Popover` de `packages/ui` ancorado no item do menu lateral (prop `anchor` do `Positioner` do Base UI) e o `Dialog` quando não há item para destacar (boas-vindas e celular); o destaque é um atributo `data-tour-active` no alvo com uma regra de CSS global. Sem biblioteca de tour. O tour só aponta para o menu, sem trocar de página, e os passos saem das mesmas seções que montam o menu (AD-137). O estado é a preferência `onboardingDismissed` que a API já guardava por pessoa: `false` abre o tour, concluir ou pular grava `true`, "Ver tour" no menu do usuário volta a `false`.
- **Reason**: pedido da perita em 2026-11-18 (tutorial breve para novos usuários, tour com destaques, por papel). Uma biblioteca de tour injeta o próprio balão, textos e CSS, fora do `ItemTitle`/`ItemDescription` (AD-087), do `t()` e do tema; com alvos só no menu, o destaque próprio é pequeno.
- **Trade-off**: sem escurecer o resto da tela nem apontar para elementos dentro das páginas; um tour dentro das telas exigiria esperar o elemento e reposicionar na rolagem.
- **Scope**: `packages/ui/src/components/popover.tsx`, `apps/web/src/routes/_private/` (`route.tsx`, `@components/guided-tour.tsx`, `@consts/tour-steps.ts`, `@components/workspace-navigation.tsx`), `apps/web/src/components/user-menu.tsx`, `apps/web/src/index.css`.
- **Date**: 2026-11-18
- **Status**: active (celular centralizado superseded by AD-234)

### AD-234
- **Decision**: No celular o tour também destaca: Serviços, Agenda e Campo apontam para o botão deles na barra de baixo (`MobileDock`), e o que só existe dentro do menu (Prazos, Laudos, Financeiro, escritório, conta) aponta para o botão **Menu** da barra. O alvo é o primeiro elemento visível com o `data-tour` do passo, e o "Menu" é a reserva; no computador a barra fica escondida e vale o item do menu lateral. Só o passo de boas-vindas fica no centro. Supersede a parte "celular em balões centralizados" da AD-233.
- **Reason**: pedido do usuário em 2026-11-19: o tour precisa funcionar da mesma forma no celular. Abrir a gaveta do menu durante o tour poria o balão fora de um diálogo modal.
- **Trade-off**: no celular, várias paradas destacam o mesmo botão Menu; o nome da seção fica no título do balão.
- **Scope**: `apps/web/src/components/mobile-dock.tsx`, `apps/web/src/routes/_private/@components/guided-tour.tsx`.
- **Date**: 2026-11-19
- **Status**: active

### AD-235
- **Decision**: Dashboard conta o dinheiro com o número escrito, sem depender de passar o mouse. (1) **Fluxo de caixa** vira tabela de calor: uma linha por mês (o mais novo em cima, o mês corrente marcado "Em andamento"), colunas Recebido, A receber, Despesas e **Saldo** (recebido menos despesas); cada célula traz o valor e, ao lado, a variação em reais contra o mês anterior. Recebido, a receber e despesas são tingidos pela escala Menos/Mais dos blocos de Serviços por tipo (parcela do maior mês da coluna, mesmo tom neutro, então mais despesa não fica "mais verde"); o saldo é tingido por regra, pelo sinal (positivo verde, negativo vermelho, zero sem cor). Acima, o saldo do período com o recebido e as despesas somados. O web pede um mês a mais (`months + 1`, o `flowQuerySchema` aceita até 24) para que o mês mais antigo também tenha variação; sem mudança na API. (2) **Receitas/Despesas por categoria** viram ranking com valor, parcela do total e barra do tamanho da parcela (`ShareList`), com o total no cabeçalho e o alcance escrito ("desde o início, sem os anulados"). (3) `ToggleGroup` perde os divisores entre os itens: uma só borda na barra, e só o item marcado mostra a própria caixa tingida. Refina a parte (3) da AD-192, que segue valendo como barra única. (4) Importar planilha de Serviços e de Varas e comarcas sai do cabeçalho e vai para o menu "…" (`PageMenu`), ficando só "Adicionar" como ação principal.
- **Reason**: pedido do usuário em 2026-11-19 com referências visuais; o gráfico de barras com uma barra só e o de colunas com quase tudo zero não diziam valor nenhum. Segue o estudo de design de dados dele: magnitude antes da variação, cor de estado só por regra, identidade de cor fixa entre painéis.
- **Trade-off**: a tabela tem largura mínima e rola de lado no celular. O gráfico de colunas (`FinanceFlowChart`) continua no Início, que não foi alterado. Categorias seguem somando o valor lançado de todo o período, como a API já fazia.
- **Scope**: `packages/ui/src/components/toggle-group.tsx`, `apps/web/src/components/{heat-tiles,share-list}.tsx`, `apps/web/src/routes/_private/dashboard/`, `apps/web/src/routes/_private/{expert-cases,court-divisions}/index.tsx`.
- **Date**: 2026-11-19
- **Status**: active

### AD-236
- **Decision**: A ideia da AD-235 (número escrito, variação contra o mês anterior, ranking com parcela) vale para todo número de painel. (1) Dashboard: **Serviços por mês** vira tabela por mês com o total e uma coluna por tipo que teve serviço no período (o tipo com mais serviços primeiro), cada contagem com a variação; o mês mais antigo fica sem variação. **Serviços por tipo** vira ranking (`ShareList`) com quantidade e parcela, total no cabeçalho. (2) Início: o **Fluxo de caixa** usa a mesma tabela do Dashboard (6 meses, com o mês base) e ocupa a largura toda; **Serviços por justiça** vira ranking em vez do gráfico de rosca. (3) `GET /expert-cases/dashboard` passa a mandar, em cada mês de `byMonth`, a mesma contagem separada por tipo (`byType`), sem mudar `count`. (4) Uma só tabela por mês (`MonthHeatTable`) serve o fluxo de caixa e os serviços; saem `FinanceFlowChart`, `MonthColumnsChart`, `CasesCourtTypeChart` e `CategoriesChart`. Estende a AD-235.
- **Reason**: pedido do usuário em 2026-11-19 ("aplique a mesma ideia em serviços por mês e por tipo", e no Início).
- **Trade-off**: com muitos tipos do escritório a tabela de serviços ganha colunas e rola de lado; o Início perde a disposição lado a lado de fluxo de caixa e justiça. Gráfico recharts no app logado só fica na vitrine pública do login.
- **Scope**: `apps/api/src/modules/case/{case.repository,case.schema,dashboard.router.e2e.test}.ts`, `apps/web/src/components/{month-heat-table,cash-flow-table,share-list}.tsx`, `apps/web/src/routes/_private/dashboard/`, `apps/web/src/routes/_private/index.tsx`, `.agents/skills/ethica-web-standards/SKILL.md`.
- **Date**: 2026-11-19
- **Status**: active

### AD-237
- **Decision**: O `apps/web` passa a ter três temas, escolhidos no menu do usuário e guardados no aparelho (`localStorage.theme`, aplicado antes do primeiro paint pelo script do `index.html`): **Claro** (o atual, padrão), **Escuro** (grafite) e **Azul** (fundo azul-marinho com ação em amarelo mostarda dourado). O mecanismo é o `next-themes` que já estava montado, sem `forcedTheme` e sem seguir o sistema; os tokens vivem em `apps/web/src/theme.css` por classe (`:root`, `.dark`, `.blue`) e a variante `dark:` vale nos dois temas de fundo escuro. A **cor de ação** de cada tema é `--primary` (sem token novo): botão primário e os detalhes de destaque (asterisco e cantos do `StepList`, hoje da agenda, aba ativa do celular, progresso, seleção) leem só ela; no Azul, o texto sobre o dourado é o azul-marinho do fundo. Supersede a regra "um único tema claro / não reintroduza troca de paleta ou modo escuro" do `apps/web/DESIGN.md` (AD-082/083 seguem para o resto da direção visual).
- **Reason**: pedido do usuário em 2026-11-19 ("implementar temas, padronizar a cor dos botões de ação também nos detalhes", "temas Dark e um azul com detalhes em amarelo mostarda dourado"). Como os detalhes seguem a cor de ação, o dourado é a ação e o azul é o fundo; o dourado só tem contraste para texto e ícone sobre azul escuro, por isso o Azul é de fundo escuro.
- **Trade-off**: no Claro o asterisco e os cantos do `StepList` deixam de ser laranja e vermelho e viram grafite. Cores fixas (selo, agenda) ganham contrapartes `dark:` que precisam ser mantidas junto. A escolha não acompanha a pessoa entre aparelhos.
- **Scope**: `apps/web/{index.html,DESIGN.md}`, `apps/web/src/{main.tsx,theme.css}`, `apps/web/src/components/{step-list,user-menu,user-menu.theme}.tsx`, `apps/web/src/routes/_private/agenda/@consts/calendar.ts`, `apps/web/src/routes/_private/field/inspection/@components/signature-dialog.tsx`, `packages/ui/src/components/{badge,sonner}.tsx`.
- **Date**: 2026-11-19
- **Status**: superseded by AD-358

### AD-238
- **Decision**: Serviços mais enxutos. (1) **Próxima OS** e **Última OS** saem da faixa de indicadores da lista e viram uma linha discreta de texto entre a faixa e a tabela (`index.tsx`); a faixa volta aos cinco números. (2) Na tabela, OS, tipo de serviço, honorários e data do próximo prazo ficam em uma linha; a fase é um selo de uma linha (sai a quebra dentro do selo da AD-184); o próximo prazo mostra data e criticidade na mesma linha e o título abaixo, como as outras colunas; as colunas de texto longo passam a `min-w-44 max-w-56`. O texto longo continua inteiro (AD-182). (3) No detalhe, `ProductSpecs` fica mais compacto em todas as telas: coluna do rótulo com largura fixa (`w-36`, `sm:w-56`) em vez de metade da linha, e linhas mais baixas. (4) No detalhe do serviço só aparecem os campos preenchidos, na faixa e nos grupos; os vazios são listados uma vez, no fim, no grupo **Não preenchido**, e um grupo sem nada preenchido não aparece. A descrição do cabeçalho some quando repete o título.
- **Reason**: pedido do usuário em 2026-11-20, com fotos da lista e do detalhe ("Próxima/Última OS mais discretas", "tabela num padrão consistente", "colunas bem separadas", "campos não preenchidos no final").
- **Trade-off**: quem procura um campo vazio precisa abrir "Não preenchido" (o grupo, como todos, começa recolhido). A largura nova do rótulo vale para todo `ProductSpecs` (partes, agenda); rótulos longos quebram em duas linhas.
- **Scope**: `apps/web/src/components/product-specs.tsx`, `apps/web/src/routes/_private/expert-cases/{index.tsx,@components/cases-overview.tsx,@utils/case-columns.tsx,details/@components/case-details-view.tsx}`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-20
- **Status**: active; a parte (4) foi superseded pela AD-240

### AD-239
- **Decision**: A Logística (`/field`) vira um hub com três páginas, uma por intenção: **Mapa** (`/field/map`: paradas do intervalo e a lista do que está no mapa, `focus` na URL centra numa parada), **Planejamento de rota** (`/field/route`: partida pela localização, ordem, conflito, rota OSRM, volta, aviso às partes, custo de deslocamento e apoio no trajeto) e **Vistorias agendadas** (`/field/inspections`: cartões com Maps/Waze, resultado com um toque, "Ver no mapa", link para o serviço e "Realizar vistoria"). O registro passa de `/field/inspection` a `/field/inspections/details?id=`. O período fixo (Dia, Semana, Mês, Ano) vira **intervalo de datas** (`from`/`to` na URL, padrão hoje, calendário em intervalo com anterior/próximo andando o tamanho do intervalo) e mostra **todos os compromissos** em qualquer tamanho. Na aba **Observações** do registro ficam as assinaturas de todos os presentes (sai a coleta da aba Presentes) e o **termo da vistoria em PDF** montado na API (`GET /documents/inspections/:appointmentId`, permissão `agenda:view`) com tudo o que foi colhido, fotos com legenda e as assinaturas (imagem ou linha em branco, mais a do perito), **sem as observações internas**; pré-visualização pelo `PdfPreviewDialog`, indisponível sem conexão ou com alteração/mídia ainda não enviada. Supersede o item 2 da AD-194 (duas visualizações numa tela, sem `/field/map`) e a regra "fora do dia, só vistorias" da AD-208.
- **Reason**: pedido do usuário em 2026-11-20 ("separar em partes, cada parte com sua intenção", "range de data", "colher assinatura de todos os envolvidos e gerar pdf com tudo"). As observações são internas pelo contrato (`inspectionDataSchema.notes`) e pela tela; um termo assinado pelas partes não pode expô-las.
- **Trade-off**: um intervalo longo mistura audiências e reuniões com as vistorias (o selo do tipo distingue). O PDF só sai com conexão e depois de tudo enviado; quem quiser as observações no termo precisa de nova decisão. A cópia no aparelho de um período aberto antes desta versão (com `type=inspection`) deixa de ser lida.
- **Scope**: `apps/web/src/routes/_private/field/`, `apps/web/src/routes/_private/{agenda/@components/appointment-detail.tsx,expert-cases/details/@components/case-inspections.tsx}`, `apps/web/src/lib/helpers/translate.helper.ts`, `apps/api/src/modules/documents/{documents.router,documents.controller,documents.service,documents.templates,documents.schema,document.layout}.ts`.
- **Date**: 2026-11-20
- **Status**: active

### AD-240
- **Decision**: No detalhe do serviço, o que não foi preenchido vai para baixo, ofuscado, sem sumir. (1) Dentro de cada grupo (Dados do contratante, Juízo, Partes, Observações) os campos vazios voltam, depois dos preenchidos, esmaecidos e com o valor "Não preenchido" (`muted` em `ProductSpec`). Na faixa, os números vazios vêm por último com "—" e "Não preenchido". (2) Grupo e painel sem nada (Partes, Observações, Prazos, Vistorias, Laudos, Movimentações, Financeiro do serviço, Próximos compromissos) vira bloco vazio: título esmaecido com "Não preenchido" ao lado e posição no fim da página, abaixo dos blocos com dado (`empty` no `Panel` colapsável, `order-last` na coluna da página). As ações do bloco (adicionar prazo, anexar laudo) continuam ativas. Supersede a parte (4) da **AD-238** (lista única "Não preenchido" no fim e grupo vazio escondido).
- **Reason**: pedido do usuário em 2026-11-20: "Vistoria, Prazos, Laudos, Movimentação, Financeiro do serviço, Próximos compromissos e outros também devem cair para a parte de baixo como algo que não foi preenchido", e os campos de "Dados do contratante" devem voltar ao grupo, separados embaixo e ofuscados.
- **Trade-off**: um painel muda de lugar quando termina de carregar ou quando recebe o primeiro registro. Detalhe do serviço monta a própria página como fragmento para os blocos vazios descerem abaixo dos painéis.
- **Scope**: `apps/web/src/components/{panel,product-specs}.tsx`, `apps/web/src/routes/_private/expert-cases/details/@components/`.
- **Date**: 2026-11-20
- **Status**: active

### AD-241
- **Decision**: Uma regra de largura de coluna para todas as listas, no bloco de célula: `TableStack` ganha `width`. `fit` deixa o valor curto em uma linha (OS, número, data, valor, tipo, documento, contato, usuário); `text` dá ao texto longo (partes, contratante, tribunal e vara, assunto, modelo, última movimentação, registro do diário) a mesma faixa de largura (`min-w-44 max-w-56`) em toda coluna, para as linhas quebradas de uma linha da tabela terminarem parelhas. O selo de status fica em uma linha. Aplicada em Serviços, Prazos e alertas, Lançamentos, Laudos, Partes, Oportunidades, Busca do Datajud e Diário de bordo; saem as larguras soltas de cada lista (`TEXT_COLUMN`, `ONE_LINE`, `min-w-40 max-w-60`). O texto continua inteiro (AD-182). Estende a AD-238 (2) a todo o sistema.
- **Reason**: pedido do usuário em 2026-11-20 ("da mesma forma como normalizou a tabela de Serviços, normalize todas as tabelas do sistema").
- **Trade-off**: um valor curto longo demais (descrição de recebimento parcial) alarga a coluna em vez de quebrar; as tabelas largas rolam de lado no celular, como antes.
- **Scope**: `apps/web/src/components/data-table.tsx`, `apps/web/src/routes/_private/{expert-cases/@utils/case-columns.tsx,deadlines/@components/deadlines-table.tsx,finance/@utils/transaction-columns.tsx,expert-reports/list/@utils/report-columns.tsx,parties/@utils/party-columns.tsx,prospecting/opportunities/@components/opportunities-table.tsx,prospecting/search/@components/search-results.tsx,_admin/activity-log/@utils/activity-log-columns.tsx}`, `.agents/skills/ethica-web-standards/SKILL.md`.
- **Date**: 2026-11-20
- **Status**: active

### AD-242
- **Decision**: Nas três páginas da Logística (Mapa, Planejamento de rota e Serviços agendados), o intervalo de datas é uma faixa de dias lado a lado (mês curto, dia e dia da semana; sábado e domingo sombreados) sobre o mapa, ocupando toda a largura: um clique escolhe o dia; o clique seguinte em outro dia fecha o intervalo (até 366 dias); as setas andam os 21 dias visíveis sem mudar a seleção; o intervalo é uma faixa contínua colorida entre as duas pontas (pontas na cor de ação) e hoje leva só uma borda. O mapa ganha o mesmo canto arredondado e borda da faixa (também no Planejamento de rota, que usa o mesmo mapa). "Localizar endereços" sai da linha de cima e flutua no canto superior direito do mapa, oposto ao zoom (o `MapLeaflet` recebe o que flutua como `children`, empilhado); no Planejamento de rota, "Partir da minha localização" e "Incluir volta" flutuam junto; perde a contagem "(N)", que caía a cada endereço e parecia regressiva, ganha um spinner durante a localização e uma dica explicando o que faz (também no Planejamento de rota). Substitui o `RangeNav` (calendário no popover e "Hoje"), que é excluído junto com o `shiftRange`; em Serviços agendados a faixa fica no topo, com a largura toda. Montada com o `Button` do projeto, sem o bloco pago do shadcnblocks (o registry devolve 404).
- **Reason**: pedido do usuário em 2026-11-20 ("replique tudo da mesma forma para o planejamento de rota", "em cima do mapa, permitir o select da data e data range por um mini calendar com as datas na horizontal", "cobrir toda a horizontal").
- **Trade-off**: datas distantes pedem vários cliques nas setas (não há calendário do mês no Mapa); escolher outro dia sozinho logo depois de um dia exige dois cliques nele, já que o segundo clique fecha o intervalo.
- **Scope**: `apps/web/src/routes/_private/field/{map/index.tsx,route/index.tsx,inspections/index.tsx,inspections/@components/field-card.tsx,@utils/range.ts,route/@components/field-route.tsx,@components/day-strip.tsx,@components/map-leaflet.tsx,@components/locate-addresses.tsx}`, `formatShortMonth` e `formatShortWeekday` em `apps/web/src/lib/helpers/formatDate.helper.ts`. Estende a AD-239.
- **Date**: 2026-11-20
- **Status**: active

### AD-243
- **Decision**: As três páginas da Logística ganham no cabeçalho (`CardAction`) um seletor de intervalo (`RangePicker`) para o que a faixa de dias (AD-242) não alcança: calendário com mês e ano em listas (cinco anos para trás e para frente), primeiro clique o início e o segundo o fim, e os atalhos "Semana" (segunda a domingo) e "Mês" do dia selecionado. Ao escolher um intervalo fora da vista, a faixa de dias pula para o início dele. O corte em 366 dias passa a ser uma função só (`rangeOf` em `field/@utils/range.ts`), usada pela faixa e pelo seletor. Estende a AD-242.
- **Reason**: pedido do usuário em 2026-11-20 ("no header da página dentro de CardAction coloque um datePicker para facilitar a seleção de anos, meses e semanas, já que o day strip só renderiza alguns dias").
- **Trade-off**: o intervalo aparece duas vezes (seletor e faixa); em Serviços agendados, três (com o título).
- **Scope**: `apps/web/src/routes/_private/field/{@components/range-picker.tsx,@components/day-strip.tsx,@utils/range.ts,map/index.tsx,route/index.tsx,inspections/index.tsx}`.
- **Date**: 2026-11-20
- **Status**: active

### AD-244
- **Decision**: O escritório (tenant) pode ser cadastrado com **CPF ou CNPJ**, no cadastro pela tela de acesso e pela plataforma. Uma validação só, `tenantDocumentSchema` (`packages/contracts/src/schemas/access.schema.ts`), confere tamanho (11 ou 14 dígitos) e dígitos verificadores dos dois; o documento continua único por escritório e vai ao Asaas no mesmo `cpfCnpj`. Supersede a AD-144.
- **Reason**: pedido do usuário em 2026-11-20: o Asaas cobra também de CPF, e perito sem empresa aberta passa a poder usar o Ethica.
- **Trade-off**: o escritório não guarda se é pessoa física ou jurídica; quem precisar saber lê pelo tamanho do documento.
- **Scope**: `packages/contracts/src/schemas/{access,provisionTenant}.schema.ts`, `packages/contracts/src/registry.ts`, `apps/web/src/routes/_public/auth/@components/access-office-form.tsx`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-20
- **Status**: active

### AD-245
- **Decision**: A tela de planos sai de `/suspended` e passa a `/billing` no web, o mesmo termo da Assinatura na API e no glossário (AD-140): é a tela de pagamento do cadastro novo, do período vencido e do escritório suspenso. Os preços seguem o design da perita: título central, seletor Mensal/Anual que troca a assinatura no cartão do card central, e os cards em carrossel com os laterais girados em 3D (Teste só antes do primeiro pagamento, Assinatura e Mensalidade avulsa). O carrossel entra em `packages/ui` no molde do shadcn sobre Embla. O membro que não é admin vê os preços sem o botão Pagar.
- **Reason**: pedido do usuário em 2026-11-20: a tela é também o checkout, e o nome `suspended` dizia só um dos casos; o design entregue (`apps/web/src/routes/_public/design.html`) é um carrossel com seletor de período.
- **Trade-off**: dependência nova (`embla-carousel-react`) para três cards; em troca o celular desliza entre os planos sem layout próprio.
- **Scope**: `apps/web/src/routes/_public/billing/`, `apps/web/src/routes/_private/route.tsx`, `packages/ui/src/components/carousel.tsx`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-20
- **Status**: active

### AD-246
- **Decision**: A tela de planos (`/billing`) perde o seletor Mensal/Anual e o giro 3D dos cards. Os quatro planos ficam lado a lado no carrossel, nesta ordem: Teste (só antes do primeiro pagamento), Mensal, Anual e Mensalidade avulsa, com o Mensal centralizado na abertura. Os cards laterais só esmaecem; borda de 1px e sem sombra, na linha da skill `minimalist-ui`. Supersede a parte visual da AD-245; a rota `/billing` continua.
- **Reason**: pedido do usuário em 2026-11-20: o giro deformava o texto dos cards laterais, eles ficavam afastados demais, e o anual basta como card próprio.
- **Trade-off**: nenhum relevante; menos estado na tela (sem seletor nem cálculo de giro por rolagem).
- **Scope**: `apps/web/src/routes/_public/billing/@components/billing-plans.tsx`, `apps/web/src/routes/_public/billing/@consts/plans.ts`, `packages/ui/src/components/carousel.tsx`.
- **Date**: 2026-11-20
- **Status**: active

### AD-247
- **Decision**: O teste (R$ 6, uma vez por escritório, sem renovação) passa a valer **o primeiro mês**: o acesso vai do pagamento + 1 mês de calendário + 5 dias de carência, a mesma conta dos outros planos mensais; `BILLING_TRIAL_DAYS` sai do contrato. Supersede a parte "teste = 7 dias" da **AD-230** e da **AD-231** (a carência da AD-231 continua). Escritório que já pagou o teste de 7 dias mantém a data gravada. Na tela de planos, o teste aparece com os R$ 60 do Mensal riscados.
- **Reason**: pedido do usuário em 2026-11-20: "o preço é 60 e no período de teste o primeiro mês caiu para 6".
- **Trade-off**: o teste dá cerca de 35 dias de uso por R$ 6 antes de pedir um plano. O texto da tela diz que o Mensal soma a equipe sem limite ao Teste, mas o convite de membros ainda não é bloqueado no teste (roadmap).
- **Scope**: `packages/contracts/src/schemas/billing.schema.ts`, `apps/api/src/modules/identity/billing.service.ts` (`accessUntilFor`), `apps/web/src/routes/_public/billing/`.
- **Date**: 2026-11-20
- **Status**: active

### AD-248
- **Decision**: As páginas sem login fecham com um rodapé único, no layout `apps/web/src/routes/_public/route.tsx`, que leva a seis páginas públicas novas: Novidades (`/news`), Segurança (`/security`), Suporte (`/support`), Contato (`/contact`), Termos de uso (`/terms`) e Política de privacidade (`/privacy`). Segurança descreve só o que o sistema já faz; Termos e Privacidade têm só as seções, com aviso de texto em elaboração, até o texto do advogado; os canais de atendimento ficam numa lista (`CONTACT_CHANNELS`) vazia até a perita informar. As perguntas de planos passam a `_public/@consts/faq.ts`, usadas pela tela de planos e pelo Suporte. Novidades é uma lista no código, não um cadastro.
- **Reason**: pedido do usuário em 2026-11-21: criar as páginas do rodapé do modelo shadcnblocks e repetir o rodapé nas outras páginas do `_public`.
- **Trade-off**: Novidades depende de alguém acrescentar a linha a cada entrega; páginas legais publicadas sem texto até a revisão jurídica.
- **Scope**: `apps/web/src/routes/_public/`.
- **Date**: 2026-11-21
- **Status**: active

### AD-249
- **Decision**: A página Contato (`/contact`) segue o modelo shadcnblocks da perita com um formulário (nome, e-mail, telefone, assunto e mensagem) que envia `POST /contact`, rota pública do módulo novo `contact` (sem model). A mensagem vai por e-mail ao endereço fixo do servidor (`CONTACT_EMAIL`), nunca a um endereço do formulário, e não é guardada; sem a variável, a rota responde `contact_not_configured`. Limite de 5 envios por IP a cada 15 minutos, e a API passa a confiar no primeiro proxy (`trust proxy` = 1) para ler o IP real do visitante atrás da Railway, o que vale também para os limites existentes. O bloco de endereço, telefone e e-mail do modelo fica de fora até a perita informar os dados; `CONTACT_CHANNELS` sai. Detalhe em `.specs/features/paginas-publicas/spec.md`.
- **Reason**: pedido do usuário em 2026-11-21 ("na tela de contato use o design de `contact.html`"); sem canal definido, o formulário é o único caminho do visitante até o Ethica.
- **Trade-off**: sem guardar a mensagem, um e-mail que falha se perde (o visitante vê o erro e tenta de novo); a resposta é feita fora do Ethica, pelo e-mail do visitante.
- **Scope**: `packages/contracts/src/schemas/contactMessage.schema.ts`, `apps/api/src/modules/contact/`, `apps/api/src/app.ts`, `apps/api/src/config/env.config.ts`, `apps/api/src/middlewares/rateLimit.middleware.ts`, `apps/web/src/routes/_public/`.
- **Date**: 2026-11-21
- **Status**: active

### AD-250
- **Decision**: A página de planos (`/billing`) segue o modelo de preços da Vercel, mantendo o carrossel: três cartões (Teste, Mensal e Anual) com o preço por mês em destaque e a cobrança abaixo (Anual: R$ 51,00/mês, R$ 612,00 cobrados por ano), o que cada plano acrescenta ao anterior com ícone por item, e a ação no rodapé do cartão. A Mensalidade avulsa deixa de ter cartão e coluna próprios e vira a opção "Prefere boleto ou PIX? Pague um mês avulso" dentro do Mensal (mesmo preço; o plano `single_month` continua igual na API). Abaixo dos cartões, três destaques comuns a todos os planos e a comparação com grupos (preço e pagamento, equipe, dia a dia) e cabeçalho fixo no desktop. Supersede a parte visual da AD-247; preços e regras não mudam.
- **Reason**: pedido do usuário em 2026-11-21 ("melhorar a proposta e a apresentação dos planos e as precificações", modelo `vercel.html`); escolheu manter o carrossel e a avulsa dentro do Mensal. Mensal e avulsa custam o mesmo e só diferem na forma de pagar, então dois cartões iguais confundiam a escolha.
- **Trade-off**: quem quer pagar por boleto ou PIX precisa ver o link secundário do Mensal; a comparação não mostra a avulsa como coluna, só na linha de pagamento.
- **Scope**: `apps/web/src/routes/_public/billing/`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-21
- **Status**: active

### AD-251
- **Decision**: PIX e boleto são pagos na tela do Ethica (`/billing/payment/<id>`, QR Code e copia e cola, ou linha digitável e PDF); cartão de crédito e débito seguem na fatura do Asaas. Mensal e anual (assinatura no cartão) vão direto à fatura; teste e mensalidade avulsa perguntam a forma de pagamento. A cobrança avulsa continua `UNDEFINED`, então a forma de pagamento não vai à API: a web escolhe a tela, e a API só devolve o PIX ou o boleto da cobrança do próprio escritório (`GET /billing/payments/:id`). O webhook continua o caminho principal; além dele, com o acesso fechado, `GET /billing` confere as últimas 10 cobranças do cliente no Asaas e aplica as pagas pelas mesmas regras, só quando o escritório nunca pagou, criou cobrança nos últimos 7 dias (`billing.pendingSince`) ou tem assinatura no cartão (a renovação), no máximo uma vez a cada 30 s por escritório (memória do processo) e com espera de 10 s. Aplicar pagamento só estende o acesso (pagamento antigo visto de novo não muda nada). Cobrança avulsa vence em 3 dias (prazo do boleto; o acesso conta do dia do pagamento). Id da cobrança validado (`pay_…`) antes de ir à URL do Asaas. Sem túnel em dev; `ASAAS_WEBHOOK_TOKEN` gerado no `.env` local para usar o mesmo valor na Railway e no Asaas.
- **Reason**: pedido do usuário em 2026-11-21 ("tela nativa para pix e boleto", "cartão no checkout do Asaas", "não usarei túnel", "opção b otimizada para dev e que sirva para produção sem gargalo"). O painel do Asaas não tinha webhook em nenhum ambiente, e o teste pago no sandbox nunca abriu o acesso local. Cartão na nossa tela poria o servidor no escopo do PCI-DSS (o Asaas não tem campo de cartão no navegador).
- **Trade-off**: a conferência só acontece com a tela aberta (sem varredura em segundo plano); escritório com o acesso vencido e sem cobrança nova não é conferido. O limite de 30 s fica na memória de cada instância da API. O QR Code do PIX depende de chave Pix na conta do Asaas.
- **Scope**: `packages/contracts/src/schemas/billing.schema.ts`, `packages/db/src/models/tenant.model.ts`, `apps/api/src/providers/asaasClient.ts`, `apps/api/src/modules/identity/billing.*`, `apps/web/src/routes/_public/billing/`.
- **Date**: 2026-11-21
- **Status**: active

### AD-252
- **Decision**: `LinkList`/`LinkListItem` (`apps/web/src/components/link-list.tsx`) passa ao desenho do `item.html` do usuário: sem moldura nem cartão branco, linhas separadas por fio (fio em cima da lista e embaixo de cada linha), ícone no ladrilho do `LinkCard` (quadrado `bg-muted` cujo recorte se abre no hover) à esquerda do título, rótulo abaixo, seta `ArrowUpRight` discreta sem botão que sobe na diagonal no hover (como no `LinkCard`) e, no hover/foco, fundo `accent` subindo da base da linha. Tipografia só por `ItemTitle`/`ItemDescription`. A lista ocupa sempre a largura toda do bloco: saem `columns`, `size="xl"` e `media` (sem uso); a linha já é `w-full text-left`, então os `<button>` dos usos não repetem essas classes. No Início, Próximos compromissos e Serviços parados deixam a grade de duas colunas e ficam um embaixo do outro.
- **Reason**: pedido do usuário (2026-11-21): o cartão com moldura, ladrilho de ícone e botão de seta destoava do resto do sistema, sobretudo em duas colunas no Início.
- **Trade-off**: sem grade, listas longas ocupam mais altura; quem precisar de destaque numérico usa `RecordStats`/`InfoCard`.
- **Scope**: `apps/web/src/components/link-list.tsx`, `apps/web/src/routes/_private/index.tsx` e os usos com `<button>` (`case-picker`, `case-deadlines`, `case-movements`).
- **Date**: 2026-11-21
- **Status**: superseded by AD-288

### AD-253
- **Decision**: Os rankings do Dashboard e do Início passam a responder com contexto. (1) `ShareList` sai e entra `BarList` (`apps/web/src/components/bar-list.tsx`): barra **sem trilho**, medida contra o **maior** item (e não contra o total), valor na ponta, contexto escrito à direita e, quando há destino, a linha é o link do drill-down. (2) **Serviços por tipo** mostra a parcela e quantos entraram nos últimos 12 meses (somados de `byMonth[].byType`, sem mudar a API), e cada tipo abre `/expert-cases` filtrado por `role` ou `serviceType`. (3) **Receitas/Despesas por categoria** viram um painel só, que segue o período 6/12 meses do fluxo de caixa (o mesmo `ToggleGroup` em ambos os painéis, `?months=`). Recebido e despesas ficam na **mesma escala**, cada categoria com a variação contra o período anterior de mesmo tamanho. `GET /finance/categories` ganha `months` (1 a 12, padrão 6) e devolve `previousCents`, somando pelas datas do `monthlyFlow`: receita pela data de cada parcela recebida, despesa pela data do pagamento (ou do vencimento enquanto aberta). Assim as categorias somam o Recebido e as Despesas do fluxo de caixa. (4) **Serviços por justiça** (Início) vira barra de composição única em que 100% são todos os serviços, os sem justiça incluídos (cinza neutro). O denominador fica escrito no cabeçalho ("54 de 80 serviços têm justiça") e cada justiça abre a lista filtrada por `courtType`. Supersede a parte `ShareList` da AD-235 (2) e da AD-236 (1, 2).
- **Reason**: pedido do usuário em 2026-11-22, com o guia de dashboards dele: os rankings "não diziam nada". O trilho até 100% lia como progresso rumo a uma meta, receita e despesa lado a lado em escalas próprias pareciam do mesmo tamanho, as categorias somavam "desde o início" ao lado de um fluxo de 6/12 meses, os sem justiça sumiam do denominador e nada levava aos serviços do grupo. Escopo web + API escolhido pelo usuário.
- **Trade-off**: categorias deixam de mostrar o total desde o início; o lançado e ainda não recebido não entra nas receitas (fica no "A receber" do fluxo). A lista de lançamentos não tem filtro de categoria, então as categorias ficam sem drill-down. "Sem justiça" também fica sem link, porque o filtro da lista não aceita `none`.
- **Scope**: `apps/api/src/modules/finance/transaction.{schema,repository,service,controller,router.e2e.test}.ts`, `apps/web/src/query/transaction.ts`, `apps/web/src/components/bar-list.tsx`, `apps/web/src/routes/_private/dashboard/`, `apps/web/src/routes/_private/{index.tsx,index.unit.test.tsx,@components/court-composition.tsx}`, `.agents/skills/ethica-web-standards/SKILL.md`.
- **Date**: 2026-11-22
- **Status**: superseded by AD-255 (a forma em barras); `months`/`previousCents` em `GET /finance/categories` e o drill-down seguem valendo

### AD-254
- **Decision**: Em Receitas e despesas por categoria, só os **totais** (Recebido e Despesas) dividem a mesma escala, cada um como a primeira barra do seu grupo. As categorias de cada grupo ficam abaixo, recuadas, e são medidas contra a maior categoria do próprio grupo. A nota do painel diz isso e diz que o mês atual do período ainda está em andamento. No celular, a variação desce para baixo do valor, e a barra fica com a largura. Supersede a parte "recebido e despesas na mesma escala" da AD-253 (3).
- **Reason**: revisão no mesmo dia, antes da conferência na tela. Com todas as categorias na escala da maior receita, as despesas (1% a 5% dela) viravam tocos iguais e voltavam a não dizer nada. Era também o que o usuário tinha escolhido na prévia: os totais comparados entre si e as despesas na escala delas.
- **Trade-off**: barras de dois níveis com escalas diferentes no mesmo painel. O recuo com fio e a nota separam os níveis.
- **Scope**: `apps/web/src/components/bar-list.tsx`, `apps/web/src/routes/_private/dashboard/@components/category-bars.tsx`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-22
- **Status**: superseded by AD-255

### AD-255
- **Decision**: Dashboard e Início reformulados com gráficos, do macro ao micro, pelo guia de dashboards do usuário (`apps/web/src/routes/_private/dashboard.md`). (1) **Nível 1**: um só período (6/12 meses) no cabeçalho do Dashboard vale para a página toda. Faixa de KPIs com linha de tendência, variação contra o período anterior de mesmo tamanho e estado: Saldo, Recebido, Despesas (subir é ruim, `trendTone` novo no `RecordStat`), A receber (com o vencido), Serviços novos e Serviços em aberto. Abaixo, alertas por regra: honorários vencidos (crítico) e saldo negativo no período (atenção), com ícone, texto e link. (2) **Dinheiro**: fluxo de caixa em linhas (`CashFlowChart`: recebido em área verde, despesas em linha vermelha, a receber tracejado roxo, eixo a partir de 0) e "De onde vem" / "Para onde vai" o dinheiro em roscas (`CompositionDonut`: total e variação no centro, legenda escrita com valor, % e variação; acima de 4 partes, o resto em "Outros" cinza). (3) **Trabalho**: entrada de serviços em área empilhada por tipo e mix de serviços em rosca, com as mesmas cores por tipo; cada tipo abre a lista filtrada. (4) O mês a mês exato fica recolhido ("Ver mês a mês") com as tabelas de calor. (5) Início: fluxo de caixa no mesmo gráfico, Serviços por justiça em rosca (com "Sem justiça" cinza e drill-down) e ponto vermelho/âmbar em prazos vencidos/a vencer e no a receber com vencido. (6) `GET /expert-cases/dashboard` manda 24 meses em `byMonth` (período e anterior também em 12 meses); o fluxo é pedido com `2 × meses`. Cores: verde entra/positivo, vermelho sai/negativo/vencido, âmbar atenção, roxo previsto, `chart-1..4` identidade de série, cinza outros/sem classificação. Saem `BarList`, `CategoryBars`, `CourtComposition` e a faixa "Honorários recebidos" desde o início. Supersede a AD-253/254 na forma e a regra "número escrito em tabela/ranking, gráfico só quando a curva importa" da AD-235/236 nos painéis.
- **Reason**: pedido do usuário em 2026-11-22: "não quero gráfico de barras, existem gráficos que agrupam e apresentam melhor os dados; não tem hierarquia visual nem cor indicativa". Estrutura e cores (verde entra, vermelho sai) aprovadas por ele no mesmo dia.
- **Trade-off**: tooltips do recharts dependem do mouse, mas todo número que decide está escrito nos KPIs, nas legendas e nas tabelas recolhidas. Verde/vermelho para entrada/saída mistura identidade com estado, por escolha do usuário. A rosca de categorias com mais de 4 partes esconde as pequenas em "Outros". `GET /finance/dashboard` fica sem uso no web.
- **Scope**: `apps/api/src/modules/case/{case.service,dashboard.router.e2e.test}.ts`, `apps/web/src/components/{cash-flow-chart,composition-donut,record}.tsx`, `apps/web/src/routes/_private/dashboard/`, `apps/web/src/routes/_private/{index.tsx,@components/home-overview.tsx}`, `apps/web/src/lib/helpers/translate.helper.ts`, `.agents/skills/ethica-web-standards/SKILL.md`.
- **Date**: 2026-11-22
- **Status**: active; período, faixa e "Outros" ajustados pela AD-256

### AD-256
- **Decision**: Ajustes na AD-255, no mesmo dia. (1) O Dashboard usa só **meses completos**: o mês em andamento fica fora de todo número, linha e comparação. `GET /expert-cases/dashboard` manda 25 meses, o fluxo é pedido com `2 × meses + 1` (o `flowQuerySchema` aceita até 25) e `GET /finance/categories` soma até o fim do mês anterior. O Início mostra os 6 meses completos no fluxo. (2) A faixa volta a ter o que a DSH-02 pede: o recebido desde o início (sob o Recebido do período, por `GET /finance/dashboard`) e os serviços finalizados (sob Serviços em aberto). (3) O grupo das partes pequenas das roscas e da área passa a "Demais (n)", para não se confundir com a categoria "Outras despesas". (4) A legenda da rosca vai para baixo dela quando o painel é estreito (container query), com a variação sob o nome. A área empilhada usa preenchimento cheio e borda mais escura, porque a paleta é pastel.
- **Reason**: revisão antes da conferência na tela. Com o mês parcial, toda linha terminava numa queda e as setas ficavam vermelhas no começo do mês. A AD-255 tinha tirado da faixa dois totais do spec (DSH-02). Em meio painel, a legenda espremia o nome.
- **Trade-off**: o Dashboard não mostra o mês corrente, que segue no Financeiro e na faixa do Início.
- **Scope**: `apps/api/src/modules/case/{case.service,dashboard.router.e2e.test}.ts`, `apps/api/src/modules/finance/transaction.{schema,service,router.e2e.test}.ts`, `apps/web/src/components/composition-donut.tsx`, `apps/web/src/routes/_private/dashboard/`, `apps/web/src/routes/_private/index.tsx`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-11-22
- **Status**: active

### AD-257
- **Decision**: Os parâmetros da URL são gravados como se leem. Texto vai sem aspas (`?q=123`, não `?q=%22123%22`); só listas e objetos (filtros de vários valores) vão em JSON. Na leitura, todo valor simples volta como texto, e o campo numérico converte na schema da página (`z.coerce.number()` em `page`, `limit` e `months`). O `apps/web/src/router.tsx` define o `parseSearch` e o `stringifySearch`; links antigos, com aspas, continuam abrindo.
- **Reason**: o padrão do TanStack Router põe entre aspas todo texto que pareça número, para não confundir na volta. Uma busca por CPF, número de processo ou OS saía com aspas na URL. O leitor padrão também transforma `123` e `true` em número e booleano, o que quebraria a busca de texto se só tirássemos as aspas.
- **Trade-off**: campo numérico novo na URL precisa de `z.coerce.number()` na schema; sem isso a página recusa o valor.
- **Scope**: `apps/web/src/router.tsx`, schemas de busca em `apps/web/src/routes/**/@interface/`, `.agents/skills/ethica-web-standards/SKILL.md`.
- **Date**: 2026-11-22
- **Status**: active

### AD-258
- **Decision**: Meta de receita do ano. O admin cadastra em Escritório um valor para o ano corrente, guardado como `Tenant.revenueGoal = { year, amountCents }` (um só; meta de outro ano não vale, 0 remove). O realizado é a soma das parcelas de receita não anulada com data dentro do ano (`installments.date`, a data efetiva do recebimento), o mesmo critério do "Recebido" do fluxo de caixa; despesas ficam fora. `GET /finance/revenue-goal` (exige `finance.view`) devolve meta, realizado, esperado linear até hoje e quanto falta por mês; `finance` lê a meta pelo `office.service` (`finance` → `identity`). O Dashboard mostra o painel no topo, do ano até hoje, fora do período `?months=`. Em Serviços, cada pessoa liga a linha curta da meta pelo menu "…" (preferência `revenueGoalOnCases`, desligada por padrão).
- **Reason**: pedido da perita (2026-11-22), que escolheu receita recebida bruta, ritmo no Dashboard e a escolha por pessoa em Serviços. Uma meta só, sem histórico, porque nada lê metas passadas.
- **Trade-off**: na virada do ano o campo volta vazio até o admin cadastrar a nova meta; o painel da meta não segue o período da página.
- **Scope**: `packages/db/src/models/{tenant,user}.model.ts`, `packages/contracts/src/schemas/document.schema.ts`, `apps/api/src/modules/identity/{office,preferences}.*`, `apps/api/src/modules/finance/transaction.*`, `apps/web/src/routes/_private/{_admin/office,dashboard,expert-cases}/`, `apps/web/src/query/{transaction,preferences}.ts`.
- **Date**: 2026-11-22
- **Status**: superseded in part by AD-259

### AD-259
- **Decision**: Metas por ano, gráfico próprio no Dashboard e só "? Dados da meta" em Serviços. O escritório guarda uma meta por ano (`Tenant.revenueGoals: [{ year, amountCents }]`); em Escritório a lista de metas tem Nova meta, Editar e Remover, com o ano escolhido de cinco anos atrás a cinco à frente. `PUT /tenant/office/revenue-goal` recebe `{ year, amountCents }` (0 remove aquele ano). `GET /finance/revenue-goal?year=` devolve também o recebido de cada mês (`byMonth`) e os anos com meta (`years`); ano passado espera a meta toda e não tem "por mês", ano futuro espera zero. No Dashboard o painel vira um gráfico: área verde com o recebido acumulado até o mês atual e linha tracejada com a meta distribuída no ano, com meta, recebido, % atingido, quanto falta e o ritmo em texto, e um seletor de ano (`?year=`) quando há mais de um. Em Serviços a linha vira só "? Dados da meta" sublinhado, com os números no tooltip. Supersede, da AD-258, a meta única do ano corrente e o painel em faixa de números.
- **Reason**: conferência da perita na tela (2026-11-22): o painel em faixa ficava embolado com os KPIs logo abaixo, a linha em Serviços ocupava demais e ela quer cadastrar metas de outros anos.
- **Trade-off**: o painel da meta segue fora do período `?months=` da página; o ano da meta vai na URL à parte.
- **Scope**: `packages/db/src/models/tenant.model.ts`, `packages/contracts/src/schemas/document.schema.ts`, `apps/api/src/modules/identity/office.*`, `apps/api/src/modules/finance/transaction.*`, `apps/web/src/routes/_private/{_admin/office,dashboard,expert-cases}/`.
- **Date**: 2026-11-22
- **Status**: active

### AD-260
- **Decision**: O ritmo da meta é a média mensal da meta (meta ÷ 12) vezes os meses já vividos do ano, contando o atual (ano passado: a meta toda; ano futuro: zero); sai o ritmo linear por dias da AD-258. Uma barra horizontal (`apps/web/src/components/goal-progress.tsx`) mostra a meta: trilho em degradê vermelho → amarelo → verde, preenchimento com o recebido na cor do ritmo (verde no ritmo ou acima, amarelo a partir de 75% do esperado, vermelho abaixo) e um traço no esperado até agora. A barra fica no painel da meta do Dashboard e no tooltip de "? Dados da meta" em Serviços. No Dashboard o painel da meta só aparece com meta e vem depois do Fluxo de caixa; em Serviços a meta fica à esquerda da linha da OS. A Entrada de serviços passa a ter área translúcida como os demais gráficos.
- **Reason**: conferência da perita na tela (2026-11-22).
- **Trade-off**: sem meta, o admin não vê mais o convite no Dashboard; a meta se cadastra só em Escritório.
- **Scope**: `apps/api/src/modules/finance/transaction.service.ts`, `apps/web/src/components/goal-progress.tsx`, `apps/web/src/routes/_private/{dashboard,expert-cases}/`.
- **Date**: 2026-11-22
- **Status**: superseded in part by AD-261

### AD-261
- **Decision**: No Dashboard a barra da meta fica na vertical, grossa, à direita do gráfico da meta (mesma altura), enchendo de baixo para cima, com o % atingido em cima e o ritmo embaixo; a barra horizontal fica só no tooltip de Serviços (`GoalProgress orientation`). Supersede, da AD-260, a barra horizontal acima do gráfico.
- **Reason**: pedido da perita na conferência (2026-11-22).
- **Trade-off**: o gráfico perde a largura da barra (cerca de 6rem).
- **Scope**: `apps/web/src/components/goal-progress.tsx`, `apps/web/src/routes/_private/dashboard/@components/revenue-goal-chart.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-262
- **Decision**: O indicador da OS na lista de Serviços mostra só a próxima OS, em rótulo (`ItemDescription`) e número (`ItemTitle`); a última OS usada abre no tooltip do ícone "?" ao lado (`GET /expert-cases/service-order/preview` segue devolvendo as duas). Sem sequência configurada, não aparece indicador. Supersede, da AD-190 (3), a última OS como item visível da linha.
- **Reason**: pedido do usuário (2026-11-22): sabendo a próxima já se sabe a última; a última fica à mão no tooltip.
- **Trade-off**: escritório sem sequência de OS deixa de ver o último número digitado à mão.
- **Scope**: `apps/web/src/routes/_private/expert-cases/index.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-263
- **Decision**: `Notification` é a entidade única de tudo o que pede a atenção de alguém no escritório, com quatro tipos (`kind`): `deadline` (prazo: `pending`, `filed` com `filedDate`, `missed`, `canceled`), `alert` (lembrete com data: `pending`, `done`, `canceled`), `suggestion` (alteração proposta pela automação: `pending`, `accepted`, `rejected`, `superseded`, `expired`) e `notice` (aviso sem ação, sem status, lido por pessoa em `readBy`). Cada uma tem `module` (`expert_cases` ou `finance`) para a visibilidade (AD-137). Um schema Mongoose só; a forma por tipo é uma união discriminada em Zod em `@ethica/contracts` (`validNotificationStatus` generaliza o `validDeadlineStatus`; `invalid_notification_status` substitui `invalid_deadline_status`). O `Deadline` deixa de existir (model, módulo `case/deadline.*`, rotas `/expert-cases/deadlines` e `/expert-cases/:id/deadlines`, página `/deadlines`), trocado num commit só, sem shim; o módulo novo é `notifications` (rotas `/notifications`) e a página é a Central de notificações (`/notifications`). O campo de entrada `reportDeadline` vira `reportDueDate` e o `nextDeadline` da lista vira `nextDue`. Sem migração de dados (o sistema não foi lançado): a collection `deadlines` fica órfã, sem código que a apague, e os seeds são refeitos. Continuam valendo as regras de tela da AD-189 e da AD-190 (criticidade, Adiar, Concluir, títulos aprovados, a entrega do laudo nunca protocola alerta).
- **Reason**: escolha do usuário em 2026-11-22 (plano `automacao-datajud-notificacoes`, D1 e D8): chegar ao formato final antes do lançamento, para que prazos, lembretes, avisos e sugestões do Datajud tenham uma casa e um motor de entrega só. `canceled` é o que a sugestão de encerramento aplica (acordo, extinção) e também serve à mão.
- **Trade-off**: campos opcionais por tipo num schema só (a forma é garantida pelo Zod, não pelo Mongoose); prazos de dev gravados no `Deadline` somem da tela até o banco ser recriado.
- **Scope**: `packages/db/src/models/notification.model.ts`, `packages/contracts/src/schemas/notification.schema.ts`, `apps/api/src/modules/notifications/`, `apps/web/src/routes/_private/notifications/`, `apps/web/src/components/notification-*`. Supersede a AD-109 e a AD-189 na entidade (`Deadline` → `Notification`) e o glossário da AD-140 no termo "prazo `Deadline`"; detalhe em `.specs/features/central-notificacoes/design.md`.
- **Date**: 2026-11-22
- **Status**: active

### AD-264
- **Decision**: O prazo do laudo informado no cadastro do serviço passa a ser criado pelo evento novo `case:created` (`{ tenantId, caseId, delivery?: { title, dueDate, notes } }`), com subscriber em `notifications`; o `case` decide o título ("Entrega do laudo" ou "Entrega do serviço" no tipo próprio, AD-176). `case:deleted` passa a apagar também as notificações do serviço. O `case` não depende de `notifications`.
- **Reason**: com o prazo fora do `case`, criá-lo no mesmo service exigiria `case → notifications`, e `notifications → case` já existe (rótulo e validação do serviço): o grafo teria ciclo (AD-038).
- **Trade-off**: a resposta do cadastro volta antes do prazo existir (fire-and-forget, AD-039); um handler que falha só deixa log e o serviço fica sem o prazo do laudo.
- **Scope**: `apps/api/src/events/`, `apps/api/src/modules/{case,notifications}/`. Supersede, na AD-109, "o prazo do laudo é criado na mesma chamada do service, sem evento".
- **Date**: 2026-11-22
- **Status**: active

### AD-265
- **Decision**: As leituras de `Notification` que o `case` precisa (próximo prazo pendente por serviço na lista, serviços com entrega no período, números da faixa de vencidos e que vencem em 15 dias) são **funções de leitura em `packages/db`** (`notificationReads.ts`), no padrão de `groupStats` e `dailyTrend`, e não chamadas ao service de `notifications`. São leituras puras, sem regra de negócio nem escrita; o mesmo vale para as leituras do worker (rótulo do serviço, destinatários, escritório aberto).
- **Reason**: o `case` não pode depender de `notifications` (AD-264), e o worker não importa services do api (plano do worker, D1). Pedir esses números à tela em outra chamada mudaria a lista de serviços sem ganho para quem usa.
- **Trade-off**: exceção controlada à regra "dado de outro domínio só pelo service dono" (AD-038): o teste de fronteira não pega leitura por função do `@ethica/db`, então a regra "só leitura" fica no código e na revisão.
- **Scope**: `packages/db/src/notificationReads.ts`, `apps/api/src/modules/case/case.{service,repository}.ts`, `apps/worker`.
- **Date**: 2026-11-22
- **Status**: active

### AD-266
- **Decision**: Em `CALENDAR_ENTRY_SOURCES`, a origem `deadline` vira `notification`; o tipo do item na agenda continua `deadline` (prazo e alerta), e `canceled` vira item cancelado. O preenchimento inicial (`backfillCalendarEntries`) lê `Notification` de tipo `deadline` e `alert`.
- **Reason**: a origem nomeia a collection que manda os itens (AD-169), que agora é `Notification`.
- **Trade-off**: itens de agenda gravados com a origem `deadline` ficam órfãos no banco de dev até ele ser recriado.
- **Scope**: `packages/contracts/src/schemas/calendar-entry.schema.ts`, `packages/db/src/models/calendar-entry.model.ts`, `apps/api/src/modules/agenda/`. Ajusta a AD-169 na origem.
- **Date**: 2026-11-22
- **Status**: active

### AD-267
- **Decision**: Rotinas de fundo saem do processo da API para o **`apps/worker`**, serviço com deploy próprio que fala com o BFF **só pelo banco**: lembretes e entrega de notificações (consolidado de e-mail de hora em hora a partir das 07:00, e-mail imediato do que é `critical`, aviso de vencimento financeiro) e, no módulo premium, o acompanhamento no Datajud. A fila é a collection `WorkerJob` (claim atômico com `findOneAndUpdate`, lease, prioridade, retry com backoff, `dedupeKey` única por janela do agendador), o nome geral do `DatajudJob` do plano do worker. A trava de entrega é `NotificationDelivery` (`{User, channel, key}` único). O e-mail vira `packages/mail`, usado pelo api (e-mails imediatos de acesso, convite, aviso às partes) e pelo worker. Cada serviço cria só os índices dos models que possui (`apiModels`, `workerModels`). O worker só insere `notice` e `suggestion` e só muda `suggestion` de `pending` para `superseded`/`expired`, num arquivo só, travado por teste estrutural.
- **Reason**: escolha do usuário em 2026-11-22 (plano `automacao-datajud-notificacoes`, D4 e D7, e plano do worker, D1, D3, D4 e D6): o `EventEmitter` do BFF (AD-039) não tem retry nem sobrevive a restart, e consulta ao Datajud leva de 20 a 50 s.
- **Trade-off**: um serviço a mais para operar (Railway, healthcheck, usuário próprio no Atlas); a comunicação pelo banco tem cerca de 1 s de atraso no polling.
- **Scope**: `apps/worker`, `packages/mail`, `packages/db` (`WorkerJob`, `WorkerHeartbeat`, `NotificationDelivery`, `syncIndexes`), `apps/api/src/server.ts`. Supersede a AD-147 no local da varredura (do processo da API para o worker; a trava por envio continua) e corrige o escopo de `avisos-notificacoes`: a Central no app e o serviço de jobs separado passam a fazer parte (feature absorvida por `central-notificacoes`).
- **Date**: 2026-11-22
- **Status**: active

### AD-268
- **Decision**: A automação do Datajud só **sugere**: toda mudança em serviço, financeiro ou prazo nasce como `Notification` `suggestion` `pending` e só é aplicada quando uma pessoa com permissão de alterar o alvo (`expert_cases` `update` ou `finance` `update`, conferida no BFF e na tela) aprova. A aplicação é do BFF (`POST /notifications/:id/accept`), pelo service dono do dado (`caseService.updateCase`/`addMovement`, `transactionService.addInstallment`/`createTransaction`, `notificationService` para cancelar prazos), com as validações e os eventos da edição manual. O worker nunca aplica. Invariantes: linha de base por serviço sem gerar nada; revalidação na aprovação (`superseded` ou 409 `suggestion_outdated`); update condicional `pending` → `accepted` antes de aplicar, que volta a `pending` se o service falhar; rejeição com motivo; trilha no diário de bordo.
- **Reason**: escolha do usuário em 2026-11-22 ("o Datajud nunca escreve no serviço, no financeiro nem nos prazos"): o Datajud tem defasagem, códigos que variam por tribunal e não informa valor nem beneficiário.
- **Trade-off**: cada sugestão custa um clique; uma sugestão esquecida não muda nada.
- **Scope**: `apps/api/src/modules/notifications/`, `apps/worker`, `packages/contracts/src/schemas/automation-rules.ts`.
- **Date**: 2026-11-22
- **Status**: active

### AD-269
- **Decision**: O status do honorário continua derivado das parcelas (AD-111); não existe estado "aprovado". Homologação, liberação ou "aprovado" de valores no tribunal geram só o aviso "Pagamento em andamento no tribunal". O **único** gatilho de sugestão de pagamento é a expedição de alvará; na aprovação a pessoa escolhe o lançamento de receita em aberto e confirma valor (preenchido com o saldo), data (a do movimento) e conta, e a sugestão avisa que o alvará pode ser de outra parte. A regra do alvará só é ligada com o gatilho confirmado pelo usuário: no Datajud (TRT24, 2026-11-22) o alvará é o movimento 60 "Expedição de documento" com o complemento `tipo_de_documento` 73 "Alvará", sem distinção de "eletrônico automatizado", e um mesmo dia tem vários alvarás (um por beneficiário), então a sugestão é uma por serviço e dia.
- **Reason**: escolha do usuário em 2026-11-22 (plano, D3): o Datajud não diz valor, data de crédito nem beneficiário.
- **Trade-off**: pagamento por RPV ou precatório sem alvará não é sugerido; a pessoa lança à mão.
- **Scope**: `packages/contracts/src/schemas/automation-rules.ts`, `apps/api/src/modules/notifications/`, `apps/worker`.
- **Date**: 2026-11-22
- **Status**: active (gatilho só do alvará ampliado pela AD-274)

### AD-270
- **Decision**: A **Automação Datajud** é um módulo premium cobrado à parte, numa **segunda assinatura** no Asaas, separada da do plano: `Tenant.automationUntil` (instante, estendido pelo webhook com `$max`, como o `accessUntil` da AD-230) e `Tenant.billing.automationSubscriptionId`; o webhook distingue pela `externalReference` (`automation_monthly`). Inclui o acompanhamento no tribunal, a linha do tempo, os avisos de movimentação e as sugestões. A Central de notificações, os prazos e alertas, os lembretes de prazo e de vencimento financeiro e o push são do plano base. Ao vencer: o acompanhamento para, as sugestões pendentes viram `expired` e a linha do tempo fica até a última atualização; reativar refaz a linha de base. Rotas do módulo respondem 403 `automation_required` sem ele. O preço é do usuário.
- **Reason**: escolha do usuário em 2026-11-22 (plano, D2 e D6).
- **Trade-off**: duas cobranças por escritório no Asaas; o cancelamento do módulo, como o do plano, é pelo suporte.
- **Scope**: `packages/db/src/models/tenant.model.ts`, `packages/contracts/src/schemas/billing.schema.ts`, `apps/api/src/modules/identity/billing.*`, `apps/api/src/middlewares/`, `apps/web/src/routes/_public/billing/`. Supersede, só para o módulo, a regra "uma assinatura viva por escritório" (CHK-08, AD-230).
- **Date**: 2026-11-22
- **Status**: active (segunda assinatura superseded by AD-275: o premium é um plano da mesma assinatura)

### AD-271
- **Decision**: O Datajud volta à pauta como base do módulo premium. As collections com dado público do CNJ (`CourtProcess`, igual para todo escritório) ficam **fora do `tenantScoped`**, sem nenhum dado de escritório; o vínculo com o escritório fica sempre do lado dele (`CaseCourtSync`, `Notification`). Processo com `nivelSigilo > 0` nunca é gravado nem logado. A chave do Datajud passa a ser só do worker quando o cliente sair do api (plano do worker, seção 6).
- **Reason**: escolha do usuário em 2026-11-22; guardar por escritório multiplicaria chamadas e cópias (plano do worker, D7).
- **Trade-off**: exceção à regra de todo filtro passar por `tenantScoped` (AD-010), válida só para essas collections.
- **Scope**: `packages/db/src/models/court-process.model.ts`, `apps/worker/src/datajud/`. Supersede, na AD-145, "a validação do Datajud com a chave real fica para depois".
- **Date**: 2026-11-22
- **Status**: active

### AD-272
- **Decision**: Detalhes da virada `Deadline` → `Notification` (Fase 1 de `central-notificacoes`), resolvidos na implementação: (1) o detalhe do serviço lê `GET /notifications?caseId=…` (todas as do serviço, sem situação padrão) no lugar de `GET /expert-cases/:id/deadlines`; sem `caseId` a situação padrão é `pending`; (2) criar, alterar e excluir prazo ou alerta continuam exigindo `expert_cases` `update`, como dentro do serviço (o design citava `create`/`delete`); (3) no diário de bordo, `/notifications` fica no módulo Serviços com o recurso `notifications`; (4) o PDF "Cronograma de prazos" continua em `GET /documents/deadlines` (nomeia o relatório, não a entidade); (5) a preferência `deadlineReminderEmail` e o aviso diário no processo da API ficam até a Fase 2; (6) "Marcar como cancelado" no diálogo do prazo ou alerta pendente; o menu, o início e o título da página passam a "Notificações".
- **Reason**: manter o comportamento de hoje onde o plano não decidia, com o menor número de conceitos novos.
- **Trade-off**: o detalhe do serviço pede até 100 notificações por página (`limit=100`).
- **Scope**: `apps/api/src/modules/notifications/`, `apps/api/src/middlewares/activityLog.middleware.ts`, `apps/web/src/query/notification.ts`, `apps/web/src/components/notification-dialog.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-273
- **Decision**: Detalhes da Fase 2 de `central-notificacoes` (worker e entrega): (1) o e-mail do dia é **um por pessoa** (`Avisos do Ethica — DD/MM/AAAA`), com os prazos e alertas de 15 dias, hoje e ontem para quem vê Serviços e os lançamentos abertos atrasados, de hoje e de daqui a 7 dias para quem vê o Financeiro, cada parte conforme a preferência; mostra o estado atual (o atrasado volta todo dia até ser pago) e não depende dos avisos do sino; (2) quem recebe passa a seguir a permissão de ver o módulo (D5) além do papel da AD-110: só muda para quem tem matriz sem `expert_cases` `view`; (3) o aviso `finance_due` é um por lançamento e faixa (`dedupeKey`) e vive 30 dias; o worker não o edita quando o lançamento é pago (o e-mail do dia já mostra o estado atual); (4) a preferência vira a matriz `preferences.notifications` (prazos, financeiro, tribunal, sugestões × e-mail, push), lida com "ausente = ligado"; `deadlineReminderEmail: false` vira `deadlines.email: false` na subida da API (`migrateUsers`); a tela mostra só a coluna e-mail de prazos e financeiro até o push (Fase 6) e a automação; (5) a trava de entrega é inserida antes do envio e apagada quando o envio falha; uma trava sem `sentAt` com mais de 10 minutos é retomada; (6) `email_immediate` existe com o texto do `finance_due`, sem produtor até a Fase 6; (7) o sino fica no topo do menu lateral, com o contador a cada minuto, e abre a aba Avisos da Central; ler um aviso não entra no diário de bordo; (8) a fila se chama `WorkerJob` e roda com concorrência 1 por padrão.
- **Reason**: o que o plano deixava em aberto, resolvido com o menor número de conceitos e mantendo o e-mail de prazos de hoje.
- **Trade-off**: o e-mail mudou de assunto e passou a juntar financeiro; até o serviço do worker existir na Railway, ninguém recebe o e-mail do dia (a API não manda mais).
- **Scope**: `apps/worker/`, `packages/mail/`, `packages/db/src/{workerReads.ts,models/worker-job.model.ts,models/worker-heartbeat.model.ts,models/notification-delivery.model.ts,models/user.model.ts}`, `apps/api/src/modules/{notifications,identity}/`, `apps/web/src/routes/_private/{notifications,account}/`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-274
- **Decision**: Gatilhos de pagamento da Automação Datajud pela Tabela Processual Unificada do CNJ (estudo em `.specs/features/automacao-datajud/context.md`). **Intenção** (aviso "Pagamento em andamento no tribunal"): 12548 "Expedição de alvará de levantamento" (o juiz determina) e a requisição de pagamento 12165, 12173 (RPV), 12166 (precatório), 12175 ("Preparada para Envio"). **Dinheiro disponível** (sugestão "Registrar recebimento", com valor, data e conta confirmados pela pessoa): 60 "Expedição de documento" com o complemento `tipo_de_documento` 73 "Alvará", 12176 "Paga" (RPV) e 12169 "Paga" (precatório). O crédito na conta do perito não aparece no Datajud; só a pessoa confirma. "Alvará eletrônico automatizado" não tem código próprio: é texto do PJe que não chega ao Datajud. Sugestão uma por serviço e dia, avisando que pode ser de outra parte.
- **Reason**: pedido do usuário em 2026-11-22 ("estudar qual status indica só a liberação e qual o pagamento feito"); confirmado na TPU oficial e em processos reais do TRT24 e do TRF3. A RPV paga é como a União paga o perito na justiça gratuita.
- **Trade-off**: "Paga" e o alvará valem para qualquer beneficiário do processo; a pessoa decide se é dela.
- **Scope**: `packages/contracts/src/schemas/automation-rules.ts` (Fase 6), `.specs/features/automacao-datajud/`. Amplia a AD-269: o gatilho deixa de ser só o alvará e inclui a RPV ou o precatório pagos; a regra continua só sugerindo (AD-268).
- **Date**: 2026-11-22
- **Status**: active

### AD-275
- **Decision**: Preço do módulo premium pelo usuário em 2026-11-22: plano base R$ 60 por mês, plano com a Automação Datajud R$ 80 por mês. Lido como **um plano a mais** na mesma assinatura (quem assina o de R$ 80 tem `automationUntil` junto com o `accessUntil`), não como uma segunda assinatura de R$ 20. A confirmar com o usuário: essa leitura e o anual do premium (proposta: R$ 816, 12 × 80 com 15% de desconto, como o anual de R$ 612).
- **Reason**: a frase do usuário ("plano base 60, o com mais serviços 80") descreve dois planos, e um plano a mais mantém uma assinatura viva por escritório (CHK-08), com menos conceitos que a segunda assinatura da AD-270.
- **Trade-off**: trocar de plano no meio do mês passa pelo suporte, como hoje (AD-230).
- **Scope**: `packages/contracts/src/schemas/billing.schema.ts`, `apps/api/src/modules/identity/billing.*`, `apps/web/src/routes/_public/billing/`. Se confirmado, supersede da AD-270 a segunda assinatura.
- **Date**: 2026-11-22
- **Status**: active (confirmado pelo usuário em 2026-11-22, com o anual de R$ 816)

### AD-276
- **Decision**: Detalhes da Fase 3 (módulo premium): (1) planos `automation_monthly` (R$ 80) e `automation_yearly` (R$ 816) entram em `BILLING_PLANS` e em `SUBSCRIPTION_PLANS`; assinar um troca a assinatura viva (CHK-08) e cada pagamento confirmado estende `accessUntil` e `automationUntil` juntos, com o mesmo `$max`; estorno e chargeback tiram os dois; (2) a sessão leva `tenant.automationUntil` e a regra única é `hasAutomation` (`packages/contracts/src/schemas/billing.schema.ts`), usada no web; (3) a tela de planos ganha o modo `/billing?upgrade=true`, que só mostra os dois planos com Automação, tem "Voltar" no lugar de "Sair" e volta ao app quando o módulo é liberado; a oferta fica na aba Avisos da Central, com "Ver planos" só para o admin; (4) faltando 7 dias para o módulo vencer, a varredura cria o aviso `automation_expiring` (`critical`, módulo `finance`) e põe na fila o e-mail na hora; (5) `requireAutomation` (403 `automation_required`) entra na Fase 4, com as primeiras rotas do módulo, e a expiração das sugestões na Fase 5, com as sugestões.
- **Reason**: plano confirmado pelo usuário (AD-275); o resto, o mínimo que deixa assinar, liberar e avisar.
- **Trade-off**: o aviso de vencimento vai a quem vê o Financeiro, não só ao admin (a notificação não tem módulo próprio de administração).
- **Scope**: `packages/contracts/src/schemas/{billing,notification}.schema.ts`, `packages/db/src/{models/tenant.model.ts,workerReads.ts}`, `apps/api/src/modules/identity/{billing,auth}.*`, `apps/worker/src/{jobs/reminders-sweep.ts,jobs/email-immediate.ts,queue/notification-writes.ts}`, `apps/web/src/routes/_public/billing/`, `apps/web/src/routes/_private/notifications/@components/automation-offer.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-277
- **Decision**: Acompanhamento no tribunal (Fase 4 de `automacao-datajud`): (1) só perícias trabalhistas (TRT) e federais (TRF) por enquanto (`TRACKED_COURT_TYPES`), porque os TJ recusaram toda consulta em 2026-11-22; os cíveis entram quando houver fixture de TJ; (2) uma vez por dia, a partir das 03:00, `court_refresh` agrupa por tribunal os serviços de escritórios com o módulo (número CNJ válido, papel judicial, serviço não encerrado) e enfileira lotes de até 50 números; `court_refresh_batch` consulta por `terms` em `numeroProcesso`, grava `CourtProcess` (um por tribunal, número e grau) e compara com `CaseCourtSync`: a primeira vez só grava a linha de base, depois cada movimento novo entra num aviso `court_movement` por serviço e dia (180 dias); (3) 429, 5xx, timeout e `_shards.failed` voltam para a fila com espera (a fila já tem backoff); processo sigiloso é descartado; a chave do Datajud é do worker e sem ela o acompanhamento fica desligado; (4) no BFF, o módulo `automation` lê `CourtProcess` e `CaseCourtSync` (só leitura) e toda rota passa por `requireAutomation` (403 `automation_required`); a seção "No tribunal" do serviço mostra os 30 movimentos mais novos e, sem o módulo, a oferta; (5) `courtUnitFromNumber` e `formatCnjNumber` foram para `@ethica/contracts`, e os fixtures do Datajud para `apps/worker/src/datajud/fixtures/`.
- **Reason**: escolha do usuário em 2026-11-22 ("sim, comece" só com TRT e TRF); o resto segue o plano (seções 3, 5, 6 e 9) e o plano do worker (seção 6), com o mínimo que já rodou contra o Datajud real.
- **Trade-off**: sem o circuit breaker por tribunal nem o rate limit por concorrência do plano do worker (só um intervalo mínimo entre consultas); a defasagem do Datajud (T+1 a T+7) chega igual ao aviso.
- **Scope**: `packages/contracts/src/schemas/court-process.schema.ts`, `packages/db/src/models/{court-process,case-court-sync}.model.ts`, `packages/db/src/workerReads.ts`, `apps/worker/src/{datajud,jobs/court-refresh.ts}`, `apps/api/src/modules/automation/`, `apps/web/src/routes/_private/expert-cases/details/@components/case-court.tsx`, `apps/web/src/components/automation-offer.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-278
- **Decision**: Sugestões de serviço (Fase 5 de `automacao-datajud`): (1) regras em `packages/contracts/src/schemas/automation-rules.ts` com os códigos da TPU — suspensão (272, 898, 14973, 14975, 14984, 14985) → situação Suspenso; fim da suspensão (12066) → Ativo; acordo homologado (466, 14099) → fase Acordo (na assistência, a fase de acordo dela); desistência e extinção sem mérito (463, 454, 458, 459, 461, 473) → Desistência, só na perícia; sentença (219, 220, 221) → a fase de prova encerrada, só na perícia; (2) `proposalFits` é a regra única de "ainda cabe": já está assim → `superseded`; serviço encerrado, fase da outra atuação ou fase anterior à atual → não cabe (nunca volta a fase, menos para uma fase de perda que encerra); (3) o worker cria a sugestão no lote do dia, depois da linha de base, a mais recente por regra e só se ela cabe, e uma vez por dia expira as de escritório sem o módulo e supera as que não cabem mais; (4) aprovar exige o módulo e `expert_cases` `update`, faz o update condicional `pending` → `accepted`, aplica por `caseService.updateCase` e volta para `pending` se o service recusar; encerrar o serviço supera as outras pendentes dele; rejeitar aceita um motivo opcional (a tela ainda não pede); (5) a aba "Para aprovar" da Central (só com o módulo) e a seção "No tribunal" do serviço mostram as pendentes, com o movimento que justifica e a mudança proposta.
- **Reason**: plano, seções 4 e 5, com o que foi confirmado na TPU do CNJ.
- **Trade-off**: "Encerramento da instrução" e "Arquivamento" não viram sugestão (o primeiro sem código confiável, o segundo é só aviso, seção 12); a sentença não volta a fase de quem já está adiante.
- **Scope**: `packages/contracts/src/schemas/automation-rules.ts`, `packages/db/src/{models/notification.model.ts,workerReads.ts}`, `apps/worker/src/jobs/{court-refresh,suggestions-expire}.ts`, `apps/api/src/modules/notifications/`, `apps/web/src/components/suggestions-list.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-279
- **Decision**: Sugestões financeiras e de prazos (Fase 6 de `automacao-datajud`): (1) intenção de pagamento (12548, 12165, 12173, 12166, 12175) gera o aviso `payment_in_progress` (Financeiro), um por serviço e dia; dinheiro disponível (60 + complemento 73, 12176, 12169) gera a sugestão `transaction_installment` (Financeiro, `critical`, e-mail na hora), uma por serviço e dia, com a data do movimento; (2) aprovar o recebimento exige `finance` `update`, o honorário em aberto do serviço e o valor, a data e a conta confirmados (o formulário vem com o saldo e a data do movimento) e aplica por `transactionService.addInstallment` — `parcel_exceeds_balance` continua valendo e devolve a sugestão para pendente; sem honorário em aberto, a tela manda lançar no Financeiro (não cria a receita, ao contrário do plano); (3) aceitar um acordo ou desistência que encerra o serviço supera as outras sugestões de situação e fase dele (não as de pagamento, que podem vir depois) e, com prazos ou alertas pendentes, cria a sugestão `notifications_cancel`; aprovar cancela cada um pelo `notificationService` (a agenda acompanha); (4) a suspensão aceita como sugestão cria também o aviso `deadlines_review`; (5) a permissão de decidir segue o módulo da sugestão (`proposalModule`), conferida no BFF e na tela, e a lista de sugestões filtra pelos módulos que a pessoa vê (D5).
- **Reason**: plano, seções 4 e 5 e D3, com os gatilhos da AD-274 confirmados por fixture do TRT24 e do TRF3.
- **Trade-off**: o alvará e a RPV paga valem para qualquer beneficiário; a pessoa decide se é dela. Criar a receita junto com a parcela ficou de fora (menos um caminho).
- **Scope**: `packages/contracts/src/schemas/{automation-rules,notification}.schema.ts`, `apps/worker/src/{jobs/court-refresh.ts,jobs/email-immediate.ts,queue/notification-writes.ts}`, `apps/api/src/modules/{notifications,finance}/`, `apps/web/src/components/{suggestions-list,suggestion-receipt-dialog}.tsx`.
- **Date**: 2026-11-22
- **Status**: active

### AD-280
- **Decision**: Push e métricas (fim da Fase 6): (1) Web Push com chaves VAPID: a API dá a chave pública (`GET /me/push`) e grava ou apaga a inscrição do aparelho (`PushSubscription`, dono `identity`, uma por endpoint; outra conta no mesmo navegador a assume); sair do sistema apaga a do aparelho; o worker manda o push junto com o resumo do dia, só com contagens ("Hoje: 2 prazos e alertas e 1 lançamento.") e nunca valor nem nome de parte, com a trava `NotificationDelivery` no canal `push`, e apaga a inscrição que o serviço de push responde como inexistente (404/410); sem as chaves, o push fica desligado e a Conta não oferece; (2) a Conta ganha "Receber notificações neste aparelho" (só onde o navegador suporta e o service worker roda, no build de produção) e respeita a coluna push da matriz de preferências; (3) a métrica `automation_suggestions_decided_total{rule,decision}` conta aceitas, rejeitadas e superadas por regra, com painel em `ops/grafana/api-dashboard.json`.
- **Reason**: AVS-03 (`avisos-notificacoes`, absorvida) e plano, Fase 6.
- **Trade-off**: o push só chega com o app instalado no iPhone (iOS 16.4+); só o resumo do dia vai por push (o e-mail na hora continua só por e-mail).
- **Scope**: `packages/db/src/models/push-subscription.model.ts`, `packages/contracts/src/schemas/notification.schema.ts`, `apps/api/src/modules/identity/push.*`, `apps/api/src/metrics/automation.metric.ts`, `apps/worker/src/{push.ts,jobs/email-digest.ts}`, `apps/web/public/sw.js`, `apps/web/src/lib/helpers/push.helper.ts`, `apps/web/src/routes/_private/account/@components/account-notifications.tsx`, `ops/grafana/api-dashboard.json`.
- **Date**: 2026-11-22
- **Status**: active

### AD-281
- **Decision**: A Prospecção sai inteira e o item de menu vira a página **Automação Datajud** (`/automation`). (1) Divisão das fontes: o **Datajud** é inteligência e automação sobre os processos que o escritório já tem (acompanhar, avisar e sugerir, AD-268 a AD-280); a descoberta de processos novos (nomeações) virá do **DJEN**, construída do zero depois, com a caixa de nomeações própria. (2) Saem num commit só, sem shim: a busca no Datajud pela API (`providers/datajudClient.ts`, `DATAJUD_API_KEY` e `DATAJUD_BASE_URL` no `env.config` da API, o limitador da busca), o módulo `prospecting` (rotas, `Opportunity`, conversão em serviço, CSV de oportunidades na exportação ZIP), o campo `Opportunity` do serviço, `prospecting` na matriz de permissões e no diário de bordo, a ação `convert` do diário e as chaves de erro só dela. A chave do Datajud fica só no worker. (3) A página nova mostra, com o módulo, as sugestões pendentes (link para a aba Para aprovar da Central), os processos acompanhados (`GET /automation/cases`: `CaseCourtSync` do escritório com o rótulo do serviço, tribunal e última consulta; `requireAutomation` e `expert_cases` `view`) e as regras em texto da perita a partir de `AUTOMATION_RULES` e das regras de pagamento; sem o módulo, a oferta. Ver a página segue `expert_cases` `view`. Supersede a AD-105.
- **Reason**: decisão do usuário em 2026-11-22 (plano `.specs/features/automacao-datajud/plans/2026-11-22-pagina-automacao-fim-prospeccao.md`): a busca manual no Datajud não acha nomeações (o Datajud não traz o perito), e o MVP não tem usuários reais na Prospecção, como na troca do `Deadline` (AD-263).
- **Trade-off**: até o DJEN, o Ethica não descobre processo novo; os dados de produção da Prospecção são apagados à mão depois do deploy, com cópia e confirmação do usuário (feito em 2026-11-22: só havia a collection vazia e um convite).
- **Scope**: `apps/api/src/modules/automation/`, `apps/web/src/routes/_private/automation/`, `apps/web/src/routes/_private/@consts/{home-sections,tour-steps}.ts`, `packages/contracts/src/schemas/{court-process,permission,activityLog}.schema.ts`, `packages/db/src/models/case.model.ts`, `tests/structural/module-boundary.structural.test.ts`.
- **Date**: 2026-11-22
- **Status**: active (link para a aba Para aprovar superseded by AD-282)

### AD-282
- **Decision**: Notificações viram **um processo só**: toda `Notification` (prazo, alerta, sugestão, aviso — AD-263) está **aberta** enquanto pede alguém (prazo, alerta ou sugestão `pending`; aviso que a pessoa não leu) e **resolvida** depois que alguém agiu; cada uma tem **uma data** (vencimento; dia do movimento no tribunal da sugestão; dia em que o aviso nasceu). (1) A API tem uma leitura só, `GET /notifications?state=open|resolved&kind&caseId&page&limit`, que devolve o mesmo `NotificationRecord` (`@ethica/contracts`) para os quatro tipos, sempre pelos módulos que a pessoa pode ver (D5, também para prazo e alerta, que são de `expert_cases`); abertas pela data da mais antiga (o atrasado no topo, as sugestões na ordem do tribunal, AD-268), resolvidas da mais recente; com `caseId` e sem estado, todas do serviço. (2) Um contador só, `GET /notifications/count`: abertas que já chegaram ao dia (prazo ou alerta vencido ou de hoje, sugestão pendente, aviso não lido). (3) Saem `GET /notifications/notices`, `/unread-count` e `/suggestions`; as escritas não mudam (PATCH e DELETE só de prazo e alerta; aprovar e rejeitar seguem a AD-268; lido continua por pessoa; "Marcar todos como lidos" continua). (4) Na tela, uma lista só com Abertas/Resolvidas e os Filtros Tipo e Período da barra do `DataTable` (`kind` repetível, `from`/`to` na API) (saem as abas Prazos e Alertas/Avisos/Para aprovar e as cinco abas de situação; a situação exata fica no selo da linha); a linha do prazo ou alerta abre o diálogo de sempre, a sugestão tem Aprovar/Rejeitar e o aviso Marcar como lido na própria linha. (5) O item "Avisos" do menu sai; o número vai para Notificações, que aparece no menu para todos (`access: 'everyone'`). Modelo e situações do banco não mudam. Supersede, da AD-193, as abas de situação de Prazos e Alertas e, da AD-281, o link para a aba Para aprovar.
- **Reason**: pedido do usuário (2026-11-23): página sem aba dentro de aba, back-end simplificado num módulo só, um processo único e não um agrupamento de coisas divergentes.
- **Trade-off**: a busca por uma situação exata (só os perdidos, por exemplo) deixa de existir na tela; resolvidas mistura tipos. O contador do menu passa a contar prazos vencidos, não só avisos.
- **Scope**: `packages/contracts/src/schemas/notification.schema.ts`, `apps/api/src/modules/notifications/`, `apps/web/src/query/notification.ts`, `apps/web/src/routes/_private/notifications/`, `apps/web/src/components/{notification-labels,suggestions-list,suggestion-receipt-dialog}.ts*`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `apps/web/src/routes/_private/automation/index.tsx`. Spec: `.specs/features/notificacoes-processo-unico/`.
- **Date**: 2026-11-23
- **Status**: active

### AD-283
- **Decision**: Endurecimento achado por testes de falha (2026-11-23). (1) `calendarDateSchema` (`@ethica/contracts`) aceita só dia que existe no calendário: `2026-02-30` e `2026-13-45` param na borda com 400, em todo o sistema (prazo, lançamento, parcela, agenda). (2) Valor de lançamento e de parcela vai até R$ 1 bilhão (`amountCentsSchema`), para as somas continuarem exatas. (3) O honorário automático do serviço (`case:fixed_fees`, AD-111) ganha `dedupeKey` `case_fee:<caseId>` com índice único parcial `{Tenant, dedupeKey}`, como a `Notification`: duas mudanças do honorário ao mesmo tempo criam um lançamento só e a segunda só atualiza o valor (`createCaseFee` devolve `null` na chave repetida). Lançamentos antigos ficam sem a chave e continuam achados por `findFixedFee`.
- **Reason**: pedido do usuário de simular falhas no processo do Financeiro: três mudanças simultâneas do honorário criavam três receitas (a receber triplicado) e datas impossíveis eram gravadas.
- **Trade-off**: um escritório que já tenha honorário duplicado por essa corrida continua com ele até alguém anular o excedente; data impossível vinda de algum cliente antigo passa a receber 400.
- **Scope**: `packages/contracts/src/schemas/{date,transaction}.schema.ts`, `packages/db/src/models/transaction.model.ts`, `apps/api/src/modules/finance/transaction.{repository,service}.ts`, `apps/api/src/modules/finance/transaction.router.e2e.test.ts`.
- **Date**: 2026-11-23
- **Status**: active

### AD-284
- **Decision**: Padrão único das camadas do `apps/api`, travado no teste estrutural. (1) Controller é função exportada sem `try/catch`; quem precisa de provider o recebe antes (`(storage) => async (req, res) => …`); sem fábrica de controller nem wrapper de resposta. (2) "Não encontrado" é `CustomError('<chave>', 404)` lançado no service; somem as classes `XNotFoundError` e o mapeamento no controller. Única classe de erro de módulo e único `try/catch` de controller: `InspectionConflictError` (409 com a versão do servidor, AD-128). (3) Router sempre `createXRouter(deps)`, um por prefixo. (4) O convite de membro do escritório é da entidade `invite`. (5) Só repository importa model do `@ethica/db` por valor; repository importa só `@ethica/db`, schema e arquivo de apoio do módulo. (6) Arquivo de apoio é `<entidade>.<papel>.ts`, só funções puras. (7) Texto de PDF em `providers/pdf-text.ts`. (8) Arquivos em kebab-case.
- **Reason**: pedido do usuário de devolver o back-end a um padrão único (análise em `.specs/features/api-padrao-unico/plans/2026-11-23-api-padrao-unico.md`, decisões D1–D7 aceitas em 2026-11-23). O Express 5 já encaminha a rejeição de handler `async` ao `errorHandler` com o `status` do erro, então o `try/catch` + `next(e)` e a tradução de classe para 404 eram só repetição.
- **Trade-off**: "não encontrado" de outro módulo que o controller não mapeava passa de 500 para 404; o service conhece o status HTTP do erro, como já acontecia com a maioria dos erros (`CustomError`). Renomear arquivos mexe em muitos imports de uma vez.
- **Scope**: `apps/api/src/**`, `tests/structural/module-boundary.structural.test.ts`, `apps/api/CLAUDE.md`.
- **Date**: 2026-11-23
- **Status**: active

### AD-285
- **Decision**: Achados da validação local de 2026-11-23 (contas admin, operador restrito e um segundo escritório). (1) Honorário é dado do financeiro também na API: `proposedFeesCents` e `fixedFeesCents` saem das respostas de serviço (lista, detalhe, criar, editar, movimentação) para quem não tem `finance:view`, e gravá-los (como o pagamento no cadastro, AD-176) exige `finance:create` no cadastro e `finance:update` na edição — senão 403 `no_permission`. O formulário do serviço só mostra os campos a quem pode gravá-los. (2) Borda da API: rota inexistente responde 404 em JSON com a chave `not_found` (antes, a página HTML do Express), sem `X-Powered-By` e com `X-Content-Type-Options: nosniff` em toda resposta.
- **Reason**: a tela escondia os honorários de quem não vê o Financeiro, mas a API os devolvia a qualquer um com acesso a Serviços, e quem editava serviço podia fixar honorário e lançar receita sem permissão no Financeiro ("permissão checada só no web", proibida pelo `AGENTS.md`). A página HTML e o cabeçalho anunciavam o framework e fugiam do contrato de erro.
- **Trade-off**: quem edita serviço sem acesso ao Financeiro não registra mais o honorário fixado pelo juízo; isso passa a ser de quem tem o Financeiro.
- **Scope**: `apps/api/src/modules/case/case.controller.ts`, `apps/api/src/app.ts`, `apps/web/src/routes/_private/expert-cases/@components/case-form-fields.tsx`.
- **Date**: 2026-11-23
- **Status**: active

### AD-286
- **Decision**: Job da fila do worker pode ter o próprio limite de tentativas (`maxAttempts` no `WorkerJob`, padrão `MAX_ATTEMPTS` = 5). O lote do Datajud (`court_refresh_batch`) usa 12: com o backoff limitado a 30 minutos, ele segue tentando por algumas horas do mesmo dia em vez de desistir em cerca de 20 minutos. Refina o item (3) da AD-277.
- **Reason**: produção, 2026-11-23: o processo 0017068-93.2025.5.16.0008 (TRT16) estava acompanhado e o Datajud o devolve (84 movimentos), mas o único lote do dia levou 429 cinco vezes entre 06:00 e 06:20 UTC e terminou `failed`; a chave do dia (`court_refresh_batch:<dia>:<tribunal>:<n>`) impede nova tentativa até o dia seguinte, e sem resposta não nasce o `CaseCourtSync`, então o processo não aparece em "Processos acompanhados".
- **Trade-off**: um tribunal fora do ar ocupa a fila por mais tempo no dia (uma consulta a cada até 30 minutos); os outros jobs mantêm as 5 tentativas.
- **Scope**: `packages/db/src/models/worker-job.model.ts`, `apps/worker/src/queue/queue.ts`, `apps/worker/src/jobs/court-refresh.ts`.
- **Date**: 2026-11-23
- **Status**: active

### AD-287
- **Decision**: Antes de mudar a infra da consulta ao Datajud, o worker registra cada chamada: uma linha `datajud.request` com resultado (`rate_limited`, `timeout`, `partial`, `auth`, `network`…), tempo, nosso ritmo, cabeçalhos de limite, carga da fila do Elasticsearch lida do erro, tamanho do lote e encontrados/faltantes; métricas `datajud_requests_total` e `datajud_request_duration_seconds`; o IP público no início e em cada rodada; contexto do job (`dedupeKey`, tentativa, `retryAt`) na falha. Resposta com `timed_out` passa a voltar para a fila, como o shard recusado. A correção (espalhar no tempo, disjuntor, outro horário, outro IP, Lambda, serviço próprio) se decide depois dos logs, pelo plano `.specs/features/automacao-datajud/plans/2026-11-24-diagnostico-falhas-datajud.md`.
- **Reason**: o 429 se repete em vários tribunais e só a AD-286 (mais tentativas) não diz a causa. A primeira chamada instrumentada (2026-11-24, de outro IP, sem chamada anterior) recebeu 429 do próprio Elasticsearch do CNJ com a fila de busca cheia (`es_rejected_execution_exception`, 10/10 threads, 1000 na fila), sem cabeçalho de limite: aponta para sobrecarga do cluster e não para bloqueio do nosso IP, o que ainda precisa ser confirmado na Railway.
- **Trade-off**: uma linha de log por chamada (poucas centenas por dia) e uma consulta ao `api.ipify.org` por rodada e por início do worker; o corpo do erro vai cortado em 300 caracteres e a chave só como hash.
- **Scope**: `apps/worker/src/datajud/client.ts`, `apps/worker/src/queue/queue.ts`, `apps/worker/src/jobs/{court-refresh,index}.ts`, `apps/worker/src/server.ts`.
- **Date**: 2026-11-24
- **Status**: active

### AD-288
- **Decision**: `LinkList`/`LinkListItem` sai (`apps/web/src/components/link-list.tsx` excluído). Toda lista de linhas, leve ou não a outra tela, é o `Item` de `@ethica/ui/components/item` direto: `ItemGroup variant="list"` (um cartão com borda e as linhas separadas por fio) e, por linha, `ItemContent` com `ItemTitle`/`ItemDescription` e os selos em `ItemActions`, à direita. Linha que leva a outra tela é `<li><Item render={<Link/>}/></li>` (ou `<button>`); linha estática é `<Item render={<li/>}>`. O `list` do `ItemGroup` passa a desenhar o fio com `divide-y` e a tirar a moldura também do `Item` dentro de `<li>`; o `Item` como `<button>` ocupa a largura toda com texto à esquerda. Sem ícone repetido em cada linha (o painel já tem o seu); fica `ItemMedia variant="icon"` só quando o ícone diz algo (laudo anexado × laudo do modelo) e no item único de sugestões da Automação. Saem os `max-w-4xl` de Modelos de laudo, Automação e Regras da automação: a lista ocupa a largura toda da página. Supersede a AD-252 e a parte de `LinkList` da AD-075.
- **Reason**: pedido do usuário (2026-11-24): um só componente de lista (o `Item` com borda) em todo o sistema, cada lista no formato do seu conteúdo e na largura toda; o `LinkList` era uma segunda forma de lista ao lado do `ItemGroup` já usado no mapa e na rota do campo.
- **Trade-off**: some o fundo que subia no hover e a seta `ArrowUpRight`; a linha clicável se reconhece pelo hover `bg-accent` do `Item`. O `<li>` em volta do `Item` clicável é um nível a mais de marcação para manter a lista válida.
- **Scope**: `packages/ui/src/components/item.tsx`, os 15 usos antigos do `LinkList` em `apps/web/src` e `apps/web/src/routes/_private/automation/index.unit.test.tsx`.
- **Date**: 2026-11-24
- **Status**: superseded by AD-319 (lista; o `LinkList` segue excluído)

### AD-289
- **Decision**: `ItemGroup` (`packages/ui/src/components/item.tsx`) perde as variantes `grid` e `list` e passa a ser só `<ul>` com `flex flex-col gap-2`, como o `item.tsx` já consolidado em outro projeto do usuário: cada `Item` é o próprio cartão com borda, empilhado na largura toda com espaço entre eles, e não há mais cartão único com as linhas separadas por fio. O `Item` perde o `shadow-xs`. Mapa e Rota do campo seguem o formato das outras listas: horário, título e descrição à esquerda, selos à direita em `ItemActions`, junto com os botões. Supersede a parte do `ItemGroup variant="list"` da AD-288; o resto da AD-288 segue.
- **Reason**: pedido do usuário (2026-11-24), logo depois da AD-288: a lista em um cartão só não era o formato desejado; a referência é um grupo flex com gap entre cartões, sem sombra.
- **Trade-off**: listas longas ocupam um pouco mais de altura (gap de 8px por linha); sem `grid`, não há mais lista de cartões em colunas (não tinha uso).
- **Scope**: `packages/ui/src/components/item.tsx`, os 18 usos de `ItemGroup` em `apps/web/src`, `apps/web/src/routes/_private/field/map/index.tsx`, `apps/web/src/routes/_private/field/route/@components/field-route.tsx`.
- **Date**: 2026-11-24
- **Status**: superseded by AD-319

### AD-290
- **Decision**: As linhas de lista voltam a ter o ícone à esquerda (`ItemMedia variant="icon"`, o mesmo ícone que cada lista usava antes da AD-288) e a linha que leva a outra tela (`Item render={<Link/>}`) termina com `ArrowUpRight` em `text-muted-foreground`. Exceções: Recebimentos (`apps/web/src/components/case-receipts.tsx`) fica sem ícone; linha que abre diálogo ou escolhe algo na própria tela (`<button>`: escolha do serviço, prazo, movimentação) e linha estática não levam seta. Supersede a parte da AD-288 que tirava os ícones e a seta.
- **Reason**: pedido do usuário (2026-11-24): o ícone identifica a lista e a seta mostra que a linha leva a outra tela.
- **Trade-off**: a seta é escrita em cada uso (uma linha, sem componente novo); a diferença entre link e botão fica só na seta.
- **Scope**: os 15 usos migrados na AD-288 em `apps/web/src`.
- **Date**: 2026-11-24
- **Status**: superseded by AD-319

### AD-291
- **Decision**: A meta de receita aparece na página Serviços para quem vê o Financeiro sempre que o ano corrente tem meta cadastrada, sem escolha por pessoa: sai o item "Acompanhar a meta aqui / Ocultar a meta daqui" do menu e a preferência `revenueGoalOnCases` some de ponta a ponta (`packages/db` `User.preferences`, schema e repository de `apps/api/src/modules/identity/preferences.*`, tipo do web e testes e2e). O gatilho fica só "? Dados da meta", sem sublinhado tracejado; os números seguem no tooltip. Supersede a preferência da spec `meta-receita` (MRA-04) e do `tasks.md` dela.
- **Reason**: pedido do usuário (2026-11-24): a meta não deve depender do menu; sublinhado tracejado no gatilho parecia link.
- **Trade-off**: quem não quer ver a meta em Serviços não tem como escondê-la; o campo antigo fica órfão nos documentos de usuário que o gravaram (o schema do Mongoose não o lê mais, sem migração).
- **Scope**: `apps/web/src/routes/_private/expert-cases/index.tsx`, `apps/web/src/routes/_private/expert-cases/@components/cases-revenue-goal.tsx`, `apps/web/src/query/preferences.ts`, `apps/api/src/modules/identity/preferences.{schema,repository}.ts`, `packages/db/src/models/user.model.ts`, `apps/api/src/modules/{identity/preferences,agenda/feed}.router.e2e.test.ts`.
- **Date**: 2026-11-24
- **Status**: active

### AD-292
- **Decision**: Faixa de números (`RecordStats`, `apps/web/src/components/record.tsx`) sem limite de colunas e sem divisor vertical: as duas variantes usam `auto-fit` (`ruled` com colunas do tamanho do conteúdo, `minmax(8rem,auto)`; `band` com `minmax(9rem,1fr)`), então todas as células ficam numa linha quando cabem e quebram por igual quando não; sai a prop `columns`. Entre o valor (sublinhado quando é link) e a dica há `gap-y-1.5`. O Dashboard segue o molde da Home e de Serviços: uma faixa só, logo abaixo do cabeçalho (fora do `CardContent`), com Saldo, Recebido, Despesas, A receber e Serviços novos (`DashboardKpis`); saem a faixa "Trabalho" do meio da página, a célula "Serviços em aberto" (já está na Home e em Serviços) e a nota `kpis_scope_note` (o cabeçalho já diz o período). Ladrilho do ícone do `RecordHeading` com 48px no celular e 64px a partir de `sm`.
- **Reason**: pedido do usuário (2026-11-24): a sexta célula do serviço caía sozinha numa segunda linha com borda solta; a dica encostava no sublinhado do valor; o Dashboard tinha a faixa recuada e repetida, diferente das outras páginas.
- **Trade-off**: sem divisor vertical, a faixa `ruled` separa as células só pelo espaço; quem não vê o Financeiro tem no Dashboard uma faixa com uma célula.
- **Scope**: `apps/web/src/components/record.tsx`, `apps/web/src/routes/_private/dashboard/{index.tsx,@components/dashboard-kpis.tsx,index.unit.test.tsx}`.
- **Date**: 2026-11-24
- **Status**: active; o `auto-fit` da faixa superseded by AD-298

### AD-293
- **Decision**: Hierarquia do texto nas tabelas e listas: em `TableIdentity` (`apps/web/src/components/data-table.tsx`) o título é `ItemTitle` com `font-medium text-impact`; em `TableStack` o valor passa de `ItemDescription` pintado para `ItemTitle` regular (`tone="muted"` o deixa `text-muted-foreground`), e a linha de apoio segue `ItemDescription` menor. Nas listas, o dado vira `ItemTitle` e o metadado `ItemDescription`: data e hora do compromisso em `ItemTitle` regular ao lado do processo e endereço; nos modelos, a descrição livre e, abaixo, tipo e número de seções em texto menor.
- **Reason**: pedido do usuário (2026-11-24): o valor e a linha de apoio tinham o mesmo peso e quase a mesma cor, sem contraste entre dado e hierarquia.
- **Trade-off**: o título da identidade fica mais pesado em toda tabela; o valor da célula deixa de herdar o `line-clamp-none` do `ItemDescription` (o `ItemTitle` não corta).
- **Scope**: `apps/web/src/components/data-table.tsx`, `apps/web/src/components/upcoming-appointments.tsx`, `apps/web/src/routes/_private/expert-reports/templates/index.tsx`.
- **Date**: 2026-11-24
- **Status**: active nas células de tabela; a parte das listas em `Item` superseded by AD-319

### AD-294
- **Decision**: Controles e superfícies sem sombra: saem `shadow-xs`/`shadow-sm` de `Button` (default e outline), `Input`, `InputGroup`, `Textarea`, `SelectTrigger`, `ToggleGroup` e a sidebar `inset` (`packages/ui/src/components/*`), e de `InfoCard`, `PeriodNav`, `UserChip`, editor de texto e grade da agenda (`apps/web/src`). Ficam só as sombras com função: barra lateral flutuante, botões sobre o mapa e popovers/diálogos. Junto, três ajustes achados na varredura com o Playwright (31 rotas, 1440 e 390 px): a linha de apoio de um título-link de tabela (`TableIdentity`) ganha `mt-1` para não encostar no sublinhado; as ações do `Panel` recolhível descem para uma linha própria no celular em vez de passar da tela; título do `RecordHeading` e valor do `RecordStat` (`ruled`) quebram texto longo sem espaço (`wrap-anywhere`).
- **Reason**: pedido do usuário (2026-11-24): design limpo e simples, sem a sombra que ele já tinha notado no `Item` (AD-289), e validação estética com o Playwright em todo o projeto.
- **Trade-off**: botão e campo se separam do fundo só pela borda e pela cor.
- **Scope**: `packages/ui/src/components/{button,input,input-group,textarea,select,toggle-group,sidebar}.tsx`, `apps/web/src/components/{info-card,period-nav,user-chip,rich-text-editor,data-table,panel,record}.tsx`, `apps/web/src/routes/_private/agenda/@components/calendar-grid.tsx`.
- **Date**: 2026-11-24
- **Status**: active

### AD-295
- **Decision**: Grupo A do plano `.specs/plans/2026-11-24-simplificar-componentes.md`: saem `PageIntro`, `HubIllustration`, `LinkCard`/`LinkCardList`, `StepList`/`StepItem` e `InfoCard`/`InfoCardList` (`apps/web/src/components/`). Os hubs de Laudos e Logística põem a descrição no `CardHeader` e listam os destinos com `ItemGroup` + `Item render={<Link/>}` (ícone, título, apoio, seta) direto na página; Conta, Escritório e Relatórios montam uma `section` por assunto a partir de um array local (título e descrição à esquerda, formulário à direita, fio entre seções); metas do ano, responsáveis técnicos, recebimentos do lançamento e aparelhos viram `Item`. Saem as chaves de texto da introdução e do título grande das etapas que ficaram sem uso. `NumberedList` fica: guarda a lógica de árvore (subitem só aparece com o pai aberto, expandir/recolher tudo) do editor de laudo e do modelo. Supersede o formato da AD-094/AD-095 (hubs), a AD-224 (páginas em etapas) e a AD-225/AD-226 (`InfoCard`).
- **Reason**: pedido do usuário (2026-11-24): componentes que recebem dados e fixam o desenho limitavam a personalização e traziam padrão rígido; fazer direto na página com os primitivos.
- **Trade-off**: o markup da seção se repete nas três páginas de configuração (cerca de 15 linhas cada); somem a ilustração e o texto de marketing dos hubs.
- **Scope**: `apps/web/src/routes/_private/{expert-reports,field,account,reports,_admin/office}/index.tsx`, `apps/web/src/routes/_private/_admin/office/@components/{office-revenue-goal,office-signatories}.tsx`, `apps/web/src/routes/_private/finance/@components/installments-list.tsx`, `apps/web/src/routes/_private/account/@components/account-devices.tsx`, `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-11-24
- **Status**: superseded by AD-299 (menos os recebimentos do lançamento, que seguem em `Item`)

### AD-296
- **Decision**: Grupo B do plano de simplificação: saem `RecordTable`, `RecordTableRow`, `RecordTableMedia` e `RecordTableCell` de `apps/web/src/components/record.tsx`. Os dois usos (relatório da importação CSV, `apps/web/src/components/csv-import-report.tsx`, e conferência das colunas, `apps/web/src/routes/_private/expert-cases/import/@components/csv-columns-review.tsx`) viram `ItemGroup` + `Item render={<li />}` com a situação em `ItemMedia variant="icon"` (`role="img"`, `aria-label`), o dado em `ItemTitle`, o apoio em `ItemDescription` e o campo em `ItemActions`. Ficam `RecordHeader`/`RecordHeading`/`RecordHeadingGroup`/`RecordStatus` e `RecordStats`/`RecordStat`. Supersede a parte de lista livre da AD-072/AD-090.
- **Reason**: pedido do usuário (2026-11-24), grupo B aprovado: a lista livre fixava o desenho (tabela com células rótulo sobre valor) e tinha só dois usos.
- **Trade-off**: a conferência de colunas deixa de alinhar coluna e exemplo em colunas de tabela; cada linha lê nome, exemplo e campo.
- **Scope**: `apps/web/src/components/{record,record.unit.test,csv-import-report}.tsx`, `apps/web/src/routes/_private/expert-cases/import/@components/csv-columns-review.tsx`, `.agents/skills/ethica-web-standards/`, `apps/web/DESIGN.md`.
- **Date**: 2026-11-24
- **Status**: active na saída do `RecordTable`; a lista em `Item` superseded by AD-319

### AD-297
- **Decision**: Grupo C do plano de simplificação: o bloco simples do `Panel` (título, descrição e ações por props, tamanhos `lg`/`default`/`sm`/`xs`) sai e cada um dos 29 usos vira `section` direto na página, com o título em `ItemTitle role="heading" aria-level={2}` (`text-base font-medium text-impact` nos painéis do Início e do Dashboard, `text-xs uppercase` nos demais) e a descrição em `ItemDescription`; ações com mais de um botão num `div` próprio. `Panel` (`apps/web/src/components/panel.tsx`) fica só como o bloco recolhível da página de registro (9 usos no detalhe do serviço), sem as props `collapsible`, `size` e `render`. Saem também os `max-w-4xl` que restavam no app logado (Novo laudo e registro da vistoria). Ficam, por guardarem lógica: `NumberedList` (árvore de seções), `ProductSpecs` (grupos recolhíveis com expandir/recolher tudo e faixa entre registros) e `DefaultFormLayout` (grade dos formulários). Supersede o uso do `Panel` simples da AD-172/AD-238 e das skills.
- **Reason**: pedido do usuário (2026-11-24), grupo C aprovado: o bloco por props fixava tamanho de título e espaçamento; montar direto deixa cada tela ajustar o próprio bloco.
- **Trade-off**: o markup do cabeçalho do bloco (título + descrição) se repete nas telas; a região deixa de ter nome acessível automático (o título continua sendo um heading).
- **Scope**: `apps/web/src/components/panel.tsx` e os usos em `apps/web/src/{components,routes}`, `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-11-24
- **Status**: active

### AD-298
- **Decision**: Colunas da faixa de números (`RecordStats`, `apps/web/src/components/record.tsx`) pelo número de células, nas duas variantes: 2 → 2 colunas a partir de `sm`; 3 → 3; 4 → 2 e 4 a partir de `xl`; 5 → 3 e 5 a partir de `xl`; 6 → 3 e 6 a partir de `2xl`; mais de 6 em linhas de 3. No celular a faixa cinza (`band`) tem duas colunas e a última célula ímpar ocupa a linha; a `ruled` empilha. Supersede o `auto-fit` da AD-292 (o resto da AD-292 segue).
- **Reason**: medição com o Playwright de 768 a 1440 px depois da AD-292: o `auto-fit` enche as linhas da esquerda para a direita e voltava a deixar uma célula sozinha em larguras intermediárias (Início 3+1 entre 828 e 978 px; Serviços e Dashboard 4+1 entre 1008 e 1158 px; detalhe do serviço 5+1 entre 1098 e 1248 px).
- **Trade-off**: numa tela de 1440 px com a sidebar aberta o detalhe do serviço mostra 3+3 em vez de 6 numa linha; uma linha só aparece a partir de 1536 px.
- **Scope**: `apps/web/src/components/record.tsx`, `apps/web/DESIGN.md`.
- **Date**: 2026-11-24
- **Status**: active; os pontos de quebra por janela superseded by AD-300

### AD-299
- **Decision**: Desfaz o grupo A (AD-295) nas telas Escritório, Minha conta, Relatórios e nos hubs de Laudos e Logística: voltam `StepList`/`StepItem`, `PageIntro`, `HubIllustration`, `LinkCard`/`LinkCardList` e `InfoCard`/`InfoCardList` (`apps/web/src/components/`), as cinco páginas, os cartões de metas do ano, responsáveis técnicos e aparelhos e as chaves de texto, exatamente como estavam antes da AD-295. Os recebimentos do lançamento (`apps/web/src/routes/_private/finance/@components/installments-list.tsx`) seguem em `Item`, porque a versão antiga dependia do `Panel` simples que a AD-297 retirou. Valem de novo a AD-094/AD-095 (hubs), a AD-224 (páginas em etapas) e a AD-225/AD-226 (`InfoCard`) nessas telas.
- **Reason**: o usuário avaliou (2026-11-24) que essas cinco telas regrediram com a montagem direta e pediu a versão anterior com os componentes padrão.
- **Trade-off**: os componentes de layout voltam a existir só para essas telas; o resto da simplificação (AD-296, AD-297) segue.
- **Scope**: os arquivos restaurados acima e `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-11-24
- **Status**: active

### AD-300
- **Decision**: A faixa de números (`RecordStats`, `apps/web/src/components/record.tsx`) escolhe as colunas pela largura que ela mesma tem (container query num invólucro `@container`), não pela largura da janela: 2 e 3 células a partir de `@lg`; 4 → 2 e 4 a partir de `@3xl`; 5 → 3 e 5 a partir de `@4xl`; 6 → 3 e 6 a partir de `@6xl`. A contagem continua sendo pelos filhos diretos, então quem monta a faixa não agrupa células num fragmento (o Dashboard contava 3 em vez de 5). Na célula com tendência, o complemento (`hint`, ex.: "+61%") vai dentro do selo da tendência, na mesma cor, ao lado do rótulo; sem tendência, segue ao lado do valor. Supersede os pontos de quebra por janela da AD-298 (a regra por número de células segue).
- **Reason**: o usuário viu (2026-11-25) a faixa do Dashboard quebrar em duas linhas numa tela de ~1220 px; o fragmento fazia a faixa achar que tinha 3 células, e a sidebar aberta ou fechada muda a largura útil sem mudar a janela. O percentual no selo encurta a linha do valor.
- **Trade-off**: um `div` a mais em volta da faixa; o nome acessível do selo passa a incluir o percentual ("Tendência de alta +61%").
- **Scope**: `apps/web/src/components/record.tsx`, `apps/web/src/routes/_private/dashboard/@components/dashboard-kpis.tsx`, `apps/web/DESIGN.md`.
- **Date**: 2026-11-25
- **Status**: active

### AD-301
- **Decision**: O lançamento do custo de deslocamento (Planejamento de rota) não duplica: a despesa vence no **primeiro dia da rota** (antes, no dia do lançamento) e, antes de lançar, a tela procura despesas `travel` **previstas** (`expected`) das OS escolhidas com vencimento entre o primeiro e o último dia da rota (`GET /finance/entries` ganha o filtro `category`). Encontrou → diálogo "Deslocamento já lançado" com a lista e "Substituir": cria as novas e só então apaga as antigas. Liquidadas e parciais nunca são apagadas nem contam.
- **Reason**: a perita (2026-11-24) planejou uma rota com duas OS, depois incluiu uma terceira no mesmo período e lançou de novo; ficaram as duas despesas antigas e as três novas, fácil de passar despercebido. Ela pediu que o sistema não deixe lançar em dobro e peça para substituir.
- **Trade-off**: a busca é pela tela (uma consulta por OS, poucas por rota), não uma regra do servidor; um lançamento feito fora do Planejamento de rota não passa por ela. Despesas lançadas antes desta decisão vencem no dia do lançamento e, fora dos dias da rota, não são achadas: as duplicadas que já existem são apagadas à mão no Financeiro. Se a criação falhar no meio, sobra duplicado, nunca falta.
- **Scope**: `apps/web/src/routes/_private/field/route/` (`@hooks/use-travel-cost.ts`, `@components/travel-cost.tsx`, `@components/field-route.tsx`), `apps/web/src/query/transaction.ts`, `apps/api/src/modules/finance/transaction.{schema,repository}.ts`. Refina a AD-212 (vencimento e duplicidade).
- **Date**: 2026-11-25
- **Status**: active

### AD-302
- **Decision**: `APPOINTMENT_TYPES` ganha `technical_inspection` (Inspeção), `appraisal` (Avaliação) e `expert_examination` (Perícia), na ordem Vistoria, Inspeção, Avaliação, Perícia, Audiência, Reunião, Outro. Cada um com cor própria na agenda (índigo, laranja, fúcsia), rótulo no iCal, no PDF e no aviso às partes. O compromisso automático da data da perícia do serviço (AD-169) e a variável de data da vistoria do laudo continuam só com `inspection`.
- **Reason**: pedido da perita (2026-11-24): são conceitos diferentes e ela quer classificar o compromisso certo, também para métricas depois.
- **Trade-off**: "Perícia" passa a nomear tanto o serviço (na tela antiga) quanto um tipo de compromisso; o automático continua "Vistoria" até a perita dizer se deve virar "Perícia".
- **Scope**: `packages/contracts/src/schemas/appointment.schema.ts`, `apps/web/src/components/appointment-labels.ts`, `apps/web/src/routes/_private/agenda/@consts/calendar.ts`, `apps/api/src/modules/agenda/{feed,appointment}.service.ts`, `apps/api/src/modules/documents/document.layout.ts`, `docs/glossary.md`.
- **Date**: 2026-11-25
- **Status**: active

### AD-303
- **Decision**: A consulta diária ao Datajud começa às 05:00 de Brasília (era 03:00, AD-277) e o tempo limite de cada chamada sobe de 60 s para 120 s (`DATAJUD_TIMEOUT_MS`). As 12 tentativas da AD-286 continuam. Primeira correção do diagnóstico da AD-287.
- **Reason**: logs da Railway de 24 e 25/11: o lote do TRT16 levou 429 do Elasticsearch do CNJ (fila de busca cheia) em todas as tentativas entre 03:00 e 04:47 e passou na 9ª, às 04:47 e às 05:09; com IP diferente a cada dia e lote de 1 número, a recusa é sobrecarga do cluster, não do nosso lado. A busca que passa leva 32 a 38 s e duas tentativas morreram no limite de 60 s.
- **Trade-off**: o aviso de movimentação chega cerca de duas horas mais tarde (ainda antes do e-mail das 07:00); uma chamada presa pode ocupar a fila por até 2 minutos, abaixo do lease de 5. Só dois dias e um tribunal observados: os logs da AD-287 continuam para confirmar ou ajustar o horário.
- **Scope**: `apps/worker/src/scheduler.ts`, `apps/worker/src/datajud/client.ts`.
- **Date**: 2026-11-25
- **Status**: active

### AD-304
- **Decision**: Papel de cada fonte do tribunal. (1) O **Datajud** é a fonte do estado do processo em código (TPU do CNJ): sugestões de situação, fase e recebimento, avisos de hora de cobrar e de encerrar, e o preenchimento do serviço pelo número (vara, data de ajuizamento, objeto). (2) O **DJEN** (Comunica PJe) é a fonte do conteúdo publicado (texto das intimações, link do PJe) e da descoberta de nomeações, em spec própria. (3) A busca pelo número no cadastro é feita na hora pela API, então a chave do Datajud volta para a API (revê o item 2 da AD-281, que a deixou só no worker). Spec: `.specs/features/sugestoes-datajud/`.
- **Reason**: consultas reais de 2026-11-26: o Datajud não traz texto, destinatário nem partes, mas traz o código que move as regras e o alvará; o DJEN traz o texto inteiro e o link, mas não publica alvará nem tem código de situação.
- **Trade-off**: duas fontes externas para operar; a busca na hora depende do cluster do CNJ, que recusa muitas vezes (AD-287), por isso a automação traz o mesmo preenchimento como sugestão quando a busca falha.
- **Scope**: `apps/api`, `apps/worker`, `apps/web`, `packages/contracts`.
- **Date**: 2026-11-27
- **Status**: active (questões da spec confirmadas pela perita em 2026-11-27)

### AD-305
- **Decision**: A Assistência técnica ganha a fase "Finalizado" (`assistance_closed`), última da lista, que encerra o serviço (`CASE_CLOSED_PHASES`) mesmo sem os honorários recebidos. "Assistência finalizada" continua na lista e segue em aberto. Supersede, da AD-186, só a regra de que a assistência encerra apenas com "Honorários recebidos" ou "Acordo / desistência".
- **Reason**: pedido da perita (2026-11-27): "Assistência finalizada" não significa que os honorários foram recebidos; ela quer as duas fases, uma em aberto e outra que encerra.
- **Trade-off**: duas fases de nome parecido na mesma lista; a importação de planilha não reconhece "Finalizado" (o texto vale para os tipos do escritório também).
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `apps/web/src/components/case-labels.ts`, `apps/api/src/modules/documents/document.layout.ts`.
- **Date**: 2026-11-27
- **Status**: active (`assistance_closed` superseded by AD-310: `finished`, comum a todos os tipos)

### AD-306
- **Decision**: "Honorários recebidos" (`fees_received`) deixa de encerrar o serviço, em todos os tipos (perícia, assistência técnica e tipos do escritório). Encerram só o status Cancelado e as fases `CASE_CLOSED_PHASES`: na perícia Desistência, Destituição e Acordo; na assistência "Acordo / desistência" e "Finalizado" (AD-305). Supersede a parte de "Honorários recebidos" encerrar da AD-178 e da AD-186.
- **Reason**: pedido da perita (2026-11-27): na assistência, só acordo/desistência e Finalizado encerram; perguntada, confirmou que vale também para a perícia.
- **Trade-off**: serviço em "Honorários recebidos" segue contando como em aberto (faixa, Dashboard, Automação Datajud continua acompanhando o processo e propondo sugestões) até a perita mudar para uma fase que encerra; tipo do escritório só encerra pelo status Cancelado.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts` (`CASE_CLOSED_PHASES`); testes em `apps/api/src/modules/{case,automation}/` e `packages/db/src/workerReads.int.test.ts`.
- **Date**: 2026-11-27
- **Status**: active

### AD-307
- **Decision**: listas com "Filtros" ganham "Filtros prontos" no menu "…" do cabeçalho, em vez de filtro salvo. Cada filtro pronto só escreve as suas chaves no endereço da tela (com `page: 1`), sem parâmetro escondido na API: o botão "Filtros" mostra o que foi aplicado e "Limpar" remove. Primeiros: Serviços ("Ocultar finalizados", "Perícias em andamento", "Assistências técnicas em andamento") e Histórico de auditoria (Hoje, Últimos 7 dias, Exclusões, Entradas no sistema, Financeiro).
- **Reason**: pedido do usuário (2026-11-27): filtro salvo vira visualização padrão que a pessoa esquece como tirar; o pronto é um atalho que fica visível no "Filtros".
- **Trade-off**: "Ocultar finalizados" é escrito como listas de inclusão (status sem Cancelado e fases sem `CASE_CLOSED_PHASES`, incluindo `custom`), porque o filtro não tem "exceto"; aparece como "Todas, exceto …" na Fase. Um filtro pronto se soma aos já aplicados (não limpa os outros).
- **Scope**: `apps/web/src/routes/_private/expert-cases/@consts/cases-presets.ts`, `apps/web/src/routes/_private/_admin/activity-log/@consts/activity-log-presets.ts` e o `index.tsx` de cada uma.
- **Date**: 2026-11-27
- **Status**: active

### AD-308
- **Decision**: o Ethica é gestor de **serviços**: texto, filtros e filtros prontos falam de serviço e valem para todo tipo de escritório, sem recurso que só sirva a perícia ou assistência técnica quando a ideia vale para todos (regra em `AGENTS.md`). Os filtros prontos de Serviços passam a ser "Serviços em andamento" e "Serviços finalizados" (saem "Ocultar finalizados", "Perícias em andamento" e "Assistências técnicas em andamento" da AD-307), sobre um filtro novo **Situação** (Em andamento / Finalizados) no "Filtros" e na API (`situation`, `CASE_SITUATIONS`), pela regra de encerrado da AD-306. Supersede a lista de filtros prontos de Serviços da AD-307.
- **Reason**: pedido do usuário (2026-11-27): falar de perícia é um escopo fechado; um atalho só de perícia ou só de assistência é inútil para os outros grupos de usuários. "Finalizado" (cancelado **ou** fase que encerra) não cabe nos filtros de inclusão de status e fase.
- **Trade-off**: um filtro a mais no "Filtros"; com as duas opções marcadas não filtra nada.
- **Scope**: `packages/contracts/src/schemas/case.schema.ts`, `apps/api/src/modules/case/case.{schema,repository}.ts`, `apps/web/src/routes/_private/expert-cases/` (`@consts/cases-presets.ts`, `@hooks/use-cases-filters.tsx`), `AGENTS.md`, `docs/glossary.md`.
- **Date**: 2026-11-27
- **Status**: active

### AD-309
- **Decision**: (1) O fim do processo no tribunal vira sugestão ou aviso pelo **estado** do processo, avaliado a cada consulta do worker depois da linha de base: o último movimento entre os de encerrar (246, 22 no primeiro grau, 196) e os de retomada é de encerrar. Recebido (nenhuma receita em aberto e ao menos uma liquidada) → sugestão de fase "Honorários recebidos" (perícia) ou "Finalizado" (assistência); receita em aberto → aviso `fees_open_finished`; sugestão de recebimento pendente segura os dois até ser decidida. Trânsito em julgado ou início da liquidação ou execução com receita em aberto → aviso `fees_collection`, uma vez por serviço. Supersede o "arquivamento definitivo só aviso" da AD-278. (2) O client do Datajud sai de `apps/worker` para o pacote `packages/datajud`, usado pela API (busca na hora, AD-304) e pelo worker, no padrão do `packages/mail`.
- **Reason**: perita confirmou as regras em 2026-11-27; nos processos reais a baixa definitiva vem seguida de reativação (TRF3) e a RPV paga vem depois do arquivamento (TRT24), então decidir só no movimento novo deixaria o serviço sem aviso quando o recebimento é rejeitado, parcial ou expira. A API não pode importar o worker.
- **Trade-off**: a sugestão de encerrar chega até um dia depois do recebimento; um workspace a mais nos Dockerfiles.
- **Scope**: `packages/contracts/src/schemas/automation-rules.ts`, `apps/worker/src/jobs/court-refresh.ts`, `packages/db/src/workerReads.ts`, `packages/datajud/`, `Dockerfile*`. Design: `.specs/features/sugestoes-datajud/design.md`.
- **Date**: 2026-11-27
- **Status**: active

### AD-310
- **Decision**: Tipo e fase do serviço só como enums em inglês. `Case.serviceType` é obrigatório e é um de `SERVICE_TYPES` (`expert_examination`, `technical_assistance`, `partnership`, `private_service`); saem `role`, `roleName`, `phaseName`, a fase `custom`, o "Cadastrar novo" (tipo com nome digitado), `GET /expert-cases/service-types` e o prefixo `name:` do filtro (um parâmetro só, `serviceType`). Fase só da lista do tipo (`casePhases(serviceType)`); Parceria e Serviço particular têm `OWN_SERVICE_PHASES` (Contratado, Em andamento, Entregue, Honorários recebidos, Finalizado). "Finalizado" é uma fase só, `finished`, a última de todos os tipos, e encerra o serviço; `assistance_closed` → `finished`, `assistance_hired` → `hired`. `migrateCases` passa a fazer só essa conversão (de/para do texto digitado: Finalizado/Concluído/Encerrado → `finished`, Entregue → `delivered`, Contratado → `hired`, Recebido/Pago → `fees_received`, outro → `in_progress`; a atuação digitada vai para as Observações); as conversões antigas saem. A área do modelo de laudo vira enum (`TEMPLATE_AREAS` com `partnership` e `private_service`). Supersede o tipo/atuação/fase digitados de AD-158, AD-176, AD-177, AD-178, AD-199 e AD-200 e a fase `assistance_closed` da AD-305.
- **Reason**: pedido do usuário (2026-11-27): o filtro "Serviços finalizados" escondia as Parcerias com fase digitada "Finalizado", e o filtro de tipo gerava `role` ou `serviceType` conforme o tipo. Em MVP (só usuários de teste em produção), normalizar agora, do jeito mais direto: poucos enums, mesma linguagem em todo o sistema, sem transformação.
- **Trade-off**: o escritório não cria tipo nem fase com nome próprio; um tipo novo é mudança de código.
- **Scope**: `packages/contracts/src/schemas/{case,report,import,automation-rules,notification}.schema.ts`, `packages/db/src/models/{case,template}.model.ts`, `packages/db/src/workerReads.ts`, `apps/api/src/modules/{case,documents,notifications}/`, `apps/worker/src/jobs/court-refresh.ts`, `apps/web/src/` (rótulos, formulário, filtros, lista, detalhe, dashboard, modelos).
- **Date**: 2026-11-27
- **Status**: active (assistência sem processo, vara e partes na tela superseded by AD-327)

### AD-311
- **Decision**: Sai o "Marcar todos como lidos" das Notificações: botão, chave `mark_all_as_read`, rota `POST /notifications/read-all` e `markAllRead`; `markRead` (service e repository) passa a exigir o `id` e lê um aviso por vez (`updateOne`). A coluna de ação da lista vira ícones com o texto no tooltip (Rejeitar, Aprovar, Marcar como lido, abrir o dado); a coluna Serviço mostra o contratante em uma linha e os nomes inteiros no tooltip, como a lista de Serviços. Supersede, da AD-282, só o "Marcar todos como lidos continua".
- **Reason**: pedido do usuário (2026-11-28): o botão não deveria existir; marcar tudo de uma vez esconde avisos sem que alguém os leia, e um caminho a menos deixa o processo mais simples.
- **Trade-off**: quem tem muitos avisos marca um por um (ou filtra por tipo); o número do menu só cai com a leitura de cada aviso.
- **Scope**: `apps/api/src/modules/notifications/`, `apps/api/src/middlewares/activity-log.middleware.ts`, `apps/web/src/routes/_private/notifications/`, `apps/web/src/components/suggestions-list.tsx`, `apps/web/src/query/notification.ts`.
- **Date**: 2026-11-28
- **Status**: active

### AD-312
- **Decision**: (1) Os blocos recolhíveis de uma página ficam numa moldura só: `PanelGroup` (`apps/web/src/components/panel.tsx`) com `rounded-lg border` e "Expandir tudo · Recolher tudo" acima quando há mais de um bloco; cada `Panel` tem cabeçalho fino em `bg-muted` (ícone sem ladrilho, `px-4 py-2.5`), sem borda própria, divisor no `border-t` do próprio bloco puxado 1px para cima (o bloco vazio com `order-last`, AD-238, continua com divisor certo), conteúdo montado e escondido pelo atributo `hidden`. Tudo começa recolhido (AD-172). `ProductSpecs` passa a ser só a tabela rótulo/valor dentro do `Panel` (`specs`); saem `ProductSpecGroup`, o recolhível próprio do `ProductSpecs` e os campos sem uso (`children`, `footer`, `actions`, `start`). No detalhe do serviço, os grupos (Juízo, Partes, Observações…) e os blocos da página (Prazos, Vistorias, Laudos, Movimentações, Financeiro, Compromissos) ficam no mesmo grupo. (2) O lançamento é editado na própria página de detalhe: formulário sempre aberto sob a leitura (`DefaultFormLayout` horizontal, "Editar lançamento"), Salvar no cabeçalho e no rodapé apontando para o `id` do form, "Salvo." ao salvar, só para quem tem `finance.update`; o formulário acompanha o lançamento salvo (`values` com `keepDirtyValues`) depois de recebimento ou estorno. Sai o diálogo de edição; o "Novo lançamento" segue em diálogo, com os campos em `TransactionFields`. Supersede a parte visual da AD-091 (um cartão com borda por grupo, grupos como dados) e, só para o lançamento, o "nunca form sempre-editável" do detalhe.
- **Reason**: pedido do usuário (2026-11-28), trazendo o padrão do DentalEase: a tabela agrupada, com cabeçalho fino e acinzentado, se lê melhor que um cartão por bloco, e editar o lançamento sem abrir diálogo é mais direto.
- **Trade-off**: um contexto pequeno no `Panel` para o expandir/recolher tudo; o botão Salvar do cabeçalho e do rodapé não mostra o estado de salvando (o envio repetido é barrado no `onSubmit`).
- **Scope**: `apps/web/src/components/{panel,product-specs,notification-dialog}.tsx`, `apps/web/src/routes/_private/expert-cases/details/`, `apps/web/src/routes/_private/parties/details/index.tsx`, `apps/web/src/routes/_private/agenda/@components/appointment-detail.tsx`, `apps/web/src/routes/_private/finance/`, `.agents/skills/ethica-web-standards/`.
- **Date**: 2026-11-28
- **Status**: active

### AD-313
- **Decision**: Hierarquia do Dashboard pelo tamanho e peso do texto, como no detalhe do serviço e em Relatórios, sem trocar gráfico nem cor. (1) Títulos das seções em `text-xl font-semibold tracking-tight text-impact` (antes `text-base font-medium`, quase do tamanho da descrição). (2) A faixa `RecordStats variant="band"` (Dashboard, Início e Serviços) passa a ter o rótulo em caption de caixa alta e o valor em `text-2xl` semibold `text-impact`, como a faixa do registro. (3) Totais das legendas do fluxo de caixa e da meta em `text-lg text-impact`; centro da rosca em `text-lg` semibold e valor da legenda em `text-impact`. (4) O ritmo da meta escrito usa os tons `--status-*-foreground` (o indicador fica só na barra). Entra a skill portátil `dashboard-design` (`.agents/skills/dashboard-design/`), com o texto trazido pelo usuário. Onde ela contraria decisões ativas, valem as decisões: barras no lugar da área empilhada (AD-255, AD-260), rosca só até 3 partes (AD-256), âmbar para o a receber (roxo previsto, AD-255) e cartões brancos com borda e paleta em hex (desfeito em 2026-11-14; cores de `apps/web/src/theme.css`).
- **Reason**: pedido do usuário (2026-11-28): o Dashboard não tinha hierarquia visual e o detalhe do serviço e Relatórios têm mais contraste nas fontes. O contraste deles vem do salto de tamanho e peso entre rótulo e valor; o ritmo "Um pouco abaixo do ritmo" em âmbar indicador ficava perto de 2,9:1 sobre o fundo.
- **Trade-off**: a faixa de Início e Serviços muda junto, por ser o mesmo componente; valores maiores apertam a célula em telas estreitas (a linha quebra em vez de sobrepor). Os conflitos da skill com as decisões ficam para o usuário decidir.
- **Scope**: `apps/web/src/components/{record,cash-flow-chart,composition-donut,goal-progress}.tsx`, `apps/web/src/routes/_private/dashboard/{index.tsx,@components/revenue-goal-chart.tsx}`, `.agents/skills/dashboard-design/`, `AGENTS.md`.
- **Date**: 2026-11-28
- **Status**: active

### AD-314
- **Decision**: Painel da Automação Datajud (`painel-automacao`). (1) A API fica no módulo `automation` (`GET /automation/dashboard`, `GET /automation/cases` paginada), como cada área expõe o próprio `/dashboard` (`case`, `finance`); sem módulo `analytics`. Para o `automation` ler as sugestões pelo service do `notifications` sem ciclo (MOD-06), a checagem do módulo pago sai do `automation` e vai para `billingService.ensureAutomation` (`identity`). (2) O worker grava `CourtSyncDay`, uma linha por escritório e por dia: processos da rodada, conjunto dos que tiveram resposta (conta uma vez com lote repetido), encontrados, não encontrados, movimentações novas (as da linha de base não contam) e avisos por módulo. Movimentações, avisos e dias de consulta do painel vêm dele; sugestões vêm das notificações (não expiram). (3) Os avisos do Datajud continuam com 180 dias: o usuário escolheu 25 meses, mas aceitou contar pelo registro diário ao saber que um aviso não lido ficaria aberto no sino por dois anos. (4) Os dias com consulta ficam numa fileira de células sob o gráfico, alinhada aos meses (`padding="gap"` no eixo), escolhida pelo usuário entre três desenhos. (5) A situação `stale` passa a ser calculada na API (o filtro da lista é do servidor); o bloco "No tribunal" do serviço busca a situação pelo número. (6) Período e "Ver mês a mês" do Dashboard sobem para `apps/web/src/lib/helpers/period.helper.ts` e `apps/web/src/components/month-details.tsx`.
- **Reason**: pedido do usuário (2026-11-28): a automação não tem muito para a pessoa fazer, então a página deve mostrar o que ela fez no período, com "Para aprovar" só como número e a lista no fim, por alterações recentes.
- **Trade-off**: os números do registro diário começam na entrega ("contados desde"); a lista é filtrada, ordenada e paginada em memória no service (centenas de processos por escritório); o filtro de situação na tela escolhe uma por vez, embora a API aceite várias.
- **Scope**: `apps/api/src/modules/{automation,notifications,identity}/`, `apps/worker/src/jobs/court-refresh.ts`, `packages/db/src/models/{court-sync-day,case-court-sync}.model.ts`, `packages/contracts/src/schemas/court-process.schema.ts`, `apps/web/src/routes/_private/{automation,dashboard,expert-cases/details}/`, `apps/web/src/{lib/helpers/period.helper.ts,components/month-details.tsx,components/tracked-case-labels.ts}`.
- **Date**: 2026-11-28
- **Status**: active

### AD-315
- **Decision**: O usuário não lê "Datajud" em lugar nenhum: o módulo se chama **Acompanhamento processual** na tela, no menu, no tour, nos planos e no e-mail de vencimento (`automation_offer_title` e demais chaves em `apps/web/src/lib/helpers/translate.helper.ts`, `apps/worker/src/jobs/email-immediate.ts`); onde o texto citava a fonte, passa a dizer "no tribunal". O nome técnico segue no código, nos logs, nas métricas e na documentação de desenvolvimento. Na página, o período sai do cabeçalho para o menu "…" (escolha única, como o filtro da lista), e a faixa usa rótulos curtos (Processos, Movimentações, Avisos, Sugestões, Para aprovar) para o rótulo e o selo de tendência caberem numa linha e os valores e as linhas de tendência alinharem, como no Dashboard.
- **Reason**: pedido do usuário (2026-11-28): a origem dos dados não interessa à perita; o nome deve dizer o que a automação faz. E, no print da faixa, os rótulos longos empurravam o selo para baixo e desalinhavam as linhas.
- **Trade-off**: "Processos" sem "acompanhados" na faixa (o título da página dá o contexto).
- **Scope**: `apps/web/src/lib/helpers/translate.helper.ts`, `apps/worker/src/jobs/email-immediate.ts`, `apps/web/src/routes/_private/automation/`, `PRODUCT.md`.
- **Date**: 2026-11-28
- **Status**: active; o nome "Acompanhamento processual" superseded by AD-316

### AD-316
- **Decision**: O módulo se chama **Automação processual** para o usuário, no lugar de "Acompanhamento processual" (AD-315): mesmas chaves (`automation_offer_title` e vizinhas em `apps/web/src/lib/helpers/translate.helper.ts`) e o e-mail de vencimento (`apps/worker/src/jobs/email-immediate.ts`), com o artigo no feminino. Supersede só o nome da AD-315; o resto dela segue.
- **Reason**: pedido do usuário (2026-11-28): mais curto e melhor.
- **Trade-off**: nenhum além do texto.
- **Scope**: `apps/web/src/lib/helpers/translate.helper.ts`, `apps/worker/src/jobs/email-immediate.ts`, `PRODUCT.md`.
- **Date**: 2026-11-28
- **Status**: active

### AD-317
- **Decision**: As células da faixa `RecordStats variant="band"` (Início, Serviços, Dashboard, Automação processual) dividem quatro linhas por `subgrid` (rótulo, valor, régua ou linha de tendência, descrição): o rótulo mais alto de uma fileira dá a altura para todas, e valores e linhas ficam sempre na mesma altura, qualquer que seja o tamanho do rótulo ou se o selo de tendência desce. O cabeçalho da célula fica no topo; na faixa estreita (duas células por fileira no celular) o valor usa `text-xl`, para um valor em reais não quebrar. No Início, o vencido do A receber vai para a descrição, como no Dashboard. Supersede, para a faixa, os rótulos curtos da AD-315 como única forma de alinhar.
- **Reason**: pedido do usuário (2026-11-28) de alinhar a faixa do Início e de Serviços como a da Automação; medido com Playwright, nenhuma das duas alinhava (a 1280px, Serviços tinha valores 18px abaixo nas células com o selo embaixo do rótulo).
- **Trade-off**: uma fileira em que nenhuma célula tem descrição ganha um espaço de 8px a mais embaixo (a linha vazia ainda tem o espaçamento).
- **Scope**: `apps/web/src/components/record.tsx`, `apps/web/src/routes/_private/@components/home-overview.tsx`.
- **Date**: 2026-11-28
- **Status**: active

### AD-318
- **Decision**: A sugestão da automação é vista **no próprio campo** (supersede o popover do D7 da `sugestoes-datajud` e a forma da SGD-01.4). O botão de borda roxa e rosa do cabeçalho (`CardAction`) e os ao lado do dado deixam de abrir um popover: o clique mostra cada sugestão pendente no campo que ela muda (`SuggestionPreview` em `apps/web/src/components/suggestion-button.tsx`), com o valor novo no lugar do atual, o atual riscado, de onde veio e Rejeitar/Aprovar, abre o bloco que a contém (`Panel reveal`) e rola até a primeira (`scrollToSuggestion`, sem rolagem suave com "reduzir movimento"). Um clique mostra todas; ficam assim até a pessoa decidir ou sair da página. No detalhe do serviço: situação, fase, vara e data de autuação (o preenchimento mostra só os campos ainda vazios, `caseFillOf`, e decide uma vez), cancelar prazos no bloco Prazos e recebimento no Financeiro; no detalhe do lançamento, o recebimento abaixo da faixa. Aprovar e Rejeitar seguem pelo `SuggestionActions` (AD-268, AD-269).
- **Reason**: pedido do usuário (2026-11-28): o botão deve levar a pessoa ao campo que será alterado ou preenchido, simulando o valor novo antes de gravar, com Aceitar e Rejeitar ali.
- **Trade-off**: a simulação fica no modo de leitura, não no formulário de edição (um caminho só de gravação, pela aprovação). Recebimento e cancelar prazos não têm campo: mostram o que a sugestão diz no bloco deles (o valor do recebimento só existe no diálogo, AD-269).
- **Scope**: `apps/web/src/components/{suggestion-button,panel}.tsx`, `apps/web/src/routes/_private/expert-cases/details/`, `apps/web/src/routes/_private/finance/details/index.tsx`.
- **Date**: 2026-11-28
- **Status**: active

### AD-319
- **Decision**: Toda lista de itens do `apps/web` é tabela: `DataTable` + `Table*` (`apps/web/src/components/data-table.tsx`, `@ethica/ui/components/table`), no formato do Mapa e do Planejamento de rota do campo, em qualquer lugar (listagem, bloco do registro, Início, diálogo, componente). Cabeçalho com um `TableHead` por coluna; células só com `TableIdentity`/`TableStack`/`TableIconText`/`TableStatus`/`TableRowActions`; selo de estado ou tipo em `TableStatus` (também no Mapa e na Rota, que usavam `Badge`); botão ou campo da linha na última célula, à direita; linha que leva a outra tela ou abre diálogo usa `TableRow onClick` + `cursor-pointer`, sem a seta `ArrowUpRight`; ícone de situação (`role="img"`) vira selo escrito. As 19 listas em `ItemGroup`/`Item` passam a tabela, montadas direto em cada arquivo, sem componente de lista novo. `ItemGroup`, `ItemMedia`, `ItemSeparator`, `ItemHeader` e `ItemFooter` saem de `packages/ui/src/components/item.tsx`; `Item` fica só para bloco único com borda (oferta da Automação, vitrine do login) e passa a renderizar `div`. A skill `ethica-web-standards`, o `apps/web/DESIGN.md` e o `apps/web/.impeccable/design.json` descrevem só esse formato. Supersede as partes de lista da AD-288, AD-289, AD-290 e AD-296 e a parte de lista da AD-293.
- **Reason**: pedido do usuário (2026-11-28): as linhas-cartão do `Item` passaram por várias tentativas (AD-288, AD-289, AD-290) sem chegar a um resultado bom; a tabela do Mapa ficou melhor. Um formato só, sem ambiguidade entre padrões.
- **Trade-off**: no celular a tabela rola na horizontal dentro do bloco em vez de empilhar; a linha clicável deixa de ser link de verdade (sem abrir em nova aba), como já era nas listagens; o recebimento do evento da agenda mostra as parcelas como linhas de apoio da coluna Recebido. Ficam como estão os cartões restaurados pela AD-299 (`InfoCard`, `LinkCard`, `StepList`).
- **Scope**: `packages/ui/src/components/item.tsx`; `apps/web/src/components/{case-picker,case-receipts,csv-import-report,upcoming-appointments,record}.tsx`; `apps/web/src/routes/_private/@components/stalled-cases.tsx`, `automation/rules/index.tsx`, `expert-cases/details/@components/case-{court,finance,inspections,movements,notifications,reports}.tsx`, `expert-cases/import/@components/csv-columns-review.tsx`, `expert-reports/templates/index.tsx`, `field/{map/index.tsx,inspections/details/@components/signatures-panel.tsx,route/@components/{field-route,route-places,travel-cost}.tsx}`, `finance/@components/installments-list.tsx`, `parties/details/@components/party-cases.tsx`, `agenda/@components/calendar-grid.tsx`; testes de `case-receipts` e `case-notifications`; `.agents/skills/ethica-web-standards/`, `apps/web/DESIGN.md`, `apps/web/.impeccable/design.json`.
- **Date**: 2026-11-28
- **Status**: active

### AD-320
- **Decision**: O DJEN entra em dois módulos pagos novos, à parte da Automação processual (Datajud, AD-316). (1) **Prospecção** (fonte: DJEN), construída primeiro: oportunidades de assistência técnica tiradas das nomeações de **outro** perito, com as etapas nomeação, perícia marcada e laudo entregue, vários pacotes de especialidade, TRTs e TJs, funil da equipe e serviço criado ao fechar. Spec: `.specs/features/prospeccao-djen/`. (2) **Automação DJEN**, depois, em spec própria: nomeação do próprio escritório, intimações dos serviços com texto e prazo, partes e advogados no preenchimento, como avisos e sugestões que só valem com a aprovação da pessoa (AD-268). (3) Preço: **pacote completo de R$ 120/mês**, que inclui também a Automação processual (o módulo do Datajud, nome da AD-316); se o acesso base e a futura Automação DJEN estão dentro fica para confirmar na spec. (4) A leitura do DJEN roda num **servidor no Brasil**, porque a API recusa IP de fora com 403. Não revive o `Opportunity` da Prospecção pelo Datajud (AD-281): o modelo nasce do zero no design.
- **Reason**: pedido do usuário (2026-11-29) sobre o protótipo em HTML da perita. A prospecção é o maior valor e o diferencial: transforma o diário em fonte de clientes. Numa consulta real ao TRT12 ("insalubridade", 26 e 27/11), 759 publicações em dois dias, ~6% nomeações de perito.
- **Trade-off**: um servidor a mais fora da Railway só para o DJEN; plano anual, a permanência do plano de R$ 80 e os termos de cada pacote ficam para confirmar na spec.
- **Scope**: `.specs/features/prospeccao-djen/`; depois `apps/worker`, `apps/api`, `apps/web`, `packages/contracts` (planos), `packages/db`.
- **Date**: 2026-11-29
- **Status**: active

### AD-321
- **Decision**: Varas e comarcas viram uma **base única compartilhada**, sem `Tenant`: cidade e coordenadas pelo IBGE, órgãos novos vindos da leitura do DJEN, a base de TRTs carregada uma vez e os cadastros atuais fundidos. Qualquer escritório sugere correção, que vale na hora; os outros votam correto ou errado (um voto por escritório) e o valor mostrado é o de maior pontuação. **Ninguém exclui vara.** As observações ficam como nota do escritório. Detalhe em `.specs/features/prospeccao-djen/design.md` (etapa 1).
- **Reason**: decisão do usuário em 2026-11-30: a Prospecção precisa localizar órgãos por raio, e essa inteligência vale para todos; supera a escolha da perita de 2026-11-01 e a cópia por escritório planejada na RSV-05.
- **Trade-off**: um dado errado aparece para todos até ser votado; a exclusão deixa de existir.
- **Scope**: `packages/db`, `packages/contracts`, `apps/api/src/modules/case/`, `apps/web/src/routes/_private/court-divisions/`, `apps/worker`.
- **Date**: 2026-11-30
- **Status**: active (supersedes AD-151)

### AD-322
- **Decision**: Toda pessoa tem uma **atuação** obrigatória: perito, assistente técnico, ambos ou não atua como técnico. É escolhida no cadastro do escritório e no aceite do convite, editada em /account e mostrada em /users. Sem migração gradual: os usuários de produção são normalizados por script.
- **Reason**: decisão do usuário em 2026-11-30: a Prospecção mostra listas diferentes por atuação, e outras automações vão se personalizar por ela; o sistema está em MVP, então o campo nasce obrigatório.
- **Trade-off**: um passo a mais no cadastro e no convite.
- **Scope**: `packages/db` (User), `packages/contracts`, `apps/api/src/modules/identity/`, `apps/web` (cadastro, convite, /account, /users).
- **Date**: 2026-11-30
- **Status**: active

### AD-323
- **Decision**: A leitura do DJEN é **uma só para todos os escritórios**: o worker lê às 04:00 o dia anterior dos tribunais que tocam a área de alguém, grava publicações e processos **sem tenant**, classifica por **regras de texto** (base de termos revisada pela perita, termos novos sugeridos e aprovados pela equipe do Ethica) e o escritório guarda só o seu funil (`Lead`). A oportunidade não revive o `Opportunity` da AD-281.
- **Reason**: o custo cresce por tribunal, não por cliente; uma área já lida aparece na hora para outro escritório; regras têm custo zero e são explicáveis, e a IA não resolveria a falta de especialidade no texto.
- **Trade-off**: dados de pessoas numa base sem dono (retenção de 90 dias sem uso); regras erram em texto incomum, por isso o trecho original sempre aparece.
- **Scope**: `packages/djen` (novo), `packages/db`, `apps/worker`, `apps/api/src/modules/prospecting/` (novo), `apps/web`.
- **Date**: 2026-11-30
- **Status**: active

### AD-324
- **Decision**: Toda a hospedagem (API, web, worker) migra para a **Hosteg**, no Brasil, em vez de um servidor à parte só para o DJEN.
- **Reason**: decisão do usuário em 2026-11-30: a API do DJEN recusa IP de fora do Brasil; com tudo no Brasil o worker de sempre lê o DJEN, sem caso especial.
- **Trade-off**: uma migração de infraestrutura antes da leitura do DJEN ir para produção.
- **Scope**: infraestrutura (deploy), `RUN_BOOK.md`.
- **Date**: 2026-11-30
- **Status**: active

### AD-325
- **Decision**: Nas sugestões da vara (AD-321), **um escritório apoia um valor por campo**: ao sugerir um valor ou votar "correto" nele pela lista, os votos "correto" dele nos outros valores do mesmo campo saem e as pontuações são recalculadas antes de escolher o vencedor. Os votos "errado" ficam.
- **Reason**: revisão final da etapa 1 (2026-11-30): sem isso, o escritório que trocava A por B e voltava para A empatava os dois e o desempate pela mais recente mantinha B, ou seja, desfazer não desfazia.
- **Trade-off**: a regra vale também para o voto "correto" pela lista de sugestões (ele tira o voto "correto" do mesmo escritório nos outros valores do campo); o escritório não consegue apoiar dois valores do mesmo campo ao mesmo tempo.
- **Scope**: `apps/api/src/modules/case/court-division.service.ts`.
- **Date**: 2026-11-30
- **Status**: active

### AD-326
- **Decision**: A base do DJEN (sem tenant, AD-323) guarda um processo até **90 dias depois da última etapa** lida; ele sai junto com as publicações dele, e publicação de processo ainda vivo fica, mesmo antiga. Base legal: dado público do diário oficial, usado para a finalidade profissional de oferecer assistência técnica às partes; guarda-se só o que a tela mostra (texto limpo, partes, advogados, perito e etapas).
- **Reason**: revisão final da etapa 3 (2026-11-30): apagar a publicação pelo dia dela tirava o trecho original de etapas que o processo ainda mostra.
- **Trade-off**: processo com etapa nova a cada poucas semanas fica na base indefinidamente; o tamanho será medido antes da Hosteg (`docs/roadmap.md`).
- **Scope**: `apps/worker/src/jobs/djen-read.ts` (`planDjenRead`).
- **Date**: 2026-11-30
- **Status**: active

### AD-327
- **Decision**: A **assistência técnica** (`serviceType: 'technical_assistance'`) mostra, além do contratante, a seção "Processo" (número, tribunal, vara, comarca e data de autuação, com o "Buscar no tribunal" ao lado do número) e a seção "Partes" no cadastro e na edição; o detalhe mostra o Juízo e as Partes quando preenchidos. O número do processo e o tribunal seguem opcionais para ela, e a esfera continua só na perícia. Parceria e serviço particular seguem só com o contratante. Supersede a parte da AD-178 e da AD-310 que escondia processo, vara e partes na assistência.
- **Reason**: pedido do usuário (2026-11-30): a assistência técnica nasce de um processo judicial; o "Fechar" da Prospecção já preenche processo, vara e partes, que ficavam escondidos na tela.
- **Trade-off**: o formulário da assistência fica mais longo; a lista de serviços continua mostrando o contratante na coluna de cliente/comarca.
- **Scope**: `apps/web/src/routes/_private/expert-cases/@components/case-form-fields.tsx`, `apps/web/src/routes/_private/expert-cases/details/@components/case-details-view.tsx`.
- **Date**: 2026-11-30
- **Status**: active

### AD-328
- **Decision**: Até a Hosteg (AD-324), a leitura do DJEN dos tribunais (`djen_read_court`) roda num **computador da equipe com IP do Brasil**, num container Docker (`docker-compose.djen.yml`) ligado à fila e ao banco de produção. A variável `WORKER_DJEN` do worker escolhe o que cada processo pega da fila: `skip` (Railway: tudo, inclusive o plano das 04:00 e o e-mail de termos, menos a leitura dos tribunais), `only` (computador: só a leitura dos tribunais, sem agendador) e, sem a variável, tudo. Na Hosteg a variável sai e um worker só volta a fazer tudo.
- **Reason**: pedido do usuário (2026-11-30): ter a Prospecção com dados reais antes da migração; o worker fala só com o banco, então basta outra máquina pegar esses jobs. Sem o filtro, a Railway pegaria a leitura (403 e pausa de uma hora) e o computador pegaria e-mails, lembretes e Datajud.
- **Trade-off**: as oportunidades chegam quando o computador está ligado (fora disso os jobs esperam na fila e a carga de 15 dias cobre os dias perdidos); a credencial do `ethica-worker` de produção fica num arquivo local (`.env.djen.local`, fora do git); um job cortado pelo computador dormindo volta só no plano do dia seguinte.
- **Scope**: `apps/worker/src/config/env.config.ts`, `apps/worker/src/queue/queue.ts`, `apps/worker/src/server.ts`, `docker-compose.djen.yml`, variável `WORKER_DJEN` do worker na Railway.
- **Date**: 2026-11-30
- **Status**: active

### AD-329
- **Decision**: O pacote completo (`complete_monthly` R$ 120,00 e `complete_yearly` R$ 1.224,00) é uma assinatura de cartão como as outras e entra em `AUTOMATION_PLANS` e na lista nova `PROSPECTING_PLANS`. O pagamento estende `accessUntil`, `automationUntil` e `prospectingUntil` (campo novo do `Tenant`), e o estorno devolve só as datas dos módulos do plano. Toda rota de `/prospecting` exige o pacote (403 `prospecting_required`, `ensureProspecting`), a leitura do DJEN só conta áreas de escritórios com o pacote em dia, e o web mostra a oferta no layout `/prospecting` sem chamar a API. O `/billing?upgrade=` passa a dizer o módulo (`automation` ou `prospecting`), e o `upgrade=true` sai.
- **Reason**: etapa 5 do design (`.specs/features/prospeccao-djen/design.md`): uma data por módulo, igual à Automação, deixa o plano de R$ 80 à venda sem a Prospecção e permite somar módulos depois (a Automação DJEN) sem um novo tipo de regra.
- **Trade-off**: em produção nenhum escritório tem o pacote ao subir, então a Prospecção fica fechada para todos até alguém pagar ou ter a data gravada à mão. O aviso de vencimento no sino existe só para a Automação.
- **Scope**: `packages/contracts/src/schemas/billing.schema.ts`, `packages/db/src/models/tenant.model.ts`, `apps/api/src/modules/identity/billing.*`, `apps/api/src/modules/prospecting/prospecting.{controller,router}.ts`, `apps/worker/src/jobs/djen-read.ts`, `apps/web/src/routes/_public/billing/`, `apps/web/src/routes/_private/prospecting/route.tsx`, `apps/web/src/components/plan-offer.tsx`.
- **Date**: 2026-11-30
- **Status**: active

### AD-330
- **Decision**: Cada processo da Prospecção tem a página `/prospecting/details?processNumber=`, aberta pela linha das duas listas, no lugar do diálogo do funil. Ela traz a leitura do processo (tribunal, vara ou órgão, etapa aberta e prazo, especialidade, responsável) e, em blocos recolhíveis, partes, advogados (OAB, lado, atalhos de busca e "já trabalhamos juntos"), peritos, etapas e até 20 publicações; embaixo, para quem tem `prospecting.update`, o formulário da oportunidade sempre aberto, salvo pelo Salvar do cabeçalho e do rodapé, com Descartar (volta à lista) e Fechar. A API ganha `GET /prospecting/leads/:processNumber` (`prospecting.view`, pacote exigido), em que vara e etapa aberta são opcionais. As listas perdem as colunas Partes e Advogados e deixam de mandar partes e advogados e de contar os serviços em comum. Estende ao funil da Prospecção a edição na página de detalhe que a AD-312 deu ao lançamento.
- **Reason**: pedido do usuário (2026-12-01): as colunas de partes e advogados deixavam a lista larga e confusa, e o padrão do lançamento (ler e editar na mesma página) se lê melhor que um diálogo.
- **Trade-off**: abrir um processo troca de página em vez de abrir por cima da lista. O voltar do navegador e o Descartar devolvem a lista como estava (aba e filtros, pelo histórico); o breadcrumb volta à lista sem os filtros.
- **Scope**: `apps/api/src/modules/prospecting/`, `apps/web/src/query/prospecting.ts`, `apps/web/src/routes/_private/prospecting/`.
- **Date**: 2026-12-01
- **Status**: active

### AD-331
- **Decision**: Cada vara tem a página `/court-divisions/details?id=`, aberta pela linha da lista, no lugar das janelas de sugestões, de "Sugerir alteração" e da nota do escritório. A página traz a vara na faixa de dados (tribunal, cidade, telefones, e-mail, balcão virtual, endereço e a nota do escritório; preenchidos primeiro e vazios esmaecidos, AD-238), o bloco Sugestões com os votos e, para quem tem `court_divisions.update`, o formulário sempre aberto embaixo: os campos compartilhados vão como sugestão só do que mudou (AD-321) e a nota é salva à parte, ambos pelo Salvar do cabeçalho e do rodapé (AD-312). O cadastro de vara nova e a importação seguem em janela. A API ganha `GET /court-divisions/:id` (`court_divisions.view`), com a nota do escritório. Na mesma linha, a página da parte troca o bloco de contato pela faixa de dados, como a página do serviço, e a linha do Mapa da Logística abre o registro da vistoria.
- **Reason**: pedido do usuário (2026-12-01): o mesmo padrão da página do lançamento e do processo da Prospecção (AD-330) para os cadastros, sem janelas.
- **Trade-off**: a lista de varas perdeu o menu da linha; votar ou sugerir pede abrir a página da vara.
- **Scope**: `apps/api/src/modules/case/court-division.{controller,router,service}.ts`, `apps/web/src/query/court-division.ts`, `apps/web/src/routes/_private/court-divisions/`, `apps/web/src/routes/_private/parties/details/index.tsx`, `apps/web/src/routes/_private/field/map/index.tsx`.
- **Date**: 2026-12-01
- **Status**: active

### AD-332
- **Decision**: O evento `case:deleted` leva, opcional, o `storage` da requisição que excluiu o serviço. O assinante de `documents` passa a apagar os laudos do serviço como a exclusão de um laudo avulso: lê numa consulta os arquivos (PDF anexado e fotos), apaga os laudos, remove cada arquivo do bucket e devolve os bytes à cota do escritório, inclusive os laudos concluídos (AD-126).
- **Reason**: levantamento de processos por evento (2026-12-01): `deleteByCase` só apagava os documentos no banco, deixando os arquivos no bucket e a cota do escritório ocupada para sempre. O `registerAllSubscribers()` é idempotente e o primeiro `buildApp()` fixaria o storage do processo; no payload vai o storage de quem de fato excluiu.
- **Trade-off**: o payload deixa de ser só dado e carrega um provider, aceitável só porque o bus é interno ao processo (AD-039, AD-002). Falha ao remover do bucket é ignorada e a cota volta assim mesmo, como no `deleteReport`. Compromissos e mídias da vistoria do serviço excluído continuam (perdem só o vínculo).
- **Scope**: `apps/api/src/events/event-types.ts`, `apps/api/src/events/subscribers/documents.subscriber.ts`, `apps/api/src/modules/case/case.service.ts`, `apps/api/src/modules/documents/report.{service,repository}.ts`.
- **Date**: 2026-12-01
- **Status**: active

### AD-333
- **Decision**: Membros do escritório ganham, além de desativar e reativar, a **exclusão definitiva**: `DELETE /auth/users/:id` apaga o `User` com as sessões, passkeys, assinaturas de push e chaves de acesso, e emite `user:deleted`, cujo assinante em `prospecting` apaga as oportunidades e as áreas da pessoa. Desativar (`PATCH /auth/users/:id/active`) encerra as sessões, as passkeys e as assinaturas de push e mantém o resto; reativada, a pessoa cadastra o aparelho de novo pela chave de acesso. Editar (`PATCH /auth/users/:id`) grava nome, perfil e matriz de uma vez e substitui `PATCH /auth/users/:id/permissions`. Convites pendentes: `GET` e `DELETE /tenant/invites/:id`; reenviar é o próprio convite (FND-13). Editar vale só para gestor e operador (`422 admin_has_all_permissions`); desativar e excluir valem para qualquer pessoa do escritório, inclusive outro admin, menos quem age (`422 own_account_locked`), o que garante que sempre sobra um admin.
- **Reason**: pedido do usuário (2026-12-01): "crie junto o processo de desativar ou excluir usuário do escritório", com exclusão de verdade, oportunidades e áreas apagadas na exclusão e todo o resto da spec de `gestao-membros`. Evento porque a resposta da exclusão não usa o que a prospecção apaga e `identity` não depende de ninguém (AD-039).
- **Trade-off**: depois da exclusão, o diário de bordo, o autor do laudo, quem leu ou decidiu uma notificação e o aviso às partes guardam um id sem pessoa e mostram o registro sem nome (referência ausente vira campo ausente). Falha do assinante deixa as oportunidades no banco, só com log. Supersede, na AD-148, "o membro nunca é apagado" e a pergunta ao trocar o perfil (o diálogo põe o preset do perfil novo na matriz e o admin ajusta antes de salvar).
- **Scope**: `packages/contracts/src/schemas/permission.schema.ts`, `apps/api/src/modules/identity/{auth,invite}.*`, `apps/api/src/modules/prospecting/prospecting.{service,repository}.ts`, `apps/api/src/events/`, `apps/web/src/routes/_private/_admin/users/`.
- **Date**: 2026-12-01
- **Status**: active

### AD-334
- **Decision**: Anexo do serviço, foto/áudio/assinatura da vistoria, foto do rascunho do laudo e PDF de laudo anexado passam a ir **direto do navegador ao bucket**, por link assinado (presigned URL) de **15 minutos**, assinado com a sessão do papel do escritório (AD-202). Envio em três passos repetíveis: pedir o link (a API confere permissão e limites, reserva a cota e grava um `PendingUpload`), PUT ao bucket, confirmar (a API lê o começo do arquivo com `GetObject` + `Range`, confere tamanho real, tipo e assinatura do formato; se não bate, apaga e devolve a cota). O link é **PUT com `Content-Type` e `Content-Length` assinados** (`signableHeaders` explícito), não POST com política. Pendente nunca confirmado é acertado (arquivo apagado, cota devolvida) quando o mesmo escritório pede outro link. Leitura: `<img>`/`<audio>` seguem no endereço da API, que responde 302 para o link; download por `fetch` recebe `{ url, name }` e baixa sem credencial. Logos, importações e o que a API monta (PDF/Word, fotos e logo no PDF, ZIP) continuam pela API.
- **Reason**: pedido do usuário (prompt de 2026-12-01, respostas em 2026-12-02): tirar da API e do repasse da Vercel arquivos de até 50 MB. PUT porque o navegador sabe o tamanho exato e o envio já é `fetch` com o corpo; testado no RustFS: sem `signableHeaders` o presigner só assina `content-length` e o tipo errado passa. Leitura parcial em vez de `HeadObject` porque este só devolve o tipo declarado. Acerto no próximo pedido porque o worker não acessa o bucket nem importa nada da API.
- **Trade-off**: supersede da **AD-120** só "servidos só pela API (sem URL pública ou assinada)" para esses quatro tipos de arquivo. Um pendente esquecido segura a cota até o escritório pedir outro link. O link pode sobrescrever a mesma chave até vencer, mesmo depois de confirmado. Exige CORS no bucket com a origem do app (AD-335); sem ela o envio direto não funciona em produção.
- **Scope**: `apps/api/src/providers/file-storage.ts`, `packages/db/src/models/pending-upload.model.ts`, `apps/api/src/modules/{identity,case,agenda,documents}/`, `packages/contracts`, `apps/web/src/lib/api/client.api.ts`, `apps/web/src/lib/offline/sync.ts`, `apps/web/src/query/report.ts`; detalhe em `.specs/features/arquivos-s3/design.md`.
- **Date**: 2026-12-02
- **Status**: active

### AD-335
- **Decision**: No bucket `ethica-files-*` (`infra/aws/file-storage.yml`), versão sobrescrita ou apagada fica **14 dias** (`NoncurrentDays: 14`), e o CORS vale só para as origens do parâmetro `AppOrigins` (`GET`, `PUT`, `HEAD`, cabeçalho `content-type`); vazio, o bucket fica sem CORS. Local, o mesmo CORS vai no bucket `ethica` do RustFS.
- **Reason**: pedido do usuário (2026-12-01): menos espaço pago além da cota lógica; CORS necessário para o envio direto (AD-334) e restrito ao app.
- **Trade-off**: supersede da **AD-202** só os 30 dias das versões antigas: arquivo apagado por engano só volta por 14 dias. O app ainda não tem domínio próprio, então `AppOrigins` fica pendente (roadmap). A stack é atualizada pelo usuário: a chave do `.env.prod.local` (`ethica-files-api`) não altera a stack.
- **Scope**: `infra/aws/file-storage.yml`, `RUN_BOOK.md`.
- **Date**: 2026-12-02
- **Status**: active

### AD-336
- **Decision**: O `Map` de clientes S3 por escritório em `apps/api/src/providers/file-storage.ts` guarda no máximo 100 clientes: ler move o escritório para o fim, e o mais antigo sai com `destroy()`. Antes de assinar um link, a credencial do escritório precisa valer pelo menos 15 minutos; senão o cliente é recriado (sessão nova do papel).
- **Reason**: pedido do usuário (2026-12-01): o `Map` crescia para sempre. O link assinado morre com a sessão do papel (até 1 hora, AD-202), e um link de 15 minutos não pode nascer de uma sessão que vence antes.
- **Trade-off**: escritório que volta depois de sair do `Map` assume o papel de novo (uma chamada ao STS). Sem camada nova: o próprio `Map` faz a ordem de uso.
- **Scope**: `apps/api/src/providers/file-storage.ts`.
- **Date**: 2026-12-02
- **Status**: active

### AD-337
- **Decision**: "Registrar a entrega" do laudo (`fileDelivery` em `apps/api/src/modules/documents/report.service.ts`) **continua chamada direta**, não vira evento `report:delivered`.
- **Reason**: pela própria AD-039, evento só para efeito do qual a resposta não depende. Ao concluir ou anexar o laudo, a tela mostra logo em seguida a fase avançada e o prazo cumprido; com evento, a falha ficaria só no log e a fase poderia aparecer atrasada. Recomendação aceita pelo usuário em 2026-12-02.
- **Trade-off**: `documents` continua dependendo de `notifications` e `case` nesse ponto.
- **Scope**: `apps/api/src/modules/documents/report.service.ts`.
- **Date**: 2026-12-02
- **Status**: active

### AD-338
- **Decision**: `case:deleted` ganha assinante em `automation`, que apaga o `CaseCourtSync` do serviço, e em `prospecting`, que tira das oportunidades o vínculo (`lead.Case`) com o serviço excluído; a oportunidade continua.
- **Reason**: pendência do levantamento de processos por evento (roadmap, 2026-12-01); decisão do usuário em 2026-12-02. Evento porque a resposta da exclusão não usa o resultado (AD-039).
- **Trade-off**: falha do assinante só deixa log; o acompanhamento órfão não tem efeito (o worker parte dos serviços) e o vínculo órfão só aponta para um serviço que não existe.
- **Scope**: `apps/api/src/events/subscribers/`, `apps/api/src/modules/{automation,prospecting}/`.
- **Date**: 2026-12-02
- **Status**: active

### AD-339
- **Decision**: Toda infraestrutura do Ethica fica em **São Paulo** (`sa-east-1` na AWS e a região de São Paulo em qualquer outro provedor). O bucket de arquivos sai do projeto da AWS de us-east-2 (conta 677296948879) para a **conta pessoal do usuário (838329745472)**, numa stack `ethica-files` em sa-east-1, com o mesmo modelo `infra/aws/file-storage.yml` (bucket `ethica-files-838329745472`, usuário `ethica-files-api`, papel `ethica-files-tenant`). O modelo recusa ser publicado fora de sa-east-1 (regra `SaoPauloOnly`). Os nomes saem do nome da stack, que é provisório como o nome do produto: trocar o nome é publicar uma stack nova, copiar os arquivos e trocar as variáveis (`RUN_BOOK.md`, "Trocar o nome do produto na infra"). O Atlas já está em `SA_EAST_1`. Exceção conhecida: API e worker na Railway, que não tem região no Brasil, até a Hosteg (AD-324). A web na Vercel é só arquivo estático com rewrite, sem região.
- **Reason**: pedido do usuário em 2026-12-03 ("migrar TUDO para sa-east-1", antes de publicar o envio direto). Com a AD-334 o navegador fala direto com o bucket: São Paulo fica perto de quem usa, e os dados dos escritórios ficam no Brasil. O projeto da AWS ("Sign up for AWS (new)") só oferece us-east-2, eu-north-1 e ap-southeast-2, com a região travada por uma política da AWS; liberar outra região exige sair do plano gratuito e ativar os recursos avançados, sem volta. O usuário escolheu a conta pessoal, que limpou para isso.
- **Trade-off**: supersede da **AD-202** a região, a conta e o nome do bucket; o resto (papel por escritório, usuário sem acesso direto, bucket privado) vale igual. A conta pessoal é cobrada por uso (centavos com 1 GB por escritório) e o login de administrador hoje é o root pelo `aws login`. O projeto antigo ("Ready Set Build") sai depois da conferência em produção.
- **Scope**: `infra/aws/file-storage.yml`, `RUN_BOOK.md`, `AGENTS.md`, variáveis `S3_*` da Railway e do `.env.prod.local`.
- **Date**: 2026-12-03
- **Status**: active

### AD-340
- **Decision**: Todo arquivo de um serviço fica em `tenants/<tenantId>/cases/<caseId>/` (`attachments/`, `inspections/<appointmentId>/`, `reports/<reportId>/`, `reports/files/`) e o do escritório em `tenants/<tenantId>/office/` (`logo/`, `signatories/<id>/`). Excluir o serviço apaga a pasta inteira de uma vez (`removeFolder`: listagem + `DeleteObjects`) e cada módulo devolve à cota os bytes dos próprios registros pelo `case:deleted`; a vistoria dos compromissos do serviço sai junto e o compromisso fica na agenda sem o serviço. Antes, a tela mostra anexos, laudos, vistorias e fotos que vão sair e pede "estou ciente". Vistoria (registro e mídia) só em compromisso ligado a um serviço. Trocar o serviço de um compromisso move as mídias da vistoria para a pasta do novo (`move`: cópia + exclusão). O pedido do link do laudo anexado leva o serviço. PDF e Word do laudo seguem montados na hora.
- **Reason**: respostas da perita em 2026-12-03 às cinco perguntas de `.specs/features/producao-api/plans/2026-12-03-pastas-por-servico.md` (PRD-01). Uma exclusão por prefixo não deixa arquivo perdido, e a vistoria de um serviço apagado ocupava espaço sem aparecer em lugar nenhum.
- **Trade-off**: supersede da **AD-146** a forma das subpastas (anexos em `attachments/`, logos dentro de `office/`) e da **AD-332** o `storage` no payload do `case:deleted` e a frase "compromissos e mídias da vistoria do serviço excluído continuam". Mídia confirmada durante a troca de serviço fica na pasta do anterior (o registro guarda a chave certa). Os 7 arquivos já gravados em produção são movidos à mão depois do deploy, com o OK do usuário, sem script.
- **Scope**: `apps/api/src/providers/{file-storage,memory-file-storage}.ts`, `apps/api/src/modules/{case,agenda,documents,identity}/`, `apps/api/src/events/`, `packages/contracts`, `apps/web/src/routes/_private/expert-cases/details/`, `apps/web/src/routes/_private/field/inspections/details/`, `apps/web/src/query/report.ts`.
- **Date**: 2026-12-03
- **Status**: active

### AD-341
- **Decision**: Depois do estorno ou chargeback de uma cobrança (AD-232), a API lê as últimas cobranças do escritório no Asaas (a mesma leitura da tela de planos, CHK-14) e reaplica cada uma ainda paga, fora a estornada: o período que outro pagamento paga volta. Asaas fora do ar deixa o acesso como o estorno deixou; a tela de planos ou o próximo webhook tenta de novo.
- **Reason**: roadmap de 2026-12-05 (`cadastro-checkout`): com avulsa e assinatura valendo juntas, estornar uma fechava o acesso que a outra pagava.
- **Trade-off**: supersede o trade-off da **AD-232** sem guardar os pagamentos no banco; a leitura cobre as 10 cobranças mais recentes do cliente no Asaas.
- **Scope**: `apps/api/src/modules/identity/billing.{service,controller}.ts`.
- **Date**: 2026-12-05
- **Status**: active

### AD-342
- **Decision**: A rodada de hora em hora do resumo do dia lê numa consulta só quem já recebeu o `digest:<dia>` (por canal, e-mail e push, `sentAt` gravado) entre os destinatários da rodada, pelo índice único `{ User, channel, key }`, e pula essas pessoas antes de montar e tentar a trava. A trava por pessoa (`deliverOnce`) continua valendo para quem ainda não recebeu, e é ela que impede o envio duplo entre duas rodadas ao mesmo tempo.
- **Reason**: roadmap (`central-notificacoes`, revisão de escala de 2026-11-25): a cada rodada, cada pessoa já atendida refazia a inserção recusada e o `findOneAndUpdate` da trava, com custo de pessoas × 17 rodadas por dia.
- **Trade-off**: supersede da **AD-147** a tentativa da trava pessoa a pessoa em toda rodada; a trava e o envio a partir das 07:00 seguem iguais.
- **Scope**: `apps/worker/src/jobs/email-digest.ts`, `apps/worker/src/queue/delivery-lock.ts`.
- **Date**: 2026-12-05
- **Status**: active

### AD-343
- **Decision**: "Já trabalhamos juntos (N)" vale para parte e advogado: N é o número de serviços do escritório em que o cadastro aparece, em qualquer polo e de qualquer tipo de serviço, contado na hora (sem marca gravada). Aparece na lista `/parties` (coluna Serviços, também na exportação) e no detalhe `/parties/details` (selo ao lado do tipo), além da página do processo da Prospecção (pela OAB). A conta é do escritório, não da pessoa: o serviço não tem perito responsável gravado.
- **Reason**: pedido do usuário em 2026-12-05. O perito ou prestador precisa ser isento: quem já teve contato com uma empresa, pessoa ou advogado (em qualquer lado) não deve periciar ou prestar serviço envolvendo esse nome. Por isso conta qualquer polo, e não só o contratante. Advogado do DJEN só entra na base quando a oportunidade fecha e vira serviço (confirmado pelo usuário).
- **Trade-off**: sem campo gravado, a lista faz uma agregação a mais por página (só os ids da página). A conta é do escritório inteiro; por pessoa exigiria ligar o serviço ao perito.
- **Scope**: `apps/api/src/modules/case/party.service.ts`, `apps/web/src/query/party.ts`, `apps/web/src/routes/_private/parties/`.
- **Date**: 2026-12-05
- **Status**: active

### AD-344
- **Decision**: A página do processo da Prospecção marca também as partes (não só os advogados) com quem o escritório já trabalhou: a parte do DJEN, que chega sem CPF/CNPJ, casa com a parte cadastrada pela chave do nome (`partyNameKey`: sem caixa, acento nem espaço a mais). A marca de "já trabalhamos juntos", em todo lugar (Partes e advogados e Prospecção), é só um ponto amarelo ao lado do nome com tooltip "Possível impedimento · Já trabalhamos juntos (N)" (`apps/web/src/components/worked-together.tsx`), sem texto na linha e sem a coluna Serviços na lista (a exportação continua com ela).
- **Reason**: pedido do usuário em 2026-12-05, seguindo a AD-343: a isenção do perito vale para as partes do processo (autor e réu, reclamante e reclamada), e a marca deve ser discreta.
- **Trade-off**: casar pelo nome pode apontar um homônimo, por isso o texto diz "possível". Cadastro antigo sem `nameKey` não casa até "Juntar repetidos" regravá-lo. Supersede da **AD-343** a coluna Serviços e o selo com texto; o advogado do processo passa de selo verde (relação) a ponto amarelo (impedimento).
- **Scope**: `apps/api/src/modules/case/party.{service,repository}.ts`, `apps/api/src/modules/prospecting/prospecting.{service,schema}.ts`, `apps/web/src/components/worked-together.tsx`, `apps/web/src/routes/_private/{parties,prospecting/details}/`.
- **Date**: 2026-12-05
- **Status**: active

### AD-345
- **Decision**: A edição do serviço confere o honorário novo contra o que já foi recebido **antes** de gravar e de emitir `case:fixed_fees`: abaixo do recebido, `CustomError('amount_below_received', 422)` e nada muda. O `case` lê o recebido pela função de leitura `receivedOnCaseFee` em `packages/db/src/financeReads.ts` (mesmo critério de `findFixedFee` e da soma das parcelas do Financeiro), no padrão da AD-265. A recusa do Financeiro em `postFixedFees` continua como segunda barreira.
- **Reason**: pedido do usuário em 2026-12-05: a regra de negócio valida e devolve o erro antes de operar; só com tudo certo o serviço grava e emite o evento. Antes, o serviço gravava o valor novo, o assinante do Financeiro recusava e o erro ficava só no log (o evento é fire-and-forget, AD-039), com serviço e lançamento divergentes e a tela dizendo "salvo". Chamar o service de `finance` fecharia um ciclo (`finance` → `case`).
- **Trade-off**: mais uma leitura entre módulos fora do service dono (exceção controlada da AD-265); a regra "só leitura" fica no código e na revisão.
- **Scope**: `packages/db/src/{financeReads,index}.ts`, `apps/api/src/modules/case/{case.service,case.router.e2e.test}.ts`.
- **Date**: 2026-12-05
- **Status**: active

### AD-346
- **Decision**: Na rosca de composição (`apps/web/src/components/composition-donut.tsx`), a explicação de cada parte (`hint`) passa do ícone "?" ao lado do rótulo da legenda para o tooltip da fatia: passar o mouse numa parte mostra nome, valor e o que ela é. As categorias de "De onde vem o dinheiro" e "Para onde vai o dinheiro" viram link na legenda, no mesmo molde do Mix de serviços (`render: <Link …/>`), para `/finance?kind=…&category=…`. O Financeiro aceita `category` na busca e mostra o filtro Categoria na barra da tabela (as categorias da natureza escolhida, ou as duas em grupos; trocar a natureza tira a categoria da outra). Supersede a parte "categorias sem drill-down" da AD-253.
- **Reason**: escolha do usuário em 2026-12-05: a explicação vai para a fatia e o link segue o padrão já estabelecido pelo Mix de serviços. O "?" dentro da linha com link seria um botão dentro de um link.
- **Trade-off**: a explicação passa a depender do mouse sobre a fatia e deixa de ser alcançável pelo teclado. O Dashboard soma pela data do recebimento no período e a lista filtra pela categoria, sem o período: a soma da lista pode não bater com o número da rosca.
- **Scope**: `apps/web/src/components/composition-donut.tsx`, `apps/web/src/routes/_private/dashboard/index.tsx`, `apps/web/src/routes/_private/finance/{@interface,@hooks,@components}/`, `apps/web/src/lib/helpers/translate.helper.ts`.
- **Date**: 2026-12-05
- **Status**: active

### AD-347
- **Decision**: O escritório ganha o campo **Cidade** (`Tenant.city`, até 80 caracteres, em Escritório junto do cabeçalho e do rodapé, `updateOfficeSchema.city`). Preenchido, o marcador `[DATA_EXTENSO]` passa a sair "Itajaí/SC, 5 de dezembro de 2026" — no fecho do laudo e na capa, que já usam esse marcador —, e o novo marcador `[CIDADE]` sai sozinho. Em branco, tudo como antes. Supersede a parte "a cidade antes da data não existe no cadastro" da AD-203.
- **Reason**: escolha do usuário em 2026-12-05 (opção A da página `.specs/plans/2026-12-05-pendencias-para-decidir.html`): o modelo da perita (AD-203) fecha com o local e a data da assinatura. Pôr a cidade no próprio `[DATA_EXTENSO]` alcança os modelos e laudos já salvos, que guardam o texto `[DATA_EXTENSO].`, sem migrar nada em produção.
- **Trade-off**: o nome `[DATA_EXTENSO]` passa a trazer também o local; um modelo que escreva `[CIDADE], [DATA_EXTENSO]` repete a cidade. Uma cidade só por escritório, mesmo com peritos em cidades diferentes.
- **Scope**: `packages/db/src/models/tenant.model.ts`, `packages/contracts/src/schemas/{document,report}.schema.ts`, `apps/api/src/modules/identity/office.{schema,repository,service}.ts`, `apps/api/src/modules/documents/report.variables.ts`, `apps/web/src/routes/_private/_admin/office/`, `apps/web/src/components/report-labels.ts`, `docs/glossary.md`.
- **Date**: 2026-12-05
- **Status**: active

### AD-348
- **Decision**: Toda exclusão que entra no diário de bordo (AD-134) responde com o nome do que apagou, numa das chaves que o middleware já lê (`processNumber`, `title`, `name`, `description`): serviço, anexo do serviço (nome do arquivo), compromisso, lançamento, laudo, modelo de laudo, responsável técnico e prazo ou alerta. O middleware não muda. Onde o service não tinha o registro em mãos, o repository troca `deleteOne` por `findOneAndDelete` com projeção do nome, numa consulta só. No Histórico de auditoria, a linha de uma exclusão não vira link, porque o registro não existe mais. A troca de permissões não precisou de nada: desde a `gestao-membros` ela vai junto da edição do membro (`PATCH /users/:id`), que já responde com o nome dele; a rota `/users/:id/permissions`, a das linhas antigas sem nome, não existe mais.
- **Reason**: escolha do usuário em 2026-12-05 (opção A da página `.specs/plans/2026-12-05-pendencias-para-decidir.html`). O rótulo nasce da própria resposta, como na criação e na edição, sem segunda consulta nem regra nova no middleware.
- **Trade-off**: vale daqui para a frente. As exclusões já gravadas, inclusive em produção, continuam sem nome. Ficam sem nome a área da Prospecção (não tem campo de nome) e a foto da vistoria (o caminho dela tem um id que não é ObjectId e vira `resource`, defeito à parte no roadmap).
- **Scope**: `apps/api/src/modules/{case/case,agenda/{appointment,inspection},finance/transaction,documents/{report,template,signatory},notifications/notification}.{controller,service,repository}.ts`, `apps/api/src/modules/identity/activity-log.router.e2e.test.ts`, `apps/web/src/routes/_private/_admin/activity-log/@utils/activity-log-columns.tsx`.
- **Date**: 2026-12-05
- **Status**: active

### AD-349
- **Decision**: A exportação de dados (DOC-04, AD-122) leva também o `historico-auditoria.csv`, o diário de bordo inteiro do escritório (AD-134), do mais novo ao mais antigo: quando, quem (id e nome), módulo, recurso, ação, registro e nome do registro. A própria exportação entra no diário depois que o arquivo sai, então não aparece nele.
- **Reason**: pedido do usuário em 2026-12-05 (pendência da página `.specs/plans/2026-12-05-pendencias-para-decidir.html`). A exportação já é só do admin, o mesmo papel que vê o Histórico de auditoria, então o arquivo não abre nada novo a ninguém.
- **Trade-off**: o diário inteiro numa leitura só, sem limite de período; um escritório com anos de uso gera um CSV grande dentro do ZIP.
- **Scope**: `apps/api/src/modules/identity/activity-log.{repository,service}.ts`, `apps/api/src/modules/documents/documents.service.ts`, `apps/web/src/lib/helpers/translate.helper.ts` (`export_data_description`).
- **Date**: 2026-12-05
- **Status**: active

### AD-350
- **Decision**: Na busca das listas do `apps/web`, filtro de valor fechado (enum, sozinho ou em lista) que chega fora do formato pela URL vira "sem filtro" (`.catch(undefined)`), como já faziam Dashboard e Prospecção. Vale para Financeiro (natureza, status, categoria), Serviços, Notificações, Varas, Automação e Histórico de auditoria.
- **Reason**: na validação de 2026-12-05, `/finance?category=xyz` e `/activity-log?action=delete` derrubavam a tela inteira com "Something went wrong!". Um link velho, colado ou escrito à mão não pode tirar a pessoa da lista.
- **Trade-off**: o valor errado some em silêncio, sem aviso; a pessoa vê a lista sem aquele filtro.
- **Scope**: `apps/web/src/routes/_private/{finance,expert-cases,notifications,court-divisions,automation,_admin/activity-log}/@interface/*.interface.ts`.
- **Date**: 2026-12-05
- **Status**: active

### AD-351
- **Decision**: A assinatura do escritório nasce no Asaas com o plano na `externalReference`, que toda cobrança dela herda. O pagamento, o estorno e o chargeback de uma cobrança de assinatura valem pelo plano que a própria cobrança traz, seja a assinatura a atual ou uma já trocada. Cobrança sem o plano (assinatura criada antes desta decisão) só vale enquanto a assinatura dela for a atual, pelo `subscriptionPlan` gravado, como antes.
- **Reason**: escolha do usuário em 2026-12-06, depois da bateria no sandbox: com o Ethica lembrando só da assinatura atual, o completo pago e trocado antes da confirmação não liberava nada, e o anual estornado depois de um upgrade deixava um ano de acesso e Automação. A alternativa de bloquear a troca com pagamento pendente resolvia só o primeiro caso.
- **Trade-off**: supersede a regra "cobrança de assinatura trocada é ignorada" (CHK-08 da `cadastro-checkout`) sem guardar a lista de assinaturas no banco: o plano vem do Asaas. Assinaturas que já existiam sem a referência seguem com a regra antiga até serem trocadas ou receberem a referência no Asaas.
- **Scope**: `apps/api/src/providers/asaas-client.ts`, `apps/api/src/modules/identity/billing.service.ts`.
- **Date**: 2026-12-06
- **Status**: active

### AD-352
- **Decision**: A conferência das cobranças no Asaas pela tela de planos (CHK-14, AD-251) roda também com o acesso aberto enquanto houver uma cobrança criada nos últimos 7 dias à espera (`billing.pendingSince`), que é o caso do upgrade para a Automação ou a Prospecção. Com o acesso fechado segue como antes (primeiro pagamento ou renovação do cartão). O limite de uma consulta a cada 30 s por escritório continua.
- **Reason**: teste pela tela em 2026-12-06: o upgrade pago com o acesso aberto só entrava pelo webhook. Sem ele (dev, ou webhook atrasado em produção) a tela seguia oferecendo o mesmo plano, convidando a pagar de novo.
- **Trade-off**: amplia a regra de quando a tela consulta o Asaas, sem mudar o que ela aplica (só estende, como o webhook). Uma cobrança abandonada faz a tela consultar o Asaas por até 7 dias enquanto alguém a mantiver aberta.
- **Scope**: `apps/api/src/modules/identity/billing.service.ts`.
- **Date**: 2026-12-06
- **Status**: active

### AD-353
- **Decision**: O acompanhamento no tribunal passa a incluir os processos de TJ (perícias cíveis e assistências com processo estadual): todo número de TRT, TRF ou TJ é acompanhado, e `TRACKED_COURT_TYPES` sai do código. O tribunal do Distrito Federal é `TJDFT` (o índice `api_publica_tjdf` não existe). Supersede o item (1) da AD-277; o resto dela segue.
- **Reason**: pedido do usuário em 2026-12-06. A condição da AD-277 foi cumprida: os TJ respondem, no mesmo formato e com os mesmos códigos da TPU das regras (12548, 12165, 12176, 12169, 848, 466, 898; o alvará 60 + 73 visto no TJRS), e há fixture real do TJRS. Medição em `.specs/features/automacao-datajud/plans/2026-12-06-acompanhamento-tj.md`.
- **Trade-off**: as regras não foram revistas pela perita para o cível (o 12548, alvará de levantamento, comum nos TJ, só gera o aviso da AD-274); TJSP, TJSC, TJMS e TJPR recusam boa parte das consultas (504/429) e dependem das 12 tentativas do dia (AD-286), sem disjuntor por tribunal; o índice do CNJ estava de 4 a 7 semanas atrasado na medição, e o aviso chega com esse atraso. Serviço já gravado com o tribunal `TJDF` mantém o rótulo antigo (o acompanhamento usa o número, não o rótulo).
- **Scope**: `packages/contracts/src/schemas/court-process.schema.ts`, `packages/db/src/workerReads.ts`, `apps/api/src/modules/automation/automation.service.ts`, `packages/datajud/src/fixtures/tjrs-batch-by-number.json`.
- **Date**: 2026-12-06
- **Status**: active

### AD-354
- **Decision**: O **Feedback** (relato de problema ou sugestão de melhoria feito por quem está logado) chega ao Ethica **só por e-mail**: não é guardado no banco nem no bucket, não gera notificação, e quem relatou não acompanha situação nem recebe resposta; o que for corrigido ou aceito aparece no sistema, sem garantia de atendimento. A entrada fica nos três pontinhos do cabeçalho de **toda** página da área logada ("Reportar um problema" e "Sugerir melhoria", uma janela só), e as falhas do sistema (página que quebra, aviso de erro inesperado) oferecem o envio do erro. Vão junto, sem digitar, quem enviou, o escritório, a tela e o aparelho, lidos da sessão no servidor; até 3 imagens seguem como anexo do e-mail. Limite de 10 relatos por pessoa a cada hora; na falha do envio a janela preserva o conteúdo. O termo `Feedback` evita `Report` (laudo) e `Suggestion` (Datajud).
- **Reason**: respostas do usuário em 2026-12-06 às perguntas da spec `feedback-usuario`. O usuário quer só ser avisado por e-mail e decidir o que implementar, sem fila de atendimento dentro do produto.
- **Trade-off**: sem relato guardado não há histórico, lista para o administrador da plataforma nem como evitar relato repetido; um e-mail que falha só não se perde enquanto a janela está aberta. Toda página passa a ter o menu "…", inclusive as cerca de 30 que hoje não têm. O relato pode levar dado de cliente do escritório (identificador e texto de busca no endereço da tela, print) para a caixa do Ethica: a Política de privacidade precisa citar.
- **Scope**: `.specs/features/feedback-usuario/spec.md`, `docs/glossary.md`; a seguir `apps/web` (menu de página, janela, tela de erro), `apps/api` (módulo novo), `packages/contracts`, `packages/mail` (anexo).
- **Date**: 2026-12-06
- **Status**: active

### AD-355
- **Decision**: Disjuntor por tribunal no Datajud feito na fila que já existe, sem estado novo: (1) o lote `court_refresh_batch` tenta até o dia dele acabar (`BATCH_MAX_ATTEMPTS` 48, uma a cada 30 minutos por 24 horas) e, retirado da fila com o dia vencido, termina sem chamar o Datajud; (2) quando um lote falha com `DatajudRetryableError`, os outros lotes do mesmo tribunal que estão na fila têm o `runAt` empurrado 60 minutos (mais que a maior espera da fila), sem serem retirados e sem gastar tentativa, e voltam para agora quando o tribunal responde; o lote que falhou é a consulta de teste, na espera crescente que a fila já tem; (3) abre na primeira falha, sem contador nem estados; (4) 400, 401, 403 e 404 (`DatajudError`) encerram o lote do dia em vez de voltar para a fila; (5) a busca na hora da API fica fora; (6) log `worker.court_held`, `expired: true` e `refused: true`, sem métrica nova e sem mudança na tela. Supersede o limite de 12 tentativas da AD-286 (o `maxAttempts` por job segue) e fecha o trade-off da AD-277 quanto ao disjuntor. Spec: `.specs/features/disjuntor-datajud/spec.md`.
- **Reason**: logs da Railway e fila de produção de 28/11 a 06/12: em 2 de 9 dias (01/12 e 02/12) o único lote do TRT16 gastou as 12 tentativas antes das 09:05 de Brasília e o processo ficou sem consulta; a perda é o limite acabar cedo, não lotes irmãos insistindo (não há tribunal com dois lotes). O estado no `runAt` sobrevive aos reinícios do worker (17 em 7 dias) e não pede collection, contador nem caminho novo na fila.
- **Trade-off**: um tribunal fora o dia inteiro recebe cerca de 40 chamadas em vez de 12 (uma a cada 30 minutos); não há "N falhas seguidas" nem período próprio dos irmãos (esperam o lote de teste passar); com `WORKER_CONCURRENCY` maior que 1 a consulta de teste deixa de ser única; um erro de código ou de banco no lote passa a tentar 48 vezes no dia em vez de 12, cada uma com chamada ao Datajud; o estado do tribunal não vira métrica, lê-se na fila e no log. Não foi verificado se o TRT16 teria respondido mais tarde em 01/12 e 02/12.
- **Scope**: `apps/worker/src/jobs/{court-refresh,index}.ts`.
- **Date**: 2026-12-06
- **Status**: active

### AD-356
- **Decision**: Os relatos do **Feedback** (AD-354) chegam ao endereço da variável `ADMIN_EMAIL`, a caixa de administração do Ethica, e não à caixa do Contato (`CONTACT_EMAIL`). O nome é genérico de propósito: outras mensagens internas ao Ethica podem usar a mesma caixa. O e-mail sai com "responder para" no endereço de quem relatou. Sem a variável, o envio responde `contact_not_configured` (503).
- **Reason**: resposta do usuário em 2026-12-06 às perguntas de antes do design: o relato vai a um endereço de administração, e a variável segue o padrão de `CONTACT_EMAIL` sem levar o nome da feature.
- **Trade-off**: mais uma variável para configurar na Railway; até lá o relato fica indisponível em produção. A spec `feedback-usuario` (congelada) ainda cita a caixa do Contato como padrão.
- **Scope**: `apps/api/src/config/env.config.ts`, `apps/api/src/app.ts`, `apps/api/src/modules/feedback/`, `.env.example`.
- **Date**: 2026-12-06
- **Status**: active

### AD-357
- **Decision**: O menu "…" da página é do **cabeçalho**: o `CardHeader` de `apps/web/src/components/page-card.tsx` monta o `PageMenu` em toda rota sob `/_private` e recebe os itens próprios da página pela prop `menu`; nenhuma página importa `PageMenu`. O `PageMenu` acrescenta sempre "Reportar um problema" e "Sugerir melhoria". Todo aviso do front sai pelo `toast` de `apps/web/src/lib/helpers/toast.helper.ts` (ninguém importa `toast` do `sonner`): é ele que põe "Enviar erro" quando o cliente HTTP (`client.api.ts`) classificou a falha como do sistema (5xx `internal_error` ou servidor sem resposta). As imagens do relato vão em base64 dentro do JSON de `POST /feedback`, com leitor de 22 MB só nesse caminho.
- **Reason**: "toda página, todo papel" (AD-354) precisa valer por construção: com o menu em cada página ele podia ficar atrás de uma condição (era só para admin em `parties`). O aviso de erro nasce em dezenas de telas com o texto já traduzido; um ponto único decide o botão sem tocar a lógica de cada tela. Base64 é o formato que o Resend pede e dispensa leitor de multipart.
- **Trade-off**: página logada sem `CardHeader` fica sem menu (o teste estrutural trava); o botão "Enviar erro" depende de o texto do aviso ser o que o cliente HTTP devolveu segundos antes; o corpo de `/feedback` é lido antes da autenticação, como em `/expert-reports`, com teto maior.
- **Scope**: `apps/web/src/components/{page-card,page-menu,feedback-dialog,error-screen}.tsx`, `apps/web/src/lib/{api/client.api.ts,helpers/toast.helper.ts}`, `apps/api/src/app.ts`, `.specs/features/feedback-usuario/design.md`.
- **Date**: 2026-12-06
- **Status**: active

### AD-358
- **Decision**: O `apps/web` passa a ter **sete temas na regra 60/30/10** e um sistema de tokens derivados. Cada tema é um bloco em `apps/web/src/theme.css` que declara só: `color-scheme` (claro ou escuro), as três cores de origem (`--theme-main` 60%, fundo; `--theme-support` 30%, texto; `--theme-accent` 10%, ação), o texto sobre o acento (`--primary-foreground`), o acento desenhado sobre o fundo (`--highlight`: ícone ativo, foco, contorno dos preenchimentos, detalhe de destaque) e o `--link`. Todo o resto (superfícies, bordas, texto secundário, seleção, hover, menu lateral, status, selos, blocos da agenda, gráficos, sombras) é derivado uma vez no `:root` com `color-mix` e `light-dark()`. Temas: Neve, Pedra, Creme, Linho, Céu (claros), Marinho e Carvão (escuros); **Claro, Escuro e Azul saem**. Quem nunca escolheu segue o aparelho (`next-themes` com `enableSystem`): as classes `light` e `dark` são respondidas pelos blocos de Neve e de Marinho. A lista de temas existe só em `apps/web/src/components/user-menu.theme.tsx`; o menu tem "Automático" e dois grupos (Claros, Escuros) com amostra das três cores. **Nenhum componente conhece tema**: sem cor da paleta do Tailwind, sem hexadecimal e sem variante `dark:` (a linha `@custom-variant dark` saiu) em `apps/web/src` e `packages/ui/src`, travado por `tests/structural/theme-tokens.structural.test.ts`, que lista as exceções (assinatura, QR Code do Pix, carimbo da foto, ícones de marca, véu de diálogo). Selo e bloco da agenda usam a utilidade `tone-<matiz>`, que mistura um matiz fixo (`--tone-*`) ao fundo e ao texto do tema. O aviso (Sonner) não recebe claro/escuro. Contraste: texto sobre o acento é o de maior contraste em cada tema; em Pedra, Creme, Linho e Céu o link usa a cor de suporte sublinhada; preenchimento sem rótulo leva contorno em `--highlight`. Supersede a AD-237.
- **Reason**: pedido do usuário em 2026-12-06 ("sete temas novos, cada um na regra 60/30/10; um sistema de tokens simples e único, para que qualquer ajuste de cor seja atômico; tema novo = um bloco de variáveis + uma opção no menu"), com as escolhas confirmadas no mesmo dia (saem os três temas, nomes pelo fundo, amostra em dois grupos, padrão seguindo o aparelho, máximo contraste no botão, link na cor de suporte onde o acento não passa, contorno nos preenchimentos).
- **Trade-off**: `light-dark()` e `color-mix()` pedem navegador de 2024 em diante (Safari 17.5). Quem tinha tema salvo volta ao padrão (chave nova `ethica-theme`, sem migração). O link perde a cor de ação em quatro temas. A borda de campo, caixa e chave nasce discreta (abaixo de 3:1) e as séries de gráfico continuam pastel: o usuário decide depois de ver os temas. Os matizes de status e de tipo são fixos em todo tema (não derivam das três cores), para verde continuar verde.
- **Scope**: `apps/web/{index.html,DESIGN.md}`, `apps/web/src/{main.tsx,theme.css,index.css}`, `apps/web/src/components/{user-menu.theme,step-list,mobile-dock,progress,data-table,default-loading}.tsx`, `apps/web/src/routes/_private/agenda/{@consts/calendar.ts,@components/*}`, `apps/web/src/routes/_private/field/@components/map-leaflet.tsx`, `apps/web/src/routes/_public/{about,auth,billing}`, `packages/ui/src/components/*`, `tests/structural/theme-tokens.structural.test.ts`.
- **Date**: 2026-12-06
- **Status**: active

### AD-359
- **Decision**: Toda linha neutra do `apps/web` usa um token só, `--border` (15% da cor de suporte misturada à principal): campo, caixa de marcar, chave, botão de contorno, grupo de botões, tabela, cartão, painel, divisória e sidebar. Saem `--input` e `--sidebar-border` e as classes `*-input` e `*-sidebar-border`. Os `--status-*-border` ficam: são a borda colorida dos selos, não um fio neutro.
- **Reason**: pedido do usuário em 2026-12-06. Ele viu no ar a borda de controle e depois os fios em 3:1 e recusou os dois ("tudo ficou ruim"); pediu um padrão só, suave, no mesmo token. Fecha a decisão que a AD-358 deixou em aberto.
- **Trade-off**: a borda de controle fica perto de 1,3:1 sobre o fundo, abaixo dos 3:1 do WCAG 1.4.11; o campo se apoia no rótulo, no placeholder e no foco (acento e anel). Não dá mais para ajustar o campo sem mexer nos fios.
- **Scope**: `apps/web/src/theme.css`, `apps/web/DESIGN.md`, `packages/ui/src/components/{button,button-group,checkbox,input,input-group,radio-group,select,sidebar,switch,textarea,toggle-group}.tsx`, `apps/web/src/components/{data-table,period-nav,rich-text-editor}.tsx`, `apps/web/src/routes/_private/field/inspections/details/@components/signature-dialog.tsx`
- **Date**: 2026-12-06
- **Status**: active

### AD-360
- **Decision**: A página do serviço tem uma seção só para o andamento do processo, "Movimentações", com três origens numa lista por data: a movimentação lançada à mão, a publicação do DJEN (tipo, órgão, trecho a partir do ato, texto inteiro e link) e o movimento em código do Datajud. A seção "No tribunal" sai. O worker lê as publicações de cada processo acompanhado pelo número, uma vez por dia, num job do escopo do DJEN (AD-328), e as guarda em `CourtPublication`, sem tenant. As duas origens do tribunal são do módulo Automação. A publicação não conta para serviço parado (AD-121 continua). Supersede, da AD-277, só a seção "No tribunal"; o acompanhamento do Datajud, as sugestões e os avisos (AD-268, AD-304) não mudam.
- **Reason**: pedido do usuário em 2026-12-06: duas seções que ele não sabia distinguir, e a lista do Datajud "não diz nada". O texto do despacho e da intimação está no DJEN (AD-304). As três respostas (Datajud por trás, as duas fontes na mesma lista, plano Automação sem contar para parado) são dele.
- **Trade-off**: um pedido ao DJEN por processo por dia; a leitura depende do leitor com IP do Brasil estar ligado (AD-328); uma collection a mais, separada da `DjenPublication` da Prospecção para não sair com a retenção dela (AD-326); a situação "aguardando / não encontrado" some do serviço e fica só na página Automação.
- **Scope**: `packages/djen`, `packages/db`, `packages/contracts`, `apps/worker`, `apps/api/src/modules/automation`, `apps/web/src/routes/_private/expert-cases/details`
- **Date**: 2026-12-06
- **Status**: active

### AD-361
- **Decision**: O nome do produto passa a ser **Field Desk**, no domínio `fielddesk.com.br`; "Ethica" era provisório e sai de tudo que o usuário lê. O descritor continua em português e segue a AD-308: "Field Desk, gestão de serviços técnicos". A grafia de exibição em duas palavras ("Field Desk"), com `fielddesk` só no domínio e em identificadores, é proposta do agente e ainda não foi confirmada pelo usuário. A troca no código, nos documentos e na infraestrutura é a feature `nome-field-desk`, que começa pela spec; até ela ser executada o código e os docs continuam dizendo "Ethica". Esta decisão não reescreve ADs, specs nem planos anteriores, que são registros congelados.
- **Reason**: decisão do usuário em 2026-12-07, depois de quatro rodadas de nomes (português, linha latina, terminação "pape" e inglês). O nome precisava servir a qualquer serviço técnico, e não só à perícia (AD-308), e "Field Desk" descreve as duas metades do trabalho: campo e escritório. Conferido no dia: `fielddesk.com.br` livre no registro.br (ainda não registrado pelo usuário); a busca exata do usuário no INPI por "fielddesk" e por "field desk" não trouxe resultado; uma busca na web não achou software com esse nome.
- **Trade-off**: nome em inglês para um público brasileiro; duas palavras comuns, com proteção de marca mais estreita; `fielddesk.com` já tem dono; o INPI só foi consultado na busca exata, sem a busca por radical; trocar o domínio desfaz o acesso por digital, rosto ou PIN dos aparelhos já cadastrados e os links de agenda já assinados, porque os dois são presos ao endereço do site (`apps/api/src/modules/identity/auth.service.ts`, `apps/web/src/query/account.ts`).
- **Scope**: todo o projeto; plano em `.specs/plans/2026-12-07-troca-nome-field-desk.md`, registro vivo em `docs/features/nome-field-desk/feature.md`.
- **Date**: 2026-12-07
- **Status**: active

### AD-362
- **Decision**: A troca para Field Desk (AD-361) é feita inteira e direta, sem camada de compatibilidade. Grafia de exibição confirmada pelo usuário: **Field Desk**, em duas palavras; onde uma máquina lê o nome (escopo dos pacotes, chaves do navegador, banco, containers, User-Agent, UID do iCal, nome de arquivo) a forma é `fielddesk` ou `FieldDesk`. Tudo é renomeado, inclusive o que o plano de 2026-12-07 propunha manter: repositório no GitHub, banco de produção, bucket, usuários e papéis da AWS, serviços da Railway e projeto da Vercel. A ordem é em dois envios: primeiro o que o repositório nomeia sozinho (pacotes, textos, chaves, ambiente local, skills, docs); depois, com cada recurso externo já renomeado no provedor, as linhas que apontam para ele (`vercel.json`, tabela de produção do `RUN_BOOK.md`, seção de produção do `AGENTS.md`). A operação nos provedores é feita pelo usuário com o agente dele no navegador, a partir dos prompts de `docs/features/nome-field-desk/infra.md`. Supersede, da AD-361, a frase que dava a grafia como não confirmada; o restante da AD-361 vale.
- **Reason**: respostas do usuário em 2026-12-07: o produto está em MVP, não foi lançado e em produção só há testadores, então não há sessão, acesso por dispositivo, agenda assinada nem tema salvo a preservar; "tudo pode e deve ser renomeado, até no GitHub e o Mongo". Sem compatibilidade a troca fica menor e não deixa nome antigo escondido (princípio de reduzir complexidade do `AGENTS.md`).
- **Trade-off**: os testadores entram de novo, reativam o acesso por dispositivo e reassinam a agenda; banco local e tema do navegador recomeçam do zero; bucket e banco de produção não têm renomeação no provedor, são cópia para um recurso novo e exclusão do antigo; entre os dois envios o repositório ainda cita os nomes antigos dos recursos de produção, de propósito, para não apontar para o que ainda não existe. Escolhas do agente, não confirmadas: o sistema fica em `app.fielddesk.com.br` e a raiz fica para as páginas públicas; remetente `noreply@fielddesk.com.br`; a troca do endereço não espera a Hosteg; logotipo e ícone ficam para depois dos textos.
- **Scope**: todo o projeto; spec em `.specs/features/nome-field-desk/`.
- **Date**: 2026-12-07
- **Status**: active

### AD-363
- **Decision**: O Field Desk tem três endereços: a raiz `fielddesk.com.br` é o site de divulgação e apresentação do produto, `app.fielddesk.com.br` é o sistema (`apps/web`) e `api.fielddesk.com.br` é a API (`apps/api`). O site mora no monorepo, em `apps/site`, e não num repositório à parte; na Vercel é um projeto próprio ligado ao mesmo repositório. A pasta existe só com um `README.md` até a spec do site: sem `package.json` ela não entra no workspace. Enquanto o site não existe, a raiz redireciona para o `app.`. Fecha duas escolhas que a AD-362 deixava como do agente (endereço do sistema e uso da raiz).
- **Reason**: o usuário confirmou em 2026-12-07 o sistema em `app.` porque haverá página de marketing, pediu a API em `api.` e perguntou onde o site deveria morar. No monorepo o site usa a mesma identidade visual (`packages/ui`) e os mesmos planos e preços (`packages/contracts`) sem cópia, passa pelo mesmo gate e fica no mesmo registro de decisões; um repositório à parte duplicaria tema, textos de plano e configuração para um ganho que a Vercel já dá (projeto e publicação independentes por pasta).
- **Trade-off**: o gate do monorepo passa a cobrir mais um app, e o site pode pedir uma tecnologia diferente da do `apps/web` (páginas prontas no servidor, para busca), convivendo no mesmo workspace. As páginas públicas de hoje (Sobre, Segurança, Termos) continuam no `apps/web`; o que migra para o site é decidido na spec dele.
- **Scope**: `apps/site`, `docs/features/nome-field-desk/infra.md`, `docs/roadmap.md`.
- **Date**: 2026-12-07
- **Status**: active

### AD-364
- **Decision**: O banco de produção muda de cluster, não só de nome: nasce no Atlas um projeto `FieldDesk` com o cluster `fielddesk-cluster` em São Paulo, do mesmo tipo e versão do atual, e o banco `ethica` é copiado para o banco `fielddesk` dele por `mongodump` e `mongorestore`. O projeto antigo, com o `ethica-cluster`, é apagado no fim. Supersede, da AD-362 e do plano de 2026-12-07, a cópia dentro do mesmo cluster.
- **Reason**: o cluster se chama `ethica-cluster`, o nome faz parte do endereço de conexão e o Atlas não renomeia cluster; copiar o banco dentro dele deixaria o nome antigo em toda `MONGODB_URI`. O usuário pediu em 2026-12-07 o projeto novo no Atlas, e reafirmou que tudo que é antigo pode ser apagado.
- **Trade-off**: senhas e usuários de banco novos, e a `MONGODB_URI` inteira troca em quatro lugares, não só o nome do banco no fim; os índices de busca são recriados pela API ao subir (AD-191); enquanto os dois clusters existem, se o tipo for pago, paga-se por dois.
- **Scope**: `docs/features/nome-field-desk/infra.md` (passos 5, 6, 7 e 10).
- **Date**: 2026-12-07
- **Status**: active

### AD-365
- **Decision**: As caixas do domínio (`contato@fielddesk.com.br`, com `admin@` como alias) ficam no **Zoho Mail**, numa organização `FieldDesk` só do produto, no data center dos EUA (`zoho.com`), plano Mail Lite pago com uma licença. O Zoho fica com a raiz da zona (MX, SPF `include:zohomail.com`, DKIM `zmail._domainkey`); o envio do sistema continua no Resend pelo subdomínio `send` (AD-219), fora do SPF da raiz. DMARC em `_dmarc` com `p=none`, relatórios para `admin@`. A conta dona da organização é o Gmail da empresa, `fielddeskbr@gmail.com`, que também serve de cadastro e recuperação de outras contas da empresa. Exceção à regra de São Paulo (AD-339): o Zoho Mail não tem data center no Brasil.
- **Reason**: o usuário já usa o Zoho em outros produtos; a organização que ele tinha (plano grátis) só aceita um domínio, e uma organização própria separa a cobrança e o acesso de cada produto. O Zoho envia por SMTP, que a Railway bloqueia no plano atual, por isso o sistema não troca de provedor.
- **Trade-off**: e-mail das caixas guardado nos EUA; dois provedores de e-mail no mesmo domínio (cada um autentica no seu nome); endereço novo sem custo só como alias ou grupo, porque outra caixa pede outra licença; o DMARC só endurece depois de os relatórios mostrarem Zoho e Resend alinhados.
- **Scope**: zona DNS de `fielddesk.com.br` no registro.br, `docs/partners.md`.
- **Date**: 2026-12-09
- **Status**: active

### AD-366
- **Decision**: O logo do Field Desk é o símbolo "Orla · concluído". Um mapa de cidade visto de cima fica dentro de um quadro retangular: água e avenida da orla à esquerda, quarteirões à direita. A rota passa por duas etapas e termina num check. Ao lado vai o nome em Geist 500 convertida em contorno.
  - As cores são as do tema padrão do produto: azul-marinho `#1F2A44` para mapa, quadro e nome, e violeta `#7C3AED` para rota e check. Em fundo escuro, branco com lilás `#A78BFA`.
  - Abaixo de 64 px vale um corte pequeno próprio, só com quadro, água, rota em L e check.
  - O estado "em andamento" (rota parcial tracejada, destino em aberto) não é logo: fica reservado para status, carregamento e animação no produto.
  - Os originais ficam em `brand/logo/`.
- **Reason**: o nome em imagem, com o campo (mapa) dentro da mesa (quadro). As etapas e o check falam do ciclo do serviço até a entrega (AD-308), sem ser um pino genérico de app de mapas. A escolha foi do usuário depois de nove rodadas de conceitos: malha topográfica, cidade em malha 3D, curvas de nível, cidade vista de cima, e por fim a Orla com destino e etapas pedida por quem avaliou.
- **Trade-off**: o símbolo completo tem detalhe demais para menos de 64 px, por isso existe um segundo desenho para tamanhos pequenos. As cores presas ao tema padrão não acompanham os outros seis temas, de propósito: a marca não muda com o tema escolhido pelo escritório. A marca ainda não foi buscada no INPI.
- **Scope**: `brand/logo/` (originais, PNG, ícones web, prancha, guia de uso). A troca do favicon, dos ícones do app e do cabeçalho em `apps/web` fica para outro envio.
- **Date**: 2026-12-09
- **Status**: active

### AD-367
- **Decision**: Dentro do app, o logo (AD-366) segue o tema escolhido (AD-358) em vez de ter cor fixa. O desenho fica num componente só, `apps/web/src/components/field-desk-mark.tsx`, um SVG em linha com duas áreas:
  - a **tinta** usa `--foreground`, o suporte do tema;
  - o **acento** usa `--highlight`, o acento do tema já ajustado para o contraste sobre o fundo.

  O componente tem duas variantes: o símbolo completo, que aparece na tela de acesso, e o corte pequeno, que aparece no menu lateral e na marca das páginas públicas.

  O que não lê tokens fica nas cores de Neve:
  - o favicon, que troca para as cores de Marinho quando o aparelho está no modo escuro;
  - os ícones do manifest e o `apple-touch-icon`;
  - os arquivos de `brand/logo/`.
- **Reason**: pedido do usuário. O logo tem de se adaptar aos tokens de cor do sistema, como o resto da interface. Com a regra da AD-358, nenhum componente conhece um tema.
- **Trade-off**: fora do app (aba do navegador, ícone instalado, impresso), a marca aparece com as cores de Neve ou Marinho, mesmo para quem escolheu outro tema. Trocar o favicon por tema pediria gerar a imagem no navegador a cada troca de tema, e ficou de fora.
- **Scope**: `apps/web/src/components/field-desk-mark.tsx`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `apps/web/src/routes/_public/@components/brand.tsx`, `apps/web/src/routes/_public/auth/index.tsx`, `apps/web/public/` (favicon, manifest, ícones, versão do cache do service worker).
- **Supersedes**: a parte de cor da AD-366 dentro do app. Fora dele, a cor fixa da AD-366 continua valendo.
- **Date**: 2026-12-09
- **Status**: active

### AD-368
- **Decision**: São três mudanças.
  - **Cores fixas da marca:** fora do app, a marca usa as cores do tema **Linho**: tinta `#14213D`, âmbar escuro `#A66800` sobre fundo claro, âmbar `#FFB020` sobre a tinta e fundo `#F1ECE3`.
  - **Ícone da aba e do app:** a aba do navegador e o ícone do app instalado ganham um desenho próprio, `brand/logo/field-desk-tab.svg`. É uma placa na cor da tinta com as linhas internas do mapa (a orla e duas ruas) e a rota em âmbar até o check.
  - **Topo do menu lateral:** sai o botão com o nome do escritório e entra só o logo amplo, com o símbolo completo e o nome "Field Desk", que leva ao início.
  - Dentro do app, o logo segue o tema (AD-367).
- **Reason**: pedido do usuário.
  - O corte pequeno, com o quadro vazado, deixava faixas vazias na aba e se perdia em 16 px. A placa cheia ocupa o quadrado inteiro e se lê em aba clara e escura.
  - O nome do escritório já aparece no menu do usuário e no título da navegação do celular.
- **Trade-off**: o âmbar puro some sobre fundo claro (1,9:1), por isso os arquivos para fundo claro usam o âmbar escuro, que é o acento do Linho ajustado. No menu lateral, sem o nome do escritório, quem tem acesso a mais de um escritório confere qual está aberto no menu do usuário.
- **Supersedes**: na AD-366, as cores fixas (marinho e violeta do tema Neve) e o uso do corte pequeno como favicon. Na AD-367, o favicon nas cores de Neve e Marinho.
- **Scope**: `brand/logo/`, `apps/web/public/` (favicon, ícones, versão do cache do service worker), `apps/web/src/routes/_private/@components/workspace-navigation.tsx`.
- **Date**: 2026-12-09
- **Status**: active

### AD-369
- **Decision**: O topo do menu lateral mostra a **faixa do mapa** (`brand/logo/field-desk-banner.svg`, variante `banner` de `apps/web/src/components/field-desk-mark.tsx`). É o mesmo mapa do logo, sem moldura e mais largo:
  - tem a água, a avenida da orla, cinco ruas, três transversais e uma diagonal;
  - a rota passa por quatro etapas e sai pela direita, sem o check, e some num degradê;
  - as cores vêm do tema (AD-367);
  - é um link para o início.
- **Reason**: pedido do usuário. O topo tinha o símbolo com o nome (AD-368), e ele queria ali um desenho próprio que preenchesse o espaço como continuação do logo.
- **Trade-off**: sem nome, o topo não diz "Field Desk" em texto. Quem lê tela recebe o nome pelo `aria-label` do link, e a marca escrita aparece nas páginas públicas e na tela de acesso.
- **Supersedes**: na AD-368, o logo amplo com o nome no topo do menu lateral.
- **Scope**: `apps/web/src/components/field-desk-mark.tsx`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `brand/logo/`.
- **Date**: 2026-12-09
- **Status**: active

### AD-370
- **Decision**: A faixa do topo do menu lateral é um **mapa de cidade vista de cima, gerado por script** (`brand/logo/banner-map.py`), e não mais um recorte do mapa do logo. É o componente `FieldDeskBanner` de `apps/web/src/components/field-desk-mark.tsx`, que é a mesma arte de `brand/logo/field-desk-banner.svg`. O desenho tem:
  - um rio sinuoso;
  - avenidas curvas, uma delas acompanhando a margem do rio;
  - bairros com ruas em ângulos e tamanhos de quarteirão próprios, e um deles em arcos;
  - a rota, que entra por baixo por uma avenida, passa por quatro etapas e sai pela direita.
  O desenho é feito de traços, e não de quarteirões recortados. Rio e ruas usam a cor do texto com transparência, e as cores continuam vindo do tema (AD-367).
- **Reason**: pedido do usuário. A faixa anterior tinha muitas linhas retas repetidas, na horizontal e na vertical, e não parecia a vista de cima real das ruas e do rio de uma cidade.
- **Trade-off**: a faixa deixa de ser um recorte do símbolo e passa a ter arte e componente próprios. O mapa só pode ser mudado pelo script.
- **Supersedes**: na AD-369, o desenho da faixa (água, orla, cinco ruas, três transversais e uma diagonal) e a variante `banner` de `FieldDeskMark`.
- **Scope**: `apps/web/src/components/field-desk-mark.tsx`, `apps/web/src/routes/_private/@components/workspace-navigation.tsx`, `brand/logo/`.
- **Date**: 2026-12-09
- **Status**: active

### AD-371
- **Decision**: As páginas ganham um **rodapé com a continuação do mapa da faixa do menu** (`FieldDeskFooter`, `apps/web/src/components/field-desk-footer.tsx`, mestre `brand/logo/field-desk-footer.svg`). É uma cidade densa vista de cima, no estilo de um mapa real:
  - rio largo e lagos;
  - parques e praças;
  - uma linha de trem;
  - rodovias, avenidas, ruas longas e ruas comuns em quatro espessuras.
  As ruas são geradas por crescimento (`brand/logo/footer-map.py`): partem das avenidas, curvam ou seguem a malha do bairro, se ramificam nas esquinas e param ao encostar em outra rua, na água ou num parque. A rota entra pela esquerda, passa por três etapas concluídas e termina no check grande da entrega. O topo do rodapé some num degradê. Por enquanto o rodapé está só na página de Automação.
- **Reason**: pedido do usuário: um rodapé que continuasse o desenho da faixa do menu. A primeira versão, com a malha simples da faixa, ficou pobre nesse tamanho, e o usuário mandou mapas reais de referência.
- **Trade-off**: o desenho tem cerca de 40 KB de caminhos SVG num componente próprio. Só se muda pelo script.
- **Scope**: `apps/web/src/components/field-desk-footer.tsx`, `apps/web/src/routes/_private/automation/index.tsx`, `brand/logo/`, `tests/structural/theme-tokens.structural.test.ts`.
- **Date**: 2026-12-10
- **Status**: active

### AD-372
- **Decision**: O Planejamento de rota (`/field/route`) ganha o **ponto de partida digitado** (endereço ou `lat, long`), ao lado de "Partir da minha localização". A API transforma o endereço em coordenadas (`POST /agenda/geocode`, permissão `agenda` `view`, pelo mesmo provider de geocode). Escolhido o ponto, a ordem das paradas é refeita a partir dele. O endereço e o ponto ficam guardados **só no `localStorage` do aparelho**, sem `zustand` e sem gravar no servidor. Sem endereço do escritório por enquanto. Usar a localização apaga o endereço guardado.
- **Reason**: escolha do usuário em 2026-12-10: "localização e digitado", guardado "no localStorage no máximo".
- **Trade-off**: o endereço não acompanha a pessoa de um aparelho para outro (ROT-01 AC-4 fica de fora). O serviço de rota próprio (ROT-02) continua pendente.
- **Scope**: `apps/api/src/modules/agenda/appointment.*`, `apps/web/src/routes/_private/field/route/@components/field-route.tsx`, `apps/web/src/query/inspection.ts`. Supersede, na AD-150, o endereço de partida lembrado no servidor e a opção "Escritório".
- **Date**: 2026-12-10
- **Status**: active

### AD-373
- **Decision**: O envio da agenda para o Google Agenda é por **reconciliação**, não por operação. O vínculo de cada pessoa é o `CalendarLink` (dono: módulo `agenda`), que guarda o que já foi enviado (`sent`: id do evento → hash do corpo e link). Toda gravação de compromisso ou de prazo chama `calendarLinkService.requestSync(tenantId)` (chamada direta dentro do módulo `agenda`, sem evento de domínio novo), que marca os vínculos do escritório e enfileira um job `calendar_link_sync` por vínculo; o `apps/worker` monta o conjunto desejado (o mesmo do link iCal), compara com o `sent` e grava só a diferença. O id do evento no Google é derivado do item (`appointment<id>`, `deadline<id>`), sem mapa. Uma varredura de hora em hora repete o envio de todos os vínculos, e cada vínculo tem um envio de cada vez (`lockedUntil`). A API passa a enfileirar: `enqueue` sai do worker para `packages/db/src/workerQueue.ts`.
- **Reason**: uma regra só cobre primeira carga, mudança, exclusão, repetição depois de falha e a janela de datas que anda; job por operação pediria ordem entre jobs e um caminho próprio para cada origem. Conferido na referência da Calendar API em 2026-12-11: o id pode ser escolhido pelo cliente (`a`–`v`, `0`–`9`, 5 a 1024 caracteres) e evento apagado segue como `cancelled` com `status` gravável.
- **Trade-off**: mudança que altera só o texto do evento (número do processo, partes) chega no próximo envio ou em até uma hora; o `sent` cresce com a janela (60 dias atrás, 365 à frente); o worker segue com uma tarefa por vez, então um envio feito durante o lote do Datajud da madrugada espera o lote; a restauração de evento apagado por `update` ainda precisa da conferência com o Google real (task de validação).
- **Scope**: `packages/db/src/models/calendar-link.model.ts`, `packages/db/src/workerQueue.ts`, `packages/google-calendar`, `apps/api/src/modules/agenda/calendar-link.*`, `apps/worker/src/jobs/calendar-link.ts`. Design: `.specs/features/google-agenda/design.md`.
- **Date**: 2026-12-11
- **Status**: active

### AD-374
- **Decision**: O vínculo com o Google pede três escopos: `https://www.googleapis.com/auth/calendar.app.created`, `openid` e `email`. O pedido leva um `state` que é um JWT assinado com `SESSION_JWT_SECRET`, preso à sessão e com 10 minutos de validade, sem coleção nova. A credencial de renovação fica cifrada (`packages/db/src/crypto.helper.ts`) com a chave nova `SECRET_ENC_KEY`, a mesma na API e no worker. Desvincular apaga o calendário, revoga a autorização e apaga o documento; como a revogação vale para toda a autorização daquela conta do Google, vincular de novo a **mesma** conta atualiza o vínculo em vez de limpar, e a limpeza não revoga enquanto existir outro vínculo vivo da mesma conta.
- **Reason**: escolha do usuário em 2026-12-12 ("Pedir o e-mail"). Com só o escopo do calendário o Google não informa de quem é a conta, e a spec pede o e-mail na tela (GAG-01 AC-03 e AC-05); o `sub` também é o que diz se o vínculo novo é da mesma conta. `openid` e `email` não são sensíveis e não mudam o trabalho de verificação.
- **Trade-off**: a tela de permissão do Google mostra, além do calendário, que o Field Desk vê o e-mail da conta (diverge do critério de sucesso da spec, que falava só do calendário); com duas pessoas do Field Desk na mesma conta do Google, a autorização só é revogada quando a última desvincula. O alcance da revogação e o conteúdo do `id_token` ficam para conferir na documentação do OAuth e na validação com a conta real.
- **Scope**: `packages/google-calendar`, `apps/api/src/modules/agenda/calendar-link.service.ts`, `apps/api/src/config/env.config.ts`, `apps/worker/src/config/env.config.ts`, `.specs/features/google-agenda/google-cloud-prompts.md` (prompts 2 e 5).
- **Date**: 2026-12-11
- **Status**: active

### AD-375
- **Decision**: Vínculo do Google desconectado (permissão tirada no Google ou calendário apagado lá) aparece como **faixa de aviso em `/agenda` e na seção do calendário de `/account`**, com "Vincular de novo". Não vira notificação da Central.
- **Reason**: escolha do usuário em 2026-12-12 ("Faixa na agenda e na conta"). O aviso da Central é do escritório inteiro (`readBy`, sem destinatário, AD-263); um aviso de uma pessoa só pediria destinatário na Central, no e-mail diário e no push, só para este caso. A agenda é onde a pessoa sente a falta do envio.
- **Trade-off**: diverge do GAG-03 AC-05 da spec; quem não abre a agenda nem a conta não fica sabendo. Se a Central ganhar destinatário por outra razão, o aviso pode ir para lá.
- **Scope**: `apps/web/src/routes/_private/agenda/index.tsx`, `apps/web/src/components/calendar-link-actions.tsx`.
- **Date**: 2026-12-11
- **Status**: active

### AD-376
- **Decision**: O vínculo com o Google Agenda segue as permissões da pessoa: o worker manda para a limpeza (apaga o calendário, revoga e some com o documento) quem foi excluído, desativado, ficou sem papel **ou perdeu `agenda` `view` na matriz de permissões** (AD-137), e confere isso antes de olhar o status, então um vínculo desconectado também sai. A varredura de hora em hora passa por todos os vínculos.
- **Reason**: as rotas do vínculo já exigem `agenda` `view`; sem isso, quem perde o acesso à agenda continuaria recebendo os compromissos e prazos do escritório no Google, e a credencial de quem foi desativado com o vínculo desconectado ficaria no banco para sempre (achado da revisão da T6, 2026-12-12).
- **Trade-off**: devolver a permissão não religa o vínculo: a pessoa vincula de novo. A varredura lê a pessoa de cada vínculo desconectado a cada hora (uma consulta por vínculo, sem chamar o Google).
- **Scope**: `apps/worker/src/jobs/calendar-link.ts`.
- **Date**: 2026-12-12
- **Status**: active

## Handoff

- **Feature**: `google-agenda` — parcial: T1 a T7 implementadas (AD-373 a AD-376), testadas com o Google simulado. Com o usuário (T8): os prompts 1 a 5 do Google Cloud, as variáveis locais e na Railway, o Atlas em MongoDB 6 ou mais novo e a validação com a conta real.

- **Feature**: `nome-field-desk` — parcial: nome Field Desk (AD-361) trocado em tudo que o repositório nomeia sozinho (AD-362). Falta a operação nos provedores pelo usuário (`docs/features/nome-field-desk/infra.md`) e, depois dela, o segundo envio com os endereços e nomes novos de produção.
- **Feature**: `central-notificacoes` e `automacao-datajud` — Fases 0 a 6 do plano na `main` (AD-263 a AD-280); página Automação Datajud no lugar da Prospecção, removida inteira (AD-281). Dados da Prospecção já apagados em produção e página conferida no navegador local. Fica com o usuário: serviço do worker na Railway (com `DATAJUD_API_KEY` e as chaves VAPID), usuário próprio no Atlas, apagar a collection antiga `deadlines`, testar o plano com Automação com dinheiro de verdade. Fica para depois: perícias cíveis (TJ) no acompanhamento, criar a receita junto com o recebimento, conferência do push num aparelho real.
- **Feature**: `logistica-paginas` — parcial: hub da Logística com Mapa, Planejamento de rota e Serviços agendados, intervalo de datas e termo da vistoria assinado em PDF (AD-239). Falta a conferência visual no navegador e confirmar com a perita o intervalo com todos os compromissos (ela tinha escolhido só vistorias fora do dia na AD-208) e as observações internas fora do PDF.
- **Feature**: `temas` — concluída: sete temas 60/30/10 com tokens derivados (AD-358) e um token de borda só (AD-359), aprovados pelo usuário em produção. Ficam em aberto no roadmap as séries de gráfico pastel e o Coral do Céu.
- **Feature**: `biblioteca-modelos` — concluída: Biblioteca padrão e do escritório por área, importar PDF/Word e layout do anexo como padrão (AD-203 a AD-205). Conferido na tela local (abas, importar Word, PDF do laudo); falta a perita conferir o PDF com a fonte Source Sans em produção.
- **Feature**: `anexar-laudo` — concluída: anexar PDF / importar laudo no serviço, concluído com a entrega e salvável como modelo (AD-179). Falta a conferência visual no navegador.
- **Feature**: `fase-servico` — concluída: tipo Perícia/Assistência técnica/Cadastrar novo, esfera só na perícia, fase em grupos e status à parte (AD-178). Conferido no navegador; falta a perita conferir os textos das fases.

- **Feature**: `agenda-eventos` — concluída: perícia (cadastro e edição), prazos, vencimentos e recebimentos do financeiro chegam à agenda por evento (AD-169). Falta a conferência visual no navegador; financeiro no feed iCal fica de fora.

- **Feature**: `rotina-servico` — parcial: partes do último despacho, última nomeação, status único, planilha de qualquer modelo e nomes das seções (AD-166 a AD-168). Falta a base de varas e comarcas dos 24 TRTs (RSV-05, a perita escolheu base pronta para todo escritório; supersede parte da AD-151 quando entrar) e a conferência visual no navegador.

- **Feature**: `partes-servico` — concluída: partes com advogados, partes sem repetição com CREA e contatos do PDF, data da perícia opcional e laudo com qualquer modelo (AD-164, AD-165). Falta a conferência visual no navegador.

- **Feature**: `novo-laudo` — concluída: OS por serviço, responsável técnico, modelo trabalhista da perita, editor em rolagem e layout (AD-161 a AD-163). Falta a conferência visual no navegador.

- **Feature**: `servicos` — concluída: Perícias vira Serviços, tipo de serviço do escritório, status, pagamento, despesas, líquido e data da perícia (AD-158 a AD-160). Falta a conferência visual no navegador.
- **Feature**: `acesso-email` — concluída: acesso e cadastro só pela chave enviada ao e-mail (AD-155). Produção precisa do SMTP configurado na Railway para o deploy entrar no ar (AD-156).
- **Fluxo**: a partir de 2026-11-01 a perita desenvolve com um agente direto na `main` (AD-143). Próximas frentes com spec pronta e perguntas em aberto a confirmar com ela: `laudo-vistoria`, `avisos-notificacoes`, `rotas-vistoria`, `gestao-membros`, `producao-api` (AD-146 a AD-150). IA e Datajud ficam para depois (AD-145).
- **Feature**: `english-naming` — concluída: todo nome de código em inglês pelo glossário da AD-140 (AD-139 a AD-142, `validation.md` PASS, UAT no navegador). Banco local antigo precisa ser recriado (AD-141).
- **Feature**: `gestao-escritorio` — concluída com GES-01 a GES-06 (AD-133 a AD-137, `validation.md` PASS, UAT no navegador). Pendências no `feature.md`.
- **Feature**: `campo-vistorias` — concluída com CAM-01 a CAM-09, menos a transcrição de áudio (AD-128 a AD-132, `validation.md` PASS, UAT no navegador). Pendências no `feature.md`.
- **Feature**: `laudos` — concluída com LAU-01, 02, 03, 05 e 06 (AD-123 a AD-127, `validation.md` PASS, UAT no navegador). LAU-04 (IA) adiada (AD-124); pendências no `feature.md`.
- **Feature**: `importacao-processos` — concluída (AD-114 a AD-118, `validation.md` PASS, UAT no navegador). Pendências no `feature.md` (OCR, excluir/mesclar partes, atas de outros tribunais).
- **Feature**: `prazos-recebimentos` — concluída (AD-109 a AD-112, `validation.md` PASS). Pendente só UAT visual e a trava por dia do aviso diário quando houver mais de uma réplica da API (`docs/features/prazos-recebimentos/feature.md`).
- **Feature**: `fundacao-ethica` — base pronta (código + harness + docs).
