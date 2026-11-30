---
feature: Prospecção pelo DJEN (premium)
slug: prospeccao-djen
descricao: Módulo pago que encontra todo dia, no DJEN, oportunidades de assistência técnica nas nomeações de outros peritos
data: 2026-11-30
status: parcial
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db]
decisoes: [AD-320, AD-321, AD-322, AD-323, AD-324]
spec: [.specs/features/prospeccao-djen]
---

# Prospecção pelo DJEN (premium)

**Status**: parcial · **Atualizado**: 2026-11-30 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`

> Documento vivo. A intenção está em `.specs/features/prospeccao-djen/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='prospeccao-djen'`.

## O que foi feito

- Spec escrita (AD-320) e design aprovado (AD-320 a AD-324).
- Etapa 1 (varas compartilhadas, AD-321) e etapa 2 (atuação da pessoa, AD-322): ver `contatos-varas` e o "Histórico".
- Etapa 3 (leitura do DJEN, AD-323), concluída no código:
  - `packages/djen`: client da API pública do DJEN (`client.ts`), classificação por regras de texto (`classify.ts`: etapa, especialidade, perito nomeado, lista de reserva, perito substituído) e cidade do órgão julgador (`court-unit.ts`, com busca de município injetada pelo worker).
  - `packages/db`: `DjenPublication`, `ProspectProcess` e `DjenReadDay`, sem tenant; a vara da publicação vem do `CourtDivision` compartilhado.
  - `apps/worker/src/jobs/djen-read.ts`: um planejador às 04:00 enfileira um job por tribunal e dia, na menor prioridade; tribunal novo lê os últimos 15 dias; guarda só publicação relevante (com etapa), já limpa; órgão sem cidade reconhecível não vira vara.
  - 403 vira dia "bloqueado" com pausa de uma hora, contada só a partir de um 403 real; retenção de 90 dias.
  - `PROSPECT_STAGES` e `SPECIALTIES` em `packages/contracts`.
- Etapas 4 (telas) e 5 (pacote completo) ainda não começaram.

## Por que

Toda nomeação de perito publicada no DJEN abre uma janela curta para a parte indicar assistente técnico, e depois
vêm a perícia marcada e o laudo entregue. Ninguém lê o diário de dezenas de tribunais todo dia; o protótipo em HTML
da perita mostrou que dá para fazer isso automaticamente (AD-320).

## Como

A definir no design. A leitura do DJEN roda num servidor no Brasil (a API recusa IP de fora com 403).

## Como testar

- `pnpm run check`: unitários de `packages/djen` (client, classificação, órgão), `apps/worker/src/jobs/djen-read.int.test.ts` e `packages/db/src/models/djen.model.int.test.ts` (banco dos testes: `RUN_BOOK.md`).
- Leitura real: de um IP brasileiro, rodar o job contra o banco **local** (nunca produção) para um tribunal e um dia; deve gravar publicações, processos e varas.
- Medições (2026-11-30):
  - Classificador em 16.770 publicações reais (51 tribunais, 16 a 27/11): relevantes 14.354, perito substituído 805, lista de reserva 258, informática forense 110; 17% sem especialidade.
  - Órgãos: 86% de 4.073 resolvidos para uma cidade.
  - Leitura real do TRT12, um dia: 803 lidas, 193 guardadas, 105 processos, 33 varas (outro dia: 945, 255, 133, 12).

## Pendências

- [ ] Perita: revisar a base de termos `.specs/features/prospeccao-djen/termos-especialidades.md` e escolher as especialidades do lançamento.
- [ ] Usuário: produção só depois da migração para a Hosteg (AD-324): hoje toda chamada da Railway recebe 403 e ~816 jobs de tribunal sem efeito são enfileirados por dia (aceito).
- [ ] Etapa 4: e-mail semanal de termos novos e confirmação manual da cidade do órgão sem cidade reconhecível.
- [ ] Menores adiados da etapa 3: a retenção deixa referências de etapa a publicações apagadas; reler um dia só acrescenta etapas; `DjenReadDay` nunca é apagado; a busca de `djenOrgIds` não filtra por tribunal; nomes de órgão sem "de" antes da cidade.
- [ ] Design: o que fazer com os ~19% de nomeações sem especialidade no texto (guardar a especialidade de cada perito vista em outras publicações).
- [ ] Usuário: migrar a hospedagem para a Hosteg (AD-324).
- [ ] Glossário: termo para oportunidade e publicação do DJEN antes do código.

## Histórico

- 2026-11-29 — Spec a partir da conversa com o usuário sobre o protótipo `monitor-djen-ethica.html` e a skill pública `skills-datajud-djen`. Decisões do usuário: módulo pago à parte, servidor no Brasil, vários pacotes de especialidade, TRTs e TJs, etapas nomeação, perícia marcada e laudo entregue, pacote completo de R$ 120/mês incluindo a Automação processual (AD-320; composição a confirmar). Consulta real ao DJEN do computador local (TRT12, "insalubridade", 26 e 27/11): 759 publicações, ~6% nomeações; uma busca por texto aceitou 100 itens por página (a skill diz que o máximo é 50; não testamos a busca por OAB); partes vêm com o lado e advogados sem.

- 2026-11-29 — Composição do pacote confirmada pelo usuário: os R$ 120/mês já incluem o acesso ao Ethica, a Automação processual e a Prospecção (não somam aos R$ 60). A futura Automação DJEN também entra no pacote, sem custo a mais.
- 2026-11-29 — Permissão própria para fechar e descartar oportunidade, no começo só do admin, liberada por ele pessoa a pessoa (decisão do usuário). Pesquisa de termos no DJEN: 16.770 publicações de 51 tribunais (16 a 27/11), 14.877 nomeações; a busca é por frase exata, ~3/4 do volume vem dos TJs, ~19% não dizem a especialidade e surgiram especialidades fora dos seis pacotes (odontologia, psicologia e serviço social, informática forense). Base em `.specs/features/prospeccao-djen/termos-especialidades.md`.
- 2026-11-30 — Design aprovado depois de uma conversa de desenho (brainstorming) com a perita respondendo por escrito: duas listas por atuação (perito: o próprio nome antes da intimação, nomeação autorizada e lista de reserva; assistente técnico: perícia determinada com os advogados de cada lado), área por cidade base e raio, varas compartilhadas com votos (AD-321), atuação obrigatória da pessoa (AD-322), leitura única sem tenant com regras de texto (AD-323), tudo na Hosteg (AD-324), plano anual de R$ 1.224 e plano de R$ 80 mantido sem a Prospecção. Divergências da spec listadas no design. Planos das etapas 1 e 2 em `.specs/plans/`.
- 2026-11-30 — Etapa 1 (varas compartilhadas, AD-321) implementada; falta a fusão em produção (`contatos-varas`, Pendências).
- 2026-11-30 — Etapa 2 concluída: atuação obrigatória da pessoa (AD-322), tópico 2 em /account, no cartão de /users; produção com todos em "ambos". Próxima: etapa 3 (leitura do DJEN), que depende da hospedagem no Brasil (AD-324).
- 2026-11-30 — Conferido na Railway (projeto em produção): Ethica API e worker rodam em US East (Virgínia, `us-east4`, IPs do Google Cloud) e o DJEN responde 403 aos dois; a Railway só oferece US East, US West, EU West e Southeast Asia, sem região no Brasil. Confirma a AD-324: a leitura do DJEN só roda em produção depois da migração para a Hosteg. O front não está na Railway.

- 2026-11-30 — Etapa 3 (leitura do DJEN) concluída. Divergências do design, decididas no plano: lê todos os TRTs e TJs (as áreas só existem na etapa 4); guarda só publicação relevante; órgão sem cidade não vira vara; o e-mail semanal de termos novos fica para depois da etapa 4. Decisões: chave de dedupe do job inclui o dia do planejamento (`djen_read_court:<tribunal>:<dia>:<planDay>`), senão um dia falho ou bloqueado nunca seria replanejado; janelas de lista de reserva e perito substituído de dia+15 de propósito (oportunidades para o perito do escritório). Produção só após a Hosteg (AD-324).

## Referências

- Spec (congelada): `.specs/features/prospeccao-djen/`
- Lições de produção do DJEN: projeto `skills-datajud-djen` (skill `djen` e `docs/djen.md`), clonado fora do repositório
