# NVIDIA GeForce RTX 3080 (10240 MiB)

Intel(R) Xeon(R) CPU E5-2620 v4 @ 2.10GHz, 15 núcleos, 42.6 GB de RAM, PCIe gen 3 x8 (máx x16), driver 615.71.09, limite 340.00 W. Tempo de máquina: 57 min.

Alerta: disco grava a 215 MB/s: não parece NVMe, e o Qwen4 perde velocidade

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira (vencedor) | 52.9 | 1346.7 | 7725 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llama | dflash-n3 | não rodou: medida de sessões sem resultado | | | | |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llama | dflash-n7 | não rodou: medida de sessões sem resultado | | | | |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | llamacpp-b13591 | placa-inteira (vencedor) | 50.1 | 1284.1 | 9141 | 1.6 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata | strata-0.2.42 | rascunho-auto (vencedor) | 45.3 | 878.0 | 9237 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata | strata-0.2.42 | sem-rascunho | 46 | 879.0 | 9237 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 50.5 tok/s) | passa (3/3, 49.4 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS | 12/12 | passa (3/3, 49 tok/s) | passa (3/3, 47.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata | – | passa (3/3, 97.3 tok/s) | passa (3/3, 86.4 tok/s) | passa (3/3, 85.3 tok/s) |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS+strata: 1 = 15.1 tok/s cada, 15.1 somados; 2 = 28 tok/s cada, 55.7 somados; 4 = 21.2 tok/s cada, 50.3 somados

v1/Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS: 16/16, falhas: nenhuma

Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 52.3 tok/s cada, 52.5 somados; 2 = 23.7 tok/s cada, 47.5 somados; 4 = 30.1 tok/s cada, 117.9 somados

v2-longa/Muse-Glimmer-1.5-30B-GSQ-RCO-IQ2_XS: 23/24, falhas: l-instr-restricoes
