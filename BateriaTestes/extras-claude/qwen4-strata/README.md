# Qwen4-35B-A3B (Strata, pacote Compact) e ajuste de GPU do Qwen3.8

Testes de 04 e 05/12/2026 na mesma máquina dos testes em `../combinacoes-modelos-haiku`
(Ryzen 7 6800H, 32 GB DDR5, RTX 3060 Laptop 6 GB, Windows 11).

## Instalação
- Strata atualizado com `strata update --feed https://github.com/Niko1221/Strata/releases/latest/download/strata-feed.json`:
  motor 0.1.70 → 0.1.73, controle 0.1.70 → 0.1.74.4 (o motor 0.1.70 fica guardado; `strata components rollback` volta).
- Modelo: `strata install --family qwen4-35b-a3b --model Compact --context 8192 --kv int8 --vision no --ple q4 --mtp on --no-start --yes`
  (Compact 11,5 GB + tabela PLE-Q4 11,5 GB + MTP 0,4 GB). Motor próprio do modelo: `strata-q4-lite`.
- No launcher: `launcher-strata/serve`, `strata_control` e `.venv/Scripts` passaram a apontar para o controle 0.1.74.4,
  e `launcher-strata/strata-qwen4-compact.json` é a configuração do modelo.
- O motor `strata-q4-lite` ignora `--vram-reserve-mib` (aviso no log ao subir), então esse ajuste não vale para o Qwen4.

## Velocidade
~18 s para o servidor ficar pronto (50 s pelo launcher). Geração de 17,7 a 21,4 tok/s, com o raciocínio no nível alto.
Para comparar, o Qwen3.8 Q2_0 gera de 6 a 8 tok/s nesta máquina.

## Qualidade
| Teste | Resultado |
|---|---|
| Caso do hospital (raciocínio, régua 0–10) | 8/10 nas duas tentativas. Raciocínio, trade-offs, ausência de dados inventados e métricas: 2/2 cada. Formato: 0/2, com ~385 palavras (limite de 300) e palavras em inglês e chinês no meio do português. |
| Torre de Hanói 5 torres × 8 discos | 0/2. Os dois códigos falham ao rodar (chamada recursiva sem um argumento; tuplas de 3 itens no lugar de 2). Pensou ~6.500 tokens cada, perto do limite de contexto de 8192. |
| Pergunta simples pelo launcher | Responde em 17 s, mas mistura inglês no texto. |

Comparação com a bateria anterior: só o Claude Haiku resolveu a Hanói 5×8 no ótimo (23 movimentos);
Jan-Nano e Qwen2.5-Coder também falharam.

## Comparação com modelos na nuvem (via opencode, 05/12/2026)
A mesma bateria rodou nos equivalentes de nuvem dos modelos já testados, pelo `opencode run`
(proxy OpenAI em `bateria/opencode-proxy.mjs`, scripts `bateria/run-nuvem.sh` e `bateria/run-qualidade.sh`).
- **Bateria de 10 testes** (`bench.mjs`): temperatura 0 e `MAX_TOKENS=6000`.
- **Hospital e Hanói** (`qwen4-teste.mjs`): 2 tentativas, com temperatura 1,0 no Strata. Na nuvem vale a amostragem padrão do opencode.

