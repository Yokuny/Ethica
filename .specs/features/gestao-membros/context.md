# Gestão de membros — respostas do usuário (2026-12-01)

Respostas à tabela "Assumptions & Open Questions" da `spec.md` e ao pedido "crie junto o processo de desativar ou excluir usuário do escritório".

| Pergunta | Resposta |
| --- | --- |
| Excluir de verdade, além de desativar? | **Sim, os dois.** Desativar é reversível; Excluir apaga a pessoa de vez. Supersede, na AD-148, "o membro nunca é apagado" (AD-333). |
| O que acontece com as oportunidades e áreas de prospecção da pessoa? | **Apagadas na exclusão**; na desativação ficam como estão. |
| Escopo | **Tudo da spec**: editar nome e perfil (MEM-01), desativar e reativar (MEM-02), excluir (MEM-04, novo) e convites pendentes (MEM-03). |

As demais linhas da tabela seguem com o default escolhido na spec, com um ajuste de forma registrado no `design.md`: trocar o perfil não abre uma pergunta, a matriz do diálogo volta ao preset do perfil novo na hora e o admin ajusta antes de salvar.
