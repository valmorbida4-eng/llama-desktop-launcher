# Tesla P40 (24576 MiB)

Intel(R) Xeon(R) Gold 6146 CPU @ 3.20GHz, 11 núcleos, 120.6 GB de RAM, PCIe gen 3 x16 (máx x16), driver 580.126.09, limite 250.00 W. Tempo de máquina: 102 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 27.7 | 788.1 | 3939 | 1.4 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira (vencedor) | 28 | 487.2 | 13303 | 1.9 | sim |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | placa-inteira (vencedor) | 31.9 | 483.6 | 16601 | 1.7 | sim |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit (vencedor) | 23 | 385.0 | 19793 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache16626-ncmoe38 | 19.9 | 339.3 | 19435 | 2.1 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe8 | 20.7 | 359.5 | 18791 | 1.8 | aproximado: usa RAM e processador |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 39.4 | 556.2 | 19679 | 1.9 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 24.1 tok/s) | passa (3/3, 21.3 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 23.6 tok/s) | passa (3/3, 20.1 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 26.3 tok/s) | passa (3/3, 21.8 tok/s) | passa (3/3, 16.4 tok/s) |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 19.3 tok/s) | passa (3/3, 16.3 tok/s) | – |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | 10/12 INVESTIGAR | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Ornith-1.5-35B-A3B-I-Compact: 1 = 32.1 tok/s cada, 32.2 somados; 2 = 13.5 tok/s cada, 27.1 somados; 4 = 13.6 tok/s cada, 36.5 somados
