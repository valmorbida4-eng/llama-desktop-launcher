# NVIDIA GeForce RTX 3060 (12288 MiB): notas de qualidade

AMD Ryzen 7 5700X 8-Core Processor, 15 núcleos, 60.2 GB de RAM, PCIe gen 4 x16 (máx x16), driver 615.71.09, limite 170.00 W. Tempo de máquina: 58 min; custo: US$ 0,39.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL | polystrata-0.2.20-poly.18 | 32768 | — | 16/16 | 12/12 | — | 11657 | 3,6 |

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
| poly-sem-copia (polystrata-0.2.20-poly.18) **escolhido** | 43 | 43,4 | 599,9 | 11657 | 57,5 | 0,04 | 184084 | 19,5 / 29,9 |
| chonk-auto (chonk-2.4.2) | 35,7 | 35,9 | 402,9 | 9873 | 13 | 0,15 | 1911 | 35,5 / 35,6 |
| llama-fit (llamacpp-b13591) | 23,6 | 22,8 | 334,3 | 10891 | 17,9 | 0,15 | 2153 | 22,4 / 22,1 |
| llama-cache (llamacpp-b13591) | não mediu: pulado para as baterias caberem no limite de gasto; na RTX 3070 Ti esta variante nao ajudou | | | | — | — | | — |
| poly-com-copia (polystrata-0.2.20-poly.18) | não mediu: interrompido de proposito: 10,3 tok/s no primeiro texto, com menos de 1 GB de RAM livre (39,7 GiB fixados) | | | | — | — | | — |

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 43 tok/s; texto previsível 43,4 tok/s; leitura 599,9 tok/s; 11657 MiB.
  - Contexto 32K: passa (3/3 códigos, 35,5 tok/s)
  - Contexto 64K: passa (3/3 códigos, 34,6 tok/s)

Clock sob carga: clock em carga: medio 1944, maior 1972, limite da placa 2115 MHz (93%); pico 158 W; 137 medidas, 2 sem motivo -> normal

## Observações

- Os três motores abriram o mesmo arquivo (UD-Q4_K_XL, 53,4 GB em duas partes), na mesma máquina, com 28.672 de contexto. A comparação é direta entre motores.
- **Cópia dos experts na RAM atrapalha com 64 GB:** sem `STRATA_POLY_MIRROR=0`, o PolyStrata fixou 39,7 GiB na RAM e caiu para cerca de 10 tok/s. A medida foi interrompida de propósito no primeiro texto.
- **RAM livre no PolyStrata sem cópia:** aparece perto de 57 GB porque o arquivo do modelo fica no cache do sistema, que conta como memória livre. Ele ainda precisa dessa RAM: com menos memória, os experts passam a ser lidos do disco e a velocidade cai.
- **chonk.cpp medido duas vezes:** a primeira medida (19,6 tok/s) foi descartada, porque o motor abriu antes de a RAM do anterior ser liberada e passou a ler do disco. A segunda (35,7 tok/s) usou o modelo inteiro na RAM. As duas linhas estão em `motores.jsonl`; vale a mais recente.
- O llama.cpp com cache de experts **não foi medido nesta placa**, para as baterias caberem no limite de gasto. Na RTX 3070 Ti (8 GB) ele não ajudou (18,6 contra 20,6 tok/s), mas na RTX 5070 Ti (16 GB) fez 39,9 tok/s, contra 20 a 24 do llama.cpp simples. Nesta placa de 12 GB, portanto, o llama.cpp pode render mais do que os 23,6 tok/s da tabela.
- Velocidade e contexto foram medidos dentro da própria máquina. A v1 e a v2 curta rodaram por túnel SSH.
- **Raciocínio encerrado pelo motor:** o PolyStrata encerra o raciocínio em 75% do limite de tokens e força a resposta. Nesta placa não aconteceu nenhuma vez.
