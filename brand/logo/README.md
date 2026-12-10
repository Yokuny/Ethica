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
| Corte pequeno | `field-desk-symbol-small.svg` | De 24 a 48 px sobre fundo do produto: marca das páginas públicas, avatar |
| Faixa do menu | `field-desk-banner.svg` | Só no topo do menu lateral do app. É uma cidade vista de cima, com rio, avenidas curvas e bairros de ruas irregulares, e a rota entra por baixo e sai pela direita. É gerada por `banner-map.py` (`python3 banner-map.py` grava o SVG e uma prévia); copie os caminhos para `FieldDeskBanner` em `apps/web/src/components/field-desk-mark.tsx` |
| Rodapé | `field-desk-footer.svg` | Rodapé das páginas do app: a continuação do mapa da faixa, uma cidade densa vista de cima, com a rota chegando à entrega. É gerado por `footer-map.py` (`python3 footer-map.py` grava o SVG, a prévia e `city.json`); copie os caminhos para `FieldDeskFooter` em `apps/web/src/components/field-desk-footer.tsx` |
| Ícone da aba e do app | `field-desk-tab.svg` (`-square` sem cantos) | Favicon, ícone do app instalado, apple-touch: placa cheia com as linhas internas do mapa, a rota e o check |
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
| Corte pequeno | 24 px |
| Ícone da aba | 16 px |
| Horizontal | 140 px de largura (tela) ou 35 mm (impresso) |
| Empilhada | 80 px de largura |

Abaixo de 64 px use o corte pequeno; na aba do navegador e no ícone do app, use o ícone da aba.

## 4. Cor

**Fora do app:** arquivos, impressos, favicon e ícones usam as cores do tema **Linho** (`apps/web/src/theme.css`).

**Dentro do app:** o logo segue o tema escolhido. A tinta usa `--foreground` e a rota usa `--highlight` (AD-367).

| Papel | Cor | HEX | RGB |
| --- | --- | --- | --- |
| Tinta: mapa, quadro, nome, placa do ícone | Marinho do Linho | `#14213D` | 20 33 61 |
| Acento sobre fundo claro: rota e check | Âmbar escuro | `#A66800` | 166 104 0 |
| Acento sobre a tinta ou fundo escuro | Âmbar | `#FFB020` | 255 176 32 |
| Linhas do ícone e fundo claro recomendado | Linho | `#F1ECE3` | 241 236 227 |

- Sobre fundo claro, use a tinta com o âmbar escuro. O âmbar puro some no claro (1,9:1), por isso o escuro é o acento do Linho já ajustado para o contraste.
- Sobre fundo escuro, use o negativo: branco com âmbar.
- Use a versão em uma cor (preto, branco ou marinho) para gravação, carimbo, fax, bordado e impressão em uma cor.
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

- O avatar do workspace e o ícone do serviço da API na Railway apontam para `png/field-desk-tab-1024.png` no GitHub: não renomeie nem mova esse arquivo, e o repositório precisa seguir público.

## 9. Antes de registrar

Este guia não garante que a marca esteja livre. Antes de registrar no INPI, faça uma busca de anterioridade e uma busca reversa de imagem.
