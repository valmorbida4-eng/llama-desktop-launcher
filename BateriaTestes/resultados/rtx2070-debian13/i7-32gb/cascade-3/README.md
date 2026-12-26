# Nemotron Cascade 3 30B-A3B

RTX 2070 8 GB com i7-9700K e 32 GB (Debian), 26/12/2026. Arquivo Q4_K_M, llama.cpp b13591, contexto de 28K, `-ncmoe 99 --moe-cache-mib 3100 --moe-cache-cpu-share 0.95 -ub 768`. Placa entre 125 e 150 W, processador a 75%. Cerca de 36 tok/s.

| Ajuste | v1 | v2 curta | v2 longa | Total | Cortadas | Tempo | Arquivos |
|---|---|---|---|---|---|---|---|
| Padrão das baterias (0,3), sem limite | 14/16 | 6/12 | 9/24 | **29/52** | 18 | 54 min | `padrao-*.json` |
| Padrão, raciocínio até 4.096 | 14/16 | 6/12 | 13/24 | **33/52** | 7 | 47 min | `padrao-limite-4096-*.json` |
| Padrão, raciocínio desligado | 11/16 | 7/12 | 7/24 | **25/52** | 0 | 7 min | `padrao-desligado-*.json` |
| NVIDIA (1,0 e top_p 0,95), KV `f16` | 14/16 | 10/12 | 18/24 | **42/52** | 6 | 35 min | `nvidia-kv-f16-*.json` |
| NVIDIA, KV `f16`, raciocínio limitado | 15/16 | 10/12 | 21/24 | **46/52** | 1 | 33 min | `nvidia-kv-f16-limitado-*.json` |

- **A nota comparável com os outros modelos é a do padrão, 29/52.** A v2 longa dessa linha é a rodada refeita, que substitui a primeira (7/24).
- **A última linha é a mesma receita da VM Linux**, com `--reasoning-budget` de 2.048 na v1 e na v2 curta, 4.096 na v2 longa e 1.024 nas 4 perguntas de contexto. Deu 46/52 nas duas máquinas.
- Nas linhas "Padrão", o contexto fica comprimido (KV `q4_0`). Os valores da NVIDIA e o KV `f16` mudaram juntos: não dá para separar o efeito de cada um.
- **Testes novos, no ajuste padrão:** não passou. Interrompido com 6 respostas feitas e nenhuma certa: 4 passaram de 900 s e 2 foram cortadas em 30.000 tokens. As outras 4 não rodaram. Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
- Uma rodada por ajuste.

## Contexto cheio, com 8 mil tokens livres para a resposta

Teste dos 3 códigos, com os valores da NVIDIA.

| Janela | Tokens lidos | Códigos | Leitura (tok/s) | Até o 1º token | Geração (tok/s) | KV | Cache de experts (MiB) | VRAM (MiB) |
|---|---|---|---|---|---|---|---|---|
| 32K | 28.891 | 3/3 | 312,5 | 93 s | 35,6 | `f16` | 3100 | 6.309 |
| 64K | 57.906 | 3/3 | 304 | 191 s | 35,2 | `f16` | 3100 | 6.549 |
| 128K | 117.900 | 3/3 | 286,4 | 412 s | 32,4 | `f16` | 3100 | 7.029 |
| 256K | 239.832 | 3/3 | 248,7 | 965 s | 28,7 | `f16` | 2300 | 7.191 |
| 512K | 489.946 | 0/3 | 206 | 2.378 s | 10,1 | `q4_0` | 2300 | 7.517 |

Em 256K foi preciso reduzir o cache de experts. Em 512K o KV `f16` não coube; com `q4_0` abriu, mas errou os três códigos. Sem folga para a resposta e no ajuste padrão, a janela de 32K também falhou: os códigos só apareceram no raciocínio.

`ajustes.jsonl` traz as velocidades de cada ajuste testado.
