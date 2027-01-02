# Resumo: Tesla T4 15 GB · Google Colab · 22 e 23/12/2026

llama.cpp b13591 (CUDA 12.8), launcher 0.44.1. Condições no `README.md`.

## Qual usar

**Atualização de 27/12/2026:** o Bonsai 2.5 27B PTQ1_0 fez 50/52 a 38,2 tok/s e 7/10 nos testes novos, e passa a ser a melhor escolha geral. A Gemma 4 E4B segue mais rápida. Veja [bonsai-qwen38-27b](bonsai-qwen38-27b/README.md). As tabelas abaixo são de antes desse teste.

- **Uso geral: Gemma 4 E4B.** 49,5 tok/s, 48/52 na nota revisada e contexto aprovado até 128K. Fica a dois pontos do Muse e é cerca de 3,5 vezes mais rápido.
- **Maior nota: Muse-Glimmer 1.5 30B UD-IQ2_XXS com DFlash** (50/52, 13,9 tok/s). Sem o DFlash, fica em 8,7 tok/s, abaixo do mínimo.
- **Meio-termo: Gemma 4 12B QAT** (49/52, 20,6 tok/s).
- **Documentos nítidos: Muse-Glimmer ou Qwen3.5-9B.** Um campo errado em 71 cada um.
- **Documentos gastos:** nenhum serve sem conferência humana.

## Notas

"Oficial" é a nota da bateria. "Revisada" soma só as respostas certas que o corretor recusou.

| Modelo e quantização | v1 | v2 curta | v2 longa | Oficial | Revisada |
|---|---|---|---|---|---|
| Muse-Glimmer 1.5 30B UD-IQ2_XXS + DFlash (3 palpites) | 15/16 | 12/12 | 23/24 | 50/52 | **50/52** |
| Gemma 4 12B QAT Q4_0 | 15/16 | 12/12 | 22/24 | 49/52 | **49/52** |
| Gemma 4 E4B Q4_K_M | 15/16 | 12/12 | 20/24 | 47/52 | **48/52** |
| Gemma 4 E4B heretic Q4_K_M | 15/16 | 12/12 | 19/24 | 46/52 | **47/52** |
| Qwen3-4B Q4_K_M | 14/16 | 10/12 | 17/24 | 41/52 | 41/52 |
| Qwen3.5-9B Q4_K_M | 11/16 | 8/12 | 21/24 | 40/52 | 40/52 |
| Jan-Nano 2x4B Q4_K_M | 12/16 | 7/12 | 11/24 | 30/52 | 30/52 |
| LFM2.5 8B-A1B Q4_K_M | 9/16 | 7/12 | 11/24 | 27/52 | 27/52 |
| Qwen2.5-Coder-7B Q4_K_M | 7/16 | 9/12 | 7/24 | 23/52 | 24/52 |
| Muse-Glimmer 1.5 30B UD-Q3_K_XL | 5 de 6, abortado | não testado | não testado | – | baixa velocidade |

As 12 perguntas da v2 curta também estão entre as 24 da v2 longa. O total de 52 serve para comparar os modelos, não é um número de perguntas diferentes.

## Velocidade e contexto

Geração e leitura em tok/s. A VRAM é o pico na medida do ajuste, com contexto de 28672; a RAM livre é a mínima no teste de contexto cheio. As colunas de contexto trazem a geração com a janela cheia.

| Modelo | Ajuste | Geração | Leitura | VRAM pico (MiB) | RAM livre mín. (GB) | 32K | 64K | 128K |
|---|---|---|---|---|---|---|---|---|
| LFM2.5 8B | `-ngl 99` | 128,3 | 3056 | 5459 | 10,4 | 93,8 | 0 de 3 | – |
| Qwen3-4B | `-ngl 99` | 52,3 | 1705 | 6635 | 10,5 | 2 de 3 | – | – |
| Gemma 4 E4B heretic | `-ngl 99` | 49,7 | 2426 | 3737 | 9,5 | 33,8 | 32,7 | 24,8 |
| Gemma 4 E4B | `-ngl 99 -ub 1024` | 49,5 | 2462 | 3897 | 9,8 | 34,8 | 32,7 | 24,6 |
| Qwen3.5-9B | `-ngl 99` | 34,7 | 508 | 6019 | 9,3 | 24,7 | 21,0 | 18,6 |
| Jan-Nano | `-ngl 99` | 33,2 | 1101 | 8267 | 9,7 | 2 de 3 | – | – |
| Coder-7B | `-ngl 99` | 29,9 | 1146 | 6031 | 10,5 | 22,9 | limite do modelo | – |
| Gemma 4 12B | `-ngl 99 -ub 1024` | 20,6 | 627 | 8151 | 8,7 | 19,9 | 18,6 | 16,5 |
| Muse-Glimmer UD-IQ2_XXS | `-ngl 99`, DFlash com 3 palpites | 13,9 | 295 | 12869 | 9,5 | 16,3 | 15,7 | 15,5 |
| Muse-Glimmer UD-Q3_K_XL | `-ngl 99`, KV q8 | 9,4, caiu para 7,8 | 300 | 13309 | não medida | – | – | – |

