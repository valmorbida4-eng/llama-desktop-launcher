# 4 testes de programação na RX 6600 de 8 GB

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 27 e 28/12/2026. PolyStrata 0.2.20-poly.15 (poly.18 no Mistral), contexto 40.960, temperatura 0,3, 2 rodadas, 900 s e 30.000 tokens por resposta. O Mistral foi repetido com 1.500 s, em linha separada. O Tiel usou `low`, o nível em que foi melhor nos 5 testes novos nesta placa.

| Modelo | Nível | Acertos | Nota média | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | tok/s | Minutos |
|---|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **4/8** | 72,2 | 57,9 / ✓ | 35 / ✓ | 0 / 85 | ✓ / ✓ | 31–36 | 63,3 |
| Qwen4-35B-A3B-Fable-5-Coding-Distilled-IQ4_XS | `high` | **3/8** | 67,6 | 96 / ✓ | 0 / ✓ | 18 / 72 | ✓ / 55 | 36–50 | 55,1 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `low` | **3/8** | 63,1 | 93,9 / ✓ | ✓ / 85 | cortado / 26 | 0 / ✓ | 34–54 | 89,1 |
| Agent-Venus-35BA3B-IQ4_XS | `high` | **3/8** | 62,4 | ✓ / 57,9 | 75 / 0 | 0 / 66 | ✓ / ✓ | 30–33 | 96,5 |
| Inkling-2-Mini-UD-Q4_K_M | `medium` | **4/8** | 50 | ✓ / ✓ | tempo / tempo | tempo / tempo | ✓ / ✓ | 24–25 | 92,4 |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS (Mistral 5 Nano) | `high` | **0/3**, interrompido | – | tempo / – | – / – | tempo / – | tempo / – | 24–25 | 45 |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS (Mistral 5 Nano), **limite de 1.500 s** | `high` | **8/8** | 100 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 22–27 | 120,4 |

Cada célula traz as rodadas 1 e 2. Só nota 100 é acerto (✓). "Cortado" é a resposta que bateu nos 30.000 tokens; entra na média como zero. "Tempo" é a que passou de 900 s, e também conta como zero.

- **Com 900 s, nenhum se destacou:** entre os cinco que fizeram as 8 respostas com 900 s, a diferença é de 1 acerto. O mesmo modelo foi de 0 a 100 no mesmo teste, então 2 rodadas não bastam para ordenar os cinco.
- **`c-central-asyncio`:** com 900 s, ninguém acertou; o Mistral acertou as duas com 1.500 s. As respostas dos quatro primeiros gastaram de 24.066 a 30.000 tokens, e o PolyStrata encerra o raciocínio em 22.500 (75% do limite). O erro não prova que o modelo não sabe resolver.
- **Tiel em `low`:** mesmo assim gastou de 23.778 a 30.000 tokens em todas as respostas.
- **Inkling 2:** tirou 100 nas quatro respostas que terminou. As outras quatro passaram dos 900 s.
- **Mistral 5 Nano com 900 s:** interrompido após três tempos esgotados seguidos, com 21.126 a 22.419 tokens em cada resposta. A 24–25 tok/s, os 900 s acabam perto do teto de 22.500 tokens do raciocínio, sem tempo para escrever o código. O resultado mede o tempo nesta placa, não a qualidade: nas duas RTX 2070 de 8 GB ele fez 7/8 e 8/8.
- **Mistral 5 Nano com 1.500 s:** acertou tudo. Cada resposta levou de 695 a 1.076 s (11 min 35 s a 17 min 56 s), 15 min em média, com 16.083 a 26.314 tokens. Quatro das oito passaram de 900 s. Os outros modelos não foram repetidos com 1.500 s, então a comparação direta com eles não é justa.

Notas em `notas.csv`; a coluna `teto_raciocinio` é deduzida do total de tokens (22.450 ou mais). Enunciados, respostas e gabaritos não são publicados.
