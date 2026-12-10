---
feature: Rotas de vistoria com ponto de partida
slug: rotas-vistoria
descricao: Planejamento de rota saindo da localização ou de um endereço digitado; rota calculada por serviço de rota próprio (pendente)
data: 2026-12-10
status: parcial
areas: [apps/api, apps/web]
decisoes: [AD-131, AD-150, AD-372]
spec: [.specs/features/rotas-vistoria]
---

# Rotas de vistoria com ponto de partida

**Status**: parcial · **Atualizado**: 2026-12-10 · **Áreas**: `apps/api`, `apps/web`

> Documento vivo. A intenção e os requisitos estão em `.specs/features/rotas-vistoria/spec.md`. A AD-372 mudou
> parte da spec: o endereço fica no aparelho e não há opção "Escritório".
> Correlação com o git: `git log --oneline -i --grep='rotas-vistoria'`.

## O que foi feito

- **Ponto de partida digitado (ROT-01, AD-372)**: o Planejamento de rota (`/field/route`) traz, sobre o mapa, o
  campo "Partir de um endereço" ao lado de "Partir da minha localização". Aceita um endereço ou coordenadas
  (`lat, long`). O ponto aparece no mapa, a ordem das paradas é refeita a partir dele e a rota pelas ruas sai dali.
  Endereço não encontrado avisa e mantém o ponto anterior.
- O endereço e o ponto ficam no `localStorage` do aparelho (chave `route-start`). A rota abre de novo a partir
  dele. Usar a localização apaga o endereço guardado.

## Por que

A perita planeja o dia na véspera, de casa ou do escritório. Partir só da localização do aparelho não dava a
ordem certa.

## Como

- API: `POST /agenda/geocode` (`apps/api/src/modules/agenda/appointment.router.ts`), permissão `agenda` `view`.
  As coordenadas digitadas são lidas pelo `parseCoordinates` (AD-160) sem consultar o provedor. Os endereços vão
  ao provider de geocode (`apps/api/src/providers/geocoder.ts`). Nada é gravado.
- Web: `geocodeAddressMutation` em `apps/web/src/query/inspection.ts` e
  `apps/web/src/routes/_private/field/route/@components/field-route.tsx`.

## Como testar

- E2E: `apps/api/src/modules/agenda/inspection.router.e2e.test.ts` (endereço, coordenadas digitadas e endereço
  não encontrado).
- Na tela: abrir Logística > Planejamento de rota, digitar um endereço e ver o ponto, a ordem e a rota. Recarregar
  a página e ver a mesma partida.

## Pendências

- [ ] Conferir na tela o ponto de partida digitado (o ambiente local pede passkey, então o agente não
  renderizou).
- [ ] ROT-02: serviço de rota próprio chamado pela API, no lugar do OSRM público chamado do navegador (AD-150).

## Histórico

- 2026-12-10 — Ponto de partida digitado no Planejamento de rota (AD-372). Divergências da spec, por escolha do
  usuário: só localização e endereço digitado (sem "Escritório") e o endereço guardado no `localStorage` em vez do
  servidor.
- 2026-11-01 — Spec criada (`.specs/features/rotas-vistoria/spec.md`).

## Referências

- Spec (congelada): `.specs/features/rotas-vistoria/`
