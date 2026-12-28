# Mistral 5 Nano 95B em 4 bits nos testes de programação (A100 de 80 GB, Colab)

28/12/2026. llama.cpp b13591, UD-Q4_K_XL inteiro na placa, nível `high`, contexto de 40K. **Interrompido, sem nota válida.**

As três primeiras respostas foram cortadas em 30.000 tokens, e o teste parou pela regra de três seguidas sem resposta. O `c-painel-avisos` e a segunda rodada não foram feitos.

| Teste | Resultado | Segundos | tok/s |
|---|---|---|---|
| `c-central-asyncio` | cortada, ainda raciocinando | 354 | 84,9 |
| `c-estoque-lotes` | cortada, no meio do código | 348,6 | 86,5 |
| `c-fila-arrendada` | cortada, no meio do código | 349,4 | 86,3 |

**Não compare com o arquivo de 2 bits,** que fez [7 de 8](../../rtx2070-vm-linux/programacao/README.md) e [8 de 8](../../rtx2070-debian13/i7-32gb/programacao/README.md) nas RTX 2070. Lá, o PolyStrata encerra o raciocínio em 22.500 tokens; aqui, o llama.cpp rodou sem esse limite. A repetição com `--reasoning-budget 22500` não foi feita.

Limite de 900 s e 30.000 tokens. Enunciados, respostas e gabaritos não são publicados.
