# NVIDIA GeForce RTX 5090 (32607 MiB): notas de qualidade

AMD EPYC 7513 32-Core Processor, 2 núcleos, 64 GB de RAM, driver 580.178.04, limite de energia não informado. Tempo de máquina: 160 min; custo: 222 créditos.

Alertas: disco livre 91 GB: o roteiro pede 120; 2 núcleos: o roteiro pede 8

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Qwen3.8-27B-UD-Q6_K_XL | llamacpp-b13591 | 65536 | 9/10 | 15/16 | 12/12 | 23/24 | 28894 | 49,7 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen3.8-27B-UD-Q6_K_XL | ✓ / ✓ | ✓ / ✓ | cortado / ✓ | ✓ / ✓ | ✓ / ✓ | 9/10 | 140.818 | 35,0 |

## Falhas nas baterias

- Qwen3.8-27B-UD-Q6_K_XL, v1: formato-json
- Qwen3.8-27B-UD-Q6_K_XL, v2-curta: nenhuma
- Qwen3.8-27B-UD-Q6_K_XL, v2-longa: l-codigo-expr (cortado)

## Velocidade

**Qwen3.8-27B-UD-Q6_K_XL.** "Perguntas comuns" é a medida que compara placas; "RAM livre" é o menor valor visto, sem contar a memória que o sistema usa para guardar arquivos; "leituras do disco" são as páginas que o sistema teve de buscar durante a medida.

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| placa-inteira (llamacpp-b13591) | 58,1 | 57,3 | 3243,7 | 25070 | — | — | — | — |
| mtp-n3 (llamacpp-b13591) | 116 | 141,6 | 2884,4 | 26367 | — | — | — | — |
| mtp-n5 (llamacpp-b13591) **escolhido** | 124,4 | 158,4 | 2914,6 | 26374 | — | — | — | — |

- Qwen3.8-27B-UD-Q6_K_XL (llamacpp-b13591): perguntas comuns 124,4 tok/s; texto previsível 158,4 tok/s; leitura 2914,6 tok/s; 26374 MiB.
  - Contexto 32K: passa (3/3 códigos, 148,3 tok/s; 28.922 tokens lidos em 9,1 s, 3227,3 tok/s)
  - Contexto 64K: passa (3/3 códigos, 131,9 tok/s; 57.858 tokens lidos em 64,6 s, 897,7 tok/s)
- Qwen3.8-27B-UD-Q6_K_XL-kv8 (llamacpp-b13591): só contexto, sem bateria
  - Contexto 128K: passa (3/3 códigos, 102,2 tok/s; 117.816 tokens lidos em 106,4 s, 1108,9 tok/s)
- Qwen3.8-27B-UD-Q5_K_XL (llamacpp-b13591): só contexto, sem bateria
  - Contexto 256K: passa (3/3 códigos, 34,9 tok/s; 239.721 tokens lidos em 268,6 s, 893,7 tok/s)
**Muse-Glimmer-1.5-30B-NVFP4**

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| spec16 (basalt-0.11.0) **escolhido** | 341,6 | 326,3 | 14680,3 | 17572 | — | — | — | — |

- Muse-Glimmer-1.5-30B-NVFP4 (basalt-0.11.0): perguntas comuns 341,6 tok/s; texto previsível 326,3 tok/s; leitura 14680,3 tok/s; 17572 MiB.
  - Contexto 64K: passa (3/3 códigos, 412,7 tok/s; 57.869 tokens lidos em 5,7 s, 10361,3 tok/s)
  - Contexto 256K: passa (3/3 códigos, 349,6 tok/s; 239.549 tokens lidos em 93,5 s, 2568,5 tok/s)
  - Contexto 512K: passa (3/3 códigos, 216,2 tok/s; 489.045 tokens lidos em 269,1 s, 1820,4 tok/s)
  - Contexto 1M: passa (3/3 códigos, 126,8 tok/s; 983.109 tokens lidos em 870 s, 1130,9 tok/s)
**Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S**

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| placa-inteira (llamacpp-b13591) **escolhido** | 308,4 | 276,5 | 12087,4 | 21707 | — | — | — | — |

- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S (llamacpp-b13591): perguntas comuns 308,4 tok/s; texto previsível 276,5 tok/s; leitura 12087,4 tok/s; 21707 MiB.
  - Contexto 256K: passa (3/3 códigos, 198,8 tok/s; 239.832 tokens lidos em 59,4 s, 4052,5 tok/s)
  - Contexto 512K: passa (3/3 códigos, 143,5 tok/s; 489.946 tokens lidos em 159,2 s, 3087,1 tok/s)
  - Contexto 1M: passa (3/3 códigos, 96,3 tok/s; 984.793 tokens lidos em 591,8 s, 1667 tok/s)
**NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL**

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| poly-sem-copia (polystrata-0.2.20-poly.18) **escolhido** | 52,7 | 85,5 | 311,3 | 29844 | — | — | — | — |

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 52,7 tok/s; texto previsível 85,5 tok/s; leitura 311,3 tok/s; 29844 MiB.
  - Contexto 128K: passa (3/3 códigos, 25,6 tok/s; 118.545 tokens lidos em 624,4 s, 190 tok/s)
  - Contexto 256K: não rodou: orçamento: precisa de ~30 min e restam 35
**Muse-Glimmer-1.5-30B-UD-Q4_K_XL**

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| dflash-n7 (llamacpp-b13591) **escolhido** | 182,8 | 310,3 | 3369,1 | 17838 | — | — | — | — |

- Muse-Glimmer-1.5-30B-UD-Q4_K_XL (llamacpp-b13591): perguntas comuns 182,8 tok/s; texto previsível 310,3 tok/s; leitura 3369,1 tok/s; 17838 MiB.
  - Contexto 512K: passa (3/3 códigos, 14,8 tok/s; 489.887 tokens lidos em 431,2 s, 1138,2 tok/s)
  - Contexto 1M: não rodou: orçamento: precisa de ~22 min e restam 25
- Qwen3.8-27B-UD-Q4_K_XL (llamacpp-b13591): só contexto, sem bateria
  - Contexto 256K: passa (3/3 códigos, 72,8 tok/s; 239.721 tokens lidos em 211,6 s, 1134,5 tok/s)

## Observações

- **Placa dividida com outros clientes:** a Hostinger reparte a mesma RTX 5090. Os registros do llama.cpp mostram pausas de 10 a 60 s, com placa e processador em zero, em 41% a 48% do tempo dos testes longos. As velocidades desta pasta incluem as pausas; as notas não dependem delas.
- **Sem as pausas:** nas baterias e nos testes novos do Qwen 3.8 a mediana medida a cada 3 s foi de 126 tok/s, contra 75 na média com pausas. Uma RTX 5090 só sua deve ser mais rápida do que os números daqui.
- **Só 2 núcleos de processador.** Isso pesa no Mistral 5 Nano, que deixa parte do modelo na RAM: 52,7 tok/s aqui, contra 74 a 84 na RTX 3090 da Vast.ai. Esse número não representa a RTX 5090.
- **Qwen 3.8 27B:** as notas são do arquivo UD-Q6_K_XL com rascunho MTP (n=5). `-kv8` é o mesmo arquivo com a memória de contexto em 8 bits, para caber 128K. Em 256K só couberam o UD-Q5_K_XL sem rascunho (34,9 tok/s) e o UD-Q4_K_XL com rascunho (72,8 tok/s). Esses dois não fizeram as baterias aqui.
- **Um milhão de tokens:** o Muse Glimmer (NVFP4, Basalt) e o Cascade 3 (Q4_K_S, llama.cpp) acharam os 3 códigos em cerca de 984 mil tokens. A leitura levou 14 min 30 s no Muse e 9 min 52 s no Cascade.
- **Achar 3 códigos num texto longo é um teste simples.** Ele prova que a janela funciona, não que o modelo raciocina bem com ela cheia.
- **Muse no llama.cpp (UD-Q4_K_XL):** em 512K acertou 3/3, mas respondeu a 14,8 tok/s; no Basalt foram 216.
- **Não rodaram por falta de tempo de máquina:** Mistral 5 Nano em 256K e Muse UD-Q4_K_XL em 1M.
- Energia, temperatura e clock não aparecem porque a Hostinger não os informa.
