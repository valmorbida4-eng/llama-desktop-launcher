# DeepSeek 4.1 Flash e Hy4.1 Flash no nível high

OpenRouter, 27/12/2026, sem ferramentas. Custo total: US$ 0,11. Servem de comparação para os mesmos modelos comprimidos, em placa própria ou alugada.

| Modelo | Testes novos | Programação | Total |
|---|---|---|---|
| deepseek/deepseek-v4.1-flash-1214 | 9/10 | 8/8 | **17/18** |
| tencent/hy4.1-flash | 8/10 | 8/8 | **16/18** |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| deepseek/deepseek-v4.1-flash-1214 | `high` | **9/10** | ✓ / ✓ | ✓ / ✓ | ✓ / 0 | ✓ / ✓ | ✓ / ✓ | 5,2 |
| tencent/hy4.1-flash | `high` | **8/10** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 92,5 / 92,5 | ✓ / ✓ | 12,8 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| deepseek/deepseek-v4.1-flash-1214 | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 15,0 |
| tencent/hy4.1-flash | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 27,2 |

Duas rodadas. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
