# NVIDIA GeForce RTX 3060 (12288 MiB): notas de qualidade

Intel(R) Xeon(R) Gold 6154 CPU @ 3.00GHz, 15 núcleos, 60.3 GB de RAM, PCIe gen 3 x16 (máx x16), driver 615.71.09, limite 170.00 W. Tempo de máquina: 120 min; custo: US$ 0,32.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0 | llamacpp-b13591 | 65536 | — | 13/16 | 9/12 | 13/24 | 9965 | 8,3 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S | llamacpp-b13591 | 65536 | — | 16/16 | 12/12 | — | 11235 | 8,6 |

## Falhas nas baterias

- Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0, v1: mat-percent, mat-juros, codigo-cpf
- Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0, v2-curta: c-conhecimento, c-formato-json, c-extracao (cortado)
- Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0, v2-longa: c-logica-letras (cortado), c-conhecimento, c-formato-json, l-mat-etapas, l-logica-grade (cortado), l-instr-restricoes, l-extracao-pedido, l-ferramentas-seq, l-ferramentas-multi, l-codigo-expr, l-contexto-8k
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S, v1: nenhuma
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S, v2-curta: nenhuma

## Velocidade

- Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0 (llamacpp-b13591): perguntas comuns 136,4 tok/s; texto previsível 136,2 tok/s; leitura 2457,1 tok/s; 9719 MiB.
  - Contexto 32K: passa (3/3 códigos, 122,3 tok/s; 28.890 tokens lidos em 12,1 s, 2397,7 tok/s)
  - Contexto 64K: passa (3/3 códigos, 113,9 tok/s; 57.905 tokens lidos em 27,8 s, 2088,1 tok/s)
  - Contexto 128K: passa (3/3 códigos, 97,8 tok/s; 117.899 tokens lidos em 69,4 s, 1701,2 tok/s)
  - Contexto 256K: passa (3/3 códigos, 74,2 tok/s; 239.831 tokens lidos em 198,8 s, 1208,1 tok/s)
  - Contexto 512K: não rodou: sem -ctk q8_0 -ctv q8_0: saiu com código 1: cmn  common_init_: failed to create context with model 'Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0.gguf' | srv    load_model: failed to create_context with model 'Nemotron || com -ctk q8_0 -ctv q8_0: saiu com código 1: cmn  common_init_: failed to create context with model 'Nemotron-Labs-Cascade-3-30B-A3B-LayerFit-Q2_0.gguf' | srv    load_model: failed to create_context with model 'Nemotron
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S (llamacpp-b13591): perguntas comuns 41,1 tok/s; texto previsível 42,1 tok/s; leitura 1422,4 tok/s; 11327 MiB.
  - Contexto 32K: passa (3/3 códigos, 39,7 tok/s; 28.891 tokens lidos em 15,5 s, 1871,6 tok/s)
  - Contexto 64K: passa (3/3 códigos, 37,1 tok/s; 57.906 tokens lidos em 34,7 s, 1673,3 tok/s)
  - Contexto 128K: passa (3/3 códigos, 32,4 tok/s; 117.900 tokens lidos em 84,9 s, 1390 tok/s)

Clock sob carga: clock em carga: medio 1703, maior 1942, limite da placa 2100 MHz (92%); pico 164 W; 94 medidas, 89 sem motivo -> normal

## Observações

- **Modelo:** Nemotron-Labs-Cascade-3-30B-A3B, da NVIDIA, em dois arquivos, os dois no llama.cpp: LayerFit-Q2_0 (9,7 GB, 2 bits), inteiro na placa; e Q4_K_S (22,45 GB), dividido com a RAM pelo cache de experts (`--moe-cache-fit`).
- **512K na versão de 2 bits não abriu:** faltou memória na placa, tanto com o contexto normal quanto em 8 bits. Em 256K já eram usados 11,5 dos 12 GB. Na Q4, 256K e 512K não foram testados nesta placa.
- **As notas variam de uma rodada para outra:** as baterias usam temperatura 0,3. O mesmo arquivo Q4_K_S fez 28 de 28 (v1 e v2 curta) aqui e 25 de 28 na RTX 3090, com 14 de 31 respostas idênticas. Diferenças de até 3 questões entre rodadas não dizem nada sobre a placa.
- **A versão de 2 bits perde qualidade:** 22 de 28 nas duas baterias curtas, abaixo das duas rodadas da Q4, e 13 de 24 na longa, contra 19 de 24 da Q4 na RTX 3090. Errou contas simples, a data da Lei Áurea, a moeda da Polônia e as duas tarefas com várias ferramentas.
- A Q4 não rodou a bateria longa nem os 5 testes novos nesta placa; eles estão na pasta `rtx3090-24gb-cascade3`.
- A máquina também rodou o Mistral 5 Nano no mesmo aluguel; tempo e custo acima são da rodada inteira.
