# Feedback do usuário — Specification

**Origem**: pedido do usuário em 2026-12-06 (`docs/roadmap.md`, "Prioridade — próximos a implementar"): o usuário reportar bug, erro ou divergência e sugerir ajuste ou funcionalidade, de dentro do sistema. Perguntas respondidas pelo usuário na mesma data (AD-354). Prefixo de requisito: `FDB`. Termo: **Feedback** (`docs/glossary.md`).

## Problem Statement

Quem usa o Ethica e encontra algo errado, ou tem uma ideia de melhoria, não tem por onde avisar de dentro do sistema. O único caminho é o formulário público de Contato (`/contact`, AD-249), feito para o visitante: pede nome, e-mail e telefone de novo, não sabe em que tela a pessoa estava nem de que escritório ela é, e fica fora da área logada. O resultado é problema que ninguém relata, ou relato sem o contexto que permite reproduzir.

## Goals

- [ ] De qualquer página da área logada, em dois cliques, a pessoa relata um problema ou sugere uma melhoria sem sair da tela.
- [ ] O Ethica recebe cada relato por e-mail, já com quem enviou, de qual escritório, em que tela e em que aparelho.
- [ ] Quando o sistema falha, a própria falha oferece o envio do erro, com os dados técnicos já preenchidos.
- [ ] Vale para todo papel (`admin`, `manager`, `operator`) e todo tipo de serviço (AD-308).

## Out of Scope

| Feature | Reason |
| --- | --- |
| Guardar o relato no Ethica | Decisão do usuário: o relato chega só por e-mail (AD-354). |
| Lista de relatos para o administrador da plataforma | Sem relato guardado não há lista; a caixa de e-mail é a fila. |
| Usuário acompanhar situação ou receber resposta | Decisão do usuário: o que for corrigido ou aceito aparece no sistema, sem aviso a quem relatou e sem garantia de atendimento. |
| Captura automática da tela | A pessoa escolhe ou cola a imagem; captura automática falha em mapa e imagem e é a parte mais trabalhosa. |
| Guardar a imagem no bucket do escritório | A imagem vai como anexo do e-mail; nada entra em `tenants/<tenantId>/` (AD-340) nem na cota do escritório. |
| Botão de envio em erro de preenchimento ou de permissão | Não é falha do sistema; geraria e-mail de "campo obrigatório". |
| Mudar o formulário público de Contato | Continua como está (AD-249), para o visitante. |
| Relato pelas páginas sem login | Quem não entrou usa o Contato. |

## Já existe (reaproveitar)

- `apps/web/src/components/page-menu.tsx` — o menu "…" do cabeçalho da página, hoje em 10 páginas.
- `apps/api/src/modules/contact/` — envio de mensagem por e-mail à caixa do Ethica, sem guardar, com o texto escapado (AD-249). É o modelo do envio; o relato é de quem está logado, então quem enviou e o escritório vêm da sessão, nunca do formulário (AD-010).
- `apps/api/src/middlewares/rate-limit.middleware.ts` — limites de envio por chave.
- `packages/mail` — provedores de e-mail (hoje sem anexo).

## Assumptions & Open Questions

