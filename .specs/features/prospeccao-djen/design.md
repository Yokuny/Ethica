# Prospecção pelo DJEN — Design

**Data**: 2026-11-30 · **Spec**: `.specs/features/prospeccao-djen/spec.md` · **Decisões**: AD-320 a AD-324 ·
**Base de termos**: `.specs/features/prospeccao-djen/termos-especialidades.md`

Saiu de uma conversa de desenho com o usuário (método brainstorming) depois da spec, com a perita respondendo por
escrito. Onde este design diverge da spec, **vale o design** (lista em "Divergências da spec").

## Intent

O Ethica lê todo dia, às 4h, o que os tribunais publicaram no DJEN no dia anterior e entrega a cada pessoa do
escritório o que interessa à sua **atuação**:

- **Quem é perito do juízo** ganha **previsibilidade**: vê o próprio nome numa nomeação antes de ser intimado, numa
  nomeação autorizada que ainda vai ser intimada, ou na lista de reserva ("em caso de recusa, nomeio…"). Aceitar
  cedo conta (o prazo de aceite é curto), então a leitura é de madrugada e só do dia anterior.
- **Quem é assistente técnico** ganha **prospecção ativa**: processos em que o juiz determinou ou designou perícia na
  sua especialidade e na sua região, com os advogados de cada lado. A pessoa busca o contato do advogado por conta
  própria (site, Instagram, WhatsApp, LinkedIn) e se oferece; o Ethica organiza o funil e, ao fechar, o serviço de
  assistência técnica nasce preenchido.

O que decide se uma oportunidade vale o contato é a vontade da pessoa de trabalhar naquele processo: o sistema não
dá nota, ele mostra rápido, limpo e com o trecho original.

## Goals

- Leitura diária às 04:00 (Brasília) do dia anterior, terminada antes das 07:00, sem corte silencioso.
- Duas listas, "Para perito" e "Para assistente técnico", cada pessoa vendo a(s) da sua atuação.
- Região por **cidade base + raio** (ex.: 200 km), com os órgãos de dentro do raio reconhecidos sozinhos.
- Leitura e classificação **uma vez para todos** os escritórios; o escritório guarda só o seu trabalho.
- Base de **varas e comarcas compartilhada**, que melhora com o uso (IBGE, DJEN, sugestões com votos).
- Vendida no pacote completo de R$ 120/mês (AD-320).

## Non-goals

- Buscar contato do advogado na internet ou raspar redes sociais: o Ethica só oferece atalhos de busca com o nome e
  a OAB.
- Mandar mensagem ou proposta pelo Ethica.
- Classificar com IA (fica para depois, só para o que as regras não classificarem).
- Justiça Federal (TRF), leitura de PDF dos autos.
- A Automação DJEN (intimações dos serviços do escritório): spec própria, usa a mesma leitura.

## Anti-goals (seria fracasso mesmo funcionando)

- Lista que mostra processo antigo ou com prazo vencido como se fosse oportunidade.
- Escritório oferecendo assistência técnica num processo em que alguém dele é o perito.
- O sinal "já trabalhamos com esse advogado" usado como critério na lista de perito (o perito é imparcial: lá é só
  histórico).
- Um escritório sozinho conseguindo impor um dado errado na base compartilhada de varas.
- A leitura de um escritório deixando a de outro mais lenta, ou o custo crescendo por cliente em vez de por tribunal.
- Estrutura velha mantida ao lado da nova (MVP: sem migração gradual, sem campo opcional "por compatibilidade").

## Constraints

- **DJEN**: API pública sem autenticação, recusa IP de fora do Brasil (403), busca por texto é **frase exata**,
  máximo seguro de 50 itens por página, `count` com teto de ~10 mil, página vazia no meio da paginação é transitória,
  limite de requisições não documentado (aparece como 500), publicação pode ser cancelada depois (`status`,
  `motivo_cancelamento`), `texto` é HTML hostil. Lições em `skills-datajud-djen` (fora do repo).
