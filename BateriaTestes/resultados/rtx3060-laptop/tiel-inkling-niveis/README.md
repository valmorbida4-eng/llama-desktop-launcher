# Tiel Coder e Inkling 2: níveis de pensamento

RTX 3060 Laptop 6 GB (Windows 11, Ryzen 7 6800H, 32 GB), 26/12/2026; o `medium` é de 24 e 25/12. PolyStrata 0.2.20-poly.16.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Inkling 2 Mini UD-Q4_K_M | low | 16/16 | 11/12 | 23/24 | **50/52** | **6/10** | 0 | 4 | 102,6 | 579 |
| Inkling 2 Mini UD-Q4_K_M | medium (padrão) | 14/16 | 11/12 | 23/24 | **48/52** | **6/10** | 2 | 4 | 101,0 | 677 |
| Inkling 2 Mini UD-Q4_K_M | high | 15/16 | 11/12 | 23/24 | **49/52** | **5/10** | 2 | 3 | 113,2 | 795 |
| Tiel Coder UD-Q3_K_XL | low | 16/16 | 12/12 | 22/24 | **50/52** | **4/10** | 0 | 4 | 65,6 | 408 |
| Tiel Coder UD-Q3_K_XL | medium (padrão) | 14/16 | 12/12 | 24/24 | **50/52** | **3/10** | 0 | 5 | 57,1 | 388 |
| Tiel Coder UD-Q3_K_XL | xhigh | 15/16 | 11/12 | 21/24 | **47/52** | **5/10** | 0 | 4 | 79,0 | 430 |
| Tiel Coder UD-Q3_K_XL | off | 11/16 | 11/12 | 14/24 | **36/52** | **1/10** | 0 | 0 | 2,9 | 13 |

- **Ficar no `medium` (padrão) nos dois modelos:** a diferença entre os níveis com pensamento cabe no acaso. Desligar o pensamento do Tiel derruba a nota.
- **10 respostas dos testes novos foram refeitas:** 5 do Inkling 2 no `high`, 2 no `low` e 3 do Tiel no `xhigh` esgotaram os 900 s com o notebook lento por causa de outros programas. As refeitas substituem as mesmas perguntas, com qualquer resultado; duas passaram a certas, as duas do `l-deps-semver` no Inkling 2.
- **Recusas do corretor nas baterias medidas em 26/12:** lidas uma a uma, são erros reais. No `contexto-longo` da v1, o Inkling 2 no `high` se recusou a informar o código.
- As baterias do `medium` são as já publicadas em [polystrata](../polystrata/); aqui só entram as dos outros níveis.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `low` | 4/10 | 75 / 75 | ✓ / ✓ | 45 / 0 | ✓ / ✓ | 12 / 23 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `medium` | 3/10 | 75 / 88 | 65 / ✓ | 0 / 81 | ✓ / ✓ | 6 / 0 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `xhigh` | 5/10 | ✓ / ✓ | ✓ / 80 | 0 / 14 | ✓ / ✓ | 21 / 0 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `off` | 1/10 | ✓ / 50 | 57 / 57 | 0 / 8 | 35 / 38 | 0 / 0 |
| Inkling-2-Mini-UD-Q4_K_M | `low` | 6/10 | ✓ / ✓ | ✓ / ✓ | 0 / 11 | ✓ / ✓ | 18 / 4 |
| Inkling-2-Mini-UD-Q4_K_M | `medium` | 6/10 | ✓ / ✓ | ✓ / ✓ | tempo / tempo | ✓ / ✓ | 23 / 27 |
| Inkling-2-Mini-UD-Q4_K_M | `high` | 5/10 | ✓ / ✓ | tempo / ✓ | 0 / 66 | ✓ / ✓ | tempo / 19 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
