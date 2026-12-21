# Teste dos 3 códigos — RTX 2070 8 GB (2026-12-21)

**Máquina nova:** i7-9700K (8 núcleos), 32 GB de RAM, RTX 2070 8 GB, Debian 13. Mesma placa, mesmo disco e mesmos modelos da pasta-mãe, mas com o processador e a RAM trocados (antes: i3-8100 com 16 GB). Os ajustes salvos ainda são os medidos na máquina de 16 GB.

- Motores: llama.cpp b13023 (CUDA) e PolyStrata 0.2.20-poly.16.
- Cada modelo roda sozinho, com o ajuste salvo no launcher e só a janela (`-c`) trocada. O prompt ocupa ~90% da janela.
- No PolyStrata, sobe uma vez com `--max-context` grande e testa alvos crescentes.
- Limites: `TIMEOUT_S=2400`, `MIN_TG=9`, `MAX_TOKENS=4000`. No complemento, `MIN_RAM_GB=0`.
- Script: `BateriaTestes/contexto-3codigos/contexto-3codigos.js`. Orquestrador: `rodar-contexto.js`, que usa os módulos do launcher para montar os argumentos.

| Modelo | Motor / ajuste | Maior janela que passou | Leitura | Até o 1º token | Geração com a janela cheia | Onde parou |
|---|---|---|---|---|---|---|
| **Inkling 2 Mini IQ3_S** | PolyStrata, KV q8_0 | **~236K** | 290 tok/s | 785 s | **15,2 tok/s** | maior alvo testado |
| Gemma 4 E4B Q4_K_M | llama.cpp | **128K** | **1542 tok/s** | 77 s | **41,7 tok/s** | maior janela testada |
| Tiel Coder 35B-A3B IQ3_XXS | llama.cpp, cache de especialistas | 128K | 403 tok/s | 292 s | 25,9 tok/s | 256K não carregou (VRAM) |
| Ornith 1.5 35B-A3B I-Compact | llama.cpp, cache de especialistas | 128K | 348 tok/s | 339 s | 25,6 tok/s | 256K não carregou (VRAM) |
| Gemma 4 26B q4_0 | llama.cpp, fit, KV q4 | 128K | 397 tok/s | 297 s | 19,1 tok/s | maior janela testada |
| Qwen4 35B-A3B IQ4_XS | llama.cpp, perfil "1 sessão 128K" (LoRA) | 128K | 286 tok/s | 412 s | 18,7 tok/s | 256K não carregou (VRAM) |
| Qwen2.5-Coder-7B Q4_K_M | llama.cpp | 32K | 1109 tok/s | 27 s | 54,3 tok/s | maior janela testada |
| Jan-Nano 2×4B Q4_K_M | llama.cpp | 16K | 1274 tok/s | 12 s | 50,4 tok/s | 32K não carregou (VRAM, KV f16) |
| LFM2.5 8B-A1B Q4_K_M | llama.cpp | 32K | 4403 tok/s | 7 s | 176 tok/s | 64K: 0/3 códigos |
| Qwen3-Coder-30B-A3B Q2_K | llama.cpp | — | 570 tok/s | 52 s | 20,6 tok/s | 32K: 2/3 (perdeu o do começo) |
| Qwen3-4B Q4_K_M | llama.cpp, raciocínio 1024 | — | 1259 tok/s | 23 s | 49,7 tok/s | 32K: 2/3 (perdeu o do fim) |

Janelas menores (todas passaram 3/3):

| Modelo | Janela | Leitura | Geração com a janela cheia |
|---|---|---|---|
| Qwen4 (perfil 2 sessões × 64K) | 32K / 64K | 429 / 401 tok/s | 33,8 / 27,9 tok/s |
| Ornith | 32K / 64K | 400 / 401 tok/s | 39,7 / 33,9 tok/s |
| Tiel | 32K / 64K | 524 / 475 tok/s | 42,9 / 34,6 tok/s |
| Gemma 4 E4B | 32K / 64K | 2857 / 2224 tok/s | 65,0 / 54,8 tok/s |
| Gemma 4 26B | 32K / 64K | 591 / 513 tok/s | 29,3 / 25,0 tok/s |
| Inkling 2, KV q8_0 | ~29K / ~58K / ~118K | 473 / 447 / 381 tok/s | 36,9 / 31,8 / 24,1 tok/s |
| Inkling 2, KV fp16 | ~29K / ~58K / ~118K | 625 / 625 / 582 tok/s | 36,2 / 31,3 / 20,9 tok/s |

Observações:
- **Qwen4:** o perfil de 2 sessões × 64K não carrega com uma conversa só de 128K. O buffer de processamento cresce e não cabe nos 8 GB. O perfil de 1 sessão (lote 512, cache de especialistas 2700 MiB) passa em 128K.
- **Inkling 2:** com KV q8_0 chega a ~236K, a única janela acima de 128K que passou nesta placa. Em fp16 a leitura é mais rápida, mas este teste parou em ~118K. Arquivos: `Inkling-2-Mini-IQ3_S-PolyStrata.jsonl` (fp16) e `...-kv-q8_0.jsonl`.
- **Modelos grandes:** pararam no limite da VRAM, não por perderem códigos. Os pequenos que falharam perderam códigos de fato.
- **Efeito da RAM:** na máquina antiga, de 16 GB, o Qwen4 em 32K gerava 23 tok/s com a janela cheia e lia a 247 tok/s. Com 32 GB, ficou em 33,8 e 429 tok/s.
- **O que não vale:** uma primeira tentativa, na máquina de 16 GB, foi cortada por um limite de 180 s herdado de outro script. Não está aqui.
