# NVIDIA GeForce RTX 5070 (12227 MiB)

AMD Ryzen 5 5600 6-Core Processor, 11 núcleos, 30.0 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.99.02, limite 250.00 W. Tempo de máquina: 53 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 57.5 | 1553.9 | 7854 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 108.2 | 1515.1 | 10570 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 109.3 | 1511.7 | 10570 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | llamacpp-b13591 | placa-inteira (vencedor) | 46.9 | 1526.2 | 11422 | 1.6 | sim |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec0 (vencedor) | 57.9 | 1833.7 | 8614 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt | spec16 | não rodou: saiu com código 1: [server] error: modelo-local did not load: --max-context 28672 needs 2249 MiB, 1893 MiB available; lower --max-context | | | | |
| Muse-Glimmer-1.5-30B-STQ-2.50bpw | basalt-0.11.0 | spec0 (vencedor) | 54.5 | 1828.3 | 10112 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | magnitude-0.3.51 | rascunho-auto (vencedor) | 154.3 | 1197.8 | 10494 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | strata-0.2.42 | sem-rascunho (vencedor) | 39.9 | 1786.4 | 11182 | 0.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+mag | mag | sem-rascunho | não rodou: Falha: magnitude models context saiu com 1: That context size needs more memory than this computer can provide. | | | | |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 94.5 tok/s) | passa (3/3, 85.7 tok/s) | passa (3/3, 50.8 tok/s) |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S | 12/12 | passa (3/3, 44.5 tok/s) | passa (3/3, 36.5 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | 12/12 | passa (3/3, 52.5 tok/s) | passa (3/3, 51.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-2.50bpw | 12/12 | passa (3/3, 51.8 tok/s) | não rodou | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | – | passa (3/3, 122.5 tok/s) | passa (3/3, 120.7 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+strata | – | passa (3/3, 38.7 tok/s) | passa (3/3, 21.9 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-IQ3_S+mag | – | – | – | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 92.3 tok/s cada, 92.6 somados; 2 = 47.4 tok/s cada, 94 somados; 4 = 51.2 tok/s cada, 175.6 somados

v1/Muse-Glimmer-1.5-30B-STQ-2.50bpw: 15/16, falhas: mat-juros

v2-longa/Muse-Glimmer-1.5-30B-STQ-2.50bpw: 24/24, falhas: nenhuma
