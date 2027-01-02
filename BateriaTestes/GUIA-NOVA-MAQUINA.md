# Guia: rodar todos os testes numa máquina nova e registrar os resultados

Vale para Linux e Windows. Os limites oficiais estão em `LIMITES.md`; os detalhes de cada bateria, no README da pasta dela. Aqui está a ordem, os comandos e onde gravar.

## 1. Preparar

```bash
git clone -b resultados-testes https://github.com/valmorbida4-eng/llama-desktop-launcher.git launcher-testes
cd launcher-testes/BateriaTestes
node --version      # 18 ou mais novo
python3 --version   # usado nos testes de código e SQL
export PYTHON_EXE=$(command -v python3)   # a v2 lê esta variável
command -v python || echo "a v1 chama 'python': ponha um link python -> python3 no PATH"
AUTOTESTE=1 node v2/bateria-v2.js          # confere os corretores, sem modelo
M=<maquina>                                # ex.: rtx2070-vm-linux. Sem hostname, IP ou nome de pessoa
mkdir -p resultados/$M/{v1,v2-curta,v2-longa,contexto-3codigos,visao,ajustes}
```

- Sem Python no PATH, os testes de código saem como erro falso. Confira antes de começar.
- Só o modelo testado carregado: nada mais usando a GPU (`nvidia-smi`) e RAM livre anotada.
- Um teste de cada vez. Encerre só os processos que você iniciou, pelo PID.

## 2. Subir o modelo e medir a velocidade

```bash
llama-server -m MODELO.gguf -c 12288 --host 127.0.0.1 --port 8350 --parallel 1 --jinja -fit on -fa on > servidor.log 2>&1 &
SRV=$!
```

- Contexto: 12K para v1 e v2; pelo menos 18.512 para `CTX_LONGO=16k` e 26.512 para `24k` (use 28672).
- **Regra de velocidade:** faça 2 perguntas curtas com o modelo já aquecido. Abaixo de **9 tok/s**, não rode as baterias: registre como baixa velocidade (seção 5) e passe para o próximo ajuste ou modelo.
- Ajustes que valem medir antes, gravando em `ajustes/<modelo>.jsonl`: camadas na GPU (`-ngl` ou `-fit`), folga de VRAM (`-fitt`), `-ub`, KV `q8_0`, especialistas na CPU (`-ncmoe`, só MoE) e modelo auxiliar de geração (MTP ou DFlash), com e sem. Rode as baterias com o ajuste mais rápido.
- Servidor sem `/props` (PolyStrata, LM Studio): use a ponte descrita em `LIMITES.md`.

## 3. Baterias, nesta ordem

```bash
N=<modelo-quantizacao>       # ex.: Qwen4-35B-A3B-UD-IQ4_XS
export PORT=8350 MIN_TG=9

# v1: 19 perguntas
TIMEOUT_S=180 OUT=resultados/$M/v1/$N.json node bateria-testes.js

# v2 curta: 12 perguntas
NIVEL=curta TIMEOUT_S=180 OUT=resultados/$M/v2-curta/$N.json node v2/bateria-v2.js

# v2 longa: 25 perguntas, mais leitura de 16K e 24K (servidor com -c 28672)
NIVEL=longa CTX_LONGO=16k,24k TIMEOUT_S=300 OUT=resultados/$M/v2-longa/$N.json node v2/bateria-v2.js
```

`ONLY=id1,id2` refaz só essas perguntas no mesmo `OUT`. Se o modelo estourar o tempo por pensar demais, repita só essas com menos raciocínio, em **outro** arquivo (`$N-sem-raciocinio.json`), e registre as duas medidas.

### Contexto cheio: 3 códigos

Suba o servidor com cada janela (32768, 65536, 131072) e peça cerca de 90% dela:

```bash
ALVOS=29000  ROTULO="$N llama.cpp 32K"  OUT=resultados/$M/contexto-3codigos/$N.jsonl MIN_RAM_GB=0 node contexto-3codigos/contexto-3codigos.js
ALVOS=58000  ROTULO="$N llama.cpp 64K"  OUT=resultados/$M/contexto-3codigos/$N.jsonl MIN_RAM_GB=0 node contexto-3codigos/contexto-3codigos.js
ALVOS=118000 ROTULO="$N llama.cpp 128K" OUT=resultados/$M/contexto-3codigos/$N.jsonl MIN_RAM_GB=0 node contexto-3codigos/contexto-3codigos.js
```

