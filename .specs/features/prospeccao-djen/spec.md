# Prospecção pelo DJEN — Specification

**Origem**: conversa com o usuário em 2026-11-29, sobre o protótipo em HTML da perita (`monitor-djen-ethica.html`,
fora do repositório) e a skill pública `skills-datajud-djen` (lições de produção do DJEN). Cumpre a promessa da
AD-281 e da AD-304: a descoberta de processos novos vem do **DJEN** (Comunica PJe, `comunicaapi.pje.jus.br`).
Decisões do usuário: AD-320. Prefixo de requisito: `PDJ`.

## Problem Statement

O escritório só ganha trabalho de assistência técnica quando o advogado o procura. Toda nomeação de perito publicada
no DJEN abre uma janela curta (15 dias para a parte indicar assistente técnico), e depois dela vêm outras (perícia
marcada, laudo entregue para a parte se manifestar), mas ninguém lê o diário de dezenas de tribunais todo dia. O
protótipo da perita mostrou que dá: num único TRT, num único termo, saem centenas de publicações por dia, e cerca de
6% delas são nomeações de perito (consulta real ao TRT12 com "insalubridade", 26 e 27/11/2026: 759 publicações; 6
nomeações numa amostra de 100). O protótipo, porém, é de uma pessoa só, uma especialidade e um tribunal, guarda tudo
no navegador e não avisa ninguém.

## Goals

- [ ] Todo dia o escritório encontra, sem procurar, as **oportunidades** da sua especialidade nos tribunais que
      escolheu: processos em que **outro perito** foi nomeado, com o prazo que ainda resta.
- [ ] A oportunidade acompanha o processo: **nomeação**, **perícia marcada** e **laudo entregue** são três momentos de
      venda do mesmo processo, cada um com o seu prazo.
- [ ] A equipe trabalha as oportunidades num **funil** (situação, responsável, anotações, valor da proposta, lembrete
      de retorno) e, ao fechar, o **serviço de assistência técnica nasce preenchido**.
- [ ] **Inteligência de mercado**: empresas recorrentes, advogados, varas que mais nomeiam e quem nomeiam.
- [ ] Vendido no **pacote completo** de R$ 120/mês, que inclui o acesso ao Ethica, a Automação processual, a
      Prospecção e, quando existir, a Automação DJEN (AD-320).

## Out of Scope

| Feature | Reason |
| --- | --- |
| Automação DJEN (nomeação do próprio escritório na caixa de nomeações, intimações dos serviços com texto e prazo, partes e advogados no preenchimento) | Módulo de automação próprio, spec seguinte; usa a mesma leitura do DJEN e os mesmos dados de busca do escritório |
| Telefone e e-mail do advogado ou da empresa | O DJEN não traz; o contato é anotado à mão |
| Envio de mensagem ou proposta pelo Ethica | A abordagem é da pessoa; o Ethica organiza |
| Leitura do PDF dos autos (ata, petição) | O DJEN dá o texto da publicação e o link; o resto fica no PJe (IA adiada, AD-145) |
| Justiça Federal (TRF) | Não pedido; entra depois com a mesma leitura |

---

## Assumptions & Open Questions

