# Gemma 4 E4B: com e sem raciocínio

RTX 2070 8 GB (Debian 13, i7-9700K, 32 GB), 26/12/2026. llama.cpp b13023 (CUDA), contexto de 40K. Placa em 165 W.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Gemma 4 E4B Q4_K_M | desligado | 11/16 | 12/12 | 18/24 | **41/52** | **0/10** | 0 | 0 | 3,2 | 7 |
| Gemma 4 E4B Q4_K_M | ligado (padrão) | 16/16 | 12/12 | 20/24 | **48/52** | **1/10** | 0 | 0 | 13,4 | 66 |

- **Manter o raciocínio ligado (padrão):** desligado, perde 7 pontos na nota do corretor (5 na revisada).
- **Nota revisada:** 43/52 desligado e 48/52 ligado. No desligado, o corretor recusou uma grafia em português no `formato-json` e a resposta certa do `mat-problema`. O JSON traz a nota automática.
- **`l-instr-restricoes` no ligado** contou como erro porque as iniciais vieram em negrito; é o mesmo critério das outras máquinas.
- Nenhuma resposta dos testes novos foi cortada nem esgotou o tempo.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | `desligado` | 0/10 | 13 / 25 | 50 / 23 | 0 / 0 | 25 / 28 | 0 / 0 |
| gemma-4-E4B-it-Q4_K_M | `ligado` | 1/10 | ✓ / 75 | 15 / 92 | 0 / 0 | 88 / 88 | 12 / 0 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
