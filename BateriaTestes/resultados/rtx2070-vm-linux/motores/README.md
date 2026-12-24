# PolyStrata e Strata na RTX 2070 8 GB · VM Linux · 23/12/2026

Só velocidade. As baterias de qualidade com estes motores ainda não foram feitas. Os arquivos de modelo são os mesmos usados no llama.cpp.

| Modelo | llama.cpp b13591 | PolyStrata 0.2.20-poly.17 | Strata 0.2.41 | Melhor |
|---|---|---|---|---|
| Tiel-Coder 35B-A3B UD-IQ3_XXS | 54,8 | **72,8 a 74,4** | não testado | PolyStrata |
| Ornith 1.5 35B-A3B I-Compact | 65,9 | **73,5** | 51,8 | PolyStrata |
| Flint v1.1 UD-Q3_K_XL | 42,6 | **53,4 a 54,2** | não testado | PolyStrata |
| Inkling 2 Mini IQ3_S | 20,0 | **41,1 a 46,3** | 26,4 | PolyStrata |
| Qwen4 35B-A3B UD-IQ4_XS | **46,7** | 19,6 | não subiu | llama.cpp |
| Muse-Glimmer 1.5 30B UD-Q4_K_XL | 4,2 | não testado | 3,8 | nenhum: abaixo de 9 |

Geração em tok/s. Leitura de um texto de cerca de 3 a 4 mil tokens, em tok/s:

| Modelo | llama.cpp | PolyStrata | Strata |
|---|---|---|---|
| Tiel-Coder | 610 | 702 a 712 | – |
| Ornith | 512 | 702 | 171 |
| Flint | 457 | 492 a 690 | – |
| Inkling 2 | 390 | 493 a 571 | 95 |
| Qwen4 | 383 | 424 a 616 | – |
| Muse-Glimmer | 245 | – | 10 |

## Como foi medido

- Mesmas 4 perguntas de até 192 tokens e a mesma leitura das medidas do llama.cpp, temperatura 0, uma sessão. O valor é a média das duas últimas perguntas; nas medidas `quente-*`, a média das 4 na última rodada.
- Contexto de 28672 no llama.cpp e no PolyStrata e de 32K no Strata.
- PolyStrata: `--vram-pool --vram-reserve-mib 256`, sozinho (`pool`) ou com `--threads 8 --window 6` (`t8w6`; no Inkling 2, só `--threads 8`). Ele usa cerca de 7,5 GB da placa.
- Strata: `strata launch` com os ajustes automáticos, `--vision off --parallel 1`.

## O que limita a comparação

- **Condições diferentes:** o llama.cpp foi medido com 4 threads e a placa em 125 W (Flint em 150 W, Muse-Glimmer UD-Q4_K_XL em 125 W); aqui a placa está em 165 W e o PolyStrata usou até 8 threads. No llama.cpp, subir de 125 para 175 W rendeu menos de 2% no Qwen4 e no Ornith; o efeito das threads não foi medido.
- **Relógio diferente:** no llama.cpp a velocidade vem do servidor; aqui, do tempo entre o primeiro e o último trecho recebido.
- **Disco lento:** os modelos ficam em HD, a cerca de 60 MB/s. A primeira medida do Ornith (41,3 tok/s) ainda lia do disco e não vale para comparar.
- **Qwen4 no PolyStrata:** as três medidas ficaram entre 19,6 e 23,5 tok/s, mesmo repetindo as perguntas por 3 rodadas. O arquivo tem 32 GB e não cabe inteiro na RAM.
- **Inkling 2 no Strata:** sem o acelerador DFlash 2, que é um download à parte.

## Cuidado com o Qwen4 no Strata

Para usar o GGUF da Unsloth, o Strata grava antes uma cópia dividida do modelo, de quase 20 GB. Nesta VM, a gravação saturou o disco e deixou o sistema sem responder por alguns minutos. O teste foi interrompido e não há medida de velocidade.

## Arquivos

`medidas-polystrata.jsonl` e `medidas-strata.jsonl`: uma linha por medida, com argumentos, VRAM, RAM livre e temperatura da placa.
