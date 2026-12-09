# Field Desk — guia de uso do logo

O símbolo é um mapa de cidade visto de cima, dentro de um quadro. À esquerda fica a água com a avenida da orla e, à direita, os quarteirões. A rota passa pelas etapas do serviço e termina no check da entrega.

O nome vira imagem: **campo** é o mapa, e **mesa** é o quadro que o contém.

Os arquivos SVG desta pasta são os originais. Tudo o mais é exportado a partir deles.

## 1. O logo

| Versão | Arquivo | Quando usar |
| --- | --- | --- |
| Horizontal (principal) | `field-desk-horizontal.svg` | Cabeçalho, site, e-mail, documentos |
| Empilhada | `field-desk-stacked.svg` | Espaço quadrado ou estreito: capa, crachá, tela de login |
| Símbolo | `field-desk-symbol.svg` | Quando o nome já aparece ao lado ou o espaço é pequeno |
| Corte pequeno | `field-desk-symbol-small.svg` | De 16 a 48 px: favicon, aba, ícone de app, avatar |
| Só o nome | `field-desk-wordmark.svg` | Texto corrido, rodapé, onde o símbolo não cabe |

Cada versão também existe em negativo (`-reversed`, para fundo escuro) e em uma cor (`-black`, `-white` e, no símbolo, `-navy`).

O corte pequeno é outro desenho, feito para tamanhos pequenos. Ele mantém o quadro, a água, a rota e o check, e tira as ruas e as etapas, que viram ruído abaixo de 64 px.

Os recortes são reais: a rota, o check e as ruas são furos no desenho, e não áreas pintadas de branco. Por isso as versões em uma cor funcionam sobre qualquer fundo, inclusive sobre foto.

## 2. Área de proteção

Use como medida **X** o diâmetro do círculo do check no símbolo completo, que equivale a cerca de 1/5 da altura do quadro.

Deixe no mínimo **1 X** livre em volta do logo, em todos os lados, sem texto, borda ou outra imagem.

## 3. Tamanho mínimo

| Versão | Mínimo |
| --- | --- |
| Símbolo completo | 64 px de largura (tela) ou 18 mm (impresso) |
| Corte pequeno | 16 px |
| Horizontal | 140 px de largura (tela) ou 35 mm (impresso) |
| Empilhada | 80 px de largura |

Abaixo de 64 px use sempre o corte pequeno.

## 4. Cor

As cores do logo são as do tema padrão do produto (`apps/web/src/theme.css`).

| Papel | Cor | HEX | RGB |
| --- | --- | --- | --- |
| Tinta: mapa, quadro, nome | Azul-marinho | `#1F2A44` | 31 42 68 |
| Acento: rota e check | Violeta | `#7C3AED` | 124 58 237 |
| Acento sobre fundo escuro | Lilás | `#A78BFA` | 167 139 250 |
| Fundo claro recomendado | Papel | `#F8F7F4` | 248 247 244 |
| Fundo escuro recomendado | Noite | `#0F1B2D` | 15 27 45 |

- Use as duas cores (marinho e violeta) sobre fundo claro.
- Use branco com lilás sobre fundo escuro.
- Use a versão em uma cor (preto, branco ou marinho) para gravação, carimbo, fax, bordado e impressão em uma cor.
- O violeta sobre branco e o marinho sobre papel passam no contraste AA.
- CMYK e Pantone: peça à gráfica a conversão a partir do HEX e confira numa prova impressa antes da tiragem.

## 5. Tipografia

O nome é a **Geist** peso 500, convertida em contorno; a Geist é a fonte do produto e tem licença OFL, que permite uso em logo. Não redigite "Field Desk" numa fonte: use os arquivos.

## 6. O que não fazer

- Não troque as cores, não aplique degradê nem sombra.
- Não distorça nem gire o logo.
- Não troque a fonte do nome nem mude a distância entre o símbolo e o nome.
- Não use o símbolo completo abaixo de 64 px: use o corte pequeno.
- Não ponha a versão de duas cores sobre fundo escuro ou sobre foto movimentada: use o negativo ou uma cor.
- Não acrescente pino, etapa ou rua ao desenho.

## 7. Variação do sistema: serviço em andamento

O estado **em andamento** foi desenhado na rodada 9 de conceitos. Nele, o trecho já percorrido da rota é contínuo, o que falta é tracejado e o destino fica em aberto.

Esse estado não é o logo. Fica reservado para indicar status no produto, como carregamento, progresso do serviço ou uma animação que vai do andamento ao concluído.

## 8. Arquivos

- `*.svg`: os originais.
- `png/`: PNG transparente em alta resolução.
- `web/`: favicon (`favicon.svg`, `favicon.ico`, 16/32/48 px), `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest` e `head-snippet.html`.
- `board/`: prancha de apresentação (`slides/*.png`, gerada de `board/spec.json`).

## 9. Antes de registrar

Este guia não garante que a marca esteja livre. Antes de registrar no INPI, faça uma busca de anterioridade e uma busca reversa de imagem.
