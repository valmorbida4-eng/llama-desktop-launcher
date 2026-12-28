# Qwen4 Fable-5 Coding Distilled na RTX 2070 de 8 GB (i7, 32 GB)

27/12/2026. Debian 13, i7-9700K, placa em 165 W. PolyStrata poly.17, nível `high`, contexto de 128K, com a tabela por camada lida do Qwen4 original (`--ple-gguf`).

| Mesma máquina, nível `high` | Fable-5 | Qwen4 original |
|---|---|---|
| Baterias, nota do corretor | 50/52 (14 + 12 + 24) | – |
| Baterias, revisada | **52/52** | 51/52 |
| Testes novos | 3/10 | 4/10 |
| Programação | 2/8 | [6/8](../qwen4-programacao/README.md) |

- **Vai bem nas perguntas comuns e fica atrás nas difíceis.** Somando notebook, RX 6600, VM e este PC, nos testes novos o Fable-5 fez 14 de 40 e o original, 24.
- **Revisão:** o corretor recusou duas respostas certas, a grafia "Camberra" e uma explicação que citava outro número.
- **VRAM:** 7.489 a 7.549 MiB.

## Contexto cheio, teste dos 3 códigos

Com a janela de 128K carregada.

| Texto | Códigos | Leitura | Espera até responder | Geração com a janela cheia |
|---|---|---|---|---|
| 35.085 tokens | 3 de 3 | 736,7 tok/s | 47,7 s | 53,5 tok/s |
| 70.223 tokens | 3 de 3 | 736,5 tok/s | 95,6 s | 51,1 tok/s |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **3/10** | ✓ / 62,5 | ✓ / ✓ | 4,6 / 17,1 | 77,5 / 77,5 | 1,9 / 19,4 | 18,0 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **2/8** | 95 / 10,1 | ✓ / ✓ | 0 / 0 | 20 / 35 | 22,4 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
