# Model tuning: what has been measured

This guide collects engine and parameter settings measured on three real machines plus a summary of one external reference. The launcher's Assistant reads this text.

- **Measured here:** numbers from tests run with the launcher on the machines below. They apply to similar machines.
- **External reference:** numbers from a video, on NVIDIA cards. Nobody checked them on these machines.

Use the launcher's **Auto tune** to reach your own numbers; the values here are a starting point.

Results by model and by GPU are in the separate [testes-modelos-locais](https://github.com/valmorbida4-eng/testes-modelos-locais) repository (in Portuguese).

## Machines measured

| Machine | CPU and RAM | GPU | OS | Main engine |
|---|---|---|---|---|
| Desktop RX 6600 | Ryzen 5 PRO 4650G (6/12), 32 GB DDR4 | Radeon RX 6600, 8 GB | Windows 11 | llama.cpp Vulkan b13002 |
| Laptop RTX 3060 | Ryzen 7 6800H (8/16), 32 GB DDR5 | RTX 3060 Laptop, 6 GB | Windows 11 | llama.cpp CUDA 12.4 b13023 |
| Remote RTX 2070 | Core i3-8100 (4/4), 16 GB + swap | RTX 2070, 8 GB | Debian 13 | llama.cpp CUDA 12.8 b13023 |

## Qwen4-35B-A3B: what it is and what it needs

- MoE with 40 layers and 256 experts, 8 active per token (~3B active). The file also carries a per-layer lookup table (PLE) of ~11 GB that stays in RAM; the external reference calls it an "n-gram table".
- **Engine:** needs llama.cpp b12969 or newer. b12359 and b12675 cannot open the model (`unknown pre-tokenizer type: 'qwen4'` or unknown architecture). Use b13002 (Vulkan) or b13023 (CUDA).
- **File:** IQ4_XS (~32 GB) fits in 32 GB of RAM. Q4_K_M (37 GB) does not fit comfortably.
- **Unsloth vs Bartowski (RTX 2070):** Unsloth UD-IQ4_XS with MTP scored 35/70 on code, against 0/70 for Bartowski IQ4_XS.

## Qwen4-35B-A3B on the RX 6600 (Vulkan, 8 GB)

Saved profile: `-dev Vulkan0 -ncmoe 36 --spec-type draft-mtp --spec-draft-n-max 2`, 16K context. Uses 5.4 GB dedicated and generates **18.8 tok/s**.

| `-ncmoe` (expert layers on the CPU) | Prompt | Generation |
|---|---|---|
| 26–34 | 14–32 tok/s | 6–10 tok/s (spills into shared memory) |
| 35 | 142 tok/s | 15.1 tok/s |
| **36** | **144 tok/s** | **15.3 tok/s** |
| 40 | 90 tok/s | 14.6 tok/s |

- **VRAM ceiling:** Vulkan uses ~5.3 GB dedicated on the RX 6600; anything above spills into shared memory and drops generation. That is why more experts on the GPU is worse.
- **MTP:** a 2-token draft gave +20% (18.0–18.8 tok/s, 55% acceptance). With 3 tokens, 16.1; with 4, 14.3.
- **No gain:** threads, larger microbatch, flash attention. **Worse:** q8_0 cache to make room for more experts, and `-lm none`.
- **Strata:** runs since PolyStrata 0.2.20-poly.15 (Windows HIP RDNA2 engine, which includes gfx1032), with no `HSA_OVERRIDE`. See the Strata on the RX 6600 section below.
- **Test battery:** 16/16 in practice without MTP (13.9 tok/s, 8.7 min); 17.8 tok/s with MTP.

## Qwen4-35B-A3B on the RTX 3060 Laptop (CUDA, 6 GB)

Profile line: `-fit on -c 16384 -fitt 256 -fa on --spec-type draft-mtp -md mtp-Qwen4-35B-A3B-Q8_0.gguf --spec-draft-n-max 2 --parallel 1`. Uses ~5.6 GB of VRAM.

| MTP draft | Short sentence | Text | Code |
|---|---|---|---|
| Old MTP, 2 | 12.1 | 22.9 | 32.6 tok/s |
| **New MTP (Dec 7), 2** | **14.5** | **24.5** | **33.0 tok/s** |
| New MTP, 3 | 13.2 | 20.7 | 27.5 tok/s |

- **Test battery:** 9/10, average **28.2 tok/s**, MTP acceptance 69%.
- **2-token draft:** with 3, the CPU (which runs part of the experts) cannot keep up.
- **New MTP from Dec 7:** 1–20% faster than the old one, same profile.
- **Strata Compact on the same machine:** 17.7–21.4 tok/s, below llama.cpp with MTP, and it mixed English and Chinese into Portuguese.

## Qwen4-35B-A3B on the RTX 2070 (CUDA, 8 GB)

Full report, combinations and exported profiles (in Portuguese): [maquinas/rtx2070-debian13](maquinas/rtx2070-debian13/README.md).

- **An expert cache in VRAM pays off the most:** `-ncmoe 38` with `--moe-cache-mib` and `--moe-cache-cpu-share 0.95` took generation from 16.0 to 42.4 tok/s (prompt from 213 to 372), measured with 512 forced tokens on `/completion`. The experts left on the CPU (~17–19 GB) do not fit in the ~13 GB of free RAM; the cache keeps the most used ones in VRAM, and with share 0.95 the CPU computes most misses. Share 0 gives 27.4 tok/s; share 1.0 cuts generation by 30%.
- **2 sessions of 64K (saved profile):** context 131072, `-ncmoe 38`, KV q4_0, `-fa on`, `-ub 768`, 3100 MiB cache, share 0.95, `-no-kvu`. One chat: 32.5 tok/s, prompt at 230. Two at once: ~37 tok/s combined. A 52K-token prompt was read at 519 tok/s. Peak 7.76 GB. `-ub 768` reads the prompt 24% faster than 512; threads, `-b` and `-ncmoe` 37 or 39 changed nothing beyond noise.
- **1 session of 128K with the Multilingual-Fix LoRA:** KV q4_0, `-ub 512`, 2700 MiB cache: 25.4 tok/s, prompt at 184. Few Qwen4 layers keep KV, so 128K is only ~9% slower than 32K; what weighs on VRAM is the `-ub` compute buffer. The LoRA alone costs ~18%.
- **MTP with the expert cache does not pay off:** it takes the cache's VRAM; memory runs out or generation drops to 16 tok/s.
- **b13435 vs b13023 (CUDA):** 2×64K with a 3100 MiB cache does not start on b13435 (out of VRAM); with 2800 it does 29.0 tok/s, against 31.9 on b13023. The other profiles tied, and CUDA stayed on b13023. On the CPU engine, b13435 was slightly better for reviewer and decider (Qwen3-4B: 6.7 vs 5.4 tok/s).
- **Inkling 2 Mini:** on PolyStrata v0.2.20-poly.15 (GSQ-RCO IQ3_S, 32K) it does 35.3 tok/s, prompt at 516, with a 93% expert-cache hit rate. On llama.cpp b13023 it stays at ~4 tok/s, because the compute buffer asks for ~5.2 GB at 32K and no VRAM is left for the cache. The Strata 0.1.83 server passes `--draft off`, which `strata-poly` rejects; a wrapper that swaps it for `--no-draft` was needed.
- **Reviewer and decider next to Qwen4:**
  - the Lev decider on the CPU costs the main model ~3.6 tok/s and answers in ~3.4 s;
  - the Qwen3-4B reviewer on the CPU does 5.4 tok/s; right after each review the main model drops to ~19 tok/s until RAM settles;
  - the Qwen3-4B reviewer on the GPU fits with the main model at 32K (`-ncmoe 40`, 1000 MiB cache) and the reviewer at 12K with KV q8_0: 7.5 GB total, reviewer at 100 tok/s (55 with an 11K prompt), main model at 23–30 tok/s;
  - two large models together do not pay off: the large reviewer stays on the CPU at 1.8–3.8 tok/s.
- **Before the expert cache:** 1 session of 8K with `-ncmoe 36` and 2-token MTP (with LoRA and MTP, 15/27 on Hanoi and 286.9 s for 15 calls); 2 sessions of 16K with `-ncmoe 38` and no MTP. Strata with UD-Q4_K_XL did 4.70 tok/s, against 6.97 on llama.cpp Vulkan, and IQ4_XS on Vulkan b13002 with `-ncmoe 32` gave 4.6 tok/s.

## Strata on the RX 6600 (PolyStrata 0.2.20, HIP RDNA2)

Measured on 2026-12-15 with the same question (45–64 input tokens, 400 output) and 16K context. Profiles saved as "· RX 6600 · Strata" combinations in the launcher.

| Model | Strata | llama.cpp Vulkan b13002 | Strata profile |
|---|---|---|---|
| Qwen4-35B-A3B IQ4_XS | **29.6 tok/s** (prompt 41) | 17.4 (`-ncmoe 36`, MTP 2) | 8 threads, `--window 6` |
| Inkling 2 Mini UD-Q4_K_M | **25.3 tok/s** | 7.3 (`-ncmoe 19`) | 10 threads |
| Qwen3.6-35B-A3B UD-Q4_K_M | 15.2 tok/s (busy machine) | — | default |

- **Free RAM decides:** with ~11 GB free Qwen4 fell to 14 tok/s because some experts came from disk. With ~18–20 GB free it rose to 23–30. Close heavy apps first.
- **VRAM margin:** `STRATA_WDDM_MARGIN_MIB=256` and `--vram-reserve-mib 256` put ~1,500 Qwen4 experts on the GPU instead of ~400.
- **Threads:** 8 is best for Qwen4; 12 drops it to 13 tok/s. Inkling does best with 10.
- **Qwen4 draft window:** 6 ties 8 (default) and beats 4.
- **With a decider:** Kev-4B **on the CPU** costs little (Qwen4 22.6, Inkling 24.0; ~110 ms per decision). **On the GPU** it takes Strata's VRAM: Qwen4 falls to 2.7 tok/s.
- **Three models:** Qwen4 on Strata + gemma-4-E4B reviewer and Kev-4B decider on the CPU: Qwen4 19.0 tok/s, reviewer 11.1, ~140 ms per decision. Two Strata engines at once do not fit in 8 GB.
- **Server:** `serve/server.py` needs the tokenizer extracted from the GGUF (`tools/strata_tokenizer.py --gguf FILE --out DIR`) and `lib_dirs: ["engine/rocm/bin"]` in the config.

- **Long context on Strata (Qwen4):** with WSL shut down (23.8 GB of free RAM) and the model warmed up, 16K, 32K and 128K give the same result: **30–45 tok/s** generation, with the 7,011-token text answered in 18–25 s. With only 12–15 GB free, generation drops to 12–20 tok/s. The first two answers of each session are slower while Strata picks the VRAM experts. On llama.cpp, 64K fell to ~12 tok/s. Saved combination: "Qwen4 128K + decisor · RX 6600 · Strata". Prompts of 100K+ were not measured.
- **With free RAM (WSL shut down), warmed up, 300 tokens:**

| Model on Strata | Contexts tested | Generation |
|---|---|---|
| Qwen4-35B-A3B IQ4_XS | 16K to 512K | 30–45 tok/s (512K reserves ~14 GB of RAM) |
| Qwen3.6-35B-A3B UD-Q4_K_M | 128K | **35–43 tok/s** |
| Gemma 4 26B-A4B QAT q4_0 | 128K | 26–32 tok/s |
| Inkling 2 Mini UD-Q4_K_M | 32K to 256K | 23–27 tok/s (reads long prompts slower: 42–47 s for 7K tokens) |
| Qwen4 128K + decider (CPU) | 128K | 27–37 tok/s, ~100 ms per decision |
| Inkling 128K + decider (CPU) | 128K | 24–27 tok/s, ~90 ms per decision |
| Qwen4 128K + gemma-E4B reviewer + decider (CPU) | 128K | 23–27 tok/s; reviewer 11 tok/s; 9 GB of RAM free |

- **Parallel sessions do not pay off:** with `--parallel 2` and 3 the total fell to 10–11 tok/s combined (one session alone does ~30), because sessions compete for VRAM experts.
- **New models on Strata, 128K, warmed up (llama.cpp Vulkan 32K with `-fit on` in the last column):**

| Model | File | Strata generation | llama.cpp |
|---|---|---|---|
| **Tiel Coder 35B-A3B** (code) | UD-Q3_K_XL, 17.2 GB | **42–55 tok/s** | 17 tok/s |
| **Ornith 1.5 35B-A3B** | APEX-MTP I-Compact, 17.4 GB | **42–48 tok/s** | 21 tok/s |
| LFM2.5-24B-A2B | UD-Q4_K_XL, 14.9 GB | 32–37 tok/s (no draft) | 24 tok/s, but reads prompts at ~420 tok/s |

- **Optimizations tested on Qwen4 128K** (base: 8 threads, window 6, 256 MB margin; before loading, 7 GB used and 24.5 GB free; loaded, ~23 GB used and ~8 GB free):

| Setting | KV | MTP | Warm generation | 7K-token text |
|---|---|---|---|---|
| Base | fp16 | window 6 | 29–37 tok/s | 25 s |
| **`--vram-pool`** ✅ | fp16 | window 6 | **32–36** | **20 s** |
| `--expert-profile` (write / read) | fp16 | window 6 | 31–37 / 29–35 | 24–25 s |
| `--ram-experts-mib -1` | fp16 | window 6 | 29–34 | 25 s |
| `--kv q8_0` | **q8_0** | window 6 | 24–30, **worse** | 26 s |
| `--draft-head-q4` + `--draft-vocab-file` | fp16 | window 6 | 31–36 | 25 s |
| Qwen3.6 window 8 → **6** ✅ | fp16 | 8 → 6 | 37–46 (varies) → **41–45 (steady)** | 25 s |
| Trio: decider and reviewer with 4 threads ✅ | fp16 | window 6 | 22–27; reviewer 11.4; decision 83 ms; **2.2 GB free** | 33 s |
| Trio with 2 threads | fp16 | window 6 | 21–25; reviewer 8.2; decision 107 ms | 34 s |

- **Qwen3-Coder-30B-A3B Q4_K_M on llama.cpp Vulkan** (does not run on Strata): `-ncmoe 32`, KV q4_0, `-b/-ub 2048`, `-fit off`. 8K: 17–18 tok/s with 87 tok/s prompt; 32K: 15–16 and 47; 128K: 15 and 41; 256K: 12–15 and 36. With decider: 16 tok/s (32K); with reviewer and decider: 16 tok/s, reviewer 11.6, 6.6 GB of RAM left. Batch 2048 raised 32K prompt reading from 24 to 47 tok/s.
- **This machine's configs:** in [maquinas/rx6600](maquinas/rx6600/README.md).
- **Free RAM first:** `wsl --shutdown` (also stops Docker) returned ~10 GB and doubled Strata speed.
- **Tested with no gain on the RX 6600:** Strata without drafting (`--no-draft`) drops to 16 tok/s; on llama.cpp Vulkan, `-cmoe --moe-cache-mib 3072/4096` gives 7.7–9.0 tok/s on Qwen4 and 4.4 on Inkling, worse than `-ncmoe`.


## Colab: Tesla T4 15 GB and L4 22.5 GB (llama.cpp CUDA and Strata on Linux)

Measured on 2026-12-15/16 on Colab VMs (T4: 50 GB RAM, 8 threads). Qwen4-35B-A3B UD-IQ4_XS, Kev-4B Q4_K_M decider and Inkling 2 Mini.

| Machine and combination | VRAM | Prompt | Generation |
|---|---|---|---|
| **T4 · Qwen4 128k + decider**, `-cmoe --moe-cache-mib 5632 --moe-cache-cpu-share 0.5`, KV q8_0, ub 2048 | 14.2 GB | 351–369 | **28–34** |
| T4 · Qwen4 on Strata 0.2.32 (lookup `--spec 2`), no decider | 14.3 GB | 600–640 | 45–54 (summary), 25–29 (free text) |
| T4 · Inkling IQ4_XS on Strata, alone | 14.6 GB | 252–256 | 20–24 (llama.cpp: ~27) |
| T4 · 3 models, Qwen reviewer 64k | 12.4 GB | 324 | 15–18 (reviewer 15) |
| **L4 · Qwen4 256k + decider + Inkling Q2_K_XL reviewer 128k** (KV q8_0) | 22.2 GB | 407 | 22–26 (reviewer 52) |
| L4 · Qwen4 512k + decider, `--moe-cache-mib 6800` | 21.8 GB | 426 | 29–42 |

- **llama.cpp expert cache pays off on CUDA** (T4: from 26 to 32 tok/s); 6400 MiB overflows the T4. On the RX 6600 with Vulkan it was worse.
- **MTP on T4 and L4 does not pay off:** it speeds up summaries but cuts prompt reading ~25%.
- **Strata on the T4:** faster than llama.cpp on Qwen4, but takes the whole card and ~25 GB of RAM, leaving no room for the decider. On Inkling it was slower, because the model almost fits on the T4 and llama.cpp already does well.
- **The Launcher only uses Strata as the main model:** reviewer and decider always start a `llama-server`.
- **Decider in the Launcher:** batch = context, so it only fits on the GPU with context 1024.

## Other models measured

| Model | Machine | Settings | Generation |
|---|---|---|---|
| Gemma 4 E4B Q4_K_M | RX 6600 | `-fit on` | 43.8 tok/s (fastest) |
| gpt-oss-20b MXFP4 | RX 6600 | `-ncmoe 12 -b 1024 -ub 512 -ctk q8_0 -ctv q8_0 -fa on` | 24.6 tok/s |
| Gemma 4 26B-A4B QAT | RX 6600 (ROCm) | `-ncmoe 23 -ub 512` | 9.4 → 17.3 tok/s |
| Qwen3.6-35B-A3B MTP | RX 6600 (ROCm) | `-ncmoe 36 -ub 512 --spec-type draft-mtp` | 5.4 → 24.7 tok/s |
| Qwen3.8-27B dense | RX 6600 | — | 2.7 tok/s (does not fit in 8 GB) |
| Qwen2.5-Coder 7B Q4_K_M | RTX 2070 (Vulkan) | — | 57.7 tok/s, 46/70 on code |
| Qwen3-Coder 30B Q2_K | RTX 2070 | `-ncmoe 24`, 12K | 26.2 tok/s, 68/70 on code |
| Qwen3-Coder 30B Q2_K | RTX 2070 (CUDA) | 64K, KV q4_0, `-ncmoe 25 -ub 768` | 27.7 tok/s, prompt at 575 |
| Qwen2.5-Coder 7B Q4_K_M | RTX 2070 (CUDA) | fully on GPU, 32K, KV q8_0 | 59 tok/s, prompt at ~1,600 |

## Rules that held

- **MoE on a 6–8 GB GPU:** move experts to the CPU (`-ncmoe`) until dedicated VRAM stops spilling. Spilling into shared memory costs more than running on the CPU.
- **MTP:** start with a **2-token** draft. 3 or more only helps with a strong CPU. Turn it off with 2 or more sessions on 8 GB.
- **Expert cache (`--moe-cache-mib`):** when the experts left on the CPU do not fit in free RAM, keeping the most used ones in VRAM paid off more than pinning layers on the GPU (RTX 2070: from 16 to 42 tok/s).
- **q8_0 cache (8-bit KV):** fits more context, but on llama.cpp it did not speed up generation on these machines.
- **New engine for a new model:** check the minimum llama.cpp version before blaming the profile.
- **Decider and reviewer:** run well on the CPU (Lev, Kev-4B, Qwen2.5-Coder 7B) and leave the GPU to the main model.

## External reference: Cognix video on Qwen4 35B

Source: "6 GPUs BARATAS que AGORA rodam o Qwen 4 35B com 400K de contexto!", Cognix channel (youtube.com/watch?v=hlvFaBwgR6c). NVIDIA cards, Unsloth 4-bit Qwen4 35B A3B.

- **Strata vs llama.cpp:** in the video Strata was 1.3–2.3× faster on every card and offloads old KV cache to RAM, reaching 512K context on 8 GB. On the RTX 3060 and RTX 2070 the result was the opposite (see above). On the RX 6600, with PolyStrata 0.2.20, Strata won (see below).
- **1-token MTP on Strata:** large gains (RTX 3060 from 71 to 97 tok/s), but it takes ~1 GB of VRAM; on 8 GB, turn it off when reading very long prompts matters most.
- **8-bit KV cache:** on Strata it sped up prompts 20–37% on RTX cards and is required for 512K context with 32 GB of RAM. On llama.cpp it only increases context.
- **llama.cpp settings cited:** expert cache in VRAM, half of the uncached experts on the CPU, larger batch and 1-token MTP.
- **Memory:** dense part ~4 GB in VRAM; 32 GB of RAM allows 512K context with 8-bit KV; 1M context needs ~120 GB.

| GPU (video) | VRAM | llama.cpp default | llama.cpp tuned | Strata tuned |
|---|---|---|---|---|
| GTX 1660 Super | 6 GB | ~19 tok/s | ~24 | ~30 |
| GTX 1080 Ti | 11 GB | ~28 | ~40 | ~67 (MTP) |
| RTX 4060 | 8 GB | ~35 | ~41 | ~71 (MTP) |
| RTX 3070 | 8 GB | ~31 | ~38 | ~80 (MTP + KV8) |
| RTX 3060 | 12 GB | ~40 | ~67 | ~97 (MTP) |
| RTX 5060 + i9-14900K | 8 GB | ~33 | ~46 | ~104 (MTP) |
