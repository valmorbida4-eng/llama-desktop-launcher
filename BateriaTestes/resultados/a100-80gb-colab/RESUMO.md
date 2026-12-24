# Resumo: NVIDIA A100 80 GB · Google Colab · 23/12/2026

llama.cpp b13591 (CUDA 12.8), launcher 0.44.1. Condições no `README.md`.

## Qual usar

- **Melhor no geral: NemoChonk Nano 95B.** 52/52, o mais rápido dos seis (92,3 tok/s) e contexto aprovado até 128K, a 72,2 tok/s. Ocupa 51,4 GB de VRAM. Leu quase tudo nos documentos limpos (70 de 71), mas gastou o limite de tokens pensando em todos os documentos gastos e não respondeu nenhum.
- **Mesma nota na revisada: Nemotron 3.5 Super VL 120B** (52/52), mais lento (58,5 tok/s) e com 73,2 GB. Em documentos limpos, errou 11 de 71 campos.
- **Ornith 1.5 122B:** 51/52 a 77,5 tok/s e 69 de 71 campos nos documentos limpos, com 74,4 GB.
- **Qwen3.8 Flash Next:** 51/52 na revisada, a 68,2 tok/s. Usa 53,7 GB de VRAM e deixa mais 27 GB do modelo na RAM.
- **Nemotron 3.5 Bolt 74B:** o que menos perde velocidade com contexto cheio (77,8 tok/s em 128K), mas a menor nota (46/52).

## Notas

"Oficial" é a nota da bateria. "Revisada" soma só as respostas certas que o corretor recusou.

| Modelo e quantização | v1 | v2 curta | v2 longa | Oficial | Revisada |
|---|---|---|---|---|---|
| NemoChonk Nano 95B-A7B UD-Q4_K_XL | 16/16 | 12/12 | 24/24 | 52/52 | **52/52** |
| Nemotron 3.5 Super VL 120B-A12B NVFP4 | 15/16 | 12/12 | 24/24 | 51/52 | **52/52** |
| Ornith 1.5 122B UD-Q4_K_XL | 16/16 | 12/12 | 23/24 | 51/52 | 51/52 |
| Qwen3.8 Flash Next UD-IQ3_XXS | 15/16 | 12/12 | 23/24 | 50/52 | **51/52** |
| Laguna S 2.1 UD-Q4_K_M | 15/16 | 11/12 | 22/24 | 48/52 | 48/52 |
| Nemotron 3.5 Bolt 74B-A9B UD-Q4_K_XL | 15/16 | 10/12 | 21/24 | 46/52 | 46/52 |

As 12 perguntas da v2 curta também estão entre as 24 da v2 longa. O total de 52 serve para comparar os modelos, não é um número de perguntas diferentes.

## Velocidade e contexto

Geração e leitura em tok/s. A VRAM é o pico na medida do ajuste, com contexto de 28672; a RAM livre é a mínima no teste de contexto cheio. As colunas de contexto trazem a geração com a janela cheia; todos acharam os três códigos nas três janelas.

| Modelo | Ajuste | Geração | Leitura | VRAM pico (MiB) | RAM livre mín. (GB) | 32K | 64K | 128K |
|---|---|---|---|---|---|---|---|---|
| NemoChonk 95B | `-ngl 99 -ub 1024` | 92,3 | 2118 | 51414 | 161,9 | 79,9 | 77,4 | 72,2 |
| Nemotron Bolt 74B | `-ngl 99 -ub 1024` | 85,7 | 1763 | 48582 | 159,4 | 82,9 | 81,2 | 77,8 |
| Laguna S 2.1 | `-ngl 99 -ub 1024` | 82,3 | 2147 | 71894 | 161,7 | 73,0 | 67,7 | 60,8 |
| Ornith 122B | `-ngl 99 -ub 1024` | 77,5 | 1700 | 74414 | 160,4 | 72,3 | 69,0 | 63,4 |
| Qwen3.8 Flash Next | `-ngl 99 -ub 1024` | 68,2 | 1714 | 53688 | 160,8 | 64,4 | 64,7 | 61,9 |
| Nemotron Super 120B | `-ngl 99 -ub 1024` | 58,5 | 1044 | 73224 | 159,8 | 56,7 | 55,8 | 53,5 |

