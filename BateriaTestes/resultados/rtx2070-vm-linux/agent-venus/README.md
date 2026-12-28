# Agent-Venus 35B na RTX 2070 de 8 GB (VM Linux)

27/12/2026. PolyStrata poly.17, nível `high`, contexto de 40K, placa em 165 W, os mesmos ajustes do Qwen4 original.

| Mesma máquina, nível `high` | Agent-Venus | Qwen4 original | Qwen4 Fable-5 |
|---|---|---|---|
| Baterias, nota do corretor | 50/52 (15 + 12 + 23) | 50/52 | 49/52 |
| Baterias, revisada | 51/52 | **52/52** | 50/52 |
| Testes novos | 5/10, média 77,2 | 5/10, média 81,4 | 4/10, média 76,7 |
| Programação | 3/8, média 46,4 | **7/8**, média 87,5 | 3/8, média 54,5 |
| Velocidade nos testes novos | 63 tok/s | 78,8 tok/s | 77,4 tok/s |

- **Sem ganho sobre o Qwen4 original.** Nas perguntas comuns empatam; em programação ficou atrás. Somando com o notebook, 6 de 16 contra 13.
- **Erro real nas baterias:** `l-codigo-sql`. No `formato-json`, a grafia "Camberra" está certa, e o corretor recusou.
- **O arquivo precisou de correção no cabeçalho** para abrir no PolyStrata: as tabelas vêm gravadas com 4 dimensões. Os pesos não mudaram.
- **VRAM:** 7.518 MiB.

## Contexto cheio, teste dos 3 códigos

| Texto | Códigos | Leitura | Espera até responder | Geração com a janela cheia |
|---|---|---|---|---|
| 28.845 tokens | 3 de 3 | 752,3 tok/s | 38,4 s | 42,8 tok/s |
| 57.747 tokens | 3 de 3 | 721,4 tok/s | 80,1 s | 31 tok/s |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Agent-Venus-35BA3B-IQ4_XS | `high` | **5/10** | ✓ / ✓ | ✓ / ✓ | ✓ / 38,9 | 80 / 92,5 | 31,1 / 29,2 | 34,6 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Agent-Venus-35BA3B-IQ4_XS | `high` | **3/8** | ✓ / ✓ | 0 / 35 | 0 / 1 | ✓ / 35 | 47,3 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
