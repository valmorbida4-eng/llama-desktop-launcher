# NVIDIA GeForce RTX 3090 (24576 MiB): notas de qualidade

Intel(R) Core(TM) i7-9700K CPU @ 3.60GHz, 7 núcleos, 60.2 GB de RAM, PCIe gen 3 x16 (máx x16), driver 595.112.07, limite 350.00 W. Tempo de máquina: 49 min; custo: US$ 0,35.

Alertas: 7 núcleos: o roteiro pede 8

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | polystrata-0.2.20-poly.18 | 65536 | 9/10 | 16/16 | 12/12 | 24/24 | 23822 | 23,6 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | ✓ / ✓ | ✓ / ✓ | ✓ / 58,92 | ✓ / ✓ | ✓ / ✓ | 9/10 | 90.270 | 17,6 |

## Falhas nas baterias

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v1: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v2-curta: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL, v2-longa: nenhuma

## Velocidade

O mesmo arquivo Q4 em cada motor. "Perguntas comuns" é a medida que compara placas; "RAM livre" é o menor valor visto, sem contar a memória que o sistema usa para guardar arquivos; "leituras do disco" são as páginas que o sistema teve de buscar durante a medida.

| Motor e ajuste | Perguntas comuns tok/s | Texto previsível tok/s | Leitura tok/s | VRAM MiB | RAM livre GB | Swap GB | Leituras do disco | Com 8K tok/s |
|---|---|---|---|---|---|---|---|---|
| poly-sem-copia (polystrata-0.2.20-poly.18) **escolhido** | 83,5 | 87,4 | 780,4 | 23822 | 57,1 | 0,11 | 5679 | 26,6 / 44,8 |
| chonk-auto (chonk-2.4.2) | 63,7 | 66,8 | 1014,9 | 21454 | 12,7 | 1,41 | 8058 | 62,2 / 61,3 |
| llama-fit (llamacpp-b13591) | não mediu: menos da metade do melhor já com 8K: [35.5, 35.7] tok/s | | | | 30,5 | 1,24 | | 35,5 / 35,7 |
| llama-cache (llamacpp-b13591) | 55 | 61,1 | 894,3 | 23246 | 12,5 | 1,24 | 1170 | — |
| poly-com-copia (polystrata-0.2.20-poly.18) | não mediu: menos da metade do melhor: [17.1, 28.3] tok/s em duas perguntas curtas, RAM livre mínima 30.9 GB | | | | — | — | | — |

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 83,5 tok/s; texto previsível 87,4 tok/s; leitura 780,4 tok/s; 23822 MiB.
  - Contexto 32K: passa (3/3 códigos, 76,4 tok/s)
  - Contexto 64K: passa (3/3 códigos, 75,1 tok/s)

Clock sob carga: clock em carga: medio 1908, maior 1935, limite da placa 2100 MHz (92%); pico 348 W; 67 medidas, 36 sem motivo -> normal

## Observações

- Os três motores abriram o mesmo arquivo (UD-Q4_K_XL, 53,4 GB em duas partes), na mesma máquina, com 28.672 de contexto. A comparação é direta entre motores.
- **Raciocínio encerrado pelo motor:** o PolyStrata encerra o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e força a resposta final. Isso não aparece como "cortado". Nos 5 testes novos atingiu 2 respostas, as duas rodadas do `l-mcdc`: a primeira saiu certa e a segunda, errada (nota parcial 58,92). A única falha destes testes, portanto, foi uma resposta forçada antes de o modelo terminar de pensar.
- **Cópia dos experts na RAM atrapalha com 64 GB:** sem `STRATA_POLY_MIRROR=0`, o PolyStrata caiu de 83,5 para 17 a 28 tok/s em duas perguntas curtas. Por ficar abaixo da metade do melhor, a medida longa foi pulada.
- **RAM livre no PolyStrata sem cópia:** aparece perto de 57 GB porque o arquivo do modelo fica no cache do sistema, que conta como memória livre. Ele ainda precisa dessa RAM: com menos memória, os experts passam a ser lidos do disco e a velocidade cai.
- O chonk.cpp responde mais devagar (63,7 contra 83,5 tok/s), mas lê textos mais rápido (1.015 contra 780 tok/s). O sistema usou até 1,6 GB de swap com ele, sem efeito visível na velocidade.
- O llama.cpp rendeu bem mais com o cache de experts (`--moe-cache-fit`): 55,0 tok/s, contra 35,7 do ajuste simples com 8K de contexto.
- Velocidade e contexto foram medidos dentro da própria máquina. As baterias e os 5 testes novos rodaram por túnel SSH.
