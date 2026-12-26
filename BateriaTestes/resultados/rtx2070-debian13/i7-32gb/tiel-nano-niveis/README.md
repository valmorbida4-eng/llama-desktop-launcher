# Tiel Coder e Mistral 5 Nano: níveis de pensamento

RTX 2070 8 GB (Debian 13, i7-9700K, 32 GB), 26/12/2026. PolyStrata 0.2.20: poly.17 no Tiel (64K), poly.18 no Mistral 5 Nano (40K). Placa em 165 W e processador com teto de 75%.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Mistral 5 Nano UD-IQ2_XXS | low | 15/16 | 12/12 | 23/24 | **50/52** | **8/10** | 0 | 1 | 27,7 | 105 |
| Mistral 5 Nano UD-IQ2_XXS | high (padrão) | 16/16 | 12/12 | 23/24 | **51/52** | **8/10** | 0 | 1 | 37,9 | 171 |
| Mistral 5 Nano UD-IQ2_XXS | max | 15/16 | 12/12 | 24/24 | **51/52** | **8/10** | 0 | 2 | 45,1 | 240 |
| Tiel Coder IQ3_XXS | low | 14/16 | 12/12 | 21/24 | **47/52** | **2/10** | 0 | 4 | 34,1 | 163 |
| Tiel Coder IQ3_XXS | medium (padrão) | 15/16 | 12/12 | 21/24 | **48/52** | **2/10** | 0 | 4 | 34,2 | 191 |
| Tiel Coder IQ3_XXS | xhigh | 14/16 | 12/12 | 24/24 | **50/52** | **6/10** | 0 | 4 | 38,3 | 263 |
| Tiel Coder IQ3_XXS | off | 13/16 | 11/12 | 17/24 | **41/52** | **0/10** | 0 | 0 | 1,3 | 6 |

- **Mistral 5 Nano:** os três níveis empataram na nota; o `low` leva menos tempo. O `high` é de 25/12, com a placa em 125 W: não compare o tempo dele com os outros.
- **Tiel:** aqui o `xhigh` foi o melhor, e na VM com a mesma placa foi o contrário nos testes novos. É indício, não prova.
- Desligar o pensamento do Tiel derruba a nota.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Tiel-Coder-35B-A3B-IQ3_XXS | `low` | 2/10 | 75 / ✓ | 15 / 23 | 72 / 86 | ✓ / 88 | 21 / 2 |
| Tiel-Coder-35B-A3B-IQ3_XXS | `medium` | 2/10 | 88 / 75 | 65 / 15 | 51 / 61 | ✓ / ✓ | 4 / 2 |
| Tiel-Coder-35B-A3B-IQ3_XXS | `xhigh` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 80 | ✓ / ✓ | 16 / 14 |
| Tiel-Coder-35B-A3B-IQ3_XXS | `off` | 0/10 | 38 / 50 | 23 / 23 | 10 / 11 | 33 / 28 | 0 / 0 |
| Mistral-5-Nano-95B-UD-IQ2_XXS | `low` | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 83 / ✓ | ✓ / 74 |
| Mistral-5-Nano-95B-UD-IQ2_XXS | `max` | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 83 / 83 | ✓ / ✓ |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
