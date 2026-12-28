# Qwen 3.8 27B nos testes de programação (L4 de 24 GB, Colab)

28/12/2026. llama.cpp b13591, UD-Q4_K_XL com rascunho MTP, nível `xhigh`, contexto de 40K. **Não passou.**

As três primeiras respostas gastaram os 900 s só raciocinando, sem nenhum código, e o teste foi interrompido pela regra de três seguidas sem resposta. O `c-painel-avisos` não rodou.

| Teste | Resultado | Tokens | tok/s |
|---|---|---|---|
| `c-central-asyncio` | tempo esgotado | 23.879 | 26,6 |
| `c-estoque-lotes` | tempo esgotado | 27.426 | 30,6 |
| `c-fila-arrendada` | tempo esgotado | 25.859 | 28,9 |

Na mesma placa, o Muse Glimmer fez [8 de 8](../muse-coder393/README.md). Um limite de tempo maior ou de raciocínio poderia mudar o resultado; não foi testado.

Limite de 900 s e 30.000 tokens. Enunciados, respostas e gabaritos não são publicados.
