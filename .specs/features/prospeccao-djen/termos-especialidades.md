# Base de termos por especialidade (pesquisa no DJEN)

**Data**: 2026-11-29 · **Feature**: `prospeccao-djen` · Snapshot congelado: a lista que vai para o código sai daqui,
revisada pela perita (tabela "Assumptions" da `spec.md`, linha "Pacotes de especialidade").

## Método

- Busca por texto na API do DJEN (`comunicaapi.pje.jus.br`), do computador local (IP no Brasil), em **51 tribunais**
  (24 TRTs e 27 TJs), publicações de **16 a 27/11/2026**.
- 15 frases de nomeação, uma ou duas páginas de 50 por tribunal e frase: **16.770 publicações** distintas, das
  quais **14.877** têm palavra de nomeação e "perit" no texto.
- Cada publicação foi classificada pela **profissão escrita perto de "perito"** (engenheiro, médico, contador…) e, sem
  profissão, pelo **assunto do processo** (insalubridade, liquidação, autenticidade da assinatura…).
- Termos de cada especialidade = palavras e pares de palavras que aparecem bem mais nela do que no total, contados
  **por vara distinta** (`idOrgao`), para o despacho padrão de uma só vara não inflar a lista.
- Os dados brutos (com nomes de partes e peritos) ficaram fora do repositório; aqui só os termos agregados.

## O que os dados mostram

1. **A busca do DJEN é por frase exata.** "nomeio perito" achou 22 publicações no TRT12 em dois dias, "designo
   perito" achou 0. Os termos de busca têm de ser frases que os juízes escrevem de fato.
2. **Buscar por frase de nomeação e classificar depois rende mais que buscar pelo assunto.** Buscar "insalubridade"
   traz tudo que cita o tema (só ~6% eram nomeações, teste anterior); buscar "perito nomeado" e classificar no Ethica
   traz quase só nomeações e as etapas seguintes.
3. **Volume nacional alto.** Somando o `count` de cada frase nos 51 tribunais em ~10 dias úteis: "perito nomeado"
   26,5 mil, "perícia contábil" 24 mil, "nomeio como perito" 9 mil, "nomeação de perito" 7,7 mil, "perita nomeada"
   6,8 mil, "nomeio perito" 4,9 mil, "nomeio o perito" 4,3 mil (as frases se sobrepõem). **Os TJs são ~3/4 do
   volume**: cada escritório precisa escolher tribunais e especialidades, e a lista do dia precisa de filtro.
4. **~19% das nomeações não dizem a especialidade** ("nomeio o perito Fulano, CPF…") e ~7% batem em mais de uma.
   O design precisa de uma saída: guardar a especialidade de cada perito quando ela aparece em outra publicação
   (o mesmo nome volta muitas vezes) e, sem isso, mostrar como "especialidade a confirmar" em vez de descartar.
5. **"Engenheiro" sozinho não diz a especialidade.** Das 2.955 publicações com "engenh": civil/obra 1.662, acidente de
   trânsito 862, segurança do trabalho 798, mecânica/elétrica 735, ambiental 201, avaliação de imóvel 177,
   agronomia 111. A segurança do trabalho se reconhece pelo assunto (insalubridade, periculosidade), não pela palavra.
6. **Há especialidades fora dos seis pacotes propostos**: odontologia, psicologia e serviço social (família e
   guarda), informática forense, engenharia mecânica e elétrica, acidente de trânsito.
7. Nenhuma das 16.770 veio cancelada nesta janela; 99,8% são intimações por diário (`meio` = D).

## Classificação encontrada

| Especialidade | Nomeações | TRT | TJ | Classes processuais mais comuns |
| --- | ---: | ---: | ---: | --- |
| Contábil e cálculos | 4.116 | 2.389 | 1.727 | Ação trabalhista, procedimento comum, cumprimento de sentença |
| Médica | 3.754 | 1.025 | 2.729 | Procedimento comum (seguro, INSS), ação trabalhista, interdição |
| Engenharia (todas) | 1.785 | 1.076 | 709 | Ação trabalhista, procedimento comum, posse |
| Grafotécnica | 777 | 28 | 749 | Procedimento comum (declaratória de inexistência de débito) |
| Avaliação de imóveis | 251 | 11 | 240 | Execução, cumprimento de sentença, desapropriação, inventário, usucapião |
| Psicologia e serviço social | 111 | 10 | 101 | Guarda, interdição, alimentos, divórcio |
| Construção civil (vícios) | 72 | 0 | 72 | Procedimento comum, produção antecipada de prova |
| Odontologia | 65 | 0 | 65 | Procedimento comum |
| Informática forense | 63 | 14 | 49 | Procedimento comum |
| Fisioterapia | 11 | 11 | 0 | Ação trabalhista (ergonomia) |
| Sem especialidade no texto | 2.862 | 1.182 | 1.680 | — |
| Mais de uma | 1.010 | 423 | 587 | — |

