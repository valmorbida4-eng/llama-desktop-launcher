# Resumo: RTX 2070 8 GB · VM Linux · 22/12/2026

llama.cpp b13591 (CUDA 12.8). Condições e limites de energia no `README.md`.

## Qual usar

- **Uso geral: Qwen4 35B.** Maior nota revisada (51/52), de 46 a 51 tok/s, contexto aprovado até 128K e o único sem erro nas imagens nítidas. Precisa de 32 GB de RAM. Nas primeiras respostas, enquanto o arquivo é lido do disco, fica entre 17 e 30 tok/s; num SSD isso passa mais rápido.
- **Mais velocidade com nota alta: Ornith 1.5 35B** (65,9 tok/s, 49/52) ou **Tiel-Coder 35B** (54,8 tok/s, 49/52).
- **Programação:** Qwen4. O Flint v1.1 (45/52) é melhor que o Coder-30B e o Coder-7B, mas demora mais e acertou menos que o Qwen4.
- **Leve, todo na placa: Gemma 4 E4B** (84,4 tok/s, 46/52, 128K).
- **Motor PolyStrata:** mais rápido que o llama.cpp nos cinco modelos testados (Qwen4, Tiel-Coder, Ornith, Flint e Inkling 2), sem perder nota nas baterias. O Qwen4 precisa estar no SSD: [motores/README.md](motores/README.md).
- **Maior acerto nos testes difíceis: Mistral 5 Nano 95B de 2 bits, no PolyStrata.** 10/10 nos 5 testes novos (os outros modelos ficaram em até 6/10) e 49/52 nas baterias, a 48,5 tok/s. Exige `STRATA_POLY_MIRROR=0`, lê textos longos devagar (105 a 117 tok/s; passou no teste dos três códigos com 128K, 256K e 512K, mas levou 19 min, 42 min e 1 h 45 min) e atende uma sessão por vez: [motores/README.md](motores/README.md).
- **Muse-Glimmer 1.5 30B: não serve nesta placa.** Ficou entre 4 e 6 tok/s.

## Notas

"Oficial" é a nota da bateria. "Revisada" soma só as respostas certas que o corretor recusou.

| Modelo e quantização | v1 | v2 curta | v2 longa | Oficial | Revisada |
|---|---|---|---|---|---|
| Qwen4 35B-A3B UD-IQ4_XS | 13/16 | 12/12 | 24/24 | 49/52 | **51/52** |
| Ternary-Bonsai 2.5 27B Q2_0 | 15/16 | 12/12 | 23/24 | 50/52 | 50/52 |
| Tiel-Coder 35B-A3B UD-IQ3_XXS | 16/16 | 12/12 | 21/24 | 49/52 | 49/52 |
| Inkling 2 Mini IQ3_S | 14/16 | 12/12 | 23/24 | 49/52 | 49/52 |
| Ornith 1.5 35B-A3B I-Compact | 15/16 | 12/12 | 21/24 | 48/52 | 49/52 |
| Gemma 4 26B q4_0 | 15/16 | 12/12 | 20/24 | 47/52 | 47/52 |
| Gemma 4 E4B Q4_K_M | 15/16 | 12/12 | 19/24 | 46/52 | 46/52 |
| Flint v1.1 UD-Q3_K_XL | 14/16 | 11/12 | 20/24 | 45/52 | 45/52 |
| Qwen3-4B Q4_K_M | 13/16 | 8/12 | 15/24 | 36/52 | 36/52 |
| LFM2.5 8B-A1B Q4_K_M | 9/16 | 8/12 | 13/24 | 30/52 | 30/52 |
| Qwen3-Coder-30B-A3B Q2_K | 12/16 | 7/12 | 11/24 | 30/52 | 30/52 |
| Jan-Nano 2x4B Q4_K_M | 12/16 | 7/12 | 10/24 | 29/52 | 29/52 |
| Qwen2.5-Coder-7B Q4_K_M | 6/16 | 9/12 | 8/24 | 23/52 | 24/52 |
| Muse-Glimmer 1.5 30B UD-IQ2_XXS | não testado | não testado | não testado | – | baixa velocidade |
| Muse-Glimmer 1.5 30B UD-Q4_K_XL | não testado | não testado | não testado | – | baixa velocidade |

