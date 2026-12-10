# Intimações do DJEN nos serviços cadastrados — Specification

**Origem**: item de "Prioridade" do `docs/roadmap.md`, pedido do usuário em 2026-12-06 ("Novo processo de intimação
nos serviços já cadastrados"). É a parte de intimações da Automação DJEN (AD-320, item 2), puxada para a frente. A
publicação já é lida e aparece em Movimentações do serviço (`movimentacoes-djen`, AD-360); falta decidir o que ela
gera no serviço. Prefixo de requisito: `INT`. Spec escrita em 2026-12-10; **sem design** até a perita responder a
tabela "Assumptions & Open Questions".

## Problem Statement

Hoje a intimação chega ao serviço e fica parada numa linha de Movimentações. A perita precisa abrir cada serviço,
ler o texto e decidir sozinha se aquilo pede alguma coisa dela, qual o prazo e a partir de quando ele corre; depois
lança o prazo à mão. Num escritório com dezenas de processos, uma intimação de 5 dias passa despercebida até ser
tarde.

O que a primeira leitura de produção mostrou (69 publicações de 9 processos, TRT16, TJRS e TJSC, 2026-12-06):

- O **tipo** da comunicação não separa nada: 66 das 69 são "Intimação" (as outras, "Lista de distribuição").
- A maioria é endereçada **às partes** ("Fica a parte indicada no campo DESTINATÁRIO notificada…", "As partes ficam
  intimadas…"), não à perita.
- O mesmo processo cita **outros peritos**: numa cadeia de substituições aparecem vários nomes, um por despacho. Citar
  "perito" no texto não quer dizer que é para ela.
- Quando a intimação é para ela, o despacho costuma **escrever o prazo** ("Intime-se para dizer se aceita o encargo,
  no prazo de 15 (quinze) dias").
- Os assuntos que aparecem: nomeação ou substituição com prazo para aceitar; aceite da perita com prazo às partes;
  perícia designada com dia, hora e local; prorrogação do prazo do laudo; impugnação ou pedido de esclarecimentos;
  honorários (proposta, discordância, depósito); partes intimadas a se manifestar sobre o laudo.
- Processo sigiloso vem só com "Processo sigiloso. Para visualização do documento, consulte os autos digitais": sem
  texto nenhum (11 das 67 primeiras, todas do TJRS).

## Goals

- [ ] A intimação que **pede algo do escritório** é reconhecida no dia em que é lida e vira uma **sugestão** no serviço:
      o prazo com título e vencimento, ou a mudança no que já existe (o prazo do laudo, a data da perícia).
- [ ] O prazo sugerido mostra **de onde veio** (o trecho e o texto da publicação) e **como foi contado**, para a pessoa
      conferir antes de aprovar.
- [ ] Nada muda no serviço sem a aprovação da pessoa, como em toda a automação (AD-268).
- [ ] Publicação cancelada pelo tribunal deixa de valer: a sugestão pendente que nasceu dela se encerra e a linha de
      Movimentações mostra que foi cancelada.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Nomeação do próprio escritório em processo ainda **não cadastrado** (a "caixa de nomeações") | Outra parte da Automação DJEN (AD-320); a lista "Para perito" da Prospecção já mostra o nome da pessoa antes da intimação |
| Partes e advogados no preenchimento do serviço pelo DJEN | Outra parte da Automação DJEN (AD-320) |
| Contar a publicação para serviço parado | AD-121 e AD-360 continuam: só a movimentação lançada à mão conta (salvo resposta diferente na questão 12) |
| Calendário de feriados por tribunal e comarca | O Field Desk não conhece os feriados locais nem a suspensão de expediente; o prazo sai como aproximado, como na Prospecção |
| Ler o documento nos autos (PDF do PJe/eproc) | O DJEN dá o texto da publicação e o link; o resto fica nos autos (IA adiada, AD-145) |
| Mudar o acompanhamento do Datajud | As sugestões e avisos do Datajud seguem como estão (AD-304) |

---

## Assumptions & Open Questions

Padrões propostos pelo agente. Cada linha "No" espera a resposta antes do `design.md`. As perguntas da perita estão
escritas na rotina dela; as do usuário, separadas no fim. As linhas "Yes" são restrições que já valem pelas decisões
ativas e não precisam de resposta.

### Para a perita

| # | Pergunta (na rotina da perita) | Padrão proposto | Por quê | Confirmed? |
| --- | --- | --- | --- | --- |
| 1 | Quando o juiz manda intimar **você**, por onde você fica sabendo primeiro: pelo Diário (DJEN), pelo painel de intimações do PJe/eproc ou por e-mail do tribunal? Isso muda de tribunal para tribunal? | Tratar o Diário como **aviso antecipado**, não como a intimação oficial dela; o prazo sugerido diz "conferir no PJe" | Nos dados, a intimação no Diário é quase sempre endereçada às partes; a da perita costuma ir pelo sistema | No |
| 2 | Hoje, lendo uma publicação, como você reconhece que **é para você** e não para as partes ou para outro perito? Seu nome no texto basta? Onde ele precisa aparecer (perto de "intime-se", "nomeio", "manifeste-se")? | É para o escritório quando o texto traz o nome de uma pessoa do escritório (sem acento e sem caixa, como na Prospecção) **e** um pedido a ela no mesmo trecho; o resto não gera sugestão | O mesmo processo cita vários peritos; o nome sozinho daria sugestão errada | No |
| 3 | Que tipos de intimação para você existem na sua rotina? A lista ao lado está completa? Falta algum, sobra algum? | (a) dizer se aceita o encargo; (b) apresentar proposta de honorários ou falar sobre a discordância deles; (c) perícia designada (dia, hora, local); (d) entregar o laudo ou prorrogação do prazo do laudo; (e) esclarecimentos sobre o laudo ou impugnação; (f) laudo complementar; (g) honorários liberados ou depósito feito | Os assuntos que apareceram nas 69 publicações | No |
| 4 | Para cada tipo da pergunta 3, qual prazo vale quando o despacho **não escreve** o prazo? | Usar só o prazo escrito no texto; sem prazo escrito, sugerir o prazo **sem data**, para ela preencher | Evita inventar prazo legal; o despacho costuma escrever | No |
| 5 | O prazo conta em **dias úteis** ou **corridos**? É igual no trabalhista e no cível? | Dias úteis (segunda a sexta), mostrado como "até dd/mm (aprox.)" | Mesmo padrão da Prospecção; o Field Desk não conhece os feriados | No |
| 6 | A partir de **quando** você conta: do dia em que saiu no Diário, do dia útil seguinte, ou do dia em que abriu a intimação no PJe? | Do primeiro dia útil depois da data da publicação no Diário, com o aviso "confira a data da sua intimação" | É a única data que o Field Desk tem | No |
| 7 | Quando o despacho **prorroga** o prazo do laudo, você quer que o sistema sugira mudar a data do prazo "Entrega do laudo" que já existe, ou criar um prazo novo? | Sugerir mudar a data do "Entrega do laudo" existente, mostrando a data antiga e a nova | Um prazo por entrega; criar outro deixaria o antigo vencendo | No |
| 8 | Quando sai a **perícia designada** (dia, hora e local), você quer a sugestão de criar o compromisso na agenda, ou só o aviso? | Sugestão de criar o compromisso com o dia, a hora e o local do texto, para conferir | A data da perícia é compromisso, não prazo; errar a data é pior que não ter | No |
| 9 | Na **assistência técnica**, quando as partes são intimadas a falar sobre o laudo (ex.: 5 dias), esse prazo é seu também (você prepara o parecer para o advogado)? Quer o prazo sugerido nesses casos? | Sim: na assistência técnica, a intimação das partes sobre o laudo vira sugestão de prazo; na perícia, não | Na assistência o prazo da parte é o trabalho do escritório | No |
| 10 | E as intimações que **não pedem nada** de você (as partes intimadas sobre o seu aceite, sobre o depósito, sobre outra prova)? Quer um aviso no sino, ou basta aparecer em Movimentações? | Só Movimentações, sem aviso | Quase todo dia chega alguma; aviso de tudo vira ruído | No |
| 11 | Processo **sigiloso** chega sem texto ("consulte os autos digitais"). O que você quer ver? | Um aviso "Publicação em processo sigiloso: conferir nos autos", com o link, uma vez por publicação | Não dá para saber o que é, mas pode ser um prazo dela | No |
| 12 | Quando você aprova um prazo de **esclarecimentos** ou de **laudo complementar**, a movimentação do mesmo nome também deve ser lançada no serviço (a que conta para serviço parado)? | Sim: aprovar lança também a movimentação, com a data da publicação | Hoje ela lança as duas coisas à mão (AD-121) | No |
| 13 | Prazo curto (5 dias ou menos): quer **e-mail na hora**, além do sino? | Sim, e-mail na hora para prazo de até 5 dias úteis; os outros, no resumo do dia | Mesmo critério do alvará (AD-279): o urgente não espera o resumo | No |
| 14 | Quando o tribunal **cancela** uma publicação que já virou prazo aprovado, o que você espera? | Aviso "Publicação cancelada pelo tribunal" no serviço, com o prazo aprovado intacto para ela decidir; a sugestão ainda pendente se encerra sozinha | Prazo aprovado é decisão dela; o sistema não apaga | No |

### Para o usuário

| # | Pergunta | Padrão proposto | Por quê | Confirmed? |
| --- | --- | --- | --- | --- |
| 15 | Qual plano libera as sugestões de intimação: a Automação (que já mostra as publicações, AD-360) ou só o pacote completo (onde a AD-320 pôs a Automação DJEN)? | Automação, junto com as publicações | A leitura já é da Automação; separar criaria um terceiro módulo para a mesma lista | No |
| 16 | Quantos dias para trás a leitura volta a pedir, para pegar o cancelamento de publicação já guardada? | 15 dias | Hoje pede só do último dia em diante e nunca vê o cancelamento (pendência de `movimentacoes-djen`) | No |

### Restrições que já valem

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Tudo nasce como sugestão ou aviso | Nenhum prazo, compromisso ou mudança é aplicado sem aprovação; aprovar segue o service dono do dado | AD-268, AD-320 | Yes (AD) |
| Quem vê e quem aprova | Vê quem vê o módulo do alvo (Serviços para prazo e compromisso); aprova quem pode alterar serviços, na lista única de Notificações e no serviço | AD-268, AD-282; o serviço não guarda quem é o perito, então não há "só a pessoa nomeada" | Yes (AD) |
| Leitura uma vez por dia, no leitor com IP do Brasil | A sugestão pode chegar um ou mais dias depois da publicação (computador desligado, AD-328); o vencimento é contado da publicação, nunca do dia da leitura, e a sugestão mostra as duas datas | AD-328, AD-360 | Yes (AD) |
| Publicação não conta para serviço parado | Só a movimentação lançada (à mão ou pela aprovação, se a questão 12 for sim) | AD-121, AD-360 | Yes (AD) |

---

## User Stories

### P1: Reconhecer a intimação que pede algo do escritório — INT-01

1. WHEN o worker guarda uma publicação nova de um serviço acompanhado THEN the system SHALL decidir se ela pede algo
   do escritório pela regra da questão 2 e classificá-la num dos tipos da questão 3, ou em nenhum.
2. WHEN a publicação não pede nada do escritório THEN the system SHALL só mostrá-la em Movimentações (questão 10).
3. WHEN a mesma publicação é lida de novo THEN the system SHALL não criar outra sugestão (chave: o id da comunicação no
   DJEN e o serviço).
4. WHEN a publicação é a primeira leitura do histórico do processo (anterior ao serviço entrar na Automação) THEN the
   system SHALL não criar sugestão, como a linha de base do Datajud.

### P1: Sugerir o prazo — INT-02

1. WHEN a intimação é de um tipo que gera prazo THEN the system SHALL criar a sugestão "Criar prazo" no serviço, com
   título pelo tipo, vencimento contado pelas questões 4 a 6 e o trecho da publicação.
2. WHEN a pessoa aprova THEN the system SHALL abrir o prazo preenchido para conferir título e vencimento e criá-lo como
   prazo do serviço, pelo mesmo caminho da criação à mão.
3. WHEN a pessoa rejeita THEN the system SHALL guardar o motivo opcional, como nas outras sugestões.
4. WHEN o prazo não está escrito e o tipo não tem prazo padrão THEN the system SHALL sugerir o prazo sem data, que só é
   criado com a data preenchida.

### P1: Mudar o que já existe — INT-03

1. WHEN o despacho prorroga ou fixa o prazo do laudo e o serviço tem o prazo "Entrega do laudo" pendente THEN the
   system SHALL sugerir a nova data, mostrando a antiga (questão 7).
2. WHEN o prazo já está na data proposta THEN the system SHALL encerrar a sugestão sozinha, como as do Datajud.

### P1: Publicação cancelada — INT-04

1. WHEN o tribunal cancela uma publicação já guardada THEN the system SHALL marcar a linha em Movimentações como
   cancelada e encerrar a sugestão pendente que nasceu dela.
2. WHEN a sugestão já foi aprovada THEN the system SHALL seguir a questão 14.
3. WHEN o worker lê as publicações de um processo THEN the system SHALL voltar os dias da questão 16, para ver os
   cancelamentos.

### P2: Perícia designada — INT-05

1. WHEN a intimação traz dia, hora e local da perícia THEN the system SHALL seguir a questão 8, com o texto da
   publicação ao lado.

### P2: Processo sigiloso e assistência técnica — INT-06

1. WHEN a publicação vem só com a frase de processo sigiloso THEN the system SHALL seguir a questão 11.
2. WHEN o serviço é assistência técnica THEN the system SHALL seguir a questão 9.

### P2: Movimentação e entrega — INT-07

1. WHEN a pessoa aprova o prazo de esclarecimentos ou de laudo complementar THEN the system SHALL seguir a questão 12.
2. WHEN o prazo sugerido é curto THEN the system SHALL seguir a questão 13.

---

## Notas para o design

- A publicação guardada (`CourtPublication`, `packages/db/src/models/court-publication.model.ts`) não tem os
  destinatários. O DJEN os manda (`destinatarios` e `destinatarioadvogados` em `DjenItem`,
  `packages/djen/src/client.ts`); se a questão 1 ou 2 depender deles, o model ganha o campo.
- O nome da pessoa do escritório casa como na lista "Para perito" da Prospecção (`personNameKeys`); a regra de "pedido
  no mesmo trecho" é nova e depende da questão 2.
- A sugestão de prazo é um alvo novo em `CaseProposal` (`packages/contracts/src/schemas/automation-rules.ts`); a de
  compromisso também, se a questão 8 for sim.
- A leitura só pede do último dia guardado em diante (`apps/worker/src/jobs/djen-cases.ts`); a volta da questão 16
  custa os mesmos pedidos, com mais páginas.
- Exemplos reais ficam fora do repositório: os textos têm nomes, CPF e número de processo.

## Success Criteria

- [ ] Nas publicações de produção já guardadas, toda intimação que pede algo da perita gera a sugestão certa, e
      nenhuma intimação só das partes (na perícia) gera sugestão. Conferido com a perita, publicação a publicação.
- [ ] Nenhum prazo aparece no serviço sem aprovação.
- [ ] Uma publicação cancelada não deixa sugestão pendente.
