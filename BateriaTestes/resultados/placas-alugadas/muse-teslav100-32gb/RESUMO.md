# Tesla V100-SXM2-32GB (32768 MiB)

Intel(R) Xeon(R) Gold 6130 CPU @ 2.10GHz, 15 núcleos, 180.7 GB de RAM, PCIe gen 3 x16 (máx x16), driver 580.159.03, limite 250.00 W. Tempo de máquina: 70 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 39.9 | 852.6 | 8304 | 1.7 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 73.9 | 822.6 | 11446 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 71.9 | 824.5 | 11448 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-Q8_0 | llamacpp-b13591 | placa-inteira | 25.2 | 1004.6 | 28390 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-Q8_0 | llamacpp-b13591 | dflash-n3 (vencedor) | 72.2 | 1022.6 | 31540 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-Q8_0 | llamacpp-b13591 | dflash-n7 | 96.7 | 999.7 | 31540 | 2.0 | aproximado: usa RAM e processador |
| gemma-4-31B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 34 | 656.3 | 21328 | 9.3 | sim |
| Muse-Glimmer-1.5-30B-Q8_0+strata | strata-0.2.42 | rascunho-auto (vencedor) | 129 | 392.7 | 30062 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 65.7 tok/s) | passa (3/3, 62.1 tok/s) | passa (3/3, 63.5 tok/s) |
| Muse-Glimmer-1.5-30B-Q8_0 | 12/12 | passa (3/3, 57.6 tok/s) | passa (3/3, 60 tok/s) | – |
| gemma-4-31B-it-qat-UD-Q4_K_XL | 12/12 | passa (3/3, 30.2 tok/s) | passa (3/3, 27.7 tok/s) | – |
| Muse-Glimmer-1.5-30B-Q8_0+strata | – | passa (3/3, 48.4 tok/s) | passa (3/3, 59.2 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 69.7 tok/s cada, 69.9 somados; 2 = 34.2 tok/s cada, 68.7 somados; 4 = 29.5 tok/s cada, 99.4 somados

v1/Muse-Glimmer-1.5-30B-Q8_0: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-Q8_0: 24/24, falhas: nenhuma
