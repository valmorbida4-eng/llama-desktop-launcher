# Mistral 5 Nano 95B de 2 bits e Qwen4 no PolyStrata, até 512K

25 e 26/12/2026. RTX 2070 8 GB a 125 W, i7-9700K a 70 W e 75% da velocidade, 32 GB de RAM. Nano (UD-IQ2_XXS) no poly.18 com `STRATA_POLY_MIRROR=0`; Qwen4 (UD-IQ4_XS) no poly.17. Contexto em `--kv q8_0` e decisor `lev` no processador. Uma medida de cada.

| Modelo | Janela | Códigos | Leitura | Tempo até a resposta | Resposta cheia | Perguntas curtas | Com o decisor | RAM mínima |
|---|---|---|---|---|---|---|---|---|
| Qwen4 | 128K | 3/3 | 648 tok/s | 3 min | 45 tok/s | 67 tok/s | 34 a 35 | 10,3 GB |
| Qwen4 | 256K | 3/3 | 617 tok/s | 6 min 28 s | 44 tok/s | 70 tok/s | 26 a 35 | 9,9 GB |
| Qwen4 | 512K | falhou: faltaram 16 MiB de VRAM | – | – | – | 72 tok/s | 30 a 34 | 10,1 GB |
| Nano | 128K | 3/3 | 90 tok/s | 22 min 35 s | 28 tok/s | 43 tok/s | 14 a 19 | 23,8 GB |
| Nano | 256K | 3/3 | 86 tok/s | 48 min 27 s | 24 tok/s | 42 tok/s | 14 a 18 | 23,7 GB |
| Nano | 512K | 3/3 | 72 tok/s | 1 h 58 min | 18 tok/s | 44 tok/s | 17 a 20 | 23,7 GB |

Nada foi medido entre 256K e 512K no Qwen4, e as baterias dele não foram repetidas com `--kv q8_0`.

**Notas do Nano (uma rodada de cada bateria, 28K):** v1 16/16, v2 curta 12/12, v2 longa 23/24 (errou `l-instr-restricoes`). Nos 5 testes novos, 8/10: as notas estão em `../../../testes-novos-locais/`.

**Ajuste em 8K:** 8 threads com `fp16`, 44,1 tok/s; 8 threads com `q8_0`, 42,2; 7 threads com `q8_0`, 41,4. Mudar `--prompt-batch` e as rotas de leitura não acelerou a leitura (88 a 91 tok/s).

Medidas em `medidas.jsonl`, `replica-contexto.jsonl` e `nano-ajuste.json`.
