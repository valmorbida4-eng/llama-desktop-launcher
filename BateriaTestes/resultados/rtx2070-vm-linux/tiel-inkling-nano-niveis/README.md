# Tiel Coder, Inkling 2 e Mistral 5 Nano: níveis de pensamento

RTX 2070 8 GB (VM Linux, 32 GB de RAM), placa em 165 W, 26/12/2026. PolyStrata 0.2.20: poly.17 no Tiel e no Inkling 2, poly.18 no Mistral 5 Nano.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Inkling 2 Mini IQ3_S | low | 15/16 | 11/12 | 23/24 | **49/52** | **6/10** | 0 | 3 | 41,4 | 201 |
| Inkling 2 Mini IQ3_S | medium (padrão) | 15/16 | 11/12 | 23/24 | **49/52** | **6/10** | 0 | 3 | 45,1 | 198 |
| Inkling 2 Mini IQ3_S | high | 15/16 | 11/12 | 24/24 | **50/52** | **4/10** | 0 | 6 | 67,0 | 537 |
| Mistral 5 Nano UD-IQ2_XXS | low | 15/16 | 12/12 | 24/24 | **51/52** | **8/10** | 0 | 1 | 29,4 | 102 |
| Mistral 5 Nano UD-IQ2_XXS | max | 16/16 | 12/12 | 23/24 | **51/52** | **9/10** | 0 | 1 | 43,6 | 271 |
| Tiel Coder UD-IQ3_XXS | low | 14/16 | 11/12 | 22/24 | **47/52** | **5/10** | 0 | 5 | 40,6 | 266 |
| Tiel Coder UD-IQ3_XXS | medium (padrão) | 15/16 | 11/12 | 22/24 | **48/52** | **6/10** | 0 | 3 | 41,5 | 252 |
| Tiel Coder UD-IQ3_XXS | high | 15/16 | 12/12 | 22/24 | **49/52** | **4/10** | 0 | 4 | 43,1 | 306 |
| Tiel Coder UD-IQ3_XXS | off | 12/16 | 10/12 | 14/24 | **36/52** | **0/10** | 0 | 0 | 1,4 | 7 |

- **Tiel e Inkling 2:** entre os níveis com pensamento, a diferença cabe no acaso. Desligar o pensamento do Tiel derruba a nota.
- **Inkling 2 no `high`:** 6 das 10 respostas pararam no teto de raciocínio; parte da queda pode vir desse limite.
- `l-mcdc` e `l-agenda` erraram nas 2 rodadas em todos os níveis do Tiel e do Inkling 2.
- **Mistral 5 Nano no `high` (padrão), medido antes nesta placa:** 49/52 e 10/10. O `max` leva mais tempo e não acertou mais; o `high` continua recomendado.
- Recusas do corretor lidas: são erros reais. O Inkling 2 se recusou a informar o código do `contexto-longo` da v1, contado como erro.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `low` | 5/10 | ✓ / ✓ | 65 / ✓ | 0 / 74 | ✓ / ✓ | 14 / 21 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `medium` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 8 / 14 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `high` | 4/10 | 75 / 75 | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 10 / 4 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `off` | 0/10 | 38 / 63 | 0 / 0 | 26 / 11 | 30 / 33 | 2 / 0 |
| Inkling-2-Mini-IQ3_S | `low` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 1 | ✓ / ✓ | 67 / 21 |
| Inkling-2-Mini-IQ3_S | `medium` | 6/10 | ✓ / ✓ | ✓ / ✓ | 18 / 8 | ✓ / ✓ | 67 / 64 |
| Inkling-2-Mini-IQ3_S | `high` | 4/10 | ✓ / ✓ | ✓ / 57 | 0 / 0 | 93 / ✓ | 10 / 67 |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | `low` | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 93 / ✓ | 16 / ✓ |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | `max` | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / 83 | ✓ / ✓ |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