**Qwen3.8 Flash Next:** o motor pôs as 49 camadas na placa, mas manteve 27,3 GiB do arquivo mapeados na RAM (`CPU_Mapped`). Quem for rodá-lo em outra máquina precisa contar com essa RAM.

## Leitura de documentos por imagem

10 casos fictícios, com o pedido de responder sem raciocínio. Leitor `mmproj-F16` no NemoChonk, no Ornith e no Qwen3.8, e `mmproj-BF16` nos dois Nemotron. Limpos: 71 campos. Gastos: 102 campos. O campo `config` dos JSONL dos Nemotron diz F16, mas o arquivo usado foi o BF16.

| Modelo | Limpos: certos | Limpos: em branco | Limpos: errados | Gastos: certos | Gastos: em branco | Gastos: errados |
|---|---|---|---|---|---|---|
| NemoChonk 95B | 70 | 0 | 1 | 0 | 102 | 0 |
| Ornith 122B | 69 | 0 | 2 | 16 | 46 | 40 |
| Qwen3.8 Flash Next | 68 | 0 | 3 | 18 | 34 | 50 |
| Nemotron Bolt 74B | 61 | 0 | 10 | 17 | 38 | 47 |
| Nemotron Super 120B | 60 | 0 | 11 | 12 | 61 | 29 |

- **NemoChonk nos gastos:** os 102 campos em branco não são cautela. Ele ignorou o pedido de responder sem raciocínio, gastou os 3000 tokens pensando nas seis imagens e não escreveu a resposta.
- **Erros nos limpos:** a maior parte dos erros dos dois Nemotron e os três do Qwen3.8 são de unidade. Leram os pesos em toneladas (37,45) onde o pedido era em quilos.
- **Gastos:** nenhum serve sem conferência humana. Entre os que responderam, os errados superam os certos.

## Revisão dos erros

**Acertos que o corretor recusou** (já somados na nota revisada):

- `formato-json` (Nemotron Super 120B e Qwen3.8 Flash Next): responderam "Camberra", grafia correta em português.

**Erros por modelo:**

- **NemoChonk 95B:** nenhum.
- **Nemotron Super 120B:** nenhum depois da revisão.
- **Ornith 122B:** `l-instr-restricoes`, as iniciais dos versos formam MAROS, e o pedido era MARES.
- **Qwen3.8 Flash Next:** `l-codigo-expr` cortada em 6000 tokens.
- **Laguna S 2.1:** `codigo-bug`, usou `<` em vez de `<=` e deixou de unir intervalos encostados; `c-conhecimento`, atribuiu a Lei Áurea a Dom Pedro II nas duas baterias; `l-codigo-expr` cortada em 6000 tokens.
- **Nemotron Bolt 74B:** `formato-json` e `c-formato-json` com as chaves em inglês (`country`, `currency`), a segunda nas duas baterias; `c-conhecimento`, também atribuiu a Lei Áurea a Dom Pedro II nas duas; `c-logica-letras` errada na v2 longa e certa na curta. O texto livre `l-escrita`, que não entra na nota, ficou sem resposta: 6000 tokens só de raciocínio.

As respostas de texto, tradução e resumo não valem nota. Nelas, o Laguna S escreveu 119 palavras onde o pedido era de 150 a 200, e traduziu "kept timing out" por "mantinha expirando".

## Ajustes: o que funcionou

- **`-ngl 99 -ub 1024`:** venceu nos seis. A geração ficou a no máximo 2% do `-ngl 99` puro, com leitura de 16% a 24% maior. No Bolt, a primeira medida de leitura (149 tok/s) saiu baixa por ser a primeira carga da sessão, e não serve de comparação.
- **KV `q8_0` com `-fitt 600`:** não trouxe ganho; todos já cabiam inteiros na placa.

## Não testado

- Imagens no Laguna S 2.1, para o qual não foi baixado leitor de imagem.
- Leitura de documentos gastos no NemoChonk com raciocínio limitado.
