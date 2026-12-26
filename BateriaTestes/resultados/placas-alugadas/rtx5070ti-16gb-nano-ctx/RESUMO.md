# NVIDIA GeForce RTX 5070 Ti (16303 MiB): contextos longos

AMD Ryzen 5 7500F 6-Core Processor, 11 núcleos, 59.9 GB de RAM, PCIe gen 5 x16 (máx x16), driver 610.57.04, limite 300.00 W. Tempo de máquina: 35 min; custo: US$ 0,30.

Nesta rodada só foram medidos velocidade e contexto, dentro da própria máquina; não houve bateria de qualidade.

## Velocidade

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 79,5 tok/s; texto previsível 87,4 tok/s; leitura 1101,2 tok/s; 15580 MiB.
  - Contexto 128K: passa (3/3 códigos, 57,6 tok/s; 118.545 tokens lidos em 89,6 s, 1327,1 tok/s)
  - Contexto 256K: passa (3/3 códigos, 58 tok/s; 241.323 tokens lidos em 229,4 s, 1054,4 tok/s)
  - Contexto 512K: passa (3/3 códigos, 46,6 tok/s; 492.665 tokens lidos em 678,1 s, 727,7 tok/s)

## Observações

- **Como foi medido:** PolyStrata poly.18 sem a cópia dos experts (`STRATA_POLY_MIRROR=0`), com o contexto em 8 bits (`--kv q8_0`). O teste enche a janela com texto e esconde 3 códigos, no começo, no meio e no fim; "passa" quer dizer que os 3 foram achados e que a geração ficou em 9 tok/s ou mais com a janela cheia.
- "tok/s" de cada contexto é a velocidade da resposta com a janela já cheia. O tempo de leitura é a espera até a resposta começar; em conversas seguidas o motor reaproveita o que já leu.
- **512K passou em 16 GB,** com 11 minutos e 18 segundos de leitura. O motor usa a memória da placa que sobra para guardar experts; quanto maior o contexto, menos experts ficam nela.
- 256K saiu ligeiramente mais rápido que 128K (58,0 contra 57,6 tok/s). É diferença de uma medida só, dentro da variação normal.
- As notas de qualidade do mesmo arquivo nesta placa estão na pasta `rtx5070ti-16gb-nano-q4`.
