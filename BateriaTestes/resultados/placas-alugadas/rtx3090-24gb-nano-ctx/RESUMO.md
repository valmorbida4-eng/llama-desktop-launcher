# NVIDIA GeForce RTX 3090 (24576 MiB): contextos longos

Intel(R) Xeon(R) CPU E5-2696 v3 @ 2.30GHz, 15 núcleos, 60.3 GB de RAM, PCIe gen 3 x16 (máx x16), driver 610.57.04, limite 350.00 W. Tempo de máquina: 72 min; custo: US$ 0,61.

Nesta rodada só foram medidos velocidade e contexto, dentro da própria máquina; não houve bateria de qualidade.

## Velocidade

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 74 tok/s; texto previsível 79 tok/s; leitura 743,3 tok/s; 23820 MiB.
  - Contexto 128K: passa (3/3 códigos, 55,2 tok/s; 118.545 tokens lidos em 124 s, 960,5 tok/s)
  - Contexto 256K: passa (3/3 códigos, 52,3 tok/s; 241.323 tokens lidos em 319,6 s, 758,1 tok/s)
  - Contexto 512K: passa (3/3 códigos, 38,3 tok/s; 492.665 tokens lidos em 949,7 s, 520 tok/s)
- Qwen4-35B-A3B-UD-IQ4_XS (polystrata-0.2.20-poly.18): perguntas comuns 242,6 tok/s; texto previsível 292,5 tok/s; leitura 5044,4 tok/s; 22136 MiB.
  - Contexto 256K: passa (3/3 códigos, 185,2 tok/s; 239.355 tokens lidos em 52,4 s, 4588,4 tok/s)
  - Contexto 512K: passa (3/3 códigos, 128,6 tok/s; 489.034 tokens lidos em 134,3 s, 3654,1 tok/s)

Clock sob carga: clock em carga: medio 1564, maior 1755, limite da placa 2100 MHz (83%); pico 347 W; 54 medidas, 53 sem motivo -> normal

## Observações

- **Como foi medido:** PolyStrata poly.18, no Mistral 5 Nano sem a cópia dos experts (`STRATA_POLY_MIRROR=0`) e no Qwen4 com o ajuste normal, os dois com o contexto em 8 bits (`--kv q8_0`). O teste enche a janela com texto e esconde 3 códigos, no começo, no meio e no fim; "passa" quer dizer que os 3 foram achados e que a geração ficou em 9 tok/s ou mais com a janela cheia.
- "tok/s" de cada contexto é a velocidade da resposta com a janela já cheia. O tempo de leitura é a espera até a resposta começar; em conversas seguidas o motor reaproveita o que já leu.
- Esta não é a mesma máquina da pasta `rtx3090-24gb-nano-q4`: aqui o Mistral 5 Nano fez 74,0 tok/s nas perguntas comuns, contra 83,5 lá. Compare os contextos longos entre si, dentro desta pasta.
- **Qwen4 35B (UD-IQ4_XS):** foi medido no mesmo motor só em 256K e 512K, porque 128K já tinha sido testado em outras rodadas. Passou nos dois.
- A máquina também rodou outro modelo no mesmo aluguel; tempo e custo acima são da rodada inteira, e o clock foi medido durante ele.
