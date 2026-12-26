# NVIDIA GeForce RTX 3070 Ti (8192 MiB): notas de qualidade

Intel(R) Core(TM) i7-8700 CPU @ 3.20GHz, 11 núcleos, 60.1 GB de RAM, PCIe gen 3 x16 (máx x16), driver 595.91.07, limite 290.00 W. Tempo de máquina: 66 min; custo: US$ 0,40.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | polystrata-0.2.20-poly.18 | 32768 | — | 16/16 | 12/12 | — | 7537 | 4,6 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|

## Falhas nas baterias

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v1: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v2-curta: nenhuma

## Velocidade

O mesmo arquivo Q4 em cada motor. "Perguntas comuns" é a medida que compara placas; "RAM livre" é o menor valor visto, sem contar a memória que o sistema usa para guardar arquivos; "leituras do disco" são as páginas que o sistema teve de buscar durante a medida.

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| poly-sem-copia (polystrata-0.2.20-poly.18) **escolhido** | 37,4 | 40,8 | 395,6 | 7537 | 57,5 | 0,04 | 109980 | 15,3 / 28,3 |
| chonk-auto (chonk-2.4.2) | 15,9 | 14,7 | 134,4 | 6491 | 12,4 | 0,04 | 2675 | 17,3 / 16,2 |
| llama-fit (llamacpp-b13591) | 20,6 | 20,6 | 209,8 | 6899 | 13,9 | 0,04 | 1341 | 20,9 / 20,9 |
| llama-cache (llamacpp-b13591) | 18,6 | 17,1 | 326,8 | 6937 | 13 | 0,04 | 816 | — |
| poly-com-copia (polystrata-0.2.20-poly.18) | 9,2 | 11,2 | 126,8 | 7625 | 14,3 | 0,15 | 3670116 | — |

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 37,4 tok/s; texto previsível 40,8 tok/s; leitura 395,6 tok/s; 7537 MiB.
  - Contexto 32K: passa (3/3 códigos, 29,5 tok/s)
  - Contexto 64K: passa (3/3 códigos, 30,1 tok/s)

Clock sob carga: clock em carga: medio 1970, maior 1980, limite da placa 2115 MHz (93%); pico 210 W; 138 medidas, 137 sem motivo -> normal

## Observações

- Os três motores abriram o mesmo arquivo (UD-Q4_K_XL, 53,4 GB em duas partes), na mesma máquina, com 28.672 de contexto. A comparação é direta entre motores.
- **Cópia dos experts na RAM atrapalha com 64 GB:** sem `STRATA_POLY_MIRROR=0`, o PolyStrata fixou 43,8 GiB na RAM e caiu de 37,4 para 9,2 tok/s, com 3,7 milhões de leituras do disco durante a medida. O motor avisou falta de RAM (menos de 1 GB sem uso), embora o sistema ainda contasse 14 GB que podia retomar do cache de arquivos.
- **RAM livre no PolyStrata sem cópia:** aparece perto de 57 GB porque o arquivo do modelo fica no cache do sistema, que conta como memória livre. Ele ainda precisa dessa RAM: com menos memória, os experts passam a ser lidos do disco e a velocidade cai.
- O chonk.cpp fez 15,9 tok/s com 28K de contexto e 17,3 com 8K. O preset dele para 8 GB é uma estimativa, segundo o próprio programa.
- Uma das quatro repetições do llama.cpp caiu para 11,7 tok/s; o teste repetiu até duas medidas seguidas concordarem.
- Velocidade e contexto foram medidos dentro da própria máquina. A v1 e a v2 curta rodaram por túnel SSH.
- **Raciocínio encerrado pelo motor:** o PolyStrata encerra o raciocínio em 75% do limite de tokens e força a resposta. Nesta placa não aconteceu nenhuma vez.
