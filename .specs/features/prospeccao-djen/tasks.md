# Prospecção pelo DJEN — Tasks

**Design**: `.specs/features/prospeccao-djen/design.md` · Um plano por etapa, cada um com as suas tasks e um commit
por task. As etapas 3 a 5 ganham plano quando a anterior estiver na `main`, porque dependem do código dela.

| Etapa | O que entrega | Plano | Depende de | Estado |
| --- | --- | --- | --- | --- |
| 1. Varas e comarcas compartilhadas | Base única de varas, município do IBGE, sugestões com votos, nota do escritório, sem exclusão (AD-321) | `.specs/features/prospeccao-djen/plans/2026-11-30-varas-compartilhadas.md` | — | implementada; falta a fusão em produção |
| 2. Atuação da pessoa | Campo obrigatório no cadastro, convite, /account e /users (AD-322) | `.specs/features/prospeccao-djen/plans/2026-11-30-atuacao-pessoa.md` | — | concluída (2026-11-30) |
| 0. Hospedagem na Hosteg | API, web e worker no Brasil (AD-324) | tarefa de infraestrutura, fora do código | — | a fazer (usuário) |
| 3. Leitura do DJEN | `packages/djen`, rotina `djen_read` às 04:00, carga inicial dos órgãos, classificação por regras, base sem tenant (AD-323) | `.specs/features/prospeccao-djen/plans/2026-11-30-leitura-djen.md` | 1, e 0 para produção | concluída (2026-11-30); produção só após a Hosteg |
| 4. Telas da Prospecção | Área por raio, listas "Para perito" e "Para assistente técnico", funil, impedimento, permissão, Partes e advogados, e-mail de termos novos | `.specs/features/prospeccao-djen/plans/2026-11-30-telas-prospeccao.md` | 2, 3 | concluída (2026-11-30); produção só após a Hosteg |
| 5. Pacote completo | Planos `complete_monthly`/`complete_yearly`, `ensureProspecting`, recursos na tela de planos (AD-329) | `.specs/features/prospeccao-djen/plans/2026-11-30-pacote-completo.md` | 4 | concluída (2026-11-30) |

As etapas 1 e 2 são independentes, mas a etapa 2 mexe em todos os testes que criam usuário (inclusive o e2e das
varas): rodar uma depois da outra, a 1 primeiro.
