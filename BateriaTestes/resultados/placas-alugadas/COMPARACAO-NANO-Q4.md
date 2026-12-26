# Mistral 5 Nano 95B em Q4 com 64 GB de RAM (25 e 26/12/2026)

- **RTX 5090 32 GB da Hostinger (26/12/2026): não use como referência.** Fez 52,7 tok/s em perguntas comuns e, em 128K, 3/3 a 25,6 tok/s com 10 min 24 s de leitura. A máquina tem só 2 núcleos e a placa é dividida com outros clientes. O 256K não rodou por falta de tempo.
Modelo NemoChonk-Nano-95B-A7B, arquivo UD-Q4_K_XL (53,4 GB em duas partes), o mesmo em todos os motores e placas. Todas as máquinas são alugadas no Vast.ai, com 64 GB de RAM (60 GB dentro da máquina virtual).

## Resultado com o motor escolhido: PolyStrata poly.18, sem cópia dos experts

Ajuste: `STRATA_POLY_MIRROR=0`, `--vram-pool --vram-reserve-mib 256`, KV em `q8_0`.

| Placa | Perguntas comuns | Leitura | Contexto 32K | Contexto 64K | v1 | v2 curta | v2 longa | 5 testes novos | Tempo | Custo |
|---|---|---|---|---|---|---|---|---|---|---|
| RTX 3070 Ti 8 GB | 37,4 tok/s | 396 tok/s | 3/3, 29,5 tok/s | 3/3, 30,1 tok/s | 16/16 | 12/12 | – | – | 66 min | US$ 0,40 |
| RTX 3060 12 GB | 43,0 tok/s | 600 tok/s | 3/3, 35,5 tok/s | 3/3, 34,6 tok/s | 16/16 | 12/12 | – | – | 58 min | US$ 0,39 |
| RTX 5070 Ti 16 GB | 70,5 tok/s | 639 tok/s | 3/3, 58,9 tok/s | 3/3, 62,9 tok/s | 15/16 | 12/12 | – | – | 34 min | US$ 0,29 |
| RTX 3090 24 GB | 83,5 tok/s | 780 tok/s | 3/3, 76,4 tok/s | 3/3, 75,1 tok/s | 16/16 | 12/12 | 24/24 | 9/10 | 49 min | US$ 0,35 |

A bateria completa foi combinada só para a RTX 3090. Referência com o mesmo arquivo na A100 de 80 GB, em 23/12/2026, com o llama.cpp: 92 tok/s, 52/52 e 10/10.

## Níveis de pensamento na RTX 3090 (26/12/2026)

Mesmo arquivo, motor e ajuste da primeira tabela, com 64K de contexto. O nível vai em cada pergunta (`reasoning_effort`); o padrão do modelo é `high`.

| Nível | 5 testes novos | v1 | v2 curta | v2 longa | Tokens nos testes novos | Minutos nos testes novos | Tokens nas três baterias |
|---|---|---|---|---|---|---|---|
| `low` | 10/10 | 15/16 | 12/12 | 23/24 | 56.650 | 12,5 | 17.084 |
| `high` (outra RTX 3090, 25/12/2026) | 9/10 | 16/16 | 12/12 | 24/24 | 90.270 | 17,6 | 23.835 |
| `max` | 10/10 | 16/16 | 12/12 | 24/24 | 128.074 | 27,0 | 38.761 |

- **Nos testes novos os níveis empatam na prática.** Uma questão em dez pode ser só variação entre rodadas.
- **`low` gasta 37% menos tokens que `high`** nos testes novos e errou duas questões das baterias: em uma escreveu "Camberra", e o corretor só aceita "Canberra"; na outra não cumpriu uma restrição do texto.
- **`max` gasta 42% mais tokens que `high`** sem ganho demonstrado: as baterias já estavam em 52/52.
- Custo da rodada (`low` e `max`): US$ 0,46 em 82 min. Resultados em `rtx3090-24gb-nano-niveis`.

## Contextos de 128K, 256K e 512K (26/12/2026)

Mesmo motor e mesmo ajuste, em **outras quatro máquinas**; a de 8 GB é uma RTX 3060 Ti, não a RTX 3070 Ti da tabela acima. O teste enche a janela e esconde 3 códigos no texto. A velocidade é a da resposta com a janela cheia, e a leitura é a espera até a resposta começar.

