# Bateria v2: validação de modelos locais

Testa o modelo servido por um `llama-server` (API OpenAI em `http://127.0.0.1:PORT`) em dois níveis:

- **curta** (12 perguntas, todas com correção automática): triagem em poucos minutos. Matemática, lógica, conhecimento, formato, extração, uma chamada de ferramenta, uma função Python e leitura de ~1,5K tokens.
- **longa** (25 perguntas: as 12 curtas mais 13 longas, 22 com correção automática): conta em várias etapas, quebra-cabeça lógico, texto com 6 restrições, extração de um pedido inteiro, ferramentas em sequência e em paralelo, avaliador de expressões com 17 testes, correção de bug, SQL com 3 tabelas, leitura de ~7,5K tokens com dois saltos, e 3 itens de avaliação manual (comunicado, tradução, resumo).
- **CTX_LONGO** acrescenta à longa a leitura de ~16K ou ~24K tokens.

Requer Node 18+ e Python 3 (só para os testes de código e SQL). Sem dependências externas.

## Como rodar (PowerShell)

Com o servidor já no ar:

```powershell
$env:PORT='8350'; $env:NIVEL='curta'; $env:OUT="$PWD\resultado-curta.json"; node .\bateria-v2.js
$env:NIVEL='longa'; $env:CTX_LONGO='16k'; $env:OUT="$PWD\resultado-longa.json"; node .\bateria-v2.js
```

Sem servidor:

```powershell
$env:DRY='1'; node .\bateria-v2.js; $env:DRY=$null          # lista os testes do nível, com tokens aproximados
$env:AUTOTESTE='1'; node .\bateria-v2.js; $env:AUTOTESTE=$null  # confere os corretores com respostas de exemplo
node .\estimar-tempo.js                                      # refaz a tabela de tempos
```

| Variável | Padrão | O que faz |
|---|---|---|
| `NIVEL` | `curta` | `curta` ou `longa` |
| `PORT` | 8080 | porta do servidor |
| `OUT` | `resultado-v2-<nivel>.json` na pasta atual | JSON com as respostas completas |
| `MAX_TOKENS` | 3000 na curta, 6000 na longa | limite por resposta, raciocínio incluído. Os testes de contexto usam no máximo 2000 |
| `TIMEOUT_S` | 900 | limite por chamada, em segundos |
| `ONLY` | vazio | ids separados por vírgula: refaz só esses e os troca no `OUT` existente |
| `CTX_LONGO` | `0` | `16k`, `24k` ou `16k,24k`. Só vale na longa |
| `PYTHON_EXE` | `python` do PATH; se não houver, o Python do uv deste PC | interpretador dos testes de código |

O teste de contexto só roda se couber: prompt + saída (2000) + margem (512) ≤ `n_ctx` lido em `/props`. Senão sai como `PU` (pulado), com o motivo. Na prática: 12K basta para a longa, 16k pede `n_ctx` ≥ 18.512 e 24k pede ≥ 26.512. O tamanho do texto é calibrado pelo `/tokenize` do próprio modelo.

## Saída

Uma linha por teste: `OK` certo, `XX` errado, `CT` cortado (`finish=length` sem resposta certa), `--` avaliação manual, `ER` erro de chamada ou Python ausente, `PU` pulado.

O JSON tem o formato da bateria v1 (`model`, `ctx`, `results` com `id`, `area`, `nivel`, `verdict`, `detail`, `secs`, `tokens`, `promptTokens`, `reasoningChars`, `finish`, `tg`, `answer`, `error`) e mais `status`, `pp` (leitura de prompt em tok/s) e um bloco `resumo`. Em `verdict`, cortado conta como `false`; use `status` para separar cortado de errado.

## Critérios de correção