Decididas pelo usuário em 2026-11-29: módulo pago à parte (AD-320), servidor no Brasil, vários pacotes de
especialidade, TRTs **e** TJs, os três momentos de venda, pacote completo de R$ 120/mês. O resto, a confirmar com a perita
antes do design.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Preço do pacote completo | R$ 120/mês | Decisão do usuário | Yes (usuário) |
| O que o pacote inclui | Acesso ao Ethica + Automação processual + Prospecção (e a Automação DJEN quando existir), tudo em R$ 120/mês (não soma aos R$ 60 do acesso) | Decisão do usuário em 2026-11-29 ("tudo incluso") | Yes (usuário) |
| O que é a "Automação processual" | O módulo que existe hoje (o acompanhamento pelo Datajud), já com esse nome na tela (AD-316); a Automação DJEN é um módulo novo e também entra no pacote quando existir (usuário, 2026-11-29) | Nome em uso no produto | Yes (AD-316) |
| Plano anual do pacote | R$ 1.224/ano (12 × R$ 120 com 15% de desconto, como os anuais de hoje) | Mesma regra de `BILLING_PLAN_CENTS` | No |
| Plano de R$ 80 (acesso + Automação) | Continua à venda para quem não quer a Prospecção | Não tirar opção de quem já paga | No |
| Prospecção sozinha, sem a Automação | Não existe: só no pacote completo | Decisão do usuário ("pacote completo") | No |
| Pacotes de especialidade | Busca por frases de nomeação comuns a todos ("perito nomeado", "nomeio como perito"…) e classificação da especialidade no Ethica, pela profissão escrita perto de "perito" ou pelo assunto. Pacotes candidatos e termos de cada um em `.specs/features/prospeccao-djen/termos-especialidades.md` (pesquisa com 14.877 nomeações de 51 tribunais) | A busca do DJEN é por frase exata, e buscar pelo assunto traz ~6% de nomeações | No (perita revisa a base de termos e escolhe os pacotes do lançamento) |
| Escolha do escritório | Um ou mais pacotes e um ou mais tribunais (TRTs e TJs), na configuração da Prospecção | Cada escritório vende numa região e numa especialidade | No |
| Perito do próprio escritório | Nomeação em que o perito é alguém do escritório **não** vira oportunidade (é trabalho, e vai para a Automação DJEN) | O protótipo já fazia isso com o nome da perita | No |
| Dados de busca do escritório | Nomes de quem atua no escritório, registros (CREA, CRM, CRC) e homônimos conhecidos, cadastrados uma vez e usados pela Prospecção e pela Automação DJEN | O protótipo deixou esses dados fixos no código | No |
| Uma oportunidade por processo | Os três momentos (nomeação, perícia marcada, laudo entregue) são etapas da mesma oportunidade, cada uma com data e prazo | Evita três linhas para o mesmo cliente em potencial | No |
| Prazo da nomeação | 15 dias úteis a partir da publicação (CPC 465 §1º; CLT 775 em dias úteis), mostrado como "até dd/mm (aprox.)": o Ethica não conhece os feriados locais nem a data exata da intimação | Prazo é orientação de venda, não controle processual | No |
| Prazo do laudo entregue | O prazo escrito na publicação, quando houver ("manifestem-se em 10 dias"); senão 15 dias úteis (CPC 477 §1º) | No trabalhista o juiz costuma fixar o prazo | No |
| Perícia marcada | Data, hora e local tirados do texto quando escritos; senão "ver publicação" | Nem todo despacho traz o local | No |
| Prazo vencido | A oportunidade com todos os prazos vencidos e sem situação de trabalho sai da lista principal (fica no filtro "Vencidas") | A lista mostra o que ainda dá para vender | No |
| Situações do funil | Nova, Analisar, Contatada, Proposta enviada, Fechada, Descartada (as do protótipo) | A perita já usa | No |
| Fechar a oportunidade | Pergunta qual parte é o cliente (reclamante ou reclamada) e cria o serviço de assistência técnica com processo, tribunal, vara, partes, perito do juízo e data da perícia, para a pessoa conferir antes de salvar | Mesmo princípio da automação: nada nasce sem a pessoa ver | No |
| Lembrete de retorno | Data escolhida na oportunidade; no dia, aviso no sino para o responsável | Usa a Central de notificações que já existe | No |
| Quem vê e quem mexe | Módulo novo na matriz de permissões (AD-137) com uma permissão própria para **fechar e descartar** oportunidade, separada de ver e anotar. Preset: só o `admin` fecha e descarta; nos escritórios com colaboradores o admin libera essa permissão pessoa a pessoa | Decisão do usuário em 2026-11-29: fechar cria serviço, então começa só com o admin | Yes (usuário) |
| Lado dos advogados | O DJEN dá o lado das partes, mas não o dos advogados; a tela mostra "lado a confirmar" e o link do PJe | Limite da fonte (protótipo e consulta real) | Yes (fonte) |
| Classificação automática | Sempre mostra o trecho original; a pessoa pode descartar ou corrigir a especialidade e a etapa | Regras de texto erram (protótipo) | No |
| Publicação cancelada | A etapa aparece "Cancelada pelo tribunal", não some | Tribunais cancelam depois de publicar (skill DJEN) | Yes (fonte) |
| Resumo diário | E-mail de manhã para quem pede, com as oportunidades novas ordenadas pelo prazo mais curto | Quem vende precisa saber cedo | No |
| Guarda dos dados (LGPD) | Guarda só o necessário (partes, advogados com OAB, trecho e link); oportunidade descartada ou vencida sem trabalho some depois de 90 dias | Dado público, mas de pessoas; finalidade clara | No |
| Servidor no Brasil | A leitura do DJEN roda num servidor no Brasil (a API recusa IP de fora com 403) | A Railway não tem região no Brasil (a confirmar no design); decisão do usuário | Yes (usuário) |
| Leitura compartilhada | Cada tribunal e termo é lido **uma vez por dia** para todos os escritórios, que recebem só o que casa com a sua escolha | O custo cresce com tribunais e termos, não com clientes (mesma lição do Datajud) | No (design) |
| Volume dos TJs | Leitura por tribunal, termo e dia; se um dia passar do teto da API (10.000), divide por órgão ou avisa no log, nunca corta em silêncio | TJSP e TJMG publicam muito mais que um TRT | No (design) |

