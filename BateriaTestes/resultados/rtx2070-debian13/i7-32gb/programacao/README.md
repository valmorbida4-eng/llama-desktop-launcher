# Testes de programação de seis modelos (RTX 2070 de 8 GB, i7, 32 GB)

27 e 28/12/2026. Debian 13, i7-9700K, placa em 165 W.

| Modelo | Nível | Nota 100 | Média | tok/s | Minutos |
|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-IQ2_XXS | `high` | **8/8** | 100,0 | 45,2 | 63,0 |
| Inkling-2-Mini-IQ3_S | `medium` | **6/8** | 79,9 | 39,3 | 63,6 |
| Tiel-Coder-35B-A3B-IQ3_XXS | `xhigh` | **0/8** | 21,4 | 68,4 | 47,8 |
| LFM2.5-24B-A2B-UD-Q4_K_XL | – | **0/8** | 0,9 | 71,6 | 34,0 |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K | – | **0/8** | 3,1 | 25,6 | 36,9 |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M | – | **0/8** | 0,0 | 57,7 | 11,4 |

- **O Mistral 5 Nano acertou as 8,** a melhor nota desta máquina. O Qwen4 original fez [6 de 8](../qwen4-programacao/README.md) em 28,5 minutos.
- **Inkling 2:** só errou o `c-central-asyncio`, nas duas rodadas.
- **Tiel:** 0 de 8 aqui e 4 de 8 nas outras duas máquinas. O arquivo daqui não é o mesmo. A causa não foi verificada.
- **LFM2.5 24B e os dois Coders não servem para estes testes.** Os Coders não raciocinam antes de responder.
- **Contexto:** 40K no LFM2.5, 64K no Coder 30B e 32K no Coder 7B, o máximo dele.

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-IQ2_XXS | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 63,0 |
| Inkling-2-Mini-IQ3_S | `medium` | **6/8** | ✓ / ✓ | ✓ / ✓ | 26 / 13 | ✓ / ✓ | 63,6 |
| Tiel-Coder-35B-A3B-IQ3_XXS | `xhigh` | **0/8** | 0 / 8,8 | 0 / 75 | 0 / 17 | 70 / 0 | 47,8 |
| LFM2.5-24B-A2B-UD-Q4_K_XL | `–` | **0/8** | 0 / 7,6 | 0 / 0 | 0 / 0 | 0 / 0 | 34,0 |
| Qwen3-Coder-30B-A3B-Instruct-Q2_K | `–` | **0/8** | 0 / 0 | tempo / 25 | 0 / tempo | 0 / 0 | 36,9 |
| Qwen2.5-Coder-7B-Instruct-Q4_K_M | `–` | **0/8** | 0 / 0 | 0 / 0 | 0 / 0 | cortada / 0 | 11,4 |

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
