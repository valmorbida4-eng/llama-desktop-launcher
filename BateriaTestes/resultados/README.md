# Resultados dos testes de modelos locais

Testes de 26/11/2026 a 29/12/2026 em máquinas próprias, no Google Colab, na Hostinger e em placas alugadas. Esta página traz as conclusões; os números de cada máquina estão nas pastas do [índice](#índice).

## Em resumo

- **Qwen4 35B-A3B é o mais constante nas baterias comuns.** Fez 24/24 na bateria longa na RX 6600 e nas três montagens da RTX 2070. Nas outras placas em que ela rodou, perdeu no máximo 2 perguntas.
- **Tiel Coder 35B é o mais rápido entre os de nota alta** na maioria das placas, com o motor PolyStrata: 56–58 tok/s e 22/22 na longa no notebook com RTX 3060.
- **Gemma 4 E4B é a melhor opção leve.** Cabe inteira em placas de 6 GB, mas perde pontos em raciocínio longo e em leitura de 24K (19 a 20 de 24).
- **O motor pesa tanto quanto o modelo.** O PolyStrata foi mais rápido que o llama.cpp com Tiel, Ornith e Qwen4 em todas as placas alugadas em que os dois rodaram com o mesmo arquivo. Nas RTX 50 testadas, o Basalt foi ainda mais rápido com o Qwen4.
- **O Muse-Glimmer 1.5 30B vale a pena a partir de 10 GB.** Fez 51 ou 52 de 52 em nove tamanhos de arquivo, de 11 a 30 GB. Em placas RTX 50 de 16 GB, no Basalt, vai de 111 a 208 tok/s; na RTX 4060 Ti, no llama.cpp com rascunho, faz 63. Em 4 bits, também acertou 10 de 10 nos testes novos na RTX 4090 e na PRO 4000. Só o arquivo de 7,5 GB perde qualidade (42/52).
- **O Mistral 5 Nano 95B (NemoChonk) funciona até em placa de 8 GB.** Na RTX 2070 com 32 GB de RAM, o arquivo de 2 bits fez 48,5 tok/s, 49 de 52 nas baterias e 10 de 10 nos testes novos. Em programação, somando as duas RTX 2070, acertou 15 de 16, a melhor nota em 8 GB; na RX 6600, fez 8 de 8 com 1.500 s por resposta. Exige um ajuste no PolyStrata, e a leitura de textos longos é lenta: 19 minutos até a resposta com 128K cheios, 42 com 256K e 1 h 45 min com 512K. Em 4 bits, com 64 GB de RAM, fez de 37 tok/s numa placa de 8 GB a 84 na RTX 3090, onde acertou 52 de 52 e 9 de 10 nos testes novos. Nas placas de 12, 16 e 24 GB passou até com 512K cheios; na de 8 GB, até 256K. Na A100 de 80 GB, 52 de 52 a 92 tok/s.
- **O Qwen4 trabalha com 256K numa placa de 8 GB.** Nas duas RTX 2070, com 32 GB de RAM e o contexto comprimido (`--kv q8_0`) no PolyStrata, achou os 3 códigos com a janela cheia e leu o texto em cerca de 6 minutos. Sem esse ajuste, falta memória na placa. Com 512K não coube em nenhuma das duas.
- **O Ternary Bonsai 2.5 27B PTQ1_0 virou uma boa segunda opção em 8 GB.** Nas duas RTX 2070, no motor da PrismML, fez 50 e 51 de 52 e, somando, 17 de 20 nos testes novos, a 48–68 tok/s. Em programação fica atrás: 7 de 16, contra 13 do Qwen4 nas mesmas placas. Aceita até 96K de contexto, contra 256K do Qwen4. Na RX 6600 fez 6 de 10.
- **Modelos ajustados para código não superaram os originais.** Qwen4 Fable-5, Agent-Venus e Muse Coder393 empataram ou perderam. Os números estão em [PROGRAMACAO.md](PROGRAMACAO.md).
- **Mistral 5 Nano como revisor do Qwen4 não compensa.** Os dois cabem juntos a partir de 16 GB, mas o Nano sozinho acerta mais e leva cerca de metade do tempo.
- **Notas de transporte gastas ainda exigem revisão humana.** Nenhum modelo local as leu com segurança.

## Ranking de inteligência

Ordem pelos testes que separam os modelos: os 5 testes novos e os 4 de programação, somando todas as máquinas em que cada um rodou. As baterias comuns desempatam pouco, porque quase todos passam de 48 em 52.

|  | Modelo | Onde | Testes novos | Programação | Baterias comuns |
|---|---|---|---|---|---|
| 1 | **DeepSeek 4.1 Flash** IQ1_S | RTX 3090 e 96 GB de RAM livres | 10/10 | 8/8 | 52/52 |
| 2 | **Muse Glimmer 30B**, 4 bits | L4, RTX 3090, 4090 e PRO 4000 | 8 a 10 de 10 | 7 e 8 de 8 | 51 e 52/52 |
| 3 | **Mistral 5 Nano 95B**, 4 bits | RTX 3090 e A100 | 9 e 10 de 10 | 7/8* | 52/52 |
| 4 | **Mistral 5 Nano 95B**, 2 bits | RTX 2070 e RX 6600 | 26/30 | 15/16 | 49/52 |
| 5 | Hy4.1 Flash IQ2_CH | RTX 3090 | 10/10 | 5/8 | não medido |
| 6 | Qwen 3.8 27B, 4 bits | L4 | 8/10 | não passou | – |
| 7 | **Qwen4 35B** | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 24/40 | 23/32 | 49 a 52/52 |
| 7 | Ternary Bonsai 27B PTQ1_0 | RTX 2070, T4 e RX 6600 | 30/40 | 7/16 | 50 e 51/52 |
| 7 | Inkling 2 Mini | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 24/40 | 20/32 | 48 a 50/52 |
| 10 | Qwen3.6 35B | RTX 2070 | 11/20 | não medido | – |
| 11 | Agent-Venus 35B | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 20/40 | 13/32 | 50/52 |
| 12 | Tiel Coder 35B | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 16/40 | 8/24 | 47 a 50/52 |
| 13 | Ornith 1.5 35B | RTX 2070 e RX 6600 | 12/30 | não medido | 50/52 |
| 14 | Qwen4 Fable-5 | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 14/40 | 10/32 | 49 e 50/52 |
| 15 | gpt-oss-20b | RTX 2070 e RX 6600 | 6/20 | não medido | – |
| 16 | LFM2.5 24B | RTX 2070 e RX 6600 | 4/20 | 0/8 | – |
| 17 | Gemma 4 E4B | RTX 3060 Laptop 6 GB (Ryzen 7 6800H), RTX 2070 8 GB (i7-9700K e i7-11700K) e RX 6600 8 GB (Ryzen 5 PRO 4650G) | 5/40 | não medido | 46 e 48/52 |

* Só na A100, no llama.cpp, com `--reasoning-budget 22500`. Sem esse limite, as respostas foram cortadas em 30.000 tokens.

As máquinas com o processador indicado têm 32 GB de RAM; a RTX 2070 com i7-11700K roda numa VM Linux com 8 vCPU.

O 7º lugar é um empate: o Qwen4 é melhor em programação, o Bonsai nos testes novos. O DeepSeek e o Hy4.1 tiveram limite maior por resposta (65.000 tokens), e o Muse e o Qwen4 também, mas só na RTX 3090. O Qwen4 da RTX 3090 (6/10 e 3/8) não entra na soma. Com 2 rodadas por máquina, diferença de 1 ou 2 acertos é empate.

## Ranking de velocidade

Geração em tok/s. Os dois quadros não se comparam entre si.

|  | RTX 2070 8 GB (VM Linux) | tok/s | RTX 3090 24 GB (alugada) | tok/s |
|---|---|---|---|---|
| 1 | LFM2.5 8B | 214 | Tiel Coder 35B | 238 |
| 2 | Qwen3-4B | 101 a 105 | Qwen4 35B | 213 |
| 3 | Gemma 4 E4B | 83 | Ornith 1.5 35B | 202 |
| 4 | **Qwen4 35B** | 67 a 79 | Gemma 4 E4B | 148 |
| 5 | Tiel Coder 35B | 74 a 79 | Muse Glimmer 30B, 4 bits | 118 |
| 6 | LFM2.5 24B | 65 a 70 | Muse Glimmer 30B, 5 bits | 101 |
| 7 | Ternary Bonsai PTQ1_0 | 68 | Mistral 5 Nano, 4 bits | 84 |
| 8 | Agent-Venus 35B | 63 | DeepSeek 4.1 Flash | 29 |
| 9 | Ornith 1.5 35B | 50 a 66 | Hy4.1 Flash | 28 |
| 10 | Mistral 5 Nano, 2 bits | 49 |  |  |
| 11 | Inkling 2 Mini | 44 |  |  |
| 12 | Qwen3.6 35B | 41 |  |  |
| 13 | gpt-oss-20b | 34 |  |  |

**Melhor equilíbrio em 8 GB:** Qwen4 no dia a dia e Mistral 5 Nano de 2 bits para código e problemas difíceis.

## Melhor escolha por máquina

| Grupo | Máquina | Uso geral | Alternativa | Evidência |
|---|---|---|---|---|
| Próprias | Notebook RTX 3060 6 GB | **Tiel Coder** (PolyStrata) | Qwen4 (llama.cpp); Gemma 4 E4B para respostas rápidas | Longa 22/22 a 56–58 tok/s; Qwen4 21/22 a 32–36 |
| Próprias | Notebook Ryzen 3700U, sem placa dedicada | **Gemma 4 E4B** com raciocínio (llama.cpp) | LFM2.5-24B, mais rápido | Só a v1: Gemma 15/16 a ~6 tok/s, abaixo do mínimo de 9; LFM2.5 14/16 a 11,2 |
| Próprias | RTX 2070 8 GB, i3 e 16 GB | **Qwen4** (llama.cpp) | Inkling 2 Mini (PolyStrata) | Longa 24/24 a 25–29 tok/s; Inkling 23/24 a 37 |
| Próprias | RTX 2070 8 GB, i7 e 32 GB | **Qwen4** (PolyStrata) | Ternary Bonsai PTQ1_0 (PrismML) para tarefas difíceis; Tiel Coder ou Ornith (PolyStrata) | Bonsai 51/52 e 9/10 nos testes novos, 48 tok/s. Com decisor: longa 24/24 a 74 tok/s; Tiel e Ornith 22/24 a 77 e 73 |
| Próprias | RTX 2070 8 GB, VM Linux | **Qwen4** (PolyStrata, com o arquivo no SSD) | Para tarefas difíceis: Mistral 5 Nano de 2 bits ou Ternary Bonsai PTQ1_0. Mais rápidos: Tiel Coder ou Ornith (PolyStrata) | Nano 49/52, 10/10 nos testes novos, 48,5 tok/s. Bonsai 50/52, 8/10, 67,8 tok/s. Qwen4: longa 24/24 a 67–79 tok/s; Tiel e Ornith somam 50/52. Com decisor e 128K: Qwen4 a 70–74. Duas conversas: Tiel, 71 a 86 somados |
| Próprias | RX 6600 8 GB | **Qwen4** (PolyStrata) | Tiel Coder, o mais rápido | Longa 24/24 a 31–43 tok/s; Tiel 23/24 a 42–57 |
| Colab | Tesla T4 15 GB | **Ternary Bonsai 2.5 27B PTQ1_0** | Gemma 4 E4B, mais rápida | 50/52 a 38,2 tok/s; Gemma 48/52 a 49,5 |
| Colab | NVIDIA L4 24 GB | **Nemotron 3.5 Lightning 30B** | Gemma 4 31B, maior nota, porém lenta | 50/52 a 73,8 tok/s; Gemma 51/52 a 13,3 |
| Colab | NVIDIA A100 80 GB | **NemoChonk Nano 95B** | Ornith 1.5 122B ou Qwen3.8 Flash Next | 52/52 a 92,3 tok/s; os outros dois, 51/52 |
| Hostinger | RTX 5090 32 GB | **Qwen4 NVFP4** (Basalt) | gpt-oss-20b | Longa 23/24 a ~900 tok/s; gpt-oss 22/24 a ~350 |
| Hostinger | RTX PRO 6000 96 GB | **gpt-oss-120b** ou Qwen4 Q8_0 | – | Longa 21/24 e 22/24; v1 16/16 e 13/16 |
| Alugadas | 6 GB: GTX 1660 Super, RTX 2060 e RTX 3060 Laptop | **Tiel Coder ou Ornith** (PolyStrata) | Gemma 4 E4B | 47 a 82 tok/s; Gemma 63 a 77 |
| Alugadas | 8 GB: RTX 2070 e 5060 | RTX 5060: **Qwen4** (Basalt) | Tiel Coder (PolyStrata) | 127 tok/s e longa 24/24; Tiel 116 na 5060 e 57 na 2070 |
| Alugadas | 10 e 12 GB: RTX 3080, 3060 e 5070 | **Qwen4** ou Tiel Coder (PolyStrata) | RTX 5070: Qwen4 no Basalt | Qwen4 102 a 147 tok/s; Tiel 82 a 213 |
| Alugadas | 16 GB: RTX 4060 Ti, 5060 Ti, 5070 Ti e 5080 | **Tiel Coder** (PolyStrata) | RTX 5060 Ti, 5070 Ti e 5080: Qwen4 no Basalt, 202 a 484 tok/s, conforme a máquina. Pela nota: Muse-Glimmer, no Basalt nas RTX 50 e no llama.cpp com rascunho na 4060 Ti | Tiel 151 a 343 tok/s; Qwen4 107 a 212; Muse 52/52 a 111–208 e, na 4060 Ti, 51/52 a 63 |
| Alugadas | 24 GB: RTX 3090, 4090 e PRO 4000 | **Qwen4** (PolyStrata; Basalt na PRO 4000) | Tiel Coder (PolyStrata) | Qwen4 188 a 277 tok/s, 321 no Basalt; Tiel 237 a 328; Muse 51–52/52 a 101–141 (na 4090, a Q4 com rascunho faz 141), com 10/10 nos testes novos em 4 bits na 4090 e na PRO 4000 |
| Alugadas | 8 a 24 GB com 64 GB de RAM: RTX 3070 Ti, 3060, 5070 Ti e 3090 | **Mistral 5 Nano 95B** em 4 bits (PolyStrata), para tarefas difíceis | Os modelos menores das linhas acima, bem mais rápidos | 37, 43, 71 e 84 tok/s; na RTX 3090, 52/52 e 9/10 nos testes novos |
| Alugadas | 24 GB com 96 GB de RAM livres ou mais: RTX 3090 | **DeepSeek 4.1 Flash** IQ1_S (Strata), para tarefas difíceis | Hy4.1 Flash IQ2_CH | 18/18 nos testes novos e de programação e 52/52 nas baterias, 29 a 36 tok/s, até 1M de contexto; Hy4.1 15/18 |
| Alugadas | Tesla P40 24 GB e V100 32 GB | **Ornith** (só llama.cpp) | Tiel Coder | P40: 33 tok/s, em máquina provavelmente com o clock travado; V100: 127 |

A velocidade das placas alugadas usa perguntas comuns; a das outras máquinas é a registrada durante as baterias. Compare com cuidado entre os dois grupos.

## Índice

| Máquina ou tema | Onde |
|---|---|
| Placas alugadas e duplas de placas | [placas-alugadas/README.md](placas-alugadas/README.md) |
| RTX 3060 Laptop 6 GB (Ryzen 7 6800H, Windows) | [rtx3060-laptop/README.md](rtx3060-laptop/README.md) |
| RTX 2070 8 GB (i3-8100 e i7-9700K, Debian) | [rtx2070-debian13/README.md](rtx2070-debian13/README.md) |
| RTX 2070 8 GB (i7-11700K, VM Linux) | [rtx2070-vm-linux/README.md](rtx2070-vm-linux/README.md) |
| RX 6600 8 GB (Ryzen 5 PRO 4650G, Windows) | [rx6600-windows/README.md](rx6600-windows/README.md) |
| Notebook Ryzen 7 3700U, sem placa dedicada | [notebook-ryzen-3700u/README.md](notebook-ryzen-3700u/README.md) |
| Tesla T4 (Colab) | [t4-colab/README.md](t4-colab/README.md) |
| NVIDIA L4 (Colab) | [l4-colab/README.md](l4-colab/README.md) |
| NVIDIA A100 80 GB (Colab) | [a100-80gb-colab/README.md](a100-80gb-colab/README.md) |
| RTX 5090 (Hostinger) | [rtx5090-hostinger/resumo.md](rtx5090-hostinger/resumo.md) |
| RTX PRO 6000 (Hostinger) | [rtxpro6000-hostinger/resumo.md](rtxpro6000-hostinger/resumo.md) |
| RTX 4090 (Hostinger) | [rtx4090-hostinger/resumo.md](rtx4090-hostinger/resumo.md) |
| A100 (Hostinger) | [a100-hostinger/resumo.md](a100-hostinger/resumo.md) |
| Testes de programação, todas as máquinas | [PROGRAMACAO.md](PROGRAMACAO.md) |
| 5 testes novos, todas as máquinas | [testes-novos-locais/README.md](testes-novos-locais/README.md) |
| Referência na nuvem | [nuvem-referencia/README.md](nuvem-referencia/README.md) |
| Primeiro relatório, só da RX 6600 (26/11/2026) | [relatorio.md](../relatorio.md) |

### Comparações entre placas

- [Todas as placas](placas-alugadas/COMPARACAO-DAS-PLACAS.md)
- [Muse Glimmer em 13 placas](placas-alugadas/COMPARACAO-MUSE-GLIMMER.md)
- [Mistral 5 Nano em 4 bits](placas-alugadas/COMPARACAO-NANO-Q4.md)
- [Qwen4 e Mistral 5 Nano juntos](placas-alugadas/COMPARACAO-PAR-QWEN4-NANO.md)
- [Duas placas contra uma RTX 3090](placas-alugadas/COMPARACAO-DUAS-PLACAS-VS-3090.md)
- [Basalt em duas placas contra uma RTX 5090](placas-alugadas/COMPARACAO-BASALT-DUAS-PLACAS.md)
- [PC com Ryzen 9 e duas RTX 5080](placas-alugadas/COMPARACAO-PC-RYZEN9-2X5080.md)
- [Revisor no launcher 0.46.1](placas-alugadas/COMPARACAO-RTX5060TI-LAUNCHER-0461.md)
- [Revisor no launcher 0.47.1](placas-alugadas/COMPARACAO-RTX5060TI-LAUNCHER-0471.md)

Os arquivos JSON soltos nesta pasta e em `combinacoes/`, `nuvem/` e `motor-lmstudio/` são da primeira rodada, na RX 6600, descrita em [relatorio.md](../relatorio.md).

## Máquinas e motores

| Máquina | Placa | Processador e RAM | Sistema | Motores |
|---|---|---|---|---|
| RX 6600 | AMD RX 6600, 8 GB | Ryzen 5 PRO 4650G, 32 GB | Windows 11 | llama.cpp Vulkan e ROCm; PolyStrata poly.15 e poly.16 (HIP) |
| Notebook Ryzen 3700U | Vega 10 integrada, sem placa dedicada | Ryzen 7 3700U, 17,9 GB | Windows 11 | llama.cpp b13435 (Vulkan) |
| Notebook | RTX 3060 Laptop, 6 GB | Ryzen 7 6800H, 31 GB | Windows 11 | llama.cpp b13023 (CUDA); PolyStrata poly.16 |
| RTX 2070 · i3 | RTX 2070, 8 GB | i3-8100, 16 GB | Debian 13 | llama.cpp b13023; PolyStrata poly.15 e poly.16 |
| RTX 2070 · i7 | A mesma placa | i7-9700K, 32 GB | Debian 13 | llama.cpp b13023; PolyStrata poly.16 e poly.17; Magnitude 0.3.51 |
| RTX 2070 · VM | RTX 2070, 8 GB, passada direto para a VM | 8 vCPU de um i7-11700K, 32 GB | Ubuntu 24.04 (VM) | llama.cpp b13591; PolyStrata poly.17 e poly.18; Strata 0.2.41; Magnitude 0.3.52 |
| Tesla T4 | T4, 15 GB | 2 vCPU, 12,7 GB | Google Colab | llama.cpp b13591 |
| NVIDIA L4 | L4, 24 GB (22,5 úteis) | 12 vCPU, 53 GB | Google Colab | llama.cpp b13591; Magnitude 0.3.51 |
| NVIDIA A100 | A100, 80 GB | 12 vCPU, 167 GB | Google Colab | llama.cpp b13591 |
| RTX 5090 | RTX 5090, 32 GB | 2 vCPU, 59 GiB | Ubuntu 24.04 (Hostinger) | Basalt 0.10.0, PolyStrata, llama.cpp b13559 |
| RTX PRO 6000 | RTX PRO 6000 Blackwell, 96 GB | 32 núcleos, 64 GiB | Ubuntu 24.04 (Hostinger) | Basalt 0.10.0, llama.cpp |
| A100 · Hostinger | A100, 80 GB | 2 vCPU, 64 GB | Ubuntu 24.04 (Hostinger) | Magnitude 0.3.51, llama.cpp b13559 |
| RTX 4090 · Hostinger | RTX 4090, 24 GB, dividida no tempo | 2 vCPU, 64 GB | Ubuntu 24.04 (Hostinger) | llama.cpp b13559 |
| RTX 5090 · Hostinger | RTX 5090, 32 GB, dividida no tempo | 2 núcleos, 64 GB | Linux (Hostinger) | llama.cpp b13591, Basalt 0.11.0, PolyStrata poly.18 |

### Placas alugadas no Vast.ai

| Placa | Processador | RAM (GB) | Limite de energia | PCIe | Observação |
|---|---|---|---|---|---|
| GTX 1660 Super 6 GB | Intel Xeon E5-2630 v4 @ 2.20GHz | 30 | 125 W | gen 3 x16 | disco livre 25 GB; disco grava a 359 MB/s: não parece NVMe, e o Qwen4 perde velocidade |
| RTX 2060 6 GB | Intel Xeon E5-2673 v3 @ 2.40GHz | 21 | 130 W | gen 3 x16 | disco livre 61 GB |
| RTX 3060 Laptop 6 GB | AMD Ryzen 7 5800H with Radeon Graphics | 60 | 115 W | gen 3 x8 | disco livre 25 GB |
| RTX 2070 8 GB | Intel Core i7-7700K @ 4.20GHz | 21 | 215 W | gen 3 x8 | disco livre 83 GB; 4 núcleos |
| RTX 5060 8 GB | AMD Ryzen 5 3600 | 30 | 145 W | gen 4 x8 | Sem ressalva |
| RTX 3080 10 GB | 11th Gen Intel Core i5-11400F @ 2.60GHz | 30 | 320 W | gen 4 x8 | Sem ressalva |
| RTX 3060 12 GB | AMD Ryzen 5 3600 | 30 | 170 W | gen 3 x16 | Sem ressalva |
| RTX 5070 12 GB | AMD Ryzen 7 3700X | 30 | 250 W | gen 4 x16 | Sem ressalva |
| RTX 4060 Ti 16 GB | AMD Ryzen 5 3600 | 60 | 150 W | gen 4 x8 | Sem ressalva |
| RTX 5060 Ti 16 GB | AMD Ryzen 5 7500F | 59 | 180 W | gen 4 x8 | disco livre 58 GB |
| RTX 5070 Ti 16 GB | AMD Ryzen 9 7945HX with Radeon Graphics | 28 | 300 W | gen 5 x16 | Sem ressalva |
| RTX 5080 16 GB | AMD Ryzen Threadripper 9960X 24-Cores | 60 | 360 W | gen 5 x16 | Sem ressalva |
| RTX PRO 4000 24 GB | AMD EPYC 7R13 | 30 | 135 W | gen 4 x16 | Sem ressalva |
| RTX 3090 24 GB | AMD EPYC 7742 | 45 | 350 W | gen 3 x16 | Sem ressalva |
| RTX 4090 24 GB | AMD Ryzen 5 7500F | 30 | 500 W | gen 4 x16 | Sem ressalva |
| Tesla P40 24 GB | Intel Xeon Gold 6146 @ 3.20GHz | 121 | 250 W | gen 3 x16 | Sem ressalva |
| Tesla V100 32 GB | Intel Xeon Gold 6130 @ 2.10GHz | 181 | 300 W | gen 3 x16 | Sem ressalva |
| RTX 3090 24 GB (Magnitude) | AMD Ryzen Threadripper 3960X | 171 | 320 W | gen 4 x16 | Sem ressalva |

As placas testadas com o Basalt rodaram em outras máquinas, menos a RTX 5070. A RTX 5080 do Basalt repetiu o PolyStrata na mesma máquina.

### Termos usados

- **tok/s:** tokens por segundo. "Geração" é a escrita da resposta; "leitura" é o processamento do texto enviado.
- **Contexto (32K, 128K):** quantos tokens o modelo mantém em memória, somando pergunta e resposta.
- **MoE:** modelo que ativa só parte dos especialistas a cada palavra. Por isso um de 35B roda em placa pequena, com o resto na RAM.
- **KV q8_0, q4_0, f16:** compressão do cache de contexto. Quanto menor, menos memória da placa (VRAM).
- **MTP e DFlash:** técnicas que tentam adivinhar os próximos tokens para gerar mais rápido.
- **Revisor e decisor:** modelos auxiliares do launcher. O revisor confere e refaz a resposta; o decisor classifica o pedido.
- **Revisada:** nota que soma as respostas certas recusadas pelo corretor automático.

## O que cada teste mede

| Teste | Perguntas | O que responde | Limites |
|---|---|---|---|
| **v1** | 19: 16 automáticas e 3 manuais | O modelo dá conta do básico em português? | 3.000 tokens; 180 s por pergunta |
| **v2 curta** | 12 automáticas | Triagem em poucos minutos | 3.000 tokens; 180 s |
| **v2 longa** | 27 com 16K e 24K: 24 automáticas e 3 manuais | Raciocínio em etapas, código difícil, ferramentas em sequência e leitura longa | 6.000 tokens; 300 s |
| **3 códigos** | 3 códigos escondidos por janela | O contexto funciona quando está cheio? | Geração mínima de 9 tok/s |
| **Imagens** | 10 casos: 71 campos limpos e 102 gastos | O modelo lê romaneio e nota de transporte sem inventar? | Correção campo a campo |
| **5 testes novos** | 5 perguntas difíceis, 2 rodadas | Até onde vai o raciocínio longo? | Primeira rodada: 12.000 tokens e 300 s. Limite novo: 30.000 tokens e 900 s |
| **Velocidade** | Perguntas comuns, texto previsível e leitura | Qual ajuste rende mais na placa? | – |
| **Sessões simultâneas** | 1 a 64 pedidos ao mesmo tempo | Quantas pessoas a máquina atende? | – |

**Total de 52:** soma v1 (16), v2 curta (12) e v2 longa (24). As 12 da curta também estão na longa, então o total serve para ordenar modelos, não é o número de perguntas distintas.

**Velocidade mínima:** abaixo de 9 tok/s o modelo é considerado inutilizável, e a bateria é interrompida.

Os enunciados e gabaritos dos 5 testes novos e dos 4 de programação não são publicados; aqui estão só as notas. Para repetir as baterias, siga [GUIA-NOVA-MAQUINA.md](../GUIA-NOVA-MAQUINA.md) e [LIMITES.md](../LIMITES.md).

## Limites destes resultados

- **Uma rodada por modelo, na maioria.** A mesma configuração pode variar 1 ou 2 pontos de uma rodada para outra.
- **O corretor da v1 recusa algumas respostas certas:** grafia em português, erro comum citado na explicação e outro número na conta. As notas revisadas corrigem isso; os arquivos JSON guardam a nota automática.
- **Quantizações e motores diferentes entre máquinas.** A diferença de nota entre duas placas não é só da placa.
- **Velocidades de origens diferentes.** Nas alugadas, a referência é a de perguntas comuns. Nas outras máquinas, é a mediana das baterias ou uma medição à parte.
- **Cada placa alugada estava em outro computador.** Os modelos de 35B também usam RAM e processador, então a velocidade deles é aproximada para um PC comum.
- **RTX 3060 12 GB alugada:** chegou a 89 °C e perdeu velocidade. **RTX 3080:** o Tiel ficou abaixo da RTX 3060, sem explicação; ela estava em PCIe x8.
- **Clock travado pelo dono da máquina:** a RTX 4090 do Muse Q2 e da Gemma 4 31B ficou em 2.040 MHz, então pode render um pouco mais; as notas não mudam. O Muse Q5 na RTX 4090 e o Muse na Tesla P40 foram refeitos em 25/12 em máquinas normais, e valem os números novos: na P40, a Q5 passou de 11,4 para 21,4 tok/s. A P40 dos outros modelos não gravou o clock e não foi refeita, então provavelmente estava travada. A RTX 4090 do Qwen4, Tiel, Ornith, Gemma E4B e Nemotron rodou livre, a 2.784 MHz em média.
- **RTX 4060 Ti:** houve quedas do Qwen4 no llama.cpp, só naquela máquina. A causa não foi provada.
- **RTX 2070 com i7:** o PC reiniciou sozinho durante os testes, com causa ainda não confirmada. Parte das rodadas foi feita antes de uma atualização de BIOS que acelerou a placa.
- **VM Linux:** parte dos testes rodou com a placa limitada a 125 ou 150 W e o processador limitado por temperatura.
- **RTX 3090 limitada a 200 W:** descartada, não entra em nenhuma tabela.
- **O teste dos 3 códigos mostra que o modelo acha informação** no texto cheio, não que raciocina bem sobre ele inteiro.
- **Não medido:** o Qwen4 no Basalt em duas RTX 5070 Ti, a leitura de imagem com a janela cheia no Mistral 5 Nano e o launcher a partir da versão 0.50.0.
