# Temas novos e sistema de tokens — tasks

Gate de cada task: `pnpm run check` e `(cd apps/web && pnpm run build)`.

1. **Tokens e temas** — `apps/web/src/theme.css`: sete blocos de origem, derivação no `:root`, `@theme inline` com
   `highlight` e `tone-*`, utilidade `tone-*`, sem `@custom-variant dark`. AD-358 em `.specs/STATE.md`.
2. **Mecanismo** — `apps/web/src/main.tsx` (lista de temas vinda do menu, seguir o aparelho, chave nova,
   `theme-color`), `apps/web/index.html` (classe e cor salvas antes do primeiro paint),
   `apps/web/src/components/user-menu.theme.tsx` (Automático, dois grupos, amostra), dicionário,
   `packages/ui/src/components/sonner.tsx`.
3. **Componentes para token** — `badge.tsx`, `calendar.ts` da agenda, vitrines da tela de acesso, `map-leaflet.tsx`,
   `bubble.tsx`, `index.css`, `dark:` dos primitivos e de `_public/about`; `text-primary` de detalhe vira
   `text-highlight`; contorno nos preenchimentos sem rótulo.
4. **Trava** — `tests/structural/theme-tokens.structural.test.ts`: sem cor da paleta, hexadecimal ou `dark:` fora das
   exceções.
5. **Conferência** — cada tema, desktop e celular, nas telas do pedido; contraste medido nos valores computados;
   prova atômica (troca do acento de um tema). Resultado em `.specs/features/temas-tokens/validation.md`.
6. **Registro** — `apps/web/DESIGN.md`, `.agents/skills/ethica-web-standards/references/visual.md`,
   `docs/features/temas/feature.md`, `docs/roadmap.md`, plano arquivado, `pnpm docs:sync`.
