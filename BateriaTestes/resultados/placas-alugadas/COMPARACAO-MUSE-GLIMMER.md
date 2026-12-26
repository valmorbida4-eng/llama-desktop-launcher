# Muse Glimmer 1.5 30B nas placas alugadas (24 e 25/12/2026)

Medido no Vast.ai em 13 placas. Números lidos dos arquivos `estado.json` de cada pasta placa. Velocidade em tok/s, em perguntas comuns, salvo indicação.

## O que usar em cada placa

| Placa | Versão | Motor | Rascunho | Comuns | 32K | 64K | Memória | Custo do teste |
|---|---|---|---|---|---|---|---|---|
| RTX 5060 8 GB | Q2 menor (7460M) | Magnitude | não | **29** | 27,1 | não coube | 7,5 GB | US$ 0,20 |
| RTX 3080 10 GB | IQ2_XS | Strata | automático | **60,4** | 97,3 | 86,4 | 9,0 GB | US$ 0,24 |
| RTX 3060 12 GB | IQ3_S | Strata | automático | **25,6** | 34,6 | 27,9 | 11,1 GB | US$ 0,47 |
| RTX 5070 12 GB | STQ 2,00 bits | Basalt | não | **62,6** | 52,5 | 51,6 | 8,4 GB | US$ 0,46 |
| RTX 4060 Ti 16 GB | IQ3_S | llama.cpp | sim (n=7) | **62,7** | 68,2 | 71,9 | 14,0 GB | US$ 0,54 |
| RTX 5060 Ti 16 GB | STQ 2,00 bits | Basalt | sim | **111** | 128,1 | 136,8 | 10,5 GB | US$ 0,36 |
| RTX 5070 Ti 16 GB | STQ 2,00 bits | Basalt | sim | **193,3** | 232,8 | 247,3 | 11,5 GB | US$ 0,37 |
| RTX 5080 16 GB | STQ 2,00 bits | Basalt | sim | **208,3** | 260,1 | 275,5 | 10,6 GB | US$ 0,40 |
| RTX 3090 24 GB | Q5_K_XL | llama.cpp | sim (n=7) | **101,4** | 128,9 | 111,8 | 22,8 GB | US$ 0,21 |
| RTX 4090 24 GB | Q4_K_XL | llama.cpp | sim (n=7) | **141,2** | 169,7 | 166,7 | 17,8 GB | US$ 1,09 |
| RTX PRO 4000 24 GB | NVFP4 | Basalt | sim | **141,3** | 218,8 | 155,6 | 17,7 GB | US$ 0,36 |
| Tesla P40 24 GB | Q5_K_XL | llama.cpp | sim (n=3) | **21,4** | 23,7 | 22,6 | 22,1 GB | US$ 0,66 |
| Tesla V100 32 GB | Q8_0 | llama.cpp | sim (n=3) | **55** | 57,6 | 60 | 30,8 GB | US$ 0,47 |

Custo total: US$ 5,83, com as máquinas que falharam incluídas.

- **6 GB não basta:** na RTX 3060 Laptop, a Q2 menor fez 7,5 tok/s, abaixo do corte de 9 (`rtx3060laptop-6gb`). Por isso a RTX 2060 e a GTX 1660 Super não foram testadas.
- **8 GB é o mínimo, com perda:** só cabe a Q2 menor, que erra mais. O Magnitude só atende uma conversa por vez, até 32K.
- **Placas RTX 50 de 16 GB são o melhor custo:** o Basalt com a STQ de 2,00 bits e rascunho vai de 111 a 208 tok/s, com 52/52.
- **RTX 4060 Ti de 16 GB:** a IQ3_S com rascunho faz 62,7 tok/s, 3,4 vezes a Q4 no Strata (18,6), com 51/52 contra 52/52. A IQ2_XS com rascunho faz 52,4 e sobra memória para 256K. Medidas em 25/12 em outra máquina da mesma placa, também em 165 W (`muse-rtx4060ti-16gb-rascunho`).
- **RTX 5070 de 12 GB:** o rascunho do Basalt não coube (faltaram 356 MB), daí a velocidade bem menor que a das placas de 16 GB.
- **RTX 4090:** a Q4 com rascunho faz 141,2 tok/s, 27% acima da Q5 na mesma máquina (110,9), e ainda 158,4 tok/s em 256K. A Q5 só passa à frente no Strata em 32K e 64K (181,7 e 190,9 contra 169,7 e 166,7 da Q4 no llama.cpp); a Q4 não foi medida no Strata. Com a Q5, a 4090 fica só 9% à frente da 3090.
- **Tesla P40:** a Q5 no llama.cpp com rascunho faz 21,4 tok/s, com 12/12 na curta. Sem o rascunho cai para 9,6. A Q2 menor empata em velocidade (21,7), mas acerta menos. O Strata não serve (4,4). A leitura é lenta: um texto de 64K leva cerca de 4 minutos.