- **Hospedagem**: tudo migra para a **Hosteg**, no Brasil (AD-324). Até a migração, a leitura do DJEN não roda em
  produção (pode rodar no computador local para testes).
- **Arquitetura**: módulos da API conversam só por service (AD-038); efeitos sem resposta HTTP viram evento (AD-039);
  só `packages/db` importa `mongoose`; o worker não importa nada da API (AD-267); toda lista é tabela (AD-319); nada
  muda sem a pessoa aprovar (AD-268); nome de código em inglês e termo novo no glossário antes do código (AD-139,
  AD-140); texto de tela pelo `t()`; erro da API é chave (`API_MESSAGE_KEYS`).
- **Permissões**: matriz por pessoa (AD-137), checada no web **e** na API.
- **LGPD**: dado público, mas de pessoas; guarda só o necessário e apaga o que ninguém usa.

## Approaches

### Onde roda a leitura do DJEN

| Opção | Troca | Escolha |
| --- | --- | --- |
| Segunda instância do worker num servidor no Brasil | Sem serviço novo, mas dois lugares de deploy | — |
| Repassador (proxy) no Brasil | Worker não muda, mas uma peça a mais, leitura mais lenta e risco de bloqueio de IP de data center | — |
| **Migrar tudo para a Hosteg (Brasil)** | Uma migração de hospedagem antes, depois nenhum caso especial: o worker de sempre lê o DJEN | **Escolhida pelo usuário** (AD-324) |

### Como classificar especialidade, etapa e partes

| Opção | Troca | Escolha |
| --- | --- | --- |
| **Regras de texto** (base de termos + termos novos sugeridos e aprovados) | Custo zero, previsível e explicável; erra em texto incomum (por isso o trecho original sempre aparece) | **Escolhida** (AD-323) |
| IA lendo cada publicação | Entende melhor os TJs; custo diário alto e crescente, e não resolve a falta de especialidade no texto | Depois, só para o que as regras não classificarem |

### Ordem de entrega

Escolhida pelo usuário: (1) varas compartilhadas → (2) atuação da pessoa → (3) leitura do DJEN → (4) telas da
Prospecção → (5) pacote de R$ 120. A migração para a Hosteg é tarefa de infraestrutura à parte e precisa estar
pronta antes de (3) ir para produção.

## Design

### Etapa 1 — Varas e comarcas compartilhadas (AD-321, supera a AD-151)

**O quê.** `CourtDivision` perde o `Tenant`: uma base única para todos. Campos: tipo (`courtType`), nome, tribunal
(sigla), UF, cidade, **código IBGE do município**, **coordenadas** (do município), **códigos de órgão do DJEN**
(`djenOrgIds`, um órgão pode ter mais de um nome no DJEN) e contatos (endereço, telefones, e-mail, balcão virtual).
A tela continua em `/court-divisions` ("Varas e comarcas"), mas **sem excluir**: o botão e a rota de exclusão somem
da API e do web. O módulo de permissões `court_divisions` perde a ação `delete`.

**Como a base cresce.**
- **IBGE**: a lista de municípios (código, nome, UF, latitude, longitude) entra como arquivo de dados versionado no
  repositório, lido pelo worker e pela API (não vai para o bundle do web; a escolha de cidade no web busca pela API).
- **DJEN**: cada órgão que a leitura encontra e não conhece vira vara nova, com a cidade tirada do nome do órgão
  ("3ª Vara do Trabalho de Santo André", "… da Comarca de São Bernardo do Campo", "Catalão - 2ª Vara de Família")
  cruzada com o IBGE na UF do tribunal. Na amostra, ~73% dos 4.073 órgãos trazem a cidade no nome. O que não casa
  fica **"cidade a confirmar"** e não entra em nenhum raio até alguém confirmar.
- **A base de TRTs da RSV-05** (`rotina-servico`) não chega a ser montada: a carga inicial dos órgãos pelo DJEN
  (abaixo) cria as varas dos TRTs e dos TJs, e o `seedDefaults(tenantId)` planejado deixa de existir.
