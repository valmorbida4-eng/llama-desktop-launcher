# PolyStrata e Strata na RTX 2070 8 GB · VM Linux · 23 e 24/12/2026

Os arquivos de modelo são os mesmos usados no llama.cpp. O PolyStrata tem velocidade e baterias de qualidade; o Strata, só velocidade.

**Correção de 24/12/2026:** a primeira versão deste texto dizia que o Qwen4 era mais lento no PolyStrata (19,6 tok/s). Aquela medida lia o modelo do HD, enquanto a do llama.cpp usou uma cópia no SSD. Com os dois no SSD, o PolyStrata é mais rápido também no Qwen4.

## Velocidade

| Modelo | llama.cpp b13591 | PolyStrata 0.2.20-poly.17 | Strata 0.2.41 | Melhor |
|---|---|---|---|---|
| Tiel-Coder 35B-A3B UD-IQ3_XXS | 54,8 | **72,8 a 74,4** | não testado | PolyStrata |
| Ornith 1.5 35B-A3B I-Compact | 65,9 | **73,5** | 51,8 | PolyStrata |
| Flint v1.1 UD-Q3_K_XL | 42,6 | **53,4 a 54,2** | não testado | PolyStrata |
| Inkling 2 Mini IQ3_S | 20,0 | **41,1 a 46,3** | 26,4 | PolyStrata |
| Qwen4 35B-A3B UD-IQ4_XS, no SSD | 46,7 | **66,7 a 79,3** nas baterias; 76,1 repetindo as perguntas | não subiu | PolyStrata |
| Muse-Glimmer 1.5 30B UD-Q4_K_XL | 4,2 | não testado | 3,8 | nenhum: abaixo de 9 |

Geração em tok/s. Leitura de um texto de cerca de 3 a 4 mil tokens, em tok/s:

| Modelo | llama.cpp | PolyStrata | Strata |
|---|---|---|---|
| Tiel-Coder | 610 | 702 a 712 | – |
| Ornith | 512 | 702 | 171 |
| Flint | 457 | 492 a 690 | – |
| Inkling 2 | 390 | 493 a 571 | 95 |
| Qwen4, no SSD | 383 | 607 | – |
| Muse-Glimmer | 245 | – | 10 |

## Qualidade no PolyStrata

Mesmas baterias, contexto de 28672, ajuste `t8w6` (no Inkling 2, só `--threads 8`). Nota oficial da bateria (v1 + v2 curta + v2 longa) e tempo somado das respostas.

| Modelo | llama.cpp | PolyStrata | v1 | v2 curta | v2 longa |
|---|---|---|---|---|---|
| Tiel-Coder | 49/52 em 10,3 min | **50/52** em 7,0 min | 16/16 | 12/12 | 22/24 |
| Ornith | 48/52 em 11,0 min | **50/52** em 10,8 min | 16/16 | 12/12 | 22/24 |
| Qwen4 | 49/52 em 10,2 min | 49/52 em 7,1 min | 13/16 | 12/12 | 24/24 |
| Inkling 2 | 49/52 em 31,9 min | 49/52 em 11,0 min | 15/16 | 11/12 | 23/24 |
| Flint | 45/52 em 29,4 min | **47/52** em 21,1 min | 16/16 | 12/12 | 19/24 |

Nenhum perdeu nota no total. Foi uma rodada por modelo, e diferenças de um ou dois pontos podem ser variação. O Flint errou as três perguntas de contexto longo (8K, 16K e 24K) no PolyStrata e duas das três no llama.cpp.

O PolyStrata limita o raciocínio a 75% do máximo de tokens da resposta; o llama.cpp rodou sem esse limite.

## Como foi medido

- Mesmas 4 perguntas de até 192 tokens e a mesma leitura das medidas do llama.cpp, temperatura 0, uma sessão. O valor é a média das duas últimas perguntas; nas medidas `quente-*`, a média das 4 na última rodada.
- Contexto de 28672 no llama.cpp e no PolyStrata e de 32K no Strata.
- PolyStrata: `--vram-pool --vram-reserve-mib 256`, sozinho (`pool`) ou com `--threads 8 --window 6` (`t8w6`; no Inkling 2, só `--threads 8`). Ele usa cerca de 7,5 GB da placa.
- Strata: `strata launch` com os ajustes automáticos, `--vision off --parallel 1`.

## O que limita a comparação

