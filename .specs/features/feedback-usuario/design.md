# Feedback do usuário — design

**Slug**: `feedback-usuario` · **Data**: 2026-12-06 · Spec: `.specs/features/feedback-usuario/spec.md` · Decisões: AD-354, AD-356, AD-357

## Confirmado pelo usuário antes do design (2026-12-06)

Fecha as linhas "No" da tabela "Assumptions & Open Questions" da spec (que fica congelada):

| Ponto | Resposta |
| --- | --- |
| Caixa de destino | **Não** é a do Contato: variável nova e genérica `ADMIN_EMAIL` (AD-356). O endereço fica só na Railway, nunca no código |
| Responder ao e-mail | Sim: "responder para" no endereço de quem relatou |
| Descrição | 10 a 5.000 caracteres; opcional quando o relato nasce de um erro |
| Falha do sistema num aviso | Só erro inesperado do servidor e servidor sem resposta. Serviço de terceiro fora do ar (e-mail, Datajud, mapa) não entra |
| Imagens | Até 3, PNG ou JPG, 5 MB cada |
| Páginas sem cabeçalho | Não existem: vistoria em campo e mapa já usam o cabeçalho padrão, e a de adicionar usuário tem o cabeçalho dentro do formulário. Nenhuma exceção |
| Entrega | Tudo de uma vez |

## Evidência colhida

- Toda página de `apps/web/src/routes/_private` monta `Card asPage` + `CardHeader` de `apps/web/src/components/page-card.tsx` (regra "Card sempre montado" da skill `ethica-web-standards`). O `PageMenu` de hoje é condicional em várias páginas (ex.: só admin em `parties`), então "ter `PageMenu` no arquivo" não garante o menu para todo papel.
- Resend aceita `attachments: [{ filename, content (base64) }]` e `reply_to`, até 40 MB por e-mail depois do base64 (documentação consultada pelo Context7). 3 imagens de 5 MB dão cerca de 20 MB em base64.
- `express.json()` global aceita 100 kB; não há leitor de multipart na API.
- `createActivityLogMiddleware` só grava caminhos que `moduleOf` conhece: `/feedback` não é gravado. O e2e trava isso.
- `apps/web/src/lib/api/client.api.ts` descarta o código da resposta e devolve só o texto traduzido; 55 arquivos importam `toast` direto do `sonner`.
- O web não tem número de versão (`0.0.0`); o build é da Vercel, que expõe `VERCEL_GIT_COMMIT_SHA`.
- Não existe tela de erro: uma página que quebra mostra o `ErrorComponent` padrão do TanStack Router (texto em inglês com a mensagem crua).
- `contact_not_configured` ("O envio de mensagens está indisponível no momento.") e `too_many_attempts` já servem ao relato; `FILE_SIGNATURES`/`matchesFileSignature` de `packages/contracts/src/schemas/document.schema.ts` já conferem PNG e JPG.

## Escolhas

### O menu é do cabeçalho, não de cada página (AD-357)

`CardHeader` ganha a prop `menu` (os `DropdownMenuItem` próprios da página) e, quando a rota está sob `/_private` (`useMatches`), monta ele mesmo o `PageMenu` no canto direito do cabeçalho, depois do `CardAction`. O `PageMenu` passa a receber `children` opcional e acrescenta sempre "Reportar um problema" e "Sugerir melhoria" (com separador quando há itens da página). As 10 páginas que usam `PageMenu` hoje passam os itens por `menu`; nenhuma página importa `PageMenu`.

Com isso a regra vale por construção para todo papel e todo estado da tela, e o teste estrutural confere duas coisas simples: só `page-card.tsx` importa `page-menu`, e toda rota de `_private` com componente monta `CardHeader` (no arquivo da rota ou num `@components` que ela importa). Fora de `_private` o `CardHeader` não mostra o menu.

Descartado: colocar `<PageMenu>` em cada uma das cerca de 40 páginas. Seria mais arquivo tocado e a página continuaria podendo esconder o menu atrás de uma condição.

### Uma janela, três formas de abrir

`FeedbackDialog` (`apps/web/src/components/feedback-dialog.tsx`) é um `FormDialog` comum, montado quando aberto, com `draft = { type, error? }` e `onClose`:

- **Menu**: o `PageMenu` guarda o tipo escolhido em estado local e monta a janela.
- **Tela de erro**: guarda o estado local e monta a janela, só se a sessão está no cache do TanStack Query (sem nova chamada).
- **Aviso (toast)**: o `Toaster` vive fora da árvore de rotas, então o botão do aviso dispara um evento do navegador (`feedback:open`) e o layout `apps/web/src/routes/_private/route.tsx` escuta e monta a janela. Sem estado global (regra do front).

