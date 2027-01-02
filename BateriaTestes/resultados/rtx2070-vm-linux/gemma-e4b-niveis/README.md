# Gemma 4 E4B: raciocínio desligado

RTX 2070 8 GB (VM Linux, 32 GB de RAM), placa em 165 W, 26/12/2026. llama.cpp b13591.

Uma rodada das baterias (nota do corretor) e duas dos 5 testes novos (900 s e 30.000 tokens).

| Modelo | Nível | v1 | v2 curta | v2 longa | Baterias | Testes novos | Cortadas ou sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Gemma 4 E4B Q4_K_M | off | 12/16 | 12/12 | 19/24 | **43/52** | **1/10** | 0 | 0 | 2,9 | 7 |

- **Com raciocínio (padrão), medido antes nesta placa:** 46/52 e 1/10; notas em [RESUMO](../RESUMO.md). Nos testes novos, aquele limite era de 300 s por resposta, e nenhuma esgotou.
- **Desligar o raciocínio** encurta o tempo e perde de 2 a 3 pontos nas baterias; nos testes novos, 1/10 dos dois jeitos.
- **Nota revisada:** 44/52, porque o corretor recusou uma grafia em português no `formato-json`. O JSON traz a nota automática.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| gemma-4-E4B-it-Q4_K_M | `off` | 1/10 | 63 / 75 | ✓ / 0 | 0 / 0 | 28 / 25 | 0 / 0 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
