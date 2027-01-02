# Ajustes de modelos: o que já foi medido

Este guia reúne ajustes de motor e parâmetros medidos em três máquinas reais e um resumo de uma referência externa. O Assistente do launcher consulta este texto.

- **Medido aqui:** números de testes feitos com o launcher nas máquinas descritas. Valem para máquinas parecidas.
- **Referência externa:** números de um vídeo, em placas NVIDIA. Ninguém os conferiu nestas máquinas.

Use o **Ajuste automático** (autotuning) do launcher para chegar ao seu número; os valores daqui são o ponto de partida.

Resultados por modelo e por placa ficam no repositório separado [testes-modelos-locais](https://github.com/valmorbida4-eng/testes-modelos-locais).

## Máquinas medidas

| Máquina | CPU e RAM | GPU | Sistema | Motor do principal |
|---|---|---|---|---|
| Desktop RX 6600 | Ryzen 5 PRO 4650G (6/12), 32 GB DDR4 | Radeon RX 6600, 8 GB | Windows 11 | llama.cpp Vulkan b13002 |
| Notebook RTX 3060 | Ryzen 7 6800H (8/16), 32 GB DDR5 | RTX 3060 Laptop, 6 GB | Windows 11 | llama.cpp CUDA 12.4 b13023 |
| Remota RTX 2070 | Core i3-8100 (4/4), 16 GB + swap | RTX 2070, 8 GB | Debian 13 | llama.cpp CUDA 12.8 b13023 |

## Qwen4-35B-A3B: o que é e o que exige

- MoE de 40 camadas e 256 especialistas, 8 ativos por token (~3B ativos). O arquivo também traz uma tabela de consulta por camada (PLE) de ~11 GB, que fica na RAM; a referência externa a chama de "tabela de n-gramas".
- **Motor:** precisa do llama.cpp b12969 ou mais novo. O b12359 e o b12675 não abrem o modelo (`unknown pre-tokenizer type: 'qwen4'` ou arquitetura desconhecida). Use o b13002 (Vulkan) ou o b13023 (CUDA).
- **Arquivo:** IQ4_XS (~32 GB) cabe em 32 GB de RAM. O Q4_K_M (37 GB) não cabe com folga.
- **Unsloth contra Bartowski (RTX 2070):** o UD-IQ4_XS da Unsloth com MTP fez 35/70 em código, contra 0/70 do IQ4_XS do Bartowski.

## Qwen4-35B-A3B na RX 6600 (Vulkan, 8 GB)

Perfil salvo: `-dev Vulkan0 -ncmoe 36 --spec-type draft-mtp --spec-draft-n-max 2`, contexto 16K. Usa 5,4 GB dedicados e gera **18,8 tok/s**.

| `-ncmoe` (camadas de especialistas na CPU) | Prompt | Geração |
|---|---|---|
| 26–34 | 14–32 tok/s | 6–10 tok/s (transborda para a memória compartilhada) |
| 35 | 142 tok/s | 15,1 tok/s |
| **36** | **144 tok/s** | **15,3 tok/s** |
| 40 | 90 tok/s | 14,6 tok/s |

- **Teto da VRAM:** o Vulkan usa ~5,3 GB dedicados da RX 6600; o que passa disso vai para a memória compartilhada e derruba a geração. Por isso mais especialistas na GPU piora.
- **MTP:** rascunho de 2 tokens deu +20% (18,0–18,8 tok/s, aceite 55%). Com 3 tokens, 16,1; com 4, 14,3.
- **Sem ganho:** threads, microbatch maior, flash attention. **Pior:** cache q8_0 para abrir espaço a mais especialistas, e `-lm none`.
- **Strata:** roda desde o PolyStrata 0.2.20-poly.15 (motor Windows HIP RDNA2, que inclui gfx1032), sem `HSA_OVERRIDE`. Veja a seção do Strata na RX 6600 abaixo.
- **Bateria:** 16/16 na prática sem MTP (13,9 tok/s, 8,7 min); com MTP 17,8 tok/s.

## Qwen4-35B-A3B na RTX 3060 Laptop (CUDA, 6 GB)

Linha do perfil: `-fit on -c 16384 -fitt 256 -fa on --spec-type draft-mtp -md mtp-Qwen4-35B-A3B-Q8_0.gguf --spec-draft-n-max 2 --parallel 1`. Usa ~5,6 GB de VRAM.

| Rascunho MTP | Frase curta | Texto | Código |
|---|---|---|---|
| MTP antigo, 2 | 12,1 | 22,9 | 32,6 tok/s |
| **MTP novo (07/12), 2** | **14,5** | **24,5** | **33,0 tok/s** |
| MTP novo, 3 | 13,2 | 20,7 | 27,5 tok/s |

- **Bateria:** 9/10, média de **28,2 tok/s**, aceite do MTP 69%.
- **Rascunho de 2 tokens:** com 3, a CPU (que roda parte dos especialistas) não acompanha.
- **MTP novo de 07/12:** 1–20% mais rápido que o antigo, com o mesmo perfil.
- **Strata Compact na mesma máquina:** 17,7–21,4 tok/s, abaixo do llama.cpp com MTP, e misturou inglês e chinês no português.

## Qwen4-35B-A3B na RTX 2070 (CUDA, 8 GB)

Relatório completo, combinações e perfis exportados: [maquinas/rtx2070-debian13](maquinas/rtx2070-debian13/README.md).

- **Cache de especialistas na VRAM é o que mais rende:** `-ncmoe 38` com `--moe-cache-mib` e `--moe-cache-cpu-share 0.95` levou a geração de 16,0 para 42,4 tok/s (prompt de 213 para 372), medido com 512 tokens forçados no `/completion`. Os especialistas que ficam na CPU (~17–19 GB) não cabem nos ~13 GB livres de RAM; o cache guarda os mais usados na VRAM, e com a fração 0,95 a CPU calcula a maior parte das faltas. Fração 0 rende 27,4 tok/s; fração 1,0 derruba a geração em 30%.
- **2 sessões de 64K (perfil salvo):** contexto 131072, `-ncmoe 38`, KV q4_0, `-fa on`, `-ub 768`, cache de 3100 MiB, fração 0,95, `-no-kvu`. Uma conversa: 32,5 tok/s e prompt a 230. Duas ao mesmo tempo: ~37 tok/s somados. Um prompt de 52 mil tokens foi lido a 519 tok/s. Pico de 7,76 GB. O `-ub 768` lê o prompt 24% mais rápido que o 512; threads, `-b` e `-ncmoe` 37 ou 39 não mudaram nada além do ruído.
- **1 sessão de 128K com o LoRA Multilingual-Fix:** KV q4_0, `-ub 512`, cache de 2700 MiB: 25,4 tok/s e prompt a 184. No Qwen4 poucas camadas guardam KV, então 128K fica só ~9% mais lento que 32K; o que pesa na VRAM é o buffer de cálculo do `-ub`. O LoRA sozinho custa ~18%.
- **MTP com cache de especialistas não compensa:** ocupa a VRAM do cache; falta memória ou a geração cai para 16 tok/s.
- **b13435 contra b13023 (CUDA):** o 2×64K com cache de 3100 MiB não sobe na b13435 (falta VRAM); com 2800 faz 29,0 tok/s, contra 31,9 na b13023. Os outros perfis empataram, e o CUDA ficou na b13023. No motor CPU a b13435 ficou um pouco melhor para revisor e decisor (Qwen3-4B: 6,7 contra 5,4 tok/s).
- **Inkling 2 Mini:** no PolyStrata v0.2.20-poly.15 (GSQ-RCO IQ3_S, 32K) faz 35,3 tok/s e prompt a 516, com 93% de acerto no cache de especialistas. No llama.cpp b13023 fica em ~4 tok/s, porque o buffer de cálculo pede ~5,2 GB a 32K e não sobra VRAM para o cache. O servidor do Strata 0.1.83 passa `--draft off`, que o `strata-poly` não aceita; foi preciso um wrapper que troca por `--no-draft`.
- **Revisor e decisor junto do Qwen4:**
  - o decisor Lev na CPU custa ~3,6 tok/s ao principal e responde em ~3,4 s;
  - o revisor Qwen3-4B na CPU faz 5,4 tok/s; logo depois de cada revisão o principal cai para ~19 tok/s até a RAM se acomodar;
  - o revisor Qwen3-4B na GPU cabe com o principal em 32K (`-ncmoe 40`, cache de 1000 MiB) e o revisor em 12K com KV q8_0: 7,5 GB no total, revisor a 100 tok/s (55 com prompt de 11K) e principal a 23–30 tok/s;
  - dois modelos grandes juntos não compensam: o revisor grande fica na CPU a 1,8–3,8 tok/s.
- **Antes do cache de especialistas:** 1 sessão de 8K com `-ncmoe 36` e MTP de 2 tokens (com LoRA e MTP, 15/27 na Hanói e 286,9 s para 15 chamadas); 2 sessões de 16K com `-ncmoe 38` e sem MTP. O Strata com o UD-Q4_K_XL fazia 4,70 tok/s, contra 6,97 no llama.cpp Vulkan, e o IQ4_XS no Vulkan b13002 com `-ncmoe 32` dava 4,6 tok/s.

## Strata na RX 6600 (PolyStrata 0.2.20, HIP RDNA2)

Medido em 15/12/2026, com a mesma pergunta (45–64 tokens de entrada, 400 de saída) e 16K de contexto. Perfis salvos como combinações "· RX 6600 · Strata" no launcher.

| Modelo | Strata | llama.cpp Vulkan b13002 | Perfil Strata |
|---|---|---|---|
| Qwen4-35B-A3B IQ4_XS | **29,6 tok/s** (prompt 41) | 17,4 (`-ncmoe 36`, MTP 2) | 8 threads, `--window 6` |
| Inkling 2 Mini UD-Q4_K_M | **25,3 tok/s** | 7,3 (`-ncmoe 19`) | 10 threads |
| Qwen3.6-35B-A3B UD-Q4_K_M | 15,2 tok/s (máquina carregada) | — | padrão |

- **RAM livre manda:** com ~11 GB livres o Qwen4 caiu para 14 tok/s, porque parte dos especialistas vinha do disco. Com ~18–20 GB livres subiu para 23–30. Feche apps pesados antes.
- **Folga de VRAM:** `STRATA_WDDM_MARGIN_MIB=256` e `--vram-reserve-mib 256` põem ~1.500 especialistas do Qwen4 na GPU, em vez de ~400.
- **Threads:** 8 é o melhor para o Qwen4; 12 derruba para 13 tok/s. O Inkling vai melhor com 10.
- **Janela de rascunho do Qwen4:** 6 empata com 8 (padrão) e ganha de 4.
- **Decisor junto:** Kev-4B **na CPU** custa pouco (Qwen4 22,6, Inkling 24,0; decisão ~110 ms). **Na GPU** tira a VRAM do Strata: Qwen4 cai para 2,7 tok/s.
- **Três modelos:** Qwen4 no Strata + revisor gemma-4-E4B e decisor Kev-4B na CPU: Qwen4 19,0 tok/s, revisor 11,1, decisão ~140 ms. Dois motores Strata ao mesmo tempo não cabem em 8 GB.
- **Servidor:** o `serve/server.py` precisa do tokenizer extraído do GGUF (`tools/strata_tokenizer.py --gguf ARQ --out PASTA`) e de `lib_dirs: ["engine/rocm/bin"]` na configuração.

- **Contexto longo no Strata (Qwen4):** com o WSL desligado (23,8 GB de RAM livre) e o modelo aquecido, 16K, 32K e 128K dão o mesmo resultado: geração de **30–45 tok/s**, com o texto de 7.011 tokens respondido em 18–25 s. Com só 12–15 GB livres a geração cai para 12–20 tok/s. As duas primeiras respostas de cada sessão saem mais lentas enquanto o Strata escolhe os especialistas da VRAM. No llama.cpp, 64K caía para ~12 tok/s. Combinação salva: "Qwen4 128K + decisor · RX 6600 · Strata". Prompts de 100K+ não foram medidos.
- **Com RAM livre (WSL desligado), modelo aquecido, 300 tokens:**

| Modelo no Strata | Contextos testados | Geração |
|---|---|---|
| Qwen4-35B-A3B IQ4_XS | 16K a 512K | 30–45 tok/s (512K reserva ~14 GB de RAM) |
| Qwen3.6-35B-A3B UD-Q4_K_M | 128K | **35–43 tok/s** |
| Gemma 4 26B-A4B QAT q4_0 | 128K | 26–32 tok/s |
| Inkling 2 Mini UD-Q4_K_M | 32K a 256K | 23–27 tok/s (lê prompts longos mais devagar: 42–47 s para 7K tokens) |
| Qwen4 128K + decisor (CPU) | 128K | 27–37 tok/s, decisão ~100 ms |
| Inkling 128K + decisor (CPU) | 128K | 24–27 tok/s, decisão ~90 ms |
| Qwen4 128K + revisor gemma-E4B + decisor (CPU) | 128K | 23–27 tok/s; revisor 11 tok/s; 9 GB de RAM livre |

- **Sessões paralelas não compensam:** com `--parallel 2` e 3 o total caiu para 10–11 tok/s somados (uma sessão sozinha faz ~30), porque as sessões disputam os especialistas da VRAM.
- **Modelos novos no Strata, 128K, aquecido (llama.cpp Vulkan 32K com `-fit on` entre parênteses):**

| Modelo | Arquivo | Geração Strata | llama.cpp |
|---|---|---|---|
| **Tiel Coder 35B-A3B** (código) | UD-Q3_K_XL, 17,2 GB | **42–55 tok/s** | 17 tok/s |
| **Ornith 1.5 35B-A3B** | APEX-MTP I-Compact, 17,4 GB | **42–48 tok/s** | 21 tok/s |
| LFM2.5-24B-A2B | UD-Q4_K_XL, 14,9 GB | 32–37 tok/s (sem rascunho) | 24 tok/s, mas lê prompt a ~420 tok/s |

- **Otimizações testadas no Qwen4 128K** (base: 8 threads, janela 6, folga 256 MB; antes de carregar, 7 GB usados e 24,5 GB livres; carregado, ~23 GB usados e ~8 GB livres):

| Ajuste | KV | MTP | Geração aquecida | Texto de 7K tokens |
|---|---|---|---|---|
| Base | fp16 | janela 6 | 29–37 tok/s | 25 s |
| **`--vram-pool`** ✅ | fp16 | janela 6 | **32–36** | **20 s** |
| `--expert-profile` (grava / lê) | fp16 | janela 6 | 31–37 / 29–35 | 24–25 s |
| `--ram-experts-mib -1` | fp16 | janela 6 | 29–34 | 25 s |
| `--kv q8_0` | **q8_0** | janela 6 | 24–30, **pior** | 26 s |
| `--draft-head-q4` + `--draft-vocab-file` | fp16 | janela 6 | 31–36 | 25 s |
| Qwen3.6 janela 8 → **6** ✅ | fp16 | 8 → 6 | 37–46 (oscila) → **41–45 (estável)** | 25 s |
| Trio: decisor e revisor com 4 threads ✅ | fp16 | janela 6 | 22–27; revisor 11,4; decisão 83 ms; **2,2 GB livres** | 33 s |
| Trio com 2 threads | fp16 | janela 6 | 21–25; revisor 8,2; decisão 107 ms | 34 s |

- **Qwen3-Coder-30B-A3B Q4_K_M no llama.cpp Vulkan** (não roda no Strata): `-ncmoe 32`, KV q4_0, `-b/-ub 2048`, `-fit off`. 8K: 17–18 tok/s e prompt a 87 tok/s; 32K: 15–16 e 47; 128K: 15 e 41; 256K: 12–15 e 36. Com decisor: 16 tok/s (32K); com revisor e decisor: 16 tok/s, revisor 11,6, sobram 6,6 GB de RAM. Lote 2048 subiu a leitura do prompt de 24 para 47 tok/s em 32K.
- **Configurações desta máquina:** em [maquinas/rx6600](maquinas/rx6600/README.md).
- **Libere RAM antes:** `wsl --shutdown` (fecha também o Docker) devolveu ~10 GB e dobrou a velocidade do Strata.
- **Testado sem ganho na RX 6600:** Strata sem rascunho (`--no-draft`) cai para 16 tok/s; no llama.cpp Vulkan, `-cmoe --moe-cache-mib 3072/4096` dá 7,7–9,0 tok/s no Qwen4 e 4,4 no Inkling, pior que `-ncmoe`.


## Colab: Tesla T4 15 GB e L4 22,5 GB (llama.cpp CUDA e Strata Linux)

Medido em 15–16/12/2026 nas VMs do Colab (T4: 50 GB de RAM, 8 threads). Qwen4-35B-A3B UD-IQ4_XS, decisor Kev-4B Q4_K_M e Inkling 2 Mini.

| Máquina e combinação | VRAM | Prompt | Geração |
|---|---|---|---|
| **T4 · Qwen4 128k + decisor**, `-cmoe --moe-cache-mib 5632 --moe-cache-cpu-share 0.5`, KV q8_0, ub 2048 | 14,2 GB | 351–369 | **28–34** |
| T4 · Qwen4 no Strata 0.2.32 (lookup `--spec 2`), sem decisor | 14,3 GB | 600–640 | 45–54 (resumo), 25–29 (texto livre) |
| T4 · Inkling IQ4_XS no Strata, sozinho | 14,6 GB | 252–256 | 20–24 (llama.cpp: ~27) |
| T4 · 3 modelos, revisor Qwen 64k | 12,4 GB | 324 | 15–18 (revisor 15) |
| **L4 · Qwen4 256k + decisor + revisor Inkling Q2_K_XL 128k** (KV q8_0) | 22,2 GB | 407 | 22–26 (revisor 52) |
| L4 · Qwen4 512k + decisor, `--moe-cache-mib 6800` | 21,8 GB | 426 | 29–42 |

- **Cache de especialistas do llama.cpp vale na CUDA** (T4: de 26 para 32 tok/s); com 6400 MiB a T4 estoura. Na RX 6600 com Vulkan ele piorou.
- **MTP na T4 e na L4 não compensa:** acelera resumos mas derruba o prompt ~25%.
- **Strata na T4:** mais rápido que o llama.cpp no Qwen4, mas ocupa a placa toda e ~25 GB de RAM, sem espaço para o decisor. No Inkling ficou mais lento, porque o modelo cabe quase todo na T4 e o llama.cpp já vai bem.
- **O Launcher só usa o Strata como principal:** revisor e decisor sempre sobem um `llama-server`.
- **Decisor no Launcher:** lote = contexto, então só cabe com contexto 1024 na GPU.

## Outros modelos medidos

| Modelo | Máquina | Ajuste | Geração |
|---|---|---|---|
| Gemma 4 E4B Q4_K_M | RX 6600 | `-fit on` | 43,8 tok/s (o mais rápido) |
| gpt-oss-20b MXFP4 | RX 6600 | `-ncmoe 12 -b 1024 -ub 512 -ctk q8_0 -ctv q8_0 -fa on` | 24,6 tok/s |
| Gemma 4 26B-A4B QAT | RX 6600 (ROCm) | `-ncmoe 23 -ub 512` | 9,4 → 17,3 tok/s |
| Qwen3.6-35B-A3B MTP | RX 6600 (ROCm) | `-ncmoe 36 -ub 512 --spec-type draft-mtp` | 5,4 → 24,7 tok/s |
| Qwen3.8-27B denso | RX 6600 | — | 2,7 tok/s (não cabe em 8 GB) |
| Qwen2.5-Coder 7B Q4_K_M | RTX 2070 (Vulkan) | — | 57,7 tok/s, 46/70 em código |
| Qwen3-Coder 30B Q2_K | RTX 2070 | `-ncmoe 24`, 12K | 26,2 tok/s, 68/70 em código |
| Qwen3-Coder 30B Q2_K | RTX 2070 (CUDA) | 64K, KV q4_0, `-ncmoe 25 -ub 768` | 27,7 tok/s, prompt a 575 |
| Qwen2.5-Coder 7B Q4_K_M | RTX 2070 (CUDA) | inteiro na GPU, 32K, KV q8_0 | 59 tok/s, prompt a ~1.600 |

## Regras que se repetiram

- **MoE em GPU de 6–8 GB:** passe especialistas para a CPU (`-ncmoe`) até a VRAM dedicada parar de transbordar. Transbordar para a memória compartilhada custa mais que rodar na CPU.
- **MTP:** use rascunho de **2 tokens** como ponto de partida. 3 ou mais só ajuda com CPU forte. Desligue com 2 ou mais sessões em 8 GB.
- **Cache de especialistas (`--moe-cache-mib`):** quando os especialistas na CPU não cabem na RAM livre, guardar os mais usados na VRAM rendeu mais que fixar camadas na GPU (RTX 2070: de 16 para 42 tok/s).
- **Cache q8_0 (KV em 8 bits):** aumenta o contexto que cabe, mas no llama.cpp não acelerou a geração nestas máquinas.
- **Motor novo para modelo novo:** confira a versão mínima do llama.cpp antes de culpar o perfil.
- **Decisor e revisor:** rodam bem na CPU (Lev, Kev-4B, Qwen2.5-Coder 7B) e deixam a GPU para o principal.

## Referência externa: vídeo da Cognix sobre o Qwen4 35B

Fonte: "6 GPUs BARATAS que AGORA rodam o Qwen 4 35B com 400K de contexto!", canal Cognix (youtube.com/watch?v=hlvFaBwgR6c). Placas NVIDIA, Qwen4 35B A3B em 4 bits da Unsloth.

- **Strata contra llama.cpp:** no vídeo, o Strata foi 1,3–2,3× mais rápido em todas as placas e faz offload do KV cache antigo para a RAM, chegando a 512K de contexto em 8 GB. Nas RTX 3060 e RTX 2070 o resultado foi o oposto (ver acima). Na RX 6600, com o PolyStrata 0.2.20, o Strata ganhou (ver abaixo).
- **MTP de 1 token no Strata:** ganhos grandes (RTX 3060 de 71 para 97 tok/s), mas ocupa ~1 GB de VRAM; em 8 GB, desligue se o foco for ler prompts muito longos.
- **KV cache em 8 bits:** no Strata, acelerou o prompt 20–37% em placas RTX e é obrigatório para 512K de contexto com 32 GB de RAM. No llama.cpp, só aumenta o contexto.
- **Ajustes de llama.cpp citados:** cache de especialistas na VRAM, metade dos especialistas fora do cache na CPU, batch maior e MTP de 1 token.
- **Memória:** parte densa ~4 GB na VRAM; 32 GB de RAM permitem 512K de contexto com KV em 8 bits; 1M de contexto pede ~120 GB.

| GPU (vídeo) | VRAM | llama.cpp padrão | llama.cpp otimizado | Strata otimizado |
|---|---|---|---|---|
| GTX 1660 Super | 6 GB | ~19 tok/s | ~24 | ~30 |
| GTX 1080 Ti | 11 GB | ~28 | ~40 | ~67 (MTP) |
| RTX 4060 | 8 GB | ~35 | ~41 | ~71 (MTP) |
| RTX 3070 | 8 GB | ~31 | ~38 | ~80 (MTP + KV8) |
| RTX 3060 | 12 GB | ~40 | ~67 | ~97 (MTP) |
| RTX 5060 + i9-14900K | 8 GB | ~33 | ~46 | ~104 (MTP) |
