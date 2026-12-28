# Os 5 testes novos nas máquinas locais e no Colab

23 a 27/12/2026. Cinco testes, 2 rodadas por modelo. Só nota 100 é acerto (✓); os números são nota parcial. **Atenção:** o PolyStrata e o Basalt encerram o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e mandam o modelo responder. No llama.cpp, o raciocínio vai até os 30.000 e, se não terminar, a resposta conta como cortada. Quase todas as respostas encerradas assim saíram erradas, então não compare os acertos entre motores diretamente. "cortado" passou do limite de tokens e "tempo", do limite de segundos: não são resposta errada.

Limite atual: 900 s e 30.000 tokens. Na A100 e nas RTX 2070 a primeira rodada usou 300 s e 12.000; as cortadas foram refeitas e vale a segunda. A coluna `limite_s` do CSV mostra o limite de cada resposta. Com 2 rodadas, diferença de 1 ou 2 acertos é empate.

A referência na nuvem está em [nuvem-referencia](../nuvem-referencia/README.md). Os enunciados e gabaritos não são publicados.

## NVIDIA A100 80 GB

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | llamacpp-b13591 | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 88 |
| NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-NVFP4 | llamacpp-b13591 | 7/10 | ✓ / ✓ | ✓ / ✓ | cortado / cortado | ✓ / ✓ | ✓ / cortado | 59 |
| Qwen3.8-Flash-Next-UD-IQ3_XXS | llamacpp-b13591 | 7/10 | ✓ / 63 | ✓ / ✓ | cortado / cortado | ✓ / ✓ | ✓ / ✓ | 70 |
| NVIDIA-Nemotron-3.5-Bolt-74B-A9B-UD-Q4_K_XL | llamacpp-b13591 | 6/10 | ✓ / ✓ | ✓ / ✓ | cortado / cortado | ✓ / 90 | ✓ / cortado | 85 |
| Ornith-1.5-122B-UD-Q4_K_XL | llamacpp-b13591 | 5/10 | ✓ / ✓ | ✓ / ✓ | cortado / cortado | 85 / ✓ | cortado / cortado | 78 |
| Laguna-S-2.1-UD-Q4_K_M | llamacpp-b13591 | 3/10 | ✓ / 75 | 23 / 23 | cortado / cortado | ✓ / ✓ | 4 / cortado | 82 |

## NVIDIA L4 24 GB

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| gemma-4-31B-it-qat-UD-Q4_K_XL | magnitude-0.3.51 | 7/10 | ✓ / ✓ | ✓ / ✓ | tempo / tempo | ✓ / ✓ | 57 / ✓ | 13 |
| gemma-4-31B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | 6/10 | ✓ / ✓ | 80 / ✓ | tempo / tempo | ✓ / ✓ | 33 / ✓ | 12 |
| flint-v1.1-UD-Q3_K_XL | llamacpp-b13591 | 4/10 | cortado / cortado | ✓ / ✓ | cortado / cortado | ✓ / ✓ | 25 / cortado | 68 |
| Laguna-XS-2.1-Q4_K_M | llamacpp-b13591 | 3/10 | 88 / ✓ | ✓ / 23 | 9 / cortado | ✓ / 58 | 21 / 0 | 81 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL | llamacpp-b13591 | 2/10 | ✓ / 75 | 80 / cortado | cortado / cortado | ✓ / 88 | cortado / cortado | 71 |
| North-Mini-Code-1.0-UD-Q4_K_M | llamacpp-b13591 | 2/10 | ✓ / ✓ | 15 / 15 | cortado / cortado | cortado / cortado | cortado / cortado | 56 |
| granite-4.2-30b-Q4_K_M | llamacpp-b13591 | 2/10 | ✓ / ✓ | 65 / tempo | tempo / tempo | 73 / tempo | tempo / tempo | 12 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL | magnitude-0.3.51 | 2/10 | 63 / 63 | cortado / cortado | cortado / cortado | ✓ / ✓ | cortado / cortado | 71 |

