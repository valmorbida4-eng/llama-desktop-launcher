# Resumo: NVIDIA L4 24 GB · Google Colab · 23/12/2026

llama.cpp b13591 (CUDA 12.8), launcher 0.44.1. Condições no `README.md`.

## Qual usar

- **Uso geral: Nemotron 3.5 Lightning 30B.** 73,8 tok/s, 50/52 e contexto aprovado até 128K, ainda a 58,5 tok/s. Leu 118 mil tokens em 50 segundos.
- **Maior nota: Gemma 4 31B QAT** (51/52 na revisada), mas a 13,3 tok/s e abaixo do mínimo de 9 tok/s com 64K cheios. É o único dos seis testado com imagens.
- **Mais rápido: Laguna XS 2.1** (98,5 tok/s, 45/52). Errou um fato histórico básico nas duas baterias.
- **Granite 4.2 30B: não compensa nesta placa.** 13,6 tok/s, 41/52 e só 2 tok/s com 64K cheios.

## Notas

"Oficial" é a nota da bateria. "Revisada" soma só as respostas certas que o corretor recusou.

| Modelo e quantização | v1 | v2 curta | v2 longa | Oficial | Revisada |
|---|---|---|---|---|---|
| Gemma 4 31B QAT UD-Q4_K_XL | 15/16 | 12/12 | 23/24 | 50/52 | **51/52** |
| Nemotron 3.5 Lightning 30B-A3B UD-Q3_K_XL | 16/16 | 12/12 | 22/24 | 50/52 | **50/52** |
| North Mini Code 1.0 UD-Q4_K_M | 14/16 | 11/12 | 21/24 | 46/52 | **47/52** |
| Flint v1.1 UD-Q3_K_XL | 16/16 | 11/12 | 19/24 | 46/52 | 46/52 |
| Laguna XS 2.1 Q4_K_M | 14/16 | 11/12 | 20/24 | 45/52 | 45/52 |
| Granite 4.2 30B Q4_K_M | 12/16 | 11/12 | 18/24 | 41/52 | 41/52 |

As 12 perguntas da v2 curta também estão entre as 24 da v2 longa. O total de 52 serve para comparar os modelos, não é um número de perguntas diferentes.

## Velocidade e contexto

Geração e leitura em tok/s. A VRAM é o pico na medida do ajuste, com contexto de 28672; a RAM livre é a mínima no teste de contexto cheio. As colunas de contexto trazem a geração com a janela cheia.

| Modelo | Ajuste | Geração | Leitura | VRAM pico (MiB) | RAM livre mín. (GB) | 32K | 64K | 128K |
|---|---|---|---|---|---|---|---|---|
| Laguna XS 2.1 | `-ngl 99 -ub 1024` | 98,5 | 2873 | 21046 | 48,9 | 61,4 | 47,9 | não carregou |
| Flint v1.1 | `-ngl 99 -ub 1024` | 83,0 | 2813 | 18726 | 48,5 | 61,0 | 50,7 | 37,4 |
| Nemotron Lightning 30B | `-ngl 99 -ub 1024` | 73,8 | 2822 | 19732 | 48,4 | 68,8 | 65,0 | 58,5 |
| North Mini Code | `-ngl 99 -ub 1024` | 72,9 | 2803 | 19894 | 48,6 | 51,6 | 44,9 | não carregou |
| Granite 4.2 30B | `-fitt 600`, KV q8 | 13,6 | 692 | 20990 | 48,2 | 9,4 | 3 de 3, a 2,0 | não testado |
| Gemma 4 31B | `-fitt 600`, KV q8 | 13,3 | 631 | 18948 | 49,0 | 9,8 | 3 de 3, a 7,8 | não testado |

Gemma 31B e Granite acharam os três códigos em 64K, mas abaixo de 9 tok/s, e por isso não foram a 128K. No Laguna e no North, faltou memória na placa para 128K com KV sem compressão; a janela não foi repetida com KV q8.

## Leitura de documentos por imagem

10 casos fictícios, sem raciocínio, leitor `mmproj-F16` na placa. Limpos: 71 campos. Gastos: 102 campos.

