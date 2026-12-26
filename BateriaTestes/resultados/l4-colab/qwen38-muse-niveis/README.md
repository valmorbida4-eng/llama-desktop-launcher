# Qwen 3.8 27B e Muse Glimmer 30B: níveis de pensamento

NVIDIA L4 24 GB (Google Colab), 26/12/2026. llama.cpp b13591 pelo launcher 0.44.1; Qwen com rascunho MTP n=3, Muse com DFlash n=7.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Muse Glimmer 30B UD-Q4_K_XL | low | 15/16 | 12/12 | 24/24 | **51/52** | **3/10** | 0 | — | 9,8 | 24 |
| Muse Glimmer 30B UD-Q4_K_XL | medium | 16/16 | 12/12 | — | em andamento | **5/10** | 0 | — | 18,4 | 47 |
| Muse Glimmer 30B UD-Q4_K_XL | high | — | — | — | em andamento | **9/10** | 0 | — | 25,0 | 101 |
| Muse Glimmer 30B UD-Q4_K_XL | xhigh (padrão) | 16/16 | 12/12 | 24/24 | **52/52** | **9/10** | 0 | — | 32,6 | 148 |
| Qwen 3.8 27B UD-Q4_K_XL | low | 15/16 | 12/12 | 24/24 | **51/52** | **7/10** | 2 | — | 60,6 | 259 |
| Qwen 3.8 27B UD-Q4_K_XL | medium | 15/16 | 12/12 | 24/24 | **51/52** | **6/10** | 2 | — | 61,5 | 247 |
| Qwen 3.8 27B UD-Q4_K_XL | off | 13/16 | 12/12 | 23/24 | **48/52** | **2/10** | 0 | — | 3,8 | 8 |

- **Muse Glimmer:** o nível pesa muito nos testes novos. O `high` empata com o `xhigh` em menos tempo.
- **Muse no `medium` e no `high`:** as baterias ainda não terminaram.
- **Qwen 3.8 27B no `xhigh` (padrão):** 50/52 e 8/10; notas em `../testes-novos-qwen3.8-27b-notas.csv`.
- **Qwen desligado:** 49/52 na nota revisada, porque o corretor recusou "Camberra".
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Qwen3.8-27B-UD-Q4_K_XL | `low` | 7/10 | ✓ / ✓ | ✓ / ✓ | cortada / cortada | ✓ / ✓ | 88 / ✓ |
| Qwen3.8-27B-UD-Q4_K_XL | `medium` | 6/10 | ✓ / ✓ | ✓ / ✓ | cortada / inválida | 85 / ✓ | cortada / ✓ |
| Qwen3.8-27B-UD-Q4_K_XL | `off` | 2/10 | ✓ / ✓ | 15 / 15 | 46 / 39 | 38 / 38 | 8 / 4 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `low` | 3/10 | ✓ / ✓ | 23 / ✓ | 20 / 72 | 83 / 83 | 29 / 25 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `medium` | 5/10 | ✓ / ✓ | ✓ / ✓ | 85 / 78 | 83 / 78 | ✓ / 23 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `high` | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / 78 | ✓ / ✓ |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `xhigh` | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 93 / ✓ | ✓ / ✓ |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