---

## User Stories

### P1: Configurar a Prospecção — PDJ-01

1. WHEN o escritório tem o pacote completo THEN the system SHALL mostrar a configuração da Prospecção com os pacotes
   de especialidade, os tribunais (TRTs e TJs) e os dados de busca do escritório.
2. WHEN o escritório não tem o pacote THEN the system SHALL mostrar a oferta do pacote completo no lugar da página, sem
   chamar a API.
3. WHEN a configuração muda THEN the system SHALL usá-la a partir da próxima leitura do dia, sem apagar as
   oportunidades já encontradas.

### P1: Oportunidades encontradas todo dia — PDJ-02

1. WHEN o worker lê o DJEN de manhã (janela de ontem e hoje) THEN the system SHALL criar uma oportunidade para cada
   processo com nomeação de perito na especialidade e no tribunal escolhidos pelo escritório.
2. WHEN o perito nomeado é alguém do escritório THEN the system SHALL **não** criar a oportunidade.
3. WHEN a mesma publicação chega de novo (janela sobreposta, termos diferentes) THEN the system SHALL ignorá-la (chave:
   `id` da comunicação).
4. WHEN a oportunidade nasce THEN the system SHALL guardar tribunal, vara, número, classe, data da publicação, perito
   nomeado, partes com o lado, advogados com OAB, trecho, link e certidão.

### P1: Etapas do processo — PDJ-03

1. WHEN chega publicação de perícia marcada ou de laudo entregue de um processo que já é oportunidade THEN the system
   SHALL acrescentar a etapa, com data e prazo, e trazer a oportunidade para o topo.
2. WHEN chega laudo entregue ou perícia marcada de processo que ainda não é oportunidade THEN the system SHALL criar a
   oportunidade já nessa etapa.
3. WHEN o tribunal cancela uma publicação THEN the system SHALL marcar a etapa como cancelada.

### P1: Lista e funil — PDJ-04

1. WHEN a pessoa abre a Prospecção THEN the system SHALL listar as oportunidades em tabela (AD-319) com etapa, prazo
   restante, tribunal e vara, partes, perito nomeado e situação, ordenadas pelo prazo mais curto.
