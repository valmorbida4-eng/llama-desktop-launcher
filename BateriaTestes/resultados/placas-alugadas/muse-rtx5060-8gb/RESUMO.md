# NVIDIA GeForce RTX 5060 (8151 MiB)

Intel(R) Xeon(R) CPU E5-2683 v4 @ 2.10GHz, 10 núcleos, 49.3 GB de RAM, PCIe gen 3 x8 (máx x16), driver 580.126.09, limite 145.00 W. Tempo de máquina: 68 min.


| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | fit (vencedor) | 19.7 | 840.6 | 7455 | 1.5 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | magnitude-0.3.51 | sem-rascunho (vencedor) | 28 | 801.6 | 7653 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 10/12 INVESTIGAR | passa (3/3, 11.5 tok/s) | não passa (3/3, 4.8 tok/s) | – |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M+mag | – | passa (3/3, 27.1 tok/s) | não rodou | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 11 tok/s cada, 11 somados; 2 = 5.5 tok/s cada, 11 somados; 4 = 3.9 tok/s cada, 15.4 somados
