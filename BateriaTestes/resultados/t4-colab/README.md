# Resultados: Tesla T4 15 GB · Google Colab

| Item | Valor |
|---|---|
| Placa | NVIDIA Tesla T4, 15 GB (15360 MiB); driver 580.82.07 |
| Processador | 2 vCPU |
| RAM | 12,7 GB |
| Sistema | máquina virtual Linux do Google Colab |
| Motor | llama.cpp b13591, CUDA 12.8 (pacote oficial) |
| Launcher | 0.44.1, sem tela; cada modelo foi iniciado por ele |
| Contexto das baterias | 28672 |
| Data | 22 e 23/12/2026 |
| Baterias | branch `resultados-testes`, commit `91f2fc1`, sem alterações |

Os nove modelos rodaram inteiros na placa. O teste foi feito em três sessões do Colab, todas com a mesma placa e a mesma RAM.

## Origem dos modelos

| Modelo | Repositório no Hugging Face |
|---|---|
| Muse-Glimmer 1.5 30B e o auxiliar DFlash | `unsloth/Muse-Glimmer-1.5-30B-GGUF` |
| Gemma 4 12B QAT | `lmstudio-community/gemma-4-12B-it-QAT-GGUF` |
| Gemma 4 E4B | `unsloth/gemma-4-E4B-it-GGUF` |
| Gemma 4 E4B heretic | `mradermacher/gemma-4-E4B-it-heretic-GGUF` |
| Qwen3-4B | `Qwen/Qwen3-4B-GGUF` |
| Qwen3.5-9B | `lmstudio-community/Qwen3.5-9B-GGUF` |
| Jan-Nano 2x4B | `mradermacher/Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II-GGUF` |
| LFM2.5 8B-A1B | `LiquidAI/LFM2.5-8B-A1B-GGUF` |
| Qwen2.5-Coder-7B | `bartowski/Qwen2.5-Coder-7B-Instruct-GGUF` |

## Como o ajuste foi escolhido

Cada ajuste é a média das duas últimas de quatro respostas. Entre os que ficam a até 3% da maior geração, vale o que lê mais rápido. No Muse-Glimmer valeu só a maior geração.

## Pastas

- `v1/`, `v2-curta/`, `v2-longa/`: JSON das baterias, sem edição. `*-raciocinio-1024-repeticao.json` refaz só as perguntas que estouraram o tempo, com `--reasoning-budget 1024`; não muda a nota.
- `contexto-3codigos/`: janela cheia em 32K, 64K e 128K, parando na primeira que falha.
- `visao/`: leitura de documentos fictícios por imagem.
- `ajustes/`: velocidade, VRAM e parâmetros de cada ajuste, um JSON por modelo. `argumentos.jsonl` traz a linha completa do motor em cada ajuste e marca o usado nas baterias (`usado_nas_baterias`). A linha foi montada pelo código do launcher 0.44.1 a partir do perfil salvo e conferida com o log do motor; ficaram de fora só o caminho do modelo, o endereço e a porta. O contexto cheio usou o mesmo ajuste, com `-c` do tamanho da janela. No Muse-Glimmer, as imagens rodaram com `-fitt 2600`, KV q8 e esforço `low`.
- `baixa-velocidade.jsonl`: modelos abaixo de 9 tok/s.
- `RESUMO.md`: tabelas e revisão dos erros.

`bonsai-qwen38-27b/`: Bonsai 2.5 27B (PTQ1_0 e Q2_0) e Qwen 3.8 27B (UD-Q2_K_XL e UD-IQ3_S), de 26 e 27/12/2026: baterias, contexto cheio, imagens e notas dos testes novos.
