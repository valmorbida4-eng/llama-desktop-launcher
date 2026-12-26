# Nemotron Cascade 3 30B: pensamento e janelas cheias

Nemotron-Labs-Cascade-3-30B-A3B Q4_K_M, 26/12/2026. A nota comparável com os outros modelos é a padrão.

RTX 2070 8 GB a 165 W, 32 GB de RAM, llama.cpp b13591, `-ncmoe 99 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768`. Velocidade: 37,1 tok/s. Placa até 71 °C, sem quedas.

## Nota padrão (comparável com os outros modelos)

Temperature 0.3, KV q4_0, pensamento ligado sem limite.

| Teste | Resultado |
|---|---|
| v1 / v2 curta / v2 longa | 14/16, 9/12, 11/24 = **34/52** (12 respostas cortadas) |
| 5 testes novos, 2 rodadas | **0/10** (todas cortadas em 30.000 tokens) |
| 32K cheio, sem folga | **0/3** (os códigos só apareceram no raciocínio) |

## Conferência (não substitui a nota padrão)

Temperature 1.0 e top_p 0.95, valores da NVIDIA, com KV f16. Uma rodada de cada.

| Pensamento | v1 | v2 curta | v2 longa | Total | Cortadas | Tempo |
|---|---|---|---|---|---|---|
| Sem limite | 14/16 | 11/12 | 17/24 | 42/52 | 5 (1 em teste sem nota) | 30,5 min |
| Limitado | 15/16 | 11/12 | 20/24 | **46/52** | 0 | 30,4 min |
| Desligado | 10/16 | 7/12 | 7/24 | 24/52 | 1 | 7,8 min |

Limite do pensamento (`--reasoning-budget`): 2.048 na v1 e na v2 curta, 4.096 na v2 longa e 1.024 nos quatro testes de contexto da v2 longa. O modelo só liga ou desliga o pensamento (`enable_thinking`); não tem níveis. Nenhum tempo esgotado; a regra de parar com 3 seguidos não foi acionada.

Janelas cheias, com 8K de folga para a resposta e pensamento sem limite:

| Janela | Tokens | Códigos | Leitura tok/s | Até o 1º token | Resposta tok/s | Cache / KV | VRAM MiB |
|---|---|---|---|---|---|---|---|
| 32K | 28.891 | 3/3 | 340,3 | 84,9 s | 38,2 | 3100 / f16 | 6.300 |
| 64K | 59.877 | 3/3 | 327,1 | 183,1 s | 37,8 | 3100 / f16 | 6.540 |
| 128K | 117.900 | 3/3 | 312,8 | 376,9 s | 35,9 | 3100 / f16 | 7.020 |
| 256K | 239.832 | 3/3 | 255,8 | 937,7 s | 30,7 | 2300 / f16 | 7.182 |
| 512K | 489.946 | 0/3 | 226,8 | 2.160,2 s | 10,8 | 2300 / q4_0 | 7.510 |

Em 512K o KV f16 não carregou, então não dá para separar o efeito do tamanho do efeito da compressão.

## Arquivos

- `sem-limite-*`, `limitado-*` e `desligado-*`: JSON das baterias de conferência, sem edição. O número é o valor de `--reasoning-budget`. Os quatro testes de contexto da v2 longa limitada estão em `limitado-1024-v2-longa-contextos.json`.
- `janelas-com-folga.jsonl`: janelas cheias de 32K a 512K.
- A nota padrão está nas pastas `v1/`, `v2-curta/`, `v2-longa/`, `ajustes/` e `contexto-3codigos/`, no arquivo `Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_M`.
- As notas dos 5 testes novos estão em `testes-novos/notas-cascade-3.csv`, sem enunciados nem respostas.
