# RTX 5060 Ti: revisor do launcher 0.46.1 em 16 GB e comparação com a RTX 2070 em 8 GB

28/12/2026. Uma RTX 5060 Ti de 16 GB alugada (180 W, PCIe 4.0 x8), processador EPYC 7552 dividido com outros usuários. 55 minutos, US$ 0,31.

Modelos: Qwen4 35B-A3B UD-IQ4_XS (principal) e Mistral 5 Nano 95B UD-IQ2_XXS (revisor).

## 1. Revisor em Automático no launcher 0.46.1 (16 GB)

Qwen4 no PolyStrata poly.17 com contexto de 73.728, deixando 8,2 GB livres. Nano no llama.cpp b13591 com contexto de 49.152. Os dois abertos pelo launcher.

| Medida | Ajuste automático desligado | Ajuste automático ligado |
|---|---|---|
| Escolha do launcher | `-ncmoe 999` + cache de especialistas de 2.560 MiB | plano do `llama-fit-params` |
| Nano, mediana de 3 perguntas | **39,4 tok/s** | 12,1 tok/s |
| Nano, resposta de 1.500 tokens | 41,6 tok/s | 12,0 tok/s |
| Leitura de um texto de ~3 mil tokens | 5,6 s | 6,8 s |
| Tempo para abrir | 45 s | 160 s |
| Qwen4 com o Nano aberto e parado | 79,4 tok/s | 94,7 tok/s |
| Os dois gerando juntos (Qwen4 / Nano) | 70,8 / 17,9 tok/s | 77,5 / 9,5 tok/s |
| Pico de memória da placa | 14,8 GB | 14,6 GB |

- Os dois modelos cabem em 16 GB, e o launcher põe o revisor na placa sozinho nos dois casos.
- **Deixar o ajuste automático do revisor desligado:** fica cerca de 3 vezes mais rápido. Na L4 de 24 GB a diferença foi de 31 para 15 tok/s.
- O launcher não passa o número de núcleos ao revisor. Como a máquina mostrava 192 e só 24 eram nossos, fixei `LLAMA_ARG_THREADS=12`. A perda sem isso não foi medida.
- A linha de memória mostrou "há 342,4 GB livres" de RAM, que é a do servidor inteiro; a parte alugada tinha 60 GB.

## 2. RTX 5060 Ti limitada a 8 GB contra a RTX 2070 de 8 GB

Mesmo chip da RTX 5060 Ti de 8 GB, com `--vram-reserve-mib 8375`. PolyStrata poly.18 (Nano) e poly.17 (Qwen4), 8 threads, contexto de 49.152, nível `high`, um modelo por vez, como na RTX 2070.

Quatro das 36 respostas revisadas na RTX 2070, com os mesmos pedidos:

| Medida (média das 4) | RTX 5060 Ti em 8 GB | RTX 2070 | Diferença |
|---|---|---|---|
| Nano escrevendo a revisão | 56,9 tok/s | 48,1 tok/s | **+18%** |
| Qwen4 escrevendo a resposta final | 84,1 tok/s | 85,0 tok/s | empate |
| Espera até o Nano começar (soma das 4) | 20 s | 115 s | **5,7 vezes menor** |
| Tempo das 4 revisões, com a mesma quantidade de texto | 839 s (calculado) | 1.085 s | **-23%** |

O tempo real das 4 revisões foi de 1.001 s, porque desta vez o Nano escreveu 20% mais.

| Resposta | Nano (5060 Ti / 2070) | Qwen4 (5060 Ti / 2070) | Nota antes e depois |
|---|---|---|---|
| Conciliação r1 | 55,9 / 47,3 | 87,7 / 85,1 | 77,5 → 100 |
| Dependências r2 | 58,3 / 48,7 | 86,7 / 88,2 | 65 → 100 |
| Agenda r1 | 58,1 / 49,7 | 87,3 / 86,6 | 29,17 → 100 |
| Fila arrendada r1 | 55,5 / 46,6 | 74,6 / 80,0 | 100 → 100 |

As notas finais foram as mesmas da RTX 2070.

Contexto cheio no Qwen4 (3 de 3 códigos achados em todos):

| Contexto | RTX 5060 Ti em 8 GB (leitura / resposta) | RTX 2070 (leitura / resposta) |
|---|---|---|
| 64K | **2.793** / 40,4 tok/s | 690 / 42,9 tok/s |
| 128K | **2.942** / 33,0 tok/s | 732 / 35,9 tok/s |

- **O ganho está na leitura:** cerca de 4 vezes mais rápida no Qwen4 e quase 6 no Nano. Um texto de 119 mil tokens foi lido em 43 s.
- **A escrita quase não muda em 8 GB.** Durante a escrita do Qwen4 a placa usou cerca de 70 W dos 180. O provável limite é o processador, que cuida dos especialistas que não cabem na placa; isso não foi isolado.

## Ressalvas

- O limite de 8 GB foi imitado numa placa de 16 GB. O Qwen4 usou 7,2 GB, contra 7,6 na RTX 2070; o Nano, 7,4 contra 7,5.
- São só 4 respostas, escolhidas entre as que a RTX 2070 já tinha revisado, 3 delas entre as que melhoraram lá. Servem para comparar velocidade, não a taxa de acerto.
- O processador é outro (EPYC 7552 contra o i7 da RTX 2070), e o servidor tinha outras tarefas.
- O Basalt, que só roda em placas RTX 50, não foi usado aqui.
