# NVIDIA GeForce RTX 3090 (24576 MiB): notas de qualidade

AMD Ryzen 9 3900X 12-Core Processor, 11 núcleos, 85.3 GB de RAM, PCIe gen 4 x8 (máx x16), driver 595.112.07, limite 270.00 W. Tempo de máquina: 28 min; custo: US$ 0,18.

Alertas: placa limitada a 270 W, contra 390 W de padrão: velocidade abaixo do normal

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia | llamacpp-b13591 | 65536 | 1/10 | 16/16 | 11/12 | 19/24 | 22236 | 13,2 |
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia-rep2 | llamacpp-b13591 | 65536 | — | 14/16 | 11/12 | 19/24 | 22236 | 5,7 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia | ✓ / 37,5 | 80 / 80 | 0 / 0 | 90 / 87,5 | 1,94 / 1,94 | 1/10 | 85.806 | 7,4 |

## Falhas nas baterias

- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia, v1: nenhuma
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia, v2-curta: c-logica-letras
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia, v2-longa: l-mat-etapas, l-logica-grade (cortado), l-ferramentas-multi, x-contexto-16k, x-contexto-24k
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia-rep2, v1: mat-problema, codigo-cpf
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia-rep2, v2-curta: c-ferramenta
- Nemotron-Labs-Cascade-3-30B-A3B-Q4_K_S-nvidia-rep2, v2-longa: l-logica-grade (cortado), l-ferramentas-seq, l-ferramentas-multi, l-codigo-expr, x-contexto-24k

Clock sob carga: clock em carga: medio 1638, maior 1995, limite da placa 2130 MHz (93%); pico 270 W; 18 medidas, 1 sem motivo -> normal

## Observações

- **O que muda nesta rodada:** a amostragem recomendada pela NVIDIA (temperatura 1,0 e top_p 0,95, no lugar de 0,3) junto com um limite de pensamento por pergunta: 2.048 tokens na v1 e na v2 curta, 4.096 na v2 longa, 1.024 nas perguntas de contexto e 8.192 nos testes novos. O arquivo é o mesmo Q4_K_S (22,45 GB), inteiro na placa.
- **`-nvidia-rep2` é a mesma configuração repetida**, só nas baterias, para medir a variação entre rodadas.
- **O ajuste não mostrou ganho nesta placa:** 46/52 e 44/52, contra 44/52 sem ajuste (pasta `rtx3090-24gb-cascade3`) e 45/52 só com o limite de 2.048 (pasta `rtx3090-24gb-pensamento-limitado`). A diferença cabe na variação entre as duas rodadas iguais.
- **Testes novos: 1/10, sem nenhuma resposta cortada.** Sem limite foram 2/10; só com o limite, de 1 a 3 em 10.
- **Não use os tempos desta pasta para comparar placas:** esta RTX 3090 estava limitada a 270 W.
