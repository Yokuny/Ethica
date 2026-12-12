# Parceiros

Serviços e dados de terceiros que o Field Desk usa. A lista serve de base para a futura seção "Parceiros" da página de marketing, com as logos: o crédito sai das telas do sistema e fica reunido lá.

Exceção: a atribuição que a licença exige no próprio recurso continua nele (o "© OpenStreetMap" no canto do mapa, `apps/web/src/routes/_private/field/@components/map-leaflet.tsx`).

## Como extrair

Os endereços externos chamados pelo código:

```bash
grep -rhoE "https?://[a-zA-Z0-9.-]+\.[a-z]{2,}" apps packages --include='*.ts' --include='*.tsx' \
  --exclude-dir=node_modules --exclude-dir=dist | sort | uniq -c | sort -rn
```

Descarte domínios de teste (`example`, `evil.com`, `web.test`) e os do próprio Field Desk. Confira também os provedores dos `package.json` (`@aws-sdk/*`, `leaflet`) e os `env.config.ts` de `apps/api` e `apps/worker`.

## Lista

| Parceiro | Para quê | Onde no código |
| --- | --- | --- |
| OpenStreetMap | Mapa (tiles), endereço → coordenadas (Nominatim) e apoio no trajeto (Overpass) | `apps/web/src/routes/_private/field/@components/map-leaflet.tsx`, `apps/api/src/config/env.config.ts`, `apps/web/src/routes/_private/field/@utils/route-places.ts` |
| OSRM | Rota pelas ruas e quilometragem | `apps/web/src/routes/_private/field/route/@components/field-route.tsx` |
| Leaflet | Biblioteca do mapa | `apps/web/src/routes/_private/field/@components/map-leaflet.tsx` |
| Google Maps | Navegação até o local e busca no trajeto | `apps/web/src/routes/_private/field/inspections/@components/field-card.tsx`, `apps/web/src/routes/_private/field/@utils/route-places.ts` |
| Waze | Navegação até o local | `apps/web/src/routes/_private/field/inspections/@components/field-card.tsx` |
| Datajud (CNJ) | Consulta e acompanhamento dos processos | `packages/datajud/src/client.ts` |
| Asaas | Pagamentos da assinatura | `apps/api/src/config/env.config.ts` |
| Resend | Envio de e-mail | `packages/mail/src/resend.mailProvider.ts` |
| Zoho Mail | Caixas de e-mail do domínio (`contato@`, `admin@`), fora do código (AD-365) | zona DNS de `fielddesk.com.br` |
| AWS S3 | Guarda dos arquivos | `apps/api/src/providers/file-storage.ts` |
| IBGE (base `kelvins/municipios-brasileiros`, licença MIT) | Município e coordenadas de cada vara, para filtrar varas por raio | `packages/db/src/municipalities.ts`, `packages/db/src/data/municipalities.json` |
| DJEN / Comunica PJe (CNJ) | Leitura diária das publicações para a Prospecção; só responde a IP do Brasil (AD-324) | `packages/djen/src/client.ts`, `apps/worker/src/jobs/djen-read.ts` |
| Google Agenda (Calendar API e OAuth do Google) | Cópia da agenda no calendário "Field Desk" do Google de cada pessoa vinculada | `packages/google-calendar/src/client.ts` |
| Google, Instagram e LinkedIn (busca do Google) | Atalhos de busca do advogado (nome + OAB) na página do processo da Prospecção | `apps/web/src/routes/_private/prospecting/details/@components/process-panels.tsx` |
