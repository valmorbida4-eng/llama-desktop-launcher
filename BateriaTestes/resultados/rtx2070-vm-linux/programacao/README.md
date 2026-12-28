# Mistral 5 Nano, Inkling 2 e Tiel nos testes de programação (RTX 2070 de 8 GB, VM Linux)

28/12/2026. PolyStrata poly.18 no Nano e poly.17 nos outros, contexto de 40K, placa em 165 W.

| Modelo | Nível | Nota 100 | Média | tok/s | Minutos |
|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-IQ2_XXS | `high` | **7/8** | 97,5 | 45,7 | 66,1 |
| Inkling-2-Mini-IQ3_S | `medium` | **5/8** | 77,5 | 40,4 | 52,3 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `xhigh` | **4/8** | 51,5 | 61,6 | 56,1 |

- **O Mistral 5 Nano empata em acertos com o Qwen4 original** nesta máquina (7 de 8) e tem média maior, 97,5 contra 87,5. O Qwen4 é mais rápido: 68,8 tok/s e 33 minutos.
- **Teto de raciocínio de 22.500 tokens:** alcançado em 4 respostas do Nano, 3 do Inkling 2 e nas 8 do Tiel.
- **Tiel:** os dois zeros em `c-painel-avisos` são código que não roda.
- **VRAM:** de 7.484 a 7.630 MiB.

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-IQ2_XXS | `high` | **7/8** | ✓ / ✓ | ✓ / ✓ | 80 / ✓ | ✓ / ✓ | 66,1 |
| Inkling-2-Mini-IQ3_S | `medium` | **5/8** | ✓ / ✓ | ✓ / 40 | 80 / 0 | ✓ / ✓ | 52,3 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | `xhigh` | **4/8** | ✓ / ✓ | 0 / 0 | 0 / cortada | ✓ / ✓ | 56,1 |

## Três máquinas

| Modelo | Notebook, RTX 3060 6 GB | VM, RTX 2070 8 GB | PC remoto, RTX 2070 8 GB | Total |
|---|---|---|---|---|
| **Mistral 5 Nano 95B, 2 bits** | – | 7/8 | 8/8 | **15/16** |
| **Qwen4 original** | 6/8 | 7/8 | 6/8 | **19/24** |
| Inkling 2 Mini | 5/8 | 5/8 | 6/8 | 16/24 |
| Bonsai PTQ1_0, raciocínio até 22.500 | – | 3/8 | 4/8 | 7/16 |
| Agent-Venus 35B | 3/8 | 3/8 | 4/8 | 10/24 |
| Tiel Coder 35B | 4/8 | 4/8 | 0/8 | 8/24 |
| Qwen4 Fable-5 | 2/8 | 3/8 | 2/8 | 7/24 |
| LFM2.5 24B, Qwen3-Coder 30B e Qwen2.5-Coder 7B | – | – | 0/8 cada | 0/8 cada |

Cada máquina usa o arquivo que cabe nela, então a comparação entre máquinas é aproximada. O Bonsai rodou no motor PrismML; os outros, no PolyStrata, menos os dois Coders, no llama.cpp. O PolyStrata encerra o raciocínio em 22.500 tokens.

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