| Modelo | Onde | 10 testes | Hospital (0–10) | Hanói 5×8 | Velocidade | Custo |
|---|---|---|---|---|---|---|
| Qwen4-35B-A3B Compact (Strata) | local, RTX 3060 | 10/10 | 8 e 8 | 0/2 | 25,8 tok/s (bateria), 18–21 (textos longos) | — |
| Qwen4-35B-A3B (original) | OpenRouter | 10/10 | 10 e 8 | 1/2 | — | US$ 0,017 |
| Qwen3.8-Flash | OpenRouter | 10/10 | 10 e 9 | 2/2 | — (local Q2_0: 6–9 tok/s) | US$ 0,012 |
| Inkling-2-Mini | OpenRouter | 10/10 | 8 e 9 | 2/2 | — | US$ 0,039 |
| Ternary Bonsai 2 27B | OpenRouter | 10/10 | 10 e 10 | 0/2 (código com texto no meio; a 2ª passou de 15 min sem resposta) | — | US$ 0,038 |
| Claude Haiku 5.5 | Anthropic | 10/10 | 10 e 10 | 1/2 | — | US$ 0,011 |
| Qwen3-Coder 30B-A3B Q4_K_M (llama.cpp b12359) | local, RTX 3060 | 10/10 | 7 e 7 | 0/2 (uma válida, mas com 255 movimentos, como se fossem 3 torres; a outra estoura a recursão) | 11,5 tok/s (bateria), ~18 (textos longos) | — |
| Qwen3-Coder 30B-A3B | OpenRouter | 9/10 (respondeu a capital numa frase em vez de uma palavra) | 7 e 6 | 0/2 | — | US$ 0,032 |
| Qwen4-35B-A3B UD-IQ4_XS (Unsloth, llama.cpp b13023 + MTP) | local, RTX 3060 | 9/10 (10/10 na prática: o SQL certo usa o alias `v.valor`, que o corretor não reconhece) | 9 e 10 | 0/2 (1ª: código dentro de bloco ```python; 2ª: disco maior sobre menor) | 20,0 tok/s (bateria), 20–27 (textos longos) | — |
| Qwen4-35B-A3B UD-IQ4_XS + MTP novo de 07/12 (bateria de 08/12) | local, RTX 3060 | 9/10 (mesmo falso negativo do `v.valor`) | 9 e 10 | **1/2** (2ª tentativa: 23 movimentos, parciais 7 e 17; 1ª: disco maior sobre menor) | 28,2 tok/s (bateria) | — |
| Qwen4-35B-A3B UD-IQ3_XXS (Unsloth, llama.cpp b13023 + MTP) | local, RTX 3060 | 10/10 | 9 e 10 | 0/2 (pensou até o limite de 12.000 tokens e o código ficou sem a função `hanoi`) | 12,9 tok/s (bateria), 11–13 (textos longos) | — |
| Qwen4-35B-A3B Balanced (Strata) | local | não sobe | — | — | — | — |
| Qwen2.5-Coder 32B | OpenRouter | — | — | — | — | — |
| Qwen4-35B-A3B IQ4_XS (llama.cpp) | outra máquina, RX 6600 | bateria de 16 testes: 13/16 (15–16 na prática) e 3/3 manuais | — | — | 17,8 tok/s com MTP | — |

Régua do hospital: os 5 critérios valem 0–2 cada. No formato, até 300 palavras vale 2, de 301 a 350 vale 1, e acima de 350 ou com mistura de idiomas vale 0. Contagem de palavras de cada resposta:

| Modelo | Palavras (1ª e 2ª) |
|---|---|
| Qwen4 Compact | ~385 nas duas |
| Qwen4 original | 288 e 353 |
| Qwen3.8-Flash | 279 e 316 |
| Inkling | 396 e 341 |
| Bonsai | 298 e 273 |
| Haiku | 299 e 283 |
| IQ4_XS (Unsloth) | 324 e 293 |
| IQ3_XXS (Unsloth) | 324 e 294 |
| IQ4_XS + MTP novo | 303 e 297 |

O conteúdo (raciocínio, trade-offs, dados não inventados e métricas) ficou com 2/2 em todos que foram lidos. Nenhuma resposta da nuvem misturou inglês ou chinês.

**Conclusões**
- **A bateria de 10 testes não separa os modelos.** Todos tiraram 10/10, inclusive o Compact local.
- **A compressão do Compact pesa nos textos longos.** Comparado ao Qwen4 original, o Compact mistura idiomas, estoura o limite de palavras e não acerta a Hanói. Parte da falha na Hanói vem do limite de contexto de 8192, porque ele pensa cerca de 6.500 tokens antes de escrever o código.
- **Ferramentas do opencode:** o agente na nuvem tem ferramentas. O Bonsai, por exemplo, escreveu que testou o próprio código. Por isso a Hanói na nuvem não é 100% comparável com a local.
- **Balanced não cabe nesta máquina.** O motor tenta fixar 17,8 GB de RAM para os experts que não cabem na placa, e só há ~11,7 GB disponíveis.
  O servidor descarta o `--ram-budget-mib` para o Qwen4, então não há como reduzir esse valor.
  Mesmo parando o decisor e reservando menos VRAM, faltariam ~2 GB. O WSL também precisa ficar ligado.
  O instalador já avisava que o Balanced é para placas de 24 GB.
  A configuração foi salva com backup (`strata-qwen4-35b-a3b-balanced.json.bak-20261205`) e os 22,6 GB baixados continuam em `Strata-data\models`.
- **Qwen3-Coder 30B-A3B** (`-ngl 99 -ncmoe 39 -fa on -c 16384`, ~5,7 GB de VRAM): bom em código curto (10/10), mas fraco no texto do hospital, que pedia duas métricas de cada tipo e recebeu uma.
  Sem raciocínio, não resolve a Hanói generalizada. O GGUF está em `Models_AI`.
- **Qwen2.5-Coder 32B:** não rodou pelo opencode. O único provedor no OpenRouter não aceita ferramentas nem o formato de mensagem do opencode.
- **Qwen4 da Unsloth pelo llama.cpp (05/12):** UD-IQ3_XXS (17,2 GB) e UD-IQ4_XS (20,5 GB), com o Engram (11,5 GB, mapeado do SSD, o mesmo arquivo para os dois) e o MTP Q8_0 (2 GB) como rascunho.
  O llama.cpp do launcher (b12359) não abre esses arquivos (`unknown pre-tokenizer type: 'qwen4'`); foi preciso o b13023 oficial, em `C:\Modelos-GGUF\llama-b13023`.
  Parâmetros: `-fa on -c 16384 -fit on -fitt 256 -np 1 -md mtp-Qwen4-35B-A3B-Q8_0.gguf --spec-type draft-mtp --spec-draft-n-max 2` (~4,8 GB de VRAM, aceite do MTP de 50–65%). Script: `bateria/run-llamacpp.sh`.
  - **IQ4_XS é a melhor opção local de Qwen4 nesta máquina**: hospital 9 e 10 (sem mistura de idiomas, ~300 palavras) contra 8 e 8 do Compact, e 20–27 tok/s em textos longos, até mais rápido que o Compact. Ao contrário do Balanced, não precisa fixar RAM, porque o llama.cpp mapeia o arquivo.
  - **IQ3_XXS** tem o mesmo texto bom no hospital, mas é mais lento (11–13 tok/s; o IQ3 custa mais para decodificar na CPU) e esgotou os 12.000 tokens pensando na Hanói.
  - Na bateria de 05/12, nenhum dos dois resolveu a Hanói 5×8. Em 08/12, com o MTP novo, o IQ4_XS acertou uma vez (veja abaixo).
  - **No launcher (06/12):** o b13023 entrou como motor externo e passou a ser o motor do principal, com `launcher-engine.json` (release b13023, backend cuda-12.4) na pasta dele. O b12359 continua instalado e pode voltar pela tela de motores. `C:\Modelos-GGUF\Qwen4-35B-A3B` entrou nas pastas de modelos, e o perfil do IQ4_XS usa contexto 16384, flash on, margem de 256 MiB e rascunho MTP com 2 tokens. O backup é `settings.json.bak-20261206`.
  - **MTP novo (08/12):** a Qwen atualizou os pesos do MTP em 07/12, e a Unsloth republicou `MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf` (sha256 `09ee7bbe…`) e o MTP embutido no 1º arquivo de cada quant. O Engram não mudou.
    O arquivo novo ficou no lugar do antigo, com o mesmo nome, e o antigo foi guardado como `mtp-Qwen4-35B-A3B-Q8_0-antigo-1205.gguf`.
    No A/B com as mesmas condições (3 perguntas, temperatura 0), o novo foi de 1% a 20% mais rápido com `--spec-draft-n-max 2`. Com 3 ficou mais lento (parte do modelo roda na CPU), então o perfil continua com 2.
    Na bateria (`bateria/local-unsloth-iq4xs-mtp1207/`): 28,2 tok/s contra 20,0, aceite de 69% contra 64%. Parte do ganho veio de memória mais livre (outro programa pesado foi fechado).
    **A Hanói 5×8 teve a primeira solução local** (2ª tentativa, 23 movimentos). O MTP não muda as respostas: o acerto veio da amostragem a temperatura 1,0, então ainda é 1 em 2.
    Sobe em ~24 s, com ~5,6 GB de VRAM. Com ele carregado, o decisor (lev, CPU) não sobe, porque o launcher vê só ~2,2 GB de RAM livre.
- **IQ4_XS (bartowski, RX 6600):** os testes foram outros, então a linha dele serve só de referência. Pelo card do bartowski, ele concorda com o modelo original em 89,8% dos tokens, contra 89% do Compact.

Resultados: `bateria/local-compact/results.json`, `bateria/nuvem-*/results.json` e `bateria/nuvem-*/qualidade/`.

## Ajuste de GPU do Qwen3.8
`--vram-reserve-mib 256` em `launcher-strata/strata-qwen38-otimizado.json`: 450 → 641 experts na GPU,
leitura do prompt mais rápida, geração praticamente igual (`resultados/qwen38-gpu-*.json`).
