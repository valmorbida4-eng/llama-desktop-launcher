# 4 testes de programação: Qwen4, Qwen4 Fable-5, Tiel-Coder e Agent-Venus

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 27/12/2026. PolyStrata 0.2.20-poly.15, contexto 40.960, temperatura 0,3, 2 rodadas, 900 s e 30.000 tokens por resposta. O Tiel usou `low`, o nível em que foi melhor nos 5 testes novos nesta placa.

| Modelo | Nível | Acertos | Nota média | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | tok/s | Minutos |
|---|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **4/8** | 72,2 | 57,9 / ✓ | 35 / ✓ | 0 / 85 | ✓ / ✓ | 31–36 | 63,3 |
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **3/8** | 67,6 | 96 / ✓ | 0 / ✓ | 18 / 72 | ✓ / 55 | 36–50 | 55,1 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `low` | **3/8** | 63,1 | 93,9 / ✓ | ✓ / 85 | cortado / 26 | 0 / ✓ | 34–54 | 89,1 |
| Agent-Venus-35BA3B-IQ4_XS | `high` | **3/8** | 62,4 | ✓ / 57,9 | 75 / 0 | 0 / 66 | ✓ / ✓ | 30–33 | 96,5 |

Cada célula traz as rodadas 1 e 2. Só nota 100 é acerto (✓). "Cortado" é a resposta que bateu nos 30.000 tokens; entra na média como zero.

- **Nenhum se destacou:** a diferença é de 1 acerto em 8. O mesmo modelo foi de 0 a 100 no mesmo teste, então 2 rodadas não bastam para ordenar os quatro.
- **`c-central-asyncio`:** ninguém acertou. As respostas gastaram de 24.066 a 30.000 tokens, e o PolyStrata encerra o raciocínio em 22.500 (75% do limite). O erro não prova que o modelo não sabe resolver.
- **Tiel em `low`:** mesmo assim gastou de 23.778 a 30.000 tokens em todas as respostas.

Notas em `notas.csv`; a coluna `teto_raciocinio` é deduzida do total de tokens (22.450 ou mais). Enunciados, respostas e gabaritos não são publicados.
