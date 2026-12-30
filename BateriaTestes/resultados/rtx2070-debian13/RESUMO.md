# Bateria de testes de capacidade: máquina com RTX 2070 (remoto)

Data: 2026-12-19 · Launcher 0.31.3 · i3-8100, 16 GB, RTX 2070 8 GB, Debian 13 · CUDA b13023 (PolyStrata no Inkling).
Bateria: `BateriaTestes/bateria-testes.js` da tag v0.31.3, sem alterações (19 perguntas, 16 corrigidas automaticamente, MAX_TOKENS 3000).
Executor: `../rodar-linux.js`. Ele usa os ajustes das combinações salvas e as funções do launcher (`core.argsForModel`, `engines.serverCommand`).

| Modelo e ajuste | Acertos (bateria) | Acertos revisados | Geração (mediana) | Tempo total | VRAM após carregar |
|---|---|---|---|---|---|
| Inkling 2 Mini IQ3_S no PolyStrata (32K) | 16/16 | 16/16 | 38 tok/s | 151 s | 7250 MiB |
| Qwen4 35B-A3B IQ4_XS, 2×64K, cache de especialistas 3100 MiB | 15/16 | 16/16 | 24,8 tok/s | 346 s | 7656 MiB |
| Qwen4 35B-A3B IQ4_XS + LoRA, 128K | 13/16 | 16/16 | 23,3 tok/s | 368 s | 7310 MiB |
| Qwen3-4B Q4_K_M (revisor, 12K, cache q8) | 13/16 | 13/16 | 99 tok/s | 211 s | 3524 MiB |
| Qwen3-Coder-30B-A3B Q2_K (64K) | 11/16 | 11/16 | 31,7 tok/s | 78 s | 7604 MiB |
| Qwen2.5-Coder-7B Q4_K_M (32K) | 6/16 | 7/16 | 69 tok/s | 26 s | 5422 MiB |

## Revisão dos erros

Erros da bateria que, revisados, são acertos:
- **formato-json (Qwen4, LoRA e Coder-7B):** a resposta traz "Camberra", grafia correta em português. A correção automática só aceita "Canberra".
- **mat-problema (LoRA):** a resposta é "7" e a conta está certa. A correção reprova porque o número 23 aparece no meio da conta.
- **logica-pegadinha (LoRA):** a resposta é "5 minutos". A correção reprova porque o texto também cita "100 minutos" ao explicar.

Erros reais:
- **Qwen3-4B:** mat-juros, codigo-cpf e codigo-bug foram cortadas em 3000 tokens (finish=length) sem resposta final. O modelo raciocina demais para o limite da bateria.
- **Qwen3-Coder-30B Q2_K:** conta errada (592,8), ordem lógica (Ana), contagem de letras (3), República (1945, Getúlio Vargas) e CPF com erro de índice. A quantização Q2_K pesa; o Q4_K_M fez 12/16 na RX 6600.
- **Qwen2.5-Coder-7B:**
  - erra contas, lógica e conhecimento ("José de Alencar", "Feio");
  - devolve a chamada de ferramenta como texto em vez de tool_call;
  - o CPF falha nos testes.
  - Serve só como revisor de código.

## Observações

- No Qwen4, o 2×64K com cache de especialistas tirou a mesma nota revisada do LoRA 128K e foi um pouco mais rápido. Na bateria, o LoRA não melhorou nada.
- O Inkling no PolyStrata foi o melhor modelo: acertou tudo, foi o mais rápido entre os grandes e usou pouco raciocínio.
- O pico de VRAM não foi registrado, porque o `spawnSync` da bateria bloqueia a medição periódica. A tabela traz a VRAM logo após carregar.
- O revisor subiu com `-fit on` pelo `argsForModel`, e não com o `-fit off -ngl 999` que o launcher usa para o revisor. A memória ficou igual.
- Referência: os resultados publicados no repositório são de outra máquina, RX 6600 + Ryzen 5 PRO 4650G. Lá, o Qwen4 IQ4_XS fez 13/16 com 12K no Vulkan e o Inkling Q4_K_M fez 16/16 no ROCm.

## Atualização: modelos novos, v2 longa, combinações e PolyStrata poly.16

Limites usados (ver `BateriaTestes/LIMITES.md`): corte abaixo de 9 tok/s, 180 s por pergunta na v1 e 300 s na v2 longa; nas combinações, corte também pela mediana de 120 s por pergunta. Na v2, escrita, tradução e resumo são de avaliação manual e não entram na nota (24 perguntas corrigidas automaticamente).

