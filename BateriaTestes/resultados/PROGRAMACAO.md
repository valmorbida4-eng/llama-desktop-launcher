# Testes de programação

Quatro testes criados em 27/12/2026 por quatro modelos diferentes (Fable, Astra, Opus e Neon) e corrigidos por programa. Nível `high`, salvo indicação, 2 rodadas, 900 s e 30.000 tokens. ✓ é nota 100; os números são a nota de cada rodada.

| Modelo | Onde | Nota 100 | Média | Fila (Fable) | Avisos (Astra) | Assíncrono (Opus) | Estoque (Neon) | Minutos |
|---|---|---|---|---|---|---|---|---|
| DeepSeek 4.1 Flash 1214 | Nuvem (OpenRouter) | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 15,0 |
| Hy4.1 Flash | Nuvem (OpenRouter) | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 27,2 |
| Muse Glimmer 30B UD-Q4_K_XL | Colab, L4 24 GB | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 42,4 |
| Muse Coder393 Q4_LynnStyle | Colab, L4 24 GB | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 42,8 |
| Mistral 5 Nano 95B UD-Q4_K_XL, raciocínio até 22.500 | Colab, A100 80 GB | **7/8** | 87,5 | ✓ / ✓ | ✓ / ✓ | ✓ / 0 | ✓ / ✓ | 37,2 |
| **Qwen4 35B UD-IQ4_XS** (original) | Notebook, RTX 3060 6 GB | **6/8** | 77,3 | ✓ / ✓ | ✓ / ✓ | 0 / 18 | ✓ / ✓ | 40,0 |
| Agent-Venus 35B IQ4_XS | Notebook, RTX 3060 6 GB | **3/8** | 60,8 | ✓ / ✓ | 75 / ✓ | 0 / 1 | 55 / 55 | 58,8 |
| Qwen4 Fable-5 IQ4_XS | Notebook, RTX 3060 6 GB | **2/8** | 57,9 | ✓ / 96 | 85 / 20 | 3 / 9 | ✓ / 50 | 37,7 |
| Inkling 2 Mini UD-Q4_K_M em nível medium | Notebook, RTX 3060 6 GB | **5/8** | 71,9 | ✓ / ✓ | ✓ / 75 | tempo / tempo | ✓ / ✓ | 80,0 |
| Tiel Coder UD-Q3_K_XL em nível xhigh | Notebook, RTX 3060 6 GB | **4/8** | 57,6 | ✓ / ✓ | 25 / ✓ | 0 / 36 | ✓ / 0 | 64,6 |
| **Qwen4 35B UD-IQ4_XS** (original) | RX 6600 8 GB | **4/8** | 72,2 | 58 / ✓ | 35 / ✓ | 0 / 85 | ✓ / ✓ | 63,3 |
| Qwen4 Fable-5 IQ4_XS | RX 6600 8 GB | **3/8** | 67,6 | 96 / ✓ | 0 / ✓ | 18 / 72 | ✓ / 55 | 55,1 |
| Agent-Venus 35B IQ4_XS | RX 6600 8 GB | **3/8** | 62,4 | ✓ / 58 | 75 / 0 | 0 / 66 | ✓ / ✓ | 96,5 |
| Inkling 2 Mini UD-Q4_K_M em nível medium | RX 6600 8 GB | **4/8** | 50,0 | ✓ / ✓ | tempo / tempo | tempo / tempo | ✓ / ✓ | 92,4 |
| Tiel Coder UD-Q3_K_XL em nível low | RX 6600 8 GB | **3/8** | 63,1 | 94 / ✓ | ✓ / 85 | cortada / 26 | 0 / ✓ | 89,1 |
| **Mistral 5 Nano 95B UD-IQ2_XXS**, limite de 1.500 s | RX 6600 8 GB | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 120,4 |
| **Mistral 5 Nano 95B UD-IQ2_XXS** | RTX 2070 8 GB (i7-11700K, VM) | **7/8** | 97,5 | ✓ / ✓ | ✓ / ✓ | 80 / ✓ | ✓ / ✓ | 66,1 |
| **Qwen4 35B UD-IQ4_XS** (original) | RTX 2070 8 GB (i7-11700K, VM) | **7/8** | 87,5 | ✓ / ✓ | ✓ / ✓ | 0 / ✓ | ✓ / ✓ | 33,0 |
| Inkling 2 Mini IQ3_S em nível medium | RTX 2070 8 GB (i7-11700K, VM) | **5/8** | 77,5 | ✓ / ✓ | ✓ / 40 | 80 / 0 | ✓ / ✓ | 52,3 |
| Bonsai PTQ1_0, raciocínio até 22.500 | RTX 2070 8 GB (i7-11700K, VM) | **3/8** | 71,9 | 92 / 98 | 85 / ✓ | 0 / 0 | ✓ / ✓ | 91,1 |
| Tiel Coder UD-IQ3_XXS em nível xhigh | RTX 2070 8 GB (i7-11700K, VM) | **4/8** | 51,5 | ✓ / ✓ | 0 / 0 | 0 / cortada | ✓ / ✓ | 56,1 |
| Agent-Venus 35B IQ4_XS | RTX 2070 8 GB (i7-11700K, VM) | **3/8** | 46,4 | ✓ / ✓ | 0 / 35 | 0 / 1 | ✓ / 35 | 47,3 |
| Qwen4 Fable-5 IQ4_XS | RTX 2070 8 GB (i7-11700K, VM) | **3/8** | 54,5 | ✓ / 96 | ✓ / ✓ | cortada / 0 | 20 / 20 | 28,4 |
| **Mistral 5 Nano 95B UD-IQ2_XXS** | RTX 2070 8 GB (i7-9700K) | **8/8** | 100,0 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 63,0 |
| **Qwen4 35B UD-IQ4_XS** (original) | RTX 2070 8 GB (i7-9700K) | **6/8** | 90,1 | ✓ / ✓ | ✓ / ✓ | ✓ / 56 | 65 / ✓ | 28,5 |
| Inkling 2 Mini IQ3_S em nível medium | RTX 2070 8 GB (i7-9700K) | **6/8** | 79,9 | ✓ / ✓ | ✓ / ✓ | 26 / 13 | ✓ / ✓ | 63,6 |
| Bonsai PTQ1_0, raciocínio até 22.500 | RTX 2070 8 GB (i7-9700K) | **4/8** | 71,2 | 98 / ✓ | ✓ / ✓ | 6 / 0 | 65 / ✓ | 92,3 |
| Agent-Venus 35B IQ4_XS | RTX 2070 8 GB (i7-9700K) | **4/8** | 76,0 | ✓ / ✓ | ✓ / 50 | 67 / 91 | 0 / ✓ | 44,9 |
| Qwen4 Fable-5 IQ4_XS | RTX 2070 8 GB (i7-9700K) | **2/8** | 45,0 | 95 / 10 | ✓ / ✓ | 0 / 0 | 20 / 35 | 22,4 |
| Tiel Coder IQ3_XXS em nível xhigh | RTX 2070 8 GB (i7-9700K) | **0/8** | 21,4 | 0 / 9 | 0 / 75 | 0 / 17 | 70 / 0 | 47,8 |
| LFM2.5 24B UD-Q4_K_XL | RTX 2070 8 GB (i7-9700K) | **0/8** | 0,9 | 0 / 8 | 0 / 0 | 0 / 0 | 0 / 0 | 34,0 |
| Qwen3-Coder 30B Q2_K | RTX 2070 8 GB (i7-9700K) | **0/8** | 3,1 | 0 / 0 | tempo / 25 | 0 / tempo | 0 / 0 | 36,9 |
| Qwen2.5-Coder 7B Q4_K_M | RTX 2070 8 GB (i7-9700K) | **0/8** | 0,0 | 0 / 0 | 0 / 0 | 0 / 0 | cortada / 0 | 11,4 |