Respostas do usuário em 2026-12-06 marcadas "Yes". As demais são padrões a confirmar antes do design.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Nome do conceito | `Feedback`; na tela, "Reportar um problema" e "Sugerir melhoria"; o que foi enviado é "relato" | `Report` é o laudo e `Suggestion` é a sugestão do Datajud | Yes |
| Para onde chega | Só e-mail ao Ethica; nada guardado | Decisão do usuário | Yes |
| Retorno a quem relatou | Nenhum: sem situação, sem resposta, sem garantia de atendimento | Decisão do usuário | Yes |
| Onde fica a entrada | Nos três pontinhos do cabeçalho de **toda** página da área logada | Decisão do usuário | Yes |
| Formato | Dois itens no menu, uma janela só, já no tipo certo; bug, erro e divergência são um tipo só ("problema") | Quem usa não distingue os três | Yes |
| O que vai junto sem digitar | Nome, e-mail, papel, escritório, endereço da tela, data e hora, navegador e sistema, tamanho da tela, tema, tamanho de texto e versão do Ethica; a janela avisa | Permite reproduzir | Yes |
| Imagem | Sim: escolhida ou colada pela pessoa, como anexo do e-mail, sem guardar | Problema visual não se explica só em texto | Yes |
| Quantidade e tamanho das imagens | Até 3, PNG ou JPG, 5 MB cada | Depende do que o provedor de e-mail aceita e do caminho do envio (`packages/mail` hoje não manda anexo; `arquivos-s3` tirou arquivo grande de dentro da API); fecha no design | No |
| Onde o erro oferece o envio | Tela de erro nova (quando a página quebra) e avisos de falha do sistema | Só o que é problema do Ethica | Yes |
| Limite | 10 relatos por pessoa a cada hora | Quem testa acha vários problemas seguidos | Yes |
| Falha no envio | A janela fica aberta com texto e imagens e deixa tentar de novo | Sem relato guardado, a janela é a única cópia | Yes |
| Caixa de destino | A mesma do Contato (`CONTACT_EMAIL`), com o assunto do e-mail separando relato de contato | Uma caixa só para configurar | No |
| Responder ao e-mail | O e-mail sai com "responder para" no endereço de quem relatou, para o Ethica poder tirar dúvida | Não cria obrigação de resposta | No |
| Tamanho da descrição | De 10 a 5.000 caracteres | Evita envio vazio e texto sem fim | No |
| O que é "falha do sistema" num aviso | Erro inesperado do servidor, servidor fora do ar ou sem resposta; não entram preenchimento, permissão, não encontrado, limite de envio e regra de negócio | Separa defeito do Ethica de uso normal | No |
| Dado de cliente no relato | O endereço da tela vai inteiro: página, identificador do registro, filtros e o **texto digitado na busca** (que pode ser nome de cliente ou número de processo); o print vai como a pessoa mandou. A Política de privacidade precisa citar o relato. Na pergunta ao usuário foi dito, errado, que o endereço não levava nome nem número: confirmar de novo | As listas guardam busca e filtros no endereço; o texto final da política está pendente com o advogado (`paginas-publicas`) | No |
| Páginas sem cabeçalho de página (vistoria em campo, mapa) | Ganham os três pontinhos no ponto equivalente do topo | "Toda página" não pode ter exceção escondida | No |
| Escritório com acesso vencido | Fica só na tela de planos, que não tem os três pontinhos; quem precisar fala pelo Contato | A janela é da área logada | No |
| Ordem de entrega | Tudo numa entrega só; se for preciso dividir, imagens e envio do erro vêm depois do relato pelo menu | O usuário pediu os três; a divisão não foi perguntada | No |

## User Stories

### P1: Relatar um problema ou sugerir melhoria de qualquer página ⭐ MVP — FDB-01, FDB-02

**User Story**: Como pessoa do escritório, de qualquer papel, quero avisar o Ethica de um problema ou dar uma ideia sem sair da tela em que estou.

**Acceptance Criteria**:

1. WHEN abro qualquer página da área logada THEN the system SHALL mostrar os três pontinhos no cabeçalho com "Reportar um problema" e "Sugerir melhoria", depois das ações próprias da página, quando houver.
2. WHEN escolho um dos dois itens THEN the system SHALL abrir uma janela por cima da página, já no tipo escolhido, com o campo de descrição, o campo de imagens e uma linha dizendo que dados da conta e da tela vão junto.
3. WHEN envio com a descrição fora do tamanho aceito THEN the system SHALL recusar e apontar o campo, sem enviar nada.
4. WHEN envio um relato válido THEN the system SHALL mandar um e-mail à caixa do Ethica e mostrar "Relato enviado", fechando a janela.
5. WHEN o e-mail chega THEN the system SHALL trazer no assunto o tipo (problema ou sugestão) e o escritório, e no corpo a descrição e o contexto de FDB-03.
6. WHEN sou `admin`, `manager` ou `operator` THEN the system SHALL oferecer os mesmos dois itens, em todas as páginas a que tenho acesso.
7. WHEN envio THEN the system SHALL não guardar o relato no banco nem criar notificação para ninguém do escritório.
8. WHEN fecho a janela sem enviar e a abro de novo THEN the system SHALL abrir vazia.

**Independent Test**: e2e do envio (e-mail montado, destino vindo só do servidor, 401 sem sessão, 400 com descrição inválida) e teste estrutural que percorre as páginas da área logada e falha se alguma não tiver os dois itens.

### P1: Contexto automático — FDB-03

**User Story**: Como Ethica, quero receber o relato já com quem, onde e em que aparelho, para reproduzir sem perguntar.

**Acceptance Criteria**:

1. WHEN um relato é enviado THEN the system SHALL incluir nome, e-mail e papel de quem enviou e o nome do escritório, lidos da sessão no servidor, nunca do formulário.
2. WHEN um relato é enviado THEN the system SHALL incluir o endereço da tela em que a janela foi aberta, a data e hora, o navegador e o sistema, o tamanho da tela, o tema, o tamanho de texto e a versão do Ethica.
3. WHEN o formulário manda nome, e-mail, papel ou escritório THEN the system SHALL recusar o envio (corpo estrito).
4. WHEN o texto da pessoa tem marcação HTML THEN the system SHALL mostrá-la como texto no e-mail.

**Independent Test**: e2e conferindo o corpo do e-mail contra a sessão de dois escritórios diferentes e com corpo adulterado.

