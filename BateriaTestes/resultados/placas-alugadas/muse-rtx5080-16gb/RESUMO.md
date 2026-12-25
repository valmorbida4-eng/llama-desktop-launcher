# NVIDIA GeForce RTX 5080 (16303 MiB)

Intel(R) Xeon(R) CPU E5-2699 v3 @ 2.30GHz, 34 núcleos, 60.2 GB de RAM, PCIe gen 3 x16 (máx x16), driver 615.71.10, limite 360.00 W. Tempo de máquina: 47 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 84.8 | 2506.3 | 7968 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 149.9 | 2414.8 | 10684 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 156.6 | 2411.3 | 10686 | 2.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llamacpp-b13591 | placa-inteira (vencedor) | 50.5 | 2408.1 | 15206 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec0 | 84.7 | 2852.0 | 8712 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec16 (vencedor) | 252.6 | 2798.9 | 10848 | 1.2 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt-0.11.0 | spec0 (vencedor) | 64.2 | 2831.1 | 13200 | 0.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt | spec16 | não rodou: saiu com código 1: [server] error: modelo-local did not load: --max-context 28672 needs 2245 MiB, 1459 MiB available; lower --max-context | | | | |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | strata-0.2.42 | sem-rascunho (vencedor) | 46.9 | 3305.6 | 15292 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 135.4 tok/s) | passa (3/3, 126 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | 12/12 | passa (3/3, 46.5 tok/s) | passa (3/3, 48.3 tok/s) | – |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | 12/12 | passa (3/3, 260.1 tok/s) | passa (3/3, 275.5 tok/s) | passa (3/3, 272.1 tok/s) |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | 12/12 | passa (3/3, 61.2 tok/s) | passa (3/3, 60.1 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | – | passa (3/3, 84.3 tok/s) | passa (3/3, 26.6 tok/s) | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-STQ-2.00bpw: 1 = 242.2 tok/s cada, 243.1 somados; 2 = 104.2 tok/s cada, 191.8 somados; 4 = 83.6 tok/s cada, 212 somados

Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 149.9 tok/s cada, 150.5 somados; 2 = 69.2 tok/s cada, 138.4 somados; 4 = 67.5 tok/s cada, 240.5 somados

v1/Muse-Glimmer-1.5-30B-STQ-3.50bpw: 16/16, falhas: nenhuma

v2-longa/Muse-Glimmer-1.5-30B-STQ-3.50bpw: 24/24, falhas: nenhuma
