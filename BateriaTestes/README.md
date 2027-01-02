# Bateria de testes de capacidade

> Os enunciados, os corretores e as respostas dos modelos não ficam neste repositório, só as notas, as medidas e os resumos. Os comandos abaixo valem para quem tem a cópia privada da bateria.

Testa o modelo que está rodando num `llama-server` (por exemplo, o iniciado pelo launcher) com 19 perguntas em 11 áreas:
matemática, lógica, conhecimento, seguir instruções, extração, uso de ferramentas, programação (Python e SQL),
contexto longo, escrita, tradução e resumo.

- Corrige sozinho o que tem resposta certa. O código gerado roda em Python (`python -I`, numa pasta temporária,
  com 20 s de limite) contra testes fixos.
- Escrita, tradução e resumo ficam no resultado para leitura humana.
- Cada teste também mede o tempo, os tokens gerados e o tamanho do raciocínio.

## Como rodar

Requer Node 18+ e Python 3 no PATH. Inicie o servidor pelo launcher e, no PowerShell:

```powershell
$env:PORT='8080'; $env:OUT="$PWD\BateriaTestes\resultado.json"; node .\BateriaTestes\bateria-testes.js
```

- `PORT`: porta do servidor (padrão 8080).
- `OUT`: arquivo JSON com as respostas completas.
- `MAX_TOKENS`: limite por resposta (padrão 3000). Modelos que raciocinam muito precisam de folga.

- `TIMEOUT_S`: limite por resposta em segundos (padrão 600).
- `ONLY`: ids separados por vírgula; refaz só esses testes e os substitui no `OUT` existente.

Para testar vários modelos em sequência, cada um com o perfil salvo no launcher (com o servidor do launcher parado):

```powershell
$env:MODELOS='C:\models\a.gguf;C:\models\b.gguf'; node .\BateriaTestes\rodar-todos.js
```

Os resultados vão para `BateriaTestes\resultados\`. `CONTEXTO` muda o contexto (padrão 12288) e `MOTOR=<pasta>` força outro llama.cpp.
As conclusões e o índice de todas as máquinas estão em [resultados/README.md](resultados/README.md). O `relatorio.md` é o primeiro relatório, só da RX 6600.

Para testar uma máquina nova do zero e registrar os resultados, siga `GUIA-NOVA-MAQUINA.md`.

Cada linha da saída mostra `OK` (acertou), `XX` (errou) ou `--` (avaliação manual), seguida do tempo e dos tokens.

## Corte por velocidade

`MIN_TG=9 node bateria-testes.js` aborta a bateria quando a média da velocidade de geração das 3 últimas respostas fica abaixo de 9 tok/s, e registra `abortado` no JSON. Abaixo disso o modelo não é usável. Também em `bateria-conjunto.js` e na v2.

`MAX_SECS=120` corta também pela mediana do tempo por pergunta. Usado nas combinações, em que o tempo do Revisor e do Decisor não aparece na velocidade de geração.
