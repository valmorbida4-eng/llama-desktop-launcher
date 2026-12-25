# NVIDIA GeForce RTX 4090 (24564 MiB)

AMD EPYC 7V12 64-Core Processor, 17 núcleos, 182.7 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.112.13, limite 450.00 W. Tempo de máquina: 30 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 85.1 | 2670.9 | 8116 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 156.8 | 2505.2 | 10818 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 166.4 | 2516.3 | 10820 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 39.9 | 2446.8 | 20730 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 | 119.9 | 2317.4 | 23446 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 (vencedor) | 201.7 | 2313.7 | 23448 | 2.0 | aproximado: usa RAM e processador |
| gemma-4-31B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 43.2 | 1489.0 | 21168 | 9.9 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 274.9 | 2116.5 | 22670 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 9/12 INVESTIGAR | passa (3/3, 138.6 tok/s) | passa (3/3, 128.9 tok/s) | passa (3/3, 129.4 tok/s) |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 151.3 tok/s) | passa (3/3, 134.2 tok/s) | – |
| gemma-4-31B-it-qat-UD-Q4_K_XL | 12/12 | passa (3/3, 38.3 tok/s) | passa (3/3, 27.2 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | passa (3/3, 157.3 tok/s) | passa (3/3, 165.5 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 146.6 tok/s cada, 147.2 somados; 2 = 67.7 tok/s cada, 136 somados; 4 = 71.2 tok/s cada, 243.6 somados
