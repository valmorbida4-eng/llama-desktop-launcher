# 5 testes novos na RTX 2070 (Debian 13, i7-9700K, 32 GB)

23 e 24/12/2026. 17 configurações, 5 testes, 2 rodadas: 170 respostas. Modelos sozinhos, sem revisor nem decisor. CPU limitada a 70 W e placa a 125 W.

Só nota 100 é acerto. "cortado" é resposta que passou de 12.000 tokens; "tempo" é a que passou de 300 s. As duas não são resposta errada.

**Aviso de 27/12/2026:** o 3/10 do Inkling 2 no PolyStrata poly.17 tem o raciocínio cortado pelo servidor (cerca de 2.200 tokens por resposta). Sem o corte, ele faz 6/10 no nível padrão: veja [inkling-niveis](../inkling-niveis/README.md).

| Configuração | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao` | `l-agenda` | tok/s | Tempo mediano |
|---|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 | llama.cpp b13023 | 5/10 | ✓ / ✓ | ✓ / ✓ | cortado / cortado | ✓ / 85 | cortado / cortado | 44,9 | 127 s |
| Qwen4-35B-A3B-UD-IQ4_XS-LoRA-128K | llama.cpp b13023 | 4/10 | ✓ / ✓ | 65 / ✓ | tempo / tempo | 93 / ✓ | tempo / tempo | 35 | 236 s |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-PolyStrata-poly17 | PolyStrata poly.17 | 3/10 | ✓ / 75 | 15 / 72 | 45 / 13 | ✓ / ✓ | 6 / 4 | 74,6 | 124 s |
| Ornith-1.5-35B-A3B-I-Compact-64K-PolyStrata-poly17 | PolyStrata poly.17 | 3/10 | ✓ / 75 | 15 / ✓ | 46 / 0 | ✓ / 83 | 2 / 2 | 68,9 | 146 s |
| gemma-4-E4B-it-Q4_K_M-32K-f16 | llama.cpp b13023 | 3/10 | 75 / ✓ | 0 / ✓ | 10 / 0 | 78 / ✓ | 18 / 16 | 68,5 | 76 s |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly17 | PolyStrata poly.17 | 3/10 (com corte; 6/10 sem) | ✓ / ✓ | 65 / 15 | 1 / 15 | ✓ / 78 | 2 / 2 | 40,9 | 58 s |
| Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas | llama.cpp b13023 | 2/10 | ✓ / 75 | cortado / cortado | cortado / cortado | cortado / ✓ | cortado / cortado | 52,4 | 229 s |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas | llama.cpp b13023 | 2/10 | ✓ / ✓ | cortado / 80 | cortado / cortado | cortado / cortado | cortado / cortado | 50,6 | 239 s |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly16 | PolyStrata poly.16 | 2/10 | ✓ / ✓ | 23 / 57 | 0 / 18 | 90 / 83 | 14 / 0 | 41 | 58 s |
| LFM2.5-8B-A1B-Q4_K_M-32K-f16 | llama.cpp b13023 | 0/10 | 0 / 25 | 0 / 0 | cortado / cortado | 45 / 18 | cortado / cortado | 177,9 | 57 s |
| Qwen3-4B-Q4_K_M-sozinho-32K-f16 | llama.cpp b13023 | 0/10 | 0 / 0 | 0 / 0 | 1 / 11 | 0 / 18 | 2 / 2 | 84,4 | 15 s |
| Qwen2.5-Coder-7B-Q4_K_M-sozinho-32K-f16 | llama.cpp b13023 | 0/10 | 0 / 0 | 0 / 0 | 8 / 1 | 28 / 23 | 10 / 10 | 58,5 | 4 s |
| Jan-Nano-2x4B-Q4_K_M-sozinho-16K-f16 | llama.cpp b13023 | 0/10 | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 0 | 14 / 14 | 57,1 | 4 s |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K-64K | llama.cpp b13023 | 0/10 | 13 / 13 | 23 / 23 | 1 / 0 | 25 / 23 | 0 / 0 | 34,6 | 7 s |
| gemma-4-26B-q4_0-32K-fit-q4 | llama.cpp b13023 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 31,8 | 300 s |
| Inkling-2-Mini-IQ3_S-llamacpp-16K-fit | llama.cpp b13023 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 11,7 | 300 s |
| Ternary-Bonsai-2.5-27B-Q2_0-32K-fit-q4 | llama.cpp b13023 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 10,2 | 300 s |

| Teste | Respostas certas |
|---|---|
| `l-razao` | 14 de 34 |
| `l-deps-semver` | 5 de 34 |
| `l-mcdc` | 0 de 34 |
| `l-conciliacao-regras` | 8 de 34 |
| `l-agenda` | 0 de 34 |

## Observações
- O PolyStrata limita o raciocínio, então sempre responde, mas erra mais. No llama.cpp o modelo pensa até ser cortado. Comparar os motores com cuidado.
- 7 respostas (Qwen4, Ornith e Tiel no llama.cpp) foram refeitas, porque o servidor tinha parado por defeito do executor. Aqui estão só as válidas.
- O PC reiniciou sozinho uma vez durante a rodada. Nenhuma resposta gravada se perdeu; ver `../estabilidade-23dez.md`.
- Limites diferentes da rodada na nuvem (`../../../nuvem-referencia/`), que deu 900 s por resposta.
- Com 2 rodadas, diferença de 1 ou 2 acertos é empate.

## Repetição com limite maior
Em 24/12/2026, as respostas cortadas ou acima do tempo foram repetidas com até 900 s e 30.000 tokens, e contexto mínimo de 40K. No PolyStrata entraram as que saíram erradas com o raciocínio cortado em uns 9 mil tokens; na repetição ele foi até uns 22 mil. Foram 58 repetições e 12 acertos. CPU limitada a 70 W e a 75% da velocidade; placa a 125 W.

| Configuração | Motor | Certas na repetição | Total | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao` | `l-agenda` | tok/s | Tempo mediano |
|---|---|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 | llama.cpp b13023 | 1 de 4 | 5/10 → 6/10 | — | — | cortado / cortado | — | ✓ / cortado | 40,3 | 748 s |
| Ornith-1.5-35B-A3B-I-Compact-64K-PolyStrata-poly17 | PolyStrata poly.17 | 2 de 6 | 3/10 → 5/10 | — | ✓ / · | 0 / 59 | · / ✓ | 6 / 6 | 65,3 | 351 s |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas | llama.cpp b13023 | 3 de 7 | 2/10 → 5/10 | — | ✓ / · | cortado / cortado | ✓ / ✓ | cortado / cortado | 44,7 | 673 s |
| Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas | llama.cpp b13023 | 2 de 7 | 2/10 → 4/10 | — | 80 / ✓ | cortado / cortado | ✓ / · | cortado / cortado | 47,3 | 637 s |
| Qwen4-35B-A3B-UD-IQ4_XS-LoRA-128K | llama.cpp b13023 | 0 de 4 | 4/10 → 4/10 | — | — | tempo / cortado | — | cortado / cortado | 33,7 | 892 s |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-PolyStrata-poly17 | PolyStrata poly.17 | 0 de 6 | 3/10 → 3/10 | — | 15 / 80 | 0 / 0 | — | 0 / 4 | 72,7 | 328 s |
| gemma-4-26B-q4_0-32K-fit-q4 | llama.cpp b13023 | 2 de 10 | 0/10 → 2/10 | tempo / tempo | tempo / tempo | tempo / tempo | ✓ / ✓ | tempo / tempo | 30,3 | 900 s |
| Ternary-Bonsai-2.5-27B-Q2_0-32K-fit-q4 | llama.cpp b13023 | 2 de 10 | 0/10 → 2/10 | ✓ / ✓ | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 9,6 | 900 s |
| LFM2.5-8B-A1B-Q4_K_M-32K-f16 | llama.cpp b13023 | 0 de 4 | 0/10 → 0/10 | — | — | cortado / 0 | — | cortado / cortado | 167 | 180 s |

