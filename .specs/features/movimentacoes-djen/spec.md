# Movimentações do serviço com as publicações do DJEN

**Slug**: `movimentacoes-djen` · **Data**: 2026-12-06 · **Prefixo**: `MVD`

## Problem

A página do serviço tem duas seções que falam do andamento do processo: **No tribunal** (movimentos do Datajud) e
**Movimentações** (lançadas à mão). O usuário não sabe o que vai em cada uma, e a lista do Datajud não diz nada: só o
nome do movimento em código ("Expedição de documento · Outros documentos", "Publicação", "Mero expediente"). O texto do
despacho e da intimação está no DJEN, que o Ethica já lê para a Prospecção (AD-304, AD-323).

É o item "Novo processo de intimação nos serviços já cadastrados" do `docs/roadmap.md`, só na parte da movimentação:
prazo e notificação a partir da intimação continuam para depois.

## Goals

- Uma seção só, **Movimentações**, com tudo o que aconteceu no processo, por data.
- Cada publicação do DJEN mostra o que foi decidido ou pedido, com o texto inteiro e o documento no tribunal a um clique.

## Out of scope

- Prazo, aviso no sino ou sugestão a partir da publicação do DJEN.
- Mudar o acompanhamento do Datajud: o worker continua consultando para as sugestões, os avisos e a página Automação.
- Publicação contar para serviços parados (AD-121): só a movimentação lançada à mão conta, como hoje.

## Requirements

- **MVD-01** A seção "No tribunal" sai da página do serviço. A seção "Movimentações" mostra, numa lista só, da mais
  nova para a mais antiga: as movimentações lançadas à mão, as publicações do DJEN e os movimentos do Datajud.
- **MVD-02** A linha de uma publicação mostra o tipo da comunicação, o órgão e um trecho do texto que começa no ato
  (despacho, decisão, intimação), não no cabeçalho do tribunal. Clicar abre o texto inteiro e o link do documento.
- **MVD-03** Cada linha diz de onde veio: lançada à mão, Diário de Justiça ou tribunal.
- **MVD-04** O worker lê, uma vez por dia, as publicações de cada processo acompanhado (os mesmos da Automação:
  `listTrackedCases`) pelo número, a partir do dia da última publicação guardada; a primeira leitura traz o histórico.
- **MVD-05** A leitura por processo roda onde o DJEN responde: é um job do escopo do DJEN (AD-328), pego pelo leitor
  com IP do Brasil; a API só lê o banco.
- **MVD-06** Publicações e movimentos do Datajud só aparecem para o escritório com a Automação. Sem o módulo, a seção
  mostra as lançadas à mão e a oferta do plano.
- **MVD-07** Lançar e remover movimentação à mão continua igual; só a linha lançada à mão pode ser removida.

## Assumptions & Open Questions

| # | Questão | Resposta |
| --- | --- | --- |
| 1 | O resto da Automação Datajud muda? | Não: só sai a lista da tela (usuário, 2026-12-06) |
| 2 | Movimentos em código do Datajud somem da tela? | Não: ficam na mesma lista das publicações (usuário, 2026-12-06) |
| 3 | Qual plano libera, e conta para serviço parado? | Automação; não conta (usuário, 2026-12-06) |

## Design

- **Guarda** (`packages/db`): model novo `CourtPublication`, sem tenant como o `CourtProcess` (dado público, AD-271):
  `djenId` único, `processNumber`, `day`, `kind`, `orgName`, `summary`, `text` (já sem HTML), `link`. Não reaproveita o
  `DjenPublication`: ele é da Prospecção, exige etapa e órgão e é apagado pela retenção dela (AD-326).
- **Client** (`packages/djen`): `byProcess({ processNumber, from })` ao lado do `search`, com a mesma paginação;
  `publicationSummary(text)` devolve o trecho a partir do ato.
- **Worker**: job `djen_read_cases`, um por dia, enfileirado pelo agendador a partir das 04:00; `jobScope` passa a
  tratar os dois jobs do DJEN. Publicação cancelada não é guardada. Erro do DJEN falha o job, e a fila tenta de novo.
- **API** (`apps/api/src/modules/automation`): `GET /automation/cases/:id/court-timeline` no lugar de
  `/court-process`, devolvendo `{ movements, publications }`; o `CourtProcessView` sai.
- **Web**: `case-court.tsx` e o teste dele saem; `case-movements.tsx` junta as três origens por
  `@utils/movement-rows.ts` (no lugar de `court-movement-rows.ts`). A situação "aguardando/não encontrado" do processo
  fica só na página Automação.

Decisão registrada: AD-360.

## Acceptance criteria

- **AC-01** Com a Automação, um serviço com publicações guardadas mostra cada uma em Movimentações com tipo, órgão,
  trecho e data, misturada por data com as lançadas à mão e as do Datajud. (MVD-01, MVD-02, MVD-03)
- **AC-02** Clicar numa publicação abre o texto inteiro e o link do documento. (MVD-02)
- **AC-03** A página do serviço não tem mais a seção "No tribunal". (MVD-01)
- **AC-04** O job guarda as publicações de um processo acompanhado, não duplica na segunda rodada e pede só a partir
  do dia da última guardada. (MVD-04)
- **AC-05** O worker em modo `skip` não pega `djen_read_cases`; em modo `only`, pega. (MVD-05)
- **AC-06** Sem a Automação, a seção mostra as lançadas à mão e a oferta, sem chamar a API da automação. (MVD-06)