### v1 nos modelos novos (pasta `v1/`)

| Modelo e ajuste | Acertos | Tempo | Geração |
|---|---|---|---|
| Gemma 4 E4B Q4_K_M, 32K, KV f16, tudo na GPU | 16/16 | 2,2 min | 81 tok/s |
| Gemma 4 26B q4_0, 32K, `-fit on`, KV q4 | 15/16 | 10,1 min | 22 tok/s |
| Ornith 1.5 35B-A3B APEX I-Compact, 64K, `-ncmoe 38`, cache de especialistas 3100 MiB | 15/16 | 3,2 min | 39 tok/s |
| Ornith 1.5, 32K, cache de especialistas + MTP | 15/16 | 4,4 min | 33 tok/s |
| Tiel Coder 35B-A3B UD-IQ3_XXS, 64K, cache de especialistas 3100 MiB | 14/16 | 3,0 min | 43 tok/s |
| LFM2.5 8B-A1B Q4_K_M, 32K, KV f16 | 12/16 | 0,8 min | 210 tok/s |
| Ternary Bonsai 27B Q2_0 | cortado: 8,4 tok/s | — | — |
| Inkling 2 Mini IQ3_S no llama.cpp | cortado: 7,2 tok/s | — | — |

### v2 longa, modelos sozinhos (pasta `v2-longa/`)

| Modelo | Acertos | Tempo | Geração |
|---|---|---|---|
| Qwen4 IQ4_XS 2×64K, cache de especialistas | 24/24 | 11,5 min | 29 tok/s |
| Qwen4 IQ4_XS LoRA 128K | 24/24 | 14,8 min | 24 tok/s |
| Inkling 2 no PolyStrata poly.15 | 23/24 | 7,6 min | 37 tok/s |
| Ornith 1.5, 64K, cache de especialistas | 23/24 | 11,7 min | 43 tok/s |
| Ornith 1.5, 32K, cache + MTP | 22/24 | 13,0 min | 32 tok/s |
| Tiel Coder 35B UD-IQ3_XXS, 64K, cache | 21/24 | 10,6 min | 43 tok/s |
| Gemma 4 E4B | 20/24 | 5,1 min | 80 tok/s |
| Gemma 4 26B | 16/18 respondidas (6 sem resposta; refeita no i7: 20/24) | — | 22 tok/s |
| LFM2.5 8B | 14/24 | 2,7 min | 209 tok/s |
| Qwen3-4B (raciocínio limitado a 1024) | 14/24 | 4,4 min | 101 tok/s |
| Qwen3-4B (raciocínio limitado a 2048) | 14/24 | 6,6 min | 100 tok/s |
| Qwen3-Coder-30B Q2_K | 14/24 | 5,8 min | 30 tok/s |
| Qwen2.5-Coder-7B | 10/24 | 1,5 min | 69 tok/s |
| Jan-Nano 2×4B | 10/24 | 2,6 min | 68 tok/s |

### Combinações (pastas `v1-conjuntos/` e `v2-longa-conjuntos/`)

| Combinação | v1 | v2 longa |
|---|---|---|
| Inkling 2 + decisor lev | 15/16 | 22/24 · 17,0 min |
| Qwen4 + decisor lev | 14/16 (2 erros falsos) | 23/24 · 32,0 min |
| Qwen4 + revisor Qwen3-4B (GPU) | 15/16 (1 erro falso) | 21/24 · 20,5 min (perde os contextos de 16K e 24K) |
| Inkling 2 + revisor Qwen3-4B (CPU) | 15/16 · 36 min | — |
| Qwen4 + revisor Qwen3-4B (CPU) | 14/16 · 38 min | — |
| Qwen4 + revisor Inkling 2 (CPU) + decisor | cortada: 6,9 tok/s | — |
| Qwen4 + revisor Coder-7B (GPU) + decisor | cortada: 8,5 tok/s | — |
| Coder-30B + revisor Inkling 2 (CPU) | cortada: mediana de 247 s por pergunta | — |
| Coder-7B + revisor Inkling 2 (CPU) | cortada: mediana de 168 s por pergunta | — |

