# NVIDIA GeForce RTX 3090 (24576 MiB): notas de qualidade

AMD Ryzen Threadripper 1950X 16-Core Processor, 10 núcleos, 69.7 GB de RAM, PCIe gen 3 x8 (máx x16), driver 610.57.04, limite 320.00 W. Tempo de máquina: 67 min; custo: US$ 0,33.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa2048 | llamacpp-b13591 | 65536 | 1/10 | 15/16 | 10/12 | 20/24 | 22246 | 10,5 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa8192 | llamacpp-b13591 | 65536 | 3/10 | — | — | — | 22246 | 8,0 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL-pensa16384 | llamacpp-b13591 | 65536 | 2/10 | — | — | — | 20068 | 16,6 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL-pensa8192 | llamacpp-b13591 | 65536 | 0/10 | — | — | — | 20068 | 10,2 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa16384 | llamacpp-b13591 | 65536 | 3/10 | — | — | — | 22246 | 12,5 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa2048 | 0 / 37,5 | 15 / ✓ | cortado / 9,54 | 40 / 22,5 | 1,94 / 1,94 | 1/10 | 70.625 | 6,2 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa8192 | ✓ / ✓ | ✓ / 80 | 0 / 0 | 92,5 / 70 | 1,94 / 1,94 | 3/10 | 89.012 | 8,0 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL-pensa16384 | 62,5 / 62,5 | 85 / 92 | 11,85 / 35,38 | ✓ / ✓ | 9,72 / cortado | 2/10 | 176.940 | 16,6 |
| NVIDIA-Nemotron-3.5-Lightning-30B-A3B-UD-Q3_K_XL-pensa8192 | 50 / 87,5 | 23 / cortado | 8,77 / 10,31 | 77,5 / 92,5 | 0 / 5,83 | 0/10 | 105.886 | 10,2 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa16384 | ✓ / ✓ | ✓ / 15 | 0 / 0 | 82,5 / 85 | 11,67 / 3,89 | 3/10 | 136.907 | 12,5 |

## Falhas nas baterias

- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa2048, v1: codigo-cpf
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa2048, v2-curta: c-logica-letras, c-contexto-2k
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-pensa2048, v2-longa: c-contexto-2k, l-logica-grade (cortado), l-codigo-sql, l-contexto-8k

Clock sob carga: clock em carga: medio 1776, maior 1845, limite da placa 2100 MHz (87%); pico 319 W; 20 medidas, 0 sem motivo -> normal

## Observações

- **O que muda nesta rodada:** só o limite de pensamento do llama.cpp, `--reasoning-budget N`. O número no fim do nome do modelo (`-pensa2048`, `-pensa8192`, `-pensa16384`) é esse limite, em tokens. Arquivos, contexto e temperatura (0,3) são os mesmos das rodadas sem limite. Os dois modelos só têm pensamento ligado ou desligado; não têm níveis de esforço.
- **Modelos:** Nemotron-Labs-Cascade-3-30B-A3B no arquivo Q4_K_S (22,45 GB) e Nemotron 3.5 Lightning 30B no arquivo UD-Q3_K_XL (21,24 GB), inteiros na placa.
- **Sem limite, para comparar:** o Cascade 3 fez 2/10 nos testes novos, com 3 respostas cortadas, em 16,1 min, e 44/52 nas baterias (pasta `rtx3090-24gb-cascade3`). O Nemotron 3.5 fez 2/10, com 7 cortadas, em 20,6 min (pasta `rtx4090-24gb-qualidade`, outra placa).
- **O limite evitou cortes, mas não mostrou ganho claro de acerto:** o Cascade 3 foi de 2 para 3 certas em 10 com 8.192 e com 16.384. Uma questão a mais em dez pode ser só variação entre rodadas. O Nemotron 3.5 ficou em 2 com 16.384 e em 0 com 8.192.
- **2.048 é pouco para os testes novos** (1/10), e nas baterias quase não mudou: 45/52, contra 44/52. As baterias param em 3.000 ou 6.000 tokens, por isso os limites maiores não foram testados nelas.
- **O limite corta só o bloco de pensamento.** O modelo pode continuar raciocinando na resposta visível: com 2.048, uma resposta do Cascade 3 chegou a 30.000 tokens e outra a 19.381. As duas respostas cortadas do Nemotron 3.5 também passaram do limite desse jeito.
- **Cortes nas baterias:** com 2.048, só `l-logica-grade` bateu no limite de tokens; sem limite tinham sido três.
