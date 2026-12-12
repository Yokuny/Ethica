# Google Agenda na agenda — Specification

**Origem**: pedido do usuário em 2026-12-11: integrar o Google Agenda na agenda; o vínculo da conta pode ser feito em
`/account` ou no menu "…" de `/agenda`; a página de retorno é uma subpágina de `/agenda`; os botões do rodapé do
evento vão para um `ButtonGroup`. Prefixo de requisito: `GAG`. Spec escrita em 2026-12-11; **sem design** até o usuário
responder a tabela "Assumptions & Open Questions". Esta sessão entregou só a spec, sem código.

## Problem Statement

Hoje o único caminho da agenda do Field Desk até o Google Agenda é o link iCal de `/account` (`prazos-recebimentos`,
PRZ-03). Ele funciona, mas tem três atritos:

- **Atraso**: quem busca o link é o Google, quando quer, e o Field Desk não controla esse intervalo. Um compromisso
  marcado de manhã para a tarde pode não chegar ao celular a tempo.
- **Configuração escondida**: a pessoa gera o link, copia e precisa achar no Google onde assinar um calendário por
  endereço. O roadmap ainda tem "Assinar o feed num Google Agenda de verdade" sem conferir.
- **Link secreto**: quem tem o link lê a agenda; não há como saber onde ele foi colado.

O pedido é vincular a conta do Google uma vez, com dois cliques, e a partir daí o que entra, muda ou sai da agenda do
Field Desk aparece no Google Agenda da pessoa em instantes.

## Goals

- [ ] A pessoa vincula a conta do Google em `/account` ou no menu "…" de `/agenda`, sem copiar link.
- [ ] Compromissos e prazos do escritório aparecem num calendário próprio ("Field Desk") no Google Agenda da pessoa, e
      cada criação, alteração, cancelamento ou exclusão chega lá em até 1 minuto.
- [ ] O Field Desk só enxerga e só mexe no calendário que ele mesmo criou: nada dos outros calendários da pessoa é
      lido.
- [ ] Desvincular é um clique e limpa o que o Field Desk pôs no Google.
- [ ] O rodapé do compromisso fica no mesmo padrão do rodapé do prazo (ações secundárias agrupadas).

## Out of Scope

| Feature | Reason |
| --- | --- |
| Eventos do Google aparecendo na agenda do Field Desk | Resposta do usuário em 2026-12-11: só Field Desk → Google |
| Mudar o evento no Google e o compromisso mudar no Field Desk | Mesma resposta; o Field Desk é a origem e o Google é cópia |
| Entrar no Field Desk com a conta do Google | O acesso segue só por passkey do aparelho (`acesso-aparelho`); o vínculo é só da agenda |
| Outlook e Apple com vínculo de conta | Seguem pelo link iCal, que continua existindo |
| Financeiro (honorário, despesa, recebimento) no Google | Mesma regra do feed (`agenda-eventos`): o calendário externo não carrega a matriz de permissões |
| Convidar as partes como convidados do evento no Google | O aviso às partes já é o e-mail do Field Desk (`campo-vistorias`) |
| Um calendário do Google compartilhado pelo escritório | O vínculo é de cada pessoa, como o link iCal |

---

## Assumptions & Open Questions

Padrões propostos pelo agente. Cada linha "No" espera a resposta do usuário antes do `design.md`.

### Respondidas

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Direção | Só Field Desk → Google | Resposta de 2026-12-11 | Yes |
| "Página de fallback" | A página para onde o Google devolve a pessoa depois de autorizar, em `/agenda/google`: mostra sucesso, recusa ou erro e leva de volta à agenda | Resposta de 2026-12-11 | Yes |
| Botões no `ButtonGroup` | O rodapé do compromisso: "Cancelar compromisso" e "Editar" agrupados como no diálogo de prazo; a ação do Google entra no mesmo grupo | Resposta de 2026-12-11 | Yes |
| Onde vincular | `/account` (seção do calendário) e menu "…" de `/agenda` | Pedido de 2026-12-11 | Yes |

### Para o usuário

