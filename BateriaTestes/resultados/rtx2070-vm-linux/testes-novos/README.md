# 5 testes novos na RTX 2070 (VM Linux, 8 vCPU de um i7-11700K, 32 GB)

23 e 24/12/2026. 18 configurações, 5 testes, 2 rodadas: 180 respostas. Modelos sozinhos, contexto de 28672, placa a 165 W e frequência do processador limitada pela temperatura.

Só nota 100 é acerto. "cortado" é resposta que chegou a 12.000 tokens sem concluir; "tempo" é a que passou de 300 s. As duas não são resposta errada.

| Configuração | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao` | `l-agenda` | tok/s | Tempo mediano |
|---|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-PolyStrata | PolyStrata poly.17 | 5/10 | ✓ / ✓ | 93 / ✓ | 82 / 74 | ✓ / ✓ | 6 / 10 | 85,5 | 53 s |
| Ornith-1.5-35B-A3B-I-Compact-PolyStrata | PolyStrata poly.17 | 5/10 | ✓ / ✓ | ✓ / 80 | 8 / 23 | ✓ / ✓ | 6 / 4 | 64,1 | 152 s |
| Inkling-2-Mini-IQ3_S-PolyStrata | PolyStrata poly.17 | 5/10 | ✓ / ✓ | 80 / ✓ | 9 / 0 | ✓ / ✓ | 21 / 4 | 43,9 | 209 s |
| flint-v1.1-UD-Q3_K_XL-PolyStrata | PolyStrata poly.17 | 4/10 | ✓ / ✓ | 80 / 80 | 1 / 1 | ✓ / ✓ | 12 / 4 | 58,2 | 159 s |
| Qwen4-35B-A3B-UD-IQ4_XS-llamacpp | llama.cpp b13591 | 4/10 | ✓ / ✓ | ✓ / 80 | cortado / cortado | 88 / ✓ | cortado / cortado | 50,8 | 89 s |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS-PolyStrata | PolyStrata poly.17 | 3/10 | ✓ / ✓ | ✓ / 23 | 40 / 0 | 88 / 88 | 10 / 4 | 68,9 | 135 s |
| Inkling-2-Mini-IQ3_S-llamacpp | llama.cpp b13591 | 3/10 | ✓ / ✓ | tempo / tempo | tempo / tempo | tempo / ✓ | tempo / tempo | 18,4 | 300 s |
| Ornith-1.5-35B-A3B-I-Compact-llamacpp | llama.cpp b13591 | 2/10 | ✓ / 88 | cortado / cortado | cortado / cortado | ✓ / 88 | cortado / cortado | 60,9 | 193 s |
| Qwen3-4B-Q4_K_M-llamacpp | llama.cpp b13591 | 1/10 | 38 / 13 | 0 / ✓ | cortado / cortado | 50 / 60 | cortado / cortado | 81,3 | 134 s |
| gemma-4-E4B-it-Q4_K_M-llamacpp | llama.cpp b13591 | 1/10 | 50 / ✓ | 23 / 65 | 0 / 0 | 78 / 75 | 10 / 4 | 77,8 | 65 s |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS-llamacpp | llama.cpp b13591 | 1/10 | ✓ / 63 | cortado / cortado | cortado / cortado | cortado / cortado | cortado / cortado | 53,0 | 227 s |
| flint-v1.1-UD-Q3_K_XL-llamacpp | llama.cpp b13591 | 1/10 | ✓ / cortado | cortado / cortado | cortado / cortado | tempo / tempo | cortado / cortado | 42,9 | 282 s |
| gemma-4-26B-q4_0-llamacpp | llama.cpp b13591 | 1/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / ✓ | tempo / tempo | 35,0 | 300 s |
| LFM2.5-8B-A1B-Q4_K_M-llamacpp | llama.cpp b13591 | 0/10 | 13 / 13 | 0 / 0 | cortado / cortado | 40 / 23 | cortado / cortado | 202,2 | 49 s |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M-llamacpp | llama.cpp b13591 | 0/10 | 0 / 0 | 23 / 23 | 2 / 1 | 35 / 28 | 4 / 10 | 68,9 | 3 s |
| Jan-Nano-2x4B-Q4_K_M-llamacpp | llama.cpp b13591 | 0/10 | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 33 | 14 / 14 | 63,3 | 4 s |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K-llamacpp | llama.cpp b13591 | 0/10 | 13 / 25 | 23 / 23 | 1 / 1 | 28 / 35 | 0 / 0 | 50,1 | 5 s |
| Ternary-Bonsai-2.5-27B-Q2_0-llamacpp | llama.cpp b13591 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 13,9 | 300 s |

| Teste | Respostas certas |
|---|---|
| `l-razao` | 18 de 36 |
| `l-deps-semver` | 6 de 36 |
| `l-mcdc` | 0 de 36 |
| `l-conciliacao-regras` | 12 de 36 |
| `l-agenda` | 0 de 36 |

## Observações

- **Os motores não têm as mesmas regras.** O PolyStrata limita o raciocínio a 75% do máximo de tokens (9.000 aqui) e obriga o modelo a responder. O llama.cpp rodou sem `--reasoning-budget`, e o modelo pode pensar até ser cortado.
- **Gemma 26B, Bonsai e Inkling 2 no llama.cpp:** quase tudo acabou por tempo. A nota mede mais a lentidão nesta placa que a capacidade.
- **Qwen4:** rodou de uma cópia no SSD, idêntica ao original. Uma primeira tentativa no llama.cpp, lendo do HD a 18 tok/s, foi interrompida após 2 respostas e refeita; aqui estão só as válidas.
- **Com 2 rodadas, diferença de 1 ou 2 acertos é empate.** Na outra máquina com RTX 2070 (`../../rtx2070-debian13/i7-32gb/testes-novos/`), com outros ajustes, o Ornith e o Inkling 2 no PolyStrata fizeram 3/10.
- **Muse-Glimmer 1.5 30B** ficou de fora: abaixo de 9 tok/s nesta placa.

## Ajustes

| Configuração | Arquivo | Argumentos |
|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-PolyStrata | Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf | `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6` |
| Ornith-1.5-35B-A3B-I-Compact-PolyStrata | Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf | `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6` |
| Inkling-2-Mini-IQ3_S-PolyStrata | Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf | `--vram-pool --vram-reserve-mib 256 --threads 8` |
| flint-v1.1-UD-Q3_K_XL-PolyStrata | flint-v1.1-UD-Q3_K_XL.gguf | `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6` |
| Qwen4-35B-A3B-UD-IQ4_XS-llamacpp | Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf | `-c 28672 -fit on -fa on -ncmoe 38 --moe-cache-mib 2700 --moe-cache-cpu-share 0.95 -ub 512 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS-PolyStrata | Tiel-Coder-35B-A3B-MTP-UD-IQ3_XXS.gguf | `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6` |
| Inkling-2-Mini-IQ3_S-llamacpp | Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf | `-c 28672 -fit on -fa on -ctk q8_0 -ctv q8_0 -t 4 -tb 4` |
| Ornith-1.5-35B-A3B-I-Compact-llamacpp | Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf | `-c 28672 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| Qwen3-4B-Q4_K_M-llamacpp | Qwen3-4B-Q4_K_M.gguf | `-c 28672 -fit off -ngl 99 -fa on` |
| gemma-4-E4B-it-Q4_K_M-llamacpp | gemma-4-E4B-it-Q4_K_M.gguf | `-c 28672 -fit off -ngl 99 -fa on -ub 1024` |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS-llamacpp | Tiel-Coder-35B-A3B-MTP-UD-IQ3_XXS.gguf | `-c 28672 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| flint-v1.1-UD-Q3_K_XL-llamacpp | flint-v1.1-UD-Q3_K_XL.gguf | `-c 28672 -fit on -fa on -ncmoe 47 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| gemma-4-26B-q4_0-llamacpp | gemma-4-26B_q4_0-it.gguf | `-c 28672 -fit on -fa on -ub 768 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| LFM2.5-8B-A1B-Q4_K_M-llamacpp | LFM2.5-8B-A1B-Q4_K_M.gguf | `-c 28672 -fit off -ngl 99 -fa on -ub 1024` |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M-llamacpp | Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf | `-c 28672 -fit off -ngl 99 -fa on` |
| Jan-Nano-2x4B-Q4_K_M-llamacpp | Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M.gguf | `-c 28672 -fit off -ngl 99 -fa on -ctk q8_0 -ctv q8_0` |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K-llamacpp | Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf | `-c 28672 -fit on -fa on -ncmoe 24 -ub 768 -ctk q4_0 -ctv q4_0 -t 4 -tb 4` |
| Ternary-Bonsai-2.5-27B-Q2_0-llamacpp | Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf | `-c 28672 -fit on -fa on -ctk q8_0 -ctv q8_0 -fitt 300 -t 4 -tb 4` |

Notas uma a uma em `notas.csv`. Este registro não traz enunciados, respostas nem gabaritos.
