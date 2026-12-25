# NVIDIA GeForce RTX 4090 (24564 MiB)

AMD Ryzen 5 7500F 6-Core Processor, 11 núcleos, 29.7 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.99.02, limite 500.00 W. Tempo de máquina: 28 min.

Alerta: RAM 29.7 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 186.7 | 22311.1 | 4168 | 1.5 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 215.2 | 10164.2 | 13586 | 2.0 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 389.2 | 11165.9 | 15350 | 1.1 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | placa-inteira | 238.7 | 11037.0 | 16884 | 1.7 | sim |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 323.2 | 10677.9 | 18942 | 1.0 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 155.6 | 7017.0 | 20068 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache16616-ncmoe38 | 129.1 | 4369.2 | 19736 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe8 | 148.7 | 5489.6 | 19088 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 392.2 | 9907.3 | 22272 | 1.2 | aproximado: usa RAM e processador |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 228.6 | 12026.0 | 19980 | 1.8 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 158.6 tok/s) | passa (3/3, 135.7 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 11/12 | passa (3/3, 330.6 tok/s) | passa (3/3, 300 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 245.4 tok/s) | passa (3/3, 225.7 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 295.5 tok/s) | passa (3/3, 284.2 tok/s) | passa (3/3, 285.1 tok/s) |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Qwen4-35B-A3B-UD-IQ4_XS: 1 = 366.4 tok/s cada, 367.8 somados; 2 = 126.8 tok/s cada, 234.4 somados; 4 = 87.2 tok/s cada, 207 somados
