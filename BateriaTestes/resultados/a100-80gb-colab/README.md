# Resultados: NVIDIA A100 80 GB · Google Colab

| Item | Valor |
|---|---|
| Placa | NVIDIA A100-SXM4-80GB (81920 MiB); driver 580.82.07 |
| Processador | 12 vCPU |
| RAM | 167 GB |
| Sistema | máquina virtual Linux do Google Colab |
| Motor | llama.cpp b13591, CUDA 12.8 (pacote oficial) |
| Launcher | 0.44.1, sem tela; cada modelo foi iniciado por ele |
| Contexto das baterias | 28672 |
| Data | 23/12/2026 |
| Baterias | branch `resultados-testes`, scripts do commit `91f2fc1`, sem alterações |

Os seis modelos rodaram com todas as camadas na placa. Foram duas sessões: a primeira caiu depois do Nemotron Bolt e dos ajustes do NemoChonk, e a segunda fez o resto, em outra placa do mesmo tipo.

## Origem dos modelos

| Modelo | Repositório no Hugging Face |
|---|---|
| NemoChonk Nano 95B-A7B Preview | `unsloth/NemoChonk-Nano-95B-A7B-Preview-GGUF` |
| Nemotron 3.5 Super VL 120B-A12B | `unsloth/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-GGUF` |
| Ornith 1.5 122B | `unsloth/Ornith-1.5-122B-GGUF` |
| Qwen3.8 Flash Next | `unsloth/Qwen3.8-Flash-Next-GGUF` |
| Laguna S 2.1 | `unsloth/Laguna-S-2.1-GGUF` |
| Nemotron 3.5 Bolt 74B-A9B | `unsloth/NVIDIA-Nemotron-3.5-Bolt-74B-A9B-GGUF` |

## Como o ajuste foi escolhido

Cada ajuste é a média das duas últimas de quatro respostas. Entre os que ficam a até 3% da maior geração, vale o que lê mais rápido.

## Pastas

- `v1/`, `v2-curta/`, `v2-longa/`: JSON das baterias, sem edição. Nenhuma pergunta estourou o tempo.
- `contexto-3codigos/`: janela cheia em 32K, 64K e 128K.
- `visao/`: leitura de documentos fictícios por imagem.
- `ajustes/`: velocidade, VRAM e parâmetros de cada ajuste, um JSON por modelo. `argumentos.jsonl` traz a linha completa do motor em cada ajuste e marca o usado nas baterias (`usado_nas_baterias`). A linha foi montada pelo código do launcher 0.44.1 a partir do perfil salvo e conferida com o log do motor; ficaram de fora só o caminho do modelo, o endereço e a porta. O contexto cheio usou o mesmo ajuste, com `-c` do tamanho da janela.
- `ajustes/Clef-2-Q4_K_M.json`: tentativa que não se aplica. O Clef 2 é um modelo de decisão, e o launcher se recusa a ligá-lo como conversa.
- `RESUMO.md`: tabelas e revisão dos erros.
- `nano-programacao/`: Mistral 5 Nano 95B em 4 bits nos testes de programação: 7 de 8 com o raciocínio limitado a 22.500 tokens (28/12/2026).