- **Os cadastros que os escritórios já têm** são fundidos (mesma UF, cidade e nome, sem acento e sem caixa) num
  script único rodado em produção (o usuário autorizou). Quando dois escritórios têm valores diferentes no mesmo
  campo, cada valor vira uma sugestão com o voto "correto" do escritório que o cadastrou. O serviço guarda a vara como
texto (`division`), sem referência, então nenhum serviço precisa ser reescrito.

**Primeira carga dos órgãos.** A base começa só com os cadastros fundidos dos escritórios, e o IBGE dá
municípios, não varas. *Chamada minha*: antes de abrir a Prospecção, uma **carga inicial** lê os 15 dias anteriores
de todos os TRTs e TJs (como a pesquisa da base de termos, que achou 4.073 órgãos) e cria as varas com a cidade. Sem
isso, um TJ nunca entraria num raio.

**Sugestões com votos.** Qualquer pessoa com `court_divisions:update` sugere um valor para um campo (cidade,
endereço, telefone, e-mail, balcão virtual, nome). A sugestão **vale na hora**. Outros escritórios marcam cada valor
como correto ou errado. Coleção `CourtDivisionSuggestion` (vara, campo, valor, escritório que sugeriu, votos
`{Tenant, correct}`, pontuação). Regras:
- **Um voto por escritório** por valor (o último voto do escritório vale).
- Pontuação = corretos − errados; o valor mostrado é o de maior pontuação, e no empate o mais recente. A cada voto, o
  vencedor é gravado no próprio `CourtDivision` (lista e busca continuam simples).
- Valor que veio do IBGE ou do DJEN entra como sugestão de origem "sistema", sem voto.
- A tela mostra ao lado do campo "confirmado por N escritórios" e deixa votar e sugerir outro.

**Observações do escritório.** Não entram na base compartilhada. *Chamada minha*: viram uma nota do escritório sobre
a vara (`CourtDivisionNote`: `Tenant`, vara, texto), mostrada só para ele, porque hoje existem e apagar seria perder
dado do usuário.

### Etapa 2 — Atuação da pessoa (AD-322)

Campo **obrigatório** `practice` no `User`: `court_expert` (perito), `technical_assistant` (assistente técnico),
`both` (ambos) ou `none` (não atua como técnico: rotina, financeiro). Os dois primeiros valores são os mesmos da
Atuação do serviço (`role` do `Case`, glossário), um termo por conceito (AD-140).
- Escolhido no **cadastro do escritório** (quem cria a conta) e no **aceite do convite** (a própria pessoa).
- Editável em **/account**; aparece como coluna em **/users**. Só a própria pessoa altera.
- **Sem migração gradual**: o campo nasce obrigatório. Os usuários de produção são preenchidos e normalizados por um
  script único, com a lista do que muda mostrada ao usuário antes de rodar.
- A Prospecção usa o **nome** e o **registro profissional** (`professionalRegistration`, que já existe) de quem é
  `court_expert` ou `both` para a lista "Para perito". Não há outro cadastro de "dados de busca".

### Etapa 3 — Leitura do DJEN (AD-323)

**Pacote novo `packages/djen`**, client da API pública (mesmo papel do `packages/datajud`): paginação de 50,
repetição da página vazia, espera crescente nos 500, limpeza do HTML (sem `class`, `style`, `id`, script, links
`javascript:`), sem nada de banco.

**Rotina `djen_read` no `apps/worker`**, todo dia às **04:00 de Brasília**:
1. **Quais tribunais**: os que têm pelo menos uma vara dentro da área de alguém com Prospecção ativa (etapa 4).
   Tribunal que entra pela primeira vez é lido também nos **15 dias anteriores** (janela da oportunidade), uma vez.