Nesta máquina nenhuma combinação superou o modelo principal sozinho: o Qwen4 sozinho fez 24/24 em 11,5 min, e com decisor 23/24 em 32 min. Revisor na CPU fica lento demais (cada resposta passa de 1 a 6 minutos).

### PolyStrata poly.15 × poly.16, Inkling 2 (pasta `polystrata-poly16/`)

| Teste | poly.15 | poly.16 |
|---|---|---|
| v1 sozinho | 16/16 · 2,5 min · 38 tok/s | 16/16 · 2,7 min · 38 tok/s |
| v2 longa sozinho | 23/24 · 7,6 min | 23/24 · 7,0 min |
| v1 com decisor | 15/16 · 6,2 min | 15/16 · 6,5 min |
| v2 longa com decisor | 22/24 · 17,0 min | 23/24 · 17,7 min |

Empate: na RTX 2070 com Linux, a poly.16 não trouxe ganho.

### Limite de raciocínio (Qwen3-4B, v1)

Sem limite: 12/16 em 3,3 min. `--reasoning-budget 1024`: 14/16 em 2,3 min, sem resposta cortada. 2048: 14/16 em 2,9 min. No Qwen4 o limite não mudou nada (ele já pensa pouco).

### Ajustes (pasta `ajustes/`)

Um arquivo `.jsonl` por modelo, com cada variante medida: argumentos, geração e leitura com prompt curto, teste de carga com ~22K e ~45K de prompt, e VRAM.

### Combinações salvas no launcher (`ajustes/combinacoes-rtx2070.json`)

Exportação das 17 combinações salvas nesta máquina, no mesmo formato da RX 6600 (`llama-launcher-combinacoes`, versão 1), com ajuste, nota e medições de cada uma. Caminhos pessoais trocados por `~` e o IP da máquina remota por `IP-DA-MAQUINA-REMOTA` (troque pelo seu antes de importar); nenhuma chave de API. As 4 combinações cortadas por lentidão foram removidas do launcher; os resultados delas continuam em `v1-conjuntos/`.

## Atualização: mesma RTX 2070, agora com i7-9700K e 32 GB (pasta `i7-32gb/`)

CPU limitada a 70 W por temperatura. As combinações do Qwen4 usam cache de especialistas de 2700 MiB: com 3100 MiB faltava VRAM ao carregar o conjunto. As linhas marcadas com † rodaram depois da atualização da BIOS (3202), quando a placa passou a sustentar ~1740 MHz em vez de 1410 MHz; os tempos delas não são comparáveis com os das outras.

### v1 nas combinações

"Revisada" aceita os erros falsos do corretor: "Camberra", "100 minutos" citado na explicação e "23" na conta.

| Combinação | Corretor | Revisada | Tempo |
|---|---|---|---|
| Ornith 1.5 + revisor Gemma 4 E4B (CPU) | 16/16 | 16/16 | 5,0 min |
| Qwen4 + decisor † | 14/16 | 16/16 | 5,1 min |
| Inkling 2 + revisor Gemma 4 E4B (CPU) | 16/16 | 16/16 | 6,4 min |
| Qwen4 + revisor Gemma 4 E4B (CPU) † | 14/16 | 16/16 | 11,0 min |
| Tiel + revisor Gemma 4 E4B (CPU) | 15/16 | 15/16 | 3,8 min |
| Tiel + revisor Gemma 4 E4B (CPU) + decisor | 15/16 | 15/16 | 6,4 min |
| Qwen4 + revisor Gemma 4 E4B (CPU) + decisor † | 13/16 | 15/16 | 8,0 min |
| Qwen4 + revisor Qwen3-4B (CPU) † | 13/16 | 15/16 | 14,1 min |
| Inkling 2 + decisor | 14/16 | 14/16 | 5,0 min |
| Inkling 2 + revisor Qwen3-4B (CPU) | 14/16 | 14/16 | 13,4 min |
| Qwen4 + revisor Coder-7B (GPU) + decisor † | 12/16 | 14/16 | 7,4 min |
| Coder-30B + revisor Inkling 2 (CPU) † | 10/16 | 10/16 | 16,8 min, com perguntas acima de 180 s |
| Coder-7B + revisor Inkling 2 (CPU) † | 7/16 | 7/16 | 16,9 min, com perguntas acima de 180 s |
| Qwen4 + revisor Inkling 2 (CPU) + decisor † | cortada | — | mediana de 165 s por pergunta |

### Janelas de 192K e 256K, um modelo sozinho (teste dos 3 códigos)

