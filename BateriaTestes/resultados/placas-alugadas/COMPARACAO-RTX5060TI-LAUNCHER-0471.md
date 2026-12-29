# RTX 5060 Ti: revisor em Automático no launcher 0.47.1

28/12/2026. A mesma máquina alugada do teste da 0.46.1: RTX 5060 Ti de 16 GB (180 W, PCIe 4.0 x8) e processador EPYC 7552 dividido com outros usuários. 29 minutos, US$ 0,24.

Modelos: Qwen4 35B-A3B UD-IQ4_XS (principal) e Mistral 5 Nano 95B UD-IQ2_XXS (revisor).

## Resultado

- **A correção funciona em placa NVIDIA.** Com o dispositivo em Automático e o ajuste automático ligado, o revisor passou de 12,1 para 37 tok/s, sem mexer em nada.
- **Em Automático, o ajuste ligado ou desligado dá no mesmo:** o launcher faz a mesma escolha e a velocidade é igual.
- **Escolher a placa à mão com o ajuste ligado continua lento:** 11,5 tok/s. Esse caso ainda usa o plano antigo. Para ter o ganho, deixar o dispositivo em Automático.

## Medidas

Qwen4 no PolyStrata poly.17 com contexto de 73.728, deixando 8,2 GB livres. Nano no llama.cpp b13591 com contexto de 49.152. Os dois abertos pelo launcher, com as mesmas configurações do teste da 0.46.1.

| Versão | Dispositivo | Ajuste automático | Escolha do launcher | Nano, mediana de 3 perguntas | Nano, 1.500 tokens | Tempo para abrir |
|---|---|---|---|---|---|---|
| 0.46.1 | Automático | ligado | plano do ajuste | 12,1 tok/s | 12,0 tok/s | 160 s |
| **0.47.1** | **Automático** | **ligado** | **cache de 2.560 MiB** | **37,1 tok/s** | **38,0 tok/s** | **30 s** |
| 0.47.1 (repetição) | Automático | ligado | cache de 2.560 MiB | 36,4 tok/s | 37,4 tok/s | 44 s |
| 0.46.1 | Automático | desligado | cache de 2.560 MiB | 39,4 tok/s | 41,6 tok/s | 45 s |
| 0.47.1 | Automático | desligado | cache de 2.560 MiB | 36,9 tok/s | 37,0 tok/s | 19 s |
| 0.47.1 | CUDA0, à mão | ligado | plano do ajuste | 11,5 tok/s | 11,7 tok/s | 69 s |

Outras medidas, com o dispositivo em Automático e o ajuste ligado:

| Medida | 0.46.1 | 0.47.1 |
|---|---|---|
| Os dois gerando juntos (Qwen4 / Nano) | 77,5 / 9,5 tok/s | 67,3 / 16,8 tok/s |
| Conta de memória na tela | 9 s | 1 s |
| Leitura de um texto de ~3 mil tokens | 6,8 s | 6,5 s |
| Pico de memória da placa | 14,6 GB | 14,8 GB |

## Ressalvas

- Com o cache, a 0.47.1 ficou uns 7% abaixo da 0.46.1 (37 contra 39,4 tok/s). O comando do motor foi o mesmo nas duas, então a causa provável é a carga do servidor, que é dividido; isso não foi isolado.
- O teste cobre um par de modelos e uma placa. Na L4 de 24 GB, onde o problema também apareceu, a 0.47.1 não foi medida.
- `LLAMA_ARG_THREADS=12` foi fixado como no teste anterior, porque a máquina mostra 192 núcleos e só 24 eram nossos.
- O limite do raciocínio e os argumentos extras do revisor, novos na 0.47.0, não foram testados.
