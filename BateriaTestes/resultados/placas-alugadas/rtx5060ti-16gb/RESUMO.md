# NVIDIA GeForce RTX 5060 Ti (16311 MiB)

AMD Ryzen 5 7500F 6-Core Processor, 11 núcleos, 58.8 GB de RAM, PCIe gen 4 x8 (máx x16), driver 595.91.07, limite 180.00 W. Tempo de máquina: 40 min.

Alerta: disco livre 58 GB: o roteiro pede 120

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 98.3 | 8474.1 | 3894 | 1.5 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 113.4 | 3724.4 | 13318 | 2.0 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 235.1 | 4085.5 | 15052 | 1.0 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 103.3 | 1920.7 | 14842 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache10001-ncmoe38 | 95.1 | 1392.6 | 12976 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe22 | 92.8 | 1142.8 | 11658 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 156.5 | 3199.4 | 15612 | 3.6 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 58.7 | 837.4 | 14758 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache9601-ncmoe38 | 75 | 904.8 | 13224 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe22 | 76.2 | 825.8 | 12972 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 220.7 | 2121.0 | 15574 | 6.9 | aproximado: usa RAM e processador |
| gpt-oss-20b-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 140.8 | 6606.0 | 11858 | 0.9 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 82.9 tok/s) | passa (3/3, 70.6 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 181.6 tok/s) | passa (3/3, 156.6 tok/s) | passa (3/3, 113 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 125.1 tok/s) | passa (3/3, 112.1 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 124.9 tok/s) | passa (3/3, 166.7 tok/s) | – |
| gpt-oss-20b-Q4_K_M | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 228.5 tok/s cada, 229.4 somados; 2 = 78.2 tok/s cada, 144.2 somados; 4 = 56.2 tok/s cada, 113.6 somados

v1/gpt-oss-20b-Q4_K_M: 15/16, falhas: mat-juros

v2-longa/gpt-oss-20b-Q4_K_M: 18/24, falhas: c-logica-ordem, l-logica-grade, l-codigo-expr, l-contexto-8k, x-contexto-16k, x-contexto-24k
