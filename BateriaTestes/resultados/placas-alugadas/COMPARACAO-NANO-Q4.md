# Mistral 5 Nano 95B em Q4 com 64 GB de RAM (25/12/2026)

Modelo NemoChonk-Nano-95B-A7B, arquivo UD-Q4_K_XL (53,4 GB em duas partes), o mesmo em todos os motores e placas. As quatro máquinas são alugadas no Vast.ai, com 64 GB de RAM (60 GB dentro da máquina virtual).

## Resultado com o motor escolhido: PolyStrata poly.18, sem cópia dos experts

Ajuste: `STRATA_POLY_MIRROR=0`, `--vram-pool --vram-reserve-mib 256`, KV em `q8_0`.

| Placa | Perguntas comuns | Leitura | Contexto 32K | Contexto 64K | v1 | v2 curta | v2 longa | 5 testes novos | Tempo | Custo |
|---|---|---|---|---|---|---|---|---|---|---|
| RTX 3070 Ti 8 GB | 37,4 tok/s | 396 tok/s | 3/3, 29,5 tok/s | 3/3, 30,1 tok/s | 16/16 | 12/12 | – | – | 66 min | US$ 0,40 |
| RTX 3060 12 GB | 43,0 tok/s | 600 tok/s | 3/3, 35,5 tok/s | 3/3, 34,6 tok/s | 16/16 | 12/12 | – | – | 58 min | US$ 0,39 |
| RTX 5070 Ti 16 GB | 70,5 tok/s | 639 tok/s | 3/3, 58,9 tok/s | 3/3, 62,9 tok/s | 15/16 | 12/12 | – | – | 34 min | US$ 0,29 |
| RTX 3090 24 GB | 83,5 tok/s | 780 tok/s | 3/3, 76,4 tok/s | 3/3, 75,1 tok/s | 16/16 | 12/12 | 24/24 | 9/10 | 49 min | US$ 0,35 |

A bateria completa foi combinada só para a RTX 3090. Referência com o mesmo arquivo na A100 de 80 GB, em 23/12/2026, com o llama.cpp: 92 tok/s, 52/52 e 10/10.

## Motores (perguntas comuns, tok/s, com 28K de contexto)

| Motor e ajuste | RTX 3070 Ti | RTX 3060 | RTX 5070 Ti | RTX 3090 |
|---|---|---|---|---|
| **PolyStrata, sem cópia** | **37,4** | **43,0** | **70,5** | **83,5** |
| chonk.cpp 2.4.2, preset automático | 15,9 | 35,7 | 39,0 | 63,7 |
| llama.cpp b13591, `--moe-cache-fit` | 18,6 | não medido | 39,9 | 55,0 |
| llama.cpp b13591, `-fit` | 20,6 | 23,6 | 20 a 24 (8K) | 35,7 (8K) |
| PolyStrata, com cópia na RAM (padrão) | 9,2 | cerca de 10 (interrompido) | 18 a 23 (curto) | 17 a 28 (curto) |

"8K" é o teste curto com 8K de contexto; "curto" são duas perguntas curtas. A fila pulou a medida longa quando o motor ficou abaixo da metade do melhor.

## O que muda na prática

- **Desligar a cópia dos experts é obrigatório com 64 GB de RAM.** O padrão do PolyStrata derruba a velocidade em todas as placas.
- **O PolyStrata é o mais rápido nas quatro placas.** Na RTX 3090, o chonk.cpp e o llama.cpp com cache leem textos mais rápido (1.015 e 894 contra 780 tok/s).
- **O cache de experts do llama.cpp ajuda em 16 e 24 GB, mas não em 8 GB.** Na de 12 GB não foi medido.

## Cuidados ao ler

- Processador e PCIe mudam entre as máquinas, e o modelo usa a RAM do computador. A diferença entre placas não é só da placa: RTX 3070 Ti com i7-8700 e PCIe 3; RTX 3060 com Ryzen 7 5700X e PCIe 4; RTX 5070 Ti com Xeon E5-2680 v4 e PCIe 3; RTX 3090 com i7-9700K e PCIe 3.
- A falha da v1 na RTX 5070 Ti é a grafia "Camberra", certa em português; o corretor da v1 só aceita "Canberra".
- Nos 5 testes novos, o PolyStrata encerrou o raciocínio em 22.500 tokens nas duas rodadas do `l-mcdc`. Uma saiu certa e a outra é a única falha.
- O rascunho MTP não foi medido: exigiria parar a fila, e a documentação do PolyStrata diz que ele não acelera este modelo.
- Não testado: contexto de 128K, várias sessões ao mesmo tempo e computador com menos de 64 GB de RAM.

Dados por placa: `placas-alugadas-qualidade/publicar/<placa>-nano-q4/`.
