# Feedback do usuário — validation

**Slug**: `feedback-usuario` · **Data**: 2026-12-06 · Spec: `.specs/features/feedback-usuario/spec.md`

## Gate

`pnpm run check` verde (179 arquivos de teste, 1112 testes) e `(cd apps/web && pnpm run build)` sem erro.

## Evidência por requisito

| Requisito | Evidência |
| --- | --- |
| FDB-01 menu em toda página | `tests/structural/private-pages.structural.test.ts` (toda rota de `_private` monta `CardHeader`; só `page-card.tsx` monta o `PageMenu`; auto-teste com página sem cabeçalho e com menu próprio) e `apps/web/src/components/page-card.unit.test.tsx` (itens da página primeiro, depois os dois do relato; página sem itens próprios; nada fora de `_private`). Navegador: Início (com "Personalizar") e Agenda (sem itens próprios) mostram os dois itens |
| FDB-02 janela e envio | `apps/web/src/components/feedback-dialog.unit.test.tsx` (abre vazia no tipo escolhido, recusa descrição curta sem enviar) e `apps/api/src/modules/feedback/feedback.router.e2e.test.ts` (e-mail à caixa do servidor, assunto com tipo e escritório, 401 sem sessão, 400 com descrição curta ou longa; o diário de bordo do escritório não registra o envio) |
| FDB-03 contexto | e2e: nome, e-mail, papel e escritório de duas sessões de escritórios diferentes; corpo com `name`, `email`, `role`, `office` ou `tenant` recusado (400); marcação HTML escapada na descrição, no nome, no escritório e no endereço da tela |
| FDB-04 imagens | e2e: 3 anexos (PNG e JPG) no e-mail; 3 imagens de 5 MB exatos aceitas; imagem sem extensão no nome ganha a do tipo; quarta imagem, GIF, arquivo que só diz ser PNG e imagem acima de 5 MB recusados. Unit da janela: escolher, colar, remover; formato, tamanho e quantidade recusados com o motivo, mantendo as outras. `packages/mail`: anexo em base64 no Resend, repassado no Nodemailer, só nome e tamanho no log |
| FDB-05 tela de erro | `apps/web/src/components/error-screen.unit.test.tsx`: mensagem e "Tentar novamente"; "Enviar este erro" abre a janela como problema com o erro; sem sessão não oferece o envio. e2e: mensagem, chamada e código no e-mail, com a descrição vazia |
| FDB-06 "Enviar erro" no aviso | `apps/web/src/lib/helpers/toast.helper.unit.test.ts`: botão em 500 `internal_error` e em servidor sem resposta, com chamada (sem a query) e código; sem botão em 400, 403, 404, 429, 502 e 503, em falha do próprio relato, fora da área logada e em falha antiga. `tests/structural/web-toast.structural.test.ts`: ninguém importa `toast` do `sonner` fora do helper |
| FDB-07 limite | e2e: 11º relato da pessoa na hora recusado (`too_many_attempts`), outra pessoa do mesmo escritório passa, envio recusado não gasta o limite |
| FDB-08 falha no envio | e2e: 503 sem `ADMIN_EMAIL` e 502 quando o e-mail não sai. Unit da janela: texto e imagens mantidos depois do erro, um envio só na tentativa seguinte. Navegador: sem `ADMIN_EMAIL` no ambiente local, a janela ficou aberta com o texto e "O envio de mensagens está indisponível no momento." |

## Navegador (local, `api` + `web`, 2026-12-06)

Conferido com a sessão já aberta no navegador do app: menu "…" no Início e na Agenda com os dois itens em uma linha cada, janela "Sugerir melhoria" com o aviso do que vai junto, e o envio recusado por falta de `ADMIN_EMAIL` mantendo o conteúdo.

A tela de erro foi conferida com uma página pública quebrada de propósito (e desfeita): aparece no lugar da página, dentro do layout, com "Tentar novamente" e sem o envio para quem não tem sessão.

**Não conferido no navegador**: o cabeçalho na largura de celular, o aviso com "Enviar erro" e a tela de erro com sessão (com "Enviar este erro"). Ao emular o celular, o navegador trocou o `User-Agent` e a API encerrou as sessões da conta (`session.device_mismatch`); sem a passkey não deu para entrar de novo. Os três estão cobertos pelos testes acima, menos a posição do menu no celular, que é só CSS (`apps/web/src/components/page-card.tsx`). Também não foi conferido um e-mail real com anexo pelo Resend (só o formato do pedido, no teste do provedor). Ficam no `docs/roadmap.md`, em "Validar e confirmar".
