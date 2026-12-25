# NVIDIA GeForce RTX 3060 Laptop GPU (6144 MiB)

AMD Ryzen 7 5800H with Radeon Graphics, 15 núcleos, 59.7 GB de RAM, PCIe gen 3 x8 (máx x16), driver 615.71.09, limite [N/A] W. Tempo de máquina: 102 min.

Alerta: disco livre 25 GB: o roteiro pede 120

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit (vencedor) | 73.7 | 4544.6 | 3673 | 1.2 | aproximado: usa RAM e processador |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit-kvq8 | 69.6 | 4329.0 | 3535 | 1.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 47.2 | 366.3 | 4865 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache1200-ncmoe38 | 53.5 | 429.6 | 4127 | 1.9 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 104.6 | 1077.5 | 5653 | 9.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 49.9 | 287.7 | 4797 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache1200-ncmoe38 | 54.7 | 340.9 | 4117 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 75.2 | 903.0 | 5663 | 13.4 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | fit | 6.9 | 359.5 | 4855 | 1.7 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | fit-kvq8 (vencedor) | 7.2 | 368.3 | 4847 | 1.2 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 62 tok/s) | passa (3/3, 52.7 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 63.5 tok/s) | passa (3/3, 60.8 tok/s) | passa (3/3, 49.4 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 57.8 tok/s) | passa (3/3, 55.1 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | – | – | – | – |


Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 90.8 tok/s cada, 91.2 somados; 2 = 27.2 tok/s cada, 47.4 somados; 4 = 21.6 tok/s cada, 32.6 somados
