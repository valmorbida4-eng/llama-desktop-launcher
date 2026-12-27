# Inkling 2 Mini: níveis de pensamento e o limite escondido do servidor

RTX 2070 8 GB, i7-9700K, 32 GB, Debian 13, 26 e 27/12/2026. PolyStrata 0.2.20-poly.17 com servidor Strata 0.1.83.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Inkling 2 Mini IQ3_S | low | 15/16 | 11/12 | 23/24 | **49/52** | **7/10** | 0 | 2 | 38,6 | 181 |
| Inkling 2 Mini IQ3_S | medium (padrão) | 15/16 | 11/12 | 24/24 | **50/52** | **6/10** | 0 | 4 | 53,1 | 264 |
| Inkling 2 Mini IQ3_S | high | 15/16 | 11/12 | 23/24 | **49/52** | **6/10** | 0 | 5 | 65,6 | 475 |
| Inkling 2 Mini IQ3_S | xhigh | 16/16 | 11/12 | 22/24 | **49/52** | **6/10** | 0 | 4 | 60,8 | 387 |

- **O servidor corta o raciocínio do Inkling 2 sem avisar:** 2.048 tokens no `low`, 4.096 no `medium`, 8.192 no `high` e 16.384 no `xhigh`. Com o corte, os testes novos deram 2, 4 e 4 de 10 (`low`, `medium`, `high`); sem ele, 7, 6 e 6. Para tirar, envie `reasoning_budget_tokens: 0` no pedido.
- **A tabela acima traz os testes novos sem o corte.** As baterias de `low`, `medium` e `high` rodaram com ele, mas nenhuma resposta chegou ao limite; as do `xhigh` rodaram sem ele.
- **Entre os níveis não há diferença clara:** 49 a 50 de 52 nas baterias e 6 a 7 de 10 nos testes novos.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Inkling-2-Mini-IQ3_S | `low` | 7/10 | ✓ / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | ✓ / 18 |
| Inkling-2-Mini-IQ3_S | `medium` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 2 / 67 |
| Inkling-2-Mini-IQ3_S | `high` | 6/10 | ✓ / ✓ | ✓ / ✓ | 1 / 0 | ✓ / ✓ | 14 / 18 |
| Inkling-2-Mini-IQ3_S | `xhigh` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 70 / 6 |
| Inkling-2-Mini-IQ3_S | `low com o corte` | 2/10 | ✓ / ✓ | 57 / 15 | 8 / 0 | 88 / 65 | 12 / 4 |
| Inkling-2-Mini-IQ3_S | `medium com o corte` | 4/10 | ✓ / ✓ | 23 / 57 | 0 / 0 | ✓ / ✓ | 4 / 12 |
| Inkling-2-Mini-IQ3_S | `high com o corte` | 4/10 | ✓ / ✓ | 72 / 65 | 1 / 61 | ✓ / ✓ | 18 / 4 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
