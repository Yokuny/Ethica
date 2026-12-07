# Site do Field Desk

Página de divulgação e apresentação do produto, na raiz `fielddesk.com.br` (AD-363). Ainda não foi criada:
esta pasta só reserva o lugar no monorepo.

- O sistema fica em `app.fielddesk.com.br` (`apps/web`) e a API em `api.fielddesk.com.br` (`apps/api`).
- O site não tem login nem fala com a API; o que ele compartilha com o sistema vem de `packages/ui` (identidade
  visual) e de `packages/contracts` (planos e preços).
- Na Vercel é um projeto próprio, ligado a este mesmo repositório, com esta pasta como raiz.
- Sem `package.json` a pasta não entra no workspace do pnpm. A escolha da tecnologia e a spec vêm antes do
  primeiro arquivo de código (`docs/roadmap.md`, "Depois").
