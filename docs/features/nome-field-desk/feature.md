---
feature: Troca do nome do produto para Field Desk
slug: nome-field-desk
descricao: Troca o nome provisório Ethica por Field Desk em telas, e-mails, domínio, código e documentação
data: 2026-12-09
status: concluido
areas: [apps/web, apps/api, apps/worker, packages/contracts, packages/db, packages/ui, packages/mail, infra, harness, docs]
decisoes: [AD-361, AD-362, AD-363, AD-364, AD-365, AD-366, AD-367, AD-368, AD-369, AD-370, AD-371, AD-308]
spec: [.specs/features/nome-field-desk]
---

# Troca do nome do produto para Field Desk

**Status**: concluido · **Atualizado**: 2026-12-09 · **Áreas**: `apps/web`, `apps/api`, `apps/worker`, `packages/*`, `infra`, `harness`, `docs`

> Documento vivo. Onde divergir de `spec.md` e do plano (congelados), o código é a fonte da verdade.
> Correlação com o git: `git log --oneline -i --grep='nome-field-desk'`.

## O que foi feito

- O usuário lê "Field Desk" em toda tela, no e-mail da chave de acesso, na agenda em iCal, no título, no manifest, no acesso por dispositivo e na descrição da cobrança.
- Os pacotes são `@fielddesk/*` e o pacote da raiz é `fielddesk`.
- Chaves do navegador, versão do cache, banco local e de teste, containers e segredo de desenvolvimento usam `fielddesk`.
- As skills do projeto são `fielddesk-*` e a feature de base passou de `fundacao-ethica` para `fundacao`.
- Os recursos de produção (bucket, banco, Railway, Vercel) **ainda têm o nome antigo**: a operação está descrita em `docs/features/nome-field-desk/infra.md`.

## Por que

"Ethica" era um nome provisório. O usuário escolheu **Field Desk**, no domínio `fielddesk.com.br` (AD-361): o
produto é gestor de serviços técnicos, não só de perícias (AD-308), e o nome descreve as duas metades do
trabalho, o campo e o escritório.

A troca é inteira e sem compatibilidade (AD-362): o produto está em MVP e em produção só há testadores, então
não há sessão, acesso por dispositivo, agenda assinada nem tema salvo a preservar. O que um leitor futuro não
deve desfazer: a troca é em **dois envios**. O repositório só passa a citar o nome novo de um recurso de
produção depois que o recurso existe com esse nome; por isso `vercel.json`, a parte de produção do
`RUN_BOOK.md` e a seção de produção do `AGENTS.md` ainda citam os nomes antigos, de propósito.

## Como

### Regra da troca

- Lido por pessoa: "Field Desk". Lido por máquina: `fielddesk` ou `FieldDesk` (User-Agent, UID do iCal, nome do arquivo de exportação).
- A chave de tradução não leva o nome da marca: `welcome_to_app`, `what_you_would_like_app_to_do` em `apps/web/src/lib/helpers/translate.helper.ts`.
- Não foram tocados: o conteúdo de `.specs/` (registros congelados), o escritório de teste "ETHICA" de produção (é dado) e as linhas datadas de histórico que nomeiam recurso real.

### `apps/web`

- `apps/web/index.html`, `apps/web/public/manifest.webmanifest` e `apps/web/public/sw.js` — título, nome do app instalado (com o descritor "gestão de serviços técnicos") e versão do cache.
- `apps/web/src/main.tsx` — chaves `fielddesk-theme` e `fielddesk-theme-color` no navegador.

### `apps/api`

- `apps/api/src/modules/identity/auth.service.ts` — e-mail da chave de acesso e nome exibido no acesso por dispositivo. O identificador desse acesso continua sendo o endereço do site (`CORS_ORIGIN`): mudar o domínio pede ativar de novo em cada aparelho.
- `apps/api/src/modules/agenda/feed.service.ts` — nome do calendário e identificadores dos eventos.
- `apps/api/src/providers/asaas-client.ts` e `apps/api/src/config/env.config.ts` — descrição da assinatura e identificação nas chamadas a terceiros.

