# Modelos ajustados para código: Qwen4 Fable-5 e Agent-Venus

Notebook com RTX 3060 de 6 GB e 32 GB de RAM, 27/12/2026. PolyStrata 0.2.20-poly.16, nível `high`, contexto de 40K, os mesmos ajustes do Qwen4 original.

| | Qwen4 original | Agent-Venus 35B | Qwen4 Fable-5 |
|---|---|---|---|
| v1 / v2 curta / v2 longa | 14 / 11 / 24 | 15 / 12 / 23 | 12 / 12 / 24 |
| Baterias, nota do corretor | 49/52 | 50/52 | 48/52 |
| Baterias, revisada | 51/52 | 51/52 | 50/52 |
| Testes novos | 6/10 | 5/10 | 4/10 |
| Programação | **6/8** | 3/8 | 2/8 |

- **Nenhum dos dois superou o Qwen4 original.** Nas baterias comuns, os três empatam na prática.
- As baterias do original são de 26/12, e os testes novos, de 25/12. A programação dele foi feita junto com a dos outros dois.
- **Nota revisada:** aceita respostas certas que o corretor da v1 recusou pelo formato.
- **No `c-central-asyncio`**, o PolyStrata encerra o raciocínio em 22.500 tokens, e as respostas dos três passaram de 23 mil. O zero não prova que o modelo não sabe resolver.
- **Fable-5:** o arquivo não traz a tabela por camada; ela é lida do Qwen4 original com `--ple-gguf`.
- **Agent-Venus:** o arquivo grava as tabelas com 4 dimensões, e o PolyStrata recusa com `bad block_count or embedding_length`. Abriu depois de corrigir só o cabeçalho; os pesos não mudaram.

## Programação

Quatro testes, corrigidos por programa.

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **6/8** | ✓ / ✓ | ✓ / ✓ | 0 / 18 | ✓ / ✓ | 40,0 |
| Agent-Venus-35BA3B-IQ4_XS | `high` | **3/8** | ✓ / ✓ | 75 / ✓ | 0 / 1 | 55 / 55 | 58,8 |
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **2/8** | ✓ / 96 | 85 / 20 | 3 / 9 | ✓ / 50 | 37,7 |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **4/10** | ✓ / ✓ | ✓ / ✓ | 57,2 / 4,6 | 77,5 / 35 | 17,5 / 11,7 | 26,2 |
| Agent-Venus-35BA3B-IQ4_XS | `high` | **5/10** | ✓ / ✓ | ✓ / ✓ | 0 / 9,5 | 70 / 92,5 | ✓ / 11,7 | 44,1 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