## Quanto a qualidade muda com o tamanho

Bateria completa, uma vez por versão: v1 (16 perguntas), v2 curta (12) e v2 longa (24).

| Versão | Arquivo | Nota | v1 · curta · longa | Erros | Onde foi medida |
|---|---|---|---|---|---|
| Q2 menor (7460M) | 7,5 GB | **42/52** | 14/16 · 8/12 · 20/24 | `conhecimento-br`, `codigo-cpf`, `c-mat-conta`, `c-logica-pegadinha`, `c-conhecimento`, `c-codigo`, `c-mat-conta`, `l-logica-grade`, `l-instr-restricoes`, `l-codigo-expr` | RTX 3060 12 GB |
| IQ2_XS | 11,0 GB | **51/52** | 16/16 · 12/12 · 23/24 | `l-instr-restricoes` | RTX 3080 10 GB |
| STQ 2,00 bits | 11,7 GB | **52/52** | 16/16 · 12/12 · 24/24 | nenhum | RTX 5060 Ti 16 GB |
| STQ 2,50 bits | 13,3 GB | **51/52** | 15/16 · 12/12 · 24/24 | `mat-juros` | RTX 5070 12 GB |
| IQ3_S | 13,4 GB | **51/52** | 16/16 · 12/12 · 23/24 | `l-codigo-expr` | RTX 3060 12 GB |
| Q4_K_XL | 15,7 GB | **52/52** | 16/16 · 12/12 · 24/24 | nenhum | RTX 4060 Ti 16 GB |
| STQ 3,50 bits | 16,4 GB | **52/52** | 16/16 · 12/12 · 24/24 | nenhum | RTX 5080 16 GB |
| NVFP4 | 19,3 GB | **52/52** | 16/16 · 12/12 · 24/24 | nenhum | RTX PRO 4000 24 GB |
| Q5_K_XL | 21,8 GB | **51/52** | 16/16 · 12/12 · 23/24 | `l-instr-restricoes` | RTX 3090 24 GB |
| Q8_0 | 29,6 GB | **52/52** | 16/16 · 12/12 · 24/24 | nenhum | Tesla V100 32 GB |

- **A queda só aparece na Q2 menor.** De 11 GB para cima, a diferença é de no máximo um erro, o que cabe na variação normal entre execuções.
- Na Q2 menor, das 8 falhas da v2, 6 foram raciocínio sem fim, cortado no limite de tokens, e 2 foram a mesma conta errada.
- A Q2 menor fez de 8 a 10 acertos em 12 na prova curta em todas as placas com o llama.cpp: a perda é do arquivo, não da placa.
- Referência anterior: UD-IQ2_XXS, 50/52 na T4 do Colab.

## Contexto longo

- **Limite do modelo:** 1.048.576 tokens, segundo a ficha. Na prática, manda a memória da placa.
- **Maior contexto medido: 1 milhão de tokens** (983.109 reais, 3 de 3 códigos), na RTX 5090 32 GB da Hostinger, com o NVFP4 no Basalt, em 26/12/2026: 126,8 tok/s, 25,1 GB, leitura em 14 min 30 s. Na mesma placa:

