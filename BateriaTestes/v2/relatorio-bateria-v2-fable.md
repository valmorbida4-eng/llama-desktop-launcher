# Bateria v2 de testes de modelos locais (criada pelo Fable 5.2)

Data: 19/12/2026 · Notebook: Ryzen 7 6800H, 31 GB de RAM, RTX 3060 Laptop 6 GB, Windows 11
Motor: llama.cpp CUDA b13023 · Launcher 0.31.3
Pasta: `C:\Prog_Apps\Ajustes-PC\TesteModelos\bateria-031\bateria-v2\`

## O que é

É a nova bateria para validar modelos de linguagem servidos por `llama-server`, pela API OpenAI. Quem a escreveu foi o modelo Fable 5.2, num agente separado, a partir da bateria v1 do repositório `llama-desktop-launcher` (tag v0.31.3) e dos resultados medidos nas três máquinas.

Tem dois níveis:

- **Curta:** 12 perguntas, todas com correção automática. Serve para triagem em poucos minutos e cobre matemática, lógica, conhecimento, formato JSON e lista, extração, uma chamada de ferramenta, uma função Python e a leitura de cerca de 1,5K tokens.
- **Longa:** 25 perguntas, as 12 da curta mais 13 novas. 22 têm correção automática:
  - conta em várias etapas e um quebra-cabeça lógico;
  - um texto com 6 restrições ao mesmo tempo;
  - a extração de um pedido inteiro;
  - ferramentas em sequência (duas chamadas dependentes) e em paralelo, com uma ferramenta distratora;
  - um avaliador de expressões com 17 testes, uma correção de bug e SQL com 3 tabelas;
  - a leitura de cerca de 7,5K tokens com dois saltos;
  - 3 itens de avaliação manual: comunicado, tradução e resumo.
- **Contexto opcional:** `CTX_LONGO=16k` ou `24k` acrescenta à longa a leitura de cerca de 16K ou 24K tokens. O teste é pulado com aviso se o contexto do servidor não comportar.

Arquivos:

- `bateria-v2.js`: a bateria. Node 18+, sem dependências. Gera um JSON no mesmo formato da v1.
- `estimar-tempo.js`: calcula o tempo estimado de cada nível para cada modelo.
- `README.md`: uso, variáveis e critérios de correção.

## O que melhorou em relação à v1

A correção automática da v1 marcava como erro algumas respostas certas. A v2 corrige a **resposta final**, e não a explicação:

| Falso erro da v1 | Como a v2 trata |
|---|---|
| "Camberra" (grafia pt-BR) recusada; só aceitava "Canberra" | Aceita as grafias legítimas, sem diferenciar acentos |
| Problema das vacas reprovado porque o "23" aparecia na conta | Lê só a linha `Resposta:` ou a última linha |
| Pegadinha reprovada porque a explicação citava "100 minutos" | A explicação não conta contra |

Outras mudanças:

- Resposta cortada pelo limite de tokens (`finish=length`) aparece como **CT (cortada)**, separada de **XX (errada)**.
- Só o `content` é corrigido. O raciocínio (`reasoning_content` ou `<think>`) fica de fora.
- Números são aceitos em vários formatos: `1.730,50`, `1730.5`, `R$`, negrito e `\boxed{}`.
- Chamada de ferramenta escrita como texto conta como erro. Vale só o `tool_calls` da API.
- **Autoteste:** `AUTOTESTE=1` roda cada corretor contra respostas certas e erradas de exemplo, sem precisar de servidor. Na entrega do Fable passaram 150 de 150 casos. Depois do primeiro teste real, acrescentei "zł" e "PLN" como moedas válidas da Polônia, porque a Gemma respondeu "zł" e foi recusada à toa. O total passou a 152 de 152.

## Como rodar

Direto, com o servidor já no ar:

```powershell
$env:PORT='8350'; $env:NIVEL='curta'; $env:OUT="$PWD\resultado-curta.json"; node .\bateria-v2.js
$env:NIVEL='longa'; $env:CTX_LONGO='16k'; $env:OUT="$PWD\resultado-longa.json"; node .\bateria-v2.js
```

Pelo executor, que sobe um modelo por vez com os mesmos argumentos do launcher:

```powershell
$env:BATERIA='bateria-v2\bateria-v2.js'; $env:SAIDA='resultados-v2-curta'; $env:NIVEL='curta'
$env:ELECTRON_RUN_AS_NODE='1'; & "$env:LOCALAPPDATA\Programs\Llama Desktop Launcher\Llama Desktop Launcher.exe" .\rodar-windows.js
```

Sem servidor:

- `DRY=1` lista os testes com os tokens aproximados.
- `AUTOTESTE=1` confere os corretores.
- `node estimar-tempo.js` refaz a tabela de tempos.

## Tempo estimado por modelo neste PC

A estimativa é do Fable e não inclui a carga do modelo. Entre parênteses está o pior caso razoável.

| Modelo | Curta | Longa | Fonte das velocidades |
|---|---|---|---|
| Qwen4 35B-A3B UD-IQ4_XS (perfil 16K + MTP) | 1,6 min | 7,4 min | Medido neste PC |
| Qwen2.5-Coder-7B (`-ngl 99`) | 0,2 min | 1,0 min | Medido neste PC |
| Gemma 4 E4B Q4_K_M | 1,4 (até 2,0) min | 6,6 (até 9,1) min | Convertido da RX 6600 |
| LFM2.5-8B-A1B Q4_K_M | 0,3 (até 1,1) min | 1,4 (até 5,1) min | Suposição, sem medida |
| Gemma 4 26B-A4B QAT Q4_0 | 2,8 (até 9,7) min | 12,8 (até 44,4) min | Convertido da RX 6600 |
| Inkling 2 Mini UD-Q4_K_M | 3,8 (até 7,3) min | 17,2 (até 33,3) min | Convertido da RX 6600 |

A conversão da RX 6600 para este PC usa a razão do Qwen4, que foi medido nas duas máquinas: geração × 1,9 e leitura de prompt × 2,7. Conferida na v1, a fórmula ficou no máximo uns 10% abaixo do tempo real: 229 s previstos contra 249 s medidos no Qwen4.

## Primeiros resultados reais (nível curto)

| Modelo | Acertos | Revisado | Tempo real | Estimado |
|---|---|---|---|---|
| Gemma 4 E4B Q4_K_M | 11/12 | **12/12** | 1,2 min | 1,4 min |
| LFM2.5-8B-A1B Q4_K_M | 9/12 | 9/12 | 0,5 min | 0,3 min |

- **Gemma E4B:** o único XX foi a moeda "zł", que está certa (o corretor foi ajustado depois).
- **LFM2.5:** os três erros são reais:
  - disse que não sabia o ano da Lei Áurea;
  - pôs uma lista de seis países no campo `pais`;
  - deu à função o nome `compress`, em vez do `comprimir` pedido.

  Ele também responde em inglês com frequência.

Para comparar, a bateria v1 neste mesmo PC, com 16 testes automáticos e revisada à mão:

| Modelo | Revisado | Geração | Tempo total |
|---|---|---|---|
| Gemma 4 E4B Q4_K_M | 16/16 | 69 tok/s | 150 s |
| Qwen4 35B-A3B (perfil 16K + MTP) | 16/16 | 32 tok/s | 249 s |
| LFM2.5-8B-A1B Q4_K_M | 11/16 | 159 tok/s | 50 s |
| Qwen2.5-Coder-7B (`-fit on`) | 8/16 | 29 tok/s | 62 s |

## Próximos passos

- Rodar as duas baterias (v1 e v2 curta e longa) na Gemma 4 26B-A4B QAT, no Qwen3-Coder-30B Q4_K_M e no Inkling 2 Mini, que ainda estão baixando.
- Rodar a v2 longa nos modelos já testados.
- A sessão "Qwen4 em PC remoto" recebeu a v2 e vai rodá-la na máquina com RTX 2070 depois da bateria de combinações em andamento.
