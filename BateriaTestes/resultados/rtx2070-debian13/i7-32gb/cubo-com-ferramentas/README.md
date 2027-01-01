# Cubo 3D com ferramentas: Qwen4 35B (RTX 2070 de 8 GB, i7, 32 GB)

31/12/2026. O modelo cria um cubo mágico 3D em um único arquivo HTML com WebGL e pode ler, gravar e editar arquivos e rodar comandos, pelo OpenCode. O modelo rodou na RTX 2070; o OpenCode, em outro computador, pela API.

**Resultado: o cubo funciona, mas arrastar com o mouse acerta 90 de 108 movimentos e restam outros três defeitos.** Uma tentativa, com três versões: a primeira do zero e duas correções, pedidas só com os defeitos observados.

| Versão | Arrastar | Giros (API, botões, teclas) | Tempo | Tokens gerados | Velocidade média | Como terminou |
|---|---|---|---|---|---|---|
| v1 | 45 de 108 | 18/18, 6/6, 12/12 | 34,7 min | 140.741 | 74,0 tok/s | sozinho |
| v2 | 90 de 108 | 18/18, 6/6, 12/12 | 84 min | 334.522 | 80,7 tok/s | sozinho |
| v3 | 90 de 108 | 18/18, 6/6, 12/12 | 120 min | 467.927 | 72,2 tok/s | cortado no limite de tempo |

- **A v3 não mudou o arquivo:** é idêntica à v2, byte a byte.
- **O que passou nas três versões:** abre sem erro, fila de giros, desfazer, refazer, embaralhar, resolver e câmera.

## Defeitos que restam na versão final

Conferidos em 01/01/2027. O modelo não recebeu uma nova rodada depois disso.

| Defeito | O que acontece | Causa |
|---|---|---|
| Arrastar, 90 de 108 | os 18 erros são todos na face de cima, no sentido frente–fundo: gira outra camada. A nota é a mesma em dois embaralhamentos | a conta do arraste ignora a perspectiva |
| Piso e sombra | não aparecem | erro na contagem de pontos do piso |
| Recorde falso | Resolver depois de embaralhar e fazer um giro conta como vitória e grava o recorde; desfazer até o fim também grava | não investigada |
| Tela estreita (375 px) | o cubo sai cortado dos lados e o painel cobre a parte de baixo | a distância da câmera não considera a largura (visto no código, sem testar correção) |

- **Causas confirmadas em cópia:** com a conta do arraste corrigida, 108 de 108 em um embaralhamento; com a contagem corrigida, o piso e a sombra aparecem. As correções são de quem avaliou e não mudam a nota do modelo.
- **Cronômetro, vitória e recorde** funcionam quando a pessoa resolve com os próprios giros.

## Ajuste

PolyStrata poly.17 (UD-IQ4_XS), 1 conversa × 256K, KV q8_0, temperatura 0,7, sem limite de tokens por resposta. Placa em 165 W, CPU em 70 W e 75% da velocidade máxima.

| Medida | Valor |
|---|---|
| Menor velocidade em respostas acima de 300 tokens | 49,7 tok/s |
| VRAM usada | até 7.651 MiB |
| RAM disponível | no mínimo 13,0 GB |
| Temperatura máxima | 78 °C na CPU, 76 °C na placa |
| Erros no servidor | nenhum |

- **Contexto cheio:** pela contagem de mensagens dos pedidos, o OpenCode parece ter resumido a conversa uma vez na v2 e duas na v3.
- **Limite de pensamento:** o servidor encerrou o raciocínio sozinho quatro vezes, duas na v2 e duas na v3.

## Tentativa anterior em 128K, sem resultado

A primeira tentativa usou 1 × 128K e parou com erro aos 66,4 min, com 255.140 tokens, porque o modelo devolveu respostas vazias. Quatro respostas terminaram no meio do raciocínio, sem entregar nada. A causa não foi encontrada. Em 256K isso não apareceu, mas o contexto, a temperatura e o limite por resposta mudaram juntos, então não dá para dizer qual deles ajudou.

## Como ler

- Um só modelo e uma só tentativa: serve de registro, não de comparação.
- O arraste é medido por um programa, em 108 movimentos. A velocidade média conta só a geração, sem a leitura do pedido.
- O total de tokens vem do OpenCode e deixa fora três pedidos (6.061 na v2; 3.159 e 2.612 na v3).
- O enunciado, os pedidos de correção e o HTML gerado não são publicados.
