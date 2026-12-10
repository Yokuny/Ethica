---
feature: Feedback do usuário
slug: feedback-usuario
descricao: Relatar um problema ou sugerir melhoria pelos três pontinhos de toda página logada, com contexto e imagem, por e-mail ao Field Desk
data: 2026-12-06
status: parcial
areas: [apps/web, apps/api, packages/contracts, packages/mail]
decisoes: [AD-354, AD-356, AD-357]
spec: [.specs/features/feedback-usuario]
---

# Feedback do usuário

**Status**: parcial (implementado, em produção e conferido; falta a Política de privacidade citar o relato) · **Atualizado**: 2026-12-10 · **Áreas**: `apps/web`, `apps/api`, `packages/contracts`, `packages/mail`

> Documento vivo. Intenção e requisitos em `.specs/features/feedback-usuario/` (spec, design, tasks e validation, congelados).
> Correlação com o git: `git log --oneline -i --grep='feedback-usuario'`.

## O que foi feito

- Toda página logada tem os três pontinhos no cabeçalho com "Reportar um problema" e "Sugerir melhoria", depois dos itens próprios da página, para todo papel.
- Os dois itens abrem a mesma janela: descrição e até 3 imagens (escolhidas ou coladas).
- O relato chega por e-mail à caixa `ADMIN_EMAIL`, com quem enviou, papel e escritório (lidos da sessão), endereço da tela inteiro, data e hora, navegador, tamanho da tela, tema, tamanho de texto e versão; as imagens vão como anexo e o "responder para" é quem relatou.
- Uma página que quebra mostra a tela de erro com "Tentar novamente" e, para quem está logado, "Enviar este erro".
- Aviso de falha do sistema (erro inesperado do servidor ou servidor sem resposta) ganha o botão "Enviar erro", que abre a janela com a mensagem, a chamada e o código.
- Limite de 10 relatos por pessoa a cada hora; envio que falha mantém a janela com o conteúdo.

## Por que

Quem usa o Field Desk não tinha como avisar de um problema ou dar uma ideia de dentro do sistema; o único caminho era o Contato público, sem o contexto de quem está logado. O relato chega **só por e-mail**, sem ficar guardado e sem retorno a quem relatou (AD-354): não desfazer sem ler a decisão. A caixa é a de administração, não a do Contato (AD-356).

## Como

- **Menu**: o `CardHeader` de `apps/web/src/components/page-card.tsx` monta o `PageMenu` (`apps/web/src/components/page-menu.tsx`) em toda rota sob `/_private`; a página passa os itens próprios pela prop `menu` e nunca importa `PageMenu` (AD-357).
- **Janela**: `apps/web/src/components/feedback-dialog.tsx`, com o schema `feedbackSchema` de `packages/contracts/src/schemas/feedback.schema.ts` (os limites são as constantes exportadas ali). Envio em `apps/web/src/query/feedback.ts`.
- **Falha do sistema**: `apps/web/src/lib/api/client.api.ts` anota a falha em `apps/web/src/lib/api/system-failure.ts`; o `toast` do app (`apps/web/src/lib/helpers/toast.helper.ts`) põe "Enviar erro" e dispara o evento que `apps/web/src/routes/_private/@components/failure-feedback.tsx` escuta. Todo aviso do front usa esse `toast`.
- **Tela de erro**: `apps/web/src/components/error-screen.tsx`, `defaultErrorComponent` em `apps/web/src/router.tsx`.
- **API**: `apps/api/src/modules/feedback/` (`POST /feedback`, qualquer papel do escritório), limite em `apps/api/src/middlewares/rate-limit.middleware.ts` (`feedbackRateLimit`), leitor de 22 MB só nesse caminho em `apps/api/src/app.ts`. Nada é gravado, nem no diário de bordo.
- **E-mail**: `packages/mail` aceita `replyTo` e `attachments` no quarto argumento de `send`.
- **Versão**: `VITE_APP_VERSION` definido em `apps/web/vite.config.ts` a partir do commit do build da Vercel.

