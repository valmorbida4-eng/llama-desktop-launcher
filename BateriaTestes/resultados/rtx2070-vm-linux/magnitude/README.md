# Magnitude na RTX 2070 8 GB · VM Linux · 25/12/2026

Magnitude 0.3.52, placa a 165 W, mesmos arquivos, perguntas e scripts usados no PolyStrata 0.2.20-poly.17. Um modelo por vez, janela de 32K na velocidade, na bateria e nas sessões.

**Resultado: o PolyStrata é mais rápido em conversa curta nos três modelos.** O Magnitude só ganha no Ornith com a janela cheia. No Inkling 2 com 128K, ele responde abaixo do mínimo de 9 tok/s.

| Modelo | Conversa curta: Magnitude | Conversa curta: PolyStrata | v2 curta no Magnitude |
|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | 22,5 | **76,1** | 10/12 (2 sem resposta por queda do motor); 12/12; 12/12 |
| Ornith-1.5-35B-A3B-I-Compact | 32 | **73,5** | 12/12 |
| Inkling-2-Mini-IQ3_S | 20 | **41,1 a 46,3** | 11/12 |

Conversa curta em tok/s: média das duas últimas de 4 perguntas, depois do aquecimento. O PolyStrata foi medido com janela de 28K.

## Janela cheia

Códigos achados · leitura / resposta em tok/s.

| Modelo | 64K Magnitude | 64K PolyStrata | 128K Magnitude | 128K PolyStrata |
|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | 3/3 · 514 / 18 | 3/3 · 690 / 42,9 | 3/3 · 416 / 14,9 | 3/3 · 732 / 35,9 |
| Ornith-1.5-35B-A3B-I-Compact | 3/3 · 759 / 21,3 | 3/3 · 433 / 10,3 | 3/3 · 534 / 12,8 | 3/3 · 501 / 10,1 |
| Inkling-2-Mini-IQ3_S | 3/3 · 167 / 9,9 | 3/3 · 602 / 30,8 | 3/3 · 159 / 3,9 | 3/3 · 571 / 21,2 |

## Sessões ao mesmo tempo

Velocidade por sessão · total somado · maior espera até a primeira palavra (rodada do meio de 3).

| Modelo | 1 sessão | 2 sessões | 4 sessões |
|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | 26,3 · 21,2 · 2,3 s | 17,2 a 20,4 · 29,1 · 5,0 s | 7,4 a 13,7 · 22,2 · 27,4 s |
| Ornith-1.5-35B-A3B-I-Compact | 28,4 · 23,2 · 2,0 s | 18 a 20,1 · 30,8 · 3,9 s | 13,2 a 13,4 · 24,7 · 22,0 s |
| Inkling-2-Mini-IQ3_S | 13,1 · 10,3 · 5,3 s | 6,7 a 7,3 · 11 · 11,8 s | 3,8 a 4,9 · 12,7 · 28,0 s |

No PolyStrata, o Qwen4 somou 34,8, 44,3 e 38,5 tok/s com 1, 2 e 4 sessões (`../motores/README.md`).

## O que observar

- **A versão 0.3.52 recusa a RTX 2070 pelo CUDA** (`compute capability 7.5 is below the sm_80 emission floor`) e usa o Vulkan.
- **Ele cai para o processador sem avisar.** Nesta VM, a variável `__EGL_VENDOR_LIBRARY_FILENAMES` apontando para o Mesa escondia a placa do Vulkan, e o Qwen4 rodou a cerca de 10 tok/s só no processador. Essa medida foi descartada. Confira com `magnitude devices list` e veja o uso da placa antes de medir.
- **Queda do motor:** na primeira bateria do Qwen4, o processo que lê os especialistas do disco parou (`the expert watcher stopped serving`) e duas perguntas ficaram sem resposta. O motor voltou sozinho. Em mais duas rodadas da mesma bateria, a falha não se repetiu.
- **Carga:** de 38 a 266 s por modelo. A primeira resposta depois de carregar é bem mais lenta.
- Placa: até 70 °C e 6,9 GB.

## Arquivos

`medidas.jsonl` (velocidade e sessões), `contexto-3codigos.jsonl` e as baterias `v2-curta-*.json`, sem edição além do caminho da pasta do modelo.
