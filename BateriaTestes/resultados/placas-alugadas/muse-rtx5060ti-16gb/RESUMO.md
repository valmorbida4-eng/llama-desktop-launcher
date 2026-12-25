# NVIDIA GeForce RTX 5060 Ti (16311 MiB)

AMD EPYC 7502 32-Core Processor, 64 núcleos, 85.4 GB de RAM, PCIe gen 4 x8 (máx x16), driver 615.71.10, limite 180.00 W. Tempo de máquina: 135 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 42.5 | 1085.5 | 7827 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 76.5 | 1058.4 | 10545 | 2.3 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 76.8 | 1058.7 | 10547 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 25.3 | 1067.3 | 15061 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | magnitude-0.3.51 | rascunho-auto (vencedor) | 123.8 | 627.5 | 12009 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | magnitude-0.3.51 | sem-rascunho | 30.9 | 652.6 | 8649 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | strata-0.2.42 | sem-rascunho (vencedor) | 25 | 1594.2 | 15171 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+mag | magnitude-0.3.51 | sem-rascunho (vencedor) | 23.7 | 963.5 | 15683 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec0 | 42 | 1300.3 | 8591 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec16 (vencedor) | 138.6 | 1276.3 | 10709 | 1.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt-0.11.0 | spec0 (vencedor) | 32.7 | 1294.9 | 13079 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt | spec16 | não rodou: saiu com código 1: [server] error: modelo-local did not load: --max-context 28672 needs 2245 MiB, 1590 MiB available; lower --max-context | | | | |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 9/12 INVESTIGAR | passa (3/3, 71.3 tok/s) | passa (3/3, 66.1 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | 12/12 | passa (3/3, 24 tok/s) | passa (3/3, 24.3 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | 12/12 | passa (3/3, 128.1 tok/s) | passa (3/3, 136.8 tok/s) | passa (3/3, 123.5 tok/s) |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | 12/12 | passa (3/3, 31.2 tok/s) | passa (3/3, 30.7 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | 11/12 | passa (3/3, 96.6 tok/s) | passa (3/3, 81.4 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | 12/12 | passa (3/3, 49 tok/s) | passa (3/3, 24.4 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+mag | 12/12 | passa (3/3, 23.1 tok/s) | passa (3/3, 22.5 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-STQ-2.00bpw: 1 = 120.1 tok/s cada, 120.6 somados; 2 = 52.4 tok/s cada, 101.5 somados; 4 = 37.1 tok/s cada, 98.2 somados

Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 72.4 tok/s cada, 72.7 somados; 2 = 35.7 tok/s cada, 70.6 somados; 4 = 36.4 tok/s cada, 125.3 somados

v1/Muse-Glimmer-1.5-30B-STQ-2.00bpw: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-STQ-2.00bpw: 24/24, falhas: nenhuma