2. **Quais frases**, por tribunal, publicações com disponibilização **ontem**: as frases de nomeação da base de termos
   (`perito nomeado`, `perita nomeada`, `nomeio como perito`, `nomeio como perita`, `nomeio o perito`,
   `nomeio a perita`, `nomeio perito`, `nomeação de perito`, `nomeio para atuar como perito`, `designo como perito`),
   `em caso de recusa` e `perícia` (amplo, para os despachos que determinam perícia, sobretudo nos TJs). Se
   `perícia` passar do teto num tribunal e a API não filtrar por órgão, troca por frases mais estreitas
   (`perícia médica`, `prova pericial`, `realização de perícia`…) e registra no log quantas ficaram de fora. A lista vive
   em código, num lugar só, e a perita a revisa pela base de termos.
3. **Teto do `count`**: se uma frase passar de ~10 mil num tribunal e dia, divide a consulta (por órgão, se a API
   aceitar o filtro; senão por frases mais estreitas) e registra no log. Nunca corta em silêncio.
4. **Grava** cada publicação uma vez (chave: `id` do DJEN) em `DjenPublication`, **sem tenant**: tribunal, órgão
   (ligado à vara da etapa 1), número do processo, classe, data, tipo, texto como veio, link, hash da certidão,
   destinatários com o polo, advogados com OAB e UF, status e cancelamento.
5. **Classifica** por regras (arquivo de apoio puro, testável com publicações reais anonimizadas):
   - **Etapa**: nomeação; lista de reserva; perícia determinada/designada; perícia marcada (data, hora e local quando
     escritos); laudo entregue; substituição/escusa de perito. Cada publicação pode ter mais de uma.
   - **Especialidade**: pela profissão escrita perto de "perito"; sem ela, pelo assunto; termos de
     `termos-especialidades.md`. Sem nenhum: **"especialidade a confirmar"** (~19% na amostra), nunca descartada.
   - **Peritos citados**: nomes e registros que aparecem na nomeação ou na reserva.
   - **Lado dos advogados**: o DJEN dá o polo das partes, não o dos advogados. Quando a publicação tem destinatários
     de **um polo só** (~29% na amostra), os advogados dela ficam daquele lado; o lado descoberto vale para o mesmo
     advogado nas outras publicações do processo. Sem isso, "lado a confirmar".
6. **Agrupa por processo** em `ProspectProcess` (sem tenant): número, tribunal, vara, especialidade(s), etapas com
   data e publicação de origem, partes por lado, advogados por lado, perito do juízo e **fim da janela** de cada
   etapa (*chamada minha*, a partir da spec, em dias corridos mostrados como "até dd/mm (aprox.)", porque o Ethica
   não conhece feriados locais): nomeação e perícia determinada, 15 dias da publicação; perícia marcada, até a data
   da perícia; laudo entregue, o prazo escrito no texto ou 15 dias. Etapa nova reabre o processo na lista.
7. **Termos novos**: palavras e pares que aparecem muito nas publicações "a confirmar" e não estão na base viram
   **sugestão de termo**. *Chamada minha*: um e-mail semanal à caixa do Ethica com as sugestões e exemplos; o que a
   perita aprovar entra no código por deploy. Sem tela nem coleção de termos.
8. **Retenção**: publicação e processo saem da base 90 dias depois da última etapa, salvo se algum escritório tiver
   um `Lead` nele (qualquer situação). `Lead` descartado é apagado 90 dias depois do descarte; `Lead` fechado fica,
   ligado ao serviço.

O resultado do dia (tribunais lidos, publicações, falhas) fica registrado num registro do dia da leitura, no mesmo
papel do `CourtSyncDay` do Datajud, e aparece no painel como "leitura incompleta" quando falhar, nunca como "nada novo".

### Etapa 4 — Telas da Prospecção

**Módulo novo na API**, `prospecting` (dono de `DjenPublication`, `ProspectProcess`, `ProspectArea` e `Lead`), que
depende de `case` (criar o serviço, varas, partes) e de `identity` (pacote, pessoas). Termos do glossário a fixar
antes do código: oportunidade = `Lead` (não revive o `Opportunity` da AD-281), publicação do DJEN =
`DjenPublication`, área = `ProspectArea`.

