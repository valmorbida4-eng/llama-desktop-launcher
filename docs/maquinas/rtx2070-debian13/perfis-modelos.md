# Perfis dos modelos: máquina remota (i3-8100, 16 GB, RTX 2070 8 GB)

Exportado do `settings.json` do Llama Desktop Launcher em 2026-12-16. Para cada perfil llama.cpp, estão os argumentos que o launcher gera (Sessões = 2 no perfil de 2 sessões; 1 nos outros). Os perfis Vulkan são de antes destes ajustes.

## Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M.gguf (vulkan)

`~/Models/GGUF/Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M.gguf`

```
-m ~/Models/GGUF/Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M.gguf -fit on -c 8192 --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf (vulkan)

`~/Models/GGUF/Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf`

```
-m ~/Models/GGUF/Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf -fit off -ngl 99 -c 24576 -ctk q8_0 -ctv q8_0 -fa on --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf (cuda)

`~/Models/GGUF/Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf`

```
-m ~/Models/GGUF/Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf -fit on -c 8192 -ctk q8_0 -ctv q8_0 -fa on --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf (vulkan)

`~/Models/GGUF/Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf`

```
-m ~/Models/GGUF/Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf -fit off -ngl 66 -c 8192 -fitt 400 -t 2 -ctk q8_0 -ctv q8_0 -fa on --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen4-35B-A3B-Q4_K_M.gguf (vulkan)

`~/Models/GGUF/Qwen4-35B-A3B-Q4_K_M.gguf`

```
-m ~/Models/GGUF/Qwen4-35B-A3B-Q4_K_M.gguf -fit on -c 12288 -dev Vulkan0 -ncmoe 32 -ctk f16 -ctv f16 --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen4-35B-A3B-IQ4_XS.gguf (vulkan)

`~/Models/GGUF/Qwen4-35B-A3B-IQ4_XS.gguf`

```
-m ~/Models/GGUF/Qwen4-35B-A3B-IQ4_XS.gguf -fit on -c 16384 -dev Vulkan0 -ncmoe 32 -ctk f16 -ctv f16 --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf (vulkan)

`~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf`

```
-m ~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf -fit on -c 12288 -dev Vulkan0 -ncmoe 24 -ctk f16 -ctv f16 --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf (cuda)

`~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf`

```
-m ~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q2_K.gguf -fit on -c 65536 -dev CUDA0 -ncmoe 25 -ub 768 -ctk q4_0 -ctv q4_0 -fa on --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf (vulkan)

`~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf`

```
-m ~/Models/GGUF/Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf -fit on -c 8192 -dev Vulkan0 -ncmoe 36 -ctk f16 -ctv f16 --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-1-sessao-MTP-LoRA-00001-of-00002.gguf (cuda)

`~/Models/GGUF/Qwen4-Unsloth-IQ4/Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-1-sessao-MTP-LoRA-00001-of-00002.gguf`

```
-m ~/Models/GGUF/Qwen4-Unsloth-IQ4/Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-1-sessao-MTP-LoRA-00001-of-00002.gguf -fit on -c 131072 -dev CUDA0 -ncmoe 38 --moe-cache-mib 2700 --moe-cache-cpu-share 0.95 -ub 512 -ctk q4_0 -ctv q4_0 -fa on -no-kvu --lora ~/.local/state/qwen4-download/unsloth-updated/shards/qwen4-35b-a3b-multilingual-fix.gguf --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 1
```

## Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf (cuda)

`~/Models/GGUF/Qwen4-Unsloth-IQ4/Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf`

```
-m ~/Models/GGUF/Qwen4-Unsloth-IQ4/Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf -fit on -c 131072 -dev CUDA0 -ncmoe 38 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768 -ctk q4_0 -ctv q4_0 -fa on -no-kvu --alias modelo-local --host 127.0.0.1 --port 8080 --parallel 2
```

## strata-inkling-2-mini-poly.json (strata)

`~/.local/share/polystrata/launcher/strata-inkling-2-mini-poly.json`

```json
{
  "version": 2
}
```

## Revisor e decisor (conjunto)

```json
{
  "roleEngines": {
    "reviewer": "~/.config/llama-desktop-launcher/engines/b13435-cpu",
    "decider": "~/.config/llama-desktop-launcher/engines/b13435-cpu"
  },
  "conjunto": {
    "useDecider": true,
    "useReviewer": true
  }
}
```

## Atualizações de 2026-12-18

- Revisor e decisor passaram para o motor CPU **b13435** (antes b11514). O motor CUDA continua na b13023.
- Novo perfil do **Qwen3-4B-Q4_K_M** no CUDA b13023: Cache K `q8_0`, Cache V `q8_0`, Flash Attention `on`; o resto fica no automático. Ele é usado pelo revisor na GPU.
- Combinação **Qwen4 + revisor Qwen3-4B (GPU)**: o contexto do revisor passou de 8192 para **12288**. Medido com os dois no ar: 7,5 GB de VRAM (sobram ~200–300 MiB). Revisor a 100 tok/s em pedido curto e 55 tok/s com prompt de 11K. Principal a 23–30 tok/s em pedido curto e 10,7 tok/s com prompt de 18K.
