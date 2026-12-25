# NVIDIA GeForce RTX 3090 (24576 MiB)

AMD EPYC 7742 64-Core Processor, 15 núcleos, 45.1 GB de RAM, PCIe gen 3 x16 (máx x16), driver 610.57.04, limite 350.00 W. Tempo de máquina: 30 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 144 | 10590.0 | 3992 | 1.5 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 156 | 4956.8 | 13418 | 2.0 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 307.1 | 5041.1 | 15194 | 1.0 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | placa-inteira | 177.2 | 5268.8 | 16716 | 1.6 | sim |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 225.6 | 5141.9 | 18804 | 1.0 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 121.5 | 3558.5 | 19896 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache16626-ncmoe38 | 98.8 | 2490.7 | 19564 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe8 | 112.6 | 3006.0 | 18916 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 298 | 4999.3 | 22128 | 1.2 | aproximado: usa RAM e processador |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 188.8 | 5821.0 | 19812 | 1.6 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 124 tok/s) | passa (3/3, 107.5 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 215.7 tok/s) | passa (3/3, 193.7 tok/s) | passa (3/3, 151.5 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 155.1 tok/s) | passa (3/3, 141.1 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 214.6 tok/s) | passa (3/3, 218.9 tok/s) | – |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 282.4 tok/s cada, 283.5 somados; 2 = 96.7 tok/s cada, 179.4 somados; 4 = 67.9 tok/s cada, 136.8 somados
