# Ornith 1.5 35B: com e sem raciocínio

RTX 2070 8 GB (Debian 13, i7-9700K, 32 GB), 26/12/2026. PolyStrata 0.2.20-poly.17, contexto de 64K. Placa em 165 W e processador com teto de 75%.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Ornith 1.5 35B I-Compact | desligado | 12/16 | 11/12 | 16/24 | **39/52** | **1/10** | 0 | 0 | 1,7 | 4 |
| Ornith 1.5 35B I-Compact | ligado (padrão) | 15/16 | 12/12 | 22/24 | **49/52** | **5/10** | 0 | 5 | 40,6 | 290 |

- **Manter o raciocínio ligado:** desligado, perde 10 pontos nas baterias e 4 acertos nos testes novos.
- **Nota revisada:** 40/52 desligado (o corretor recusou uma grafia em português no `formato-json`) e 50/52 ligado (`mat-problema` certo, recusado porque outro número aparece na explicação). O JSON traz a nota automática.
- **Ligado, `l-mcdc` e `l-agenda`:** pararam no teto de raciocínio e erraram nas duas rodadas.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B-I-Compact | `desligado` | 1/10 | 0 / 13 | ✓ / 23 | 10 / 18 | 38 / 38 | 2 / 0 |
| Ornith-1.5-35B-A3B-I-Compact | `ligado` | 5/10 | ✓ / 88 | ✓ / ✓ | 0 / 72 | ✓ / ✓ | 14 / 10 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
