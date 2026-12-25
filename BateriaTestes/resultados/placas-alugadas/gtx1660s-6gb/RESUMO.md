# NVIDIA GeForce GTX 1660 SUPER (6144 MiB)

Intel(R) Xeon(R) CPU E5-2630 v4 @ 2.20GHz, 9 núcleos, 30.1 GB de RAM, PCIe gen 3 x16 (máx x16), driver 620.73.04, limite 125.00 W. Tempo de máquina: 125 min.

Alerta: RAM 30.1 GB: o roteiro pede 32
Alerta: disco livre 25 GB: o roteiro pede 120
Alerta: disco grava a 359 MB/s: não parece NVMe, e o Qwen4 perde velocidade

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit (vencedor) | 58.2 | 373.2 | 3716 | 1.5 | aproximado: usa RAM e processador |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | fit-kvq8 | 55.7 | 370.4 | 3576 | 0.8 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | fit | 25 | 169.1 | 4728 | 2.2 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | cache1200-ncmoe38 | 26.6 | 180.1 | 4072 | 2.0 | aproximado: usa RAM e processador |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 50 | 66.4 | 5522 | 9.8 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | fit | 27.9 | 149.6 | 4744 | 1.9 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | cache1200-ncmoe38 | 36 | 169.7 | 4064 | 1.7 | aproximado: usa RAM e processador |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | pool-t8 (vencedor) | 52.7 | 66.5 | 5566 | 13.5 | aproximado: usa RAM e processador |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | 12/12 | passa (3/3, 43.5 tok/s) | passa (3/3, 33.6 tok/s) | – |
| Ornith-1.5-35B-A3B-I-Compact | 12/12 | passa (3/3, 21.5 tok/s) | passa (3/3, 17.2 tok/s) | – |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 11/12 | passa (3/3, 23.6 tok/s) | passa (3/3, 18.2 tok/s) | – |


Sessões simultâneas, Ornith-1.5-35B-A3B-I-Compact: 1 = 46.5 tok/s cada, 46.7 somados; 2 = 11.4 tok/s cada, 10 somados; 4 = 11.6 tok/s cada, 4.3 somados
