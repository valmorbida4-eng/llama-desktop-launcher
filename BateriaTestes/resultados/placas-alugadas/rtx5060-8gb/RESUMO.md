# NVIDIA GeForce RTX 5060 (8151 MiB)

AMD Ryzen 5 3600 6-Core Processor, 11 núcleos, 30.0 GB de RAM, PCIe gen 4 x8 (máx x8), driver 610.57.04, limite 145.00 W. Tempo de máquina: 40 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 89.9 | 6791.8 | 3884 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache3100-ncmoe38 | 64.4 | 820.8 | 6078 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 | 149.8 | 2040.1 | 7518 | 7.9 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t6 (vencedor) | 153.3 | 2074.5 | 7518 | 7.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe38 | 67.6 | 663.4 | 6068 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 | 112.4 | 1803.3 | 7508 | 11.5 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t6 (vencedor) | 113.4 | 1801.1 | 7508 | 11.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe38 | 54.9 | 480.9 | 6312 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 143.3 | 1382.2 | 7486 | 14.8 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t6 | 135.3 | 1375.8 | 7486 | 14.8 | aproximado: usa RAM e processador |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | pool-t8 | 61.1 | 1332.3 | 7496 | 6.5 | aproximado: usa RAM e processador |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | pool-t6 (vencedor) | 61.2 | 1334.9 | 7496 | 6.5 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 75.5 tok/s) | passa (3/3, 65.5 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 82.8 tok/s) | passa (3/3, 75.5 tok/s) | passa (3/3, 53.4 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 67.1 tok/s) | passa (3/3, 62.1 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 68.6 tok/s) | passa (3/3, 72.1 tok/s) | – |
| Inkling-2-Mini-IQ3_S | 11/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 120.9 tok/s cada, 121.4 somados; 2 = 40.4 tok/s cada, 67.8 somados; 4 = 27.4 tok/s cada, 50.9 somados
