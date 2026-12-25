# Contexto máximo, conexões e combinações

Medido em 22/12/2026, placa em 150 W, processador com 4 threads e frequência limitada. As quatro linhas do Qwen4 com 2 × 128K e 2 × 64K são de 23/12/2026, com a placa em 165 W. Argumentos iguais aos que o Llama Desktop Launcher 0.44 monta. "2 × 256K" são 2 conexões com 256K cada.

`combinacoes-launcher.json` pode ser importado em **Combinações › Importar**. O launcher não guarda o número de conexões: ajuste **Sessões simultâneas** para o valor do nome.

| Combinação | Uma em uso (tok/s) | Todas juntas, cada uma (tok/s) | Revisor (tok/s) | Decisor (s) | VRAM pico (MiB) |
|---|---|---|---|---|---|
| Qwen4 35B · 1 × 512K | 32,7 | – | – | – | 7263 |
| Qwen4 35B · 2 × 256K | 34,4 | 13,6 a 15,5 | – | – | 7423 |
| Qwen4 35B · 2 × 128K | 47,6 | 24,9 a 32,2 | – | – | 7404 |
| Qwen4 35B · 2 × 64K | 47,7 | 25,1 a 32,2 | – | – | 6978 |
| Ornith 35B · 2 × 256K | 52,6 | 33,1 a 33,6 | – | – | 7307 |
| Tiel-Coder 35B · 2 × 256K | 41,7 | 26,2 a 26,6 | – | – | 7299 |
| Gemma E4B · 4 × 128K | 77,6 | 32 a 38,6 | – | – | 7629 |
| Qwen4 35B · 8 × 48K | 41,2 | 2,7 a 7 | – | – | 7355 |
| Ornith 35B · 8 × 80K | 45,9 | 3 a 7,9 | – | – | 7345 |
| Tiel-Coder 35B · 8 × 64K | 41,3 | 3,3 a 7,6 | – | – | 7285 |
| Gemma E4B · 8 × 64K | 77,4 | 15,3 a 23,6 | – | – | 7641 |
| Qwen4 35B + revisor Gemma E4B · 1 × 512K | 31,9 | – | 11,1 | – | 7263 |
| Ornith 35B + revisor Gemma E4B · 2 × 256K | 52,9 | 31,6 a 32,1 | 11,1 | – | 7317 |
| Tiel-Coder 35B + revisor Gemma E4B · 2 × 256K | 40,7 | 23,6 a 23,9 | 11 | – | 7299 |
| Gemma E4B + revisor Qwen3-4B · 4 × 128K | 77,7 | 32 a 38,5 | 13,8 | – | 7629 |
| Qwen4 35B + decisor lev · 1 × 512K | 33,2 | – | – | 1,6 | 7263 |
| Qwen4 35B + decisor lev · 2 × 128K | 19,8 a 47,4 | 18,6 a 31,6 | – | 1,5 a 1,6 | 7404 |
| Qwen4 35B + decisor lev · 2 × 64K | 6,8 a 22,3 | 6,8 a 23,1 | – | 1,5 a 1,7 | 6978 |
| Ornith 35B + decisor lev · 2 × 256K | 52,5 | 32,3 a 32,8 | – | 1,5 | 7317 |
| Tiel-Coder 35B + decisor lev · 2 × 256K | 41,5 | 23,6 a 24 | – | 1,6 | 7299 |
| Gemma E4B + decisor lev · 4 × 128K | 77,7 | 36,4 a 38,8 | – | 1,5 | 7629 |
| Qwen4 35B + revisor Qwen3-4B + decisor lev · 1 × 512K | 20,7 | – | 13,6 | 6 | 7263 |
| Ornith 35B + revisor Gemma E4B + decisor lev · 2 × 256K | 50,5 | 31,6 a 32,1 | 11 | 1,9 | 7317 |
| Tiel-Coder 35B + revisor Gemma E4B + decisor lev · 2 × 256K | 39,8 | 23,3 a 23,7 | 11 | 1,8 | 7299 |
| Gemma E4B + revisor Qwen3-4B + decisor lev · 4 × 128K | 77,6 | 32,1 a 38,5 | 13,7 | 1,8 | 7629 |

## Contexto cheio

Medido em 23/12/2026, com o principal sozinho e uma conexão em uso: três códigos escondidos no começo, no meio e no fim do texto. Só passa quem devolve os três.

