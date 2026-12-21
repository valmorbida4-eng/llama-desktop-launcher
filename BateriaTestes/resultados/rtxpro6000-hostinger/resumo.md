# Resumo Final dos Testes na RTX PRO 6000 (96 GB) — Hostinger

- **Máquina:** NVIDIA RTX PRO 6000 Blackwell Server Edition (**97.887 MiB VRAM**, `sm_120`), 32 núcleos, 64 GiB RAM, 447 GB disco, Ubuntu 24.04, driver `580.178.04`
- **Motores:** `llama.cpp` compilado nativamente com CUDA 13.5 (`sm_120`, `-j32`) | Basalt `v0.10.0` | NInfer (`Neroued/ninfer`, compilado em `-j32` mas bloqueado pelo driver 580)
- **Tempo total de VM (`uptime`):** `3h32` até a destruição → **249 créditos gastos** confirmados no painel (saldo `733 → 484` a 83 créditos/h; teto absoluto era 660 créditos)
- **GPU ao encerrar:** limpa (`0 MiB`); instância `rtx-pro-6000` (ID `23542`) **destruída com sucesso** na Hostinger em 21/12/2026
- **Integridade dos arquivos em `Colab\resultados-rtxpro6000\`:**
  - `results.jsonl`: **53 linhas** (`20.441 bytes`, conferido com o servidor)
  - `baterias/`: **8 arquivos JSON** (`v1`, `v2-curta`, `v2-longa`)
  - Logs completos: `gpu.txt`, `step0.log`, `step1_ninfer.log`, `step1_c130.log`, `step2.log`, `step3_basalt.log`, `step5_combos.log`, `step5_3a.log`, `step6_v2longa.log`

---

## 1. NInfer × Basalt (Etapa 1 vs Etapa 3)

| Motor | Build (`-j32`) | Modelo Qwen4-35B-A3B | 262k / 2M vídeo | Sessões curtas (N=64, ~2k) | Observações |
|---|---|---|---|---|---|
| **NInfer** (`Neroued/ninfer`, `rtx5090-release`) | **OK em 475s (~8 min)** (CUDA 13.5 e CUDA 13.0) | `qwen4_35b_a3b.ninfer` (30,9 GiB carregou em 19s) | *Bloqueado no startup* | *Bloqueado no startup* | Falha na calibração de CUDA Graph: `cudaStreamGetDevice failed: cudaErrorCallRequiresNewerDriver` (exige driver > 580 no host; `cuda-compat-13-5` não é aceito pelo kernel 580). |
| **Basalt v0.10.0** | Binário pronto | `Qwen4-35B-A3B-NVFP4.basalt` (KV `nvfp4`) | 2M subiu (`303,3 tok/s`), mas falhou contexto >1M (teto nativo do Qwen4 = 1M) | **N=64 OK:** **2.756,4 tok/s decode somado** (47,1 tok/s/sessão, mín 42,9, VRAM 28,8 GiB) | `N=128` recusado pelo limite interno `--max-running 1..64`. |

---

## 2. Modelos grandes, 100% na GPU (Etapa 2 — `llama.cpp` CUDA `sm_120`)

| Modelo | Config. vencedora (OPT 2k) | Contexto / KV | VRAM (MiB) | Vídeo: Geração (tok/s) | Vídeo: Prompt 12,5% / 50% / 95% | Vídeo: 3 códigos | Bateria v1 (auto / man) | Bateria v2 curta |
|---|---|---|---:|---:|---|---|---|---|
| **`gpt-oss-120b`** (MXFP4, 63,4 GB) | `-b 4096 -ub 4096 -ctk q8_0 -ctv q8_0 -fa on` (202,7 tok/s) | 131.072 / `q8_0` | 64.266 | **202,2** | 10.689 / 9.429 / 1.546 | **PASSOU (3/3)** | **16/16** (3 man, 0,40m, 199,9 tok/s) | **12/12** (0,91m, 183,4 tok/s) |
| **`Qwen4-35B-A3B Q8_0 + MTP2`** (62,0 GB) | `-b 2048 -ub 2048 -ctk q8_0 -ctv q8_0 -fa on` (167,8 tok/s) | 262.144 / `q8_0` | 43.364 | **149,3** | 9.209 / 8.591 / 4.606 | **PASSOU (3/3)** | **13/16** (3 man, 0,52m, 214,2 tok/s) | **12/12** (0,46m, 199,4 tok/s) |
| **`Llama-3.3-70B-Instruct`** (Q4_K_M, 42,5 GB) | `-b 2048 -ub 2048 -ctk q8_0 -ctv q8_0 -fa on` (31,0 tok/s) | 131.072 / `q8_0` | 63.125 | **10,3** | 234 / 213 / *(timeout 95%)* | Passou 12,5% e 50% | **14/16** (3 man, 6,32m, 26,4 tok/s) | **12/12** (1,94m, 28,6 tok/s) |
| **`Qwen4-35B-A3B BF16`** (112,8 GB) | *Fora* | — | > 96 GiB | — | — | **Não cabe em 96 GB** | — | — |
| **`Qwen3-235B-A22B UD-Q2_K_XL`** (88,0 GB) | *Pulado* | 32.768 / `q4_0` | > 96 GiB | — | — | **OOM mesmo em 32k `q4_0`** | — | — |

> **Veredicto sobre qualidade do Qwen4 na v1:** subir para `Q8_0` fez **13/16** na v1 (comparado a **14/16** em `UD-Q4_K_M` e **12/16** em `NVFP4` no Basalt na RTX 5090 — não houve ganho de precisão na v1 que justifique o dobro de VRAM).

---

## 3. Sessões × contexto — velocidade utilizável (Etapa 4)

> **Critérios:** **Utilizável** = geração ≥ 20 tok/s/sessão **E** 1º token ≤ 60 s **E** 100% de acerto do código escondido (`max_tokens=1024`, resposta ≥ 256 tokens). **Mínimo** = geração ≥ 9 tok/s/sessão **E** 1º token ≤ 180 s.

| Modelo / Motor | Contexto / sessão | N máx. utilizável (≥20 tok/s, ≤60s, 100%) | N máx. mínimo (≥9 tok/s, ≤180s) | VRAM no N utilizável (MiB) | Tok/s por sessão (med) | 1º token med / pior | Acerto do código |
|---|---|---:|---:|---:|---:|---:|---|
| **Basalt Qwen4 NVFP4** (`kv=nvfp4`) | **256k** (~221k prompt) | **2** | **4** (`101,5 tok/s`, TTFT 86,2s) | 26.854 | **158,8** | 30,16s / 50,87s | **2/2 (100%)** |
| **Basalt Qwen4 NVFP4** (`kv=nvfp4`) | **128k** (~110k prompt) | **4** | **4** *(8× caiu p/ 1,2 tok/s)* | 26.115 | **95,6** | 20,97s / 32,46s | **4/4 (100%)** |
| **Basalt Qwen4 NVFP4** (`kv=nvfp4`) | **64k** (~55k prompt) | **8** | **8** *(16× falhou)* | 26.154 | **62,3** | 20,92s / 34,74s | **8/8 (100%)** |
| **`gpt-oss-120b`** (`llama.cpp`, `q8_0`) | **128k** (~87,5k prompt) | **2** | **4** (`23,2 tok/s`, TTFT 83,3s) | 67.164 | **56,8** | 16,61s / 21,38s | **2/2 (100%)** *(4/4 e 8/8 tb 100%)* |
| **`gpt-oss-120b`** (`llama.cpp`, `q8_0`) | **64k** (~43,3k prompt) | **4** | **8** (`17,6 tok/s`, TTFT 66,4s) | 66.815 | **32,1** | 25,90s / 44,43s | **4/4 (100%)** *(8/8 e 16/16 tb 100%)* |
| **`Qwen4-35B-A3B Q8_0 + MTP2`** (`llama.cpp`) | **256k** (~221k prompt) | **1** | **2** (`50,1 tok/s`, TTFT 80,1s) | 43.480 | **146,9** | 34,49s / 34,49s | **1/1 (100%)** *(2/2 tb 100%)* |
| **`Qwen4-35B-A3B Q8_0 + MTP2`** (`llama.cpp`) | **128k** (~110k prompt) | **2** | **2** *(4× caiu p/ 4,5 tok/s)* | 43.939 | **52,0** | 30,70s / 48,90s | **2/2 (100%)** *(4/4 tb 100%)* |
| **`Llama-3.3-70B-Instruct`** (`llama.cpp`, `q8_0`) | **128k / 64k / 32k** | **0** | **0** | 46.481–63.185 | 3,9–4,4 | 13,7s / 209,7s | 1/1 em 32k e 64k *(lento por ser denso 70B)* |

---

## 4. Basalt com folga, Combinações (Etapa 5) e v2 longa (Etapa 6)

### Basalt com folga (Etapa 3)
- **2M (`CTX=2097152`, KV `nvfp4`):** subiu e gerou a `303,3 tok/s`, leu `1.048.594` tokens a `8.032 tok/s`, mas retornou vazio no teste de contexto (além do limite de 1M do Qwen4).
- **Sessões curtas (`N=64`, prompt ~2k, 256 tok):** **2.756,4 tok/s** de decode somado (`194,9` ponta a ponta incl. fila de prefill de 78s), mediana **47,1 tok/s/sessão** (mín 42,9), VRAM **28.848 MiB**, 0 erros. `N=128` foi recusado pelo limite interno `--max-running 1..64`.

### Combinações de modelos (Etapa 5)

| Combinação | Contexto / KV | Conn/modelo (total) | VRAM pico (MiB) | Decode somado (tok/s) | Mediana por modelo (tok/s) | 1º token med / pior | Todos utilizáveis? |
|---|---|---:|---:|---:|---|---:|---|
| **3A:** `Qwen4 Basalt` + `gpt-oss-20b` + `Gemma 4 E4B` | 64k cada | 1 (3) | 39.148 | 3,2 *(1ª chamada c/ carga lazy do Basalt)* | Basalt: 0 (lazy 161s) / gpt-20b: **189,0** / Gemma E4B: **122,7** | 1,30s / 161,21s | Parcial (warm-up) |
| **3A:** `Qwen4 Basalt` + `gpt-oss-20b` + `Gemma 4 E4B` | 64k cada | **4 (12)** | **40.361** | **88,7** *(68,6 ponta a ponta)* | Basalt: **157,7** / gpt-20b: **110,0** / Gemma E4B: **80,9** | 10,20s / 39,92s | **SIM (3/3 utilizáveis!)** |
| **4A:** `gpt-oss-120b` + `Qwen3-Coder 30B` + `Gemma 4 26B` + `Gemma 4 E4B` | 16k–32k `q4_0` | — | > 96 GiB | — | — | — | **Não cabe em 96 GB** (pesos somam ~97 GiB > 94,4 GiB úteis) |

### Bateria v2 longa (Etapa 6 — `TIMEOUT_S=300 NIVEL=longa CTX_LONGO=16k,24k`)

| Modelo | Motor | VRAM (MiB) | Placar automático | Errados | Cortados | Manual | Tempo total | tg médio (tok/s) |
|---|---|---:|---|---:|---:|---:|---:|---:|
| **`Qwen4-35B-A3B Q8_0 + MTP2`** | llama.cpp `sm_120` | 40.670 | **22/24** | 2 | 0 | 3 | 2,04 min | **214,1** |
| **`gpt-oss-120b`** (MXFP4) | llama.cpp `sm_120` | 64.266 | **21/24** | 1 | 2 | 3 | 2,60 min | **184,7** |

---

## 5. Comparação direta: RTX PRO 6000 (96 GB) vs RTX 5090 (32 GB)

| Teste comparável | RTX 5090 (32 GB) | RTX PRO 6000 (96 GB) | Ganho / Diferença |
|---|---|---|---|
| **`gpt-oss-120b` (131k)** | OOM em `-ncmoe 12/16/20`; estourou tempo em `-ncmoe 24` | **100% GPU (64,3 GiB), 202,2 tok/s, 16/16 v1, 12/12 v2, 3/3 vídeo** | Passou de inviável a melhor modelo grande da bateria |
| **Basalt Qwen4 `N=64` (~2k prompt)** | 21,1 tok/s/sessão (mín 8,9), 545,5 ponta a ponta | **47,1 tok/s/sessão (mín 42,9), 2.756,4 decode somado** | **2,2×** mais rápido por sessão |
| **Basalt Qwen4 `8×64k` / `4×128k` / `2×256k`** | Testado com resposta curta (9 tok) | **100% utilizável** com resposta completa (256+ tok) e 100% acerto | Confirmado utilizável em produção |
| **Qwen4 v1 / v2 longa** | Basalt NVFP4: 12/16 v1, **23/24 v2 longa**; UD-Q4_K_M: 14/16 v1 | Q8_0 + MTP2: 13/16 v1, **22/24 v2 longa** | Q8_0 não supera NVFP4/UD-Q4_K_M em qualidade |
| **Combo 3A (3 modelos simultâneos, 4 conn cada)** | 16k `q4_0`, 30,5 GiB, 35–41 tok/s/modelo | **64k cada** (com Qwen4 Basalt!), 40,4 GiB, **81–158 tok/s/modelo** | **2,5–3,8×** mais rápido e 4× mais contexto |

---

## 6. O que ficou de fora / Aviso de encerramento

- **NInfer:** compilou em 8 min (`-j32`), mas não subiu por incompatibilidade de API (`cudaStreamGetDevice`) com o driver `580.178.04` do host da Hostinger.
- **Qwen4 BF16 (112,8 GB)**, **Qwen3-235B UD-Q2_K_XL (88 GB + KV)** e **Combo 4A (~97 GiB de pesos)**: não cabem 100% nos 94,4 GiB úteis de VRAM.
- **Instância `rtx-pro-6000` (`IP-DA-MAQUINA-REMOTA:32027`, ID `23542`):** GPU limpa (`0 MiB`), **249 créditos gastos** confirmados no painel (saldo `733 → 484`) — **instância destruída com sucesso**.
