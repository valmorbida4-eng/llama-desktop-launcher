# Inkling 2 e Tiel nos testes de programação (RTX 3060 Laptop de 6 GB)

28/12/2026. Windows 11, Ryzen 7 6800H, 32 GB. PolyStrata poly.16, contexto de 40K.

| Modelo | Nível | Nota 100 | Média | tok/s | Minutos |
|---|---|---|---|---|---|
| Inkling-2-Mini-UD-Q4_K_M | `medium` | **5/8** | 71,9 | 22,5 | 80,0 |
| Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL | `xhigh` | **4/8** | 57,6 | 51,3 | 64,6 |

- **Nenhum superou o Qwen4 original,** que fez [6 de 8](../modelos-de-codigo/README.md) neste notebook.
- **Inkling 2:** as duas respostas do `c-central-asyncio` passaram de 900 s. Aqui ele roda a cerca de metade da velocidade das RTX 2070.
- **Tiel:** a primeira rodada parou depois da quarta resposta, por falta de RAM. A segunda foi feita à parte, com o cache de especialistas reduzido de 8.500 para 7.000 MiB; isso muda a velocidade, e não deveria mudar a nota.

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Inkling-2-Mini-UD-Q4_K_M | `medium` | **5/8** | ✓ / ✓ | ✓ / 75 | tempo / tempo | ✓ / ✓ | 80,0 |
| Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL | `xhigh` | **4/8** | ✓ / ✓ | 25 / ✓ | 0 / 36 | ✓ / 0 | 64,6 |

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
