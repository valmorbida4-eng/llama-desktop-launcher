# NVIDIA GeForce RTX 5070 Ti (16303 MiB)

Intel(R) Xeon(R) CPU E5-2680 v4 @ 2.40GHz, 26 núcleos, 60.1 GB de RAM, PCIe gen 3 x16 (máx x16), driver 595.91.07, limite 300.00 W. Tempo de máquina: 46 min.

Alerta: 965 MiB da placa já ocupados por outro processo

| Modelo | Motor | Ajuste | tok/s | Leitura | VRAM MiB | RAM própria GB | Vale para PC com a mesma placa? |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | placa-inteira | 72.7 | 2093.1 | 8882 | 1.5 | sim |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n3 (vencedor) | 140.2 | 2029.5 | 11598 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | llamacpp-b13591 | dflash-n7 | 130.5 | 2021.6 | 11598 | 2.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llama | placa-inteira | não rodou: saiu com código 1: 0.03.365.537 E cmn  common_init_: failed to create context with model '/workspace/testes/modelos/Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf' / 0.03 | | | | |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llama | placa-kv-q8 | não rodou: saiu com código 1: 0.03.244.395 E cmn  common_init_: failed to create context with model '/workspace/testes/modelos/Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf' / 0.03 | | | | |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec0 | 78.2 | 2578.0 | 9632 | 0.8 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | spec16 (vencedor) | 242.8 | 2529.0 | 11756 | 1.1 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt-0.11.0 | spec0 (vencedor) | 61.5 | 2564.1 | 14120 | 0.8 | aproximado: usa RAM e processador |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | basalt | spec16 | não rodou: saiu com código 1: [server] error: modelo-local did not load: --max-context 28672 needs 2247 MiB, 449 MiB available; lower --max-context | | | | |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | strata | sem-rascunho | não rodou: Falha: strata não abriu: The engine stopped while it was loading the model (exit code 1): FAIL cudaMalloc(&p, bytes) (line 1197): out of memory. The card or mem | | | | |

| Modelo | v2 curta | 32K | 64K | 128K |
|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-GSQ-RCO-7460M | 9/12 INVESTIGAR | passa (3/3, 120.4 tok/s) | passa (3/3, 111.1 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | – | – | – | – |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | 12/12 | passa (3/3, 232.8 tok/s) | passa (3/3, 247.3 tok/s) | passa (3/3, 233.7 tok/s) |
| Muse-Glimmer-1.5-30B-STQ-3.50bpw | 12/12 | passa (3/3, 58.7 tok/s) | passa (3/3, 57.6 tok/s) | – |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL+strata | – | – | – | – |


Sessões simultâneas, Muse-Glimmer-1.5-30B-STQ-2.00bpw: 1 = 227.7 tok/s cada, 228.6 somados; 2 = 96.7 tok/s cada, 180.5 somados; 4 = 81.5 tok/s cada, 171.2 somados

Sessões simultâneas, Muse-Glimmer-1.5-30B-GSQ-RCO-7460M: 1 = 119.5 tok/s cada, 120 somados; 2 = 55.4 tok/s cada, 109.9 somados; 4 = 62.2 tok/s cada, 198.2 somados
