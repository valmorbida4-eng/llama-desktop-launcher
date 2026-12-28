# Resultados: NVIDIA L4 24 GB · Google Colab

| Item | Valor |
|---|---|
| Placa | NVIDIA L4, 22,5 GB utilizáveis (23034 MiB); driver 580.82.07 |
| Processador | 12 vCPU |
| RAM | 53 GB |
| Sistema | máquina virtual Linux do Google Colab |
| Motor | llama.cpp b13591, CUDA 12.8 (pacote oficial) |
| Launcher | 0.44.1, sem tela; cada modelo foi iniciado por ele |
| Contexto das baterias | 28672 |
| Data | 23/12/2026 |
| Baterias | branch `resultados-testes`, commit `91f2fc1`, sem alterações |

Os seis modelos rodaram inteiros na placa, numa sessão só.

## Origem dos modelos

| Modelo | Repositório no Hugging Face |
|---|---|
| Gemma 4 31B QAT | `unsloth/gemma-4-31B-it-qat-GGUF` |
| Nemotron 3.5 Lightning 30B-A3B | `unsloth/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-GGUF` |
| North Mini Code 1.0 | `unsloth/North-Mini-Code-1.0-GGUF` |
| Flint v1.1 | `unsloth/flint-v1.1-GGUF` |
| Laguna XS 2.1 | `lmstudio-community/Laguna-XS-2.1-GGUF` |
| Granite 4.2 30B | `lmstudio-community/granite-4.2-30b-GGUF` |

## Como o ajuste foi escolhido

Cada ajuste é a média das duas últimas de quatro respostas. Entre os que ficam a até 3% da maior geração, vale o que lê mais rápido.

## Pastas

- `v1/`, `v2-curta/`, `v2-longa/`: JSON das baterias, sem edição. `*-raciocinio-1024-repeticao.json` refaz só as perguntas que estouraram o tempo, com `--reasoning-budget 1024`; não muda a nota.
- `contexto-3codigos/`: janela cheia em 32K, 64K e 128K, parando na primeira que falha, não carrega ou fica abaixo de 9 tok/s. `*.nao-carregou-128K.txt` guarda o erro do motor.
- `visao/`: leitura de documentos fictícios por imagem.
- `ajustes/`: velocidade, VRAM e parâmetros de cada ajuste, um JSON por modelo. `argumentos.jsonl` traz a linha completa do motor em cada ajuste e marca o usado nas baterias (`usado_nas_baterias`). A linha foi montada pelo código do launcher 0.44.1 a partir do perfil salvo e conferida com o log do motor; ficaram de fora só o caminho do modelo, o endereço e a porta. O contexto cheio usou o mesmo ajuste, com `-c` do tamanho da janela.
- `RESUMO.md`: tabelas e revisão dos erros.

- `muse-coder393/`: Muse Coder393 comparado com o Muse original, com 4 testes de programação (27/12/2026).
- `qwen38-programacao/`: Qwen 3.8 27B nos testes de programação; não passou (28/12/2026).

## Qwen4 e Mistral 5 Nano juntos

Prova curta de 28/12/2026, em `par-qwen4-nano/`: os dois couberam juntos.