As 12 perguntas da v2 curta também estão entre as 24 da v2 longa. O total de 52 serve para comparar os modelos, não é um número de perguntas diferentes.

## Velocidade e contexto

Contexto acima de 128K (passou com 256K no Ornith e no Tiel-Coder e 512K no Qwen4), várias conexões e combinações de 2 e 3 modelos: [conexoes/README.md](conexoes/README.md).

Geração e leitura em tok/s; VRAM e RAM são o pior momento das baterias. As colunas de contexto trazem a geração com a janela cheia.

| Modelo | Ajuste | Geração | Leitura | VRAM pico (MiB) | RAM livre mín. (GB) | 32K | 64K | 128K |
|---|---|---|---|---|---|---|---|---|
| LFM2.5 8B | todo na placa, `-ub 1024` | 217,5 | 5128 | 5549 | 28,4 | 2 de 3 | – | – |
| Qwen3-4B | todo na placa | 106,9 | 2409 | 6641 | 21,6 | 2 de 3 | – | – |
| Gemma 4 E4B | todo na placa, `-ub 1024` | 84,4 | 3599 | 3903 | 26,6 | 67,9 | 58,2 | 45,3 |
| Coder-7B | todo na placa | 71,0 | 1641 | 6035 | 27,1 | 54,4 | não carregou | – |
| Jan-Nano | todo na placa, KV q8 | 70,1 | 1533 | 6407 | 26,0 | 2 de 3 | – | – |
| Ornith 35B | cache de especialistas 3100 MiB, KV q4 | 65,9 | 512 | 6007 | 21,6 | 43,7 | 35,4 | 24,7 |
| Tiel-Coder 35B | cache de especialistas 3100 MiB, KV q4 | 54,8 | 610 | 6017 | 23,5 | 38,8 | 31,7 | 22,9 |
| Coder-30B | `-ncmoe 24`, KV q4 | 54,2 | 989 | 6763 | 28,3 | 19,6 | não carregou | – |
| Qwen4 35B | cache de especialistas 2700 MiB, `-ub 512`, KV q4 | 46,7 | 383 | 6307 | 21,3 | 40,7 | 38,6 | 38,1 |
| Flint v1.1 | cache de especialistas 3100 MiB, `-ncmoe 47`, KV q4 | 42,6 | 457 | 6007 | 28,1 | 29,9 | 22,8 | 15,8 |
| Gemma 4 26B | `-fit on`, KV q4 | 37,7 | 662 | 6671 | 25,8 | 31,9 | 27,3 | 20,8 |
| Inkling 2 Mini | `-fit on`, KV q8 | 20,0 | 390 | 6759 | 23,5 | 19,1 | 15,6 | 11,0 |
| Bonsai 27B | `-fit on -fitt 300`, KV q8 | 15,0 | 352 | 7511 | 21,0 | 10,8 | 3 de 3, a 6,0 | – |
| Muse-Glimmer UD-IQ2_XXS | `-fit on -fitt 512` | 5,6 | 323 | 7225 | 29,1 | – | – | – |
| Muse-Glimmer UD-Q4_K_XL | `-fit on -fitt 512` | 4,2 | 245 | 7307 | 29,3 | – | – | – |

"2 de 3" é reprovação: o modelo não devolveu um dos três códigos. No LFM2.5 e no Qwen3-4B, o terceiro apareceu só no raciocínio.

## Leitura de documentos por imagem

10 casos fictícios, sem raciocínio, leitor `mmproj-F16` na placa. Limpos: 71 campos (romaneio em texto, imagem nítida e foto; nota nítida). Gastos: 102 campos (3 notas, em tamanho normal e ampliadas).

