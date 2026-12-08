---
feature: Prospecção pelo DJEN (premium)
slug: prospeccao-djen
descricao: Módulo pago que encontra todo dia, no DJEN, oportunidades de assistência técnica nas nomeações de outros peritos
data: 2026-12-02
status: parcial
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db, packages/djen]
decisoes: [AD-320, AD-321, AD-322, AD-323, AD-324, AD-326, AD-327, AD-328, AD-329, AD-330, AD-344]
spec: [.specs/features/prospeccao-djen]
---

# Prospecção pelo DJEN (premium)

**Status**: parcial · **Atualizado**: 2026-12-01 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`, `packages/djen`

> Documento vivo. A intenção está em `.specs/features/prospeccao-djen/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='prospeccao-djen'`.

## O que foi feito

- Spec escrita (AD-320) e design aprovado (AD-320 a AD-324).
- Etapa 1 (varas compartilhadas, AD-321) e etapa 2 (atuação da pessoa, AD-322): ver `contatos-varas` e o "Histórico".
- Etapa 3 (leitura do DJEN, AD-323), concluída no código:
  - `packages/djen`: client da API pública do DJEN (`client.ts`), classificação por regras de texto (`classify.ts`: etapa, especialidade, perito nomeado, lista de reserva, perito substituído) e cidade do órgão julgador (`court-unit.ts`, com busca de município injetada pelo worker).
  - `packages/db`: `DjenPublication`, `ProspectProcess` e `DjenReadDay`, sem tenant; a vara da publicação vem do `CourtDivision` compartilhado.
  - `apps/worker/src/jobs/djen-read.ts`: um planejador às 04:00 enfileira um job por tribunal e dia, na menor prioridade; tribunal novo lê os últimos 15 dias; guarda só publicação relevante (com etapa), já limpa; órgão sem cidade reconhecível não vira vara.
  - 403 vira dia "bloqueado" com pausa de uma hora; DJEN fora do ar depois das tentativas vira dia "indisponível" com pausa de 30 minutos; as duas contadas só a partir do erro real.
  - Retenção (AD-326): o processo sai 90 dias depois da última etapa, junto com as publicações dele; publicação de processo vivo fica.
  - `PROSPECT_STAGES` e `SPECIALTIES` em `packages/contracts`.
- Etapa 4 (telas), parte A (plano `.specs/plans/2026-11-30-telas-prospeccao.md`):
  - Módulo `prospecting` na matriz de permissões (AD-137): `view` vê, `update` anota e mexe nas áreas, `create` fecha, `delete` descarta (a matriz mostra "Fechar" e "Descartar"); `manager` e `operator` só `view` e `update`.
  - `ProspectArea` (área de cada pessoa: cidade do IBGE, raio, especialidades) e `Lead` (oportunidade do escritório) em `packages/db`; peritos da publicação com chaves de nome (`personNameKeys`) para casar o nome da pessoa.
  - A leitura das 04:00 lê só os tribunais que as áreas tocam (sem área, não lê nada); a retenção guarda o processo que tem `Lead` aberto e apaga o `Lead` descartado há mais de 90 dias.
  - API `apps/api/src/modules/prospecting`: áreas da pessoa (com varas e tribunais de cada uma), municípios por UF e confirmação da cidade de um órgão sem vara (`linkDjenOrgan` em `court-division.service.ts`).
  - Web: menu "Prospecção", página `/prospecting` com o convite para cadastrar a área, `/prospecting/areas` (áreas e "Órgãos sem cidade"); `/parties` passa a se chamar "Partes e advogados".
- Etapa 4, parte B (assistente técnico):
  - `GET /prospecting/assistance`: processos com etapa aberta nas varas dentro do raio das áreas (minhas ou do escritório; quem não atua como técnico vê o escritório), especialidade das áreas ou "a confirmar", ordenados pelo retorno vencido e depois pelo prazo mais curto; sai o processo em que um perito ativo do escritório aparece com nome e registro; só o nome dá "possível impedimento"; cada advogado com "já trabalhamos juntos (N)" pela OAB.
  - Funil (`Lead`): `PUT /prospecting/leads/:processNumber` (situação, responsável, anotações, proposta, retorno, especialidade e etapa do escritório), `discard` (`delete`), `close` (`create`, liga o serviço de assistência técnica) e `prefill` (o serviço pronto para o formulário, dentro dos limites do cadastro).
  - Web: a lista na página `/prospecting`, "Fechar", que abre `/expert-cases/add` preenchido e fecha a oportunidade ao salvar. Desde a AD-330 o funil, as partes e os advogados (com os atalhos de busca do Google, Instagram e LinkedIn) ficam na página do processo, `/prospecting/details`.
- Etapa 4, parte C (perito):
  - `GET /prospecting/expert`: publicações dos últimos 15 dias, nos tribunais das áreas, em que aparece o nome de um perito do escritório (sem acento e sem caixa, nome completo ou primeiro e último), uma linha por publicação com quem casou, "nomeado(a)" ou "na reserva", "possível homônimo" quando o registro não aparece ou não bate (ou a pessoa não tem registro), trecho em volta do nome e "impedimento" quando o escritório tem assistência técnica no mesmo processo.
  - Web: abas "Para assistente técnico" e "Para perito" pela atuação da pessoa; "Vi" no navegador; "Cadastrar serviço" abre a perícia com processo, tribunal, esfera e data da nomeação.
- Etapa 4, parte D: `apps/worker/src/jobs/djen-terms.ts` toda segunda a partir das 08:00 conta as palavras e pares que aparecem depois de "perit" nas publicações da semana sem especialidade, tira os termos já conhecidos (`SPECIALTY_WORDS` de `packages/djen`) e manda os 30 mais frequentes, com exemplos, para `TERMS_INBOX` (sem a variável, só registra no log; sem candidato, não manda).
- Áreas de três tipos (`ProspectArea.kind`): raio em volta de uma cidade, estado inteiro ou lista de cidades com comarca (as cidades das varas da base compartilhada no estado, `GET /prospecting/district-cities`); os tribunais de cada área saem de `areaStates` (`packages/db/src/municipalities.ts`), a mesma regra na API e no worker; especialidades começam desmarcadas, com "Selecionar todas · Limpar seleção", e pelo menos uma é obrigatória.
- Assistência técnica mostra processo, tribunal, vara, comarca e partes, além do contratante (AD-327), no cadastro e no detalhe.
- Etapa 5 (pacote completo, AD-329): planos Mensal Completo (R$ 120,00) e Anual Completo (R$ 1.224,00) na tela de planos, com a comparação por módulo; sem o pacote, a Prospecção mostra a oferta e a API recusa.

## Por que

Toda nomeação de perito publicada no DJEN abre uma janela curta para a parte indicar assistente técnico, e depois
vêm a perícia marcada e o laudo entregue. Ninguém lê o diário de dezenas de tribunais todo dia; o protótipo em HTML
da perita mostrou que dá para fazer isso automaticamente (AD-320).

## Como

A API do DJEN recusa IP de fora do Brasil (403), por isso a leitura só vai para produção com a hospedagem na Hosteg
(AD-324). Fluxo diário, no worker de sempre (`apps/worker/src/jobs/djen-read.ts`):

1. O `djen_read` das 04:00 planeja um job `djen_read_court` por tribunal (TRTs e TJs) e dia ainda não lido: ontem e os
   15 dias anteriores. Cada job tem uma tentativa só; o dia que não terminou volta no plano do dia seguinte.
2. O job busca cada frase do tribunal e dia pelo client de `packages/djen` (um pedido por vez, com intervalo mínimo),
   limpa o texto, classifica e guarda só a publicação com etapa, agrupada no processo pelo número com a máscara do CNJ.
3. O órgão julgador vira a vara compartilhada (`CourtDivision`) pelo id já ligado ou pela cidade no nome. Releitura de
   um dia mais antigo acrescenta etapas e pessoas, mas não troca órgão, vara e classe do processo.
4. O resultado de cada tribunal e dia fica em `DjenReadDay` (`done`, `failed`, `unavailable`, `blocked`); depois do
   plano a retenção apaga o que venceu (AD-326).

Até a Hosteg, a leitura dos tribunais roda num computador da equipe com IP do Brasil (AD-328): o worker da Railway
tem `WORKER_DJEN=skip` (planeja e faz o resto) e o container de `docker-compose.djen.yml` tem `WORKER_DJEN=only` (pega
só os jobs que pedem ao DJEN da fila de produção, `djen_read_court` e, desde a AD-360, `djen_read_cases`, sem agendador). Subir: `docker compose -f docker-compose.djen.yml up --build -d`,
com `.env.djen.local` (fora do git) contendo só o `MONGODB_URI` do usuário `fielddesk-worker`. Os jobs esperam na fila
enquanto o computador está desligado.

`WORKER_CONCURRENCY` fica em 1: o job lê e regrava o `ProspectProcess`, e dois jobs ao mesmo tempo perderiam etapas.

## Como testar

- `pnpm run check`: unitários de `packages/djen` (client, classificação, órgão), `apps/worker/src/jobs/djen-read.int.test.ts` e `packages/db/src/models/djen.model.int.test.ts` (banco dos testes: `RUN_BOOK.md`).
- Leitura real: de um IP brasileiro, rodar o job contra o banco **local** (nunca produção) para um tribunal e um dia; deve gravar publicações, processos e varas.
- Medições (2026-11-30):
  - Classificador em 16.770 publicações reais (51 tribunais, 16 a 27/11): relevantes 14.354, perito substituído 805, lista de reserva 258, informática forense 110; 17% sem especialidade.
  - Órgãos: 86% de 4.073 resolvidos para uma cidade.
  - Leitura real do TRT12, um dia: 803 lidas, 193 guardadas, 105 processos, 33 varas (outro dia: 945, 255, 133, 12).

## Pendências

- [ ] Perita: revisar a base de termos `.specs/features/prospeccao-djen/termos-especialidades.md` e escolher as especialidades do lançamento.
- [ ] Usuário: migrar a hospedagem para a Hosteg (AD-324); até lá a leitura roda no computador da equipe (AD-328) e, na migração, a variável `WORKER_DJEN` sai do worker.
- [ ] Usuário: antes de ligar na Hosteg, confirmar o plano do Atlas e medir o tamanho das collections do DJEN depois de alguns dias (`docs/roadmap.md`).
- [ ] Etapa 4: e-mail semanal de termos novos e confirmação manual da cidade do órgão sem cidade reconhecível.
- [ ] Varas criadas pela leitura do DJEN: um nome mal resolvido cria vara errada para todos. Elas se reconhecem por ter `djenOrgIds` e nenhuma sugestão; a limpeza é apagar essas (ou tirar o id do órgão) e a regra mais estrita de cidade fica para depois.
- [ ] Menores adiados da etapa 3: reler um dia só acrescenta etapas; `DjenReadDay` nunca é apagado; a busca de `djenOrgIds` não filtra por tribunal; nomes de órgão sem "de" antes da cidade.
- [ ] Design: o que fazer com os ~19% de nomeações sem especialidade no texto (guardar a especialidade de cada perito vista em outras publicações).

## Histórico

- 2026-12-05 — Possível impedimento pelas partes (AD-344): na página do processo, cada parte e cada advogado com quem o escritório já trabalhou ganham um ponto amarelo com tooltip "Possível impedimento · Já trabalhamos juntos (N)"; a parte casa pelo nome sem caixa nem acento (`partyService.countCasesByPartyName`), o advogado segue pela OAB. Sai o selo verde "Já trabalhamos juntos (N)" do advogado. No banco local nenhum processo tem parte ou advogado em comum, então o ponto na Prospecção foi conferido pelo teste da página e pelo mesmo componente na lista de Partes e advogados.
- 2026-12-02 — Excluir o serviço tira o vínculo (`Case`) da oportunidade fechada pelo assinante de `case:deleted` (`prospectingService.unlinkCase`, AD-338); a oportunidade continua fechada e pode ser fechada de novo com outro serviço.
- 2026-11-29 — Spec a partir da conversa com o usuário sobre o protótipo `monitor-djen-ethica.html` e a skill pública `skills-datajud-djen`. Decisões do usuário: módulo pago à parte, servidor no Brasil, vários pacotes de especialidade, TRTs e TJs, etapas nomeação, perícia marcada e laudo entregue, pacote completo de R$ 120/mês incluindo a Automação processual (AD-320; composição a confirmar). Consulta real ao DJEN do computador local (TRT12, "insalubridade", 26 e 27/11): 759 publicações, ~6% nomeações; uma busca por texto aceitou 100 itens por página (a skill diz que o máximo é 50; não testamos a busca por OAB); partes vêm com o lado e advogados sem.

- 2026-11-29 — Composição do pacote confirmada pelo usuário: os R$ 120/mês já incluem o acesso ao Field Desk, a Automação processual e a Prospecção (não somam aos R$ 60). A futura Automação DJEN também entra no pacote, sem custo a mais.
- 2026-11-29 — Permissão própria para fechar e descartar oportunidade, no começo só do admin, liberada por ele pessoa a pessoa (decisão do usuário). Pesquisa de termos no DJEN: 16.770 publicações de 51 tribunais (16 a 27/11), 14.877 nomeações; a busca é por frase exata, ~3/4 do volume vem dos TJs, ~19% não dizem a especialidade e surgiram especialidades fora dos seis pacotes (odontologia, psicologia e serviço social, informática forense). Base em `.specs/features/prospeccao-djen/termos-especialidades.md`.
- 2026-11-30 — Design aprovado depois de uma conversa de desenho (brainstorming) com a perita respondendo por escrito: duas listas por atuação (perito: o próprio nome antes da intimação, nomeação autorizada e lista de reserva; assistente técnico: perícia determinada com os advogados de cada lado), área por cidade base e raio, varas compartilhadas com votos (AD-321), atuação obrigatória da pessoa (AD-322), leitura única sem tenant com regras de texto (AD-323), tudo na Hosteg (AD-324), plano anual de R$ 1.224 e plano de R$ 80 mantido sem a Prospecção. Divergências da spec listadas no design. Planos das etapas 1 e 2 em `.specs/plans/`.
- 2026-11-30 — Etapa 1 (varas compartilhadas, AD-321) implementada; falta a fusão em produção (`contatos-varas`, Pendências).
- 2026-11-30 — Etapa 2 concluída: atuação obrigatória da pessoa (AD-322), tópico 2 em /account, no cartão de /users; produção com todos em "ambos". Próxima: etapa 3 (leitura do DJEN), que depende da hospedagem no Brasil (AD-324).
- 2026-11-30 — Conferido na Railway (projeto em produção): Ethica API e worker rodam em US East (Virgínia, `us-east4`, IPs do Google Cloud) e o DJEN responde 403 aos dois; a Railway só oferece US East, US West, EU West e Southeast Asia, sem região no Brasil. Confirma a AD-324: a leitura do DJEN só roda em produção depois da migração para a Hosteg. O front não está na Railway.

- 2026-11-30 — Etapa 3 (leitura do DJEN) concluída. Divergências do design, decididas no plano: lê todos os TRTs e TJs (as áreas só existem na etapa 4); guarda só publicação relevante; órgão sem cidade não vira vara; o e-mail semanal de termos novos fica para depois da etapa 4. Decisões: chave de dedupe do job inclui o dia do planejamento (`djen_read_court:<tribunal>:<dia>:<planDay>`), senão um dia falho ou bloqueado nunca seria replanejado; janelas de lista de reserva e perito substituído de dia+15 de propósito (oportunidades para o perito do escritório). Produção só após a Hosteg (AD-324).
- 2026-11-30 — Revisão final da etapa 3: retenção pelo processo (90 dias depois da última etapa, com as publicações dele; publicação de processo vivo fica, AD-326); job de tribunal com uma tentativa só (o plano do dia seguinte repete); DJEN fora do ar depois das tentativas vira `unavailable` e pausa os outros tribunais por 30 minutos; o client reserva o horário do pedido antes de esperar; número do processo sempre com a máscara do CNJ; dia mais antigo não troca órgão, vara e classe; cancelada só com data de cancelamento (o `status` diferente de `P` não tem significado conferido).

- 2026-11-30 — Etapa 4, parte A (base): permissão `prospecting`, área e oportunidade, leitura só dos tribunais das áreas, retenção que guarda o funil, API e tela das áreas, "Partes e advogados". Divergências do design decididas no plano: os tribunais do perito são os da área (sem escolha à parte); a lista para perito não terá "citado(a)" nem a posição na reserva (a leitura só extrai nomeação e reserva); "vi" fica no navegador; lembrete de retorno sem aviso no sino nesta etapa; sem bloqueio do pacote até a etapa 5 (em produção as listas ficam vazias por causa do 403). Decisões da implementação: a cidade da área vem de `GET /prospecting/municipalities` (todos os municípios do IBGE por UF), não da lista de cidades das varas, que exige `court_divisions:view` e só tem cidades com vara; o corpo da confirmação do órgão usa `organId` (`orgId` é chave proibida na entrada, AD-010); cidade fora dos estados do tribunal é recusada. Tela não conferida no navegador (sessão local expirada).
- 2026-11-30 — Etapa 4, parte B (lista para assistente técnico e funil). Decisões da implementação: paginação por `page` + `limit`, como as outras listas; sem filtro de situação a lista esconde as descartadas e mostra as fechadas; reabrir só a descartada, a fechada aceita só anotações e fechar de novo em outro serviço dá conflito; ao fechar, o nome do contratante vem da parte cliente, porque o formulário de assistência técnica mostra o contratante no lugar do processo; se o serviço salvar e o fechamento falhar, o aviso manda fechar pela Prospecção. Tela não conferida no navegador (sessão local expirada).
- 2026-11-30 — Etapa 4, parte C (lista para perito). Decisões da implementação: uma linha por publicação com todas as pessoas do escritório que casaram; o "vi" é por navegador; a esfera ao cadastrar vem do tribunal (TRT trabalhista, TRF federal, os outros cível), o que também vale para os rótulos das partes na lista de assistente técnico; a barra de abas some quando a atuação lê uma lista só. Tela não conferida no navegador (sessão local expirada).
- 2026-11-30 — Etapa 4 concluída com a parte D (e-mail semanal de termos novos) e a revisão final da etapa: registro profissional comparado sem o nome do conselho e com a UF em qualquer posição; responsável desativado não trava o funil; órgão sem id fora da lista de pendentes; confirmar a cidade de um órgão só nos tribunais das próprias áreas; a esfera vem da API (`courtTypeOf`, com TRF federal); áreas de pessoas desativadas não contam; convite para cadastrar área também na lista para perito. Fora do preenchimento ao fechar, ao contrário do design: perito do juízo e data da perícia (o formulário de assistência técnica não tem esses campos). Quem já tinha matriz de permissões gravada não ganha a Prospecção sozinho: o admin marca na matriz. Plano arquivado em `.specs/features/prospeccao-djen/plans/2026-11-30-telas-prospeccao.md`.
- 2026-11-30 — Pedidos do usuário e da perita depois da etapa 4: área também pelo estado inteiro ou por cidades com comarca escolhidas; especialidades desmarcadas por padrão com "Selecionar todas · Limpar seleção" (o mesmo texto passou a valer nas outras seleções, antes "Marcar todas · Desmarcar todas"); assistência técnica com processo e partes (AD-327). Decisões: a lista de cidades com comarca vem das varas da base compartilhada, então cresce com a base e pode vir curta na produção de hoje; a área de cidades aceita qualquer município do estado vindo da API; distância só para área de raio. Plano: `.specs/features/prospeccao-djen/plans/2026-11-30-areas-e-assistencia.md`.
- 2026-11-30 — Lista de Serviços: a coluna "Cliente | Comarca" mostra o tribunal e a vara da assistência técnica quando ela tem tribunal (AD-327), na tela e na exportação. Produção: `TERMS_INBOX` definido no worker; as duas áreas sem tipo apagadas com cópia; nenhuma pessoa com matriz de permissões salva. Descoberto: o worker de produção não sobe desde 2026-11-28 porque o papel `ethica-worker` do Atlas não tem permissão nas collections novas (`courtsyncdays` e as da Prospecção); o usuário ampliou o papel no mesmo dia e o worker novo subiu (deploy `12c8e9b7`).
- 2026-11-30 — Leitura do DJEN em produção pelo computador do usuário até a Hosteg (AD-328): variável `WORKER_DJEN` no worker (`skip` na Railway, `only` no container local de `docker-compose.djen.yml`), que filtra os jobs pegos da fila; no modo `only` o agendador não roda. Uma rodada por dia basta: o plano das 04:00 enfileira e o container pega quando o computador acorda. Plano: `.specs/features/prospeccao-djen/plans/2026-11-30-leitor-djen-local.md`. O container roda com `NODE_ENV=development`, porque em `production` o worker exige um provedor de e-mail de verdade e este não manda e-mail. Conferido em produção: Railway com `djen="skip"` (deploy `a3813aac`); o container local leu TRT12 de 27/11 (803 lidas, 193 guardadas, 105 processos, em 41 s). Produção ainda sem área cadastrada, então o plano das 04:00 não enfileira nada até alguém cadastrar uma.
- 2026-11-30 — Etapa 5 concluída: pacote completo (AD-329). Decisões da implementação: uma data por módulo (`prospectingUntil` ao lado do `automationUntil`); o estorno só mexe nas datas dos módulos do plano; o bloqueio fica num layout `apps/web/src/routes/_private/prospecting/route.tsx`, que cobre as listas e as áreas; o `AutomationOffer` virou `PlanOffer` com o módulo; `/billing?upgrade=automation|prospecting`. Nenhum escritório de produção tem o pacote ao subir. Tela de planos com sete colunas não conferida no navegador. Plano: `.specs/features/prospeccao-djen/plans/2026-11-30-pacote-completo.md`.
- 2026-11-30 — Prospecção liberada para teste no escritório ETHICA, gravando `prospectingUntil` (31/12/2027) direto no banco de produção.
- 2026-11-30 — Tela de planos conferida no desktop. No upgrade de módulo (até três cartões) o carrossel centralizava o cartão Mensal, que não existe ali, e os cartões ficavam à direita com um vão à esquerda; agora, quando todos cabem, ficam juntos no centro (`apps/web/src/routes/_public/billing/@components/billing-plans.tsx`). Celular não conferido.
- 2026-11-30 — Telas da Prospecção conferidas no navegador (oferta sem o pacote, listas, área, detalhe e gravação). Corrigido: a classe do processo chega do tribunal com as letras acentuadas em minúscula ("AçãO"), agora acertada no client (`fixUpperCase` em `packages/djen/src/client.ts`) e nos dados já gravados, locais e de produção; nomes de partes, advogados e peritos quebram dentro da coluna em vez de passar por cima da seguinte; a aba de perito em "Peritos do escritório" diz "Nenhuma publicação com o nome dos peritos do escritório". Processos lidos antes das chaves de nome do perito quebravam a lista (só no banco local; produção já tinha as chaves).
- 2026-12-01 — Página do processo (AD-330): `/prospecting/details?processNumber=` abre pela linha das duas listas, com a leitura do processo, blocos de partes, advogados, peritos, etapas e publicações, e o formulário da oportunidade embaixo, salvo pelo cabeçalho e pelo rodapé; o diálogo do funil saiu. As listas perderam as colunas Partes e Advogados, e a API delas deixou de mandar partes e advogados e de contar os serviços em comum (isso passou para `GET /prospecting/leads/:processNumber`). Na página, vara e etapa aberta podem faltar: processo de órgão ainda sem cidade mostra o órgão, e prazo vencido mostra traço. Conferido no navegador com processo com e sem oportunidade, sem vara e com prazo vencido; a aba "Para perito" não tem resultado no banco local, então o clique na linha dela foi conferido só no teste. Plano: `.specs/features/prospeccao-djen/plans/2026-12-01-prospeccao-detalhes.md`.
- 2026-12-01 — Descartar na página do processo volta à lista como estava (aba e filtros, pelo histórico). A lista para assistente técnico também perdeu a coluna Perito judicial (pedido do usuário); os peritos ficam no bloco Peritos da página do processo, e a API da lista deixou de mandá-los.

## Referências

- Spec (congelada): `.specs/features/prospeccao-djen/`
- Lições de produção do DJEN: projeto `skills-datajud-djen` (skill `djen` e `docs/djen.md`), clonado fora do repositório