## Termos de busca (frases enviadas ao DJEN)

Comuns a todas as especialidades, em ordem de rendimento:

`perito nomeado` · `perita nomeada` · `nomeio como perito` · `nomeio como perita` · `nomeio o perito` ·
`nomeio a perita` · `nomeio perito` · `nomeação de perito` · `nomeio para atuar como perito` · `designo como perito`

Por especialidade, testadas e com volume: `perícia contábil` (24 mil) e `perícia de engenharia` (1,8 mil). A testar
no design: `prova pericial médica`, `perícia grafotécnica`, `perícia médica`. Frases como "nomeio perito médico",
"nomeio perito avaliador" e "nomeio perito grafotécnico" renderam pouco (63, 19 e 9) e não valem a requisição.

## Termos de classificação por especialidade

Lidos no texto da publicação, já sem acento e em minúsculas. **Profissão** = escrita perto de "perito"; **assunto** =
em qualquer parte do texto, usado quando não há profissão. Saíram da extração, menos onde está escrito "proposta".

| Especialidade | Profissão | Assunto |
| --- | --- | --- |
| Segurança do trabalho | engenheiro(a) de segurança, segurança do trabalho | insalubridade, periculosidade, agentes insalubres, EPI, PPRA, PPP, FISPQ, produtos químicos manipulados |
| Médica | médico(a), CRM, medicina do trabalho, clínico, psiquiatra, ortopedista | incapacidade laborativa, nexo causal, doença ocupacional, acidente de trabalho, sequelas, incapacidade permanente/temporária, INSS, seguro, interdição |
| Contábil e cálculos | contador(a), CRC, economista, CORECON | perícia contábil, cálculos de liquidação, liquidação, apuração, saldo, juros, correção/atualização monetária, impugnação aos cálculos, cumprimento de sentença, contrato bancário, revisional |
| Construção civil | engenheiro(a) civil, arquiteto(a), CAU | vícios construtivos, infiltrações, rachaduras, desprendimento de revestimentos, habitabilidade, custo dos reparos, construtora, obra, estruturais |
| Avaliação de imóveis | avaliador, corretor de imóveis, CRECI | avaliação do imóvel, valor de mercado, imóvel penhorado, matrícula, benfeitorias, alienação judicial, leilão, adjudicação, desapropriação, partilha, usucapião |
| Grafotécnica | grafotécnico, documentoscopia | perícia grafotécnica, autenticidade da assinatura, assinatura aposta/atribuída, padrões gráficos, falsidade, declaratória de inexistência, contrato bancário impugnado |
| Engenharia mecânica e elétrica | engenheiro(a) mecânico(a), engenheiro eletricista | *proposta, sem extração própria:* máquinas, equipamentos, instalação elétrica |
| Acidente de trânsito | engenheiro | *proposta, sem extração própria:* acidente de trânsito, veículo, colisão |
| Psicologia e serviço social | psicólogo(a), assistente social, CRESS | estudo psicossocial, estudo social, guarda, convivência familiar, genitores, melhor interesse da criança, dinâmica familiar |
| Odontologia | cirurgião-dentista, CRO | prova odontológica, procedimentos odontológicos, prontuário odontológico, implantes, ortodontia, bucomaxilofacial |
| Informática forense | perito em informática, tecnologia da informação | forense computacional, metadados, hash, autenticidade e integridade, biometria facial, geolocalização, assinatura eletrônica |
| Fisioterapia | fisioterapeuta, CREFITO | ergonomia, análise ergonômica |

Ambiental e agronomia apareceram (201 e 111 citações de engenharia) mas sem volume para lista própria nesta amostra.

## Para a perita revisar

- Quais especialidades viram pacote no lançamento (a amostra sugere incluir odontologia, psicologia/serviço social e
  informática além dos seis propostos, e separar engenharia em segurança, civil e mecânica/elétrica).
- Se os termos de cada linha batem com o que ela lê nos despachos.
- O que fazer com a nomeação sem especialidade no texto (proposta: mostrar como "a confirmar").