## Tesla T4 15 GB

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-UD-IQ2_XXS | llamacpp-b13591 | 6/10 | ✓ / ✓ | ✓ / ✓ | tempo / tempo | 93 / 93 | ✓ / ✓ | 13 |
| Qwen3.5-9B-Q4_K_M | llamacpp-b13591 | 1/10 | tempo / ✓ | tempo / tempo | tempo / tempo | 88 / 65 | tempo / tempo | 18 |
| gemma-4-12B-it-QAT-Q4_0 | llamacpp-b13591 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | 90 / tempo | tempo / tempo | 16 |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | 0/10 | 75 / 75 | 65 / 15 | 1 / 0 | 75 / 95 | 6 / 18 | 37 |
| gemma-4-E4B-it-heretic.Q4_K_M | llamacpp-b13591 | 0/10 | 75 / 88 | 80 / 50 | 0 / 0 | 80 / 65 | 4 / 4 | 37 |
| Qwen3-4B-Q4_K_M | llamacpp-b13591 | 0/10 | 25 / 63 | 0 / 23 | 34 / 0 | 58 / 53 | 4 / tempo | 35 |
| Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M | llamacpp-b13591 | 0/10 | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 0 | 0 / 0 | 26 |
| LFM2.5-8B-A1B-Q4_K_M | llamacpp-b13591 | 0/10 | 0 / 0 | 0 / 0 | cortado / 0 | 30 / 18 | cortado / 0 | 95 |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M | llamacpp-b13591 | 0/10 | 0 / 0 | 23 / 0 | 8 / 1 | 30 / 23 | 10 / 10 | 23 |

## RTX 2070 (VM Linux)

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | polystrata-0.2.20-poly.18 | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 51 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | 6/10 | ✓ / ✓ | ✓ / 15 | 72 / 13 | ✓ / ✓ | ✓ / 18 | 71 |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | 6/10 | ✓ / ✓ | ✓ / ✓ | 13 / 33 | ✓ / ✓ | 12 / 16 | 63 |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 67 / 21 | 43 |
| flint-v1.1-UD-Q3_K_XL | polystrata-0.2.20-poly.17 | 6/10 | ✓ / ✓ | ✓ / ✓ | 1 / 2 | ✓ / ✓ | 16 / 27 | 55 |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | 6/10 | ✓ / ✓ | 93 / ✓ | 0 / 80 | ✓ / ✓ | 12 / ✓ | 86 |
| flint-v1.1-UD-Q3_K_XL | llamacpp-b13591 | 5/10 | ✓ / cortado | ✓ / ✓ | cortado / cortado | ✓ / ✓ | cortado / cortado | 39 |
| Inkling-2-Mini-IQ3_S | llamacpp-b13591 | 5/10 | ✓ / ✓ | ✓ / tempo | tempo / tempo | ✓ / ✓ | tempo / tempo | 18 |
| Qwen4-35B-A3B-UD-IQ4_XS | llamacpp-b13591 | 5/10 | ✓ / ✓ | ✓ / 80 | cortado / cortado | 88 / ✓ | ✓ / cortado | 51 |
| Qwen3.6-35B-A3B-UD-Q4_K_M | polystrata-0.2.20-poly.17 | 5/10 | ✓ / ✓ | ✓ / ✓ | 60 / 42 | ✓ / 75 | 31 / 31 | 42 |
| Ornith-1.5-35B-A3B-I-Compact | llamacpp-b13591 | 4/10 | ✓ / 88 | ✓ / ✓ | cortado / cortado | ✓ / 88 | cortado / cortado | 57 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | llamacpp-b13591 | 4/10 | ✓ / 63 | 23 / ✓ | cortado / cortado | ✓ / 88 | ✓ / cortado | 50 |
| Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL | llamacpp-b13591 | 4/10 | ✓ / ✓ | 80 / 80 | cortado / cortado | ✓ / ✓ | cortado / cortado | 44 |
| gemma-4-12B-it-qat-UD-Q4_K_XL | llamacpp-b13591 | 3/10 | ✓ / ✓ | cortado / cortado | cortado / cortado | ✓ / cortado | cortado / cortado | 37 |
| gemma-4-26B-q4_0 | llamacpp-b13591 | 2/10 | 75 / cortado | ✓ / 23 | cortado / cortado | cortado / ✓ | cortado / cortado | 34 |
| Ternary-Bonsai-2.5-27B-Q2_0 | llamacpp-b13591 | 2/10 | tempo / ✓ | tempo / ✓ | tempo / tempo | tempo / tempo | tempo / tempo | 12 |
| LFM2.5-24B-A2B-UD-Q4_K_XL | polystrata-0.2.20-poly.17 | 2/10 | 38 / 63 | ✓ / 15 | 0 / 23 | ✓ / 78 | 18 / 16 | 79 |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | 1/10 | 50 / ✓ | 23 / 65 | 0 / 0 | 78 / 75 | 10 / 4 | 78 |
| Qwen3-4B-Q4_K_M | llamacpp-b13591 | 1/10 | 38 / 13 | 0 / ✓ | 13 / 0 | 50 / 60 | 10 / cortado | 81 |
| LFM2.5-8B-A1B-Q4_K_M | llamacpp-b13591 | 0/10 | 13 / 13 | 0 / 0 | cortado / cortado | 40 / 23 | 4 / 8 | 202 |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M | llamacpp-b13591 | 0/10 | 0 / 0 | 23 / 23 | 2 / 1 | 35 / 28 | 4 / 10 | 69 |
| Jan-Nano-2x4B-Q4_K_M | llamacpp-b13591 | 0/10 | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 33 | 14 / 14 | 64 |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K | llamacpp-b13591 | 0/10 | 13 / 25 | 23 / 23 | 1 / 1 | 28 / 35 | 0 / 0 | 50 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_M | llamacpp-b13591 | 0/10 | cortado / cortado | cortado / cortado | cortado / cortado | cortado / cortado | cortado / cortado | 39 |

