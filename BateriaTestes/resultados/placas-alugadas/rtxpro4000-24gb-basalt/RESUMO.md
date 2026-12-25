# NVIDIA RTX PRO 4000 Blackwell (24467 MiB)

AMD EPYC 7402 24-Core Processor, 7 núcleos, 98.6 GB de RAM, PCIe gen 4 x16 (máx x16), driver 610.57.04, limite 145.00 W. Tempo de máquina: 27 min.

Alerta: 7 núcleos: o roteiro pede 8

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-NVFP4 | basalt-0.11.0 | padrao (vencedor) | 349.8 | 10837.8 | 20756 | 8.5 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-STQ-4.000bpw | basalt-0.11.0 | padrao (vencedor) | 323 | 5180.3 | 21190 | 11.1 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Qwen4-35B-A3B-NVFP4 | 12/12 | passa (3/3, 458.4 tok/s) | passa (3/3, 397.8 tok/s) | passa (3/3, 384.9 tok/s) |
| Qwen4-35B-A3B-STQ-4.000bpw | 11/12 | passa (3/3, 388.8 tok/s) | passa (3/3, 285.1 tok/s) | passa (3/3, 333.2 tok/s) |


Sessões simultâneas, Qwen4-35B-A3B-NVFP4: 1 = 326.9 tok/s cada, 328.2 somados; 2 = 187.4 tok/s cada, 376.2 somados; 4 = 172.2 tok/s cada, 637.2 somados

v1/Qwen4-35B-A3B-NVFP4: 14/16, falhas: mat-juros, formato-json

v2-longa/Qwen4-35B-A3B-NVFP4: 24/24, falhas: nenhuma

Sessões simultâneas, Qwen4-35B-A3B-STQ-4.000bpw: 1 = 261.5 tok/s cada, 262.6 somados; 2 = 197.8 tok/s cada, 397.2 somados; 4 = 141.4 tok/s cada, 282.3 somados

v1/Qwen4-35B-A3B-STQ-4.000bpw: 13/16, falhas: mat-problema, logica-pegadinha, formato-json

v2-longa/Qwen4-35B-A3B-STQ-4.000bpw: 23/24, falhas: l-codigo-sql