- **Condições diferentes:** o llama.cpp foi medido com 4 threads e a placa em 125 W (Flint em 150 W, Muse-Glimmer UD-Q4_K_XL em 125 W); aqui a placa está em 165 W e o PolyStrata usou até 8 threads. No llama.cpp, subir de 125 para 175 W rendeu menos de 2% no Qwen4 e no Ornith; o efeito das threads não foi medido.
- **Relógio diferente:** no llama.cpp a velocidade vem do servidor; aqui, do tempo entre o primeiro e o último trecho recebido.
- **Disco:** os modelos ficam em HD, a cerca de 60 MB/s. A primeira medida do Ornith (41,3 tok/s) ainda lia do disco e não vale para comparar.
- **O Qwen4 precisa do SSD:** o arquivo tem 32 GB e não cabe inteiro na RAM. Lendo do HD, ficou entre 19,6 e 23,5 tok/s no PolyStrata e em 18 no llama.cpp. Em `medidas-polystrata.jsonl`, só `quente-ssd-t8w6` vale para comparar.
- **Inkling 2 no Strata:** sem o acelerador DFlash 2, que é um download à parte.

## Cuidado com o Qwen4 no Strata

Para usar o GGUF da Unsloth, o Strata grava antes uma cópia dividida do modelo, de quase 20 GB. Nesta VM, a gravação saturou o disco e deixou o sistema sem responder por alguns minutos. O teste foi interrompido e não há medida de velocidade.

## Arquivos

`medidas-polystrata.jsonl` e `medidas-strata.jsonl`: uma linha por medida, com argumentos, VRAM, RAM livre e temperatura da placa. As baterias estão em `../v1/`, `../v2-curta/` e `../v2-longa/`, com o final `-PolyStrata`; nelas, só o caminho da pasta do modelo foi encurtado.

<!-- contexto-sessoes -->
## Contexto cheio e várias sessões no PolyStrata

24/12/2026, mesmos ajustes das baterias, um modelo por vez. Teste dos três códigos com a janela cheia; cada célula traz códigos achados · leitura / resposta em tok/s.

| Modelo | 64K | 128K |
|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | 3/3 · 690 / 42,9 | 3/3 · 732 / 35,9 |
| Inkling-2-Mini-IQ3_S | 3/3 · 602 / 30,8 | 3/3 · 571 / 21,2 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 3/3 · 543 / 27,2 | 3/3 · 481 / 19,2 |
| flint-v1.1-UD-Q3_K_XL | 3/3 · 436 / 17,8 | 3/3 · 300 / 14 |
| Ornith-1.5-35B-A3B-I-Compact | 3/3 · 433 / 10,3 | 3/3 · 501 / 10,1 |

Sessões ao mesmo tempo, contexto de 32K. Cada célula traz velocidade por sessão · total somado · maior espera até a primeira palavra (rodada do meio de 3):

| Modelo | 1 sessão | 2 sessões | 4 sessões |
|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | 62 · 34,8 · 3,2 s | 33 a 55,1 · 44,3 · 6,9 s | 19,1 a 44,9 · 38,5 · 20,9 s |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | 72,5 · 40,4 · 2,8 s | 30,7 a 49,6 · 41,8 · 7,1 s | 19,5 a 40,1 · 34,7 · 23,1 s |

O total inclui o tempo de leitura e por isso fica abaixo da soma das sessões. Com 4 sessões o total não cresce e a espera passa de 20 s: duas é o limite útil. Medidas em `sessoes-polystrata.jsonl`.
<!-- /contexto-sessoes -->

<!-- nano-95b -->
## Mistral 5 Nano 95B de 2 bits no poly.18

25/12/2026, NemoChonk-Nano-95B-A7B-Preview UD-IQ2_XXS (26,8 GB), no SSD, PolyStrata 0.2.20-poly.18, placa a 165 W.

**Só ficou rápido com `STRATA_POLY_MIRROR=0`.** Por padrão o motor guarda na RAM uma segunda cópia dos experts que ficam fora da placa. Aqui ela ocupou 19 GB, o arquivo não coube mais no cache e cada pergunta voltava a ler o SSD.

Contexto de 8K, `--vram-pool --vram-reserve-mib 256 --threads 8 --kv q8_0`, 12 perguntas de 192 tokens com o arquivo já lido; a velocidade é a média das 4 últimas:

| Cópia dos experts | Trocas de experts | Geração (tok/s) | Leitura de 2.721 tokens (tok/s) | RAM disponível mínima | Swap | SSD por pergunta |
|---|---|---|---|---|---|---|
| ligada (padrão) | ligadas | 5,2 | 22 | 10,1 GB | 1,0 → 1,8 GB | 2 a 8 GB |
| ligada (padrão) | desligadas | 6,2 | 24 | 10,2 GB | 1,0 → 1,8 GB | 1,5 a 10 GB |
| **desligada** | **ligadas** | **48,5** | 108 | 28,7 GB | sem aumento | 0 |
| desligada | desligadas | 30,5 | 108 | 28,7 GB | sem aumento | 0 |

Placa: 7.484 MiB com a cópia desligada, pico de 71 °C nos testes. O swap já tinha cerca de 1 GB em uso antes do teste.

| v1 | v2 curta | v2 longa | Total | Tempo | 5 testes novos |
|---|---|---|---|---|---|
| 14/16 | 12/12 | 23/24 | 49/52 | 18,9 min | **10/10** |

