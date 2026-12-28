# Qwen4 e Mistral 5 Nano juntos na L4 do Colab (28/12/2026)

Prova curta: ver se os dois cabem juntos e a velocidade. Não é bateria de notas.

- **Placa:** NVIDIA L4 (23.034 MiB), 53 GB de RAM, 12 CPUs. 14:52 a 15:36, 1,92 crédito (24,29 -> 22,37), com ~2 min de uma T4 que veio por engano.
- **Qwen4:** 35B-A3B UD-IQ4_XS, PolyStrata poly.17 aberto pelo launcher 0.45.2, contexto 73.728.
- **Nano:** NemoChonk 95B UD-IQ2_XXS (2 bits), contexto 49.152. No PolyStrata poly.18 (`STRATA_POLY_MIRROR=0`, KV q8_0), fora do launcher; ou no llama.cpp b13591, como revisor do launcher.

| Montagem | VRAM Qwen4 / Nano (MiB) | Um por vez, tok/s | Ao mesmo tempo, tok/s | RAM livre mínima |
|---|---|---|---|---|
| Metade para cada um (PolyStrata) | 11.333 / 11.016 | 63,2 / 16,6 | 41,7 / 16,3 | 37 GiB |
| Nano maior (PolyStrata) | 7.938 / 14.216 | 54,8 / 15,8 | 36,9 / 15,4 | 34 GiB |
| Nano como revisor do launcher, com cache na placa (llama.cpp) | 11.033 / 10.819 | 59,4 / 23,8 | 45,7 / 17,8 | 37 GiB |

- São medianas de 3 respostas de até 350 tokens. No PolyStrata o Nano começou frio (9 e 13 tok/s na 1ª, 24 e 26 na 3ª); em texto longo chegou a 39.
- Leitura de ~3 mil tokens: Qwen4 3,0 a 3,6 s; Nano 9,7 a 13,4 s.

## Revisor do launcher

| Ajuste do revisor | Resultado |
|---|---|
| Dispositivo em Automático, ajuste ligado | foi para a CPU (`-dev none -ngl 0`), 4,5 tok/s em uma leitura de 8 s; encerrado |
| CUDA0, ajuste ligado | recusado: pede 25,6 GB, havia 11,3 GB livres |
| CUDA0, ajuste desligado, `cpuMoe` 999, `moeCacheMib` 6000 | abriu em 58 s, 23,8 tok/s |

## Ciclo de revisão (1 tarefa de programação minha, divisão ao meio, PolyStrata)

| Etapa | Tokens | Segundos | tok/s |
|---|---|---|---|
| Qwen4 responde | 3.693 | 51,6 | 74,3 |
| Nano revisa | 19.888 | 544,0 | 39,0 |
| Qwen4 finaliza | 3.034 | 43,8 | 75,3 |

A primeira resposta travava (laço infinito quando não há caminhão esperando). O Nano apontou esse erro e a versão final acertou 403 de 403 casos contra uma simulação independente. É um caso só: nos 18 testes da RTX 5060 Ti a revisão não mudou o total (14/18 antes e depois).

## Observações

- A 1ª abertura falhou por `libcuda.so.1`: no Colab ela fica em `/usr/lib64-nvidia`. O gerador já foi corrigido.
- O ciclo não foi repetido com o Nano no llama.cpp, então a velocidade dele em texto longo pelo launcher não foi medida.
