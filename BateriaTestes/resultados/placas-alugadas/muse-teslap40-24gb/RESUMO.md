# Tesla P40 (24576 MiB)

Intel(R) Xeon(R) Gold 6146 CPU @ 3.20GHz, 11 núcleos, 120.6 GB de RAM, PCIe gen 3 x16 (máx x16), driver 580.126.09, limite 250.00 W. Tempo de máquina: 114 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 6.3 | 119.6 | 7829 | 1.7 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 10.9 | 118.3 | 10519 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 13.2 | 118.3 | 10519 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 6.8 | 94.9 | 20451 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 (vencedor) | 15.5 | 94.0 | 23139 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 | 15.6 | 93.9 | 23139 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 6.3 | 49.3 | 22433 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | – | – | – | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 12.5 tok/s) | passa (3/3, 12.1 tok/s) | não passa (0/3, None tok/s) |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | – | – | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 1 = 15.6 tok/s cada, 15.6 somados; 2 = 7.7 tok/s cada, 15.4 somados; 4 = 6.8 tok/s cada, 20.6 somados