| # | Pergunta | Padrão proposto | Rationale | Confirmed? |
| --- | --- | --- | --- | --- |
| 1 | O que vai para o Google? | O mesmo do link iCal: compromissos não cancelados e prazos pendentes do escritório. Financeiro fora | Uma regra só para os dois caminhos; a pessoa já conhece | No |
| 2 | Cada pessoa vinculada recebe a agenda do escritório inteiro? | Sim, como o link iCal e como a tela da agenda (compromisso não tem dono) | Não existe hoje "compromisso de fulano"; filtrar por pessoa pediria um campo novo | No |
| 3 | Onde os eventos caem no Google? | Num calendário novo chamado "Field Desk", criado pelo Field Desk na conta da pessoa; nunca no calendário principal | Permissão mínima do Google (só o calendário criado pelo app), cor própria, e apagar tudo é apagar um calendário | No |
| 4 | Compromisso cancelado | Sai do Google. Concluído continua lá. Prazo protocolado, perdido ou cancelado sai | Igual ao link iCal | No |
| 5 | Alguém edita ou apaga o evento direto no Google | O Field Desk não lê de volta; na próxima mudança do compromisso o evento é regravado como está no Field Desk. A descrição do evento avisa "Altere no Field Desk" com o link | Consequência da direção escolhida | No |
| 6 | Quanto do passado vai na primeira carga? | Os últimos 60 dias e tudo que está à frente, como o link iCal | Mesma janela já decidida para o feed | No |
| 7 | Desvincular | Apaga o calendário "Field Desk" do Google e revoga a permissão. Aviso de confirmação antes | Não deixa cópia parada e desatualizada no Google | No |
| 8 | Qual ação do Google entra no rodapé do compromisso? | "Abrir no Google Agenda" (abre o evento numa aba), só para quem está vinculado e só quando o evento já foi enviado | Dá utilidade ao vínculo dentro do evento sem criar ação que muda dado | No |
| 9 | O link iCal continua? | Sim, na mesma seção de `/account`, para Outlook e Apple; com o Google vinculado a seção mostra o vínculo primeiro | Remover quebra quem já assinou | No |
| 10 | Vale para todos os planos? | Sim, sem depender do módulo Automação | É recurso básico de agenda, como o link iCal | No |
| 11 | Quem pode vincular? | Qualquer pessoa do escritório que vê a agenda (`agenda` `view`) | Mesma regra de quem gera o link iCal | No |
| 12 | Lembrete do Google (notificação antes do evento) | O padrão que a pessoa tem no Google para o calendário novo; o Field Desk não define lembrete | Os lembretes do Field Desk já existem (`avisos-notificacoes`); a pessoa ajusta o do Google lá | No |

### Restrições que já valem

| Restrição | De onde vem | Confirmed? |
| --- | --- | --- |
| O escritório nunca vem do navegador: o vínculo é sempre da sessão | AD-010 | Yes |
| O Google não é forma de entrar; toda sessão nasce da passkey | `acesso-aparelho` | Yes |
| A agenda guarda cópia que só a origem muda, pelo evento `agenda:entries_synced`; quem quer saber de mudança de data escuta os eventos, não lê outro módulo | AD-038, AD-039, AD-169 | Yes |
| Rotina de fundo roda no `apps/worker`, que fala com a API só pelo banco, pela fila `WorkerJob` | AD-267 | Yes |
| Escritório fechado (`isTenantOpen`) não recebe nada: o envio para e volta quando o acesso volta | `cadastro-checkout` | Yes |
| Texto que sai para fora (título e descrição do evento no Google) é pt-BR montado no servidor, como o iCal | AD-139 | Yes |
| Cada pessoa pertence a um escritório só (`User.Tenant`, e-mail único): um vínculo por pessoa | `packages/db/src/models/user.model.ts` | Yes |
| Segredo guardado no banco é cifrado com `packages/db/src/crypto.helper.ts`; nunca vai para log, resposta da API nem documentação | Padrão do repositório | Yes |
| Serviço de terceiro novo entra em `docs/partners.md` quando o código chegar | `AGENTS.md` | Yes |

---

## User Stories

### P1: Vincular a conta do Google — GAG-01

