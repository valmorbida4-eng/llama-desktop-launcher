# NVIDIA GeForce RTX 4090 (24564 MiB): notas de qualidade

AMD Ryzen 7 5700X 8-Core Processor, 16 núcleos, 60.2 GB de RAM, PCIe gen 4 x16 (máx x16), driver 595.91.07, limite 450.00 W. Tempo de máquina: 107 min; custo: US$ 0,79.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | polystrata-0.2.20-poly.17 | 65536 | 5/10 | 14/16 | — | 24/24 | 23044 | 8,4 |
| Ornith-1.5-35B-A3B-I-Compact | polystrata-0.2.20-poly.17 | 65536 | 5/10 | 15/16 | — | 22/24 | 19638 | 10,4 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | polystrata-0.2.20-poly.17 | 65536 | 4/10 | 16/16 | — | 23/24 | 16040 | 7,8 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | llamacpp-b13591 | 65536 | 10/10 | — | — | — | 18680 | 8,1 |
| gpt-oss-20b-Q4_K_M | llamacpp-b13591 | 65536 | 1/10 | — | — | — | 13024 | 11,8 |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | llamacpp-b13591 | 65536 | 2/10 | 16/16 | — | 21/24 | 20200 | 24,9 |
| gemma-4-E4B-it-Q4_K_M | llamacpp-b13591 | 65536 | 5/10 | 15/16 | — | 20/24 | 4752 | 9,1 |
| Inkling-2-Mini-IQ3_S | polystrata-0.2.20-poly.17 | 65536 | 6/10 | 15/16 | — | 23/24 | 14302 | 16,0 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-UD-IQ4_XS | ✓ / ✓ | ✓ / 93 | 0 / 67,69 | ✓ / ✓ | 19,44 / 15,56 | 5/10 | 115.529 | 6,8 |
| Ornith-1.5-35B-A3B-I-Compact | 75 / ✓ | ✓ / ✓ | 0 / 0 | ✓ / ✓ | 11,67 / 7,78 | 5/10 | 163.722 | 8,5 |
| Tiel-Coder-35B-A3B-UD-IQ3_XXS | ✓ / 75 | ✓ / 15 | 0 / 0 | ✓ / ✓ | 5,83 / 3,89 | 4/10 | 147.705 | 6,4 |
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 10/10 | 94.547 | 8,1 |
| gpt-oss-20b-Q4_K_M | 75 / 75 | 80 / 50 | 55,69 / cortado | 87,5 / ✓ | 17,5 / 0 | 1/10 | 175.911 | 11,8 |
| Nemotron-3.5-Lightning-30B-UD-Q3_K_XL | cortado / ✓ | cortado / cortado | cortado / cortado | 85 / ✓ | cortado / cortado | 2/10 | 272.172 | 20,6 |
| gemma-4-E4B-it-Q4_K_M | ✓ / ✓ | 73 / ✓ | 0 / 6,92 | ✓ / ✓ | 11,67 / 13,61 | 5/10 | 61.296 | 5,7 |
| Inkling-2-Mini-IQ3_S | ✓ / ✓ | ✓ / ✓ | 59,23 / 39,85 | ✓ / ✓ | 27,22 / 66,67 | 6/10 | 113.461 | 13,5 |

## Falhas nas baterias

- Qwen4-35B-A3B-UD-IQ4_XS, v1: logica-pegadinha, formato-json
- Qwen4-35B-A3B-UD-IQ4_XS, v2-longa: nenhuma
- Ornith-1.5-35B-A3B-I-Compact, v1: mat-problema
- Ornith-1.5-35B-A3B-I-Compact, v2-longa: l-instr-restricoes, l-contexto-8k
- Tiel-Coder-35B-A3B-UD-IQ3_XXS, v1: nenhuma
- Tiel-Coder-35B-A3B-UD-IQ3_XXS, v2-longa: l-codigo-expr
- Nemotron-3.5-Lightning-30B-UD-Q3_K_XL, v1: nenhuma
- Nemotron-3.5-Lightning-30B-UD-Q3_K_XL, v2-longa: l-codigo-expr (cortado), l-contexto-8k, x-contexto-16k
- gemma-4-E4B-it-Q4_K_M, v1: mat-percent
- gemma-4-E4B-it-Q4_K_M, v2-longa: l-logica-grade, l-instr-restricoes, l-codigo-expr, x-contexto-24k
- Inkling-2-Mini-IQ3_S, v1: codigo-cpf
- Inkling-2-Mini-IQ3_S, v2-longa: c-logica-letras

Clock sob carga: clock em carga: medio 2665, maior 2670, limite da placa 3105 MHz (85%); pico 285 W; 20 medidas, 20 sem motivo -> normal

## Observações

- Falhas da v1 lidas uma a uma. As notas acima não foram alteradas, mas em três casos a resposta estava certa e o corretor recusou:
  - Qwen4, `logica-pegadinha`: respondeu "5 minutos", que é o certo; o corretor recusou porque o texto cita "100 minutos" ao explicar o erro comum.
  - Qwen4, `formato-json`: respondeu "Camberra", grafia correta em português; o corretor só aceita "Canberra".
  - Ornith, `mat-problema`: respondeu "7 vacas", que é o certo; o corretor recusou porque a conferência mostrada cita o 23 das galinhas.
  - São erros de verdade: Gemma E4B em `mat-percent` (respondeu 599,8) e Inkling 2 em `codigo-cpf` (o código recusa um CPF válido).
- Nemotron: 7 das 10 respostas dos 5 testes foram cortadas nos 30.000 tokens, ainda pensando. Só uma foi errada de fato. A nota mede mais o limite de tokens do que o acerto.
- gpt-oss 20B: das 9 respostas sem acerto, 1 foi cortada e 8 foram erradas.
- Primeira máquina escolhida (Reino Unido) não ligou, por porta já ocupada no servidor do dono; foi destruída em 2 minutos, sem custo, e trocada pela de Massachusetts.
- **Raciocínio encerrado pelo motor:** o PolyStrata e o Basalt encerram o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e forçam a resposta final. Isso não aparece como "cortado". Nesta placa atingiu 15 respostas, todas erradas: Qwen4, Ornith e Tiel Coder 4 cada (`l-mcdc` e `l-agenda`, nas duas rodadas) e Inkling 2 3. Os modelos do llama.cpp não tiveram esse limite, então a comparação entre motores nos 5 testes fica desigual.
