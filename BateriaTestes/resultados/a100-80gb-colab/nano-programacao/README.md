# Mistral 5 Nano 95B em 4 bits nos testes de programação (A100 de 80 GB, Colab)

28/12/2026. llama.cpp b13591, UD-Q4_K_XL inteiro na placa, nível `high`, contexto de 40K. **7 de 8 respostas com nota 100, média 87,5**, a cerca de 86 tok/s e 37 minutos no total, com o raciocínio limitado a 22.500 tokens (`--reasoning-budget 22500`).

| Teste | Rodada 1 | Rodada 2 | Segundos |
|---|---|---|---|
| `c-central-asyncio` | 100 | 0 | 310,5 e 291,9 |
| `c-estoque-lotes` | 100 | 100 | 307,9 e 306,3 |
| `c-fila-arrendada` | 100 | 100 | 283,9 e 284,7 |
| `c-painel-avisos` | 100 | 100 | 217,5 e 228,5 |

O zero é erro do modelo: o código tem um erro de sintaxe e não carrega.

**O arquivo de 4 bits não mostrou vantagem sobre o de 2 bits,** que fez [7 de 8](../../rtx2070-vm-linux/programacao/README.md) e [8 de 8](../../rtx2070-debian13/i7-32gb/programacao/README.md) nas RTX 2070, com o mesmo limite de raciocínio, aplicado pelo PolyStrata. São só 8 respostas por máquina, e o motor e a placa são outros.

## Sem o limite de raciocínio

Na primeira tentativa, no mesmo dia, as três primeiras respostas foram cortadas em 30.000 tokens (349 a 354 s cada), e o teste parou pela regra de três seguidas sem resposta. Não vale como nota.

- `programacao-notas-com-limite.csv`: as 8 respostas válidas.
- `programacao-notas.csv`: as 3 respostas cortadas, sem o limite.

Limite de 900 s e 30.000 tokens por resposta. Enunciados, respostas e gabaritos não são publicados.
