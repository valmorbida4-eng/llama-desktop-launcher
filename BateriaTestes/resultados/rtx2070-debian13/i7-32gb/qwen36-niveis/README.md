# Qwen3.6 35B: com e sem raciocínio

RTX 2070 8 GB (Debian 13, i7-9700K, 32 GB), 26/12/2026. PolyStrata 0.2.20-poly.17, contexto de 40K. Placa em 165 W e processador com teto de 75%.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Qwen3.6 35B UD-Q4_K_M | desligado | 10/16 | 11/12 | 19/24 | **40/52** | **4/10** | 0 | 0 | 8,3 | 14 |
| Qwen3.6 35B UD-Q4_K_M | ligado (padrão) | 14/16 | 12/12 | 22/24 | **48/52** | **6/10** | 0 | 3 | 56,9 | 328 |

- **Manter o raciocínio ligado (padrão):** desligado, perde 8 pontos nas baterias e 2 acertos nos testes novos, em troca de bem menos tempo.
- **Nota revisada:** 49/52 ligado e 41/52 desligado, porque o corretor recusou uma grafia em português no `formato-json`. O JSON traz a nota automática.
- **`l-mcdc` e `l-agenda`** erraram nas duas rodadas, com e sem raciocínio.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Qwen3.6-35B-A3B-UD-Q4_K_M | `desligado` | 4/10 | ✓ / ✓ | ✓ / ✓ | 1 / 8 | 35 / 33 | 10 / 8 |
| Qwen3.6-35B-A3B-UD-Q4_K_M | `ligado` | 6/10 | ✓ / ✓ | ✓ / ✓ | 68 / 75 | ✓ / ✓ | 67 / 18 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
