# Cubo 3D sem ferramentas (RTX 2070 de 8 GB, i7, 32 GB)

30 e 31/12/2026. O mesmo pedido para 13 modelos: criar um cubo mágico 3D interativo em um único arquivo HTML com WebGL, sem bibliotecas. O modelo só escreve a resposta, sem testar o que fez. Quem entrega algo que dê para corrigir recebe os defeitos observados, até a 3ª rodada.

**Nenhum dos 13 passou em três rodadas.** O Qwen4 chegou mais perto: lógica toda certa e 90 de 108 arrastes. Com o cubo embaralhado a nota se repete, em dois embaralhamentos.

Para passar, tudo precisa funcionar: cubo na tela, giros, botões, teclas, desfazer, refazer, embaralhar, resolver e arrastar.

## Três rodadas

| Modelo | Motor | 1ª | 2ª | 3ª |
|---|---|---|---|---|
| Qwen4 35B UD-IQ4_XS | PolyStrata poly.17 | uma peça só na tela | para ao abrir | **lógica certa, arrastar 90/108** |
| Inkling 2 Mini IQ3_S | PolyStrata poly.17 | lógica certa, desenho trava | cubo na tela, lógica certa, arrastar 0/108 | sem arquivo: repetição |
| Tiel-Coder 35B IQ3_XXS | PolyStrata poly.17 | erro de sintaxe | para ao abrir | sem arquivo: repetição |
| Qwen3.6 35B Q4_K_M | PolyStrata poly.17 | tela sem cubo | tela sem cubo, giros 3/18 | sem arquivo: repetição |
| Ornith 1.5 35B I-Compact | PolyStrata poly.17 | erro de sintaxe | arquivo incompleto | parou na 2ª |
| Flint v1.1 Q3_K_XL | PolyStrata poly.17 | erro de sintaxe | só esqueleto | parou na 2ª |
| Gemma 4 E4B Q4_K_M | llama.cpp b13591 | cubo não aparece | só simulação | parou na 2ª |
| Qwen3-4B Q4_K_M | llama.cpp b13591 | erro de sintaxe | só esqueleto | parou na 2ª |
| Qwen3-Coder 30B Q2_K | llama.cpp b13591 | parou em 2 tokens | arquivo cortado | parou na 2ª |
| Qwen2.5-Coder 7B Q4_K_M | llama.cpp b13591 | só esboço | só esboço | parou na 2ª |
| Jan-Nano 2x4B Q4_K_M | llama.cpp b13591 | arquivo cortado | arquivo cortado | parou na 2ª |
| Ternary Bonsai 2.5 27B PTQ1_0 | PrismML | sem arquivo | sem arquivo | parou na 2ª |
| Loyal 6GB | próprio do modelo | sem arquivo, 75 min | sem arquivo, 75 min | parou na 2ª |

Tokens, tempo e velocidade de cada rodada estão em `rodadas.csv`.

### Defeitos que restam no melhor cubo (Qwen4, 3ª rodada)

Conferidos em 01/01/2027, sem nova rodada do modelo.

- **Arrastar, 90 de 108:** erra nos adesivos do meio de cada borda, em uma das direções. Gira a própria face tocada, em vez da camada. Em uma cópia com essa opção excluída, foram 108 de 108 em um embaralhamento. Isso confirma a causa e não muda a nota do modelo.
- **Botões:** cobrem a fileira de baixo do cubo, também no computador.
- **Tela estreita (375 px):** o cubo sai cortado dos lados.
- **Acabamento:** pequenos triângulos cinza nos cantos das peças.
- **Recorde falso:** desfazer até o fim grava um recorde. O Resolver não grava.

Cronômetro, vitória e recorde funcionam quando a pessoa resolve com os próprios giros.

## Qwen4 com a amostragem certa, sete rodadas

Na série acima, o Qwen4 rodou sem sorteio (como temperatura 0), por falha da configuração do teste. A repetição usou temperatura 1,0, top_p 0,95 e top_k 20, o padrão do launcher. As rodadas 4 a 7 são extras. **Também não passou.**

| Rodada | Tokens | Tempo | tok/s | Arrastar | O que aconteceu |
|---|---|---|---|---|---|
| 1ª | 69.300 | 15,2 min | 75,9 | não medido | o cubo não aparece |
| 2ª | 27.496 | 6,5 min | 75,2 | não medido | lógica certa, imagem quebrada |
| 3ª | 94.600 | 21,5 min | 74,8 | 78/108 | cubo inteiro na tela; a câmera gira junto no arraste |
| 4ª | 35.858 | 8,6 min | 73,5 | 78/108* | câmera corrigida; piso e sombra sumiram |
| 5ª | 42.460 | 9,8 min | 75,6 | 90/108* | piso e sombra voltaram; a face branca falha |
| 6ª | 94.716 | 23,2 min | 69,4 | 54/108* | gira a camada certa, mas ignora o sentido |
| 7ª | 45.694 | 10,3 min | 77,0 | 108/108* | imagem limpa, mas três das seis cores não arrastam |

Na 3ª rodada, as seis cores respondem e a nota se repete com o cubo embaralhado.

\* **Só vale para três cores.** Desde a 4ª rodada, os adesivos azuis, laranjas e amarelos não respondem. O teste arrastava só as três faces visíveis do cubo resolvido e não viu isso; o modelo nunca foi avisado. Os pedidos da 5ª à 7ª foram mais detalhados que os dos outros modelos, e o da 7ª indicava a função e a causa de cada erro.

## Mistral 5 Nano 95B, à parte

Feito em conversa pelo launcher em 29/12/2026, com outro tipo de correção, por isso fora da comparação. A 1ª resposta levou 22 min (60.013 tokens, 45,5 tok/s). Ele só acertou a imagem e o arraste na 5ª, depois de receber as linhas exatas a trocar. Na tela estreita, o cubo ainda não usava toda a altura.

## Como ler

- **Amostragem diferente entre os modelos:** os pedidos não informaram temperatura. No llama.cpp, valeu 0,8 (Qwen3-4B, os dois Coders e Jan-Nano) ou 1,0 (Gemma, Bonsai e Loyal). No PolyStrata, o Qwen4 rodou sem sorteio; no Inkling 2 e no Qwen3.6 há indício do mesmo, e nos outros não foi medido.
- **Contexto:** 128K, menos no Qwen3-Coder 30B, Bonsai e Loyal (64K), Qwen3-4B e Jan-Nano (40K) e Qwen2.5-Coder 7B (32K).
- **Três primeiras rodadas refeitas:** Tiel-Coder e Ornith, que pararam em um teto de 100 mil tokens, e o Qwen2.5-Coder 7B, que rodou com o KV errado. Vale a segunda; as antigas estão no CSV.
- **Limites do teste:** 75 min por resposta e corte abaixo de 9 tok/s. Uma tentativa por modelo.
- **Com ferramentas:** o resultado do Qwen4 está em `../cubo-com-ferramentas/`.
- O enunciado, os pedidos de correção e os arquivos HTML não são publicados.
