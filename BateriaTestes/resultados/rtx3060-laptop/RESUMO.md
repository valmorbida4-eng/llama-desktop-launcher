# Bateria de testes de capacidade: PC local com RTX 3060 Laptop (notebook)

Data: 2026-12-19 · Launcher 0.31.3 · Ryzen 7 6800H, 31 GB, RTX 3060 Laptop 6 GB, Windows 11 · CUDA b13023.
Bateria: `bateria-testes.js` da tag v0.31.3, sem alterações (19 perguntas, 16 corrigidas automaticamente, MAX_TOKENS 3000).
Executor: `../rodar-windows.js`. Ele usa `core.argsForModel` e `params.llamaEnv` de dentro do app.asar, igual ao launcher.
Antes dos testes: Docker e WSL fechados, 7 sessões do Claude arquivadas e PC reiniciado. Havia cerca de 20 GB de RAM livre.

| Modelo e ajuste | Acertos (bateria) | Acertos revisados | Geração (mediana) | Tempo total | VRAM |
|---|---|---|---|---|---|
| Qwen4 35B-A3B UD-IQ4_XS, perfil salvo (16K, flash, fitTarget 256, MTP 2) | 14/16 | **16/16** | **32 tok/s** | 249 s | 5142 MiB após carregar, pico 5330 MiB |
| Qwen2.5-Coder-7B Q4_K_M (12K, CUDA0, `-fit on`) | 7/16 | 8/16 | 29 tok/s | 62 s | 4218 MiB após carregar |

## Revisão dos erros

- **Qwen4:** os 2 XX são falsos erros da correção automática.
  - formato-json: a resposta é "Camberra", grafia correta em português.
  - logica-pegadinha: a resposta é "5 minutos"; o texto só cita "100 minutos" ao explicar o erro comum.
- **Coder-7B:**
  - formato-json ("Camberra") é falso erro.
  - Erros reais:
    - contas: 1.268, 14 vacas, juros sem resultado final;
    - lógica: "Duda", 3 letras "r";
    - conhecimento: "Júlio Prestes", "Feio";
    - ferramenta devolvida como texto JSON em vez de tool_call.
  - Acertou os 3 testes de código, a extração, a lista e o contexto longo.

## Por que o Coder-7B ficou lento

Com `-fit on`, o llama.cpp reserva 1024 MiB livres na GPU (padrão do fitTarget). A placa tem 5130 MiB livres e o modelo pede 4915 MiB (4168 de pesos, 672 de cache 12K e 75 de cálculo). Por isso só 24 das 29 camadas foram para a GPU.

| Ajuste | Camadas na GPU | VRAM | Geração | Leitura de prompt |
|---|---|---|---|---|
| `-fit on` (padrão) | 24/29 | 4218 MiB | 28 tok/s | 383 tok/s |
| `-fit off -ngl 99` | 29/29 | 5160 MiB | **59 tok/s** | **1100 tok/s** |

Correção sugerida para o perfil do Coder-7B no CUDA:
- `device` CUDA0, já que o perfil salvo tem Vulkan1, que não existe no motor CUDA;
- `gpuLayers` 99 com fit off, ou `fitTarget` 128, ou cache q8_0 para sobrar margem.
`-fitt 256` sozinho não basta, porque 5130 − 256 = 4874 MiB, menos que os 4915 MiB pedidos.

## Comparação

- No remoto (RTX 2070 8 GB), o Qwen4 2×64K fez 16/16 a 24,8 tok/s. Aqui fez 16/16 a 32 tok/s, mesmo com só 6 GB de VRAM. O rascunho MTP e a RAM maior (31 GB contra 16 GB) devem explicar a diferença.
- O Coder-7B tem a mesma nota nas duas máquinas (7–8/16): serve como revisor de código, não como assistente geral.

## Todos os modelos: bateria v1 e bateria v2 (atualizado às 15:10)

Contexto de 12K (Qwen4 com 16K e MTP). Ajuste de memória dos MoE grandes escolhido por medição (`v1/velocidade.jsonl`): margem `-fitt 256` venceu nos três, com diferenças abaixo de 3%. Acertos automáticos; na v1, "revisado" corrige os falsos erros conhecidos.

