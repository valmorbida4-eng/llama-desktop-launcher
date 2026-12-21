# Resumo Final dos Testes na RTX 5090 (Hostinger)

- **Máquina:** NVIDIA GeForce RTX 5090 (32.607 MiB VRAM), 59 GiB RAM, 2 vCPU, 89 GB disco, Ubuntu 24.04, driver 580.126.09
- **Motores testados:** Basalt `v0.10.0` | Strata (`PolyStrata`) | llama.cpp `b13559` (CUDA 13.5 / cuBLAS 13) | NInfer (`Neroued/ninfer` — *não concluído*)
- **Tempo total de VM (`uptime`):** `13h08` → **~972 créditos gastos** (a 74 créditos/hora; teto absoluto era 1.332 créditos — sobraram ~360 créditos)
- **Integridade dos dados salvos em `Colab\resultados-rtx5090\`:**
  - `results.jsonl`: **169 linhas** (`49.470 bytes`, idêntico ao servidor)
  - `baterias/`: **22 arquivos JSON** (v1, v2 curta e v2 longa de todos os modelos)
  - Logs completos: `basalt.log`, `llama.log`, `sessoes.log`, `strata_sessoes.log`, `llama_sessoes.log`, `multi_modelos.log`, `plan2_ninfer.log`, `plan3_baterias.log`, `plan4.log`, `plan4b.log`, `plan5.log`, `plan6.log`, `plan7.log`

---

## 1. Sessões simultâneas por motor (Qwen4-35B-A3B)

> **Nota sobre o cálculo corrigido (Strata 32k e métricas de concorrência):**
> Nos logs iniciais de `concurrency_bench.js`, `aggTps` foi calculado como `totalTokens / wallS` (tempo ponta a ponta incluindo prefill e fila). No **Strata `8×32k`**, como o servidor enfileirou os 8 prefills de ~40,6k tokens (`ttftMed = 29,08 s`, `ttftMax = 49,79 s`, `wallS = 51,1 s`), a divisão `2048 / 51,1 s = 40,1 tok/s` refletiu o throughput **ponta a ponta com prefill/fila**, quase igual ao decode isolado por sessão (`38,5 tok/s`), porque as sessões quase não decodificaram ao mesmo tempo. Nos testes novos (Item 4 / 4b), separamos explicitamente `aggTps` (decode agregado sobre a janela `[minFirst, maxEnd]`) de `wallAggTps` (`totalTokens / wallS`).

| Motor | Sessões (N) | Prompt médio | VRAM pico (MiB) | Tok/s somado (ponta a ponta) | Tok/s/sessão (med / mín) | 1º token (med / pior) | Erros |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Basalt v0.10.0** (NVFP4) | 8 | 2.727 | 23.175 | **394,1** | 120,4 / 64,9 | 2,88s / 2,88s | 0 |
| **Basalt v0.10.0** (NVFP4) | 16 | 2.747 | 24.485 | **460,5** | 70,0 / 33,8 | 5,04s / 5,05s | 0 |
| **Basalt v0.10.0** (NVFP4) | 32 | 2.759 | 26.341 | **515,6** | 39,3 / 17,6 | 9,15s / 9,15s | 0 |
| **Basalt v0.10.0** (NVFP4) | 64 | 2.766 | 29.837 | **545,5** | 21,1 / 8,9 | 17,60s / 17,61s | 0 |
| **Basalt v0.10.0** (NVFP4) | 64 (32k) | 41.180 | 29.905 | **108,4** *(incl. prefill 150s)* | 107,2 / 77,5 | 71,92s / 150,44s | 0 |
| **Strata** | 8 | 2.727 | 28.891 | **290,6** | 51,0 / 40,3 | 2,00s / 3,44s | 0 |
| **Strata** | 16 | 2.747 | 28.947 | **265,3** | 41,1 / 35,5 | 7,04s / 11,90s | 0 |
| **Strata** | 8 (32k) | 40.605 | 31.053 | **40,1** *(ponta a ponta c/ fila 49,8s; decode serializado)* | 38,5 / 37,9 | 29,08s / 49,79s | 0 |
| **llama.cpp** (UD-Q4_K_M + MTP2, q4_0) | 8 | 2.727 | 28.715 | **199,3** | 54,6 / 31,6 | 5,49s / 7,49s | 0 |
| **llama.cpp** (UD-Q4_K_M + MTP2, q4_0) | 16 | 2.747 | 29.199 | **194,6** | 24,6 / 15,2 | 9,80s / 16,35s | 0 |
| **llama.cpp** (UD-Q4_K_M + MTP2, q4_0) | 8 (32k) | 29.767 | 28.715 | **32,6** *(incl. prefill 60s)* | 9,4 / 4,8 | 34,34s / 60,02s | 0 |

---

## 2. Combinações de 2 e 3 modelos simultâneos (Item 1)

| Combinação | Contexto / KV | Conn/modelo (total) | VRAM pico (MiB) | Tok/s somado | Mediana por modelo (tok/s) | 1º token (med / pior) | Erros |
|---|---|---:|---:|---:|---|---:|---:|
| **2A:** `gpt-oss-20b` + `Gemma 4 26B-A4B QAT` | 32k / q8_0 | 1 (2) | 28.092 | **234,3** | 158,1 / 158,6 | 0,53s / 0,58s | 0 |
| **2A:** `gpt-oss-20b` + `Gemma 4 26B-A4B QAT` | 32k / q8_0 | 4 (8) | 28.092 | **446,6** | 86,4 / 86,6 | 1,36s / 1,89s | 0 |
| **2B:** `Qwen3-Coder 30B` + `Gemma 4 E4B` | 32k / q8_0 | 1 (2) | 24.314 | **207,8** | 145,1 / 141,6 | 0,59s / 0,66s | 0 |
| **2B:** `Qwen3-Coder 30B` + `Gemma 4 E4B` | 32k / q8_0 | 4 (8) | 24.314 | **461,2** | 75,8 / 84,3 | 1,36s / 1,58s | 0 |
| **3A:** `gpt-oss-20b` + `Gemma 4 26B` + `Gemma 4 E4B` | 16k / q4_0 | 1 (3) | 30.531 | **147,6** | 63,4 / 63,5 / 63,3 | 1,18s / 1,18s | 0 |
| **3A:** `gpt-oss-20b` + `Gemma 4 26B` + `Gemma 4 E4B` | 16k / q4_0 | 4 (12) | 30.533 | **260,4** | 41,3 / 41,2 / 34,8 | 5,19s / 6,11s | 0 |

---

## 3. NInfer (Item 2)

| Motor / Modelo | Status | Detalhes |
|---|---|---|
| **NInfer** (`Neroued/ninfer`, `rtx5090-release`, CUDA 13) | **Não concluído** | Compilação do target `ninfer-serve` em 2 vCPUs atingiu `[609/1010]` no limite de 30 min (`rc=124`; tentativa anterior de 40 min havia chegado a `[795/1020]`). Encerrado conforme orçamento; log em `plan2_ninfer.log`. |

---

## 4. Baterias oficiais v1 e v2 curta (Itens 3 e 6 — `MIN_TG=9`, `TIMEOUT_S=180`)

| Modelo | Motor | VRAM (MiB) | v1 (auto / manual) | Tempo v1 | tg médio v1 | v2 curta | Tempo v2 curta | tg médio v2 |
|---|---|---:|---|---:|---:|---|---:|---:|
| **Qwen4-35B-A3B NVFP4** | Basalt v0.10.0 (`props-proxy`) | 21.339 | **12/16** (3 man) | 0,19 min | **812,4** | **12/12** | 0,10 min | **874,1** |
| **Qwen4-35B-A3B UD-Q4_K_M + MTP2** | llama.cpp b13559 | 30.215 | **14/16** (3 man) | 0,35 min | 302,2 | **12/12** | 0,17 min | 308,7 |
| **Gemma 4 26B-A4B QAT** (UD-Q4_K_XL) | llama.cpp b13559 | 17.481 | **16/16** (3 man) | 0,68 min | 276,2 | **12/12** | 0,42 min | 275,1 |
| **gpt-oss-20b** (MXFP4) | llama.cpp b13559 | 14.241 | **15/16** (3 man) | 0,26 min | 364,7 | **12/12** | 0,14 min | 355,4 |
| **Qwen3-Coder 30B-A3B** (Q4_K_M) | llama.cpp b13559 | 25.637 | **13/16** (3 man) | 0,12 min | 294,5 | **11/12** | 0,06 min | 306,7 |
| **Qwen3.6-35B-A3B MTP** (UD-Q4_K_M) | llama.cpp b13559 | 24.567 | **13/16** (3 man) | 0,81 min | 477,7 | **12/12** | 0,39 min | 484,3 |
| **Tiel-Coder-35B-A3B MTP** (UD-IQ4_XS) | llama.cpp b13559 | 20.235 | **14/16** (3 man) | 0,32 min | 416,9 | **12/12** | 0,12 min | 422,3 |
| **Ornith-1.5-35B-A3B** (Q4_K_M) | llama.cpp b13559 | 23.081 | **14/16** (3 man) | 0,39 min | 328,0 | **12/12** | 0,18 min | 326,3 |
| **LFM2.5-24B-A2B** (Q4_K_M, 32k) | llama.cpp b13559 | 15.193 | **13/16** (3 man) | 0,67 min | 394,6 | **11/12** | 0,38 min | 388,0 |
| **Ternary-Bonsai-2.5-27B** (PTQ1_0) | llama.cpp b13559 | 7.005 | **Erro / timeout** | — | — | **Erro / timeout** | — | — |

---

## 5. Configuração ótima e sessões (Item 4 — prompt ~2k, resposta 256)

| Modelo | Config. vencedora (1 pedido, 2k) | Sessões (N) | Contexto/sessão | VRAM pico (MiB) | Tok/s somado (decode) | Tok/s/sessão (med / mín) | 1º token (med / pior) | Status / Parada |
|---|---|---:|---|---:|---:|---:|---:|---|
| **gpt-oss-20b** | `-b 2048 -ub 2048 -ctk q8_0 -ctv q8_0 -fa on` (360,7 tok/s) | **8** | 8k | 13.069 | **626,5** | 114,0 / 79,5 | 2,76s / 2,80s | Melhor N |
| **gpt-oss-20b** | idem | 16 | 8k | 14.167 | 553,4 | 56,0 / 35,2 | 4,70s / 5,76s | Parou: ganho < 10% |
| **gpt-oss-20b** | idem | 8 | **32k** (~20k prompt) | 15.919 | **106,0** | 24,5 / 13,6 | 11,31s / 19,14s | OK (0 erros) |
| **Gemma 4 26B-A4B QAT** | `-b 4096 -ub 4096 -ctk q8_0 -ctv q8_0 -fa on` (268,7 tok/s) | **8** | 8k | 20.517 | **500,6** | 80,8 / 63,1 | 1,83s / 2,48s | Melhor N |
| **Gemma 4 26B-A4B QAT** | idem | 16 | 8k | 25.447 | 462,4 | 41,6 / 29,2 | 3,51s / 5,24s | Parou: ganho < 10% |
| **Gemma 4 26B-A4B QAT** | idem | 8 | **32k** (~25k prompt) | 23.207 | **95,8** | 20,8 / 12,2 | 11,68s / 19,85s | OK (0 erros) |
| **Qwen3-Coder 30B-A3B** | `-b 2048 -ub 2048 -ctk q8_0 -ctv q8_0 -fa on` (299,6 tok/s) | **8** | 8k | 21.901 | **435,2** | 78,5 / 54,8 | 1,91s / 2,90s | Melhor N |
| **Qwen3-Coder 30B-A3B** | idem | 16 | 8k | 25.293 | 445,9 | 40,5 / 28,3 | 3,38s / 5,96s | Parou: ganho +2,5% < 10% |
| **Qwen3-Coder 30B-A3B** | idem | 8 | **32k** | 32.035 | — | — | — | **OOM** (`socket hang up`) |
| **Qwen3.6-35B-A3B MTP** | `-b 4096 -ub 4096 -ctk q8_0 -ctv q8_0 -fa on --spec-type draft-mtp` (365,3 tok/s vs 285,6 sem MTP) | **8** | 8k | 24.263 | **388,0** | 97,7 / 50,6 | 4,39s / 4,93s | Melhor N |
| **Qwen3.6-35B-A3B MTP** | idem | 16 | 8k | 25.627 | 355,4 | 41,8 / 22,9 | 6,33s / 9,08s | Parou: ganho < 10% |
| **Qwen3.6-35B-A3B MTP** | idem | 8 | **32k** (~25k prompt) | 27.045 | **75,1** | 18,5 / 9,6 | 17,38s / 28,88s | OK (0 erros) |

---

## 6. Sessões com contexto longo (Item 4b — ~80% de preenchimento + 1 código escondido/sessão)

| Modelo / Motor | Configuração | Prompt médio/sessão | VRAM pico (MiB) | Tempo total | Tok/s/sessão (med) | 1º token (med / pior) | Acerto do código | Observações |
|---|---|---:|---:|---:|---:|---:|---|---|
| **Qwen4-35B-A3B NVFP4** (Basalt) | **16 × 64k** (1M total) | 53.842 | 30.273 | **28,0 s** | 615,4 | 14,91s / 27,92s | **16/16 (100%)** | KV `nvfp4`, ~861k tokens totais |
| **Qwen4-35B-A3B NVFP4** (Basalt) | **8 × 128k** (1M total) | 107.866 | 30.407 | **25,8 s** | 485,3 | 14,80s / 25,78s | **8/8 (100%)** | KV `nvfp4`, ~863k tokens totais |
| **Qwen4-35B-A3B NVFP4** (Basalt) | **4 × 256k** (1M total) | 216.670 | 29.335 | **26,0 s** | 552,4 | 16,54s / 25,94s | **4/4 (100%)** | KV `nvfp4`, ~867k tokens totais |
| **Gemma 4 26B-A4B QAT** (llama.cpp) | **16 × 64k** (KV `q4_0`) | 52.693 | 27.411 | 101,6 s | 4,3 *(< 9)* | 54,71s / 101,50s | **16/16 (100%)** | 100% GPU; lento por atenção em 1M |
| **Gemma 4 26B-A4B QAT** (llama.cpp) | **8 × 128k** (KV `q4_0`) | 105.580 | 26.317 | 121,8 s | 4,3 *(< 9)* | 68,73s / 121,76s | **8/8 (100%)** | `16×128k` não coube; 100% GPU |
| **gpt-oss-20b** (llama.cpp) | **16 × 64k** (KV `q4_0`) | 42.326 | 21.245 | 78,7 s | 4,5 *(< 9)* | 42,71s / 78,36s | 0/16 *(reasoning cortado em 64 tok)* | 100% GPU |
| **gpt-oss-20b** (llama.cpp) | **16 × 128k** (KV `q4_0`) | 85.532 | 30.461 | 168,4 s | 4,3 *(< 9)* | 90,74s / 167,94s | 1/16 *(reasoning cortado em 64 tok)* | 100% GPU (2M total) |

---

## 7. Teste do vídeo – todos os modelos (contexto máximo nativo, 12,5% / 50% / 95%)

| Modelo | Motor | Contexto | KV | VRAM (MiB) | Geração (tok/s) | Prompt 12,5% / 50% / 95% (tok/s) | TTFT 95% | Teste 3 códigos |
|---|---|---:|---|---:|---:|---|---:|---|
| **Qwen4-35B-A3B NVFP4** | Basalt v0.10.0 | **1.048.576** | `nvfp4` | 21.363 | **438,5** | — / 30.317 / 23.302 | 42,7s | **PASSOU (50% e 95%)** |
| **Qwen4-35B-A3B NVFP4** | Basalt v0.10.0 | **1.048.576** | `int8` | 21.383 | **418,7** | — / 27.156 / 20.334 | 48,9s | **PASSOU (50% e 95%)** |
| **Qwen4-35B-A3B NVFP4** | Basalt v0.10.0 | 262.144 | `int8` | ~21.400 | **418,0** *(pico 462,0 c/ `mtp -s4 nvfp4`)* | 25.282 / 30.374 / 27.924 | 8,9s | **PASSOU (12,5%, 50%, 95%)** |
| **Qwen4-35B-A3B UD-Q4_K_M + MTP2** | llama.cpp | **524.288** | `q4_0` | 31.315 | **212,3** | — / 4.160 / 3.911 | 127,2s | **PASSOU (50% e 95%)** |
| **Qwen4-35B-A3B UD-Q4_K_M + MTP2** | llama.cpp | 262.144 | `q8_0` | ~30.500 | **215,8** | — / 4.343 / 4.067 (99%) | 63,7s | **PASSOU (50% e 99%)** |
| **Qwen4-35B-A3B UD-Q4_K_M + MTP2** | llama.cpp | 1.048.576 | `q4_0` | >32 GiB | — | — | — | **Não cabe em 32 GB** |
| **gpt-oss-20b** (MXFP4) | llama.cpp | **131.072** | `q8_0` | 14.241 | **367,7** | 13.581 / 8.877 / 7.905 | 15,8s | **PASSOU (12,5%, 50%, 95%)** |
| **Qwen3-Coder 30B-A3B** (Q4_K_M) | llama.cpp | **262.144** | `q4_0` | 26.793 | **320,4** | 8.614 / 3.796 / 2.211 | 112,6s | **PASSOU (12,5%, 50%, 95%)** |
| **Gemma 4 26B-A4B QAT** (UD-Q4_K_XL) | llama.cpp | **262.144** | `q8_0` | 19.869 | **276,3** | 9.411 / 6.289 / 4.175 | 59,6s | **PASSOU (12,5%, 50%, 95%)** |
| **Qwen3.6-35B-A3B MTP** (UD-Q4_K_M) | llama.cpp | **262.144** | `q8_0` | 26.955 | **319,5** | 4.944 / 4.248 / 3.564 | 69,8s | **PASSOU (12,5%, 50%, 95%)** |
| **Qwen3.8-27B** denso (UD-Q4_K_M) | llama.cpp | **262.144** | `q8_0` | 27.063 | **85,4** | 4.024 / 2.819 / 2.040 | 121,9s | **PASSOU (12,5%, 50%, 95%)** |
| **Gemma 4 E4B** (Q4_K_M) | llama.cpp | **131.072** | `q8_0` | 5.941 | **238,1** | 8.920 / 8.313 / 7.091 | 17,6s | **PASSOU (12,5%, 50%, 95%)** |
| **Inkling 2 Mini** (UD-Q4_K_M) | llama.cpp | **262.144** | `q8_0` | 25.653 | **159,5** | 4.235 / 2.406 / 1.572 | 158,4s | Só no reasoning (`onlyInReasoning: true`) |
| **Tiel-Coder-35B-A3B MTP** (UD-IQ4_XS) | llama.cpp | **131.072** | `q8_0` | 20.235 | **251,8** | 4.774 / 5.799 / 5.556 | 22,4s | **PASSOU (12,5%, 50%, 95%)** |
| **Ornith-1.5-35B-A3B** (Q4_K_M) | llama.cpp | **131.072** | `q8_0` | 23.081 | **326,4** | 8.803 / 8.783 / 7.653 | 16,3s | **PASSOU (12,5%, 50%, 95%)** |
| **LFM2.5-24B-A2B** (Q4_K_M) | llama.cpp | **32.768** | `q8_0` | 15.193 | **393,3** | 8.076 / 10.037 / 10.124 | 3,1s | Só no reasoning (`onlyInReasoning: true`) |
| **Ternary-Bonsai-2.5-27B** (PTQ1_0) | llama.cpp | 131.072 | `q8_0` | 7.005 | — | — | — | **Erro / timeout** |
| **gpt-oss-120b** (MXFP4, `-ncmoe 24`) | llama.cpp | 131.072 | f16 | 27.599 | — | — | — | **Estourou o tempo** (OOM em `ncmoe 12/16/20`, lento em 2 vCPUs no `24`) |

---

## 8. Bateria v2 longa (Item 7 — `TIMEOUT_S=300 NIVEL=longa CTX_LONGO=16k,24k`)

| Modelo | Motor | VRAM (MiB) | Placar automático | Errados | Cortados | Erro | Manual | Tempo total | tg médio (tok/s) |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|
| **Qwen4-35B-A3B NVFP4** | Basalt v0.10.0 (`props-proxy`) | 21.339 | **23/24** | 1 | 0 | 0 | 3 | **0,44 min** | **905,8** |
| **gpt-oss-20b** (MXFP4) | llama.cpp b13559 | 14.241 | **22/24** | 1 | 1 | 0 | 3 | **0,92 min** | **349,4** |

---

## 9. Itens que ficaram de fora / observações de encerramento

- **Item 2 (NInfer):** compilação em 2 vCPUs não coube no limite de 30 min (`[609/1010]`); marcado como `não concluído`.
- **Ternary-Bonsai-2.5-27B (PTQ1_0):** subiu com 7 GiB VRAM, mas falhou/estourou tempo nos testes com `llama.cpp` b13559.
- **Kev-4B (Q4_K_M):** subiu normalmente (9,7 GiB VRAM), mas é modelo decisor puro sem geração de texto (`HTTP 501: use /v1/systemone`).
- **Destruição da VM na Hostinger:** não há CLI/token da Hostinger configurado neste PC; a GPU está limpa (`0 MiB`) e todos os arquivos foram copiados e verificados em `Colab\resultados-rtx5090\` — **o usuário pode destruir a instância imediatamente no painel da Hostinger**.
