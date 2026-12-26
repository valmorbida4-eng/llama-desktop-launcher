# NVIDIA GeForce RTX 5070 Ti (16303 MiB): notas de qualidade

Intel(R) Xeon(R) CPU E5-2680 v4 @ 2.40GHz, 26 núcleos, 60.1 GB de RAM, PCIe gen 3 x16 (máx x16), driver 610.57.04, limite 300.00 W. Tempo de máquina: 34 min; custo: US$ 0,29.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | polystrata-0.2.20-poly.18 | 32768 | — | 15/16 | 12/12 | — | 15581 | 2,5 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|

## Falhas nas baterias

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v1: formato-json
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v2-curta: nenhuma

## Velocidade

O mesmo arquivo Q4 em cada motor. "Perguntas comuns" é a medida que compara placas; "RAM livre" é o menor valor visto, sem contar a memória que o sistema usa para guardar arquivos; "leituras do disco" são as páginas que o sistema teve de buscar durante a medida.

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| poly-sem-copia (polystrata-0.2.20-poly.18) **escolhido** | 70,5 | 76,1 | 638,9 | 15581 | 57,3 | 0,41 | 14025 | 25,1 / 41,9 |
| chonk-auto (chonk-2.4.2) | 39 | 43,6 | 369,2 | 13511 | 12 | 0,5 | 2620 | 38,6 / 38,5 |
| llama-fit (llamacpp-b13591) | não mediu: menos da metade do melhor já com 8K: [20.4, 23.9] tok/s | | | | 21,2 | 0,5 | | 20,4 / 23,9 |
| llama-cache (llamacpp-b13591) | 39,9 | 48,4 | 800,1 | 14933 | 11,4 | 0,49 | 184 | — |
| poly-com-copia (polystrata-0.2.20-poly.18) | não mediu: menos da metade do melhor: [18.4, 22.6] tok/s em duas perguntas curtas, RAM livre mínima 21.6 GB | | | | — | — | | — |

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 70,5 tok/s; texto previsível 76,1 tok/s; leitura 638,9 tok/s; 15581 MiB.
  - Contexto 32K: passa (3/3 códigos, 58,9 tok/s)
  - Contexto 64K: passa (3/3 códigos, 62,9 tok/s)

Clock sob carga: clock em carga: medio 2879, maior 2895, limite da placa 3090 MHz (93%); pico 166 W; 76 medidas, 76 sem motivo -> normal

## Observações

- Os três motores abriram o mesmo arquivo (UD-Q4_K_XL, 53,4 GB em duas partes), na mesma máquina, com 28.672 de contexto. A comparação é direta entre motores.
- **Cópia dos experts na RAM atrapalha com 64 GB:** sem `STRATA_POLY_MIRROR=0`, o PolyStrata caiu de 70,5 para 18 a 23 tok/s em duas perguntas curtas. Por ficar abaixo da metade do melhor, a medida longa foi pulada.
- **RAM livre no PolyStrata sem cópia:** aparece perto de 57 GB porque o arquivo do modelo fica no cache do sistema, que conta como memória livre. Ele ainda precisa dessa RAM: com menos memória, os experts passam a ser lidos do disco e a velocidade cai.
- O llama.cpp rendeu bem mais com o cache de experts (`--moe-cache-fit`): 39,9 tok/s, contra 20 a 24 do ajuste simples com 8K de contexto.
- **Falha da v1 (`formato-json`):** o modelo devolveu o JSON certo, com a capital escrita "Camberra", grafia aceita em português. O corretor só aceita "Canberra". A nota 15/16 foi mantida, para continuar comparável com as outras placas.
- Velocidade e contexto foram medidos dentro da própria máquina. A v1 e a v2 curta rodaram por túnel SSH.
