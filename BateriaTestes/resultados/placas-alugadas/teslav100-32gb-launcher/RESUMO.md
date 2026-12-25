# Tesla V100-SXM2-32GB (32768 MiB)

Intel(R) Xeon(R) Gold 6130 CPU @ 2.10GHz, 15 núcleos, 180.7 GB de RAM, PCIe gen 3 x16 (máx x16), driver 580.178.04, limite 300.00 W. Tempo de máquina: 40 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 109 | 6850.6 | 4136 | 1.6 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira (vencedor) | 111.9 | 3161.6 | 13488 | 2.3 | sim |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | placa-inteira (vencedor) | 124.8 | 3216.3 | 16786 | 1.8 | sim |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit (vencedor) | 82.8 | 2297.2 | 19998 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache23589-ncmoe38 | 66.4 | 1739.7 | 19666 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe8 | 76.5 | 1825.3 | 19016 | 2.0 | aproximado: usa RAM e processador |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 142.1 | 3029.6 | 19898 | 1.9 | sim |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 97.1 tok/s) | passa (3/3, 86 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 102.5 tok/s) | passa (3/3, 94.9 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 113.3 tok/s) | passa (3/3, 103.5 tok/s) | passa (3/3, 88.7 tok/s) |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 75.8 tok/s) | passa (3/3, 70.4 tok/s) | – |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Ornith-1.5-35B-A3B-I-Compact: 1 = 125.8 tok/s cada, 126.3 somados; 2 = 48.1 tok/s cada, 96.2 somados; 4 = 58.3 tok/s cada, 176 somados
