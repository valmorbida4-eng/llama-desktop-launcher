# Resultados: RTX 2070 8 GB · VM Linux

| Item | Valor |
|---|---|
| Placa | NVIDIA RTX 2070, 8 GB, passada direto para a VM; driver 595.112.07 |
| Processador | 8 vCPU de um i7-11700K |
| RAM | 32 GB |
| Sistema | Ubuntu 24.04 |
| Motor | llama.cpp b13591, CUDA 12.8 (pacote oficial) |
| Contexto das baterias | 28672 |
| Data | 22/12/2026 |
| Baterias | branch `resultados-testes`, commit `541c0c8`, sem alterações |

## Condições que mudam a velocidade

O computador hospedeiro reiniciou sozinho em 22/12, durante um teste com processador e placa em carga. Depois disso, os testes seguiram com limites:

| Grupo | Placa | Processador |
|---|---|---|
| LFM2.5, Gemma 4 E4B, Coder-7B, Qwen3-4B | 175 W, com um download em andamento | sem limite, mas o modelo roda todo na placa |
| Muse-Glimmer UD-IQ2_XXS | 175 W | sem limite, threads padrão |
| Jan-Nano | 175 W | sem limite, mas o modelo roda todo na placa |
| Imagens, Qwen4 com DFlash e Flint v1.1 | 150 W; as imagens rodaram com um download em andamento | 4 threads nos que usam o processador e frequência limitada pela temperatura |
| Todos os outros | 125 W | 4 threads (`-t 4 -tb 4`) e frequência limitada pela temperatura, entre 50% e 90% |

Depois das baterias, repeti a medida a 175 W, com os mesmos ajustes e 4 threads: Qwen4 46,7 → 47,5 tok/s e Ornith 65,9 → 66,4 tok/s, diferença dentro da variação normal. O efeito de liberar o processador não foi medido.

## Medidas do Qwen4 que não valem para comparar

Em `ajustes/Qwen4-35B-A3B-UD-IQ4_XS.jsonl`, as medidas `cache2700-r1`, `cache3100-r2`, `cache2700-aquece` e `cache3100-r4` foram feitas com o modelo ainda sendo lido do disco e saíram entre 17 e 28 tok/s. A primeira `cache3100` (31,6 tok/s), logo após a cópia do arquivo, tem o mesmo problema. As válidas são a primeira `cache2700`, `cache2700-r3`, `cache3100-r5` e `cache2700-r6`.

## Pastas

- `v1/`, `v2-curta/`, `v2-longa/`: JSON das baterias, sem edição. `*-raciocinio-1024-repeticao.json` refaz só as perguntas que estouraram o tempo, com `--reasoning-budget 1024`.
- `contexto-3codigos/`: janela cheia em 32K, 64K e 128K.
- `ajustes/`: velocidade de cada ajuste (média das duas últimas de 4 respostas). `imagens.jsonl` traz os ajustes usados na leitura de documentos.
- `baixa-velocidade.jsonl`: modelos abaixo de 9 tok/s.
- `RESUMO.md`: tabela e revisão dos erros.

- `visao/`: leitura de documentos por imagem no Qwen4, Gemma 4 26B e Gemma 4 E4B, sem raciocínio, e no Mistral 5 Nano (NemoChonk 95B), que raciocina: vale o nível e o limite do nome do arquivo e do campo `config`, não o campo `raciocinio`. Em `visao/nano-contextos/`, o Nano com imagem em 128K, 256K e 512K.
- `motores/`: PolyStrata (velocidade e qualidade) e Strata (só velocidade), de 23 e 24/12/2026.
- `testes-novos/`: notas dos 5 testes novos (23 a 25/12/2026), sem enunciados nem respostas.
- `magnitude/`: motor Magnitude 0.3.52 com o Qwen4, o Ornith e o Inkling 2 (25/12/2026).
- `cascade-3/`: Nemotron Cascade 3 com pensamento sem limite, limitado e desligado, e janelas cheias de 32K a 512K (26/12/2026).
- `qwen4-niveis/`: Qwen4 no PolyStrata com o pensamento em `low`, `high`, `xhigh` e desligado; velocidade no llama.cpp com 4, 6 e 8 threads (26/12/2026).
- `bonsai-niveis/`: Ternary Bonsai 2.5 27B em `low`, `medium` e `xhigh` (26 e 27/12/2026).
- `bonsai-ptq1/`: Ternary Bonsai 2.5 27B PTQ1_0 no motor PrismML, 50/52 e 8/10 (27/12/2026).
- `loyal-6gb/`: Loyal 6GB, 43/52; não passou nos testes novos (27/12/2026).
- `qwen4-fable5/`: Qwen4 Fable-5, 49/52, 4/10 nos testes novos e 3/8 em programação (27/12/2026).
- `agent-venus/`: Agent-Venus 35B, 50/52, 5/10 nos testes novos e 3/8 em programação (27/12/2026).
- `programacao/`: Mistral 5 Nano 7/8, Inkling 2 5/8 e Tiel 4/8 em programação, e a comparação em três máquinas (28/12/2026).
- `revisor-nano/`: Mistral 5 Nano como revisor do Qwen4, de 24 para 29 certas em 36 (28/12/2026).