Todos acharam os 3 códigos. A leitura do prompt cheio é o gargalo.

| Modelo | 192K: geração · espera até a resposta | 256K: geração · espera até a resposta |
|---|---|---|
| Tiel Coder 35B | 15,9 tok/s · 12 min | 13,5 tok/s · 18 min |
| Ornith 1.5 35B | 16,0 tok/s · 14 min | 13,0 tok/s · 20 min |
| Gemma 4 26B | 13,4 tok/s · 12 min | 11,3 tok/s · 19 min |
| Qwen4 LoRA | 12,2 tok/s · 14 min | 10,6 tok/s · 20 min |

`teste-de-carga-bios-3202.txt`: 30 min de carga (CPU com 24 GB de memória, só a placa, tudo junto) sem erro de memória, de cálculo ou da placa.

### v1 nos modelos sozinhos (pasta `i7-32gb/v1/`)

Placa limitada a 150 W, menos o Qwen4, que rodou com 165 W. Todas com a BIOS 3202.

| Modelo | Corretor | Revisada | Mediana | Tempo |
|---|---|---|---|---|
| Ornith 1.5 35B, 64K | 15/16 | 16/16 | 52 tok/s | 2,2 min |
| Tiel Coder 35B, 64K | 16/16 | 16/16 | 50 tok/s | 2,4 min |
| Qwen4 35B, 2 × 64K, cache de 2700 MiB | 13/16 | 16/16 | 41 tok/s | 2,8 min |
| Ternary Bonsai 27B Q2_0, 32K | 15/16 | 15/16 | 11 tok/s | 8,7 min |
| Inkling 2 Mini, PolyStrata | 14/16 | 14/16 | 43 tok/s | 2,1 min |

O Qwen4 2 × 64K com cache de 3100 MiB caiu por falta de VRAM na primeira pergunta (7702 MiB depois de carregar). Com 2700 MiB (7302 MiB) fez as duas baterias inteiras.

### v2 longa (pastas `i7-32gb/v2-longa/` e `i7-32gb/v2-longa-conjuntos/`)

24 perguntas com correção automática, incluindo contexto de 16K e 24K, e 300 s por pergunta.

| Modelo ou combinação | Nota | Tempo | Erros |
|---|---|---|---|
| Qwen4 sozinho, cache de 2700 MiB | 24/24 | 8,0 min | — |
| Qwen4 + decisor | 24/24 | 12,6 min | — |
| Inkling 2 + revisor Gemma 4 E4B (CPU) | 23/24 | 23,8 min | contagem de letras |
| Ornith + revisor Gemma 4 E4B (CPU) | 19/24 | 27,3 min | 3 de contexto cortadas em 2000 tokens de raciocínio, 1 de código, 1 de restrições |
| Ternary Bonsai 27B Q2_0 (refeita em 24/12, CPU a 75%) | 22/24 | 26,6 min | 2 de código acima de 300 s; as 2 certas com `--reasoning-budget 1024` |
| Gemma 4 26B (refeita em 24/12, CPU a 75%) | 20/24 | 25,8 min | nenhuma errada; 4 cortadas no limite de tokens (3 em 6000, contexto de 24K em 2000) |

Textos lidos à mão: Qwen4 (sozinho e com decisor) e Inkling 2 usáveis sem correção, com o comunicado do Qwen4 sozinho 5 palavras abaixo do mínimo; Bonsai inventou um horário limite ("até as 12h"), também na repetição de 24/12; Gemma 4 26B usável sem correção no comunicado e no resumo, com "descarte de cargas" no lugar de desligamento na tradução; Ornith teve um erro de grafia ("Preados") e traduziu mal "shed non-critical loads".

### Limite da placa: 175 W × 150 W

Estresse de 3 min: 64 × 62 respostas (−3%), 71 × 67 °C. Tiel 64K: mesma velocidade, dentro da variação entre rodadas. O limite permanente escolhido foi 165 W, não medido à parte.

### Perfis com mais contexto e conexões, trazidos da VM Ubuntu (`i7-32gb/ajustes/perfis-da-vm-ubuntu.jsonl`)

Mesma placa da pasta `rtx2070-vm-linux`, aqui com llama.cpp CUDA b13023 e placa limitada a 165 W. Mesmo script para todos: prompt curto, conexões respondendo juntas e um código escondido em 35 mil tokens.

