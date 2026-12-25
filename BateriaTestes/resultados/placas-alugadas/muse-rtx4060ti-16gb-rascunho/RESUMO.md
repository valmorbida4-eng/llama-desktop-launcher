# NVIDIA GeForce RTX 4060 Ti (16380 MiB)

Intel(R) Core(TM) i7-6700 CPU @ 3.40GHz, 8 núcleos, 45.1 GB de RAM, PCIe gen 3 x8 (máx x8), driver 595.99.02, limite 165.00 W. Tempo de máquina: 55 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | llamacpp-b13591 | placa-inteira | 28.8 | 964.1 | 9278 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | llamacpp-b13591 | dflash-n3 (vencedor) | 74.3 | 946.3 | 11978 | 2.3 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | llamacpp-b13591 | dflash-n7 | 94.8 | 945.1 | 11982 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | llamacpp-b13591 | placa-inteira | 22.9 | 971.6 | 11620 | 1.6 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | llamacpp-b13591 | dflash-n3 | 67.4 | 951.7 | 14318 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | llamacpp-b13591 | dflash-n7 (vencedor) | 101.3 | 952.7 | 14324 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata | strata-0.2.42 | rascunho-auto (vencedor) | 147.3 | 1173.9 | 15340 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | strata-0.2.42 | rascunho-auto (vencedor) | 167.3 | 807.7 | 15272 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | 12/12 | passa (3/3, 62 tok/s) | passa (3/3, 60.5 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | 12/12 | passa (3/3, 68.2 tok/s) | passa (3/3, 71.9 tok/s) | passa (3/3, 66.9 tok/s) |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata | – | passa (3/3, 67.6 tok/s) | passa (3/3, 66.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | – | passa (3/3, 74.8 tok/s) | passa (3/3, 81.1 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S: 1 = 105.7 tok/s cada, 106.1 somados; 2 = 47.4 tok/s cada, 94.1 somados; 4 = 44.4 tok/s cada, 141.5 somados
