# Qwen4 35B original nos testes de programação (RTX 2070 de 8 GB, i7)

27/12/2026. PolyStrata poly.17, UD-IQ4_XS, nível `high`, contexto de 128K, placa em 165 W. **6 de 8, a 72,4 tok/s.**

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **6/8** | ✓ / ✓ | ✓ / ✓ | ✓ / 56 | 65 / ✓ | 28,5 |
| Agent-Venus-35BA3B-IQ4_XS | `high` | **4/8** | ✓ / ✓ | ✓ / 50 | 67 / 91 | 0 / ✓ | 44,9 |
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **2/8** | 95 / 10,1 | ✓ / ✓ | 0 / 0 | 20 / 35 | 22,4 |

## As quatro máquinas

| Máquina | Qwen4 original | Agent-Venus | Fable-5 |
|---|---|---|---|
| Notebook, RTX 3060 6 GB | **6/8** | 3/8 | 2/8 |
| RX 6600 8 GB | **4/8** | 3/8 | 3/8 |
| VM Linux, RTX 2070 8 GB | **7/8** | 3/8 | 3/8 |
| Este PC, RTX 2070 8 GB | **6/8** | 4/8 | 2/8 |
| Total | **23/32** | 13/32 | 10/32 |

**O Qwen4 original venceu nas quatro.** Os dois modelos ajustados para código não compensam.

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
