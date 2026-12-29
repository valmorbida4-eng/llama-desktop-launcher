# Dois modelos: uma placa para cada um ou os dois na mesma placa?

Teste curto de 28/12/2026 em três máquinas alugadas. Os mesmos dois modelos rodaram um em cada placa (duas RTX 5070 Ti e duas RTX 5060 Ti) e os dois na mesma placa (uma RTX 3090).

## Resultado

- **Uma placa para cada modelo quase elimina a disputa.** Com os dois trabalhando ao mesmo tempo, as duplas perdem de 0 a 5% da velocidade. Na RTX 3090, o Qwen4 perde 22% e o Nano, 70%.
- **As duas RTX 5060 Ti superam a RTX 3090 com os dois modelos em uso:** o Nano fica 2,9 vezes mais rápido e o Qwen4 quase empata (7% a mais), com metade da energia.
- **As duas RTX 5070 Ti são as mais rápidas:** 42% a mais no Qwen4 e 29% a mais no Nano do que as duas RTX 5060 Ti.
- **A RTX 3090 vence as duas RTX 5060 Ti com um modelo em uso por vez** (15% a mais nos dois) e lê textos longos mais rápido que elas.

## Máquinas

| | 2× RTX 5070 Ti | 2× RTX 5060 Ti | 1× RTX 3090 |
|---|---|---|---|
| Memória de vídeo | 2 × 16 GB | 2 × 16 GB | 24 GB |
| Processador | EPYC 7532 | EPYC 7502 | EPYC 7542 |
| Limite de energia por placa | 270 W (fábrica: 300 W) | 180 W | 350 W |
| Aluguel por hora | US$ 0,815 | US$ 0,239 | US$ 0,239 |

- **Modelos:** Qwen4 35B-A3B (UD-IQ4_XS, 32,0 GB) e Mistral 5 Nano 95B (NemoChonk UD-IQ2_XXS, 26,8 GB).
- **Motor:** PolyStrata nas três (poly.17 no Qwen4, poly.18 no Nano), 8 linhas de processamento por modelo, contexto de 128K por sessão, 2 sessões por modelo.
- **Divisão:** nas duplas, uma placa inteira para cada modelo; na RTX 3090, metade da memória para cada um.

## Quanto de cada modelo coube na placa

Só a parte dos especialistas; o resto fica na RAM.

| | 2× RTX 5070 Ti | 2× RTX 5060 Ti | 1× RTX 3090 |
|---|---|---|---|
| Qwen4 | 71% | 72% | 51% |
| Nano | 52% | 53% | 35% |

## Velocidade de escrita (tok/s, média de 2 rodadas de 45 s)

| Situação | Modelo | 2× RTX 5070 Ti | 2× RTX 5060 Ti | 1× RTX 3090 |
|---|---|---|---|---|
| Um modelo em uso, o outro parado | Qwen4 | 175 | 128 | 147 |
| | Nano | 86 | 67 | 77 |
| **Os dois ao mesmo tempo, 1 sessão cada** | Qwen4 | **174** | **122** | **115** |
| | Nano | **85** | **66** | **23** |
| Os dois ao mesmo tempo, 2 sessões cada (soma) | Qwen4 | 211 | 141 | 140 |
| | Nano | 94 | 70 | 15 |

Com 2 sessões em cada modelo, o Nano na RTX 3090 fica em menos de 8 tok/s por sessão, abaixo do mínimo de 9.

A perda do Nano na RTX 3090 vem da disputa pelo processamento da placa, não da falta de memória: com a mesma parte carregada e o Qwen4 parado, ele faz 77 tok/s.

## Contexto de 128K (texto de 122 mil tokens, 3 códigos escondidos)

| Tempo de leitura | 2× RTX 5070 Ti | 2× RTX 5060 Ti | 1× RTX 3090 |
|---|---|---|---|
| Qwen4, os dois lendo juntos | 41 s | 64 s | 57 s |
| Nano, os dois lendo juntos | 122 s | 162 s | 151 s |
| Qwen4 sozinho | não medido | 50 s | 36 s |
| Nano sozinho | não medido | 161 s | 132 s |

Os 3 códigos foram encontrados em todas as leituras.

## Energia das placas com os dois ao mesmo tempo (1 sessão cada)

| | 2× RTX 5070 Ti | 2× RTX 5060 Ti | 1× RTX 3090 |
|---|---|---|---|
| Consumo médio somado | 292 W | 157 W | 323 W |
| Velocidade somada dos dois modelos | 259 tok/s | 188 tok/s | 138 tok/s |

## Ressalvas

- São 2 rodadas curtas por medida. Na RTX 3090, com os dois juntos, uma rodada variou até 20% da outra; nas duplas, até 7%.
- A máquina das RTX 5060 Ti parece mais lenta que a do teste anterior: lá, em uma só RTX 5060 Ti, o Nano sozinho fez 82 tok/s; aqui, 67. Outra máquina com as mesmas placas pode render mais.
- A máquina das RTX 5070 Ti dava 31 núcleos e 75 GiB de RAM; as outras, 15 núcleos e 121 GiB. As linhas de processamento foram iguais nas três e os modelos couberam inteiros na RAM em todas.
- As RTX 5070 Ti estavam limitadas a 270 W, mas usaram só cerca de 150 W cada uma.
- "Um modelo em uso" na RTX 3090 foi medido com o outro ainda aberto. Com um modelo só, usando os 24 GB, ela deve ser mais rápida; isso não foi medido.
- O Basalt, motor mais rápido para o Qwen4 nas RTX 50, ficou de fora para que as três usassem o mesmo motor.
- Só foi medida velocidade; os modelos são os mesmos dos testes de qualidade já feitos.
- Custo: US$ 1,31 nas três, pelo saldo do painel.
