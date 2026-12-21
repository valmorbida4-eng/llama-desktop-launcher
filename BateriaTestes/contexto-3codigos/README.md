# Teste de contexto "3 códigos"

Método do vídeo da Cognix sobre o Qwen 4 35B numa RTX 5060 Ti (youtu.be/qlPa0ZF_e-A): a janela de contexto só vale se continuar funcionando cheia.

- Enche a janela com um relatório longo de operações (texto gerado com semente fixa) e esconde 3 códigos nele, em 15%, 50% e 85% do texto.
- Pede os 3 códigos de volta. A janela **passa** se os 3 aparecerem na resposta (o JSONL também marca os que só apareceram no raciocínio).
- Mede as 3 grandezas do vídeo: geração com prompt curto, leitura do prompt longo (tok/s e tempo até o 1º token) e geração com a janela cheia.

## Uso

```
PORT=8350 ALVOS=29000,58000,118000 OUT=modelo.jsonl ROTULO="modelo motor janela" node contexto-3codigos.js
```

- `ALVOS`: tamanho do prompt em tokens; use ~90% da janela.
- No llama.cpp o cache KV é reservado na carga: suba o servidor com cada janela (`-c`) e mande ~90% dela.
- No PolyStrata/Strata o cache cresce sob demanda: suba uma vez com `--max-context` grande e mande alvos crescentes.
- Caracteres por token: medidos pelo `/tokenize` do llama-server; onde não houver (PolyStrata), passe `CPT` (Qwen ≈ 2,7; Inkling ≈ 3,1). Estimar por baixo é mais seguro: sobra janela em vez de estourar.
- Outras variáveis: `MAX_TOKENS` (4000), `TIMEOUT_S` (2400; não use 180 s aqui: a leitura de 118K leva vários minutos), `MIN_RAM_GB` (1,5; use 0 em modelos mapeados do disco, como no llama.cpp, que fazem a RAM "disponível" parecer quase zero sem risco), `MIN_TG` (9).
- Pare de aumentar a janela de um modelo quando ele falhar nos códigos, der erro ou gerar menos de 9 tok/s com a janela cheia.

Resultados por máquina em `resultados/<máquina>/contexto-3codigos/`.