- Raciocínio no padrão do motor. Nenhuma resposta cortada, por tempo ou perto do teto de raciocínio (22.450 a 23.100 tokens), então nada foi repetido com raciocínio baixo.
- Erros: primeiro presidente do Brasil, função de CPF sem `import re` e uma pergunta de restrições de escrita, com resposta truncada pelo próprio modelo.
- Sem repetição em laço e sem erro no uso de ferramentas.
- **Ponto fraco: leitura.** Perguntas de contexto: 8K em 64 s, 16K em 130 s e 24K em 198 s, todas certas. Com a janela de 128K, 19 min (abaixo).
- Só uma sessão por vez neste modelo.
- O Qwen4 (poly.17) segue mais rápido, com 67 a 79 tok/s e leitura de 607 tok/s.

### 128K e decisor

Nano na placa e decisor `lev-Q4_K_M` no processador, sem revisor, 1 sessão de 128K. O Qwen4 é a mesma medida no poly.17.

| | Nano 95B | Qwen4 35B |
|---|---|---|
| Resposta com o decisor parado (mediana de 8 perguntas) | 48,5 tok/s | 70 a 74 tok/s |
| Resposta com o decisor trabalhando | 22 a 23 tok/s | 30 a 48 tok/s |
| Decisão com o principal parado | 1,8 s | 1,7 a 1,8 s |
| Decisão com o principal respondendo | 6,0 a 7,1 s | 3,6 a 7,1 s |
| Três códigos na janela cheia | 3/3 (121 mil tokens) | 3/3 (118 mil tokens) |
| Leitura na janela cheia | **105 tok/s: 19 min até a resposta** | 731 tok/s |
| Resposta na janela cheia | 28,4 tok/s | 38,4 tok/s |
| RAM disponível mínima | 23,7 GB | 10,4 GB |

A leitura não melhorou com `--prompt-batch` 2048 ou 4096, `STRATA_NEMO_ROUTE_GPU=1` com `STRATA_NEMO_ROUTE_CHUNK=2048`, nem `STRATA_NEMO_STREAM_MIN_USES=1`: ficou entre 102 e 117 tok/s em 6.465 tokens.

Medidas em `medidas-nano-95b.jsonl`. As linhas `8k-base`, `8k-kv-q8` e `8k-sem-trocas` são da primeira tentativa, com o modelo ainda frio.
<!-- /nano-95b -->

## Janela cheia de 256K e 512K

25 e 26/12/2026, placa em 165 W, decisor `lev-Q4_K_M` no processador, sem revisor, 1 sessão. O teste esconde três códigos no texto e pede os três no fim.

| Modelo e contexto (KV) | 256K cheio | 512K cheio |
|---|---|---|
| Qwen4 35B, KV `fp16` (padrão) | falhou: falta de VRAM | falhou: falta de VRAM |
| Qwen4 35B, KV `q8_0` | **3/3** (239.355 tokens) | falhou: falta de VRAM |
| Nano 95B, KV `q8_0` | **3/3** (249.237 tokens) | **3/3** (508.781 tokens) |

| Nos testes que passaram | Qwen4 `q8_0` 256K | Nano 256K | Nano 512K |
|---|---|---|---|
| Leitura | **682 tok/s** | 97,8 tok/s | 80,6 tok/s |
| Tempo até a resposta | **5 min 52 s** | 42 min 30 s | 1 h 45 min |
| Resposta na janela cheia | 35,1 tok/s | 25,7 tok/s | 18,0 tok/s |
| Perguntas curtas (mediana de 8) | 73,2 tok/s | 48,9 tok/s | 50,0 tok/s |
| Perguntas curtas com o decisor trabalhando | 31 a 40 tok/s | 18 a 23 tok/s | 20 a 24 tok/s |
| Decisão com o principal parado | 1,9 s | 1,8 s | 1,8 s |
| Decisão com o principal respondendo | 4,7 a 7,0 s | 5,8 a 9,4 s | 6,8 a 8,1 s |
| VRAM | 7.560 MiB | 7.488 MiB | 7.488 MiB |
| RAM disponível mínima | 10,2 GB | 23,6 GB | 23,7 GB |

- Com 256K e 512K configurados, o Qwen4 carrega e responde perguntas curtas em todos os casos. A falha só aparece quando o texto enche a janela: em `fp16`, ao ampliar o contexto para 200.704 linhas; em `q8_0`, para 331.776 linhas.
- As baterias de qualidade do Qwen4 não foram repetidas com `--kv q8_0`.
- O Nano usou `STRATA_POLY_MIRROR=0`. Ajustes: Nano no poly.18 com `--vram-pool --vram-reserve-mib 256 --threads 8 --kv q8_0`; Qwen4 no poly.17 com `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6`, mais `--kv q8_0` onde indicado.

Medidas em `medidas-contexto-grande.jsonl`.
