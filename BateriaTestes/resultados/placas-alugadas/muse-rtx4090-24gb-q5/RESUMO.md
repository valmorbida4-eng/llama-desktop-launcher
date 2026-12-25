# NVIDIA GeForce RTX 4090 (24564 MiB)

AMD EPYC 7402P 24-Core Processor, 48 núcleos, 120.7 GB de RAM, PCIe gen 4 x16 (máx x16), driver 610.57.04, limite 400.00 W. Tempo de máquina: 15 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 40.9 | 2730.6 | 20729 | 1.3 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 | 122.4 | 2558.9 | 23445 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 (vencedor) | 208.7 | 2596.0 | 23447 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 313.3 | 2356.4 | 22669 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 156 tok/s) | passa (3/3, 138.7 tok/s) | passa (3/3, 37.9 tok/s) |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | passa (3/3, 181.7 tok/s) | passa (3/3, 190.9 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 1 = 198.9 tok/s cada, 199.7 somados; 2 = 98 tok/s cada, 191.1 somados; 4 = 99.2 tok/s cada, 324.5 somados
