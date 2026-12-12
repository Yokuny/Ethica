# Imagem de produção da API (AD-153), usada pela Railway (configurada em Settings do serviço da API). Roda o código-fonte com
# tsx, sem watch: os pacotes do monorepo exportam o .ts direto (`exports: ./src/index.ts`), então
# não há etapa de compilação. O web não entra aqui: é estático e fica na Vercel.
FROM node:24-bookworm-slim

# python3/make/g++ compilam o addon nativo do bcrypt no install. `chromium` gera os PDFs
# (AD-119, CHROMIUM_PATH=/usr/bin/chromium); as fontes dos documentos: Liberation (Times, Arial) e
# Carlito e Caladea (no lugar de Calibri e Cambria).
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ chromium fonts-liberation \
    fonts-crosextra-carlito fonts-crosextra-caladea \
    && rm -rf /var/lib/apt/lists/*

# Source Sans 3 (antiga Source Sans Pro, licença OFL) não tem pacote no Debian bookworm: vem da Adobe.
ADD https://github.com/adobe-fonts/source-sans/raw/release/TTF/SourceSans3-Regular.ttf \
    https://github.com/adobe-fonts/source-sans/raw/release/TTF/SourceSans3-Bold.ttf \
    https://github.com/adobe-fonts/source-sans/raw/release/TTF/SourceSans3-It.ttf \
    https://github.com/adobe-fonts/source-sans/raw/release/TTF/SourceSans3-BoldIt.ttf \
    /usr/share/fonts/truetype/source-sans/
RUN chmod 644 /usr/share/fonts/truetype/source-sans/*.ttf

RUN corepack enable && corepack prepare pnpm@11.11.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/datajud/package.json packages/datajud/package.json
COPY packages/google-calendar/package.json packages/google-calendar/package.json
COPY packages/djen/package.json packages/djen/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/mail/package.json packages/mail/package.json
COPY packages/ui/package.json packages/ui/package.json

# Só a API, os pacotes de que ela depende e a raiz (tsx).
RUN pnpm install --frozen-lockfile --filter api... --filter fielddesk

COPY package.json tsconfig.base.json ./
COPY apps/api apps/api
COPY packages/contracts packages/contracts
COPY packages/datajud packages/datajud
COPY packages/google-calendar packages/google-calendar
COPY packages/djen packages/djen
COPY packages/db packages/db
COPY packages/mail packages/mail

ENV NODE_ENV=production
WORKDIR /app/apps/api
USER node

# A porta vem de PORT (Railway) ou API_PORT (apps/api/src/config/env.config.ts).
CMD ["/app/node_modules/.bin/tsx", "src/server.ts"]
