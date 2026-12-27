# Ornith 1.5 35B: com e sem raciocínio

RTX 2070 8 GB (VM Linux), 26/12/2026; as baterias do ligado são anteriores. PolyStrata 0.2.20-poly.17, placa em 165 W.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Ornith 1.5 35B I-Compact | desligado | 11/16 | 11/12 | 17/24 | **39/52** | **0/10** | 0 | 0 | 0,9 | 4 |
| Ornith 1.5 35B I-Compact | ligado (padrão) | 16/16 | 12/12 | 22/24 | **50/52** | **6/10** | 0 | 4 | 45,0 | 294 |

- **Manter o raciocínio ligado (padrão):** desligado, perde 11 pontos nas baterias e todos os acertos nos testes novos.
- **Nota revisada:** 40/52 desligado, porque o corretor recusou a resposta certa (5 minutos) da `logica-pegadinha` por causa de "100 minutos" na explicação; o ligado não muda. O JSON traz a nota automática.
- **`l-mcdc` e `l-agenda`** erraram nas duas rodadas do ligado, com 22.656 a 23.058 tokens: parte da perda pode vir do teto de raciocínio.
- As baterias do ligado são as já publicadas nesta máquina, em [v1](../v1/), [v2-curta](../v2-curta/) e [v2-longa](../v2-longa/); aqui só entram as do desligado.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Ornith-1.5-35B-A3B-I-Compact | `desligado` | 0/10 | 25 / 0 | 23 / 23 | 15 / 2 | 38 / 40 | 0 / 0 |
| Ornith-1.5-35B-A3B-I-Compact | `ligado` | 6/10 | ✓ / ✓ | ✓ / ✓ | 45 / 10 | ✓ / ✓ | 6 / 2 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
