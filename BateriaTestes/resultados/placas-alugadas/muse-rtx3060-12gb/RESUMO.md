# NVIDIA GeForce RTX 3060 (12288 MiB)

12th Gen Intel(R) Core(TM) i5-12400F, 11 núcleos, 29.9 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.99.02, limite 170.00 W. Tempo de máquina: 127 min.

Alerta: RAM 29.9 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 24.5 | 634.9 | 7865 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 46.4 | 628.0 | 10565 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 52.2 | 628.6 | 10567 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | llamacpp-b13591 | placa-inteira (vencedor) | 21.7 | 603.7 | 11407 | 1.6 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | strata-0.2.42 | rascunho-auto (vencedor) | 23.2 | 358.0 | 11375 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | strata-0.2.42 | sem-rascunho | 23.2 | 357.4 | 11375 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 8/12 INVESTIGAR | passa (3/3, 40.9 tok/s) | passa (3/3, 40 tok/s) | passa (3/3, 37.8 tok/s) |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | 12/12 | passa (3/3, 21.3 tok/s) | passa (3/3, 16.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | – | passa (3/3, 34.6 tok/s) | passa (3/3, 27.9 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 38.8 tok/s cada, 38.9 somados; 2 = 19.9 tok/s cada, 40 somados; 4 = 25.6 tok/s cada, 85.5 somados

v1/Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 14/16, falhas: conhecimento-br, codigo-cpf

v2-longa/Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 20/24, falhas: c-mat-conta, l-logica-grade, l-instr-restricoes, l-codigo-expr

v1/Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S: 23/24, falhas: l-codigo-expr