| Modelo | Limpos: certos | Limpos: em branco | Limpos: errados | Gastos: certos | Gastos: em branco | Gastos: errados |
|---|---|---|---|---|---|---|
| Qwen4 35B | **71** | 0 | **0** | 18 | 53 | 31 |
| Gemma 4 26B | 68 | 0 | 3 | 10 | 75 | **17** |
| Gemma 4 E4B | 64 | 0 | 7 | 7 | 66 | 29 |

- **Documento nítido ou foto boa:** Qwen4.
- **Nota gasta ou xerox:** nenhum é confiável; todos inventam valores. Sempre com revisão humana.
- **Gemma E4B:** leu 41.380 como 41,38 (ponto de milhar) na imagem nítida; na foto, trocou bruto e tara e zerou dois descontos.
- **Gemma 26B:** na foto, inventou um peso bruto de 56.840 kg e deslocou os outros pesos. Conferir se bruto menos tara dá o líquido pega esse erro.
- **Mistral 5 Nano 95B (NemoChonk UD-IQ2_XXS), 29/12/2026:** PolyStrata poly.18, leitor BF16 no processador, 1.024 tokens por imagem. Limpos: 65 certos e 6 errados, nas duas rodadas; 4 dos 6 são o ponto de milhar (41.380 virou 41,38). Gastos, com limite de 3.000 tokens: 102 em branco, porque 5 das 6 imagens ficaram sem resposta aproveitável. Gastos, com nível `low` e limite de 8.000: 15 certos, 55 em branco e 32 errados. O Qwen4 continua melhor para documentos.

## Revisão dos erros

**Acertos que o corretor recusou** (já somados na nota revisada):

- `mat-problema` (Qwen4, Ornith): responderam 7, o certo. O corretor recusou porque "23" aparece na conferência da conta.
- `formato-json` (Qwen4, Coder-7B): responderam "Camberra", grafia correta em português.

**Casos mantidos como erro, mas discutíveis:**

- `conhecimento-ciencia` (LFM2.5): acertou ferro e Fe, mas respondeu em inglês.
- `l-mat-etapas` (Coder-30B): respondeu 104.795; o certo é 104.794,80. As etapas estão corretas e o valor foi arredondado.

**Erros por modelo:**

- **Qwen4:** `codigo-cpf`, com os pesos em ordem invertida; o código recusa CPFs válidos (conferido executando).
- **Bonsai:** nenhum erro de resposta. `codigo-cpf` e `l-codigo-expr` estouraram o tempo; repetidos com raciocínio limitado a 1024 tokens, os dois passaram.
- **Tiel-Coder:** `l-instr-restricoes` (iniciais não formam MARES), `l-codigo-expr` (cortado em 6000 tokens) e `l-contexto-8k` (trocou origem por destino: respondeu Blumenau, o certo era Maringá).
- **Inkling 2:** `codigo-cpf`, `c-logica-letras` na v2 longa e `contexto-longo`, em que se recusou a informar o código do cofre que estava no texto.
- **Ornith:** `l-instr-restricoes`, `l-codigo-expr` (cortado) e `x-contexto-24k` (localidade e quantidade erradas).
- **Gemma 26B:** os cinco erros são respostas cortadas no limite de tokens. O modelo raciocina demais para o limite da bateria.
- **Gemma E4B:** `mat-percent` (599,8; o certo é 589,8), `l-logica-grade`, `l-instr-restricoes`, `l-codigo-expr`, `l-codigo-sql` e `x-contexto-24k`.
- **Flint v1.1:** `mat-juros`, `l-codigo-expr` e `x-contexto-16k` cortados por raciocínio longo; `codigo-cpf` recusa CPF válido; `c-formato-lista` (pôs Macapá no Nordeste), `c-conhecimento` (Lei Áurea em 1891) e `l-contexto-8k`. A v2 longa levou 22 minutos, contra 6,7 do Qwen4.
- **Qwen3-4B:** boa parte por corte no limite de tokens; também erra fatos históricos (Lei Áurea) e textos longos.
- **LFM2.5, Coder-30B, Jan-Nano e Coder-7B:** erram contas, lógica, conhecimento e leitura longa. O Coder-7B também devolve a chamada de ferramenta como texto.