- **Nenhum modelo ajustado para código superou o original.** O Muse Coder393 empatou com o Muse.
- **O Mistral 5 Nano de 2 bits é o melhor em 8 GB:** 15 de 16 nas duas RTX 2070, contra 13 do Qwen4 original. Leva o dobro do tempo.
- **O Qwen4 original é o melhor para o dia a dia:** 23 de 32, na RTX 3060 Laptop, nas duas RTX 2070 (i7-9700K e i7-11700K) e na RX 6600. O Agent-Venus fez 13, e o Fable-5, 10.
- **Inkling 2: 20 de 32.** Acertou a fila e o estoque sempre, e o assíncrono nunca. Na RX 6600, as quatro respostas que não acertou passaram dos 900 s.
- **Mistral 5 Nano de 2 bits na RX 6600: 8 de 8 com 1.500 s por resposta.** Com os 900 s normais, as três primeiras respostas se esgotaram, a 24–25 tok/s, e o teste foi interrompido. Levou 15 minutos por resposta, em média. Os outros modelos não foram repetidos com 1.500 s.
- **Tiel: 8 de 24,** fora a RX 6600, medida em outro nível. Foi de 4 de 8 no notebook e na VM a zero na RTX 2070 com i7-9700K, que usa outro arquivo; a causa não foi verificada.
- **Bonsai:** sem limitar o raciocínio, as 8 respostas da VM foram cortadas. Com `--reasoning-budget 22500`, fez 7 de 16.
- **LFM2.5 24B, Coder 30B e Coder 7B não acertaram nenhuma.**
- **Mistral 5 Nano de 4 bits na A100: 7 de 8,** a 86 tok/s. Não mostrou vantagem sobre o de 2 bits, que fez 15 de 16 em placas de 8 GB, mas motor e placa são outros. A errada foi um erro de sintaxe na classe assíncrona. A medida usa `--reasoning-budget 22500`; sem ele, as três primeiras respostas foram cortadas em 30.000 tokens.
- **Qwen 3.8 27B na L4 não passou:** as três primeiras respostas gastaram os 900 s sem escrever código.
- **A nota varia muito com 2 rodadas:** o mesmo Qwen4 foi de 4 a 7 de 8, com o mesmo arquivo e nível.
- **Os testes separam os modelos de 8 GB**, mas não os maiores: na nuvem e na L4, DeepSeek, Hy4.1 e os dois Muse acertaram tudo.
- **O assíncrono é o mais difícil para os modelos de 8 GB.** No notebook, o PolyStrata encerra o raciocínio em 22.500 tokens; na nuvem, as respostas certas gastaram de 37 a 63 mil. Repetido no Qwen4 original com 65.000 tokens (48.750 de raciocínio), fez 0 e 86, contra 0 e 18, e bateu no limite de novo nas duas vezes. Na VM e na RTX 2070 com i7-9700K, com o limite normal, acertou uma das duas em cada. Ele consegue resolver, mas de forma irregular. A medida com 65.000 não entra no 6 de 8.
- **São só 2 rodadas.** No Fable-5 e no Tiel, a mesma pergunta foi de 0 a 100 entre rodadas.

Os enunciados e os corretores não são publicados.
