# Qwen4 35B-A3B: níveis de pensamento

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 26/12/2026. Arquivo Qwen4-35B-A3B-UD-IQ4_XS, PolyStrata 0.2.20-poly.15. O `high`, padrão do modelo, é de uma rodada anterior com o mesmo motor. `off` desliga o pensamento.

Só os 5 testes novos, 2 rodadas por nível, com 900 s e 30.000 tokens por resposta. As baterias v1 e v2 não foram repetidas por nível.

| Nível | Acertos | Tempo total | Mediana por resposta | Tokens |
|---|---|---|---|---|
| `low` | **5/10** | 54 min | 122 s | 106.289 |
| `high` | **9/10** | 64 min | 178 s | 113.108 |
| `off` | **1/10** | 4 min | 10 s | 6.363 |

| Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|
| `low` | 5/10 | ✓ / ✓ | 0 / ✓ | 82 / 16 | ✓ / 88 | ✓ / 19 |
| `high` | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 87 | ✓ / ✓ | ✓ / ✓ |
| `off` | 1/10 | ✓ / 63 | 0 / 0 | 1 / 1 | 40 / 38 | 8 / 10 |

## `xhigh`: só o `l-mcdc`

Foi o único teste que o `high` errou aqui. Uma rodada por limite.

| Limite | Nota | Tempo | Tokens |
|---|---|---|---|
| 900 s e 30.000 tokens | 0 | 826 s | 22.726 |
| 2100 s e 60.000 tokens | 100 | 1437 s | 41.196 |

- Com o limite normal, o PolyStrata encerrou o raciocínio perto de 22.500 tokens e a resposta saiu em formato inválido. Com o limite maior, o modelo terminou de pensar e acertou.
- Em 27/12/2026, o `high` rodou o `l-mcdc` 2 vezes com o limite maior e acertou as duas (943 s e 1157 s; 29.546 e 35.905 tokens). Neste teste, aumentar o limite basta; o `xhigh` não mostrou vantagem.

**Recomendação:** manter o `high`. São só 2 rodadas por nível; o `high` fez 5/10 na [RTX 2070](../../rtx2070-vm-linux/qwen4-niveis/README.md) e 6/10 na [RTX 3060](../../rtx3060-laptop/qwen4-niveis/README.md), com versões diferentes do motor.

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