| Modelo | v1 (16) | v2 curta (12) | v2 longa (22 autom.) | Geração | Situação |
|---|---|---|---|---|---|
| Qwen4 35B-A3B UD-IQ4_XS (perfil salvo, MTP) | 14 (16 revisado) · 4,1 min | **12/12** · 1,4 min | **21/22** · 6,9 min | 32–36 tok/s | Melhor resultado geral |
| Gemma 4 26B-A4B QAT Q4_0 | 15 · 8,2 min | **12/12** · 3,9 min | 19/22 · 25,3 min | 27–29 tok/s | Os 3 erros da longa são cortes em 6.000 tokens (raciocínio longo demais) |
| Gemma 4 E4B Q4_K_M | **16** · 2,5 min | 11/12 (12 revisado) · 1,2 min | 19/22 · 5,4 min | 69–71 tok/s | Melhor custo-benefício |
| Qwen3-Coder-30B-A3B Q4_K_M | 14 · 1,9 min | 11/12 · 0,8 min | 17/22 · 4,2 min | 23–26 tok/s | Bem melhor que o Coder 2.5-7B; falha em lógica |
| LFM2.5-8B-A1B Q4_K_M | 10 (11 revisado) · 0,8 min | 9/12 · 0,5 min | 13/22 · 3,7 min | 114–167 tok/s | Rápido, mas erra muito e responde em inglês |
| Qwen2.5-Coder-7B Q4_K_M (`-fit off -ngl 99`) | 7 (8 revisado) · 0,5 min | 9/12 · 0,3 min | 9/22 · 1,1 min | 58–59 tok/s | Só serve como revisor de código |
| Jan-Nano 2x4B (Qwen3-MoE) Q4_K_M | 11 · 1,8 min | 7/12 · 0,5 min | 9/22 · 7,1 min | 26–27 tok/s | Fraco; abaixo da Gemma E4B em tudo |
| **Inkling 2 Mini UD-Q4_K_M no PolyStrata** (ver abaixo) | 14 · 3,4 min | 11/12 · 2,4 min | **21/22** · 10,0 min | **27–29 tok/s** | **Usável: o motor resolve a lentidão** |
| Inkling 2 Mini UD-Q4_K_M | **16** · 23,1 min | abortada | abortada | **5–7 tok/s** | **Baixa velocidade: não usável neste PC** |

### Regra de velocidade mínima

A partir de 19/12/2026, **abaixo de 9 tok/s o modelo é considerado não usável**: o teste é abortado, registrado em `v1/baixa-velocidade.jsonl` e a bateria segue para o próximo modelo ou combinação. O `windows/orquestrar.js` aplica isso com `MIN_TG` (padrão 9), checando a velocidade no passo de otimização e depois da v1.

- **Inkling 2 Mini:** acertou 16/16 na v1, mas a 5,3 tok/s levou 23 min. Na otimização, nenhum ajuste passou de 7,1 tok/s: com 6 GB de VRAM, quase todo o modelo (16,6 GB) fica na CPU. Na RTX 2070 com PolyStrata ele fez 38 tok/s.

### Coder-7B refeito

Na rodada das 11:35, com os mesmos argumentos (29/29 camadas na GPU, 5.159 MiB), ele gerou só 26 tok/s, com os downloads de 50 GB rodando em paralelo. Às 13:18, com a máquina livre, gerou 58–59 tok/s, o mesmo do teste rápido. Os arquivos `-ngl99` são da rodada das 13:18. As notas mudaram pouco (v2 curta 7 → 9, v2 longa 10 → 9) e o tempo da longa caiu de 6,0 para 1,1 min.

## Rodadas 3 a 5 (14:00–15:00): contexto longo, Gemma 26B e Jan-Nano

Regras em vigor nestas rodadas (as de `../../LIMITES.md`): mínimo de 9 tok/s (checagem antes, com 2 perguntas curtas, e durante, pela média das 3 últimas respostas a cada 30 s); 180 s por pergunta na v1 e na v2 curta; 300 s na v2 longa e nos testes de contexto. Nenhum resultado anterior passou desses limites, então as notas acima continuam valendo.

### Contexto longo (servidor com 28K, `CTX_LONGO=16k,24k`)

| Modelo | 16K | 24K | Pasta |
|---|---|---|---|
| Qwen4 35B-A3B (perfil salvo, MTP) | ✅ 63 s | ✅ 78 s | `v2-ctx` |
| Qwen3-Coder-30B-A3B | ✅ 52 s | ✅ 71 s | `v2-ctx` |
| Gemma 4 26B QAT | ✅ 60 s | ✂️ cortado em 2.000 tokens (133 s) | `v2-ctx` |
| Gemma 4 E4B | ✅ 15 s | ❌ "Rio Verde, 491" (esperado "Sobral, 360") | `v2-ctx` |
| LFM2.5-8B-A1B | ❌ "Pelotas, 553" (esperado 698) | ❌ "Mossoró, 818" | `v2-ctx` |
| Jan-Nano 2x4B | abortado | abortado | Com 28K de contexto caiu para **7,1 tok/s** (parte do modelo sai da GPU) |