### `infra` e `harness`

- `docker-compose.yml`, `.env.example`, `.claude/launch.json`, `.github/workflows/ci.yml`, `vitest.config.ts` — banco `fielddesk` e `fielddesk_test`, containers e credenciais locais.
- `.agents/skills/fielddesk-*` com symlink em `.claude/skills/`.
- `docs/features/nome-field-desk/infra.md` — um prompt por provedor para o agente do navegador, e os passos de linha de comando do bucket e do banco.

## Como testar

```
pnpm run check
(cd apps/web && pnpm run build)
git grep -n -i ethica -- ':!.specs' ':!pnpm-lock.yaml'
```

- A busca só pode devolver: nomes de recursos reais de produção ainda não renomeados, o escritório de teste "ETHICA", linhas datadas de histórico e os registros desta troca.
- UAT: abrir o sistema local e conferir o título da aba, a tela de entrada, o e-mail da chave de acesso e o tour de boas-vindas.
- Ambiente local: o `.env` de cada máquina não é versionado e continua apontando para o banco e as credenciais antigas até ser ajustado pelo `.env.example`.

## Pendências

- [ ] Usuário: busca por radical no INPI e decisão sobre o pedido de registro da marca.
- [ ] Usuário: confirmar as escolhas do agente que faltam (remetente `noreply@fielddesk.com.br`, logotipo depois dos textos).
- [ ] Site de divulgação em `apps/site`, na raiz do domínio (AD-363): pede spec própria.
- [x] Fechamento: `validation.md` e plano arquivado.
- [x] Segundo envio: `vercel.json`, produção no `RUN_BOOK.md` e linhas dos `feature.md` que nomeiam recurso real.
- [ ] `PRODUCT.md` ainda descreve o produto só como gestão de perícias; alinhar à AD-308.
- [ ] Logotipo e ícone novos.
- [ ] Conferência visual no navegador (UAT acima).
- [x] Domínio `fielddesk.com.br` registrado pelo usuário (2026-12-07), com o DNS do registro.br.
- [x] Perguntas do plano respondidas pelo usuário e spec escrita.
- [x] Nome trocado em tudo que o repositório nomeia sozinho.

## Logo

- **Marca (AD-366):** símbolo "Orla · concluído" mais o nome em Geist 500. Os originais, as versões em uma cor e em negativo, o corte pequeno, os PNGs, o favicon e os ícones de app, a prancha e o guia de uso ficam em `brand/logo/`.
- **Guia:** área de proteção, tamanhos mínimos, cores e o que não fazer estão em `brand/logo/README.md`.
- **No app (AD-367):** o componente `apps/web/src/components/field-desk-mark.tsx` desenha o logo nas cores do tema: a tinta em `--foreground` e a rota em `--highlight`. Aparece em três lugares:
  - marca das páginas públicas (`apps/web/src/routes/_public/@components/brand.tsx`);
  - tela de acesso, com o símbolo completo acima do título.
- **Fora do app (AD-368):** as cores fixas são as do tema Linho. A aba do navegador e o ícone do app instalado usam um desenho próprio, `brand/logo/field-desk-tab.svg`: placa marinho com as linhas internas do mapa e a rota em âmbar até o check. O cache do service worker está em `fielddesk-v3`, para os ícones novos chegarem a quem já instalou o app.
- **Menu lateral (AD-369, AD-370):** o topo mostra a faixa do mapa (`FieldDeskBanner`). É uma cidade vista de cima, com rio, avenidas curvas e bairros de ruas irregulares, gerada por `brand/logo/banner-map.py`. A rota entra por baixo e sai pela direita, com as etapas sobre fundo branco: duas concluídas e duas abertas, todas com check. A faixa é um link para o início e não mostra o nome do escritório.
- **Rodapé (AD-371):** `FieldDeskFooter` continua o mapa da faixa do menu numa cidade densa (rio, lagos, parques, trem e vias em quatro espessuras, gerada por `brand/logo/footer-map.py`). A rota chega à entrega, e o topo some num degradê. Por enquanto só na página de Automação.
- **E-mails:** seguem sem imagem.
- **Rascunhos:** as rodadas de conceitos ficaram fora do repositório (`brand/logo-concepts/`, só local).

