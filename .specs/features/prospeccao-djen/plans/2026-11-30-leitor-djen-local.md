# Leitor do DJEN no computador da equipe (2026-11-30)

Ponte até a Hosteg (AD-324), aprovada pelo usuário: a leitura dos tribunais roda num container no Mac dele, com IP do
Brasil, contra a fila e o banco de produção (AD-328).

1. `WORKER_DJEN` (`all` | `skip` | `only`) em `apps/worker/src/config/env.config.ts`; `jobScope` em
   `apps/worker/src/queue/queue.ts` filtra o `kind` no `claim`; `server.ts` passa o escopo e não agenda no `only`.
   Teste em `apps/worker/src/queue/queue.int.test.ts`.
2. `docker-compose.djen.yml` com `Dockerfile.worker`, `restart: unless-stopped`, `WORKER_DJEN=only` e
   `.env.djen.local` (só `MONGODB_URI` do `ethica-worker`, fora do git).
3. AD-328, `feature.md`, roadmap, `.env.example`; gate e push.
4. Railway: `WORKER_DJEN=skip` no worker e redeploy da versão nova; depois subir o container local e conferir no banco
   (`DjenReadDay`, `DjenPublication`, `ProspectProcess`).

Decisão: uma rodada por dia (o plano das 04:00 enfileira, o container pega quando o computador acorda); sem lembrete.
