# Qwen3.6 35B: com e sem raciocínio

RTX 2070 8 GB (VM Linux), 26 e 27/12/2026; o ligado, baterias e testes novos, é anterior. PolyStrata 0.2.20-poly.17, placa em 165 W.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Qwen3.6 35B UD-Q4_K_M | desligado | 11/16 | 12/12 | 21/24 | **44/52** | **3/10** | 0 | 0 | 11,1 | 18 |
| Qwen3.6 35B UD-Q4_K_M | ligado (padrão) | 14/16 | 12/12 | 23/24 | **49/52** | **5/10** | 0 | 3 | 62,8 | 390 |

- **Manter o raciocínio ligado (padrão):** desligado, perde 5 pontos nas baterias e 2 acertos nos testes novos, em cerca de um sexto do tempo.
- **Nota revisada:** 50/52 ligado e 45/52 desligado, porque o corretor recusou "Camberra" no `formato-json`. O JSON traz a nota automática.
- **No desligado, `l-razao` e `l-deps-semver`** foram resolvidos por escrito na própria resposta (2.670 a 11.293 tokens); nos outros três o modelo respondeu direto e errou.
- As baterias do ligado são as já publicadas nesta máquina, em [v1](../v1/), [v2-curta](../v2-curta/) e [v2-longa](../v2-longa/); aqui só entram as do desligado.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Qwen3.6-35B-A3B-UD-Q4_K_M | `desligado` | 3/10 | ✓ / 88 | ✓ / ✓ | 16 / 11 | 38 / 35 | 4 / 2 |
| Qwen3.6-35B-A3B-UD-Q4_K_M | `ligado` | 5/10 | ✓ / ✓ | ✓ / ✓ | 60 / 42 | ✓ / 75 | 31 / 31 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
