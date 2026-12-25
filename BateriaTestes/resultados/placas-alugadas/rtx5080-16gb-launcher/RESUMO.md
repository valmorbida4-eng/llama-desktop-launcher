# NVIDIA GeForce RTX 5080 (16303 MiB)

AMD Ryzen Threadripper 9960X 24-Cores, 11 núcleos, 60.1 GB de RAM, PCIe gen 5 x16 (máx x16), driver 595.99.02, limite 360.00 W. Tempo de máquina: 27 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 176.5 | 18336.3 | 4020 | 1.7 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 200.8 | 8117.3 | 13446 | 2.1 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 407.8 | 8866.6 | 15154 | 1.1 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 162.8 | 3604.3 | 14540 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache9994-ncmoe38 | 150.1 | 2840.2 | 13098 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe22 | 154.2 | 2258.6 | 11786 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 286.9 | 7456.3 | 15606 | 3.8 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 97.1 | 1781.8 | 14594 | 2.4 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache9594-ncmoe38 | 120.2 | 1901.0 | 13344 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe22 | 121.9 | 1829.3 | 13100 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 353.9 | 5454.7 | 15554 | 7.1 | aproximado: usa RAM e processador |
| gpt-oss-20b-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 266 | 14636.7 | 11988 | 1.0 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 149.7 tok/s) | passa (3/3, 129.3 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 298.6 tok/s) | passa (3/3, 278.6 tok/s) | passa (3/3, 204.6 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 188 tok/s) | passa (3/3, 195.9 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 238.1 tok/s) | passa (3/3, 272 tok/s) | – |
| gpt-oss-20b-Q4_K_M | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 378.9 tok/s cada, 380.4 somados; 2 = 135.3 tok/s cada, 251.7 somados; 4 = 96.3 tok/s cada, 213.1 somados