2. WHEN a pessoa filtra THEN the system SHALL filtrar por especialidade, tribunal, vara, etapa, situação, responsável
   e texto (parte, advogado, perito, número).
3. WHEN a pessoa abre uma oportunidade THEN the system SHALL mostrar as etapas com o trecho original, o texto inteiro
   (limpo de HTML), os links do PJe e da certidão, e os campos de trabalho: situação, responsável, anotações, valor da
   proposta e lembrete de retorno.
4. WHEN chega a data do lembrete THEN the system SHALL avisar o responsável no sino.

### P1: Fechar e criar o serviço — PDJ-05

1. WHEN a pessoa fecha a oportunidade THEN the system SHALL perguntar qual parte é o cliente e abrir o cadastro do
   serviço de assistência técnica preenchido, para conferir e salvar.
2. WHEN o serviço é salvo THEN the system SHALL ligar a oportunidade ao serviço e mostrar o link dos dois lados.

### P1: Pacote completo — PDJ-06

1. WHEN o admin escolhe o pacote completo THEN the system SHALL cobrar R$ 120/mês (ou o anual) na mesma assinatura do
   Asaas e liberar juntos o acesso ao Ethica, a Automação processual e a Prospecção.
2. WHEN o pacote vence THEN the system SHALL parar a leitura do DJEN do escritório e mostrar a oferta, guardando as
   oportunidades até a renovação.

### P2: Inteligência de mercado — PDJ-07

1. WHEN a pessoa abre a visão de mercado THEN the system SHALL mostrar, no período: empresas que mais aparecem nas
   oportunidades, advogados por quantidade de processos (com OAB e varas), e varas que mais nomeiam na especialidade
   com os peritos que nomeiam.
2. WHEN a pessoa clica numa empresa, advogado ou vara THEN the system SHALL filtrar a lista por ele.
3. WHEN a pessoa exporta THEN the system SHALL baixar a lista filtrada em CSV, com colunas em português.

### P2: Resumo diário — PDJ-08

1. WHEN há oportunidades novas no dia THEN the system SHALL mandar, a quem pediu, um e-mail de manhã com elas
   ordenadas pelo prazo mais curto, com link para cada uma.

### P3: Distância até o escritório — PDJ-09

1. WHEN a vara tem endereço conhecido THEN the system SHALL mostrar a distância até o escritório e permitir ordenar
   por ela (reaproveita o cálculo da Logística; viabilidade a ver no design).

---

## Edge Cases

- A API do DJEN fora do ar ou devolvendo 500 em rajada: a leitura tenta de novo com espaço entre as chamadas e, se
  desistir, retoma no dia seguinte com janela maior; o painel mostra "leitura incompleta" em vez de "nenhuma
  oportunidade".
- Página vazia no meio da paginação: tenta a mesma página de novo antes de desistir (skill DJEN).
- Mesma oportunidade em dois escritórios: cada escritório tem a sua cópia e o seu funil; a leitura é uma só.
- Nomeação de médico em processo de insalubridade (o protótipo descartava): fica na especialidade médica, não some.
- Texto da publicação com HTML hostil: guardado como veio e mostrado só depois de limpo (sem `class`, `style`, `id`,
  script ou links `javascript:`).
- Perito nomeado não identificado no texto: a oportunidade nasce com "perito não identificado (ver trecho)".
- Processo em segredo de justiça: se o DJEN não trouxer o texto (a confirmar no design), não vira oportunidade.

## Success Criteria

- [ ] Numa semana de leitura real do TRT12, a lista mostra todas as nomeações de perito engenheiro que o protótipo
      mostra para o mesmo período, e nenhuma em que o perito é do escritório.
- [ ] Um TJ de volume alto (TJSP ou TJMG) é lido num dia inteiro sem corte silencioso.
- [ ] Fechar uma oportunidade cria um serviço de assistência técnica com processo, vara, partes e perito preenchidos.
- [ ] A leitura diária termina antes das 07:00 de Brasília com os tribunais de todos os escritórios.