- Só o `content` é corrigido. O `reasoning_content` e blocos `<think>` ficam de fora.
- Perguntas de conta e lógica pedem uma linha `Resposta: ...`. O corretor lê o que vem depois do último `Resposta:`; sem isso, lê a última linha. A explicação antes não conta contra.
- Números: aceita `1.730,50`, `1,730.50`, `1730.5` e `1 730,50`, com ou sem `R$`, negrito ou `\boxed{}`.
- Texto: sem diferenciar acentos e maiúsculas; aceita grafias legítimas (Varsóvia/Varsovia/Warsaw, zloty/zlóti/złoty).
- JSON "apenas": a resposta inteira tem de ser o objeto (cerca ```` ```json ```` é aceita). Na extração, o JSON pode vir com texto em volta, e número pode vir como texto.
- Ferramentas: vale o `tool_calls` da API. Chamada escrita como texto conta como erro. Nos dois testes longos a bateria devolve resultados simulados e segue a conversa por até 5 rodadas.
- Código: roda com `python -I` numa pasta temporária, 20 s de limite, contra testes fixos. SQL roda no `sqlite3` em memória.
- Itens manuais: `verdict` fica `null` e `detail` traz contagens para ajudar a leitura (palavras, fatos citados, tópicos).
- Limite conhecido: se a linha final citar o número certo e o errado juntos, o corretor aceita.

O `AUTOTESTE=1` roda cada corretor contra respostas certas e erradas (150 casos), incluindo os 3 falsos erros da v1: "Camberra", "23" na conta com resposta 7, e "100 minutos" citado com resposta 5.

## Ligar ao `rodar-windows.js`

O executor chama `bateria-testes.js` e grava em `resultados`. Duas trocas bastam (as variáveis `NIVEL`, `CTX_LONGO` e `MAX_TOKENS` já passam adiante pelo `env`):

```js
const here = __dirname, outDir = path.join(here, process.env.SAIDA || 'resultados');
// ...
const b = spawn(nodeExe, [path.join(here, process.env.BATERIA || 'bateria-testes.js')], { ... });
```

```powershell
$env:BATERIA='bateria-v2\bateria-v2.js'; $env:SAIDA='resultados-v2-longa'; $env:NIVEL='longa'
$env:ELECTRON_RUN_AS_NODE='1'; & "$env:LOCALAPPDATA\Programs\Llama Desktop Launcher\Llama Desktop Launcher.exe" .\rodar-windows.js
```

Sem `SAIDA`, os JSONs da v2 sobrescrevem os da v1. Os modelos do executor sobem com 12K (Qwen4 com 16K): para usar `CTX_LONGO`, aumente o `context` da rodada.

## Tempo estimado por modelo (neste PC)

Gerado por `node estimar-tempo.js`. Tempo de bateria, sem a carga do modelo.

| Modelo | Curta (min) | Longa (min) | + CTX_LONGO=16k (min) | + CTX_LONGO=24k (min) | Geração / leitura / fator usados |
|---|---|---|---|---|---|
| Qwen4 35B-A3B UD-IQ4_XS (perfil salvo, MTP) | 1,6 | 7,4 | +1,1 | +1,7 | 32 tok/s / 252 tok/s / 4,1× |
| Qwen2.5-Coder-7B Q4_K_M (`-fit on`, 24/29 camadas) | 0,4 | 1,9 | +0,2 | +0,4 | 29 tok/s / 1196 tok/s / 1,0× |
| Qwen2.5-Coder-7B Q4_K_M (`-ngl 99`, tudo na GPU) | 0,2 | 1,0 | +0,2 | +0,3 | 59 tok/s / 1196 tok/s / 1,0× |
| Gemma 4 E4B Q4_K_M | 1,4 (até 2,0) | 6,6 (até 9,1) | +0,3 (até 0,5) | +0,4 (até 0,8) | 60 tok/s / 1205 tok/s / 7,6× |
| LFM2.5-8B-A1B Q4_K_M | 0,3 (até 1,1) | 1,4 (até 5,1) | +0,2 (até 0,7) | +0,3 (até 1,0) | 80 tok/s / 1200 tok/s / 2,0× |
| Gemma 4 26B-A4B QAT Q4_0 | 2,8 (até 9,7) | 12,8 (até 44,4) | +0,6 (até 2,4) | +0,8 (até 3,4) | 33 tok/s / 567 tok/s / 7,9× |
| Inkling 2 Mini UD-Q4_K_M | 3,8 (até 7,3) | 17,2 (até 33,3) | +1,6 (até 4,1) | +2,3 (até 6,0) | 15 tok/s / 191 tok/s / 4,7× |

Testes: curta 12 (prompt ≈ 2396 tok, saída esperada ≈ 675 tok); longa 25 (prompt ≈ 12342 tok, saída esperada ≈ 3065 tok). A longa já inclui as perguntas da curta.

Fonte de cada número:
- **Qwen4 35B-A3B UD-IQ4_XS (perfil salvo, MTP):** medido neste PC (resultados): geração 32,0 tok/s, leitura 252 tok/s, 6210 tokens na v1.
- **Qwen2.5-Coder-7B Q4_K_M (`-fit on`, 24/29 camadas):** medido neste PC: geração 28,9 tok/s, leitura 1196 tok/s (contexto longo da v1), sem raciocínio.
- **Qwen2.5-Coder-7B Q4_K_M (`-ngl 99`, tudo na GPU):** geração 59 tok/s do RESUMO.md deste PC; leitura mantida em 1196 tok/s (conservador).
- **Gemma 4 E4B Q4_K_M:** RX 6600 (relatorio.md): 43,8 tok/s, leitura 1.205 tok/s, 4,6 min na v1 (≈ 11432 tokens). Geração × 1,4 (raiz da razão do Qwen4, porque o modelo cabe na GPU nas duas máquinas); pior caso = velocidade da RX 6600 e metade da leitura.
- **LFM2.5-8B-A1B Q4_K_M:** SUPOSIÇÃO, sem medida em lugar nenhum: MoE pequeno (1B ativo) que cabe na GPU; geração entre o Coder-7B (59) e o dobro; fator de raciocínio 2 (pior caso 4).
- **Gemma 4 26B-A4B QAT Q4_0:** RX 6600 com perfil ajustado (relatorio.md): 17,3 tok/s, leitura 210 tok/s, 12,1 min na v1 (≈ 11958 tokens) × razão do Qwen4; pior caso = RX 6600 só com `-fit on` (9,4 e 135 tok/s).
- **Inkling 2 Mini UD-Q4_K_M:** RX 6600 (resultados-ref-rx6600): 7,9 tok/s, leitura 71 tok/s, 7110 tokens na v1 × razão do Qwen4; pior caso = velocidade da RX 6600.

Como ler:
- Tempo de cada teste = tokens de prompt ÷ leitura + min(saída esperada × fator, limite de tokens) ÷ geração. O valor entre parênteses é o pior caso razoável.
- Fator de raciocínio = tokens gerados na bateria v1 ÷ 1514 (o que o Coder-7B, que responde direto, gerou neste PC nas mesmas 19 perguntas).
- Conversão RX 6600 → este PC: o Qwen4 35B-A3B IQ4_XS com MTP fez 17,0 tok/s e leitura de 93 tok/s lá, contra 32,0 e 252 aqui: geração × 1,9, leitura × 2,7.
- Conferência da fórmula na v1, com os tokens reais: Qwen4 previsto 229 s, medido 249 s; Coder-7B previsto 61 s, medido 62 s. A fórmula fica até uns 10% abaixo, porque não conta o custo fixo de cada chamada.
- Não inclui a carga do modelo (v1 neste PC: Qwen4 19 s, Coder-7B 5 s).
- As colunas CTX_LONGO são o acréscimo de cada teste de contexto grande e exigem n_ctx de pelo menos 18.512 (16k) ou 26.512 (24k).

## Pelo conjunto do launcher

`bateria-v2-conjunto.js` é a mesma bateria com duas trocas, para rodar contra o conjunto (Principal + Revisor e/ou Decisor):
- envia `Authorization: Bearer $KEY` quando `KEY` está definida;
- não chama `/props` (o conjunto não tem); o contexto útil vem de `NCTX`, o menor entre o contexto do Principal por sessão e o do Revisor.

## Corte por velocidade (`MIN_TG`)

Com `MIN_TG=9`, a cada resposta, a partir da terceira, a bateria calcula a média da velocidade de geração (`tg`) das 3 últimas. Abaixo do mínimo, ela grava `abortado` no JSON (motivo, mediana, mínimo, perguntas respondidas) e sai com código 3: o modelo ou a combinação não é usável nessa máquina. Sem `MIN_TG`, nada muda. Vale também para `bateria-v2-conjunto.js` e para a v1 (`../bateria-testes.js` e `../bateria-conjunto.js`).

`MAX_SECS=120` acrescenta um segundo corte, pelo tempo por pergunta: com 3 respostas ou mais, se a mediana do tempo passar do limite, a bateria aborta da mesma forma. Serve para as combinações (Principal + Revisor/Decisor), em que a velocidade de geração da resposta final não mostra o tempo gasto na revisão.
