# NVIDIA GeForce RTX 2060 (6144 MiB)

Intel(R) Xeon(R) CPU E5-2673 v3 @ 2.40GHz, 11 núcleos, 21.2 GB de RAM, PCIe gen 3 x16 (máx x16), driver 615.71.09, limite 130.00 W. Tempo de máquina: 58 min.

Alerta: RAM 21.2 GB: o roteiro pede 32
Alerta: disco livre 61 GB: o roteiro pede 120

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit (vencedor) | 67.7 | 2975.9 | 3734 | 1.5 | aproximado: usa RAM e processador |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit-kvq8 | 64 | 2822.0 | 3594 | 0.8 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 25.6 | 299.4 | 4746 | 2.2 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache1200-ncmoe38 | 36.9 | 354.1 | 4090 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 61.6 | 592.0 | 5550 | 9.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 27.6 | 249.9 | 4762 | 2.0 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache1200-ncmoe38 | 32.7 | 296.7 | 4082 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 57.2 | 587.0 | 5556 | 13.6 | aproximado: usa RAM e processador |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 30.4 | 456.0 | 5514 | 8.2 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 56.4 tok/s) | passa (3/3, 47.4 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 26.7 tok/s) | passa (3/3, 19.8 tok/s) | passa (3/3, 14.1 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 26.3 tok/s) | passa (3/3, 21.8 tok/s) | – |
| Inkling-2-Mini-IQ3_S | 11/12 | – | – | – |


Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 57.9 tok/s cada, 58.1 somados; 2 = 18.6 tok/s cada, 31.9 somados; 4 = 13.9 tok/s cada, 20.4 somados
