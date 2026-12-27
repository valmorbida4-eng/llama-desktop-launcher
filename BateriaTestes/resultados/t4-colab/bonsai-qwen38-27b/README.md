# Qwen 3.8 27B em 2 e 3 bits e Bonsai 2.5 27B na Tesla T4 (Google Colab), 26 e 27/12/2026

Placa de 15.360 MiB, máquina com 12,7 GiB de RAM. Launcher 0.44.1. Contexto de 28.672 nas baterias completas. Nível de pensamento padrão. Rodada de 26/12 às 21:10 a 27/12 às 09:28.

| Modelo | Motor | tok/s sem rascunho / com o melhor | Memória da placa | v1 / v2 curta / v2 longa | Total (de 52) | Refazendo as que estouraram |
|---|---|---|---|---|---|---|
| Bonsai 2.5 `PTQ1_0-mtp` | PrismML `prism-b12397-30256a2` | 31,3 / **38,2** (mtp-2) | 8.843 MiB | 15 / 12 / 23 | **50** | não refeito |
| Bonsai 2.5 `Q2_0-mtp` | llama.cpp `b13591` | 15,5 / 18,8 (mtp-2) | 9.841 MiB | 15 / 12 / 23 | **50** | 51 |
| Qwen 3.8 `UD-Q2_K_XL` | llama.cpp `b13591` | 8,4 / 14,4 (mtp-3) | 12.463 MiB | 14 / 12 / 23 | 49 (48 no corretor) | 50 |
| Qwen 3.8 `UD-IQ3_S` | llama.cpp `b13591` | 8,1 / 12,8 (mtp-2) | 14.331 MiB | 15 / 11 / 22 | 48 | 50 |

A coluna "refazendo" repete com raciocínio limitado a 1.024 tokens o que passou de 300 s.

## Testes novos (900 s, 30.000 tokens, 2 rodadas; só nota 100 conta)

| Modelo | Contexto | Nota | tok/s médio | Tempo | Perdas |
|---|---|---|---|---|---|
| Bonsai `Q2_0` | 40.960 | **8/10** | 21,4 | 100 min | `l-mcdc` 2 × tempo |
| Bonsai `PTQ1_0` | 40.960 | 7/10 | **38,9** | 73 min | `l-razao` 1 errada (62,5); `l-mcdc` e `l-agenda` cortadas em 30.000 tokens |
| Qwen `UD-Q2_K_XL` | 28.672 | 6/10 | 15,0 | 118 min | `l-mcdc` 2 × tempo, `l-agenda` 2 × tempo |
| Qwen `UD-IQ3_S` | 28.672 | 5/10 | 13,9 | 138 min | `l-razao` 1 × tempo, `l-mcdc` 2 ×, `l-agenda` 2 × |

Com duas rodadas por teste, um ponto de diferença não separa os dois Bonsai.

## Contexto cheio (3 códigos escondidos)

| Modelo | 32K | 64K | 128K |
|---|---|---|---|
| Bonsai `PTQ1_0` | 3/3, 40,2 tok/s | 3/3, 35,7 | 3/3, 25,1 com KV q8; 899 s até o primeiro token |
| Bonsai `Q2_0` | 3/3, 23,6 | 3/3, 22,2 | 3/3, 13,9 com KV q8; 758 s até o primeiro token |
| Qwen `UD-IQ3_S` | 3/3, 15,4 | 3/3, mas só sem rascunho e com KV q8, a **5,4 tok/s** (abaixo do mínimo de 9) | não testado |
| Qwen `UD-Q2_K_XL` | 3/3, 17,5 | faltou memória da placa ao ler o texto (mtp-3, sem KV q8; com KV q8 não foi tentado) | não testado |

## Imagens (sem raciocínio, sem rascunho)

| Modelo | Documentos limpos (71 campos) | Gastos (102 campos): certos / errados / em branco |
|---|---|---|
| Qwen `UD-Q2_K_XL` | **68** | 15 / 48 / 39 |
| Qwen `UD-IQ3_S` | 64 | 14 / 78 / 10 |
| Bonsai `Q2_0` | 49 | 6 / 23 / 73 |
| Bonsai `PTQ1_0` | 49 | 5 / 22 / 75 |

- Os dois Bonsai leram a nota de transporte limpa, mas escreveram os números num formato que não é JSON válido (`0071.554`, `48.312,50`). O corretor anulou os 17 campos; não foi resposta em branco.
- Nos gastos, os Bonsai deixam em branco o que não leem; o UD-IQ3_S inventa mais.
- O UD-Q2_K_XL não respondeu em 300 s numa das seis imagens gastas (17 dos 39 em branco).
- Referência, na L4 com o UD-Q4_K_XL: 68 e 18 / 82 / 2.

## Erros reais das baterias (respostas lidas)

- `codigo-cpf`: os dois Bonsai e o UD-Q2_K_XL (este, na repetição). `logica-letras`: os dois Qwen responderam 4, o certo é 5.
- `c-conhecimento`: o UD-IQ3_S atribuiu a Lei Áurea a Pedro II.
- `l-codigo-expr` estourou tempo ou tokens nos quatro; ficou certo na repetição dos três que foram refeitos.
- Falso erro do corretor: "Camberra" em `formato-json` (UD-Q2_K_XL).
- E-mail, comunicado, traduções e resumos: bons nos quatro. O UD-Q2_K_XL traduz pior alguns termos ("anulação manual", "interruptor de transferência").

## Arquivos

- `v1/`, `v2-curta/`, `v2-longa/`: baterias; `-raciocinio-1024-repeticao` são as respostas que estouraram, refeitas.
- `ajustes/`, `contexto/`, `imagens/` e `configuracao/` (perfis do launcher).
- `testes-novos-notas.csv`: só notas; enunciados, respostas e gabaritos não são publicados.