"2 de 3" e "0 de 3" são reprovações: o modelo não devolveu todos os códigos.

Tempo até a primeira palavra com 118 mil tokens: Gemma E4B 101 s, heretic 107 s, Qwen3.5-9B 211 s, Gemma 12B 361 s e Muse-Glimmer 524 s.

## Leitura de documentos por imagem

10 casos fictícios, leitor `mmproj-F16` na placa e sem raciocínio. No Muse-Glimmer, o leitor foi o Q4_K_M e o esforço de raciocínio ficou em `low`, porque o modelo não aceita desligá-lo. Limpos: 71 campos. Gastos: 102 campos.

| Modelo | Limpos: certos | Limpos: em branco | Limpos: errados | Gastos: certos | Gastos: em branco | Gastos: errados |
|---|---|---|---|---|---|---|
| Muse-Glimmer UD-IQ2_XXS | **70** | 0 | **1** | **23** | 54 | 25 |
| Qwen3.5-9B | 69 | 1 | **1** | 15 | 32 | 55 |
| Gemma 4 E4B | 64 | 0 | 7 | 7 | 68 | 27 |
| Gemma 4 E4B heretic | 59 | 6 | 6 | 9 | 42 | 51 |
| Gemma 4 12B | 46 | 19 | 6 | 5 | 78 | 19 |

- **Gemma 12B:** na nota nítida, a resposta veio em formato inválido e os 17 campos contaram como em branco.
- **Qwen3.5-9B e heretic:** nos documentos gastos, inventam mais do que deixam em branco.

## Revisão dos erros

**Acertos que o corretor recusou** (já somados na nota revisada):

- `l-instr-restricoes` (os dois Gemma E4B): o texto cumpre todas as regras, mas as iniciais vieram em negrito (`**M**ar`) e o corretor leu o asterisco como marcador. Sem os asteriscos, o próprio corretor aprova as duas respostas.
- `formato-json` (Coder-7B): grafia correta em português, recusada pelo corretor.

**Mantidos como erro, mas discutíveis:**

- `ferramenta`, `c-ferramenta` e `l-ferramentas-multi` (Coder-7B): escreveu a chamada como texto em vez de acionar a ferramenta. No último, a data também estava errada.
- `c-codigo` e `l-codigo-expr` (LFM2.5, v2 longa): deu às funções nomes em inglês, `compress` e `evaluate`; o enunciado pedia `comprimir` e `avaliar`.

**Erros por modelo:**

- **Muse-Glimmer:** `mat-juros` voltou vazia: raciocinou e encerrou sem escrever a resposta. `l-codigo-expr` estourou 300 s e passou na repetição com raciocínio limitado.
- **Gemma 4 12B:** `codigo-cpf` cortado em 3000 tokens; `l-instr-restricoes` e `l-codigo-expr` estouraram 300 s. Na repetição, o código passou e o texto errou de verdade: as iniciais não formaram a palavra pedida. O motor caiu uma vez no fim da v2 longa, e as seis perguntas pendentes foram refeitas.
- **Gemma 4 E4B:** `logica-letras`, `l-logica-grade`, `l-codigo-expr` e `x-contexto-24k`.
- **Gemma heretic:** `codigo-cpf` (pesos errados, recusa CPF válido), `l-logica-grade`, `l-codigo-expr`; `x-contexto-16k` e `x-contexto-24k` cortados em 2000 tokens.
- **Qwen3-4B:** cinco das onze falhas são respostas cortadas no limite de tokens. Também atribuiu a Lei Áurea a Deodoro, errou a data da sexta-feira, inventou uma coluna no SQL e errou o texto de 24K.
- **Qwen3.5-9B:** onze das doze falhas são respostas cortadas no limite de tokens; a outra é `logica-letras`. Com mais tokens, a nota pode subir.
- **LFM2.5, Jan-Nano e Coder-7B:** erram contas, lógica, fatos históricos, SQL e leitura longa.

## Ajustes: o que funcionou

- **DFlash no Muse-Glimmer:** com 3 palpites, subiu de 8,7 para 13,9 tok/s; com 7, só 10,6.
- **`-ub 1024` não compensou:** a geração caiu em todos os modelos, de menos de 1% no LFM2.5 a 14% no Coder-7B. A leitura só melhorou no Gemma E4B e no Gemma 12B, em cerca de 1%; no Qwen3.5-9B, despencou de 508 para 182 tok/s.

## Não testado

- Imagens no Qwen3-4B, Jan-Nano, LFM2.5 e Coder-7B, sem leitor de imagem.
- Muse-Glimmer UD-Q3_K_XL além das seis primeiras perguntas, por baixa velocidade.
