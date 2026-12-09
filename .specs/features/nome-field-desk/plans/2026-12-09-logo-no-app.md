# Plano — logo do Field Desk no app, nas cores do tema

Data: 2026-12-09 · Feature: `nome-field-desk` · Decisões: AD-366, AD-358

## Pedido

Aplicar o logo novo (AD-366) no app. A cor não pode ser fixa: o logo tem de se adaptar aos tokens de cor de cada um dos sete temas (AD-358).

## Desenho

1. Criar o componente `apps/web/src/components/field-desk-mark.tsx`, um SVG em linha com o desenho dos originais de `brand/logo/`.
   - **Tinta** (mapa, quadro, água): `fill-foreground`, que é o suporte do tema.
   - **Acento** (rota, etapas, check): `fill-highlight`, que é o acento do tema já ajustado para o contraste sobre o fundo.
   - Duas variantes: `full`, o símbolo completo, para 64 px ou mais, e `small`, o corte pequeno.
   - Nenhum hex no componente: o teste estrutural da AD-358 continua valendo.
2. Aplicar o componente em três lugares:
   - **Menu lateral:** o corte pequeno entra no lugar do ícone de balança sobre a placa de acento.
   - **Páginas públicas** (`Brand`, usado na barra, no rodapé e na cobrança): o corte pequeno entra no lugar do `<img src="/favicon.svg">`.
   - **Tela de acesso:** o símbolo completo vai acima do título.
3. Arquivos estáticos, que não leem tokens:
   - `public/favicon.svg` usa o corte pequeno com as cores de Neve e, via `prefers-color-scheme: dark`, as de Marinho. São os dois temas que o modo automático usa.
   - Os ícones do manifest e o `apple-touch-icon` vêm de `brand/logo/web/`, nas cores de Neve.
4. Registrar a AD-367, que supersede a parte de cor da AD-366: no app o logo segue o tema, e a cor fixa vale só fora dele (arquivos, impressos, ícones estáticos).
5. Atualizar `feature.md` e roadmap, rodar o gate e o build, e conferir no navegador em um tema claro e um escuro.

## Fora

E-mails: hoje não têm imagem nenhuma, e e-mail não lê os tokens. A entrada no roadmap continua aberta.
