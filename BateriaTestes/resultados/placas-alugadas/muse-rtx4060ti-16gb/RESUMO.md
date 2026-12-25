# NVIDIA GeForce RTX 4060 Ti (16380 MiB)

AMD Ryzen 5 5600 6-Core Processor, 11 núcleos, 30.0 GB de RAM, PCIe gen 4 x8 (máx x8), driver 580.178.04, limite 165.00 W. Tempo de máquina: 93 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 33 | 1004.5 | 7886 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 71.4 | 983.0 | 10586 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 76.5 | 982.1 | 10588 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 17.2 | 994.4 | 15120 | 1.3 | sim |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | strata-0.2.42 | sem-rascunho (vencedor) | 16.7 | 762.5 | 15290 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 60.9 tok/s) | passa (3/3, 56 tok/s) | passa (3/3, 57.1 tok/s) |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | 12/12 | passa (3/3, 16.8 tok/s) | passa (3/3, 16.5 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | – | passa (3/3, 27.5 tok/s) | passa (3/3, 23.2 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 64.5 tok/s cada, 64.7 somados; 2 = 31.3 tok/s cada, 61.9 somados; 4 = 31.2 tok/s cada, 108 somados

v1/Muse-Glimmer-1.5-30B-UD-Q4_K_XL: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-UD-Q4_K_XL: 24/24, falhas: nenhuma