| Contexto | NVFP4 no Basalt | Q4_K_XL no llama.cpp, com rascunho |
|---|---|---|
| 256K | 349,6 tok/s, 19,3 GB, leitura 1 min 34 s | não medido |
| 512K | 216,2 tok/s, 21,3 GB, leitura 4 min 29 s | 14,8 tok/s, 24,7 GB, leitura 7 min 11 s |
| 1M | 126,8 tok/s, 25,1 GB, leitura 14 min 30 s | não rodou (faltou tempo de máquina) |

- **Cuidado com a velocidade dessa RTX 5090:** 341,6 tok/s em perguntas comuns no Basalt e 182,8 no llama.cpp. Ela é dividida com outros clientes e parou de 41% a 48% do tempo nos testes longos; uma placa só sua deve ser mais rápida.
- **256K nas placas da Vast.ai**, com 238.513 tokens reais e 3 de 3 códigos achados, no llama.cpp com rascunho. Na RTX 4090 com a Q4: 158,4 tok/s, 20,8 GB, leitura em cerca de 2 minutos. Na RTX 4060 Ti 16 GB com a IQ2_XS: 50,4 tok/s, 14,6 GB, leitura em cerca de 6 minutos. As outras placas da Vast.ai só foram testadas até 128K.
- **Gasto de memória:** cerca de 0,8 GB a cada 64K no llama.cpp com rascunho.
- **Na mesma placa, a IQ3_S com rascunho** vai até 128K (66,9 tok/s, 15,2 GB). Em 256K faltaria memória, pela conta acima.
- O teste de 128K envia cerca de 94 mil tokens reais, e o de 64K, cerca de 46 mil. Só os de 256K para cima encheram mais de 90% da janela.
- O teste de 128K roda só na versão mais rápida de cada placa. A Q5 em 128K só abre sem o rascunho nas RTX 3090 e 4090 e cai para 33,9 e 37,9 tok/s; na Tesla P40 não coube.

## Qual motor escolher

- **Basalt:** o mais rápido, mas só funciona nas placas Blackwell (RTX 50 e RTX PRO 4000).
- **llama.cpp com rascunho DFlash:** o melhor nas outras placas quando o rascunho cabe: Q4 ou Q5 em 24 GB, IQ3_S em 16 GB. O rascunho multiplica a velocidade da Q5 por 2,6 a 3,1 nas RTX 3090, 4090 e PRO 4000.
- **Strata:** vence o llama.cpp sem rascunho nas placas de 10 a 16 GB: de 0 a 19% em perguntas comuns e de 60 a 100% em 32K, menos na RTX 5070, onde perde em 32K e 64K. Em 64K o resultado varia (na RTX 5080 ele perde). Com o rascunho cabendo, perde em perguntas comuns, mas ganha em 64K nas RTX 3090, 4090, PRO 4000 e 4060 Ti. Não serve na Tesla P40. Atende uma conversa por vez.
- **Magnitude:** útil em 8 GB (29 contra 20 tok/s) e com a Q2 em textos longos. A primeira abertura leva de 6 a 15 minutos.
- **PolyStrata:** não testado; a lista oficial de modelos dele não inclui o Muse.
- **Várias conversas ao mesmo tempo:** no Basalt o total quase não cresce nas placas de 16 GB. No llama.cpp cresce com quatro conversas: a RTX 3090 com a Q5 soma 242 tok/s, contra 180 com uma, e a RTX 4090 com a Q4 soma 375, contra 255.
- **Rascunho n=3 ou n=7:** com a Q2 menor e a IQ2_XS, n=3 é melhor. Com a IQ3_S e a Q4, n=7. Com a Q5, n=7 é melhor nas placas rápidas. Na P40 e com a Q8 na V100, n=3.

## Ressalvas

