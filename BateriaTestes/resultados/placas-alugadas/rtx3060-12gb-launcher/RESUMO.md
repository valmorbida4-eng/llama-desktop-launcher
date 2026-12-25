# NVIDIA GeForce RTX 3060 (12288 MiB)

AMD Ryzen 5 3600 6-Core Processor, 11 núcleos, 30.0 GB de RAM, PCIe gen 3 x16 (máx x16), driver 620.70.06, limite 170.00 W. Tempo de máquina: 67 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 75 | 4836.4 | 3819 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 62.3 | 1147.3 | 10801 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache6581-ncmoe38 | 69.1 | 1027.2 | 9501 | 1.9 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache3100-ncmoe30 | 66.8 | 905.7 | 8113 | 1.9 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 134.5 | 1502.9 | 11695 | 3.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 65.1 | 751.3 | 10839 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache6581-ncmoe38 | 77.6 | 742.4 | 9491 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe30 | 73.9 | 732.3 | 8951 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 94.2 | 1342.5 | 11719 | 7.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 44.8 | 531.7 | 10799 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache6181-ncmoe38 | 58.2 | 535.5 | 9745 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe30 | 56.7 | 543.0 | 9591 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 145.5 | 1172.2 | 11705 | 10.8 | aproximado: usa RAM e processador |
| gemma-4-12B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 41.2 | 1177.2 | 7923 | 3.7 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 64.2 tok/s) | passa (3/3, 54.5 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 100.7 tok/s) | passa (3/3, 87.3 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 65.8 tok/s) | passa (3/3, 56.9 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 87.3 tok/s) | passa (3/3, 98.1 tok/s) | passa (3/3, 83.1 tok/s) |
| gemma-4-12B-it-qat-UD-Q4_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Qwen4-35B-A3B-UD-IQ4_XS: 1 = 119 tok/s cada, 119.5 somados; 2 = 36.1 tok/s cada, 65 somados; 4 = 25.2 tok/s cada, 47.1 somados

v1/gemma-4-12B-it-qat-UD-Q4_K_XL: 16/16, falhas: nenhuma

v2-longa/gemma-4-12B-it-qat-UD-Q4_K_XL: 21/24, falhas: l-logica-grade, l-codigo-expr, x-contexto-24k