O contexto (endereço da tela inteiro, navegador, tamanho da tela, tema, tamanho de texto, versão) é lido quando a janela abre. Fechar descarta tudo; erro no envio mantém texto e imagens e mostra o motivo dentro da janela, sem aviso com "Enviar erro".

### Falha do sistema é decidida no cliente HTTP

`client.api.ts` classifica antes de traduzir: resposta 5xx com a chave `internal_error`, ou `fetch` que não completou. Anota a última falha (`chamada` = método + caminho sem a query, código, texto) em `apps/web/src/lib/api/system-failure.ts`, que expõe `systemFailureOf(message)`. Um `toast` do app (`apps/web/src/lib/helpers/toast.helper.ts`, mesma interface do `sonner`) consulta isso em `toast.error` e, havendo falha recente com aquele texto, mostra o botão "Enviar erro". Os 55 arquivos trocam só a linha de import; um teste estrutural proíbe importar `toast` do `sonner` fora do helper. O formato `ApiResponse` não muda. A chamada a `/feedback` nunca é registrada como falha.

Vão no relato: mensagem, chamada e código. Nunca o corpo enviado nem recebido.

### Tela de erro

`defaultErrorComponent` do router (`apps/web/src/router.tsx`) aponta para `apps/web/src/components/error-screen.tsx`: mensagem, "Tentar novamente" (`reset` + `router.invalidate()`) e, com sessão no cache, "Enviar este erro" (mensagem do erro e o endereço da tela). O erro de uma página aparece no lugar dela, dentro do layout logado; sem sessão (páginas públicas) aparece só a mensagem e "Tentar novamente".

### Envio: JSON com as imagens em base64

`POST /feedback` recebe JSON estrito (`feedbackSchema` em `packages/contracts/src/schemas/feedback.schema.ts`): `type` (`problem` | `suggestion`), `description`, `context` (`url`, `userAgent`, `screen`, `theme`, `textSize`, `version`), `error?` (`message`, `call`, `status`) e `images` (até 3: `name`, `mime`, `content` em base64). Nome, e-mail, papel e escritório não existem no schema: mandá-los é 400. Descrição obrigatória (10 a 5.000) quando não há `error`; com `error`, até 5.000. Todo campo tem tamanho máximo.

É o formato que o Resend já pede e dispensa leitor de multipart. `app.ts` ganha `express.json({ limit: '22mb' })` só em `/feedback`, como já faz em `/expert-reports`; esse leitor roda antes da autenticação (igual aos outros), e quem não tem sessão recebe 401 em seguida.

O tamanho (5 MB) é limitado no schema pelo comprimento do base64 (400). O service decodifica cada imagem e confere os primeiros bytes (`matchesFileSignature`): tipo falso é `unsupported_file_type` (400).

### Módulo `feedback` na API

`apps/api/src/modules/feedback/feedback.{router,controller,service,schema}.ts`, no molde do `contact` (sem repository, sem model). Rota: `validToken` → `tenantAssignmentCheck` → `isMember` → limite → `validBody` → controller. Quem enviou e o escritório vêm de `authService.getSessionView(req.tenantUser)` (dependência nova `feedback` → `identity`). Data e hora são as do servidor, em São Paulo.

E-mail: assunto `Relato de problema: <escritório>` ou `Sugestão de melhoria: <escritório>`; corpo em HTML com **todo** valor escapado (inclusive nome, escritório e endereço da tela); `replyTo` = e-mail de quem relatou; imagens como anexo. Sem `ADMIN_EMAIL`: `contact_not_configured` (503). E-mail que não saiu: `email_send_failed` (502).

### Limite

`rejectWithTooManyRequests` ganha `windowMs` e `skipFailedRequests`. `feedbackRateLimit`: 10 por hora, chave `feedback:<id do usuário>` (depois do `validToken`), sem contar envio que falhou, para a nova tentativa não gastar o limite.

### `packages/mail`

`send(to, subject, body, options?)` com `options = { replyTo?, attachments?: { filename, content: Buffer }[] }`. Resend: `reply_to` e `attachments` em base64. Nodemailer: `replyTo` e `attachments`. Log: registra só nome e tamanho dos anexos. As chamadas existentes (API e worker) não mudam.

### Versão

`vite.config.ts` define `import.meta.env.VITE_APP_VERSION` com os 7 primeiros caracteres de `VERCEL_GIT_COMMIT_SHA` (ou `dev`).

## Riscos

- O aviso com "Enviar erro" depende de o texto do aviso ser o mesmo que o cliente HTTP devolveu segundos antes. Tela que troca a mensagem por outra não ganha o botão (fica sem, nunca com botão errado).
- Corpo de até 22 MB lido antes da autenticação em `/feedback`: mesmo risco já aceito em `/expert-reports`, com teto maior.
- Sem `ADMIN_EMAIL` na Railway o relato responde "indisponível": ação do usuário no roadmap.
