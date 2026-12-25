# Tesla P40 (23040 MiB)

Intel(R) Xeon(R) CPU E5-2670 v3 @ 2.30GHz, 23 núcleos, 85.3 GB de RAM, PCIe gen 3 x16 (máx x16), driver 580.178.04, limite 250.00 W. Tempo de máquina: 86 min.

Alerta: disco grava a 300 MB/s: não parece NVMe, e o Qwen4 perde velocidade

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 16.1 | 320.3 | 7856 | 1.6 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 28.8 | 314.9 | 10546 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 28.2 | 316.7 | 10546 | 1.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | placa-inteira | 9.5 | 250.0 | 20262 | 1.4 | sim |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n3 (vencedor) | 29 | 246.6 | 22658 | 2.0 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | llamacpp-b13591 | dflash-n7 | 35.8 | 246.6 | 22658 | 1.9 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | strata-0.2.42 | rascunho-auto (vencedor) | 13.8 | 114.6 | 22304 | 0.0 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 9/12 INVESTIGAR | passa (3/3, 25.2 tok/s) | passa (3/3, 23 tok/s) | passa (3/3, 22.1 tok/s) |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL | 12/12 | passa (3/3, 23.7 tok/s) | passa (3/3, 22.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q5_K_XL+strata | – | – | – | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 26 tok/s cada, 26.1 somados; 2 = 14.5 tok/s cada, 28.7 somados; 4 = 14 tok/s cada, 46.9 somados