## Histórico

- 2026-12-11 — Pedido do usuário: a tela de acesso (`apps/web/src/routes/_public/auth/index.tsx`) troca o símbolo `full` pela faixa grande do mapa (`FieldDeskBanner`, a mesma do topo do menu), até `max-w-md`. Conferida na tela local.
- 2026-12-10 — Nome, logo e descrição aplicados nas plataformas pelo agente do navegador e pelo usuário: GitHub (descrição, site `https://app.fielddesk.com.br` no lugar do endereço antigo da Vercel, tópicos), Railway (workspace, descrição do projeto e ícone do serviço da API), Resend e Zoho Mail (nome e logo), Asaas e Atlas (logo, pelo usuário). A Vercel não tem time a renomear. O avatar da Railway é um link para `brand/logo/png/field-desk-tab-1024.png` no repositório público.
- 2026-12-10 — Rodapé com a continuação do mapa (AD-371), por enquanto só na página de Automação. A primeira versão repetia a malha simples da faixa do menu e ficou pobre no tamanho do rodapé. O usuário mandou dois mapas reais de referência, e o mapa foi refeito com ruas geradas por crescimento, quatro espessuras de via, rio, lagos, parques e trem. O anel de estádio foi removido a pedido do usuário. A prévia foi conferida em fundo claro e escuro e em tamanho real; o usuário aprovou na tela local.
- 2026-12-09 — Pedido do usuário: a terceira etapa da rota também ganha o check. As duas etapas abertas ficam iguais (anel com check, sem preenchimento).
- 2026-12-09 — Pedido do usuário: as etapas da rota da faixa do menu ficam sobre fundo branco, e a rota não passa por dentro delas. As duas primeiras estão concluídas (cheias, com check branco), a terceira está aberta (só o anel) e a última é a entrega, ainda aberta (anel com check, sem preenchimento). A prévia foi conferida em fundo claro e escuro. O branco é fixo em todos os temas, também a pedido do usuário, e por isso o arquivo entrou na lista de cores fixas do teste do AD-358.
- 2026-12-09 — Pedido do usuário: a faixa do menu tinha linhas retas repetidas demais e não parecia uma vista de cima real. O mapa foi refeito por script, com rio, avenidas curvas e bairros em ângulos diferentes, um deles em arcos (AD-370). Divergência da entrada anterior: a rota volta a sair pela direita, com quatro etapas. A prévia foi conferida em fundo claro e escuro, na largura do menu e com o degradê. O menu lateral real não foi conferido na tela, porque a entrada pede a passkey do aparelho.
- 2026-12-09 — Pedido do usuário: a faixa detalhada ficou complexa demais. Agora mostra o mapa de perto, com quatro avenidas, quatro ruas e uma diagonal, sem o bairro girado nem a via expressa. A rota anda sobre as avenidas, e as ruas continuam além de cada curva.
- 2026-12-09 — Pedido do usuário, com mapas de referência: a faixa do menu ganha mais detalhe. Agora tem vias em três pesos (via expressa curva, avenidas e ruas finas), quadras e um bairro em grade girada. A rota e a orla não mudaram.
- 2026-12-09 — Pedido do usuário: a rota da faixa do menu volta a sair pela direita. O ponto inicial sai: na primeira curva, a rota desce reta e sai por baixo. São três etapas.
- 2026-12-09 — Pedido do usuário: a rota da faixa do menu sobe e sai por cima depois da segunda transversal, em vez de virar e sair pela direita. Divergência do texto da AD-369, que fala em quatro etapas e saída pela direita: agora são três etapas e a saída é por cima.
- 2026-12-09 — Topo do menu lateral com a faixa do mapa no lugar do logo com nome (AD-369). Conferido numa réplica na tela local, nos temas Linho, Neve e Marinho.
- 2026-12-09 — Ajustes pedidos pelo usuário (AD-368):
  - cores fixas da marca passam a ser as do tema Linho;
  - ícone próprio para a aba e para o app (placa com as linhas internas do mapa);
  - topo do menu lateral só com o logo amplo, sem o nome do escritório.

  O ícone foi conferido em 16 e 32 px em aba clara e escura. A composição do topo foi conferida numa réplica na tela local, nos temas Linho e Marinho; o menu lateral real continua sem conferência, porque pede passkey.
