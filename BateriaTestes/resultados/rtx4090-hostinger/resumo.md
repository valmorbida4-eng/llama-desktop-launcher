# RTX 4090 24 GB · Hostinger · 24/12/2026

VM com 2 núcleos de CPU, 64 GB de RAM e 100 GB de disco, Ubuntu 24.04, driver 580.196.07, 48 créditos/h. llama.cpp b13559 (CUDA 13.5) e Magnitude 0.3.51. O objetivo era comparar os dois motores com o mesmo GGUF. **A comparação não saiu**, porque o Magnitude não conseguiu usar a GPU desta VM.

## Magnitude: a limitação é da VM, não da RTX 4090

A Hostinger entrega a GPU por uma camada de compartilhamento ("haishare"), que troca a biblioteca CUDA. O Magnitude parou em duas verificações:

1. `CUDA device LUID: named symbol not found (500)`. Contornado com `motor-magnitude/tentativa-3-luid.c`.
2. `CUDA graph support probe failed: CUDA kernel loading: named symbol not found (500)`. Não foi contornado. A VM também não oferece Vulkan.

Este resultado não diz nada sobre o Magnitude numa RTX 4090 com o driver comum da NVIDIA, que não foi testada aqui. Na CPU desta VM, ele fez 1,6 tok/s no Gemma 4 26B.

## GPU dividida no tempo

A geração parava por até 1 minuto no meio da resposta (`haishare: waiting for a GPU slot`). `medidas/*.jsonl` traz `tpsSemPausa`, que desconta os intervalos acima de 1,5 s, e `pausaMs`. Em `results.jsonl`, `genTps` e `promptTps` incluem as pausas; `promptTps` não serve como velocidade real de leitura.

## llama.cpp

| Modelo | Geração sem pausas | Geração com pausa no meio | Contexto (3 códigos) | v1 | v2 curta |
|---|---|---|---|---|---|
| Gemma 4 26B QAT UD-Q4_K_XL, MTP | 141 a 144 tok/s | 11,9 | 4/4, até 249 mil tokens | 15/16 | 12/12 |
| Gemma 4 26B QAT UD-Q4_K_XL, sem MTP | 134 a 146 tok/s | 12,1 | não medido | não medido | não medido |
| Inkling 2 Mini UD-Q4_K_M | 90 tok/s | 11,9 | 1/3 (ver abaixo) | não medido | não medido |
| Qwen4 35B-A3B UD-IQ4_XS, MTP | cerca de 21 tok/s | 8,5 a 10,1 | 2/2, até 33 mil tokens | não medido | não medido |

- **Qwen4:** não cabe nos 24 GB e usou os 2 núcleos de CPU. Foi interrompido de propósito para corrigir a medição; os erros em 0.5 e 0.95 vêm dessa interrupção. Os 21 tok/s são a mediana do `tg_3s` do servidor.
- **Inkling:** em 17 e 66 mil tokens, a resposta foi cortada ainda no raciocínio (256 tokens). Isso não prova falha de memória.
- **Threads:** o llama.cpp abria 48 threads nesta VM de 2 núcleos; as medidas usam 2.

Scripts: `scripts/gpu-battery/magnitude-4090.sh` e `ponte.js`.
