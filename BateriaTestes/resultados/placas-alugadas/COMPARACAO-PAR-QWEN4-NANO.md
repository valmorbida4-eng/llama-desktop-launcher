# Qwen4 e Mistral 5 Nano juntos na mesma placa (28/12/2026)

Teste em duas placas Blackwell alugadas: RTX 5060 Ti de 16 GB (completo) e RTX 5090 de 32 GB (rápido).

- **Qwen4 35B** no Basalt 0.11.0: STQ 3,0 bits na de 16 GB e NVFP4 na de 32 GB.
- **Mistral 5 Nano 95B** (NemoChonk UD-IQ2_XXS, 2 bits) no PolyStrata 0.2.20-poly.18, com `STRATA_POLY_MIRROR=0`.
- São dois motores separados, porque o Basalt não abre dois modelos na mesma placa. O Nano abre primeiro, com espaço reservado para o Qwen4.

## Resposta curta

1. **Cabem juntos nas duas placas**, até com 256K de contexto em cada um.
2. **A revisão do Nano ajuda pouco e custa caro em tempo:** aqui ficou em 14 de 18 antes e depois, no triplo do tempo. Somando as 36 respostas da RTX 2070, foi de 38 para 43 de 54, com ganho só nos testes novos. O Nano sozinho continua melhor (17 de 18) e mais rápido que a dupla.
3. **Uso recomendado:** Qwen4 no dia a dia e tarefas difíceis direto no Nano, com os dois abertos.

## Memória

| Placa | Divisão | Nano | Qwen4 | Total |
|---|---|---|---|---|
| RTX 5060 Ti 16 GB | meio a meio | 7,5 GB | 7,8 GB | 15,3 de 16,3 GB |
| RTX 5090 32 GB | meio a meio | 15,6 GB | 16,0 GB | 31,6 de 32,6 GB |
| RTX 5090 32 GB | Qwen4 inteiro | 9,5 GB | 21,6 GB | 31,1 de 32,6 GB |

RAM com os dois abertos: o Qwen4 usa de 16 a 21 GB e o Nano de 1 a 3,4 GB, mais cerca de 20 GB do arquivo do Nano em cache. Uma máquina de 64 GB bastou na RTX 5090, com pelo menos 37 GB livres.

## Velocidade (tok/s, soma das sessões, só a geração)

| Situação | 5060 Ti: Qwen4 | 5060 Ti: Nano | 5090 ao meio: Qwen4 | 5090 ao meio: Nano | 5090 Qwen4 inteiro: Qwen4 | 5090 Qwen4 inteiro: Nano |
|---|---|---|---|---|---|---|
| Sozinho na placa, 1 sessão | 179 | 82 | 484 | 184 | – | – |
| Sozinho na placa, 2 sessões | 281 | 85 | 707 | 209 | – | – |
| Sozinho na placa, 4 sessões | 430 | 98 | 1.099 | 217 | – | – |
| Dois abertos, um respondendo | 138 | 73 | 484 | 151 | 510 | 89 |
| Ao mesmo tempo, 1 + 1 | 108 | 21 | 331 | 39 | 472 | 41 |
| Ao mesmo tempo, 2 + 2 | 156 | 28 | 483 | 38 | 624 | 35 |
| Ao mesmo tempo, 4 + 1 | 130 | 16 | 629 | 48 | 854 | 25 |
| Ao mesmo tempo, 4 + 4 | 135 | 37 | 595 | 64 | 526 | 43 |

- As medidas "ao mesmo tempo" da divisão com o Qwen4 inteiro são de uma repetição: na primeira vez a rede oscilou. Em 4 + 4 as duas rodadas ficaram distantes (805 e 526 no Qwen4), então esse número é pouco confiável.
- Na RTX 5060 Ti, com 4 sessões em cada um, o Nano fica entre 7,5 e 10 tok/s por sessão, perto do mínimo de 9.

## Contexto

| Placa | Medida | Qwen4 | Nano |
|---|---|---|---|
| RTX 5060 Ti | 256K cheios, os dois abertos | 3 de 3; leitura em 62 s; 62 tok/s | 3 de 3; leitura em 331 s; 46 tok/s |
| RTX 5060 Ti | 2 sessões de 128K cheias | 3 de 3 nas duas; leitura em 24 e 28 s; 19 e 50 tok/s | 3 de 3 nas duas; leitura em 125 e 131 s, uma depois da outra; 17 e 51 tok/s |
| RTX 5060 Ti | Qwen4 com 512K e Nano com 256K | não abriu: nessa divisão o limite do Basalt é de 314 mil tokens | – |
| RTX 5090 | 256K em cada um, só abertura | abriu | abriu |

Tempos de leitura medidos na própria placa, sem o envio do texto pela internet (que levou até 30 s a mais).

## Revisão: Qwen4 responde, Nano revisa, Qwen4 finaliza (RTX 5060 Ti)

| | Antes | Depois |
|---|---|---|
| Testes novos | 7 de 10 | 8 de 10 |
| Programação | 7 de 8 | 6 de 8 |
| Total | 14 de 18 | 14 de 18 |

- O Nano apontou erro nas 4 respostas erradas e deu 6 alarmes falsos nas 14 certas.
- O Qwen4 corrigiu 1 das 4 erradas e estragou 1 certa (de 100 para 80).
- Tempo: 38 min para responder, 65 min de revisão e 10 min para finalizar, 113 min no total.
- O Nano sozinho, em outras máquinas, fez de 8 a 10 de 10 nos testes novos e 15 de 16 em programação. Pela velocidade nesta placa, levaria cerca de 55 min para os 18 testes (estimativa, não medida).
- São poucas respostas: diferenças de 1 ou 2 acertos podem ser sorte.

### Somando com o teste da RTX 2070

No mesmo dia, outro teste revisou 36 respostas prontas do Qwen4 na RTX 2070 (máquina virtual), com o mesmo Nano e um método parecido.

| Respostas certas | RTX 5060 Ti | RTX 2070 | Total |
|---|---|---|---|
| Testes novos | 7 → 8 de 10 | 11 → 16 de 20 | 18 → 24 de 30 |
| Programação | 7 → 6 de 8 | 13 → 13 de 16 | 20 → 19 de 24 |
| **Total** | **14 → 14 de 18** | **24 → 29 de 36** | **38 → 43 de 54** |

- O Nano apontou os 16 erros das duas rodadas e deu 12 alarmes falsos em 38 respostas certas.
- O ganho veio dos testes novos. Em programação, a revisão não consertou nenhuma resposta e estragou uma.
- Na RTX 2070 o Qwen4 refez todas as respostas; aqui, só as que o Nano acusou.
- São 9 testes diferentes repetidos várias vezes, não 54 perguntas independentes.

## Observações do teste

- Uma resposta de programação do Qwen4 foi cortada por queda da conexão deste PC com a máquina (o registro do Basalt mostra `end=cancelled`) e refeita. A primeira medida do Nano em 256K usou só 153 mil tokens e foi refeita com 240 mil.
- As duas placas rodaram sem limite de energia nem de calor: RTX 5060 Ti até 167 W e 70 °C; RTX 5090 até 438 W e 65 °C.
- Custo: US$ 1,31 nas duas placas, pelo extrato (RTX 5090: 32 min, US$ 0,57; RTX 5060 Ti: 3 h, US$ 0,74, com o download).