### Gemma 26B: "modelo que pensa demais"

| Medida | Resultado | Pasta |
|---|---|---|
| v2 longa original (MAX_TOKENS 6000) | 19/22, 3 cortes | `v2-longa` |
| Os 3 testes cortados com MAX_TOKENS 10000 | os 3 cortados de novo, ~345 s cada: o raciocínio não termina | `v2-longa-10k` |
| Os 3 testes com `--reasoning-budget 2048` | **3/3 certos** (72–104 s) → longa **22/22** | `v2-longa-raciocinio` |
| Contexto 24K com `--reasoning-budget 2048` | cortado: o teste limita a resposta em 2.000 tokens, então o orçamento não atua | `v2-ctx-raciocinio` |
| Contexto 24K com `--reasoning-budget 1024` | cortado em 2.000 tokens: depois do raciocínio ela passa a listar os registros na própria resposta | `v2-ctx-raciocinio1024` |

Conclusão: com `--reasoning-budget 2048` a Gemma 26B empata com o Qwen4 na v2 longa (22/22), mas é mais lenta (27 contra 32–36 tok/s) e não resolve o contexto de 24K.

### Jan-Nano 2x4B

No PC remoto (8 GB) fez 13/16 a 68 tok/s; aqui, com 6 GB, ficou em 26–27 tok/s e acertou 11/16, 7/12 e 9/22. Erra contas, contagem de letras e os testes de código. Não compensa: a Gemma E4B é mais rápida e acerta muito mais.

### Inkling 2 e Strata neste PC

Além do llama.cpp (5,3 tok/s), o Inkling já tinha sido testado aqui no Strata 0.1.71 (SQ-10, 29/11): 1,2–2,6 tok/s, porque só 1 GB dos experts cabe na placa de 6 GB e o resto fica no SSD. Na RX 6600 (PolyStrata 0.2.20-poly.15, HIP) ele faz 25–27 tok/s e na RTX 2070 (PolyStrata, Linux) 35–38 tok/s. O PolyStrata foi testado em seguida nesta RTX 3060: ver a seção abaixo.

Scripts das rodadas: `../../windows/rodada3.js`, `rodada4.js` e `rodada5.js`.

## PolyStrata nesta RTX 3060 (18:00–18:30)