## RTX 2070 (i7)

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| Mistral-5-Nano-95B-UD-IQ2_XXS-40K-PolyStrata-poly18 | PolyStrata-v0.2.20-poly.18 | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 83 / 88 | ✓ / ✓ | 45 |
| Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 | cuda-b13023 | 6/10 | ✓ / ✓ | ✓ / ✓ | cortado / cortado | ✓ / 85 | ✓ / cortado | 45 |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas | cuda-b13023 | 5/10 | ✓ / ✓ | ✓ / 80 | cortado / cortado | ✓ / ✓ | cortado / cortado | 48 |
| Ornith-1.5-35B-A3B-I-Compact-64K-PolyStrata-poly17 | PolyStrata-v0.2.20-poly.17 | 5/10 | ✓ / 75 | ✓ / ✓ | 0 / 59 | ✓ / ✓ | 6 / 6 | 68 |
| Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas | cuda-b13023 | 4/10 | ✓ / 75 | 80 / ✓ | cortado / cortado | ✓ / ✓ | cortado / cortado | 49 |
| Qwen4-35B-A3B-UD-IQ4_XS-LoRA-128K | cuda-b13023 | 4/10 | ✓ / ✓ | 65 / ✓ | tempo / cortado | 93 / ✓ | cortado / cortado | 35 |
| Tiel-Coder-35B-A3B-IQ3_XXS-64K-PolyStrata-poly17 | PolyStrata-v0.2.20-poly.17 | 3/10 | ✓ / 75 | 15 / 80 | 0 / 0 | ✓ / ✓ | 0 / 4 | 73 |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly17 | PolyStrata-v0.2.20-poly.17 | 3/10 | ✓ / ✓ | 65 / 15 | 1 / 15 | ✓ / 78 | 2 / 2 | 41 |
| gemma-4-E4B-it-Q4_K_M-32K-f16 | cuda-b13023 | 3/10 | 75 / ✓ | 0 / ✓ | 10 / 0 | 78 / ✓ | 18 / 16 | 69 |
| Inkling-2-Mini-IQ3_S-PolyStrata-poly16 | PolyStrata-v0.2.20-poly.16 | 2/10 | ✓ / ✓ | 23 / 57 | 0 / 18 | 90 / 83 | 14 / 0 | 41 |
| gemma-4-26B-q4_0-32K-fit-q4 | cuda-b13023 | 2/10 | tempo / tempo | tempo / tempo | tempo / tempo | ✓ / ✓ | tempo / tempo | 30 |
| Ternary-Bonsai-2.5-27B-Q2_0-32K-fit-q4 | cuda-b13023 | 2/10 | ✓ / ✓ | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 10 |
| LFM2.5-8B-A1B-Q4_K_M-32K-f16 | cuda-b13023 | 0/10 | 0 / 25 | 0 / 0 | cortado / 0 | 45 / 18 | cortado / cortado | 178 |
| Qwen3-4B-Q4_K_M-sozinho-32K-f16 | cuda-b13023 | 0/10 | 0 / 0 | 0 / 0 | 1 / 11 | 0 / 18 | 2 / 2 | 84 |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K-64K | cuda-b13023 | 0/10 | 13 / 13 | 23 / 23 | 1 / 0 | 25 / 23 | 0 / 0 | 35 |
| Qwen2.5-Coder-7B-Q4_K_M-sozinho-32K-f16 | cuda-b13023 | 0/10 | 0 / 0 | 0 / 0 | 8 / 1 | 28 / 23 | 10 / 10 | 59 |
| Jan-Nano-2x4B-Q4_K_M-sozinho-16K-f16 | cuda-b13023 | 0/10 | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 0 | 14 / 14 | 57 |
| Inkling-2-Mini-IQ3_S-llamacpp-16K-fit | cuda-b13023 | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 12 |