| Modelo | Texto lido (tokens) | Códigos | Leitura (tok/s) | Espera até responder | Resposta (tok/s) |
|---|---|---|---|---|---|
| Qwen4 35B · 1 × 512K | 497568 | 3 de 3 | 278,3 | 29,8 min | 11,5 |
| Ornith 35B · 2 × 256K | 248678 | 3 de 3 | 221,6 | 18,7 min | 15,2 |
| Tiel-Coder 35B · 2 × 256K | 248857 | 3 de 3 | 245 | 16,9 min | 14,4 |

O teste mostra que o modelo acha informação em qualquer ponto do texto, não que raciocina bem sobre ele inteiro. O Qwen4 com 2 × 256K não foi testado cheio.

## O que limita

- **Placa de 8 GB:** o contexto total e o espaço de cálculo crescem juntos. O Qwen4 anuncia 1M de tokens, mas aqui o teto é 512K; 1M pediria cerca de 12 GB.
- **8 conexões:** só o Gemma E4B mantém mais de 9 tok/s em cada uma com as 8 respondendo juntas.
- **Revisor e decisor no processador:** não tiram contexto do principal, mas com os três trabalhando juntos o revisor cai para 5 a 7 tok/s.
- **Qwen4 + Gemma E4B + decisor não passou:** 5,4 tok/s, por falta de RAM. Com o Qwen3-4B de revisor, funciona.
- **Qwen4 com 2 conexões:** 2 × 64K não é mais rápido que 2 × 128K. As duas usam `-ncmoe 41` com cache de especialistas grande (3100 e 2400 MiB). Em 2 × 256K sobra pouco espaço para o cache, e a velocidade cai.
- **Qwen4 + decisor é irregular com 2 conexões:** provavelmente porque os dois disputam os 32 GB de RAM. A faixa da tabela vem de 2 medidas em 2 × 128K e de 3 em 2 × 64K.
- **Qwen4 logo após ligar é lento** (6 a 17 tok/s), até o arquivo sair do disco. As medidas dele valem na segunda passada; as primeiras estão nos JSONL.
- **As medidas de várias conexões usaram textos curtos.** Com todas cheias ao mesmo tempo, a velocidade não foi medida.

## Principal no PolyStrata com decisor, sem revisor (25/12/2026)

PolyStrata 0.2.20-poly.17 aberto com o comando do launcher 0.44; decisor `lev` no processador, janela de 32K. Placa em 165 W. Velocidades em tok/s; duas sessões e "decisor trabalhando" em soma das conversas.

| Principal | Forma | Uma conversa (mediana de 8) | Duas ao mesmo tempo | Com o decisor trabalhando | Decisão, principal parado |
|---|---|---|---|---|---|
| **Qwen4** | **1 × 128K** | **69,9 e 74,4** (duas rodadas) | – | 30 a 48 | 1,7 e 1,8 s |
| Qwen4 | 2 × 64K | 63,1 | 50 a 83 | 35 a 57 | 1,7 s |
| Qwen4 | 2 × 128K | 35,9 | 67 a 79 | 47 a 58 | 1,7 s |
| Tiel-Coder | 1 × 128K | 60,5 | – | 22 a 33 | 1,7 s |
| Tiel-Coder | 2 × 64K | 57,2 | 80 a 86 | 35 a 52 | 1,7 s |
| Tiel-Coder | 2 × 128K | 73,9 | 71 a 82 | 44 a 48 | 1,7 s |
| Ornith | 1 × 128K | 55,1 | – | 28 a 30 | 1,6 s |
| Ornith | 2 × 64K | 64,8 | 60 a 62 | 50 a 52 | 1,7 s |
| Ornith | 2 × 128K | 70,4 | 70 a 71 | 35 a 44 | 1,7 s |

Com o principal respondendo, cada decisão leva de 3,6 a 9,6 s, provavelmente porque os dois dividem o processador.

**Escolhida: Qwen4, 1 × 128K.** Janela cheia com o decisor carregado (117.567 tokens): 3/3 códigos, leitura 731 e resposta 38,4 tok/s; RAM livre mínima 10,4 GB, placa em 7.560 MiB e 69 °C. Só ela foi repetida com a janela cheia. Para duas sessões, a melhor é o Tiel-Coder com 2 × 128K.

Medidas em `medidas-polystrata-decisor.jsonl`; script em `medir-polystrata-decisor.py`.