| Perfil | 1 conexão | Juntas, cada uma | Com 35 mil tokens (geração · leitura) | VRAM | v1 revisada |
|---|---|---|---|---|---|
| Ornith 1 × 64K (atual) | 58–62 tok/s | — | 38 · 437 tok/s | 6,3 GB | 16/16 |
| Ornith 2 × 256K (VM) | 50–51 tok/s | 35 tok/s | 31 · 314 tok/s | 7,4 GB | 16/16 |
| Gemma 4 E4B 1 × 32K (atual) | 79 tok/s | — | não cabe | 3,9 GB | 16/16, medida no i3 |
| Gemma 4 E4B 4 × 128K (VM) | 75 tok/s | 41 tok/s | 45 · 2405 tok/s | 7,7 GB | 15/16 (código do CPF) |
| Qwen4 2 × 64K, cache de 2700 MiB | 42 tok/s | 32 tok/s | 28 · 420 tok/s | 7,4 GB | 16/16 |
| Qwen4 1 × 512K, `-ub 512` (VM) | não carregou | — | — | faltou VRAM | — |
| Qwen4 1 × 512K, `-ub 256` | 28 tok/s | — | 23 · 182 tok/s | 7,6 GB | não testada |

O código foi achado em todos os perfis em que a resposta ficou registrada. As janelas de 256K e 128K por conexão não foram testadas cheias nesses perfis. Não testados: Qwen4 com 384K e 256K e Ornith 2 × 128K, porque o PC reiniciou sozinho durante a sequência (sem calor e sem erro nos logs; causa em investigação).

### Combinações salvas no launcher, i7 (`i7-32gb/ajustes/combinacoes-rtx2070-i7.json`)

Exportação das 25 combinações atuais (30/12/2026, launcher 0.53.0). Os nomes seguem o padrão `Modelo (Motor) + decisor/revisor · N × contexto · Sessões = N`. As tabelas abaixo de 28/12/2026 usam os nomes antigos: o Mistral 5 Nano agora aparece como "Nano 95B". As do PolyStrata poly.17 (Qwen4 128K, Tiel 64K, Ornith 64K, Qwen4 128K + decisor e Qwen4 256K + decisor) e a do poly.18 (Mistral 5 Nano 128K) só abrem com o motor instalado e com os arquivos de `i7-32gb/ajustes/polystrata-configs/` na pasta do PolyStrata do launcher, com os caminhos ajustados. Diferenças para `ajustes/combinacoes-rtx2070.json`: Qwen4 com cache de 2700 MiB nas três que usavam 3100, e os perfis novos Ornith 2 × 256K e Gemma 4 E4B 4 × 128K. O arquivo não traz endereço de rede: decisor e revisor abrem em `127.0.0.1`. "Sessões simultâneas" é um ajuste global do launcher; o número certo está no nome ou na nota.

#### Leitura de imagens (30/12/2026)

Ligada em 20 das 25 combinações, com o leitor (`mmproj`) no processador para não gastar memória da placa. No llama.cpp, o `mmproj` fica na pasta do modelo e o ajuste é `vision: cpu`; no PolyStrata, é a seção `vision` dos arquivos de `polystrata-configs/`. Ficam só com texto: Nano 95B comum, Qwen3-4B, Qwen2.5-Coder 7B, Jan-Nano 8B e Qwen3-Coder 30B.

Um romaneio limpo, em imagem e em foto (36 campos), uma rodada, raciocínio desligado no pedido, aberto com os argumentos do launcher:

| Combinação | Campos certos | Tempo por imagem | VRAM máxima |
|---|---|---|---|
| Qwen4 35B, 2 × 64K | 36/36 | 12 a 16 s | 7.369 MiB |
| Qwen4 35B LoRA, 1 × 128K | 36/36 | 14 a 17 s | 7.737 MiB |
| Qwen4 35B (PolyStrata), 1 × 128K | 36/36 | 7 a 13 s | 7.541 MiB |
| Qwen4 35B (PolyStrata) + decisor lev, 1 × 256K | 36/36 | 7 a 13 s | 7.539 MiB |
| Tiel-Coder 35B, 1 × 64K | 36/36 | 10 a 14 s | 6.329 MiB |
| Tiel-Coder 35B (PolyStrata), 1 × 64K | 36/36 | 7 a 12 s | 7.577 MiB |
| Ornith 35B, 1 × 64K | 36/36 | 10 a 14 s | 6.267 MiB |
| Ornith 35B, 2 × 256K | 36/36 | 12 a 16 s | 7.319 MiB |
| Ornith 35B (PolyStrata), 1 × 64K | 36/36 | 8 a 13 s | 7.581 MiB |
| Nano 95B com imagens (PolyStrata), 1 × 128K | 32/36 | 39 a 60 s | 7.497 MiB |
| Bonsai 27B, 1 × 40K | 31/36 | 12 a 16 s | 7.311 MiB |
| Gemma E4B, 1 × 32K e 4 × 128K | 29/36 | 5 a 7 s | 3.989 e 7.645 MiB |
| Inkling 2 (PolyStrata), 1 × 32K | 27/36 | 9 a 11 s | 7.727 MiB |

