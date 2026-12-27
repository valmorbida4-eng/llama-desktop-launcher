# Qwen4 35B-A3B Fable-5 Coding Distilled

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 27/12/2026. Arquivo IQ4_XS de 19,7 GB, PolyStrata 0.2.20-poly.15, nível `high`. Este arquivo não traz a tabela por camada (`per_layer_token_embd`); ela foi lida do Qwen4 IQ4_XS original com `--ple-gguf`. Fora isso, os ajustes são os do Qwen4 original (512K, 8 threads, janela 6).

| Teste | Fable-5 | Qwen4 original |
|---|---|---|
| 5 testes novos (`high`, 2 rodadas) | **3/10** | 9/10 |
| v1, corretor automático | 12/16 | 14/16 |
| v1, respostas lidas uma a uma | 16/16 | 16/16 |
| v2 curta | 12/12 | 12/12 |
| v2 longa | 23/24 | 24/24 |
| Contexto 32K, 3 códigos | 3/3 (30 tok/s) | 3/3 (25 tok/s) |

- **5 testes novos:** ficou 6 acertos atrás do original.
- **v1:** as 4 falhas são do corretor, que não aceitou o formato: "7" vacas com a conta mostrada, R$ 11.268,25 escrito em LaTeX, "5 minutos" com a explicação e "Camberra", a grafia em português.
- **v2 longa:** a falha é real (`l-codigo-sql`).
- **Contexto 64K:** passou, 3/3, com 57.317 tokens lidos a 762 tok/s e geração a 29 tok/s. A primeira tentativa havia parado na trava de 1,5 GB de RAM livre do teste; na repetição, o mínimo foi 4,1 GB.

## 4 testes de programação

2 rodadas, 900 s e 30.000 tokens por resposta, contexto 40.960. Entre parênteses, os tokens gastos. Só nota 100 é acerto (✓).

| Teste | Rodada 1 | Rodada 2 |
|---|---|---|
| `c-fila-arrendada` | 96 (24.327) | ✓ (6.999) |
| `c-painel-avisos` | 0 (23.550) | ✓ (23.865) |
| `c-central-asyncio` | 18 (24.405) | 72 (24.066) |
| `c-estoque-lotes` | ✓ (7.662) | 55 (7.692) |

**3/8 acertos, nota média 67,6.** As notas mudam muito entre as rodadas, então 2 rodadas não bastam para diferenças pequenas. Em 5 das 8 respostas, o motor encerrou o raciocínio no teto de 22.500 tokens (75% do limite). O Qwen4 original fez 4/8, nota média 72,2: veja [programacao](../programacao/README.md).

Notas em `notas.csv`. Enunciados, respostas e gabaritos não são publicados. Os arquivos deste modelo em `v1/`, `v2-curta/`, `v2-longa/` e `contexto-3codigos/` estão sem o texto das respostas.
