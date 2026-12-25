# NVIDIA RTX PRO 4000 Blackwell (24467 MiB): notas de qualidade

AMD EPYC 7402 24-Core Processor, 7 núcleos, 98.6 GB de RAM, PCIe gen 4 x16 (máx x16), driver 610.57.04, limite 145.00 W. Tempo de máquina: 39 min; custo: US$ 0,29.

Alertas: 7 núcleos: o roteiro pede 8

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-NVFP4 | basalt-0.11.0 | 65536 | 6/10 | — | — | — | 20684 | 5,3 |
| Muse-Glimmer-1.5-30B-NVFP4 | basalt-0.11.0 | 65536 | 10/10 | — | — | — | 18032 | 7,4 |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | basalt-0.11.0 | 65536 | 8/10 | — | — | — | 10680 | 10,2 |
| Qwen4-35B-A3B-STQ-4.000bpw | basalt-0.11.0 | 65536 | 7/10 | — | — | — | 18932 | 5,3 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-NVFP4 | ✓ / ✓ | ✓ / ✓ | 11,08 / 88 | ✓ / ✓ | 5,83 / 27,22 | 6/10 | 120.171 | 5,3 |
| Muse-Glimmer-1.5-30B-NVFP4 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 10/10 | 84.718 | 7,3 |
| Muse-Glimmer-1.5-30B-STQ-2.00bpw | ✓ / ✓ | ✓ / ✓ | 94 / ✓ | ✓ / ✓ | 27,22 / ✓ | 8/10 | 116.111 | 10,2 |
| Qwen4-35B-A3B-STQ-4.000bpw | 87,5 / ✓ | ✓ / ✓ | 94 / 0 | ✓ / ✓ | ✓ / ✓ | 7/10 | 107.465 | 5,3 |

## Falhas nas baterias

- v1 e v2 não rodaram nesta placa: o plano pedia só os 5 testes novos nela.


Clock sob carga: clock em carga: medio 2228, maior 2302, limite da placa 3090 MHz (74%); pico 145 W; 18 medidas, 0 sem motivo -> normal

## Observações

- Nesta placa só rodaram os 5 testes novos: velocidade, v1, v2 e contexto já tinham sido medidos antes e estão em `COMPARACAO-DAS-PLACAS.md` e `COMPARACAO-MUSE-GLIMMER.md`.
- Muse Glimmer: a NVFP4 (4 bits) fez 10/10 e a STQ de 2,00 bits fez 8/10. As duas falhas da versão menor foram na rodada 1: `l-mcdc` (nota 94) e `l-agenda` (27,22); na rodada 2 ela acertou as duas. Os dois Muse rodaram com o rascunho.
- Qwen4 35B: a NVFP4 fez 6/10 e a STQ de 4,0 bits fez 7/10. Uma resposta de diferença em 10 não mostra que uma versão é melhor que a outra.
- Os 40 pedidos terminaram dentro dos limites: nenhum cortado em 30.000 tokens e nenhum passou de 900 s.
- A placa trabalhou no limite de energia dela (145 W), por isso o clock médio de 74% do máximo; não é trava.
- **Raciocínio encerrado pelo motor:** o PolyStrata e o Basalt encerram o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e forçam a resposta final. Isso não aparece como "cortado". Nesta placa atingiu 9 respostas, 7 delas erradas: Qwen4 NVFP4 4, Qwen4 STQ 4,0 bits 3 e Muse STQ 2,00 bits 2. A Muse NVFP4 (10/10) não foi atingida.
