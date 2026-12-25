# NVIDIA GeForce RTX 5070 (12227 MiB)

AMD Ryzen 7 3700X 8-Core Processor, 15 núcleos, 30.0 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.99.02, limite 250.00 W. Tempo de máquina: 13 min.

Alerta: RAM 30.0 GB: o roteiro pede 32

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-STQ-2.750bpw | basalt-0.11.0 | padrao (vencedor) | 292.8 | 5630.4 | 11145 | 13.7 | aproximado: usa RAM e processador |
| Qwen4-35B-A3B-STQ-2.750bpw | basalt-0.11.0 | mtp | 249.6 | 5510.1 | 11119 | 13.5 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Qwen4-35B-A3B-STQ-2.750bpw | 12/12 | passa (3/3, 148.4 tok/s) | passa (3/3, 179.2 tok/s) | passa (3/3, 163.5 tok/s) |


Sessões simultâneas, Qwen4-35B-A3B-STQ-2.750bpw: 1 = 240.3 tok/s cada, 241.3 somados; 2 = 112.7 tok/s cada, 219.3 somados; 4 = 110.8 tok/s cada, 438.5 somados

v1/Qwen4-35B-A3B-STQ-2.750bpw: 14/16, falhas: mat-problema, formato-json

v2-longa/Qwen4-35B-A3B-STQ-2.750bpw: 23/24, falhas: l-codigo-expr
