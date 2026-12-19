# Resumo: RX 6600 (Windows, Strata 0.2.20 e llama.cpp Vulkan b13002)

As velocidades são de geração com o modelo já aquecido, sem contar as duas primeiras respostas. O "texto longo" tem ~7K tokens. A RAM livre foi medida antes de carregar e com o modelo carregado: sem nada carregado, ficam ~24 GB livres.

## Principal sozinho, com a configuração final

A configuração final usa 8 threads (10 no Inkling), janela 6, `--vram-reserve-mib 256`, `--vram-pool` e `STRATA_WDDM_MARGIN_MIB=256`.

| Modelo | Arquivo | Geração | Leitura do prompt | Nota equilibrada √(g×l) | Contexto aplicado (nativo) |
|---|---|---|---|---|---|
| Tiel Coder 35B-A3B | UD-Q3_K_XL | 49–57 tok/s | ~710 tok/s | 186–202 | 256K (256K) |
| Qwen3.6 35B-A3B | UD-Q4_K_M | 45–51 | ~655 | 171–178 | 256K (256K) |
| Ornith 1.5 35B-A3B | APEX-MTP I-Compact | 43–45 | ~686 | 173–176 | 256K (256K) |
| LFM2.5-24B-A2B | UD-Q4_K_XL | 30–32 | ~975 | 169–178 | 128K (128K) |
| Qwen4 35B-A3B | IQ4_XS | 37–43 | ~610 | 151–163 | 512K (1M) |
| Gemma 4 26B-A4B | QAT q4_0 | 29–30 | ~612 | 134–136 | 256K (256K) |
| Inkling 2 Mini | UD-Q4_K_M | 26–27 | ~383 | 100–102 | 512K (1M) |
| Qwen3-Coder 30B-A3B (llama.cpp) | Q4_K_M | 15–18 | 47–87 | — | 32K |

- **Contexto:** os 7 modelos carregaram com 128K, 256K, 512K e 1M, e a velocidade não mudou entre esses tamanhos. Só que, de 512K para 1M, a RAM ocupada ficou a mesma: o Strata só reserva o cache de contexto conforme ele é usado. Por isso, o teste prova que o modelo carrega, não que aguenta o contexto cheio. Ficou valendo o contexto nativo de cada modelo, com teto de 512K.
- **Strata contra llama.cpp, mesma pergunta:**

| Modelo | Strata | llama.cpp |
|---|---|---|
| Qwen4 | 30 tok/s | 17 |
| Inkling | 25 | 7 |
| Tiel | 42–55 | 17 |
| Ornith | 42–48 | 21 |
| LFM2.5 | 32–37 | 24 |

## Otimizações testadas no Strata (128K)

| Ajuste | Resultado |
|---|---|
| `--vram-pool` | ✅ É o único ganho real em todos os modelos: o texto longo passa a ser lido mais rápido (Inkling de 50 para 30 s, Qwen4 de 25 para 20 s, Tiel de 20 para 16 s) e a geração continua igual |
| `--kv q8_0` | Pior no Qwen4 (24–30 contra 29–37 tok/s). Neutro nos outros. A Gemma 4 nem carrega |
| Janela 4 ou 8 em vez de 6 | Neutro, ou um pouco pior. A janela 6 deixa o Qwen3.6 mais estável |
| `--expert-profile` (grava e lê) | Dentro do ruído |
| `--ram-experts-mib -1` | Dentro do ruído |
| `--draft-head-q4` com `--draft-vocab-file` | Neutro no Qwen4. No Tiel, não carrega |
| 12 threads | Pior: 13 tok/s |
| `--no-draft` | Pior: 16 tok/s |

## Conjuntos com a configuração final

O decisor é o Kev-4B Q8_0 e o revisor é o gemma-4-E4B Q4_K_M. Os dois rodam na CPU, pelo llama.cpp, com 4 threads.

| Principal (Strata) | Sozinho | Com decisor | Com revisor e decisor | RAM livre no trio |
|---|---|---|---|---|
| Tiel Coder | 42–57 tok/s | 38–46 | 34–51 | 7,7 GB |
| Qwen3.6 | 46–51 | 44–50 | 15–26 (oscila) | 7,3 GB |
| Ornith 1.5 | 34–38 | 39–42 | 32–36 | 8,1 GB |
| Qwen4 | 29–37 | 30–35 | 24–30 | 7,3 GB |
| LFM2.5 | 27–30 | 26–29 | 26–30 | 9,2 GB |
| Gemma 4 26B | 26–30 | 25–30 | 24–26 | 6,7 GB |
| Inkling 2 | 25–26 | 25–26 | 24–25 | 8,1 GB |
| Qwen3-Coder 32K (llama.cpp) | 15–18 | 16 | 16 | 6,6 GB |

- O decisor responde em 85–117 ms, e o revisor gera 10,3–11,6 tok/s.
- **O decisor na GPU** derruba o Strata para 2,7 tok/s: ele precisa ficar na CPU.
- **Sessões em paralelo** (`--parallel 2` ou `3`) somam só 10–11 tok/s, contra 30–55 com uma sessão. Não vale a pena.
- **Dois Strata ao mesmo tempo** não cabem nos 8 GB.

## Qwen3-Coder 30B-A3B Q4_K_M no llama.cpp Vulkan

A configuração é `-ncmoe 32`, KV q4_0, `-b/-ub 2048` e `-fit off`. Com lote 2048, a leitura do prompt em 32K subiu de 24 para 47 tok/s.

| Contexto | Geração | Leitura do prompt | RAM livre carregado |
|---|---|---|---|
| 8K | 17–18 tok/s | 87 tok/s | 16,4 GB |
| 32K | 15–16 | 47 | 15,7 GB |
| 128K | 15 | 41 | 13,7 GB |
| 256K | 12–15 | 36 | 10,5 GB |

## Qualidade (bateria v1 e v2)

Ainda em andamento. Os resultados entram em `v1/`, `v2-curta/` e `v2-longa/`.
