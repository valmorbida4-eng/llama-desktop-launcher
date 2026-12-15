# Model tuning: what has been measured

This guide collects engine and parameter settings measured on three real machines plus a summary of one external reference. The launcher's Assistant reads this text.

- **Measured here:** numbers from tests run with the launcher on the machines below. They apply to similar machines.
- **External reference:** numbers from a video, on NVIDIA cards. Nobody checked them on these machines.

Use the launcher's **Auto tune** to reach your own numbers; the values here are a starting point.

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
- **Strata:** does not run on the RX 6600 (gfx1032); the RDNA2 package only supports gfx1030 and gfx1031.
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

- **1 session:** UD-IQ4_XS, 8K context, `-ncmoe 36`, 2-token MTP. Best variant: with the Multilingual-Fix LoRA and MTP, 15/27 on Hanoi and 286.9 s for 15 calls.
- **2 sessions of 16K:** `-ncmoe 38`, **no MTP**. With two sessions, MTP takes ~2.2 GB more VRAM and sometimes helps, sometimes slows the pair.
- **Strata on this card:** UD-Q4_K_XL at 4.70 tok/s, against 6.97 on llama.cpp Vulkan.
- Before b13023, IQ4_XS on Vulkan b13002 with `-ncmoe 32` and no MTP gave only 4.6 tok/s.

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

## Rules that held

- **MoE on a 6–8 GB GPU:** move experts to the CPU (`-ncmoe`) until dedicated VRAM stops spilling. Spilling into shared memory costs more than running on the CPU.
- **MTP:** start with a **2-token** draft. 3 or more only helps with a strong CPU. Turn it off with 2 or more sessions on 8 GB.
- **q8_0 cache (8-bit KV):** fits more context, but on llama.cpp it did not speed up generation on these machines.
- **New engine for a new model:** check the minimum llama.cpp version before blaming the profile.
- **Decider and reviewer:** run well on the CPU (Lev, Kev-4B, Qwen2.5-Coder 7B) and leave the GPU to the main model.

## External reference: Cognix video on Qwen4 35B

Source: "6 GPUs BARATAS que AGORA rodam o Qwen 4 35B com 400K de contexto!", Cognix channel (youtube.com/watch?v=hlvFaBwgR6c). NVIDIA cards, Unsloth 4-bit Qwen4 35B A3B.

- **Strata vs llama.cpp:** in the video Strata was 1.3–2.3× faster on every card and offloads old KV cache to RAM, reaching 512K context on 8 GB. **On these machines the result was the opposite** (see RTX 3060 and RTX 2070 above), and Strata does not run on the RX 6600.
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