## RTX 3060 Laptop 6 GB (notebook)

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| Inkling-2-Mini-UD-Q4_K_M | polystrata-poly16 | 6/10 | ✓ / ✓ | ✓ / ✓ | tempo / tempo | ✓ / ✓ | 23 / 27 | 25 |
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-poly16 | 6/10 | 75 / ✓ | ✓ / ✓ | 62 / 93 | ✓ / ✓ | 29 / ✓ | 55 |
| Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL | polystrata-poly16 | 3/10 | 75 / 88 | 65 / ✓ | 0 / 81 | ✓ / ✓ | 6 / 0 | 52 |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13023 | 2/10 | 88 / ✓ | 23 / 92 | 0 / 1 | 98 / ✓ | 4 / 10 | 39 |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M | llamacpp-b13023 | 0/10 | 0 / 0 | 0 / 23 | 1 / 1 | 33 / 33 | 10 / 14 | 21 |

## RX 6600 8 GB (Windows)

| Modelo | Motor | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | tok/s |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.15 | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 87 | ✓ / ✓ | ✓ / ✓ | 30 |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | polystrata-0.2.20-poly.18 | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / tempo | ✓ / 83 | ✓ / ✓ | 24 |
| Inkling-2-Mini-UD-Q4_K_M | polystrata-0.2.20-poly.15 | 6/10 | ✓ / ✓ | tempo / ✓ | 1 / 0 | ✓ / ✓ | ✓ / 4 | 25 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | llamacpp-prism-b12232-hip | 6/10 | ✓ / ✓ | ✓ / tempo | tempo / tempo | ✓ / ✓ | ✓ / tempo | 20 |
| Agent-Venus-35BA3B-IQ4_XS | polystrata-0.2.20-poly.15 | 6/10 | ✓ / ✓ | ✓ / ✓ | 94 / 0 | ✓ / 90 | 31 / ✓ | 30 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | polystrata-0.2.20-poly.15 | 5/10 | ✓ / 75 | ✓ / ✓ | 66 / 3 | ✓ / ✓ | 14 / 10 | 37 |
| gpt-oss-20b-MXFP4 | llamacpp-b12359-vulkan | 4/10 | ✓ / ✓ | ✓ / 0 | tempo / tempo | ✓ / 80 | 0 / 21 | 21 |
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | polystrata-0.2.20-poly.15 | 3/10 | ✓ / ✓ | 57 / 93 | 74 / 0 | 88 / 88 | ✓ / 88 | 38 |
| LFM2.5-24B-A2B-UD-Q4_K_XL | polystrata-0.2.20-poly.15 | 2/10 | 13 / 75 | ✓ / ✓ | 2 / tempo | 78 / 70 | 16 / 6 | 28 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_M | llamacpp-b13468-vulkan | 2/10 | tempo / ✓ | ✓ / tempo | tempo / tempo | tempo / 48 | tempo / tempo | 18 |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13468-vulkan | 1/10 | 75 / ✓ | 50 / 50 | 0 / 0 | 80 / 75 | 12 / 21 | 40 |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.15 | 1/10 | 75 / 75 | 23 / 23 | 0 / 0 | 88 / ✓ | 10 / 12 | 39 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_M | llamacpp-b13468-vulkan-pensamento-10000 | 0/3 | 75 / — | 23 / — | 18 / — | — / — | — / — | 17 |

A última linha é uma rodada com o raciocínio limitado a 10.000 tokens (`--reasoning-budget`), interrompida depois de 3 erros seguidos. "—" não rodou. O Qwen4 usou o nível `high`, que é o padrão; os outros níveis estão em [qwen4-niveis](../rx6600-windows/qwen4-niveis/README.md). Os níveis do Tiel, do Inkling 2 e do Mistral 5 Nano estão em [tiel-inkling-nano-niveis](../rx6600-windows/tiel-inkling-nano-niveis/README.md); aqui cada um usa o padrão. Os do gpt-oss-20b e do Ternary Bonsai estão em [gpt-oss-bonsai-niveis](../rx6600-windows/gpt-oss-bonsai-niveis/README.md).

O Qwen4 Fable-5 é o Qwen4 ajustado para código; os detalhes estão em [qwen4-fable5](../rx6600-windows/qwen4-fable5/README.md). No LFM2.5-24B, `l-deps-semver` e `l-mcdc` da rodada 1 esgotaram os 900 s com o computador em uso; foram repetidos com ele livre no mesmo dia e valem as repetições (antes: 1/10).

Dados completos das notas: [notas.csv](notas.csv).