- O erro comum do Nano, Bonsai, Gemma e Inkling 2 é o ponto de milhar: 41.380 kg vira 41,38.
- Não testados: documentos gastos nestas combinações (menos o Nano), anexar pela janela do launcher e as combinações com revisor abertas em conjunto. As demais com imagem usam o mesmo principal de uma das testadas.
- **PolyStrata:** o servidor do Control 0.1.83 não passa imagens ao `strata-poly`. O arquivo `launcher-venv-bin-python.sh` agora abre com o servidor do poly.18 também as configurações do poly.17 e do Inkling 2, e o `exe` precisa se chamar `strata-poly`. No Inkling 2 foi preciso extrair o vocabulário do próprio GGUF (`tok-inkling`).

Novas em 28/12/2026, com a placa em 165 W. Cada uma foi aberta pelo comando do launcher e respondeu a 3 perguntas curtas; nenhuma foi aplicada pela janela dele, e o decisor não foi aberto nessa conferência:

| Combinação | Uso | Velocidade (mediana) | VRAM |
|---|---|---|---|
| Mistral 5 Nano sozinho (PolyStrata, 128K) | código difícil | 42,4 tok/s | 7.497 MiB |
| Qwen4 + decisor (PolyStrata, 256K) | textos muito longos | 56,5 tok/s | 7.549 MiB |
| Bonsai 2.5 27B sozinho (40K) | raciocínio difícil | 47,9 tok/s | 7.309 MiB |

- **Mistral 5 Nano:** o servidor do Control 0.1.83 não conhece o modelo. `polystrata-configs/launcher-venv-bin-python.sh` fica no lugar de `.venv/bin/python` na pasta do PolyStrata do launcher e desvia as configurações com `poly18` no nome para o servidor do poly.18. As notas de programação (8/8) foram medidas com janela de 40K; encher os 128K leva cerca de 22 minutos.
- **Bonsai:** usa o motor da PrismML (b12397). `ajustes/bonsai-ptq1-launcher-engine.json` vai na pasta do motor com o nome `launcher-engine.json`, para o launcher tratá-lo como um motor separado (`prism`) e não trocar o llama.cpp CUDA das outras combinações. As bibliotecas do CUDA 12 precisam estar na mesma pasta.
- Saíram da lista Gemma 4 26B e LFM2.5 8B, apagados da máquina em 27/12/2026.

### Qwen3-Coder-30B Q2_K repetido no i7 (64K)

| Máquina | v1 revisada | Velocidade na v1 | v2 longa | Tempo da v2 longa | Velocidade na v2 |
|---|---|---|---|---|---|
| i3 | 11/16 | 32 tok/s | 14/24 | 5,8 min | 30 tok/s |
| i7 | 10/16 | 40 tok/s | 10/24 | 3,3 min | 44 tok/s |

O modelo e a combinação são os mesmos. Uma rodada em cada máquina: a diferença de nota não mostra efeito do processador. Os seis erros da v1 no i7 foram conferidos e são do modelo.

A repetição da v2 longa do Ornith e do Tiel no i7 não terminou: o PC reiniciou sozinho de novo logo após carregar o Ornith. As notas deles na v2 longa continuam sendo as do i3.

### Placa limitada a 125 W (i7): v2 longa do Ornith e do Tiel, llama.cpp

| Modelo | i7, 125 W | i3 | Tempo no i7 | Tempo no i3 | Velocidade mediana no i7 |
|---|---|---|---|---|---|
| Ornith 64K | 21/24 | 23/24 | 9,1 min | 11,7 min | 49 tok/s |
| Tiel 64K | 20/24 | 21/24 | 8,0 min | 10,6 min | 47 tok/s |

