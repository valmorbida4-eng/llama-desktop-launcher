# Qwen4 no Basalt e no PolyStrata: duas placas de 16 GB contra uma RTX 5090

Teste curto de 29/12/2026, só de velocidade, em máquinas alugadas. Nas comparações anteriores com duas placas, o Qwen4 rodou no PolyStrata; na RTX 5090, rodou no Basalt. Faltava medir os dois motores dos dois lados.

## Resultado

- **O Basalt deixa o Qwen4 de 57% a 98% mais rápido** nas quatro placas medidas, com uma conversa. Com duas conversas, o ganho vai de 97% a 128%. O maior foi na RTX 5070 Ti: 349 tok/s contra 176.
- **O Nano perde no máximo 5% nas duplas**, com qualquer motor no Qwen4. Cada modelo tem a sua placa.
- **Na RTX 5090, o Nano perde cerca de 70% quando divide a placa com o Qwen4** (de 141 a 143 para cerca de 40 tok/s), com qualquer um dos dois motores.
- **A dupla de RTX 5080 não alcança a RTX 5090 no Qwen4** (397 contra 472 tok/s com o Nano trabalhando; 399 contra 587 com ele parado), mas entrega o Nano três vezes mais rápido.
- **O DeepSeek 4.1 Flash dividido em duas RTX 5080 ganha pouco:** 38,7 tok/s, contra 32,5 em uma placa.
- **A RTX 5070 Ti foi medida em uma placa só.** A máquina com duas perdeu a internet durante o download e foi encerrada sem medir.

## Os dois modelos ao mesmo tempo (tok/s, Qwen4 / Nano)

| Máquina | Qwen4 no PolyStrata | Qwen4 no Basalt |
|---|---|---|
| 2× RTX 5080 | 228 / 132 | **397 / 134** |
| 2× RTX 5070 Ti | 174 / 85 | cerca de 349 / 85 (estimativa, b) |
| 2× RTX 5060 Ti | 122 / 66 | **202 / 67** |
| 1× RTX 5090, meia placa para cada | 197 / 40 | 331 / 39 (a) |
| 1× RTX 5090, Qwen4 inteiro na placa | não medido | **472 / 41** (a) |

(a) Medidas de 28/12/2026, em outra máquina com o mesmo processador. A repetição de 29/12 em meia placa deu 367 / 22, mas o Nano ainda lia parte do arquivo no disco.

(b) O Qwen4 fez 349 tok/s em uma RTX 5070 Ti sozinha, em outra máquina. Nas duplas medidas com o Basalt, o Nano na outra placa mudou a velocidade do Qwen4 em menos de 1%. A mesma máquina repetiu os números do PolyStrata da dupla: 176 e 214 tok/s, contra 175 e 211.

## Um modelo por vez (tok/s)

| Máquina | Qwen4 no PolyStrata | Qwen4 no Basalt | Nano |
|---|---|---|---|
| 2× RTX 5080 | 241 | **399** | 137 |
| 2× RTX 5070 Ti | 175 | – | 86 |
| 1× RTX 5070 Ti | 176 | **349** | – |
| 2× RTX 5060 Ti | 128 | **202** | 68 |
| 1× RTX 5090, placa inteira | 374 | **587** | 184 (28/12) |
| 1× RTX 5090, meia placa | 291 | **519** | 141 a 143 |

## Duas conversas em cada modelo (soma, tok/s, Qwen4 / Nano)

| Máquina | Qwen4 no PolyStrata | Qwen4 no Basalt |
|---|---|---|
| 2× RTX 5080 | 256 / 140 | **550 / 144** |
| 2× RTX 5070 Ti | 211 / 94 | – |
| 1× RTX 5070 Ti, só o Qwen4 | 214 | **488** |
| 2× RTX 5060 Ti | 141 / 70 | **278 / 68** |
| 1× RTX 5090, meia placa para cada | 262 / 27 | **537 / 28** |
| 1× RTX 5090, só o Qwen4 | 396 | **871** |

## DeepSeek 4.1 Flash em duas RTX 5080

| Situação | Duas placas, 128K | Uma placa, 256K (mesma máquina, mais cedo) |
|---|---|---|
| Uma conversa | 37,5 e 39,9 tok/s | 32,5 tok/s |
| Duas conversas (soma) | 45,4 tok/s | 31,1 tok/s, uma de cada vez |
| RAM usada pelo modelo | 87 GiB | 82 a 87 GiB |

As duas placas ficaram perto de 90 W cada, de 250 W permitidos: o modelo fica quase todo na RAM, e as placas esperam por ela. A repetição em uma placa só não abriu (`invalid device ordinal`), então a comparação usa a medida feita mais cedo, com outro contexto e uma rodada.

## Condições

| Máquina | Processador | RAM | Limite das placas |
|---|---|---|---|
| 2× RTX 5080 | Ryzen 9 9950X3D2 | 121 GiB | 250 W (fábrica: 360 W) |
| 2× RTX 5060 Ti | EPYC 7502 | 120 GiB | 180 W |
| 1× RTX 5070 Ti | Ryzen 9 5900XT | 85 GiB | 250 W (fábrica: 300 W) |
| 1× RTX 5090 | EPYC 9115 | 62 GiB | 600 W |

- **Qwen4 35B-A3B:** no PolyStrata poly.17, arquivo UD-IQ4_XS (32 GB). No Basalt 0.11.0, STQ de 3,0 bits (28,5 GB) nas placas de 16 GB e NVFP4 (34,4 GB) na RTX 5090. Os arquivos são diferentes, e a qualidade não foi medida aqui: parte do ganho pode vir da compressão maior.
- **Mistral 5 Nano 95B:** NemoChonk UD-IQ2_XXS no PolyStrata poly.18, em todas as máquinas.
- **Contexto:** 128K, com até duas conversas por modelo. Respostas de até 700 tokens, com raciocínio.
- **Duplas:** os números do PolyStrata são de 28 e 29/12, nas mesmas máquinas. Só o motor do Qwen4 mudou.
- **Rodadas:** duas nas duplas, na RTX 5070 Ti e no Qwen4 com a RTX 5090 inteira; as tabelas trazem a média. Uma só nas duas conversas da RTX 5090 inteira e em toda a etapa do Basalt em meia placa.
- **2× RTX 5080:** o DeepSeek era baixado durante as medidas do Qwen4 e do Nano.

## Medidas descartadas

Com 62 GiB de RAM, a RTX 5090 leu os modelos do disco no começo, e o Qwen4 no PolyStrata mostrou de 178 a 208 tok/s com a placa inteira. O mesmo aconteceu na primeira rodada em meia placa. Depois que os arquivos foram carregados na RAM, o valor subiu para 374. **Em máquina com pouca RAM, convém conferir a leitura de disco antes de confiar na velocidade.**

Custo do teste: US$ 3,40, incluindo cerca de US$ 0,87 da máquina que não chegou a medir.
