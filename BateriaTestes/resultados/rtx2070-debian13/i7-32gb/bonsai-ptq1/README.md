# Ternary Bonsai 2.5 27B PTQ1_0 no motor PrismML

RTX 2070 8 GB a 165 W, i7-9700K, 32 GB, Debian 13, 27/12/2026. Motor `prism-b12397`, contexto de 40K, KV q8_0, sem rascunho.

| Bateria (nível padrão, `xhigh`) | Nota |
|---|---|
| v1 | 16/16 |
| v2 curta | 12/12 |
| v2 longa | 23/24 |
| **Total** | **51/52** |

- A única perda (`l-codigo-expr`) é uma resposta cortada no limite de tokens.
- **Velocidade:** 48 tok/s em resposta curta e cerca de 41 nos testes novos. Com rascunho, em 28K, 51 a 63 tok/s.
- **Não carregaram:** 28K em f16 com rascunho, 40K em f16, 40K em q8_0 com rascunho e 64K em q8_0.
- Faltam o nível `medium` e o contexto cheio.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `xhigh` | **9/10** | ✓ / ✓ | ✓ / ✓ | ✓ / cortada | ✓ / ✓ | ✓ / ✓ | 61,7 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `low` | **8/10** | 62,5 / ✓ | ✓ / ✓ | cortada / ✓ | ✓ / ✓ | ✓ / ✓ | 70,2 |

Aqui não há o corte de raciocínio em 22.500 tokens que o PolyStrata aplica aos outros modelos.

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
