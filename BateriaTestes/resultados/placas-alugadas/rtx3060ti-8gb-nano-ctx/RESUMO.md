# NVIDIA GeForce RTX 3060 Ti (8192 MiB): contextos longos

AMD Ryzen 9 5950X 16-Core Processor, 30 núcleos, 60.2 GB de RAM, PCIe gen 4 x16 (máx x16), driver 615.71.09, limite 200.00 W. Tempo de máquina: 33 min; custo: US$ 0,27.

Nesta rodada só foram medidos velocidade e contexto, dentro da própria máquina; não houve bateria de qualidade.

## Velocidade

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL (polystrata-0.2.20-poly.18): perguntas comuns 43,4 tok/s; texto previsível 45,7 tok/s; leitura 734,4 tok/s; 7589 MiB.
  - Contexto 128K: passa (3/3 códigos, 37,2 tok/s; 118.545 tokens lidos em 177,4 s, 669,6 tok/s)
  - Contexto 256K: passa (3/3 códigos, 33,8 tok/s; 241.323 tokens lidos em 499,7 s, 483,6 tok/s)
  - Contexto 512K: não rodou: sem --kv-whole: not enough VRAM to grow the attention cache to 290816 rows (368 MiB more; the pool holds 6 MiB, the expert cache 0 MiB, the attention rows 1456 MiB); existing rows are preserved (0/3) || com --kv-whole: saiu com código 1: [strata] memory guard: freed 49 GB of memory that still held copies of this model's files from an earlier start, so that loading does not run short of memory and a memory guard of this computer (such  | strata-poly: no VRAM for the attention cache (128 MiB): out of

## Observações

- **Como foi medido:** PolyStrata poly.18 sem a cópia dos experts (`STRATA_POLY_MIRROR=0`), com o contexto em 8 bits (`--kv q8_0`). O teste enche a janela com texto e esconde 3 códigos, no começo, no meio e no fim; "passa" quer dizer que os 3 foram achados e que a geração ficou em 9 tok/s ou mais com a janela cheia.
- "tok/s" de cada contexto é a velocidade da resposta com a janela já cheia. O tempo de leitura é a espera até a resposta começar; em conversas seguidas o motor reaproveita o que já leu.
- **512K não coube em 8 GB:** a janela abriu, mas a memória da placa acabou perto de 290 mil tokens lidos, já sem nenhum expert guardado na placa (faltaram 368 MiB). Com `--kv-whole`, que reserva o contexto inteiro na abertura, o motor nem abriu. O maior tamanho testado que passou é 256K.
- As notas de qualidade do mesmo arquivo em placa de 8 GB estão na pasta `rtx3070ti-8gb-nano-q4`.
