---
feature: Prospecção pelo DJEN (premium)
slug: prospeccao-djen
descricao: Módulo pago que encontra todo dia, no DJEN, oportunidades de assistência técnica nas nomeações de outros peritos
data: 2026-11-29
status: planejado
areas: [apps/api, apps/web, apps/worker, packages/contracts, packages/db]
decisoes: [AD-320]
spec: [.specs/features/prospeccao-djen]
---

# Prospecção pelo DJEN (premium)

**Status**: planejado · **Atualizado**: 2026-11-29 · **Áreas**: `apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/db`

> Documento vivo. A intenção está em `.specs/features/prospeccao-djen/spec.md`.
> Correlação com o git: `git log --oneline -i --grep='prospeccao-djen'`.

## O que foi feito

- Spec escrita (AD-320). Nada no código ainda.

## Por que

Toda nomeação de perito publicada no DJEN abre uma janela curta para a parte indicar assistente técnico, e depois
vêm a perícia marcada e o laudo entregue. Ninguém lê o diário de dezenas de tribunais todo dia; o protótipo em HTML
da perita mostrou que dá para fazer isso automaticamente (AD-320).

## Como

A definir no design. A leitura do DJEN roda num servidor no Brasil (a API recusa IP de fora com 403).

## Como testar

A definir.

## Pendências

- [ ] Perita: revisar a base de termos `.specs/features/prospeccao-djen/termos-especialidades.md` e escolher as especialidades do lançamento.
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

## Referências

- Spec (congelada): `.specs/features/prospeccao-djen/`
- Lições de produção do DJEN: projeto `skills-datajud-djen` (skill `djen` e `docs/djen.md`), clonado fora do repositório
