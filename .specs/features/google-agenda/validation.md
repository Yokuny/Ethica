# Google Agenda na agenda — validation

**Slug**: `google-agenda` · **Data**: 2026-12-12 · Spec: `.specs/features/google-agenda/spec.md` · Design: `design.md`

Tasks T1 a T7 executadas pelo roteiro `plans/2026-12-11-execucao-subagentes.md` (onda 1: contrato, banco e fila; client
do Google; onda 2: API, worker e web; onda 3: revisão e registro). Tudo com o Google simulado; a validação com a conta
real é a T8, com o usuário.

## Gate

`pnpm run check` verde depois das correções da revisão (191 arquivos de teste, 1213 testes) e
`(cd apps/web && pnpm run build)` sem erro. Na rodada da onda 2, um teste de intervalo de tempo do `packages/djen`
(`client.unit.test.ts`, 66 ms contra 70) falhou uma vez com a máquina carregada e passou três vezes ao rodar sozinho;
o pacote não foi tocado.

## Por requisito (testes automáticos)

| Requisito | Evidência |
| --- | --- |
| GAG-01 vincular | `calendar-link.router.e2e.test.ts`: URL da tela do Google, troca com credencial cifrada e job enfileirado, `state` inválido ou de outra sessão (400), código recusado (502), mesma conta × outra conta, resposta sem credencial nem `calendarId`; `calendar-link.service.unit.test.ts` (`state` vencido, ordem da troca de conta); página de retorno com uma troca só no modo estrito e o código tirado da URL (`agenda/google/index.unit.test.tsx`); escopo do calendário desmarcado recusa a troca (`client.unit.test.ts`) |
| GAG-02 envio | `calendar-link.int.test.ts` (worker): primeira carga, repetir sem reenviar, mudança regrava só o item, exclusão e cancelamento apagam, falha temporária preserva o `sent`, evento recusado é pulado sem segurar os outros, dois envios ao mesmo tempo criam um calendário só |
| GAG-03 na hora e desconectado | `requestSync` marca `pendingSince` e enfileira com balde de 10 s e prioridade 1 sem quebrar a gravação (`calendar-link.service.unit.test.ts`, e2e de criar compromisso); `invalid_grant`, calendário apagado e calendário recusado desconectam; varredura enfileira todos os vínculos |
| GAG-04 desvincular | `DELETE` responde 204 mesmo sem o Google configurado; limpeza apaga o calendário, revoga e some com o documento; credencial inválida, chave trocada ou erro definitivo ainda apagam o documento; falha temporária repete; outro vínculo vivo da mesma conta não é revogado; pessoa desativada (vínculo ativo ou desconectado) ou sem a agenda na matriz cai na limpeza (AD-376) |
| GAG-05 rodapé | `appointment-detail.unit.test.tsx`: grupo com "Cancelar compromisso" e "Editar", "Abrir no Google Agenda" só com vínculo ativo e URL |
| GAG-06 conta | `account-calendar-feed.unit.test.tsx`: Google antes do iCal; `available: false` deixa a seção como antes |
| Texto do evento igual ao iCal | `feed.service.unit.test.ts` sem mudar o esperado; `calendar-entry.schema.unit.test.ts` |
| Um vínculo vivo por pessoa | `calendar-link.model.int.test.ts` (índice único parcial) |

## Na tela (local, 2026-12-12)

API local sem `GOOGLE_*` nem `SECRET_ENC_KEY`:

| Conferência | Resultado |
| --- | --- |
| `GET /agenda/calendar-link` | `{ available: false }` |
| Menu "…" de `/agenda` | só o filtro de tipo e os itens de antes; nada do Google |
| Rodapé do compromisso concluído (desktop, tema escuro) | "Remover" à esquerda, "Editar" no grupo |

Não conferido: 360 px e tema claro. A emulação de celular do navegador do agente troca o `User-Agent` e encerrou a
sessão local; a conta de teste pede a passkey, que esse navegador não cria. Fica no roadmap para o usuário.

## Revisão do diff (T6)

Um subagente leu `git diff 45b7536a..HEAD` contra o design e as regras. Sem achado de credencial em log ou resposta,
de gravação que não pede envio, de `requestSync` que atrase ou quebre a ação, nem de rota sem permissão. Corrigidos no
commit `fix(google-agenda)`: escopo do calendário na troca, credencial que ficava no banco (pessoa desativada com vínculo
desconectado, chave trocada, erro definitivo na limpeza), quem perde a agenda na matriz (AD-376), erro definitivo que
travava o envio, chave do balde igual na API e no worker, código reenviado ao recarregar a página de retorno, resposta
ilegível do Google, desvincular sem o Google configurado, texto da privacidade e botão no alerta. Aceito sem mudança:
calendário duplicado se a criação estourar o tempo depois de o Google criá-lo (registrado no `feature.md`).

## Fatos do Google conferidos na documentação (subagente da T2)

- `id_token` vem com `sub` sempre e `email` com o escopo `email`; recebido direto do endpoint de token, basta decodificar.
- A revogação derruba todos os escopos concedidos ao projeto para aquela conta, o que sustenta a regra de não revogar com
  outro vínculo vivo da mesma conta.
- Restaurar evento apagado com `status: confirmed`: a referência só dá indício; fica para a T8.
- Classificação dos escopos no Console: não está na documentação consultada; vem do prompt 2.