## Ajustes: o que funcionou

- **Qwen4, melhor ajuste:** `--moe-cache-mib 3100 -ub 768` lê a cerca de 485 tok/s, contra 385 com `2700 -ub 512`. Na geração a diferença é pequena e incerta: 50,6, 51,2 e 45,9 contra 46,7, 47,5 e 46,0 tok/s. As baterias rodaram com o segundo.
- **Qwen4 com DFlash (Q4_K_M, na placa): pior.** Até 38,0 tok/s com 3 palpites (33% aceitos) e 17,6 com 6 (22%), contra 46 a 51 sem ele. As primeiras medidas com DFlash ainda liam do disco.
- **Potência da placa:** subir de 125 W para 175 W rendeu menos de 2% no Qwen4 e no Ornith.
- **Folga menor na placa:** no Bonsai, `-fitt 300` subiu de 11,4 para 15,0 tok/s.
- **KV `q8_0`:** no Inkling 2, a leitura foi de 213 para 390 tok/s.
- **`-ub 1024 -b 2048`:** no Gemma 26B, leitura de 662 para 834 tok/s, com quase a mesma geração. Melhor para textos longos.
- **Modelo auxiliar de geração não ajudou** quando o modelo não cabe na placa: Bonsai com MTP caiu de 11,4 para 8,3 tok/s. No Muse-Glimmer, o DFlash na placa deu 3,8 contra 5,6 sem ele, mas foi uma resposta só, antes de o computador reiniciar.

## 5 testes novos (pasta `testes-novos/`)

18 configurações, 180 respostas, em 23 e 24/12/2026. Melhores: Qwen4, Ornith e Inkling 2 no PolyStrata, com 5/10 cada; o Qwen4 é o mais rápido dos três (86 tok/s). Tabela completa em [testes-novos/README.md](testes-novos/README.md).

## Não testado

- Imagens no Muse-Glimmer, que ficou abaixo de 9 tok/s, e no Ornith, Tiel-Coder e Bonsai, sem leitor de imagem baixado.
- Flint v1.1 como agente em projetos inteiros, que é o uso para o qual ele foi feito.
- Qualidade das respostas no Strata.
- Muse-Glimmer com as outras variantes de DFlash.

<!-- modelos-novos -->
## Modelos novos (25/12/2026)

Placa a 165 W. "Revisada" soma só as respostas certas que o corretor recusou.

| Modelo e quantização | Motor e ajuste | v1 | v2 curta | v2 longa | Oficial | Revisada | Testes novos | tok/s |
|---|---|---|---|---|---|---|---|---|
| Qwen3.6 35B-A3B UD-Q4_K_M | PolyStrata, `--threads 8` | 14/16 | 12/12 | 23/24 | 49/52 | 50/52 | 5/10 | 46,1 |
| LFM2.5 24B-A2B UD-Q4_K_XL | PolyStrata, `--vram-pool` | 15/16 | 11/12 | 22/24 | 48/52 | 49/52 | 2/10 | 69,2 |
| Gemma 4 12B QAT UD-Q4_K_XL | llama.cpp, todo na placa, KV q8 | 16/16 | 12/12 | 20/24 | 48/52 | 48/52 | 3/10 | 42,5 |
| Nemotron 3.5 Lightning 30B-A3B UD-Q3_K_XL | llama.cpp, cache de especialistas 3100 MiB, KV q4 | 16/16 | 11/12 | 19/24 | 46/52 | 46/52 | 4/10 | 45,6 |
| gpt-oss-20b Q4_K_M | llama.cpp, `-fit on` | 13/16 | 12/12 | 19/24 | 44/52 | 45/52 | não fez | 33,8 |
| Nemotron Cascade 3 30B-A3B Q4_K_M (26/12) | llama.cpp, cache de especialistas 3100 MiB, KV q4 | 14/16 | 9/12 | 11/24 | 34/52 | 34/52 | 0/10 | 37,1 |

