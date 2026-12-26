# NVIDIA GeForce RTX 3060 (12288 MiB): contextos longos

Intel(R) Xeon(R) Gold 6154 CPU @ 3.00GHz, 15 núcleos, 60.3 GB de RAM, PCIe gen 3 x16 (máx x16), driver 615.71.09, limite 170.00 W. Tempo de máquina: 120 min; custo: US$ 0,32.

Nesta rodada só foram medidos velocidade e contexto, dentro da própria máquina; não houve bateria de qualidade.

## Velocidade

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 39,9 tok/s; texto previsível 48,1 tok/s; leitura 470 tok/s; 11657 MiB.
  - Contexto 128K: passa (3/3 códigos, 31,5 tok/s; 118.545 tokens lidos em 265,8 s, 447,3 tok/s)
  - Contexto 256K: passa (3/3 códigos, 30 tok/s; 241.323 tokens lidos em 719,9 s, 335,9 tok/s)
  - Contexto 512K: passa (3/3 códigos, 23,2 tok/s; 492.665 tokens lidos em 2273,1 s, 217 tok/s)

Clock sob carga: clock em carga: medio 1703, maior 1942, limite da placa 2100 MHz (92%); pico 164 W; 94 medidas, 89 sem motivo -> normal

## Observações

- **Como foi medido:** PolyStrata poly.18 sem a cópia dos experts (`STRATA_POLY_MIRROR=0`), com o contexto em 8 bits (`--kv q8_0`). O teste enche a janela com texto e esconde 3 códigos, no começo, no meio e no fim; "passa" quer dizer que os 3 foram achados e que a geração ficou em 9 tok/s ou mais com a janela cheia.
- "tok/s" de cada contexto é a velocidade da resposta com a janela já cheia. O tempo de leitura é a espera até a resposta começar; em conversas seguidas o motor reaproveita o que já leu.
- **512K coube em 12 GB,** mas a leitura levou 37 minutos e 53 segundos. Serve para tarefa que pode esperar, não para conversa.
- **llama.cpp b13591 com cache de experts (`-fa on --moe-cache-fit --cache-ram 0`):** 23,5 tok/s nas perguntas comuns, 501 tok/s de leitura e 11,8 GB de RAM livre no pior momento. O PolyStrata fez 39,9 tok/s.
- Esta não é a mesma máquina da pasta `rtx3060-12gb-nano-q4` (lá, 43,0 tok/s com Ryzen 7 5700X e PCIe 4).
- A máquina também rodou outro modelo no mesmo aluguel; tempo e custo acima são da rodada inteira.
