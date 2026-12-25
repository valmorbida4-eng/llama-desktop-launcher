# NVIDIA GeForce RTX 5070 (12227 MiB)

AMD Ryzen 7 3700X 8-Core Processor, 15 núcleos, 30.0 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.99.02, limite 250.00 W. Tempo de máquina: 49 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 126.2 | 10902.3 | 3955 | 1.2 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 98.3 | 1671.1 | 10591 | 2.1 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache6529-ncmoe38 | 108.3 | 1623.3 | 9577 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache3100-ncmoe30 | 102.1 | 1347.7 | 8243 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 234.7 | 4087.7 | 11527 | 4.1 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 84.3 | 1010.8 | 10645 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache6529-ncmoe38 | 105.1 | 1076.7 | 9567 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe30 | 95.1 | 1050.2 | 9083 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 181.7 | 3715.9 | 11531 | 7.7 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 57.8 | 724.4 | 10659 | 2.4 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache6129-ncmoe38 | 84 | 762.5 | 9811 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe30 | 79.2 | 773.9 | 9707 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 236.8 | 2593.1 | 11507 | 11.0 | aproximado: usa RAM e processador |
| gemma-4-12B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 75.1 | 2571.0 | 8029 | 3.5 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 108.9 tok/s) | passa (3/3, 92.3 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 171.6 tok/s) | passa (3/3, 158.6 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 119.1 tok/s) | passa (3/3, 108.6 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 130.8 tok/s) | passa (3/3, 134.7 tok/s) | passa (3/3, 112.7 tok/s) |
| gemma-4-12B-it-qat-UD-Q4_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Qwen4-35B-A3B-UD-IQ4_XS: 1 = 193.6 tok/s cada, 194.4 somados; 2 = 59.9 tok/s cada, 110.3 somados; 4 = 38.1 tok/s cada, 84.6 somados