- **Clock travado pelo dono da máquina:** aconteceu na primeira RTX 4090 (2.040 MHz) e na primeira Tesla P40 (544 MHz). As duas foram refeitas em 25/12 em máquinas normais, e a tabela usa os números novos. Na 4090 a diferença foi pequena (Q5: 106,8 para 110,9); na P40 foi enorme (Q5: 11,4 para 21,4; Q2: 8,4 para 21,7). O `nvidia-smi` não acusa o motivo: use `placas-alugadas-muse/conferir-clock.sh` com o primeiro modelo em uso.
- **Limite de energia:** a RTX 4090 da Q4 estava em 400 W dos 450 W, a Tesla V100 em 250 W dos 300 W, e a RTX 5070 alternou entre 250 e 210 W. Podem render um pouco mais.
- **RTX 5070 Ti com 965 MB já ocupados** pelo dono da máquina: a Q4 não abriu nela, embora abra em 16 GB livres. Vale como aviso para PC doméstico com monitor ligado na placa.
- **RTX 5060:** processador antigo e compartilhado; a memória transborda para a RAM, então outra máquina pode dar resultado diferente.
- **\* Contexto comprimido (KV q8):** o Gemma em 64K na RTX 4090 só abriu assim, e por isso ficou atrás da RTX 3090; o clock travado pode ter pesado um pouco.
- **Não testado:** a Q4 com rascunho nas RTX 3090, PRO 4000 e Tesla P40 (pelo ganho na 4090, pode superar a Q5 também nelas), e a Q4 no Strata em 24 GB.
- Cada máquina tem outro processador e outra RAM. Pesa pouco quando o modelo cabe inteiro na placa.
- A prova curta não foi repetida no Strata nem no Magnitude na maioria das placas: o arquivo é o mesmo já avaliado no llama.cpp.

## Todas as medidas

### RTX 5060 8 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | não | 20 | 20 | 11,5 / 4,8 (lento) / – | 11 / 11 / 15,4 | 7,3 GB | 10/12 |
| Q2 menor (7460M) | Magnitude | não | 29 | 29 | 27,1 / não coube / – | – | 7,5 GB | – |

### RTX 3080 10 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | não | 53,5 | 53,5 | 50,5 / 49,4 / – | 52,5 / 47,5 / 117,9 | 7,5 GB | 10/12 |
| IQ2_XS | llama.cpp | não | 50,8 | 50,8 | 49 / 47,8 / – | – | 8,9 GB | 12/12 |
| IQ2_XS | Strata | automático | 60,4 | 60,2 | 97,3 / 86,4 / 85,3 | 15,1 / 55,7 / 50,3 | 9,0 GB | – |

### RTX 3060 12 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 32,1 | 25 | 40,9 / 40 / 37,8 | 38,9 / 40 / 85,5 | 10,3 GB | 8/12 |
| IQ3_S | llama.cpp | não | 22,1 | 22,1 | 21,3 / 16,8* / – | – | 11,1 GB | 12/12 |
| IQ3_S | Strata | automático | 25,6 | 25,6 | 34,6 / 27,9 / – | – | 11,1 GB | – |

### RTX 5070 12 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 86,8 | 59,7 | 94,5 / 85,7 / 50,8 | 92,6 / 94 / 175,6 | 10,3 GB | 10/12 |
| IQ3_S | llama.cpp | não | 48,7 | 48,7 | 44,5 / 36,5* / – | – | 11,2 GB | 12/12 |
| STQ 2,00 bits | Basalt | não | 62,6 | 62,6 | 52,5 / 51,6 / – | – | 8,4 GB | 12/12 |
| STQ 2,50 bits | Basalt | não | 58,6 | 58,6 | 51,8 / não coube / – | – | 9,9 GB | 12/12 |
| Q2 menor (7460M) | Magnitude | automático | 79 | – | 122,5 / 120,7 / – | – | 10,2 GB | – |
| IQ3_S | Strata | não | 48,9 | 48,9 | 38,7 / 21,9 / – | – | 10,9 GB | – |
| IQ3_S | Magnitude | – | não abriu | – | – | – | – | – |