Notas da correção automática, uma rodada em cada máquina.

### PolyStrata v0.2.20-poly.17 (i7, 125 W), v1

| Modelo | Motor | v1 automática | v1 revisada | Velocidade mediana | Tempo |
|---|---|---|---|---|---|
| Inkling 2 IQ3_S 32K | poly.16 | 14/16 | 14/16 | 42 tok/s | 2,4 min |
| Inkling 2 IQ3_S 32K | poly.17 | 16/16 | 16/16 | 42 tok/s | 2,4 min |
| Tiel IQ3_XXS 64K | poly.17 | 15/16 | 15/16 | 76 tok/s | 2,0 min |
| Ornith I-Compact 64K | poly.17 | 13/16 | 15/16 | 71 tok/s | 1,6 min |

No llama.cpp, com a placa em 150 W, o Tiel fez 50 tok/s e o Ornith 52 tok/s na mesma bateria. Falsos erros do Ornith: "23 galinhas e 7 vacas" e a explicação da pegadinha; o erro do CPF é do modelo. O JSON do Ornith não traz os dados da máquina porque o PC reiniciou sozinho logo depois da última resposta.

Não testados: v2 longa no PolyStrata e o Strata 0.2.41. O PC reiniciou sozinho pela terceira vez em 23/12, agora com a placa em 125 W; os testes pararam até a verificação da fonte.

### Correção de 24/12/2026: duas notas da v2 longa

O executor usado aqui não lia o log do servidor enquanto a bateria rodava. Quando o log enchia (64 KB), o llama-server parava e as perguntas seguintes contavam como erro por tempo. Só duas baterias foram atingidas; as outras foram conferidas.

- **Gemma 4 26B** (publicada como 16/24): 16 certas e 2 erradas em 18 respondidas; as 6 últimas não chegaram a ser respondidas. Refeitas com `--reasoning-budget 1024`: 4 certas e as 2 de contexto cortadas em 2000 tokens.
- **Ternary Bonsai 27B Q2_0** (publicada como 19/24): 19 certas e 1 acima de 300 s em 20; 4 não chegaram a ser respondidas. As 5 ficaram certas com `--reasoning-budget 1024`.

As duas foram refeitas por inteiro em 24/12/2026, no i7: Bonsai 22/24 e Gemma 4 26B 20/24 (tabela da v2 longa do i7). Os arquivos do Bonsai em `i7-32gb/v2-longa/` foram trocados pelos da repetição.

O `BateriaTestes/rodar-todos.js` tinha o mesmo defeito e já foi corrigido nesta branch (commit 9ad2dce). Baterias longas rodadas com a versão anterior merecem conferência.

### 5 testes novos (pasta `i7-32gb/testes-novos/`)

17 configurações, 170 respostas, em 23 e 24/12/2026. Melhores: Qwen4 2 × 64K (5/10) e Qwen4 LoRA 128K (4/10). Com limite de 900 s e 30.000 tokens nas que tinham sido cortadas ou limitadas (58 repetições, 12 certas): Qwen4-35B-A3B-UD-IQ4_XS-2x64K-cache-2700 6/10, Ornith-1.5-35B-A3B-I-Compact-64K-PolyStrata-poly17 5/10, Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas 5/10, Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas 4/10. Tabelas completas no `README.md` da pasta.

### PolyStrata poly.17 e Magnitude, v2 curta (24/12/2026, pasta `i7-32gb/v2-curta/`)

CPU em 70 W e 75% da velocidade, placa em 125 W. Uma rodada por ajuste, 12 perguntas, 3.000 tokens e 180 s por pergunta. Sem reinícios do PC. `pool` = `--vram-pool --vram-reserve-mib 256`; `t8w6` = o mesmo com `--threads 8 --window 6`. Os JSON trazem notas e tempos, sem o texto das respostas.