## Como testar

- `pnpm vitest run apps/api/src/modules/feedback packages/mail`
- `pnpm vitest run --project unit feedback-dialog page-card toast.helper error-screen`
- `pnpm vitest run --project structural private-pages web-toast`
- Local: com `ADMIN_EMAIL` no `.env` e `MAIL_PROVIDER=log`, o relato sai no log da API (`mail.log_send`, anexos só por nome e tamanho).

## Pendências

- [ ] Política de privacidade citar os dados do relato (texto com o advogado, junto com o de `paginas-publicas`).
- Limitação aceita: o botão "Enviar erro" só aparece quando o aviso mostra o mesmo texto que o cliente HTTP devolveu até 10 segundos antes; tela que troca a mensagem fica sem o botão.

## Histórico

- 2026-12-10 — Tela de erro de link inválido (`SearchParamError` do router, que guarda o erro do Zod em `cause`): os dados do erro deixam de ser o JSON cru do Zod e passam a "Link inválido. Campo: id" (`invalid_link` + campos recusados), na janela e no e-mail; o endereço segue no contexto. O JSON longo também era cortado em 500 caracteres. Outros erros continuam com a mensagem como vem.
- 2026-12-10 — Conferido o que a validação deixou de fora: o usuário recebeu em produção o e-mail com a imagem anexada. No navegador local, com sessão: cabeçalho a 375 px (página carregada num quadro da mesma aba, para não trocar o navegador e encerrar a sessão) com os três pontinhos na linha do título e "Adicionar" embaixo; aviso de servidor sem resposta (exportação com a API parada) com "Enviar erro"; tela de erro (`/expert-cases/details` sem `id`) com "Enviar este erro"; os dois abrem a janela com os dados da falha. O "responder para" segue coberto pelo teste e2e.
- 2026-12-10 — `ADMIN_EMAIL` criada na Railway (serviço da API, produção) e deploy ativo; o envio respondia `contact_not_configured` por falta dela. No local, a API precisa ser reiniciada depois de mudar o `.env`: o `tsx watch` só recarrega quando o código muda.
- 2026-12-06 — A pedido do usuário, a janela deixa de mostrar o aviso do que vai junto com o relato e a frase de que a imagem é enviada como está (diverge da spec, que pedia o aviso). "Importar modelo" (Modelos) e o período de 6/12 meses (Dashboard) passam para os três pontinhos, como na Automação.
- 2026-12-06 — Implementado (T1 a T7 do `tasks.md`). Divergências do design: o tamanho da imagem é barrado só pelo schema (comprimento do base64), sem checagem repetida no service; a anotação da falha do sistema ficou em arquivo próprio (`system-failure.ts`) porque os testes do web simulam o `client.api` inteiro.
- 2026-12-06 — Usuário respondeu os padrões que faltavam: caixa de destino em `ADMIN_EMAIL` (não a do Contato, AD-356), "responder para" quem relatou, descrição de 10 a 5.000 caracteres, falha do sistema só erro inesperado e servidor sem resposta, 3 imagens PNG ou JPG de 5 MB, tudo numa entrega. Toda página logada já tinha o cabeçalho padrão (a de adicionar usuário, dentro do formulário).
- 2026-12-06 — Usuário confirmou: os três pontinhos ficam só nas páginas de `apps/web/src/routes/_private`; fora delas (tela de planos com acesso vencido, páginas públicas) não há relato, quem precisar usa o Contato (linha "Escritório com acesso vencido" da spec).
- 2026-12-06 — Usuário confirmou: o endereço da tela vai inteiro no e-mail, com filtros e o texto digitado na busca (linha "Dado de cliente no relato" da spec, que fica congelada como "No"). A Política de privacidade continua precisando citar o relato.
- 2026-12-06 — Spec criada com as respostas do usuário; termo `Feedback` no glossário e AD-354.

## Referências

- Spec, design, tasks e validation (congelados): `.specs/features/feedback-usuario/`