### RTX 4060 Ti 16 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 53,5 | 34,9 | 60,9 / 56 / 57,1 | 64,7 / 61,9 / 108 | 10,3 GB | 10/12 |
| Q4_K_XL | llama.cpp | não | 17,8 | 17,8 | 16,8 / 16,5 / – | – | 14,8 GB | 12/12 |
| Q4_K_XL | Strata | não | 18,6 | 18,6 | 27,5 / 23,2 / – | – | 14,9 GB | – |
| IQ2_XS | llama.cpp | sim (n=3) | 52,4 | 30,3 | 62 / 60,5 / – | – | 11,7 GB | 12/12 |
| IQ3_S | llama.cpp | sim (n=7) | 62,7 | 23,9 | 68,2 / 71,9 / 66,9 | 106,1 / 94,1 / 141,5 | 14,0 GB | 12/12 |
| IQ2_XS | Strata | automático | 43,1 | – | 67,6 / 66,8 / – | – | 15,0 GB | – |
| IQ3_S | Strata | automático | 55,7 | – | 74,8 / 81,1 / – | – | 14,9 GB | – |

### RTX 5060 Ti 16 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 57 | 44,9 | 71,3 / 66,1 / – | 72,7 / 70,6 / 125,3 | 10,3 GB | 9/12 |
| Q4_K_XL | llama.cpp | não | 26,3 | 26,3 | 24 / 24,3 / – | – | 14,7 GB | 12/12 |
| Q2 menor (7460M) | Magnitude | automático | 55,5 | 32,2 | 96,6 / 81,4 / – | – | 11,7 GB | 11/12 |
| Q4_K_XL | Strata | não | 29 | 29 | 49 / 24,4 / – | – | 14,8 GB | 12/12 |
| Q4_K_XL | Magnitude | não | 24,5 | 24,5 | 23,1 / 22,5 / – | – | 15,3 GB | 12/12 |
| STQ 2,00 bits | Basalt | sim | 111 | 45,7 | 128,1 / 136,8 / 123,5 | 120,6 / 101,5 / 98,2 | 10,5 GB | 12/12 |
| STQ 3,50 bits | Basalt | não | 35,5 | 35,5 | 31,2 / 30,7 / – | – | 12,8 GB | 12/12 |

### RTX 5070 Ti 16 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 105,5 | 77,3 | 120,4 / 111,1 / – | 120 / 109,9 / 198,2 | 11,3 GB | 9/12 |
| Q4_K_XL | llama.cpp | – | não abriu | – | – | – | – | – |
| STQ 2,00 bits | Basalt | sim | 193,3 | 84,5 | 232,8 / 247,3 / 233,7 | 228,6 / 180,5 / 171,2 | 11,5 GB | 12/12 |
| STQ 3,50 bits | Basalt | não | 66,8 | 66,8 | 58,7 / 57,6 / – | – | 13,8 GB | 12/12 |
| Q4_K_XL | Strata | – | não abriu | – | – | – | – | – |

### RTX 5080 16 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 115,7 | 89,4 | 135,4 / 126 / – | 150,5 / 138,4 / 240,5 | 10,4 GB | 10/12 |
| Q4_K_XL | llama.cpp | não | 52,3 | 52,3 | 46,5 / 48,3 / – | – | 14,8 GB | 12/12 |
| STQ 2,00 bits | Basalt | sim | 208,3 | 91,9 | 260,1 / 275,5 / 272,1 | 243,1 / 191,8 / 212 | 10,6 GB | 12/12 |
| STQ 3,50 bits | Basalt | não | 70,2 | 70,2 | 61,2 / 60,1 / – | – | 12,9 GB | 12/12 |
| Q4_K_XL | Strata | não | 59,1 | 59,1 | 84,3 / 26,6 / – | – | 14,9 GB | – |

