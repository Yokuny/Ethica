# Áreas por raio, estado ou cidades com comarca; assistência técnica com processo — Plano

**Pedido do usuário (2026-11-30), depois da etapa 4:**

1. No diálogo da área, as especialidades vêm **sem nenhuma marcada**. A pessoa escolhe quais e tem "Selecionar todas · Limpar seleção", igual ao "Expandir tudo · Recolher tudo" do `PanelGroup` (`apps/web/src/components/panel.tsx`).
2. A área pode ser o **raio** em volta de uma cidade (como hoje) **ou o estado inteiro**.
3. Pedido da perita: a área também pode ser uma **lista de cidades que têm comarca**, para quem atua, por exemplo, em todo o norte do estado. Essa lista é menor que a de todos os municípios.
4. O cadastro de assistência técnica (vindo da Prospecção ou não) passa a mostrar **processo, tribunal, vara, comarca e partes**, que hoje ficam escondidos.

Spec da Prospecção: `.specs/features/prospeccao-djen/design.md`. Decisão nova: AD-327 (abaixo).

## Decisões

- **Tipo da área:** o campo `ProspectArea.kind` é obrigatório, com os valores `'radius' | 'state' | 'cities'`, e `state` também é obrigatório.
  - `radius`: tem `ibgeCode`, `city`, `location` e `radiusKm`.
  - `cities`: tem `ibgeCodes: number[]`, com 1 a 300 códigos.
  - `state`: não tem nada além do `state`.
  - Na entrada, cada tipo tem o seu formato (união discriminada pelo `kind` no Zod).
  - MVP: as áreas que já existem são apagadas, sem migração. Hoje só há áreas de teste no banco local.
- **Varas da área:**
  - `radius`: as varas com `ibgeCode` em `municipalitiesWithin`.
  - `state`: as varas com `state` igual ao da área.
  - `cities`: as varas com `ibgeCode` em `ibgeCodes`.
- **Tribunais da área:**
  - `state` e `cities`: `courtsOfStates([state])`.
  - `radius`: como hoje.
  - O worker (`courtsOfAreas`) e a API usam a mesma regra, num lugar só (`packages/db`, que já tem a geografia): `areaStates(area)`.
- **"Cidades com comarca":** são as cidades distintas das varas da base compartilhada no estado (`CourtDivision` com `ibgeCode`), devolvidas por `GET /prospecting/district-cities?state=UF` (`view`) como `[{ ibgeCode, name }]`, em ordem alfabética.
  - Custo: a lista cresce conforme a base de varas cresce (cadastro, planilha, leitura do DJEN). Na produção atual ela pode vir curta.
- **Distância** na lista de assistente técnico: só existe quando o processo cai numa área de raio.
- **Especialidades:** no mínimo uma (`min(1)`), e todas desmarcadas por padrão no formulário.
- **Assistência técnica (AD-327):**
  - O `serviceType: 'technical_assistance'` mostra a seção "Processo" (número, tribunal, vara, comarca e data de autuação, sem o botão de buscar no tribunal só se ele exigir a perícia) e a seção "Partes", além do contratante.
  - O número do processo continua opcional para ela.
  - Parceria e serviço próprio continuam como estão.

## Tasks

1. **Áreas: modelo, API, worker e tela.**
   - `packages/contracts` (`prospectAreaSchema` em união e `min(1)` nas especialidades).
   - `packages/db` (model, `areaStates`).
   - Worker (`courtsOfAreas`).
   - API (CRUD, divisões, tribunais, `district-cities`, lista de assistente técnico).
   - Web (diálogo com o tipo da área; estado; raio com cidade; cidades com comarca em lista de seleção múltipla com busca; especialidades com "Selecionar todas · Limpar seleção"; a tabela de áreas mostra o tipo).
   - Testes: unit do formulário; e2e das três formas, de `district-cities` e da especialidade vazia recusada; int do worker com uma área `state`.
2. **Assistência técnica com processo e partes.**
   - `apps/web/src/routes/_private/expert-cases/@components/case-form-fields.tsx` (e o que mais depender de `usesContractor` para esconder processo e partes no web).
   - Testes: unit do formulário de assistência técnica, que mostra o processo e as partes; o "Fechar" da Prospecção mostra os dados preenchidos.
   - Entra a AD-327 em `.specs/STATE.md`.
3. **Registro:** `feature.md`, roadmap e `docs:sync`, depois envio.
