# Comparação das placas alugadas no Vast.ai (24/12/2026)

Números lidos dos arquivos `velocidade.jsonl`, `RESUMO.md` e `sessoes.jsonl` de cada pasta placa.

O Muse Glimmer 1.5 30B, medido depois em 13 placas, está em [COMPARACAO-MUSE-GLIMMER.md](COMPARACAO-MUSE-GLIMMER.md).

## Velocidade em perguntas comuns (tok/s)

Tiel Coder, Ornith e Qwen4 no PolyStrata (sempre o motor mais rápido para eles); os demais no llama.cpp.

| Placa | Tiel Coder 35B | Ornith 1.5 35B | Qwen4 35B | Gemma 4 E4B | Modelo extra | Custo |
|---|---|---|---|---|---|---|
| RTX 2070 8 GB | 57 | 46 | não rodou | 87 | Inkling 2 Mini 41 | US$ 0,49 as duas de 8 GB |
| RTX 5060 8 GB | 116 | 93 | 95 | 94 | Inkling 2 Mini 57 | US$ 0,49 as duas de 8 GB |
| RTX 3080 10 GB | 82 | 94 | 111 | 90 | – | US$ 0,45 |
| RTX 3060 12 GB | 108 | 83 | 102 | 78 | Gemma 4 12B 44 | US$ 0,49 |
| RTX 5070 12 GB | 213 | 161 | 147 | 133 | Gemma 4 12B 80 | US$ 0,77 |
| RTX 4060 Ti 16 GB | 151 | 108 | 107 | 75 | gpt-oss 20B 104 | US$ 0,38 |
| RTX 5060 Ti 16 GB | 211 | 144 | 144 | 103 | gpt-oss 20B 148 | US$ 0,36 |
| RTX 5070 Ti 16 GB | 294 | 230 | 194 | 168 | gpt-oss 20B 253 | US$ 0,32 |
| RTX 5080 16 GB | 343 | 245 | 212 | 185 | gpt-oss 20B 279 | US$ 0,35 |
| RTX 3090 24 GB | 238 | 202 | 213 | 148 | Nemotron 30B 190 | US$ 0,42 |
| RTX PRO 4000 24 GB | 237 | 199 | 188 | 126 | Nemotron 30B 158 | US$ 0,36 |
| RTX 4090 24 GB | 328 | 292 | 277 | 196 | Nemotron 30B 232 | US$ 0,49 |


## Várias sessões e 128K

Medidos só no modelo que a fila elegeu em cada placa, sempre no PolyStrata; comparar apenas placas com o mesmo modelo.

| Placa | Modelo | 1 sessão | 2 sessões (cada) | 4 sessões (cada) | 128K |
|---|---|---|---|---|---|
| RTX 2070 8 GB | Tiel Coder | 54 | 18 | 16 | passa, 18 tok/s |
| RTX 5060 8 GB | Tiel Coder | 121 | 40 | 27 | passa, 53 tok/s |
| RTX 3080 10 GB | Tiel Coder | 165 | 44 | 36 | passa, 82 tok/s |
| RTX 4060 Ti 16 GB | Tiel Coder | 172 | 60 | 43 | passa, 93 tok/s |
| RTX 5060 Ti 16 GB | Tiel Coder | 229 | 78 | 56 | passa, 113 tok/s |
| RTX 3090 24 GB | Tiel Coder | 282 | 97 | 68 | passa, 152 tok/s |
| RTX 5070 Ti 16 GB | Tiel Coder | 356 | 125 | 88 | passa, 195 tok/s |
| RTX 5080 16 GB | Tiel Coder | 379 | 135 | 96 | passa, 205 tok/s |
| RTX 3060 12 GB | Qwen4 | 119 | 36 | 25 | passa, 83 tok/s |
| RTX 5070 12 GB | Qwen4 | 194 | 60 | 38 | passa, 113 tok/s |
| RTX PRO 4000 24 GB | Qwen4 | 276 | 83 | 59 | passa, 200 tok/s |
| RTX 4090 24 GB | Qwen4 | 366 | 127 | 87 | passa, 285 tok/s |

## Basalt 0.11.0 nas placas Blackwell (Qwen4 35B)

Medido em 24/12/2026, das 14:49 às 15:44; a RTX 5080, em 25/12/2026. A coluna de perguntas comuns usa a mesma medida da tabela principal. Os arquivos do modelo são diferentes: o PolyStrata usa o UD-IQ4_XS; o Basalt usa arquivos próprios, mais comprimidos nas placas menores.