### RTX 3090 24 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 72 | 54,7 | 85,3 / 78,8 / – | – | 10,4 GB | 10/12 |
| Q5_K_XL | llama.cpp | sim (n=7) | 101,4 | 37 | 128,9 / 111,8 / 33,9 | 179,6 / 166,6 / 242,2 | 22,8 GB | 12/12 |
| Gemma 4 31B Q4 | llama.cpp | não | 42,2 | 42,2 | 34,9 / 31,9 / – | – | 20,5 GB | 12/12 |
| Q5_K_XL | Strata | automático | 84,8 | – | 132,4 / 141,1 / – | – | 21,9 GB | – |

### RTX 4090 24 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 119 | 90,2 | 138,6 / 128,9 / 129,4 | 147,2 / 136 / 243,6 | 10,6 GB | 9/12 |
| Q5_K_XL | llama.cpp | sim (n=7) | 110,9 | 42,1 | 156 / 138,7 / 37,9 | 199,7 / 191,1 / 324,5 | 22,9 GB | 12/12 |
| Gemma 4 31B Q4 | llama.cpp | não | 46,8 | 46,8 | 38,3 / 27,2* / – | – | 20,7 GB | 12/12 |
| Q5_K_XL | Strata | automático | 109,2 | – | 181,7 / 190,9 / – | – | 22,1 GB | – |
| Q4_K_XL | llama.cpp | sim (n=7) | 141,2 | 55,2 | 169,7 / 166,7 / 164,1 | 254,7 / 230,7 / 375,1 | 17,8 GB | 12/12 |

Q2 menor e Gemma foram medidos em outra máquina, com o clock travado em 2.040 MHz: podem render um pouco mais.

### RTX PRO 4000 24 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 75,8 | 51,8 | 86,2 / 79,6 / – | – | 10,4 GB | 9/12 |
| Q5_K_XL | llama.cpp | sim (n=7) | 84,4 | 27,1 | 115,6 / 89,8 / – | 153 / 144,3 / 233,1 | 22,7 GB | 12/12 |
| STQ 2,00 bits | Basalt | sim | 131,6 | 54,8 | 152,9 / 166,2 / – | – | 10,5 GB | 12/12 |
| STQ 3,50 bits | Basalt | sim | 128,8 | 45,1 | 210,4 / 175,6 / – | – | 14,9 GB | 12/12 |
| NVFP4 | Basalt | sim | 141,3 | 43,7 | 218,8 / 155,6 / 178,1 | 137,5 / 173,5 / 204,1 | 17,7 GB | 12/12 |
| Gemma 4 31B Q4 | llama.cpp | não | 32,1 | 32,1 | 26,2 / 23,6 / – | – | 20,5 GB | 12/12 |
| Q5_K_XL | Strata | automático | 57,6 | – | 99,3 / 113,6 / – | – | 22,0 GB | – |

### Tesla P40 24 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 21,7 | 16,5 | 25,2 / 23 / 22,1 | 26,1 / 28,7 / 46,9 | 10,3 GB | 9/12 |
| Q5_K_XL | llama.cpp | sim (n=3) | 21,4 | 9,6 | 23,7 / 22,6 / não coube | – | 22,1 GB | 12/12 |
| Q5_K_XL | Strata | automático | 4,4 | – | – / – / – | – | 21,8 GB | – |

O 128K da Q5 vem da primeira máquina, onde faltou memória.

### Tesla V100 32 GB

| Versão | Motor | Rascunho | Comuns | Sem rascunho | 32K / 64K / 128K | 1 / 2 / 4 conversas (soma) | Memória | Curta |
|---|---|---|---|---|---|---|---|---|
| Q2 menor (7460M) | llama.cpp | sim (n=3) | 55,2 | 41,2 | 65,7 / 62,1 / 63,5 | 69,9 / 68,7 / 99,4 | 11,2 GB | 10/12 |
| Q8_0 | llama.cpp | sim (n=3) | 55 | 25,7 | 57,6 / 60 / – | – | 30,8 GB | 12/12 |
| Gemma 4 31B Q4 | llama.cpp | não | 36,5 | 36,5 | 30,2 / 27,7 / – | – | 20,8 GB | 12/12 |
| Q8_0 | Strata | automático | 41,4 | – | 48,4 / 59,2 / – | – | 29,4 GB | – |

