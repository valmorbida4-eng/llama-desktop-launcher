# PC de mesa com duas placas: Qwen4, Nano, DeepSeek 4.1 Flash, Hy4.1 Flash e decisor

Teste de 29/12/2026 em uma máquina alugada parecida com um PC de mesa de duas placas: Ryzen 9, placa-mãe X870E e 128 GB de RAM. A dúvida era quanto se perde ao trocar um servidor EPYC por um processador de mesa.

## Resultado

- **O PC de mesa não atrasou os modelos.** Com o Qwen4 e o Nano ao mesmo tempo, um em cada placa, ele foi 31% e 55% mais rápido que o servidor EPYC com duas RTX 5070 Ti. As placas daqui são um pouco melhores (RTX 5080), então parte do ganho vem delas.
- **O decisor pode ficar no processador.** Com uma decisão a cada 10 segundos, os dois modelos não perderam velocidade que dê para medir. Decidindo sem parar, perderam 6%.
- **O DeepSeek 4.1 Flash cabe em 128 GB, com 256K, junto de outro modelo e do decisor.** Sobraram de 21 a 28 GiB de RAM.
- **O Hy4.1 Flash forma o trio mais rápido e com mais RAM livre (60 GiB), mas falhou em 256K:** leu o texto e não terminou a resposta em 15 minutos.
- **DeepSeek e Hy4.1 juntos não cabem em 128 GB:** somam cerca de 126 a 135 GiB de RAM só deles.

## Máquina

| | |
|---|---|
| Processador | Ryzen 9 9950X3D2, 16 núcleos |
| Placa-mãe | ROG Crosshair X870E Hero |
| RAM | 121 GiB DDR5, velocidade não informada |
| Placas | 2× RTX 5080 16 GB, limitadas a 250 W (fábrica: 360 W), PCIe 5.0 x8 |

- **Qwen4 35B-A3B** (UD-IQ4_XS) no PolyStrata poly.17 e **Mistral 5 Nano 95B** (NemoChonk UD-IQ2_XXS) no poly.18, 128K por sessão.
- **DeepSeek 4.1 Flash** (GSQ-RCO IQ1_S) e **Hy4.1 Flash** (IQ2_CH) no Strata 0.1.96, motor 0.1.97, 256K, na primeira placa.
- **Decisor:** `lev-Q4_K_M` no llama.cpp b13591, só no processador, com 8 linhas.

## Qwen4 e Nano, um em cada placa (tok/s)

| Situação | Qwen4 | Nano | Decisão | EPYC com 2× RTX 5070 Ti |
|---|---|---|---|---|
| Um em uso, o outro parado | 241 | 139 | – | 175 e 86 |
| **Os dois juntos** (2 rodadas) | **228** | **132** | – | 174 e 85 |
| Os dois e uma decisão a cada 10 s | 226 | 129 | 1,0 s | não medido |
| Os dois e o decisor sem parar (2 rodadas) | 213 | 124 | 0,9 s | não medido |
| 2 sessões em cada um (soma) | 256 | 140 | – | 211 e 94 |

O decisor sozinho leva de 0,5 a 0,9 s por decisão.

**Contexto de 128K** (texto de 122 mil tokens, 3 códigos escondidos, todos encontrados):

| Tempo de leitura | Esta máquina | EPYC com 2× RTX 5070 Ti |
|---|---|---|
| Qwen4, os dois lendo juntos | 23 s | 41 s |
| Nano, os dois lendo juntos | 74 s | 122 s |
| Qwen4 sozinho | 21 s | não medido |

## DeepSeek e Hy4.1 em dupla e em trio (tok/s, 1 rodada)

| Combinação | Modelo grande | Segundo modelo | Decisão | RAM livre |
|---|---|---|---|---|
| DeepSeek sozinho | 32,5 | – | – | 29 GiB |
| DeepSeek + Qwen4 | 24,6 | 153 | – | 24 GiB |
| DeepSeek + Qwen4 + decisor | 21,6 | 133 | 1,5 s | 22 GiB |
| DeepSeek + Nano | 27,3 | 105 | – | 28 GiB |
| DeepSeek + Nano + decisor | 23,7 | 82 | 1,5 s | 28 GiB |
| Hy4.1 sozinho | 34,4 | – | – | 69 GiB |
| Hy4.1 + Qwen4 | 32,2 | 172 | – | 62 GiB |
| Hy4.1 + Qwen4 + decisor | 26,2 | 153 | 1,5 s | 60 GiB |

Nos trios o decisor trabalhou sem parar, que é o pior caso.

| Velocidade sozinho | DeepSeek | Hy4.1 |
|---|---|---|
| **Esta máquina (RTX 5080)** | **32,5** | **34,4** |
| RTX 3090 | 28,8 | 28,0 |
| RTX 5060 Ti 16 GB | 24,5 | 17,4 |

## Texto longo

| | Tokens lidos | Leitura | Resposta com o texto cheio | Códigos |
|---|---|---|---|---|
| DeepSeek, 256K | 245.586 | 186 s | 31,2 tok/s | 3 de 3 |
| Hy4.1, 24K | 24.011 | 21 s | 37,0 tok/s | 3 de 3 |
| **Hy4.1, 256K** | ~240 mil | 578 s | **4,4 tok/s** | **não passou:** tempo esgotado em 900 s |

Na RTX 5060 Ti o Hy4.1 passou em 256K (1.101 s de leitura, 15,4 tok/s), com um motor mais antigo. A causa da lentidão daqui não foi investigada: a máquina já estava no fim do tempo.

## RAM

| | RAM própria | Memória da placa |
|---|---|---|
| DeepSeek, 256K | 82 a 91 GiB | 15,0 GiB |
| Hy4.1, 256K | 44 GiB | 12,2 a 15,3 GiB |
| Qwen4 + Nano + decisor | sobraram 103 GiB livres na máquina | 15,2 GiB em cada placa |

O Hy4.1 usava 2 a 3 GiB próprios no motor antigo e lia o resto pelo cache do sistema. No motor 0.1.97 ele reserva 44 GiB.

## Ressalvas

- **O processador daqui tem bem mais memória cache** (192 MiB de L3) que um Ryzen 9 9950X comum (64 MiB). Um PC com o 9950X pode ficar um pouco abaixo destes números; isso não foi medido.
- **As placas são RTX 5080, não RTX 5070 Ti.** Em teste anterior com uma placa só, a RTX 5080 fez 212 tok/s no Qwen4 e a 5070 Ti, 194: cerca de 9% a mais.
- Os motores do DeepSeek e do Hy4.1 são mais novos que os usados na RTX 3090 e na RTX 5060 Ti. Parte da diferença pode vir daí.
- São janelas de 45 a 60 s. Nas combinações com DeepSeek e Hy4.1 houve só 1 rodada, com 2 ou 3 respostas do modelo grande.
- **DeepSeek com 2 sessões não foi medido:** ele foi aberto para uma sessão, e os pedidos ficaram em fila.
- As rodadas "um em uso", "a cada 10 s" e "2 sessões" foram feitas com um download em segundo plano. Na medida repetida com e sem download, a diferença foi de 1 a 2%.
- Hy4.1 + Nano não foi medido.
- Só foi medida velocidade; a qualidade dos modelos está nos testes anteriores.
- Custo: US$ 2,57 por 1h51 de máquina, pelo saldo do painel (8,70 para 6,13).
