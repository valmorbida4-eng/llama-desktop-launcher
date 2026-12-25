# NVIDIA RTX PRO 4000 Blackwell (24467 MiB)

AMD Ryzen Threadripper 9970X 32-Cores, 20 núcleos, 51.9 GB de RAM, PCIe gen 5 x8 (máx x16), driver 595.91.07, limite 145.00 W. Tempo de máquina: 67 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 49.5 | 1517.1 | 7922 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 100.1 | 1485.0 | 10638 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 87.8 | 1460.2 | 10638 | 2.3 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 26.1 | 1277.3 | 20540 | 1.3 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 | 86 | 1252.1 | 23260 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 (vencedor) | 153.3 | 1246.2 | 23262 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec0 | 50.9 | 1810.2 | 8672 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec16 (vencedor) | 144.8 | 1777.1 | 10782 | 1.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt-0.11.0 | spec0 | 41.7 | 1798.0 | 13160 | 0.8 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt-0.11.0 | spec16 (vencedor) | 128.6 | 1755.4 | 15284 | 1.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-NVFP4 | basalt-0.11.0 | spec0 | 39.7 | 5309.8 | 15922 | 0.8 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-NVFP4 | basalt-0.11.0 | spec16 (vencedor) | 137.3 | 5080.2 | 18114 | 1.1 | aproximado: usa RAM e processador |
| gemma-4-31B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 29.8 | 1120.3 | 20978 | 9.0 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 178.5 | 1317.4 | 22504 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 9/12 INVESTIGAR | passa (3/3, 86.2 tok/s) | passa (3/3, 79.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 115.6 tok/s) | passa (3/3, 89.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | 12/12 | passa (3/3, 152.9 tok/s) | passa (3/3, 166.2 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | 12/12 | passa (3/3, 210.4 tok/s) | passa (3/3, 175.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-NVFP4 | 12/12 | passa (3/3, 218.8 tok/s) | passa (3/3, 155.6 tok/s) | passa (3/3, 178.1 tok/s) |
| gemma-4-31B-it-qat-UD-Q4_K_XL | 12/12 | passa (3/3, 26.2 tok/s) | passa (3/3, 23.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | passa (3/3, 99.3 tok/s) | passa (3/3, 113.6 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-NVFP4: 1 = 136.9 tok/s cada, 137.5 somados; 2 = 88.8 tok/s cada, 173.5 somados; 4 = 67.8 tok/s cada, 204.1 somados

Sessões simultâneas, Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 1 = 152.4 tok/s cada, 153 somados; 2 = 71.9 tok/s cada, 144.3 somados; 4 = 77.4 tok/s cada, 233.1 somados

v1/Muse-Glimmer-1.5-30B-NVFP4: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-NVFP4: 24/24, falhas: nenhuma
