# Qwen4 Fable-5 Coding Distilled na RTX 2070 de 8 GB (VM Linux)

27/12/2026. PolyStrata poly.17, nível `high`, contexto de 40K, placa em 165 W, com a tabela por camada lida do Qwen4 original (`--ple-gguf`).

| Mesma máquina, nível `high` | Fable-5 | Qwen4 original |
|---|---|---|
| Baterias, nota do corretor | 49/52 (14 + 12 + 23) | 50/52 |
| Baterias, revisada | 50/52 | **52/52** |
| Testes novos | 4/10, média 76,7 | 5/10, média 81,4 |
| Programação | 3/8, média 54,5 | **7/8**, média 87,5 |
| Velocidade nos testes novos | 77,4 tok/s | 78,8 tok/s |

- **Não superou o original.** Nesta máquina a diferença nos testes novos é de 1 em 10 e não prova nada sozinha. Somando notebook, RX 6600 e VM, o Fable-5 fez 11 de 30 e o original, 20.
- **Em programação, ficou atrás:** 3 de 8 contra 7. Nas três máquinas, 8 de 24 contra 17. No `c-estoque-lotes`, o Fable-5 errou nas duas rodadas e o original acertou nas duas.
- **Erros reais nas baterias:** `codigo-cpf` e `l-codigo-expr`. No `formato-json`, a grafia "Camberra" está certa, e o corretor recusou.
- **Teto de raciocínio:** o PolyStrata encerra em 22.500 tokens; as quatro respostas de `l-mcdc` e `l-agenda` chegaram lá, como no original.
- **VRAM:** 7.528 MiB.

## Contexto cheio, teste dos 3 códigos

| Janela | Códigos | Leitura | Geração com a janela cheia |
|---|---|---|---|
| 32K | 3 de 3 | 670 tok/s | 46,8 tok/s |
| 64K | 3 de 3 | 747 tok/s | 52 tok/s |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **4/10** | ✓ / 75 | ✓ / ✓ | 19,4 / 79,2 | ✓ / 87,5 | 88 / 17,5 | 22,9 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **3/8** | ✓ / 96 | ✓ / ✓ | cortada / 0 | 20 / 20 | 28,4 |
| Qwen4-35B-A3B-UD-IQ4_XS (original) | `high` | **7/8** | ✓ / ✓ | ✓ / ✓ | 0 / ✓ | ✓ / ✓ | 33,0 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