### P1: Imagem no relato — FDB-04

**User Story**: Como pessoa do escritório, quero mandar o print do que estou vendo.

**Acceptance Criteria**:

1. WHEN escolho um arquivo ou colo uma imagem na janela THEN the system SHALL listá-la com miniatura e a opção de remover.
2. WHEN passo de 3 imagens, de 5 MB numa imagem ou mando outro formato que não PNG ou JPG THEN the system SHALL recusar aquela imagem e dizer o motivo, mantendo as outras.
3. WHEN envio com imagens THEN the system SHALL anexá-las ao e-mail, sem gravar no bucket nem descontar da cota do escritório.
4. WHEN o arquivo diz ser imagem e não é THEN the system SHALL recusar o envio no servidor.
5. WHEN a janela tem imagem THEN the system SHALL avisar que ela é enviada ao Ethica como está.

**Independent Test**: e2e com 1 e 3 imagens, com a quarta, com arquivo acima do tamanho e com tipo falso; unit do campo de imagens (escolher, colar, remover).

### P1: Enviar o erro quando o sistema falha — FDB-05, FDB-06

**User Story**: Como pessoa do escritório, quando o sistema falha quero só confirmar o envio do erro e, se quiser, acrescentar o que estava fazendo.

**Acceptance Criteria**:

1. WHEN uma página quebra THEN the system SHALL mostrar uma tela de erro (no lugar do que aparece hoje) com a mensagem, "Tentar de novo" e "Enviar este erro".
2. WHEN um aviso é de falha do sistema THEN the system SHALL mostrar nele o botão "Enviar erro".
3. WHEN o aviso é de preenchimento, permissão, não encontrado, limite de envio ou regra de negócio THEN the system SHALL não mostrar o botão.
4. WHEN aciono "Enviar este erro" ou "Enviar erro" THEN the system SHALL abrir a mesma janela no tipo problema, com os dados técnicos do erro já anexados e visíveis de forma resumida, a descrição opcional e o campo de imagens.
5. WHEN envio pela falha THEN the system SHALL mandar no e-mail, além do contexto de FDB-03, a mensagem do erro, a chamada que falhou e o código da resposta, sem o conteúdo enviado nem recebido na chamada.
6. WHEN a tela de erro aparece para quem não tem sessão THEN the system SHALL mostrar a mensagem e "Tentar de novo", sem o envio.

**Independent Test**: unit da tela de erro e do aviso (falha do sistema mostra o botão; erro de preenchimento não); e2e do envio com os dados do erro.

### P1: Limite e falha no envio — FDB-07, FDB-08

**User Story**: Como Ethica, quero que ninguém encha a caixa; como pessoa do escritório, não quero perder o que escrevi quando o envio falha.

**Acceptance Criteria**:

1. WHEN a mesma pessoa passa de 10 relatos em uma hora THEN the system SHALL recusar o seguinte e dizer para tentar mais tarde.
2. WHEN o envio é recusado pelo limite, o e-mail não sai, a caixa de destino não está configurada ou não há conexão THEN the system SHALL manter a janela aberta com o texto e as imagens, mostrar o motivo e deixar tentar de novo.
3. WHEN a tentativa seguinte dá certo THEN the system SHALL mandar um único e-mail.
4. WHEN o limite de uma pessoa é atingido THEN the system SHALL continuar aceitando relatos das outras pessoas do mesmo escritório.

**Independent Test**: integração do limite por pessoa (11º envio recusado, outra pessoa passa); e2e da caixa não configurada e do provedor falhando; unit da janela mantendo o conteúdo depois do erro.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| FDB-01 | Três pontinhos com os dois itens em toda página da área logada | MVP | Pending |
| FDB-02 | Janela única, envio por e-mail, sem guardar e sem retorno | MVP | Pending |
| FDB-03 | Contexto automático lido da sessão e da tela | MVP | Pending |
| FDB-04 | Até 3 imagens como anexo do e-mail | MVP | Pending |
| FDB-05 | Tela de erro com "Enviar este erro" | MVP | Pending |
| FDB-06 | "Enviar erro" nos avisos de falha do sistema | MVP | Pending |
| FDB-07 | Limite de 10 por pessoa a cada hora | MVP | Pending |
| FDB-08 | Falha no envio preserva a janela | MVP | Pending |

## Success Criteria

- [ ] De qualquer página logada, um relato sai em até dois cliques mais a descrição.
- [ ] Todo e-mail de relato diz quem, de qual escritório, em que tela e em que aparelho, sem a pessoa digitar nada disso.
- [ ] Nenhuma página da área logada fica sem os dois itens (o teste estrutural trava página nova sem eles).
- [ ] Nenhum relato escrito se perde por falha de envio enquanto a janela está aberta.
- [ ] Nenhum dado do relato fica guardado no banco ou no bucket.
