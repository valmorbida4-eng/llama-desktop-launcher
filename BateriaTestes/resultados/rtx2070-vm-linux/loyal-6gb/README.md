# Loyal 6GB na RTX 2070 de 8 GB (VM Linux)

27/12/2026. llama.cpp 1f1e6cb com o patch do Loyal, placa em 165 W, modelo todo na placa, KV em `q8_0`, `-ub 512`, sem rascunho, pensamento no padrão (`xhigh`).

| | Loyal 6GB | Bonsai PTQ1_0, mesma máquina |
|---|---|---|
| Baterias | 43/52 (13 + 10 + 20) | **50/52** |
| Testes novos | **não passou** (2 certos em 9, interrompido) | **8/10** |
| Velocidade com 28K | 16,1 tok/s | 67,8 tok/s |

- **Baterias:** 5 erros reais e 4 respostas que passaram do tempo (180 s na v1, 300 s na v2). A revisão não mudou a nota.
- **`codigo-cpf`:** o arquivo mostra um erro de Python, mas a causa foi tempo esgotado, sem resposta.
- **Testes novos:** interrompidos depois de 3 tempos esgotados seguidos; a 10ª pergunta não rodou. A 16 tok/s, 900 s acabam perto de 13.500 tokens, antes do limite de 30.000. O resultado mistura qualidade e velocidade.
- **VRAM:** pico de 7.162 MiB com 28K e 7.630 MiB com 40K. Temperatura máxima de 71 °C.

## Contexto cheio, teste dos 3 códigos

| Janela | Códigos | Leitura | Geração com a janela cheia | KV |
|---|---|---|---|---|
| 32K | 3 de 3 | 301,5 tok/s | 13,3 tok/s | `q8_0` |
| 64K | 3 de 3 | 257,6 tok/s | 11,2 tok/s | `q4_0` |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| loyal-6gb | `xhigh` | **2/9** | 87,5 / ✓ | 0 / tempo | tempo / tempo | ✓ / tempo | tempo | 111,9 |

Limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
