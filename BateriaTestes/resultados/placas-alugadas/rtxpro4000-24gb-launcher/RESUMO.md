# NVIDIA RTX PRO 4000 Blackwell (24467 MiB)

AMD EPYC 7R13 48-Core Processor, 15 núcleos, 30.0 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.91.07, limite 135.00 W. Tempo de máquina: 26 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 121.4 | 10295.4 | 3980 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 146 | 4498.7 | 13402 | 2.0 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 262.3 | 4990.2 | 15102 | 1.0 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | placa-inteira | 160.3 | 4990.2 | 16700 | 1.8 | sim |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 213.3 | 5196.5 | 18730 | 1.0 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 113.4 | 3441.5 | 19868 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache16533-ncmoe38 | 93.3 | 2495.9 | 19528 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe8 | 103 | 2881.0 | 18876 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 290 | 5097.5 | 22048 | 1.1 | aproximado: usa RAM e processador |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 152.4 | 5243.2 | 19798 | 1.8 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 102.5 tok/s) | passa (3/3, 88.8 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 206.4 tok/s) | passa (3/3, 189.5 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 158.7 tok/s) | passa (3/3, 141.2 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 183.2 tok/s) | passa (3/3, 221.8 tok/s) | passa (3/3, 199.7 tok/s) |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Qwen4-35B-A3B-UD-IQ4_XS: 1 = 276 tok/s cada, 277.1 somados; 2 = 82.6 tok/s cada, 155.9 somados; 4 = 59.3 tok/s cada, 130.6 somados