"·" ou "—": não precisou repetir. O total soma os acertos da tabela principal com os da repetição, então não é comparável com quem só rodou o limite menor.

| Teste | Certas no limite menor | Certas na repetição |
|---|---|---|
| `l-razao` | 14 | 2 |
| `l-deps-semver` | 5 | 3 |
| `l-mcdc` | 0 | 0 |
| `l-conciliacao-regras` | 8 | 6 |
| `l-agenda` | 0 | 1 |

- As 10 repetições do Inkling 2 no llama.cpp foram puladas: com 40K de contexto ele ficou em 7,6 tok/s, abaixo do mínimo de 9.
- Ajustes usados na repetição, quando diferentes ou explícitos:

| Configuração | Argumentos |
|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 | `--moe-cache-mib 2700` |
| Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas | `-c 65536 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0` |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas | `-c 65536 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0` |
| LFM2.5-8B-A1B-Q4_K_M-32K-f16 | `-c 40960 -fit off -ngl 99 -fa on -ub 1024` |
| gemma-4-26B-q4_0-32K-fit-q4 | `-c 40960 -fit on -fa on -ub 768 -ctk q4_0 -ctv q4_0` |
| Ternary-Bonsai-2.5-27B-Q2_0-32K-fit-q4 | `-c 40960 -fit on -fa on -ctk q4_0 -ctv q4_0` |

