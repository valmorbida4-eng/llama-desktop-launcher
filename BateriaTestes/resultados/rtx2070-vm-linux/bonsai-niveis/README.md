# Ternary Bonsai 2.5 27B: níveis de pensamento

RTX 2070 8 GB (VM Linux), 26 e 27/12/2026; o `xhigh` é anterior. Arquivo Q2_0 no llama.cpp, cerca de 11,5 tok/s.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Ternary Bonsai 2.5 27B Q2_0 | low | 15/16 | 12/12 | 22/24 | **49/52** | **2/10** | 8 | 0 | 136,1 | 900 |
| Ternary Bonsai 2.5 27B Q2_0 | medium | 16/16 | 11/12 | 24/24 | **51/52** | **4/10** | 6 | 0 | 121,3 | 900 |
| Ternary Bonsai 2.5 27B Q2_0 | xhigh (padrão) | 15/16 | 12/12 | 23/24 | **50/52** | **2/10** | 8 | 0 | 145,7 | 900 |

- **O `medium` teve a melhor nota**, mas a vantagem cabe no acaso.
- **A nota dos testes novos mede a lentidão:** toda resposta que terminou acertou; as outras esgotaram os 900 s.
- As baterias do `xhigh` (padrão) são as já publicadas nesta máquina, em [v1](../v1/), [v2-curta](../v2-curta/) e [v2-longa](../v2-longa/).
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-Q2_0 | `low` | 2/10 | ✓ / ✓ | tempo / tempo | tempo / tempo | tempo / tempo | tempo / tempo |
| Ternary-Bonsai-2.5-27B-Q2_0 | `medium` | 4/10 | ✓ / ✓ | tempo / tempo | tempo / tempo | ✓ / ✓ | tempo / tempo |
| Ternary-Bonsai-2.5-27B-Q2_0 | `xhigh` | 2/10 | tempo / ✓ | tempo / ✓ | tempo / tempo | tempo / tempo | tempo / tempo |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