| Placa | Perguntas comuns | 128K (118.545 tokens) | 256K (241.323 tokens) | 512K (492.665 tokens) | Processador e PCIe |
|---|---|---|---|---|---|
| RTX 3060 Ti 8 GB | 43,4 tok/s | 3/3, 37,2 tok/s, leitura 2 min 57 s | 3/3, 33,8 tok/s, leitura 8 min 20 s | **não coube** | Ryzen 9 5950X, PCIe 4 |
| RTX 3060 12 GB | 39,9 tok/s | 3/3, 31,5 tok/s, leitura 4 min 26 s | 3/3, 30,0 tok/s, leitura 12 min | 3/3, 23,2 tok/s, leitura 37 min 53 s | Xeon Gold 6154, PCIe 3 |
| RTX 5070 Ti 16 GB | 79,5 tok/s | 3/3, 57,6 tok/s, leitura 1 min 30 s | 3/3, 58,0 tok/s, leitura 3 min 49 s | 3/3, 46,6 tok/s, leitura 11 min 18 s | Ryzen 5 7500F, PCIe 5 |
| RTX 3090 24 GB | 74,0 tok/s | 3/3, 55,2 tok/s, leitura 2 min 4 s | 3/3, 52,3 tok/s, leitura 5 min 20 s | 3/3, 38,3 tok/s, leitura 15 min 50 s | Xeon E5-2696 v3, PCIe 3 |

- **8 GB:** a memória da placa acabou perto de 290 mil tokens, já sem nenhum expert guardado nela. O maior tamanho testado que passou é 256K.
- **Qwen4 35B (UD-IQ4_XS) na mesma RTX 3090, também no PolyStrata:** 242,6 tok/s nas perguntas comuns; 256K a 185,2 tok/s com 52 s de leitura; 512K a 128,6 tok/s com 2 min 14 s de leitura; 3/3 nos dois.
- Achar 3 códigos mostra que o contexto funciona; não mede a qualidade de um raciocínio sobre o texto inteiro.

## Motores (perguntas comuns, tok/s, com 28K de contexto)

| Motor e ajuste | RTX 3070 Ti | RTX 3060 | RTX 5070 Ti | RTX 3090 |
|---|---|---|---|---|
| **PolyStrata, sem cópia** | **37,4** | **43,0** | **70,5** | **83,5** |
| chonk.cpp 2.4.2, preset automático | 15,9 | 35,7 | 39,0 | 63,7 |
| llama.cpp b13591, `--moe-cache-fit` | 18,6 | 23,5 (outra máquina) | 39,9 | 55,0 |
| llama.cpp b13591, `-fit` | 20,6 | 23,6 | 20 a 24 (8K) | 35,7 (8K) |
| PolyStrata, com cópia na RAM (padrão) | 9,2 | cerca de 10 (interrompido) | 18 a 23 (curto) | 17 a 28 (curto) |

"8K" é o teste curto com 8K de contexto; "curto" são duas perguntas curtas. A fila pulou a medida longa quando o motor ficou abaixo da metade do melhor.

## O que muda na prática

- **Desligar a cópia dos experts é obrigatório com 64 GB de RAM.** O padrão do PolyStrata derruba a velocidade em todas as placas.
- **O PolyStrata é o mais rápido nas quatro placas.** Na RTX 3090, o chonk.cpp e o llama.cpp com cache leem textos mais rápido (1.015 e 894 contra 780 tok/s).
- **O cache de experts do llama.cpp ajuda em 16 e 24 GB, mas não em 8 nem em 12 GB.** Na RTX 3060 deu 23,5 tok/s, igual ao ajuste `-fit` (23,6), que foi medido em outra máquina.

## Cuidados ao ler

- Processador e PCIe mudam entre as máquinas, e o modelo usa a RAM do computador. A diferença entre placas não é só da placa: RTX 3070 Ti com i7-8700 e PCIe 3; RTX 3060 com Ryzen 7 5700X e PCIe 4; RTX 5070 Ti com Xeon E5-2680 v4 e PCIe 3; RTX 3090 com i7-9700K e PCIe 3.
- A falha da v1 na RTX 5070 Ti é a grafia "Camberra", certa em português; o corretor da v1 só aceita "Canberra".
- Nos 5 testes novos, o PolyStrata encerrou o raciocínio em 22.500 tokens nas duas rodadas do `l-mcdc`. Uma saiu certa e a outra é a única falha.
- O rascunho MTP não foi medido: exigiria parar a fila, e a documentação do PolyStrata diz que ele não acelera este modelo.
- Não testado: várias sessões ao mesmo tempo e computador com menos de 64 GB de RAM.

Dados por placa: `placas-alugadas-qualidade/publicar/<placa>-nano-q4/` e, para os contextos longos, `<placa>-nano-ctx/`.