Notas uma a uma em `notas-limite-maior.csv`.

## Ajustes
| Configuração | Arquivo ou origem | Argumentos |
|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 | combinação do launcher: Qwen4 sozinho (2 sessões × 64K, cache de especialistas) | `--moe-cache-mib 2700` |
| Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas | Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf | `-c 65536 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0` |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas | Tiel-Coder-35B-A3B-MTP-UD-IQ3_XXS.gguf | `-c 65536 -fit on -fa on -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0` |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly16 | pasta `ajustes/` | — |
| Ornith-1.5-35B-A3B-I-Compact-64K-PolyStrata-poly17 | pasta `ajustes/` | — |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-PolyStrata-poly17 | pasta `ajustes/` | — |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly17 | pasta `ajustes/` | — |
| gemma-4-26B-q4_0-32K-fit-q4 | gemma-4-26B_q4_0-it.gguf | `-c 32768 -fit on -fa on -ub 768 -ctk q4_0 -ctv q4_0` |
| gemma-4-E4B-it-Q4_K_M-32K-f16 | gemma-4-E4B-it-Q4_K_M.gguf | `-c 32768 -fit off -ngl 99 -fa on -ub 1024` |
| Ternary-Bonsai-2.5-27B-Q2_0-32K-fit-q4 | Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf | `-c 32768 -fit on -fa on -ctk q4_0 -ctv q4_0` |
| Qwen4-35B-A3B-UD-IQ4_XS-LoRA-128K | combinação do launcher: Qwen4 LoRA sozinho (1 sessão, 128K) | — |
| LFM2.5-8B-A1B-Q4_K_M-32K-f16 | LFM2.5-8B-A1B-Q4_K_M.gguf | `-c 32768 -fit off -ngl 99 -fa on -ub 1024` |
| Qwen3-4B-Q4_K_M-sozinho-32K-f16 | combinação do launcher: Qwen3-4B sozinho (32K, cache f16) | — |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K-64K | combinação do launcher: Qwen3-Coder-30B sozinho (64K) | — |
| Qwen2.5-Coder-7B-Q4_K_M-sozinho-32K-f16 | combinação do launcher: Qwen2.5-Coder-7B sozinho (32K, cache f16) | — |
| Jan-Nano-2x4B-Q4_K_M-sozinho-16K-f16 | combinação do launcher: Jan-Nano sozinho (16K, cache f16) | — |
| Inkling-2-Mini-IQ3_S-llamacpp-16K-fit | Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf | `-c 16384 -fit on -fa on` |

Notas uma a uma em `notas.csv`. Este registro não traz enunciados, respostas nem gabaritos.