- 2026-12-09 — Logo aplicado no app, nas cores do tema (AD-367): menu lateral, páginas públicas, tela de acesso, favicon, ícones do manifest e cache do service worker. Conferido no navegador local nos sete temas e nas páginas públicas. O menu lateral não foi conferido na tela, porque a entrada local pede a passkey do aparelho.
- 2026-12-09 — Logo definido e kit montado em `brand/logo/` (AD-366). Foram nove rodadas de conceitos, de malha topográfica a cidade vista de cima, até o usuário escolher a Orla com etapas e check (pedido de quem avaliou: etapas de progresso no lugar do pino). Recortes reais nos SVG, ou seja, sem branco pintado: funcionam em uma cor e em negativo.
- 2026-12-09 — Caixas do domínio no Zoho Mail (AD-365): organização `FieldDesk` em nome do Gmail da empresa `fielddeskbr@gmail.com`, plano Mail Lite com uma licença, caixa `contato@` com `admin@` como alias. Zona do registro.br com MX, SPF e DKIM do Zoho na raiz e DMARC em `p=none`, conferida por fora ao lado dos registros do Resend, da Vercel e da Railway. Divergência: o plano gratuito não foi usado.
- 2026-12-07 — Chaves `S3_*` da Railway confirmadas: com a sessão do usuário em `app.fielddesk.com.br`, a API devolveu o logotipo do escritório (200, PNG, 439.226 bytes, o tamanho do objeto no bucket novo). Era o item em aberto de `.specs/features/nome-field-desk/validation.md`.
- 2026-12-07 — Usuário entrou em `https://app.fielddesk.com.br` com a chave de acesso e ativou a digital; o painel abriu com os dados do banco novo. Decidiu criar as caixas `contato@` e `admin@` no Zoho Mail.
- 2026-12-07 — Usuário renomeou o webhook do Asaas para "FieldDesk billing" e a organização do Atlas. O e-mail de aviso de falha do webhook ficou em `admin@fielddesk.com.br`, caixa que ainda não existe.
- 2026-12-07 — Troca concluída: endereço gerado da Railway removido, `VAPID_SUBJECT` do worker com contato do domínio novo, prova em `.specs/features/nome-field-desk/validation.md` e plano arquivado. Ficam em aberto só itens que não são da troca em si (marca no INPI, logotipo, site, rótulos "Ethica" no Asaas e na organização do Atlas, conferência no navegador).
- 2026-12-07 — Asaas (conta de produção) com o webhook em `https://api.fielddesk.com.br/billing/webhook`, e projeto antigo do Atlas apagado com o cluster `ethica-cluster`, os dois pelo agente do navegador do usuário.
- 2026-12-07 — Worker da Railway e leitor local do DJEN no banco novo (a `MONGODB_URI` do worker estava errada na Railway e a do `.env.djen.local` ainda era a antiga). Comparação final sem nada só no banco antigo; `.env.prod.local` com as cadeias do cluster novo nos nomes `PROD_*`. O container local passou a se chamar `fielddesk-djen-reader`.
- 2026-12-07 — Com o OK do usuário, o que o worker criou no banco antigo depois da cópia foi levado para o novo, só por inclusão (duas sugestões, o acompanhamento de dois processos e as rotinas já executadas, para não repetirem). O worker seguia no banco antigo: a conferência se repete quando ele trocar.
- 2026-12-07 — Railway operada pelo agente do navegador do usuário: projeto `Field Desk`, API em `https://api.fielddesk.com.br` com certificado e ligada ao banco novo. Segundo envio: `vercel.json` repassa `/api` para o endereço novo e o `RUN_BOOK.md` nomeia os recursos novos. Bucket e stack `ethica-files` apagados, com os dois buckets conferidos iguais antes. Divergências: o worker ainda grava no banco antigo e criou lá, depois da cópia, duas sugestões e o acompanhamento de dois processos; `ASAAS_RETURN_URL` segue fora da Railway de propósito; `validation.md` e o plano arquivado ficam para o fechamento.
- 2026-12-07 — Banco copiado para `fielddesk` no cluster novo e conferido (36 collections, 36.158 documentos, 125 índices iguais). Produção segue no banco antigo até a Railway trocar as variáveis.
- 2026-12-07 — Atlas: projeto `FieldDesk` e cluster `fielddesk-cluster` criados pelo agente do navegador do usuário, vazios. A cópia espera a cadeia de conexão do cluster novo no `.env.prod.local`.
- 2026-12-07 — Divergência do plano: o banco vai para um projeto e um cluster novos no Atlas (`fielddesk-cluster`), porque o cluster `ethica-cluster` não tem renomeação (AD-364). O usuário deu o OK para a cópia, que espera o cluster novo existir.
- 2026-12-07 — AWS: stack `fielddesk-files` criada, arquivos copiados e conferidos, chave do usuário novo no `.env.prod.local`. A stack antiga só é apagada depois de a Railway trocar de bucket.
- 2026-12-07 — Resend e Vercel operados pelo agente do navegador do usuário: domínio de envio verificado em São Paulo e sistema respondendo em `https://app.fielddesk.com.br`. Conferido por fora (DNS público e resposta do endereço). Faltam AWS, Atlas, cópia do banco, Railway e Asaas.
- 2026-12-07 — Usuário confirmou o sistema em `app.fielddesk.com.br` porque haverá página de marketing; o site fica no monorepo, em `apps/site`, na raiz do domínio (AD-363). A pasta foi criada só com o `README.md`.
- 2026-12-07 — A API passa a ter endereço próprio, `api.fielddesk.com.br`, a pedido do usuário, no lugar de um endereço `.up.railway.app` renomeado; o web segue em `app.fielddesk.com.br` e repassa `/api` para ela. O endereço antigo da API fica no ar até o segundo envio, sem intervalo.
- 2026-12-07 — Domínio `fielddesk.com.br` registrado pelo usuário no registro.br; os registros de DNS do Resend e da Vercel entram pelo "Modo avançado" da zona.
- 2026-12-07 — Repositório no GitHub renomeado para `FieldDesk` (AD-362): o usuário escreve o nome do projeto assim em todos os repositórios dele; pacotes, banco e demais identificadores continuam em `fielddesk`.
- 2026-12-07 — Primeiro envio: pacotes `@fielddesk/*`, textos, chaves do navegador, ambiente local, skills e docs vivos; prompts dos provedores em `infra.md`. Divergência do plano de 2026-12-07: o plano propunha manter bucket, banco e usuários de produção e tratar a compatibilidade de quem já usa; o usuário respondeu que não há usuários e que tudo é renomeado, e a AD-362 passou a valer.
- 2026-12-07 — Nome Field Desk decidido pelo usuário e plano da troca escrito (AD-361, `.specs/plans/2026-12-07-troca-nome-field-desk.md`).

## Referências

- Spec e tasks (congelados): `.specs/features/nome-field-desk/`
- Plano (arquivado): `.specs/features/nome-field-desk/plans/2026-12-07-troca-nome-field-desk.md`.
- Validação: `.specs/features/nome-field-desk/validation.md`.
- Operação nos provedores: `docs/features/nome-field-desk/infra.md`.
