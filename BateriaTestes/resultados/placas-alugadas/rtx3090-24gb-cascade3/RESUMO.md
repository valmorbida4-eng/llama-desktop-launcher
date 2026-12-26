# NVIDIA GeForce RTX 3090 (24576 MiB): notas de qualidade

Intel(R) Xeon(R) CPU E5-2696 v3 @ 2.30GHz, 15 núcleos, 60.3 GB de RAM, PCIe gen 3 x16 (máx x16), driver 610.57.04, limite 350.00 W. Tempo de máquina: 72 min; custo: US$ 0,61.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S | llamacpp-b13591 | 65536 | 2/10 | 15/16 | 10/12 | 19/24 | 22236 | 21,5 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S | 62,5 / 75 | ✓ / ✓ | 2,31 / cortado | 87,5 / 85 | cortado / cortado | 2/10 | 176.180 | 16,1 |

## Falhas nas baterias

- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S, v1: codigo-cpf
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S, v2-curta: c-formato-lista (cortado), c-codigo
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S, v2-longa: l-logica-grade (cortado), l-instr-restricoes (cortado), l-codigo-sql, x-contexto-16k, x-contexto-24k

## Velocidade

- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S (llamacpp-b13591): perguntas comuns 192,8 tok/s; texto previsível 192,5 tok/s; leitura 5466,1 tok/s; 21992 MiB.
  - Contexto 32K: passa (3/3 códigos, 172,9 tok/s; 28.891 tokens lidos em 5,3 s, 5474,8 tok/s)
  - Contexto 64K: passa (3/3 códigos, 166,7 tok/s; 57.906 tokens lidos em 12,4 s, 4699,2 tok/s)
  - Contexto 128K: passa (3/3 códigos, 151,8 tok/s; 117.900 tokens lidos em 30,7 s, 3863,2 tok/s)
  - Contexto 256K: passa (3/3 códigos, 126,3 tok/s; 239.832 tokens lidos em 86,9 s, 2768,5 tok/s)
  - Contexto 512K: não rodou: sem -ctk q8_0 -ctv q8_0: saiu com código 1: cmn  common_init_: failed to create context with model 'Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S.gguf' | srv    load_model: failed to create_context with model 'Nemotron-Labs-C || com -ctk q8_0 -ctv q8_0: saiu com código 1: cmn  common_init_: failed to create context with model 'Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S.gguf' | srv    load_model: failed to create_context with model 'Nemotron-Labs-C

Clock sob carga: clock em carga: medio 1564, maior 1755, limite da placa 2100 MHz (83%); pico 347 W; 54 medidas, 53 sem motivo -> normal

## Observações

- **Modelo:** Nemotron-Labs-Cascade-3-30B-A3B, da NVIDIA, no arquivo Q4_K_S (22,45 GB), inteiro na placa com o llama.cpp.
- **512K não abriu:** faltou memória na placa, tanto com o contexto normal quanto em 8 bits. Em 256K já eram usados 23,8 dos 24 GB.
- **Respostas cortadas:** 3 respostas das baterias (`c-formato-lista`, `l-logica-grade` e `l-instr-restricoes`) e 3 das 10 respostas dos testes novos (`l-mcdc`, uma rodada, e `l-agenda`, as duas) bateram no limite de tokens antes de concluir. Contam como não acertadas, mas não são respostas erradas.
- **Erros de fato nas baterias:** `codigo-cpf` (recusa um CPF válido), `c-codigo` (criou a função com outro nome), `l-codigo-sql` (contou os produtos de forma errada) e as duas perguntas sobre texto longo, `x-contexto-16k` e `x-contexto-24k`. Achar códigos em 256K, portanto, não garante resposta certa sobre um texto longo.
- A máquina também rodou o Mistral 5 Nano e o Qwen4 no mesmo aluguel; tempo e custo acima são da rodada inteira.
- **As notas variam de uma rodada para outra:** as baterias usam temperatura 0,3. O mesmo arquivo fez 25 de 28 aqui (v1 e v2 curta) e 28 de 28 na RTX 3060, onde acertou `codigo-cpf`, `c-formato-lista` e `c-codigo`.
