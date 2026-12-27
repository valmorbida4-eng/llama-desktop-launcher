# gpt-oss-20b: níveis de pensamento

RTX 2070 8 GB (VM Linux), 26/12/2026; as baterias do `medium` são anteriores. llama.cpp, placa em 165 W.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| gpt-oss-20b Q4_K_M | low | 12/16 | 9/12 | 14/24 | **35/52** | **0/10** | 0 | 0 | 6,3 | 36 |
| gpt-oss-20b Q4_K_M | medium (padrão) | 13/16 | 12/12 | 19/24 | **44/52** | **2/10** | 2 | 0 | 70,7 | 326 |
| gpt-oss-20b Q4_K_M | high | 14/16 | 9/12 | 15/24 | **38/52** | **0/10** | 7 | 0 | 120,7 | 900 |

- **Ficar no `medium` (padrão):** é o melhor nas baterias e o único com acertos nos testes novos.
- **`high`:** 10 dos 14 erros das baterias são respostas cortadas no limite de tokens, e 7 das 10 dos testes novos esgotaram os 900 s. A nota mede o nível dentro destes limites, não o que ele faria sem eles.
- **Nota revisada:** 45/52 no `medium`; `low` e `high` não mudam.
- As baterias do `medium` são as já publicadas nesta máquina, em [v1](../v1/), [v2-curta](../v2-curta/) e [v2-longa](../v2-longa/); aqui só entram as dos outros níveis.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| gpt-oss-20b-Q4_K_M | `low` | 0/10 | 38 / 75 | 0 / 0 | 0 / 0 | 20 / 55 | 0 / 0 |
| gpt-oss-20b-Q4_K_M | `medium` | 2/10 | ✓ / 88 | 80 / 58 | tempo / 0 | 70 / ✓ | tempo / 23 |
| gpt-oss-20b-Q4_K_M | `high` | 0/10 | tempo / tempo | 15 / 80 | tempo / 0 | tempo / tempo | tempo / tempo |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