Como pessoa do escritório, quero vincular minha conta do Google à agenda para ver meus compromissos no celular sem
copiar link.

- **AC-01** Em `/account`, a seção do calendário mostra "Vincular Google Agenda" quando não há vínculo. No menu "…" de
  `/agenda` há o mesmo item, abaixo do filtro de tipo.
- **AC-02** Clicar leva à tela de permissão do Google, que pede só a permissão de criar e manter o calendário do
  próprio Field Desk.
- **AC-03** O Google devolve a pessoa para `/agenda/google`. A página mostra o andamento e termina em um de três
  estados: vinculado (com o e-mail da conta do Google e "Ir para a agenda"), permissão recusada (com "Tentar de novo")
  ou erro (com a mensagem traduzida e "Tentar de novo").
- **AC-04** A página de retorno só conclui o vínculo para a mesma sessão que começou o pedido; aberta sem pedido em
  andamento, com pedido vencido (mais de 10 minutos) ou de outra pessoa, mostra erro e não vincula nada.
- **AC-05** Vinculado, a seção de `/account` e o menu "…" de `/agenda` mostram o e-mail da conta do Google e a hora do
  último envio.
- **AC-06** Vincular de novo com outra conta do Google troca o vínculo: o calendário da conta antiga é tratado como em
  GAG-04.

### P1: Primeira carga — GAG-02

- **AC-01** Ao vincular, o Field Desk cria o calendário no Google e envia os compromissos e prazos da janela
  (pergunta 6). A pessoa não espera: a página de retorno termina logo e a carga segue no fundo.
- **AC-02** Cada compromisso vira um evento com hora de início e fim, título, local e descrição com tipo, processo,
  partes, observações e o link para o Field Desk; cada prazo vira um evento de dia inteiro com "Prazo: " no título. O
  conteúdo é o mesmo do link iCal.
- **AC-03** Repetir a carga (falha no meio, novo vínculo) não duplica eventos.

### P1: Manter o Google em dia — GAG-03

- **AC-01** Criar, editar, concluir, cancelar ou excluir um compromisso, e criar, mudar, resolver ou excluir um prazo,
  chega ao calendário de cada pessoa vinculada do escritório em até 1 minuto.
- **AC-02** Vale para toda origem que já chega à agenda: tela da agenda, data da perícia no cadastro e na edição do
  serviço, Logística, prazos e sugestões aprovadas.
- **AC-03** Excluir o serviço tira do Google os compromissos e prazos dele.
- **AC-04** Falha do Google (fora do ar, limite de uso) não quebra nem atrasa a ação da pessoa no Field Desk: o envio
  tenta de novo sozinho e, enquanto não passa, a tela do vínculo mostra que há envio pendente.
- **AC-05** Se a pessoa tirou a permissão do Field Desk no próprio Google ou apagou o calendário lá, o vínculo passa a
  "desconectado", o envio para, e a pessoa recebe um aviso na Central com "Vincular de novo".

### P1: Desvincular — GAG-04

- **AC-01** "Desvincular" em `/account` e no menu "…" de `/agenda`, com confirmação que diz o que acontece com o
  calendário no Google (pergunta 7).
- **AC-02** Depois de desvincular, nada mais é enviado, a permissão é revogada no Google e o Field Desk não guarda
  nenhuma credencial da conta.
- **AC-03** Pessoa removida do escritório ou desativada é desvinculada do mesmo jeito.

### P2: Rodapé do compromisso — GAG-05