Pare de aumentar quando o modelo não devolver os 3 códigos, der erro ou gerar menos de 9 tok/s com a janela cheia. Não use 180 s aqui: a leitura de 118K leva minutos.

`MIN_RAM_GB=0` desliga a proteção de RAM. Serve para modelo mapeado do disco (padrão do llama.cpp); nos outros casos, deixe o padrão.

### Leitura de documentos por imagem

Só para modelo com leitor de imagem. Suba o servidor com `--mmproj ARQUIVO.gguf -c 32768`:

```bash
MODELO="$N" CONFIG="llama.cpp <versão>, mmproj <quantização> na GPU" OUT=resultados/$M/visao/$N.jsonl node visao/teste-visao-servidor.js
```

Resposta que estoura o tempo ou vem sem JSON sai com `sem_resposta: true` e campos em branco, não como inventada.

São 10 casos: romaneio (texto do PDF, imagem nítida, foto), nota de transporte nítida e 3 notas gastas, em tamanho normal e ampliadas. Os documentos são fictícios. Conte separado **certos**, **em branco** e **errados**: valor inventado é pior que campo em branco. `RACIOCINIO=1` mantém o raciocínio ligado; registre em arquivo separado. A Gemma 4 precisa de `--image-max-tokens 1120`.

Referência (RTX 3060, sem raciocínio), limpos de 71 e gastos de 102, em certos/errados: Gemma 4 E4B 66/5 e 7/29.

### Conjunto (Principal + Revisor ou Decisor), opcional

Com o conjunto no ar pelo launcher, use `bateria-conjunto.js` e `v2/bateria-v2-conjunto.js` com `KEY`, `NCTX` e `MAX_SECS=120`. Grave em `v1-conjuntos/` e `v2-longa-conjuntos/`. Nunca grave a chave em arquivo.

## 4. Conferir antes de registrar

- Leia cada `XX`, `CT` e `ER`. Separe erro do modelo de erro do teste (Python ausente, tempo, resposta cortada).
- Falsos erros conhecidos da v1: grafia em português, outro número na conta e erro comum citado na explicação. Não altere o JSON: anote no `RESUMO.md`.
- Os itens `--` são de leitura humana.

## 5. Registrar

| Arquivo em `resultados/<maquina>/` | O que guarda |
|---|---|
| `README.md` | GPU, VRAM, CPU, RAM, sistema, versão do motor e do CUDA, contexto e data |
| `RESUMO.md` | Uma linha por modelo (tabela abaixo) e a revisão dos erros |
| `v1/`, `v2-curta/`, `v2-longa/` | JSON gerado pela bateria, sem editar |
| `contexto-3codigos/`, `visao/`, `ajustes/` | JSONL gerado ou medido |
| `baixa-velocidade.jsonl` | `{"modelo":"...","ajuste":"...","abortado":"baixa velocidade","tok_s":X}` |

```
| Modelo e quantização | Motor e ajuste | Geração tok/s | Leitura tok/s | VRAM pico | RAM livre | v1 | v2 curta | v2 longa | Maior janela que passou | Imagens limpas (certos/errados) | Imagens gastas (certos/errados) | Observações |
```

Escreva o que foi medido. O que não rodou fica como "não testado", com o motivo.

## 6. Subir para o GitHub

```bash
git fetch origin && git rebase origin/resultados-testes
git add BateriaTestes/resultados/<maquina>
git diff --cached | grep -n -i -E "$(hostname)|$(whoami)|([0-9]{1,3}\.){3}[0-9]{1,3}|api[_-]?key|token=|bearer " # revise cada linha achada
git commit -m "BateriaTestes: <modelos> (<maquina>)"
git push origin HEAD:resultados-testes
```

- O repositório é público: nada de nome, e-mail, hostname, IP, caminho pessoal ou chave. Confira também os logs. Documentos reais nunca vão para lá.
- Grave só na pasta da sua máquina, para não colidir com as outras sessões.
- Sem force-push. Se o push for recusado, repita o `fetch` e o `rebase`.
