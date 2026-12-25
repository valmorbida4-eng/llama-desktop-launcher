# NVIDIA GeForce RTX 3090 (24576 MiB)

Intel(R) Xeon(R) CPU E5-2630 v4 @ 2.20GHz, 19 núcleos, 30.0 GB de RAM, PCIe gen 3 x16 (máx x16), driver 595.91.07, limite 350.00 W. Tempo de máquina: 48 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 53.9 | 1477.6 | 7972 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 107.7 | 1433.2 | 10670 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 105.3 | 1422.4 | 10672 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 36.3 | 1344.5 | 20586 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 | 106.4 | 1305.4 | 23300 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 (vencedor) | 176.6 | 1313.8 | 23300 | 2.1 | aproximado: usa RAM e processador |
| gemma-4-31B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 39.3 | 1072.4 | 21024 | 8.7 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 244.6 | 936.7 | 22466 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 85.3 tok/s) | passa (3/3, 78.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 128.9 tok/s) | passa (3/3, 111.8 tok/s) | passa (3/3, 33.9 tok/s) |
| gemma-4-31B-it-qat-UD-Q4_K_XL | 12/12 | passa (3/3, 34.9 tok/s) | passa (3/3, 31.9 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | passa (3/3, 132.4 tok/s) | passa (3/3, 141.1 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 1 = 178.9 tok/s cada, 179.6 somados; 2 = 84.1 tok/s cada, 166.6 somados; 4 = 82.9 tok/s cada, 242.2 somados

v1/Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-UD-Q5_K_XL: 23/24, falhas: l-instr-restricoes
