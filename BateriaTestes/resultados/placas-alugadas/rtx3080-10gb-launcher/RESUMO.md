# NVIDIA GeForce RTX 3080 (10240 MiB)

11th Gen Intel(R) Core(TM) i5-11400F @ 2.60GHz, 11 núcleos, 29.8 GB de RAM, PCIe gen 4 x8 (máx x16), driver 615.71.09, limite 320.00 W. Tempo de máquina: 39 min.

Alerta: RAM 29.8 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 123.5 | 9447.7 | 3951 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 56.6 | 652.9 | 8653 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache4840-ncmoe38 | 89.5 | 702.4 | 7887 | 1.9 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache3100-ncmoe34 | 79.7 | 651.9 | 7195 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 189.9 | 1807.3 | 9709 | 5.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 67.6 | 365.6 | 8657 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache4840-ncmoe38 | 93.5 | 456.4 | 8657 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe34 | 91 | 480.1 | 7759 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 125.6 | 1498.3 | 9717 | 9.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 50.4 | 323.3 | 8703 | 2.4 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache4440-ncmoe38 | 73.7 | 340.0 | 8133 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe34 | 72.7 | 338.8 | 8057 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 152.3 | 1083.3 | 9709 | 12.9 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 113.1 tok/s) | passa (3/3, 97 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 97.2 tok/s) | passa (3/3, 125.1 tok/s) | passa (3/3, 82 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 84.7 tok/s) | passa (3/3, 84.3 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 92.7 tok/s) | passa (3/3, 93.5 tok/s) | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 165 tok/s cada, 165.7 somados; 2 = 43.9 tok/s cada, 76.9 somados; 4 = 36.3 tok/s cada, 53.6 somados