**Área (de cada pessoa).** `ProspectArea`: pessoa, cidade base (código IBGE), raio em km, especialidades. Uma pessoa
pode ter mais de uma área. Os órgãos da área = varas da base compartilhada com coordenadas dentro do raio (distância
em linha reta entre municípios). A tela mostra quantas varas e quais tribunais entram, e as varas "cidade a
confirmar" do tribunal para a pessoa confirmar.

**Quem vê o quê no escritório** (usuário, 2026-11-30):
- A área é de cada pessoa; a lista de assistente técnico mostra por padrão as **minhas** áreas, e o filtro "todo o
  escritório" junta as áreas dos colegas.
- O funil (`Lead`) é do escritório: todos com `prospecting:view` veem quem já está tratando cada processo.
- Quem é `none` (não atua como técnico) e tem `prospecting:view` vê as duas listas do escritório inteiro.
- A lista "Para perito" mostra por padrão o **meu** nome; o filtro mostra os outros peritos do escritório.

**Lista "Para assistente técnico"** (quem é `technical_assistant` ou `both`): processos de `ProspectProcess` nas
áreas e especialidades da pessoa, com etapa aberta (janela não vencida), em tabela (AD-319): etapa e prazo restante,
especialidade, vara e distância, partes por lado, advogados por lado com OAB, perito do juízo, situação no funil.
Ordenada pelo prazo mais curto. *Chamada minha*: processo com "especialidade a confirmar" aparece para quem está no
raio, com o selo, e um filtro o esconde; a pessoa corrige a especialidade e a etapa no `Lead` (vale só para o
escritório, a base compartilhada não muda). Ao lado de cada advogado: **atalhos de busca** (nome + OAB) e o selo **"já
trabalhamos juntos"** quando a OAB está ligada a um serviço do escritório.

**Lista "Para perito"** (quem é `court_expert` ou `both`): publicações de `DjenPublication` em que aparece o nome de uma
pessoa do escritório marcada como perito, classificadas em **nomeado(a)**, **na reserva** (com a posição, quando
escrita) e **citado(a)**. O perito também cadastra área (a mesma tela); para esta lista ela só escolhe os
**tribunais**, e o nome é procurado no tribunal inteiro, não só no raio, porque o perito é cadastrado no tribunal
todo (usuário, 2026-11-30). *Chamada minha* para o casamento do nome: sem acento e sem caixa, nome completo ou primeiro
e último nome; quando o registro profissional não aparece no texto, "possível homônimo". Não tem funil: tem "vi" e um atalho para cadastrar o serviço de perícia.

**Impedimento.**
- Processo em que alguém do escritório aparece como perito (nomeado ou na reserva) **sai** da lista de assistente
  técnico do escritório. *Chamada minha*: se for "possível homônimo", não sai; fica com o aviso "possível
  impedimento", para não perder oportunidade real nem esconder o risco.
- Processo em que o escritório já tem um serviço de assistência técnica e alguém dele aparece como perito: a lista
  "Para perito" mostra **aviso de impedimento**.
- Na lista "Para perito", o selo do advogado é só histórico ("trabalhou com o escritório em N serviços"), sem
  destaque.

**Funil (só da lista de assistente técnico).** `Lead` (do escritório): processo, situação (Nova, Analisar, Contatada,
Proposta enviada, Fechada, Descartada), responsável, anotações, valor da proposta, lembrete de retorno (aviso no sino
no dia, pela Central de notificações), serviço criado. O `Lead` nasce quando alguém mexe na oportunidade; antes
disso a linha é só o `ProspectProcess` com situação "Nova".

