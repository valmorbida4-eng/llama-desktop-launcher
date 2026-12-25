# NVIDIA GeForce RTX 4060 Ti (16380 MiB)

AMD Ryzen 5 3600 6-Core Processor, 12 núcleos, 60.2 GB de RAM, PCIe gen 4 x8 (máx x8), driver 620.85.02, limite 150.00 W. Tempo de máquina: 53 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 71.3 | 7408.7 | 3836 | 1.5 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | placa-inteira | 86.7 | 3474.9 | 13262 | 2.0 | sim |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 164.1 | 3538.1 | 15060 | 1.1 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 81 | 1845.9 | 14786 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache10059-ncmoe38 | 82.4 | 1273.7 | 12984 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache3100-ncmoe22 | 81 | 1108.5 | 11604 | 1.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 116.9 | 2394.4 | 15784 | 3.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | fit | 50.1 | 880.9 | 14832 | 2.3 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache9659-ncmoe38 | 60.1 | 881.4 | 13242 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | cache2700-ncmoe22 | 60.6 | 841.4 | 12932 | 2.2 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 160 | 1661.1 | 15766 | 6.8 | aproximado: usa RAM e processador |
| gpt-oss-20b-Q4_K_M | llamacpp-b13591 | placa-inteira (vencedor) | 99.1 | 4441.3 | 11802 | 0.9 | sim |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t6 | 142.4 | 2387.0 | 15764 | 3.5 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8-kvq8 | 119.6 | 2419.0 | 15768 | 3.5 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t6-kvq8 | 118.4 | 2393.0 | 15764 | 3.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t6 | 157.5 | 1636.0 | 15582 | 7.0 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t8-kvq8 | 162.3 | 1633.0 | 15766 | 6.8 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | pool-t6-kvq8 | 160.1 | 1632.7 | 15766 | 6.8 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 58.3 tok/s) | passa (3/3, 49.1 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 12/12 | passa (3/3, 139.9 tok/s) | passa (3/3, 121.3 tok/s) | passa (3/3, 93.3 tok/s) |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 88.9 tok/s) | passa (3/3, 85.6 tok/s) | – |
| Qwen4-35B-A3B-UD-IQ4_XS | 12/12 | passa (3/3, 114.9 tok/s) | passa (3/3, 120.9 tok/s) | – |
| gpt-oss-20b-Q4_K_M | 12/12 | – | – | – |

Qwen4-35B-A3B-UD-IQ4_XS: a nota conhecida veio de um arquivo com outro nome na VM; o hash não foi comparado, então vale como aproximada.

Sessões simultâneas, Tiel-Coder-35B-A3B-UD-IQ3_XXS: 1 = 171.7 tok/s cada, 172.4 somados; 2 = 60.4 tok/s cada, 112.5 somados; 4 = 42.7 tok/s cada, 92.2 somados

v1/gpt-oss-20b-Q4_K_M: 15/16, falhas: logica-letras

v2-longa/gpt-oss-20b-Q4_K_M: 20/24, falhas: l-codigo-expr, l-contexto-8k, x-contexto-16k, x-contexto-24k