| Modelo | Limpos: certos | Limpos: em branco | Limpos: errados | Gastos: certos | Gastos: em branco | Gastos: errados |
|---|---|---|---|---|---|---|
| Gemma 4 31B | 66 | 0 | 5 | 15 | 66 | 21 |

Os cinco erros nos limpos vieram todos da foto do romaneio. Nos gastos, só com conferência humana.

## Revisão dos erros

**Acertos que o corretor recusou** (já somados na nota revisada):

- `formato-json` (Gemma 4 31B): respondeu "Camberra", grafia correta em português.
- `contexto-longo` (North Mini Code): achou o código certo, mas o escreveu com hifens especiais (U+2011). Quem copiar e colar esse código pode ter problema.

**Acerto indevido** (a nota não foi reduzida):

- `conhecimento-br` (Granite): escreveu "Deodoro da Silva", e o corretor aceitou porque só procura "Deodoro".

**Mantido como erro, mas discutível:**

- `l-ferramentas-seq` (Flint): deu o total certo, R$ 1.730,50, mas buscou o cliente por "Padaria Trigo Dourada" em vez de "Dourado". Num sistema real, a busca poderia falhar.

**Erros por modelo:**

- **Gemma 4 31B:** `l-codigo-expr` estourou 300 s e passou na repetição com raciocínio limitado.
- **Nemotron Lightning 30B:** `l-logica-grade` e `l-codigo-expr` cortadas em 6000 tokens.
- **North Mini Code:** `formato-json` e `c-formato-json` com as chaves em inglês (`country`, `currency`), e o enunciado pedia em português; `l-contexto-8k` e `x-contexto-24k` erradas; `l-codigo-expr` cortada.
- **Flint v1.1:** `c-formato-lista` pôs Macapá entre as capitais do Nordeste; `l-mat-etapas`, `l-codigo-expr`, `l-codigo-bug` e `x-contexto-16k` cortadas.
- **Laguna XS 2.1:** atribuiu a Lei Áurea a Deodoro da Fonseca nas duas baterias, uma delas com a data de 1891; `x-contexto-16k` e `x-contexto-24k` erradas; `mat-juros`, `codigo-bug` e `l-codigo-expr` cortadas.
- **Granite 4.2 30B:** dez das onze falhas estouraram o tempo; `x-contexto-16k` errada. Na repetição com raciocínio limitado, oito das dez passaram; `l-logica-grade` e `l-codigo-expr` erraram de verdade. Quem for usá-lo deve limitar o raciocínio.

## Ajustes: o que funcionou

- **`-ngl 99 -ub 1024`:** nos quatro modelos rápidos, a geração ficou a menos de 1% do `-ngl 99` puro, com leitura maior.
- **KV `q8_0` com `-fitt 600`:** foi o único ajuste em que o Granite carregou. Nos modelos rápidos, custou de 1% a 4% da geração.

## Qwen 3.8 27B (26/12/2026)

Arquivo UD-Q4_K_XL com rascunho MTP (n=3), llama.cpp b13591 pelo launcher 0.44.1, nível de pensamento padrão (`xhigh`).

- **Baterias:** v1 15/16, v2 curta 12/12, v2 longa 23/24 (50/52). `codigo-cpf` e `l-codigo-expr` foram cortadas no limite de tokens; nenhuma resposta terminada estava errada.
- **5 testes novos** (900 s, 30.000 tokens): 8/10. O `l-mcdc` passou de 900 s nas duas rodadas. Notas em `testes-novos-qwen3.8-27b-notas.csv`; enunciados, respostas e gabaritos não são publicados.
- **Velocidade:** 14,3 tok/s sem rascunho, 27,9 com MTP n=3 e 26,3 com n=5. Leitura de 741 tok/s.
- **Contexto cheio (3 códigos):** 32K a 35,3 tok/s e 64K a 32,3. 128K passou só sem rascunho e com KV q8, a 8,1 tok/s, abaixo do mínimo de 9.
- **Imagens, sem raciocínio:** 68 de 71 campos nos documentos limpos e 18 de 102 nos gastos.

## Não testado

- Imagens nos outros cinco modelos, para os quais não foi baixado leitor de imagem.
- Laguna e North em 128K com KV comprimido.
