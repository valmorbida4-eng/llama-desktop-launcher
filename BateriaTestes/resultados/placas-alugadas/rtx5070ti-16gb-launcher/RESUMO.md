# NVIDIA GeForce RTX 5070 Ti (16303 MiB)

AMD Ryzen 9 7945HX with Radeon Graphics, 30 núcleos, 27.9 GB de RAM, PCIe gen 5 x16 (máx x16), driver 620.73.04, limite 300.00 W. Tempo de máquina: 19 min.

Alerta: RAM 27.9 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 161.7 | 14987.4 | 3995 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 186.7 | 6664.6 | 13417 | 2.1 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 387.7 | 7585.8 | 15133 | 1.1 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 153.6 | 2965.7 | 14665 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache9994-ncmoe38 | 145.7 | 2414.1 | 13069 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe22 | 141.7 | 1929.7 | 11757 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 258.3 | 6293.2 | 15649 | 3.7 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 91.1 | 1441.7 | 14709 | 2.4 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache9594-ncmoe38 | 113 | 1627.6 | 13315 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe22 | 114.1 | 1476.3 | 13069 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 338 | 4651.9 | 15617 | 7.0 | aproximado: usa RAM e processador |
| gpt-oss-20b-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 239.9 | 11891.4 | 11959 | 0.9 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 137 tok/s) | passa (3/3, 120.2 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 295.5 tok/s) | passa (3/3, 253.9 tok/s) | passa (3/3, 194.5 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 200.3 tok/s) | passa (3/3, 190.8 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 210.2 tok/s) | passa (3/3, 255.1 tok/s) | – |
| gpt-oss-20b-Q4_K_M | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 355.6 tok/s cada, 357 somados; 2 = 125.1 tok/s cada, 231.5 somados; 4 = 88.4 tok/s cada, 190.3 somados
