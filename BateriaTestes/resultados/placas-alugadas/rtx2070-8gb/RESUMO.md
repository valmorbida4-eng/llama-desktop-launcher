# NVIDIA GeForce RTX 2070 (8192 MiB)

Intel(R) Core(TM) i7-7700K CPU @ 4.20GHz, 4 núcleos, 21.2 GB de RAM, PCIe gen 3 x8 (máx x16), driver 595.112.07, limite 215.00 W. Tempo de máquina: 38 min.

Alerta: RAM 21.2 GB: o roteiro pede 32
Alerta: disco livre 83 GB: o roteiro pede 120
Alerta: 4 núcleos: o roteiro pede 8

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 83 | 3681.6 | 3898 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache3100-ncmoe38 | 43.8 | 387.0 | 6004 | 2.1 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t4 (vencedor) | 77.3 | 652.8 | 7562 | 7.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe38 | 49.6 | 230.5 | 5994 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t4 (vencedor) | 53.2 | 543.8 | 7658 | 3.5 | aproximado: usa RAM e processador |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | pool-t4 (vencedor) | 44.4 | 528.2 | 7544 | 6.1 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 69.1 tok/s) | passa (3/3, 58.6 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 34.2 tok/s) | passa (3/3, 31.8 tok/s) | passa (3/3, 18.3 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 25.7 tok/s) | passa (3/3, 20.8 tok/s) | – |
| Inkling-2-Mini-IQ3_S | 11/12 | – | – | – |


Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 54.1 tok/s cada, 54.3 somados; 2 = 18.2 tok/s cada, 30.5 somados; 4 = 15.7 tok/s cada, 21.1 somados