**Fechar.** Pergunta qual lado é o cliente e abre o cadastro do serviço de assistência técnica preenchido
(processo, tribunal, vara, partes, advogados, perito do juízo, data da perícia) para conferir e salvar. Ao salvar,
as partes e os advogados entram em **"Partes e advogados"** (o módulo `/parties` muda de nome na tela): advogado que
já existe (mesma OAB e UF) é reaproveitado, o que não existe é criado. *Chamada minha*: os advogados entram no
cadastro do escritório **ao fechar**, não a cada publicação lida, para não encher o cadastro com milhares de nomes
que o escritório nunca procurou.

**Permissões.** Módulo novo `prospecting` na matriz (AD-137): `view` vê as listas, `update` anota e move no funil,
`create` **fecha** (cria o serviço) e `delete` **descarta**. *Chamada minha*: usar as ações que a matriz já tem em
vez de criar uma ação nova; a tela da matriz mostra os rótulos "Fechar" e "Descartar" nesse módulo. Preset: `admin`
tudo; `manager` e `operator` só `view` e `update`; o admin libera fechar e descartar pessoa a pessoa.

### Etapa 5 — Pacote completo

Planos novos `complete_monthly` (R$ 120) e `complete_yearly` (R$ 1.224, confirmado em 2026-11-30) em
`packages/contracts/src/schemas/billing.schema.ts`, na mesma assinatura do Asaas. O pacote libera o acesso, a
Automação processual e a Prospecção (e a Automação DJEN quando existir). *Chamada minha*: o pacote grava o
`automationUntil` que já existe e um `prospectingUntil` novo, e a API ganha um `ensureProspecting` ao lado do
`ensureAutomation`. O plano de R$ 80 (acesso + Automação processual) **continua à venda**, com menos recursos
que o completo: sem a Prospecção (usuário, 2026-11-30).

**Tela de planos** (`apps/web/src/routes/_public/billing/`, que já lista recursos por plano em
`@consts/plans.ts`): ganha o cartão do pacote completo e passa a mostrar **os recursos de cada plano**, para
comparar. Os textos dizem **o que o recurso faz** ("acompanha os seus processos no tribunal e avisa as
movimentações", "encontra todo dia processos com perícia na sua região", "avisa quando o seu nome aparece numa
nomeação"), **nunca o nome da fonte ou da ferramenta** (nada de Datajud ou DJEN na tela), como já manda a regra dos
parceiros em `AGENTS.md`. Sem o pacote, a página da Prospecção mostra
a oferta e a API recusa (como a Automação faz hoje com `ensureAutomation`). Pacote vencido: as áreas do escritório
param de contar para a leitura; os `Lead` ficam guardados.

## Divergências da spec

- O centro deixou de ser "nomeação de outro perito" e passou a ser **duas listas por atuação**; a nomeação do
  próprio perito, que a spec mandava para a Automação DJEN, virou a lista "Para perito" daqui.
- O gatilho da assistência técnica é a **perícia determinada/designada**, além da nomeação (perita, 2026-11-30).
- A escolha de tribunais virou **cidade base + raio**; os tribunais saem da área.
- Os "dados de busca do escritório" viraram o nome e o registro profissional de cada pessoa (etapa 2).
- Leitura e oportunidades **sem tenant**; a spec previa uma cópia por escritório.
- Janela: só o dia anterior, às 4h (a spec dizia ontem e hoje).
- Inteligência de mercado (PDJ-07), resumo diário (PDJ-08) e distância (PDJ-09) continuam fora do primeiro corte; a
  distância por raio entra já, a ordenação por distância da vara também.

## Left to the builder

- Formato e local do arquivo do IBGE e o regex de cidade a partir do nome do órgão.
- Se a API do DJEN aceita filtro por órgão (para o teto do `count`).
- Índices, paginação e busca das listas, seguindo as tabelas em modo servidor (AD-028).
- Desenho das telas dentro do padrão `ethica-web-standards` e da tipografia (AD-087).
- Os textos de tela, reaproveitando chaves do dicionário.
- Como dividir cada etapa em commits (o `tasks.md`).
