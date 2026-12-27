# gpt-oss-20b e Ternary Bonsai: níveis de pensamento

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 27/12/2026. gpt-oss-20b no llama.cpp b12359 Vulkan (contexto 40K, 14 camadas de especialistas na CPU); Ternary Bonsai 2.5 27B PTQ1_0 no llama.cpp da Prism b12232, HIP (contexto 32K).

Só os 5 testes novos, 2 rodadas por nível, com 900 s e 30.000 tokens por resposta. As baterias v1 e v2 não foram repetidas por nível. Não rodaram o `low` do gpt-oss nem o `medium` do Bonsai.

| Modelo | Nível | Testes novos | Sem tempo | Erradas | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | low | **7/10** | 3 | 0 | 112,7 | 681 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | xhigh (padrão) | **6/10** | 4 | 0 | 117,7 | 683 |
| gpt-oss-20b-MXFP4 | medium (padrão) | **4/10** | 2 | 4 | 77,9 | 329 |
| gpt-oss-20b-MXFP4 | high | **0/10** | 10 | 0 | 150 | 900 |

- **Ternary Bonsai:** toda resposta que terminou no tempo acertou. `low` e `xhigh` ficaram a 1 acerto de distância, o que pode ser acaso; o `low` é um pouco mais rápido.
- **gpt-oss-20b:** no `high`, as 10 respostas gastaram os 900 s só raciocinando (cerca de 18 mil tokens a 20 tok/s). É falta de tempo nesta placa, não resposta errada.
- No `medium` do gpt-oss, `l-deps-semver` e `l-agenda` caíram por conexão antes de chegar ao modelo e foram repetidos no mesmo dia; valem as repetições.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `low` | 7/10 | ✓ / ✓ | ✓ / ✓ | tempo / tempo | ✓ / ✓ | tempo / ✓ |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `xhigh` | 6/10 | ✓ / ✓ | ✓ / tempo | tempo / tempo | ✓ / ✓ | ✓ / tempo |
| gpt-oss-20b-MXFP4 | `medium` | 4/10 | ✓ / ✓ | ✓ / 0 | tempo / tempo | ✓ / 80 | 0 / 21 |
| gpt-oss-20b-MXFP4 | `high` | 0/10 | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
