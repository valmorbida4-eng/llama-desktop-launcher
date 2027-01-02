# Qwen3.8 Flash Next: níveis de pensamento

NVIDIA A100 80 GB (Google Colab), 26/12/2026. llama.cpp b13591 pelo launcher 0.44.1, 49 de 49 camadas na placa, 72,6 tok/s. Usa 54.038 MiB de VRAM e deixa mais 27,3 GiB do modelo mapeados na RAM (`CPU_Mapped`).

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Qwen3.8 Flash Next UD-IQ3_XXS | low | 14/16 | 12/12 | 24/24 | **50/52** | **5/10** | 3 | — | 37,1 | 112 |
| Qwen3.8 Flash Next UD-IQ3_XXS | medium | 16/16 | 12/12 | 23/24 | **51/52** | **3/10** | 3 | — | 34,2 | 114 |
| Qwen3.8 Flash Next UD-IQ3_XXS | off | 12/16 | 12/12 | 21/24 | **45/52** | **2/10** | 0 | — | 2,4 | 4 |

- **Manter o `xhigh` (padrão):** medido antes nesta placa, fez 50/52 e 7/10 em 33 min.
- **`low` e `medium` não economizaram tempo** nos testes novos: geraram 153 mil e 142 mil tokens, contra 132 mil do `xhigh`, e 3 respostas de cada foram cortadas em 30.000 tokens.
- **Nota revisada:** 51/52 no `low` (`mat-juros` certo, escrito em LaTeX) e 46/52 no desligado (o corretor recusou uma grafia em português). O JSON traz a nota automática.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Qwen3.8-Flash-Next-UD-IQ3_XXS | `low` | 5/10 | ✓ / 63 | ✓ / ✓ | ✓ / cortada | 88 / ✓ | cortada / cortada |
| Qwen3.8-Flash-Next-UD-IQ3_XXS | `medium` | 3/10 | 63 / 63 | ✓ / 80 | cortada / cortada | 88 / ✓ | ✓ / cortada |
| Qwen3.8-Flash-Next-UD-IQ3_XXS | `off` | 2/10 | ✓ / ✓ | 0 / 0 | 15 / 8 | 48 / 40 | 4 / 6 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
