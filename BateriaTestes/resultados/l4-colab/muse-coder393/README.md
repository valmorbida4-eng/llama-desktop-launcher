# Muse Glimmer Coder393 comparado com o Muse original

Tesla L4 (Google Colab), 27/12/2026, llama.cpp `b13591`, 7 tokens de rascunho nos dois.

| | Coder393 | Original |
|---|---|---|
| Baterias, `high` | 50/52 | 52/52 |
| Testes novos, `high` / `xhigh` | 8/10 e 10/10 | 9/10 e 9/10 |
| Programação, `high` | 8/8 | 8/8 |
| Velocidade nos testes novos, `high` | 50,0 tok/s | 58,7 tok/s |
| Velocidade na programação | 42,3 tok/s | 48,7 tok/s |
| Memória da placa | 21.112 MiB | 18.186 MiB |

- **O Coder393 não provou ganho sobre o original.** Diferença de 1 ou 2 acertos pode ser acaso.
- Baterias e testes novos do original: [qwen38-muse-niveis](../qwen38-muse-niveis/).
- **Contexto cheio do Coder393:** 32K e 64K, 3 de 3 códigos nos dois. 128K não foi testado.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-Coder393-EfficientThink-Q4_LynnStyle | `high` | **8/10** | ✓ / ✓ | ✓ / ✓ | ✓ / 86,5 | ✓ / 87,5 | ✓ / ✓ | 28,3 |
| Muse-Glimmer-1.5-30B-Coder393-EfficientThink-Q4_LynnStyle | `xhigh` | **10/10** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 27,0 |

## Programação

Quatro testes, corrigidos por programa.

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-Coder393-EfficientThink-Q4_LynnStyle | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 42,8 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 42,4 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