| Modelo | Motor | Ajuste | Certas | tok/s (mediana) | Erros |
|---|---|---|---|---|---|
| Tiel Coder UD-IQ3_XXS | poly.17 | 64K, pool | 12/12 | 77,9 | |
| Ornith 1.5 35B I-Compact | poly.17 | 64K, pool | 12/12 | 77,1 | |
| Qwen4 UD-IQ4_XS | poly.17 | 28K, t8w6 | 12/12 | 70,8 | |
| Qwen4 UD-IQ4_XS | poly.17 | 28K, pool | 12/12 | 69,3 | |
| Flint v1.1 UD-Q3_K_XL | poly.17 | 28K, pool | 12/12 | 66,5 | |
| Flint v1.1 UD-Q3_K_XL | poly.17 | 28K, t8w6 | 11/12 | 59,3 | conhecimento |
| Qwen3.6 35B UD-Q4_K_M | poly.17 | 28K, pool | 12/12 | 56,8 | |
| Qwen3.6 35B UD-Q4_K_M | poly.17 | 28K, t8w6 | 12/12 | 48,3 | |
| LFM2.5 24B UD-Q4_K_XL | poly.17 | 28K, pool | 10/12 | 75,4 | código e ferramenta (*) |
| LFM2.5 24B UD-Q4_K_XL | poly.17 | 28K, t8w6 | 10/12 | 64,8 | os mesmos |
| Inkling 2 Mini IQ3_S | poly.17 | 32K | 11/12 | 40,8 | contagem de letras |
| Qwen4 UD-IQ4_XS | Magnitude 0.3.51 (Vulkan) | 32K | 12/12 | 25,1 | |

(*) A chamada escrita pelo modelo estava certa, mas o servidor da base 0.1.83 não interpreta o formato `<|tool_call_start|>`.

Nos três modelos novos (Flint, Qwen3.6, LFM2.5 24B) o `t8w6` rodou primeiro, logo depois de abrir o arquivo; parte da diferença para o `pool` pode vir disso. O servidor da base 0.1.83 não conhece `lfm2` nem `flint`: foi usada uma cópia com `strata_tokenizer.py` e `gguf_reader.py` da poly.17 e com `<|user|>`, `<|observation|>` e `<|end_of_text|>` como fim de resposta. A primeira rodada do Flint, sem esse fim, é inválida e não está aqui.

Qwen4 com a janela cheia (3 códigos escondidos, `i7-32gb/contexto-3codigos/`):

| Motor | Tokens lidos | Códigos | Leitura tok/s | Resposta tok/s |
|---|---|---|---|---|
| PolyStrata poly.17, 64K | 61.473 | 3/3 | 666,8 | 50,1 |
| PolyStrata poly.17, 128K | 123.151 | 3/3 | 652,3 | 37,5 |
| Magnitude 0.3.51, 64K | 61.473 | 3/3 | 418,6 | 15,6 |

Magnitude com sessões simultâneas (`i7-32gb/ajustes/magnitude-sessoes.jsonl`): 1 = 20,3; 2 = 10,1; 4 = 7,1 tok/s por sessão.

Ajustes usados: `i7-32gb/ajustes/polystrata-poly17-v2-curta.jsonl`.

### Principal + decisor, sem revisor, no PolyStrata poly.17 (25/12/2026)

Decisor `lev` Q4_K_M na CPU. CPU em 70 W e 75% da velocidade, placa em 125 W. Uma rodada de cada bateria (`i7-32gb/v1-conjuntos/` e `i7-32gb/v2-longa-conjuntos/`, sem o texto das respostas). A linha do llama.cpp é de 23/12, com a CPU sem o teto de 75% e a placa sem o limite de 125 W.

| Combinação | v1 automática | v1 revisada | v2 longa | Tempo da v2 longa | tok/s (mediana na v2) | Erros na v2 longa |
|---|---|---|---|---|---|---|
| **Qwen4 128K + decisor (PolyStrata)** | 12/16 | 16/16 | 24/24 | 10,2 min | 74,1 | |
| Qwen4 2 × 64K + decisor (llama.cpp) | 14/16 | 16/16 | 24/24 | 12,6 min | 44,2 | |
| Ornith 64K + decisor (PolyStrata) | 15/16 | 15/16 | 22/24 | 11,2 min | 72,9 | restrições, contexto de 24K |
| Tiel 64K + decisor (PolyStrata) | 14/16 | 14/16 | 22/24 | 11,5 min | 77,4 | restrições, contexto de 24K |

Falsos erros do Qwen4 na v1: "589,80" (o corretor só aceita 589,8), "23 galinhas" na conta, "100 minutos" na explicação e "Camberra". Os erros de CPF do Ornith e do Tiel e a contagem de letras do Tiel são dos modelos.

As questões de código foram corrigidas depois, sobre as mesmas respostas: na execução faltou o Python no caminho e elas saíram como erro.