Nenhum supera o Qwen4 (51/52 revisada no llama.cpp, 6/10 nos testes novos com o limite maior, e mais rápido no PolyStrata).

Janela cheia: códigos achados · leitura / resposta em tok/s.

| Modelo | 32K | 64K | 128K |
|---|---|---|---|
| Qwen3.6 35B-A3B UD-Q4_K_M | 3/3 · 628 / 23,3 | 3/3 · 451 / 22,9 | 3/3 · 357 / 15,3 |
| LFM2.5 24B-A2B UD-Q4_K_XL | 3/3 · 1166 / 42,6 | 3/3 · 1040 / 39,4 | 3/3 · 931 / 23,9 |
| Gemma 4 12B QAT UD-Q4_K_XL | 3/3 · 731 / 34,6 | 3/3 · 577 / 30,2 | 3/3 · 402 / 22,8 |
| Nemotron 3.5 Lightning 30B-A3B UD-Q3_K_XL | 3/3 · 426 / 37,7 | 3/3 · 411 / 34,2 | 3/3 · 386 / 25,9 |
| gpt-oss-20b Q4_K_M | 3/3 · 844 / 32,8 | 3/3 · 713 / 27,9 | 3/3 · 515 / 22,4 |
| Nemotron Cascade 3 30B-A3B Q4_K_M | 0/3 · 339 / 33,4 | não fez | não fez |

- **Gemma 4 12B:** com KV q8, faltou memória na placa para 128K. A medida de 128K usa KV q4.
- **Ajustes no PolyStrata (só `--vram-pool`, com `--threads 8`, e com `--threads 8 --window 6`), em tok/s:** Qwen3.6 36,0, 46,1 e 38,8; LFM2.5 24B 69,2, 66,2 e 60,4.
- **LFM2.5 24B:** a licença só permite uso comercial a empresas com receita anual abaixo de US$ 10 milhões.
- **Erros recusados pelo corretor, mas certos:** `formato-json` no Qwen3.6 ("Camberra"), `logica-pegadinha` no LFM2.5 e `mat-juros` no gpt-oss-20b (valor certo, formatação recusada).
- **Erros reais:** Qwen3.6 em `logica-letras` e `l-contexto-8k`; LFM2.5 em `c-codigo`, `l-codigo-expr` e `x-contexto-24k`; Gemma 12B só por respostas cortadas; Nemotron em `l-logica-grade` e nos três contextos longos, mais dois cortes; gpt-oss-20b em `logica-letras`, `l-logica-grade` e dois contextos longos, mais três cortes.

## Outros testes de 24 e 25/12/2026

- **Limite maior nos 5 testes novos:** com 900 s e 30.000 tokens, os cinco modelos no PolyStrata empataram em 6/10; o Qwen4 é o mais rápido deles. Tabela em [testes-novos/README.md](testes-novos/README.md).
- **PolyStrata com 64K e 128K cheios:** os cinco modelos acharam os três códigos. O Qwen4 é o mais rápido na resposta. Tabela em [motores/README.md](motores/README.md).
- **PolyStrata com 256K e 512K cheios:** o Qwen4 passou com 256K usando `--kv q8_0` (682 tok/s de leitura) e não coube com 512K; o Nano 95B passou nos dois. Tabela em [motores/README.md](motores/README.md).
- **Nemotron Cascade 3 30B (26/12/2026):** 34/52 no ajuste padrão, porque raciocina até o limite de tokens e não responde. Com `--reasoning-budget` e a amostragem da NVIDIA fez 46/52; com o pensamento desligado, 24/52. Com 8K de folga para a resposta, passou de 32K a 256K cheios e falhou em 512K. Detalhes em [cascade-3/README.md](cascade-3/README.md).
- **Magnitude 0.3.52:** mais lento que o PolyStrata em conversa curta nos três modelos testados, e o motor caiu uma vez com o Qwen4, sem repetir em mais duas rodadas (12/12 nas duas). Detalhes em [magnitude/README.md](magnitude/README.md).
<!-- /modelos-novos -->