- **AC-01** No diálogo do compromisso, o rodapé fica como o do prazo: "Remover" à esquerda; à direita, um
  `ButtonGroup` com as ações secundárias ("Cancelar compromisso", "Editar") e, fora dele, a ação principal ("Marcar
  como concluído").
- **AC-02** Para quem está vinculado, o grupo ganha "Abrir no Google Agenda" quando o evento daquele compromisso já
  foi enviado (pergunta 8). O diálogo do prazo ganha o mesmo botão no grupo dele.
- **AC-03** No celular o grupo quebra de linha sem cortar texto.

### P2: Seção do calendário em `/account` — GAG-06

- **AC-01** A seção mostra primeiro o Google (vincular, ou conta vinculada com último envio e desvincular) e depois o
  link iCal como está hoje, apresentado como o caminho para Outlook e Apple.

---

## Notas para o design

Não são decisões: são o que a leitura do código e das regras do Google mostrou e o design precisa resolver.

- **Permissão do Google**: a menor que serve é a do calendário criado pelo app (`calendar.app.created`: criar
  calendários secundários e manter os eventos deles). A classificação dela (sensível ou não) não está na página de
  escopos; conferir no Console do Google antes de escolher, porque muda o trabalho de verificação.
- **Publicação do app no Google** (ação do usuário): em modo de teste o vínculo vence em 7 dias e só entram até 100
  contas cadastradas à mão; para abrir a todos é preciso a verificação do Google (domínio verificado, página inicial
  e política de privacidade no mesmo domínio, e, se a permissão for sensível, justificativa e vídeo). A política de
  privacidade (`apps/web/src/routes/_public/privacy`) precisa citar o uso do Google Agenda.
- **Onde guardar o vínculo**: por pessoa, com a credencial de renovação cifrada
  (`packages/db/src/crypto.helper.ts`), o identificador do calendário, o e-mail da conta e o estado (ativo,
  desconectado). O feed atual guarda só `User.calendarFeedTokenHash`.
- **De evento do Google a item do Field Desk**: para não duplicar e para o "Abrir no Google Agenda", o identificador
  do evento no Google poderia ser derivado do id do compromisso ou do prazo, o que evitaria guardar um mapa por
  pessoa. O design confirma na documentação do Google se o id pode ser escolhido pelo cliente, o formato aceito e se o
  id de um evento apagado pode ser reusado (AC-03 de GAG-02 depende disso); se não puder, guarda-se o mapa.
- **Quem envia**: um assinante de eventos enfileira um `WorkerJob` por pessoa vinculada; o `apps/worker` chama o
  Google. Hoje só existe `agenda:entries_synced` (prazos, financeiro e a data da perícia do serviço, em
  `apps/api/src/events/event-types.ts`); `apps/api/src/modules/agenda/appointment.service.ts` não emite evento ao
  criar, editar ou excluir compromisso. O design decide o evento novo do compromisso. O pacote do client do Google segue o molde de `packages/datajud` (usado só pelo worker; a
  troca do código de autorização acontece na API).
- **Página de retorno**: `apps/web/src/routes/_private/agenda/google/index.tsx`, que recebe o código do Google na URL e
  o entrega à API. O endereço de retorno precisa ser cadastrado no Console do Google para produção e para o ambiente
  local. O pedido leva um valor de uso único preso à sessão (AC-04 de GAG-01).
- **Rodapé**: `apps/web/src/routes/_private/agenda/@components/appointment-detail.tsx` segue
  `apps/web/src/components/notification-dialog.tsx` (que já usa `ButtonGroup`).
- **Variáveis novas**: id e segredo do cliente do Google, na API e no worker (Railway), e a chave de cifra (conferir
  se já existe uma em uso com o `crypto.helper.ts`).
- **Revogar ao desvincular**: conferir se a revogação no Google vale só para a credencial daquele vínculo ou para toda
  a autorização da conta, antes de fixar a pergunta 7.
- **Textos**: "Google Agenda" aparece em tela como nome do destino, não como crédito; conferir com a regra de
  parceiros do `AGENTS.md`. Chaves novas no dicionário, genéricas (`link_account`, `unlink`, `last_sync`).
- **Glossário**: termo novo para o vínculo (sugestão: `CalendarLink`) entra em `docs/glossary.md` antes do código.

## Success Criteria

- Vincular leva menos de 1 minuto e não pede nada além de escolher a conta e aceitar a permissão.
- Um compromisso criado no Field Desk aparece no Google Agenda do celular em até 1 minuto, e some em até 1 minuto
  quando cancelado.
- A tela de permissão do Google mostra só o acesso ao calendário criado pelo Field Desk.
- Depois de desvincular, o Field Desk não aparece mais nos apps com acesso à conta do Google e não há credencial no
  banco.
- Nenhuma ação da agenda fica mais lenta ou falha por causa do Google.