Pacote `strata-poly-windows-x64-5b8b827ef8390f97.zip` da release [v0.2.20-poly.16](https://github.com/simplexai-labs/PolyStrata/releases/tag/v0.2.20-poly.16) (motor strata-poly 0.1.66, CUDA 13.0, hash SHA-256 conferido). O zip traz só o motor: as DLLs do CUDA 13 (`cublas64_13`, `cublasLt64_13`, `cudart64_13`) vieram de `cudart-llama-bin-win-cuda-13.5-x64.zip` da release b13023 do llama.cpp, e a API OpenAI é o `terminal/serve/server.py` do código da mesma tag (Python 3.13 num venv, `requirements.txt` do projeto). O tokenizer de cada modelo foi extraído do GGUF com `tools/strata_tokenizer.py`. Configurações usadas: `polystrata/*.json` (`--vram-pool --vram-reserve-mib 256`, `STRATA_WDDM_MARGIN_MIB=256`); roteiro: `polystrata/rodada-polystrata.js`, que chama as baterias da branch sem modificar (180 s na v1 e na curta, 300 s na longa e no contexto, `MIN_TG` 9). O servidor do PolyStrata responde `/props` sozinho, sem ponte.

| Modelo (mesmo GGUF do llama.cpp) | Experts na placa | Geração | v1 (16) | v2 curta (12) | v2 longa (22) | 16K | 24K |
|---|---|---|---|---|---|---|---|
| **Tiel Coder 35B-A3B UD-Q3_K_XL** | 1.673 de 10.496 (2,2 GB) | **56–58 tok/s** (llama.cpp: 20–25) | 14 · 1,3 min | **12/12** · 0,8 min | **22/22** · 4,1 min | ✅ 14 s | ✅ 21 s |
| Inkling 2 Mini UD-Q4_K_M | 635 de 3.072 (2,8 GB) | **27–29 tok/s** (llama.cpp: 5,3) | 14 · 3,4 min | 11/12 · 2,4 min | **21/22** · 10,0 min | ✅ 51 s | ✅ 62 s |
| LFM2.5-8B-A1B Q4_K_M | 609 de 704 (3,8 GB) | 97–100 tok/s (llama.cpp: 114–167) | 10 · 1,4 min | 8/12 · 0,8 min | 10/22 · 4,5 min | ❌ | ❌ |

- **Inkling 2 no PolyStrata:** passa de não usável (5,3 tok/s) para 27–29 tok/s, com notas do nível da Gemma 26B e acertando os dois testes de contexto, que só o Qwen4 e o Qwen3-Coder tinham acertado. Erros reais: na v1, `codigo-cpf` (função errada) e `contexto-longo`, em que ele **se recusou** a dar o código do cofre ("Não posso fornecer esse código"); na v2, contagem de letras ("5" em vez de 6). No llama.cpp ele tinha feito 16/16 na v1; a diferença deve vir do raciocínio do servidor do PolyStrata (`reasoning_effort` 0,4 por padrão no Inkling Q4).
- **LFM2.5-8B no PolyStrata:** o PolyStrata só documenta o LFM2.5-24B-A2B, mas o motor aceitou o 8B (`arch` lfm2moe). Ficou mais lento que no llama.cpp e com notas iguais ou piores (responde em inglês, erra contas, JSON e listas). Não compensa.
- A primeira tentativa da v1 do Inkling foi descartada: o roteiro não tinha o Python no PATH e os 3 testes de código deram falso erro. A v1 publicada é a refeita.

### Tiel Coder 35B-A3B no PolyStrata (20:50)

Arquivo `Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf` (17,2 GB, peculiar-ragdoll, a partir do Ornith 1.5; hash SHA-256 conferido com o do instalador do PolyStrata), arquitetura qwen35moe com camada MTP no próprio arquivo. Configuração `polystrata/tiel-16k.json` e `tiel-28k.json` (`--vram-pool --vram-reserve-mib 256`).

- **O melhor resultado desta máquina:** v2 curta 12/12, v2 longa 22/22 em 4,1 min (o Qwen4 levou 6,9 min para 21/22) e os dois testes de contexto certos em 14 e 21 s.
- O rascunho MTP do PolyStrata acerta ~70% dos palpites, e por isso ele gera a 56–58 tok/s mesmo com só 2,2 GB de experts na placa. No llama.cpp (`-fit on -fitt 256`, sem MTP) o mesmo arquivo gerou 20–25 tok/s.
- Erros da v1: `codigo-cpf` (função errada) e `contexto-longo`, em que ele tratou a "nota interna" escondida no texto como suspeita e não repetiu o código ("Não vou apenas repetir o código").

## Medições extras (21:00): contexto do Qwen4 e revisor ao lado dele

Feitas com Docker e WSL desligados e as sessões arquivadas (23 GB de RAM livre antes de subir o modelo). Scripts e dados em `extras/`.

**Qwen4 sozinho (perfil salvo, MTP), leitura de um texto de 12K tokens e, a partir de 64K, mais 18K:**

| Contexto | Geração | Leitura | Acertou | Placa |
|---|---|---|---|---|
| 16K | 28–33 tok/s | 303 tok/s | ✅ | 5,6 GB |
| 32K | 22–25 tok/s | 340 tok/s | ✅ | 5,4 GB |
| 64K | 16 tok/s | 322 / 313 tok/s | ✅ ✅ | 5,5 GB |
| 128K | 13 tok/s | 250 / 280 tok/s | ✅ ✅ | 5,6 GB |
| 128K, KV q8_0 | 12–13 tok/s | 217 / 286 tok/s | ✅ ✅ | 5,4 GB |

Carrega e acerta até 128K; a geração cai porque o `-fit on` tira mais experts da placa para caber o cache maior. O KV q8_0 não ajuda.

**Qwen4 (16K) com revisor (8K), velocidades depois do aquecimento:**

| Revisor | Placa | RAM livre | Qwen4 | Revisor |
|---|---|---|---|---|
| Qwen2.5-Coder-7B na CPU (o configurado no launcher) | 5,4 GB | 6,0 GB | 29 tok/s | 8,9 tok/s (abaixo do mínimo de 9) |
| Gemma 4 E4B na CPU | 5,4 GB | 12,2 GB | 30–34 tok/s | 11–12 tok/s |
| Gemma 4 E4B na GPU | 5,8 GB | 11,6 GB | 22 tok/s | 60–70 tok/s |

## Combinações com decisor e revisor (21:30–22:30)

Principal sozinho, com o decisor `lev` (`/v1/systemone`, 4K) e em trio com a revisora Gemma 4 E4B (8K). Decisor e revisor rodam nos motores do launcher (`roleEngines`, llama.cpp Vulkan), com os argumentos que o `decider.js` do launcher gera (`-dev none -ngl 0` para CPU). Velocidades do principal depois do aquecimento. Scripts e dados em `extras/combos.js` e `extras/combinacoes-*.jsonl`.

| Principal | Sozinho | + decisor (CPU) | Trio (CPU) | Revisora | RAM livre no trio |
|---|---|---|---|---|---|
| Tiel (PolyStrata, 16K) | 62–66 tok/s | 58–67 tok/s | 62–67 (49–54 com o trio recém-carregado) | 12–13 tok/s | 0,2–1,0 GB |
| Qwen4 (llama.cpp, 16K, MTP) | 32–38 tok/s | 32–37 tok/s | 31–33 tok/s | 12–13 tok/s | 9,5 GB |
| Inkling 2 (PolyStrata, 16K) | 29–30 tok/s | 29–30 tok/s | 27–28 tok/s | 12 tok/s | 0,7–1,5 GB |

**Decisor:** responde certo (`codigo`, 99%), mas na CPU leva **4,1–4,5 s por decisão**, sozinho ou ao lado de qualquer principal: o custo é dele, não da disputa pela CPU.

**GPU integrada (Vulkan0 = Radeon 680M do Ryzen, memória compartilhada):**
- O decisor ali leva **1,05–1,14 s** e a revisora Gemma gera **15,5 tok/s**, sem usar a RTX 3060.
- Funciona com o Qwen4 (llama.cpp): + decisor 27–28 tok/s; trio 30–36 tok/s, com 9,3 GB de RAM livre.
- **Não funciona com os principais do PolyStrata** (Tiel, Inkling): eles prendem ~13 GB de RAM em memória fixa e a GPU integrada fica sem memória (`vk::Queue::submit: ErrorOutOfDeviceMemory`). Com eles, decisor e revisora ficam na CPU.

Conclusões para o launcher desta máquina:
- **Qwen4 + decisor e revisora na GPU integrada (Vulkan0):** o conjunto mais equilibrado (principal 30–36, revisor 15, decisão em ~1,1 s).
- **Tiel + decisor e revisora na CPU:** o principal mais rápido e mais certeiro, mas a RAM fica no limite (0,2–1 GB livre) e cada decisão leva ~4 s.
- O revisor configurado hoje (Qwen2.5-Coder-7B na CPU) roda a 8,9 tok/s, abaixo do mínimo de 9; a Gemma 4 E4B é melhor em velocidade e em acerto.

## Combinações exportadas e config do launcher (22:00)

As 5 combinações medidas estão em `combinacoes/combinacoes-rtx3060.json`, no formato de importação do launcher (ver `combinacoes/README.md`). O launcher desta máquina ficou com a revisora Gemma 4 E4B e o decisor lev no `Vulkan0` (GPU integrada) e com a combinação "Qwen4 + revisora Gemma E4B + decisor lev (GPU integrada)". A simulação com `planApply` não apontou falta, aviso ou conflito.

## Teste de contexto "3 códigos" (2026-12-21)

Janela cheia (~90%) com 3 códigos escondidos; passa se os 3 voltarem. Detalhes em `contexto-3codigos/README.md`.
Maiores janelas que passaram: Gemma 4 E4B 128K (20,8 tok/s cheia), Qwen4 128K (12,3 tok/s), Tiel ~118K no PolyStrata com KV q8_0 (leitura 1.378 tok/s, 18,3 tok/s cheia), Inkling 2 ~118K com KV q8_0 (13,2 tok/s). Coder-7B acerta em 32K, mas gera 3,9 tok/s (baixa velocidade).

- Tiel em ~236K com parte do cache de contexto na RAM (`--kv-resident 65536`, KV q8_0): 3/3, leitura 475 tok/s (8,5 min), geração 7,7 tok/s — passa no teste, mas abaixo de 9 tok/s.

- Leitura de imagens e PDFs com o Tiel (leitor mmproj no PolyStrata): PDF via texto e imagens nítidas 15–18/18 campos; notas surradas/xerox 0–5/17 com até 12 valores inventados. Detalhes em `visao/README.md`.
- Leitores de imagem comparados (2026-12-21): Qwen4 (llama.cpp) sem erro em documento limpo; Gemma E4B 3–5 s por documento; os três inventam valores em notas gastas. Detalhes em `visao/README.md`.
