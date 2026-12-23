# Testes extras (Claude)

Elaborado por Claude (Anthropic). Testes feitos de 02 a 18/12/2026 num notebook com RTX 3060 Laptop (6 GB), Ryzen 7 6800H e 32 GB de RAM.

Complementam a bateria oficial (`../GUIA-NOVA-MAQUINA.md`) com o que ela não tem: caso do hospital, Torre de Hanói 5×8,
comparação com modelos da nuvem e com o Claude Haiku, e comparação de motores e do MTP.
Para testar um modelo novo, rode primeiro a bateria oficial: as notas daqui usam outras perguntas e não são comparáveis com as dela.

| Pasta | O que testa |
|---|---|
| `qwen4-strata/bateria` | 10 perguntas com correção automática (`bench.mjs`), hospital e Hanói 5×8 (`qwen4-teste.mjs`), local e nuvem |
| `combinacoes-modelos-haiku` | Combinações de Principal, Revisor e Decisor, Haiku em cada papel, Hanói e página de preços |
| `motor-mtp` | Velocidade com MTP antigo e novo, llama.cpp b13023 e b13435, e DFlash2 (3 perguntas, temperatura 0) |

## Como rodar

Requer Node 18+ e Python 3. No Windows, os `.sh` rodam no Git Bash. Modelos e llama.cpp são baixados à parte.

10 perguntas, hospital e Hanói num GGUF local (o script sobe e encerra o próprio servidor):

```bash
cd qwen4-strata/bateria
SRV=/caminho/llama-server bash run-llamacpp.sh meu-modelo /caminho/modelo.gguf -fit on -fitt 256 -np 1
```

O resultado fica em `qwen4-strata/bateria/meu-modelo/`. `CTX` muda o contexto (padrão 16384) e `PORTA`, a porta (padrão 18400).
Num servidor que já está no ar, crie uma pasta para o resultado dentro de `bateria` e rode nela:

```bash
mkdir meu-modelo && cd meu-modelo && cp ../prompt-hospital.txt .
EXTERNAL_LABEL=meu-modelo PORT=8080 MODEL_NAME=modelo-local MAX_TOKENS=6000 node ../bench.mjs
BASE=http://127.0.0.1:8080 MODEL=modelo-local ROTULO=meu-modelo TENTATIVAS=2 node ../qwen4-teste.mjs
```

- **Chave:** se o servidor exigir, passe em `API_KEY`. Nunca grave em arquivo.
- **Nuvem:** `run-nuvem.sh` usa o opencode já autenticado e **gasta créditos**. Ajuste a lista `MODELOS` antes.
- **Motor e MTP (Windows):** `MODELS_DIR=... SRV=... bash ab-mtp.sh` e `MODELS_DIR=... MOTORES=... bash ab-motor.sh`. Os dois sobrescrevem os `.txt` com os resultados.
- **Combinações:** veja o README da pasta. Os IDs de modelo e de motor são da máquina do teste e precisam ser trocados.

## Como avaliar

- **Hanói:** correção automática por simulação. O ótimo são 23 movimentos.
- **Hospital:** leitura humana, 5 critérios de 0 a 2 (raciocínio, trade-offs, dados não inventados, métricas e formato).
  No formato, até 300 palavras vale 2; de 301 a 350, 1; acima disso ou com mistura de idiomas, 0.
- **Falso erro conhecido:** o corretor de SQL recusa `SUM(v.valor)`, com apelido de tabela, embora esteja certo.

## O que ficou de fora

Logs, PDFs, arquivos vazios e o nome do computador. Os scripts foram ajustados para receber os caminhos por variável de ambiente.
Os READMEs das pastas registram a máquina na data de cada teste; vários modelos citados já foram apagados dela.