| Placa | Arquivo do Basalt | Perguntas comuns: Basalt / PolyStrata | Texto previsível: Basalt / PolyStrata | 2 sessões (cada) | 4 sessões (cada) | 128K | v2 curta, v2 longa, v1 | Custo |
|---|---|---|---|---|---|---|---|---|
| RTX 5060 8 GB (a) | STQ 2,5 bits | 127 / 95 | 172 / 143 | 54 | 40 | passa, 84 tok/s | 12/12, 24/24, 12/16 (b) | US$ 0,13 |
| RTX 5070 12 GB | STQ 2,75 bits | 179 / 147 | 293 / 237 | 113 (PS 60) | 111 (PS 38) | passa, 163 (PS 113) | 12/12, 23/24, 14/16 (b) | US$ 0,25 |
| RTX 5060 Ti 16 GB (a) | STQ 3,0 bits | 258 / 144 | 270 / 221 | 170 | 119 | passa, 172 tok/s | 12/12, 23/24, 14/16 (b) | US$ 0,20 |
| RTX 5080 16 GB (c) | STQ 3,0 bits | 484 / 218 | 515 / 330 | 197 (d) | 215 | passa, 469 tok/s | 12/12, sem longa nem v1 | US$ 0,23 |
| RTX PRO 4000 24 GB (a) | NVFP4 oficial | 321 / 188 | 350 / 290 | 187 (PS 83) | 172 (PS 59) | passa, 385 (PS 200) | 12/12, 24/24, 14/16 (b) | US$ 0,23 com os dois arquivos |
| RTX PRO 4000 24 GB (a) | STQ 4,0 bits | 273 / 188 | 323 / 290 | 198 (PS 83) | 141 (PS 59) | passa, 333 (PS 200) | 11/12, 23/24, 13/16 (b) | idem |

- (a) O PolyStrata rodou em outra máquina, com outro processador (e, na RTX PRO 4000, com a placa em 135 W em vez de 145 W). Só as RTX 5070 e 5080 usaram a mesma máquina nos dois motores.
- (b) O corretor da v1 recusou respostas certas (grafia em português, contas mostradas, citação do erro comum). Lidas uma a uma, as notas são 15, 16, 16, 15 e 16 de 16, na ordem da tabela (sem a RTX 5080, que não fez a v1).
- (c) Máquina diferente da RTX 5080 da tabela principal; o PolyStrata foi medido de novo nela.
- (d) Uma medida só, mais lenta que com 4 sessões: não concluir nada dela.
- PS = PolyStrata. Nas RTX 5060 e 5060 Ti as sessões do PolyStrata foram medidas com o Tiel Coder, então não há comparação.
- `perguntas-repetidas.jsonl` repete as mesmas perguntas e dá números maiores na maioria das placas: não usar para comparar com outros motores.
- Não testado na RTX 5070 Ti (16 GB, mesmo arquivo da RTX 5060 Ti) nem, nesta versão, na RTX 5090.
- O Basalt só funciona em placas Blackwell.

## Qualidade

- Bateria v2 curta: 12/12 em todos os modelos e placas, menos o Tiel Coder na RTX 4090 (11/12, erro real de código, variação da resposta) e o Inkling 2 Mini nas RTX 2070 e 5060 (11/12).
- 32K e 64K: passaram em todos os testes feitos com os quatro modelos principais.

## Ressalvas

- **Texto previsível x perguntas comuns:** a coluna tok/s dos RESUMO usa texto previsível, que favorece o PolyStrata. Esta tabela usa perguntas comuns, mais perto do uso real.
- **Escolha do "melhor da placa":** a fila usa o texto previsível no desempate. Nas RTX 3060, 5070, PRO 4000 e 4090 ela elegeu o Qwen4, mas em perguntas comuns o Tiel Coder foi mais rápido nas quatro. Na RTX 3080 foi o contrário.
- **Launcher:** as RTX 5060 Ti, 2070, 5060 e 2060 rodaram os motores direto; as outras, pelo Llama Desktop Launcher 0.44.1. Pequenas diferenças podem vir disso. Só na primeira RTX 4060 Ti houve quedas (Qwen4 no llama.cpp). Em outra RTX 4060 Ti, 14 tentativas de 1 minuto passaram, com e sem o launcher e com o vigia dele ligado e desligado (`rtx4060ti-isola`). O vigia do launcher não se confirmou como causa; a causa ficou sem prova e só apareceu naquela máquina.
- **RTX 3060:** chegou a 89 °C e reduziu a velocidade; uma placa bem refrigerada deve render um pouco mais.
- **RTX 3080:** PCIe a x8; o Tiel Coder abaixo da RTX 3060 não foi explicado.
- **Processadores diferentes:** cada máquina tem outro processador e outra RAM. Pesa no Qwen4 e no Ornith em placas de até 16 GB.
- **RTX 3090 limitada a 200 W** (`rtx3090-24gb-limitada-200w`): descartada, não entra na comparação.
