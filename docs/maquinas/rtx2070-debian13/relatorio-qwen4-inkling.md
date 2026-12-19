# Ajuste do Qwen4 e comparação de motores na máquina remota (RTX 2070)

PC: Intel i3-8100 (4 núcleos), 15,5 GiB de RAM, RTX 2070 8 GB, SSD SATA, Debian 13. Todos os testes rodaram com **um modelo sozinho** (sem decisor e sem revisor). Cada rodada lê um prompt de ~3.500 tokens e gera 512. O valor é a média das rodadas aquecidas (a primeira, fria, fica de fora).

## 1. Qwen4-35B-A3B UD-IQ4_XS no llama.cpp b13023 CUDA (perfil "2 sessões 16K")

Medido com `/completion` e 512 tokens forçados (`ignore_eos`):

| Variante | Geração (tok/s) | Prompt (tok/s) | VRAM |
|---|---:|---:|---:|
| Perfil anterior: `-ncmoe 38`, KV f16 | 16,0 | 213 | 4,2 GB |
| `-ncmoe 34`, KV f16 | 21,0 | 234 | 5,9 GB |
| `-ncmoe 31`, KV q8_0 | 19,4 | 256 | 6,8 GB |
| `-fit` automático, KV q8_0 | 16,8 | 269 | 6,8 GB |
| `-ncmoe 38` + cache 3000 MiB, fração 0 | 27,4 | 244 | 7,2 GB |
| `-ncmoe 38` + cache 3000 MiB, fração 0,5 | 34,8 | 262 | 7,2 GB |
| `-ncmoe 38` + cache 3000 MiB, fração 0,95 | 39,0 | 245 | 7,2 GB |
| `-ncmoe 38` + cache 3600, 0,95, KV q8_0 | 41,9 | 264 | 7,5 GB |
| idem + `-ub 1024` (**F1, salvo**) | **42,4** (≈44 estável) | **372** (≈420 estável) | 7,6 GB |
| `-ncmoe 40` + cache 4400, 0,95, KV q8_0, `-ub 1024` (F2) | 41,6 | 358 | 7,5 GB |
| `-ncmoe 40` + cache 2400 + MTP de 1 token | 37,2 | 208 | 7,7 GB |

- Com 2 sessões simultâneas: F1 faz 26,8 tok/s em cada uma (53,6 no total); F2 faz 23,5.
- **Perfil salvo no launcher** (`settings.json`, backup em `settings.before-qwen4-moecache-20261214-151803.json`): contexto 32768, `-ncmoe 38`, `-dev CUDA0`, KV `q8_0`/`q8_0`, `-fa on`, `--moe-cache-mib 3600`, `--moe-cache-cpu-share 0.95`, `-ub 1024`, sem MTP, 2 sessões.
- **Por que funciona:** os experts que ficam na CPU (~17–19 GB em mmap) não cabem nos ~13 GB livres de RAM, e as faltas vão ao SSD. O cache de experts na VRAM guarda os mais usados, e com a fração 0,95 a CPU calcula a maior parte das faltas sem enviar pesos à GPU.
- **Não compensou:** MTP (ocupa a VRAM do cache e derruba o prompt), fração 0, `-fit` automático, mais camadas fixas na GPU em vez de cache.

## 2. Comparação de motores (mesmo cliente de chat com streaming, 32K de contexto)

| Modelo | Motor | Geração (tok/s) | Prompt (tok/s) | Carga | VRAM |
|---|---|---:|---:|---:|---:|
| Qwen4 IQ4_XS | **llama.cpp b13023 (perfil F1)** | **34,3** (35–36,5 aquecido) | **291** | 59 s | 7,6 GB |
| Qwen4 Compact (.strata) | Strata (motor q4-lite v0.2.26) | 32,3 | 262 | 35 s | 7,2 GB |
| Qwen4 IQ4_XS | PolyStrata v0.2.20-poly.15 | 20,5 | 231 | 50 s | 7,1 GB |
| Inkling 2 Mini GSQ-RCO IQ3_S | **PolyStrata v0.2.20-poly.15** | **35,3** | **516** | 5 s | 7,0 GB |
| Inkling 2 Mini SQ-10 (.strata) | Strata 0.2.33 / motor 0.1.83, 4,2 GB de experts na VRAM | 18,1 | 301 | 43 s | 7,3 GB |
| Inkling 2 Mini SQ-10 (.strata) | Strata 0.2.33, padrão do instalador (2,77 GB) | 13,6 | 220 | 49 s | 6,0 GB |
| Inkling 2 Mini GSQ-RCO IQ3_S | llama.cpp b13023, `-fit` automático | 4,0 | 240 | 45 s | 6,8 GB |

- No chat, o llama.cpp mede menos que no `/completion` (34 contra 42), porque o modelo pensa e o template muda o que é gerado. Entre motores, a comparação justa é a desta tabela.
- **Qwen4:** o llama.cpp com cache de experts vence por pouco o Strata Compact. O Strata é mais estável e já sai rápido na primeira resposta; o PolyStrata com o mesmo GGUF ficou bem atrás (72% de acerto no cache, contra os 15 GB de RAM).
- **Inkling 2:** o PolyStrata é de longe o melhor (93% de acerto no cache de experts). No llama.cpp não cabe o cache de experts, porque o buffer de computação do Inkling pede ~5,2 GB a 32K, e a geração fica em ~4 tok/s.
- O PolyStrata com Inkling precisou do wrapper `~/.local/share/polystrata/strata-poly-wrap`: o servidor do Strata 0.1.83 passa `--draft off`, que o `strata-poly` não aceita (ele usa `--no-draft`).

## 3. O que foi instalado ou baixado

- Motor Strata 0.1.83 CUDA e Control 0.1.83 (Strata 0.2.33), por `strata update`.
- PolyStrata v0.2.20-poly.15 linux-x64-cuda13 em `~/.local/share/polystrata`.
- `~/Models/GGUF/Inkling-2-Mini/Inkling-2-Mini-GSQ-RCO-IQ3_S.gguf` (11,4 GB, SHA-256 conferido).
- Inkling-2-Mini SQ-10 pelo instalador do Strata (`~/.local/share/strata/Strata-data/models/inkling-2-mini`, configuração em `~/.local/share/strata/install/strata-inkling-2-mini-sq-10.json`).

## 4. Inkling 2 no PolyStrata, pronto no launcher

- Pasta do launcher (`strataDir`): `~/.local/share/polystrata/launcher`. Ela contém `serve` e `.venv` (ligações para o Control do Strata 0.1.83), o marcador `polystrata.py` e a configuração `strata-inkling-2-mini-poly.json` (GGUF IQ3_S, 32K, 1 sessão, motor `strata-poly` pelo wrapper).
- No launcher, o item aparece como **inkling-2-mini-poly · PolyStrata**. Como PolyStrata, o launcher não passa `--parallel`, e vale o `parallel: 1` da configuração.
- Validado com o comando do launcher e chave de API: sem chave a API devolve 401; com chave, a resposta saiu correta em português, a 36,9 tok/s, com 7,3 GB de VRAM.
- Backup antes da troca: `settings.before-polystrata-inkling-20261214-165150.json`. A pasta Strata anterior (`~/.local/share/strata/terminal/launcher-qwen4`, com o Qwen4 Compact e o Q2_0) deixou de aparecer na lista. Para voltar a ela, basta escolhê-la em Configurações, porque o launcher lê uma pasta Strata/PolyStrata por vez.
- No PolyStrata, o modelo responde pelo nome `inkling-2-mini-poly` (o "Modelo API" do painel), não por `modelo-local`.

Logs e resultados brutos: `~/.local/state/qwen4-tune/` (llama.cpp) e `~/.local/state/engine-bench/` (motores).

## 5. Combinações salvas no launcher e testes com dois modelos

Como testei: cada papel foi subido como o launcher sobe. O Principal tem o perfil salvo, o decisor `lev-Q4_K_M` roda na CPU com contexto 4096, e cada revisor tem 8192 de contexto e 1 sessão. Medi o Principal com os outros papéis carregados, depois o revisor e, por último, o Principal outra vez. O tg do Principal é a média das rodadas aquecidas (prompt de ~3.500 tokens, 512 gerados). O decisor responde em ~3,4 s por decisão; a primeira chamada leva até 21 s quando a RAM está disputada.

| Combinação | Principal tg / pp (tok/s) | Principal depois do revisor | Revisor tg / pp | Salva |
|---|---|---|---|---|
| Qwen4 sozinho | 34,3 / 291 | — | — | sim |
| Qwen4 + decisor (sem revisor) | 30,7 / 257 | — | — | sim |
| Qwen4 + revisor Qwen2.5-Coder-7B (CPU) | 28,9 / 223 | 23,0 / 101 | 2,4–3,6 / 22 | não |
| Qwen4 + decisor + Coder-7B | 28,0 / 231 | 23,4 / 136 | 2,4 / 23 | não |
| Qwen4 + revisor Inkling 2 (CPU) | 30,4 / 225 | 24,5 / 200 | 3,3 / 16 | não |
| Qwen4 + decisor + revisor Inkling 2 (CPU) | 27,3 / 233 | — | 3,8 / 8 | sim |
| Qwen4 + revisor Qwen3-4B (CPU) | 31,1 / 234 | 24,8 / 177 | 5,3 / 27 | sim |
| Qwen4 (ncmoe 40, cache 1000) + revisor Qwen3-4B (GPU) | 20,3 / 166 | 16,3 / 158 | **72 / 1.888** | sim |
| Inkling 2 sozinho (PolyStrata) | 35,3 / 516 | — | — | sim |
| Inkling 2 + decisor (sem revisor) | **34,1 / 509** | — | — | sim |
| Inkling 2 + revisor Coder-7B (CPU) | 31,8 / 493 | 33,6 / 513 | 3,6 / 24 | não |
| Inkling 2 + decisor + Coder-7B | 32,5 / 493 | 34,0 / 517 | 3,6 / 22 | não |
| Inkling 2 + revisor Qwen4 (CPU) | 30,3 / 453 | 35,6 / 502 | 1,8 / 5 | não |
| Inkling 2 + decisor + revisor Qwen4 (CPU) | 29,2 / 421 | 34,1 / 495 | — | não |
| Inkling 2 + revisor Qwen3-4B (CPU) | 33,1 / 502 | 34,4 / 521 | 5,4 / 41 | sim |
| Inkling 2 (reserva 3,3 GB) + revisor Qwen3-4B (GPU) | 8,0 / 464 | 8,1 / 477 | 76 / 1.626 | não |
| Inkling 2 (reserva 3,3 GB) + revisor Qwen4 (GPU, ncmoe 40) | 8,2 / 460 | 7,8 / 456 | 2,5 / 11 | não |

Conclusões:
- **Os dois modelos grandes juntos não compensam.** O de revisor sempre roda na CPU e fica entre 1,8 e 3,8 tok/s. O prompt anda a 5–16 tok/s, então uma revisão de 4K tokens leva vários minutos. Inkling principal com Qwen4 revisor é o pior caso, porque os ~32 GB do Qwen4 não cabem na RAM. Salvei só a melhor variante ("Qwen4 + revisor Inkling 2 (CPU) + decisor"), marcada como lenta.
- **O decisor custa pouco:** −3,6 tok/s no Qwen4 (RAM) e −1,2 no Inkling. Sem revisor e com decisor, o Inkling fica em 34 tok/s, a melhor combinação com decisor.
- **O melhor revisor menor é o Qwen3-4B.** Na CPU ele é 1,5× a 2× mais rápido que o Coder-7B (5,4 contra 2,4–3,6 tok/s) e pesa menos na RAM.
- Com o Inkling principal, o revisor na CPU quase não atrapalha (33–34 tok/s), porque o PolyStrata já guarda os especialistas na VRAM. Com o Qwen4 principal, o revisor na CPU tira o cache de páginas dos especialistas e o Principal cai para ~24 tok/s logo depois de cada revisão.
- **Qwen4 principal + Inkling 2 revisor na GPU: testei e não cabe.** No llama.cpp b13023, o Inkling sempre reserva um buffer de cálculo enorme na GPU, quase igual em todas as tentativas:

  | Configuração do Inkling | O que aconteceu |
  |---|---|
  | `-ngl 999 -ncmoe 99`, contexto 8192, lote 512 | buffer de 5,2 GB |
  | `-fit on`, lote 512 | buffer de 5,6 GB |
  | sozinho, `-ngl 0`, 8192, lote 512 | sobe, ocupa 5,7 GB |
  | sozinho, `-ngl 8` / `-ngl 16` | sobe, ocupa 6,1 GB |
  | `-ngl 0`, contexto 4096, lote 128 | buffer de 5,4 GB |

  O Qwen4 com todos os especialistas na CPU ocupa no mínimo 2,56 GB (8K, 1 sessão), 2,67 GB (16K, 1 sessão) ou 2,95 GB (32K, 2 sessões). Os dois juntos passam dos 8 GB, e a tentativa real com o Qwen4 em 2,56 GB falhou por falta de memória. Enquanto isso, com `-ncmoe 40` e cache de 1000 MiB, o Qwen4 sozinho fez 21,3 tok/s e prompt a 189. Para usar os dois modelos juntos, o Inkling fica na CPU como revisor ou vai para o PolyStrata como principal.
- Revisor na GPU: com o Qwen4 funciona (revisor a 72 tok/s, Principal a 20 tok/s com `-ncmoe 40` e cache de 1000 MiB). Com o perfil normal (cache de 3600 MiB) falta VRAM e o revisor não sobe. Com o Inkling, reservar VRAM para o revisor derruba o PolyStrata para 8 tok/s, então não vale a pena.

Combinações salvas em `settings.json` (backups `settings.before-combos-unicos-*.json` e `settings.before-combos-multi-*.json`):
1. Qwen4 sozinho (llama.cpp, cache de especialistas)
2. Inkling 2 sozinho (PolyStrata)
3. Qwen4 + decisor
4. Inkling 2 + decisor (PolyStrata)
5. Inkling 2 + revisor Qwen3-4B (CPU)
6. Qwen4 + revisor Qwen3-4B (CPU)
7. Qwen4 + revisor Qwen3-4B (GPU): o perfil do Qwen4 passa a usar `-ncmoe 40` e cache de 1000 MiB. O launcher avisa que vai substituir o perfil; para voltar aos 42 tok/s, aplique de novo a "Qwen4 sozinho".
8. Qwen4 + revisor Inkling 2 (CPU) + decisor: lenta, para revisões curtas.

A antiga "3 modelos" ficou como estava. Os revisores das combinações novas usam o motor CUDA b13023 (`family: cuda`), porque o b11514-cpu pode não reconhecer o Inkling 2. Logs: `~/.local/state/combo-bench/` e `~/.local/state/combo-run{1,2,3}.out`; script `~/.local/state/combo_bench.sh`.

## 6. "3 modelos" otimizada (Qwen4 + decisor lev + revisor Qwen2.5-Coder-7B)

A combinação "3 modelos" já existia no launcher quando comecei: tinha sido salva pela interface em 14/12. Testei-a como estava e depois em variantes, sempre com os três papéis carregados.

| Variante | Principal tg / pp | Principal depois da revisão | Revisor tg / pp |
|---|---|---|---|
| Como estava (ncmoe 38, KV f16, revisor na CPU pelo motor b11514-cpu) | 16,8 / 139 | 17,6 / 136 | 3,6 / 15 |
| Principal ajustado (perfil do Qwen4 sozinho) + revisor na CPU | 28,0 / 231 | 23,4 / 136 | 2,4 / 23 |
| **Qwen4 ncmoe 40, KV q8_0, -ub 512, sem cache + Coder-7B na GPU com KV q8_0** | **14,4 / 130** | **16,0 / 118** | **58 / 1.588** |
| Igual, com KV do Coder em f16, ou com o Qwen4 usando 300–600 MiB de cache | o revisor não sobe (falta VRAM) | | |
| Qwen4 com cache de 1500 + Coder com 18 camadas na GPU | o principal trava na primeira resposta (VRAM em 7,7 GB) | | |

**Escolhida: Coder-7B na GPU.** Exemplo de uma rodada completa do conjunto: prompt de 3.500 tokens, resposta de 512 e revisão de 4.000 tokens.

| Variante | Tempo total | Só a revisão |
|---|---|---|
| Coder-7B na GPU | ~1 min | ~7 s |
| Principal ajustado + revisor na CPU | ~5 min | mais de 4 min |

Na escolhida, o principal fica na mesma velocidade da versão antiga, e o revisor é 16 vezes mais rápido.

O que foi salvo:
- A combinação **"Qwen4 + revisor Qwen2.5-Coder-7B (GPU) + decisor lev"** (salva primeiro como "3 modelos (otimizada)" e depois renomeada):
  - Principal: `-ncmoe 40`, KV q8_0, `-fa on`, `-ub 512`, sem cache de especialistas, 32K, 2 sessões.
  - Decisor: lev na CPU, 4096 de contexto.
  - Revisor: Coder-7B em CUDA0, 8192 de contexto, ajuste automático desligado.
- Um perfil `cuda` para o Qwen2.5-Coder-7B (KV q8_0, `-fa on`, 8192), porque o launcher tira esses parâmetros do revisor do perfil do modelo. Conferi com o `reviewer.js` do próprio launcher: ele gera `-c 8192 -fit off -dev CUDA0 -ngl 999 -ctk q8_0 -ctv q8_0 -fa on`.
- A "3 modelos" antiga foi excluída, a pedido. Backup em `settings.before-3modelos-otimizada-20261215-095012.json`.

Ao aplicar essa combinação, o perfil do Qwen4 é substituído. Para voltar aos 42 tok/s, aplique de novo a "Qwen4 sozinho". Não testei a aplicação pela interface: o launcher roda uma checagem de memória antes de subir o revisor e pode querer mandá-lo para a CPU se medir pouca VRAM livre.

## 7. Qwen4 Unsloth com LoRA (perfil "1 sessão MTP e LoRA"): de 8K para 128K

Esse perfil sempre teve 8.192 de contexto, desde a criação (veja a tabela do `BENCHMARK-MODELOS-pt-BR.md`). Como o launcher estava com Sessões = 2, cada sessão ficava com só 4.096 tokens. O perfil de 2 sessões, por sua vez, está certo: o log mostra `n_slots = 2, n_ctx_slot = 16384`.

Testei com os argumentos que o próprio launcher gera (`core.argsForModel`), sempre com o LoRA Multilingual-Fix carregado e 1 sessão. Prompt de ~3.500 tokens, 512 gerados, média das rodadas aquecidas.

| Variante | tg / pp (tok/s) | VRAM |
|---|---|---|
| Perfil antigo (ncmoe 36, KV f16, MTP 2), só subindo para 32K | 22,9 / 180 | 7,2 GB |
| 32K, ncmoe 38, KV q8_0, cache 3600, `-ub 1024`, sem MTP | **27,9 / 273** | 7,4 GB |
| 32K com MTP (1 ou 2 tokens), ncmoe 40, cache 2400 | faltou VRAM na 1ª resposta | 7,7 GB |
| 32K com MTP 1, ncmoe 40, cache 1600 | 15,9 / 160 | 6,9 GB |
| 64K, KV q8_0, cache 3300, `-ub 1024` | faltou VRAM na 1ª resposta | 7,8 GB |
| 64K, KV q8_0, cache 2900, `-ub 1024` | 24,6 / 256 | 7,4 GB |
| 64K, KV q8_0, cache 3200, `-ub 512` | 26,8 / 193 | 7,5 GB |
| 128K, KV q8_0 (2700 com `-ub 1024`; 2300 com `-ub 512`) | 23,3 / 176 (`-ub 512`); com `-ub 1024`, o buffer de cálculo pede 952 MB | 7,7 GB |
| **128K, KV q4_0, cache 2700, `-ub 512`** | **25,4 / 184** | 7,4 GB |
| 128K, KV q4_0, cache 3100, `-ub 512` | 25,8 / 191 | 7,8 GB (pouca folga) |

Conclusões:
- No Qwen4, poucas camadas guardam cache KV, então aumentar o contexto custa pouca VRAM. O que mais pesa é o buffer de cálculo do `-ub`. Com `-ub 512` e KV em q4_0, 128K ficam só ~9% mais lentos que 32K.
- Com LoRA e cache de especialistas, o MTP não compensa: falta VRAM ou a velocidade cai para 16 tok/s.
- Sozinho, o LoRA custa ~18% de velocidade (27,9 contra 34,3 tok/s do perfil sem LoRA no mesmo teste).

O que foi salvo (backup em `settings.before-lora-128k-*.json`):
- **Perfil do LoRA:** 128K, `-ncmoe 38`, KV q4_0, `-fa on`, `-ub 512`, `--moe-cache-mib 2700`, `--moe-cache-cpu-share 0.95`, MTP desligado, LoRA mantido.
- **Sessões = 1 no launcher:** configuração global, porque o LoRA está selecionado. Ao voltar para o perfil "2 sessões 16K" ou para as combinações com o Qwen4 de principal, ponha Sessões = 2.
- **Combinação "Qwen4 LoRA sozinho (1 sessão, 128K)":** com a medição.

O KV em q4_0 pode perder um pouco de precisão em textos longos. Se notar diferença, a alternativa testada é 64K com KV q8_0, cache 3200 e `-ub 512` (26,8 tok/s).

## 8. Qwen4 de 2 sessões: de 2×16K para 2×64K

Testes com `--parallel 2`, argumentos gerados pelo launcher. A velocidade está em tok/s, geração / leitura do prompt:

| Variante | Uma conversa | Duas simultâneas (cada, soma) | Pico de VRAM |
|---|---|---|---|
| 2×16K, KV q8_0, `-ub 1024`, cache 3600 (anterior) | 33,9 / 267 | 21,0 + 20,9 = 42 | 7,5 GB |
| 2×32K, KV q8_0, `-ub 1024`, cache 2900 | 31,9 / 252 | 20,3 + 20,6 = 41 | 7,35 GB |
| 2×32K, KV q8_0, `-ub 512`, cache 3200 | 32,9 / 194 | — | 7,6 GB |
| **2×64K, KV q4_0, `-ub 512`, cache 3100 (salvo)** | **31,6 / 189** | **18,2 + 17,9 = 36** | 7,76 GB |
| 2×64K, KV q4_0, `-ub 512`, cache 2700 | 31,5 / 184 | — | 7,36 GB |
| 2×64K, KV q8_0, `-ub 512`, cache 2300 | 30,5–32,1 / 175–182 | 15,4 + 17,0 = 32 | 7,76 GB |

Com KV q8_0 em 2×64K, um prompt de 52.067 tokens foi lido a 414 tok/s e gerou a 24,2 tok/s. A VRAM ficou estável em 7.784 MiB, sem falta de memória.

O que foi salvo (backup em `settings.before-qwen4-2x64k-*.json`), escolhido pelo usuário:
- **Perfil "2-sessoes-16K":** contexto total 131072, ou seja, 64K por sessão. Também `-ncmoe 38`, KV q4_0, `-fa on`, `-ub 512`, `--moe-cache-mib 3100`, `--moe-cache-cpu-share 0.95` e `-no-kvu`. O nome do arquivo continua com "16K", mas quem manda é o perfil.
- **Combinação "Qwen4 sozinho (2 sessões × 64K, cache de especialistas)":** com as medições acima.
- **Sessões:** continua em 1 (global). Ao usar este perfil, ponha Sessões = 2. Com 1, a única conversa fica com os 128K.
- **Combinações que não mudaram:** "Qwen4 + decisor", "Qwen4 + revisor Qwen3-4B (CPU)" e "Qwen4 + revisor Inkling 2 (CPU) + decisor" ainda guardam o ajuste 2×16K. Aplicar uma delas devolve o perfil ao 2×16K, e o launcher avisa do conflito.

## 9. Ajuste fino do 2×64K e combinações com o Qwen4 atualizadas

Partindo do 2×64K salvo (KV q4_0, `-ub 512`, cache 3100, `-ncmoe 38`), testei uma mudança de cada vez com `--parallel 2` e uma conversa. Velocidade em tok/s, geração / leitura do prompt:

| Variante | tg / pp | Pico de VRAM |
|---|---|---|
| Base (`-ub 512`) | 33,1 / 186 | 7,76 GB |
| **`-ub 768`, cache 3100 (salvo)** | **32,5 / 230** | 7,74 GB |
| `-ub 768`, cache 2800 | 30,8 / 230 | 7,44 GB |
| `-ncmoe 37`, cache 2700 | 32,5 / 191 | 7,77 GB |
| `-ncmoe 39`, cache 3500 | 31,4 / 185 | 7,74 GB |
| fração do cache 0,90 | 33,8 / 186 | 7,76 GB |
| fração do cache 1,0 | 22,8 / 215 | 7,76 GB |
| 3 threads (`-t 3`) | 33,4 / 192 | 7,76 GB |
| `-b 1024` | 33,6 / 188 | 7,76 GB |

Diferenças de ±1 tok/s na geração são ruído entre rodadas. Só o `-ub 768` muda algo de verdade: lê o prompt 24% mais rápido. A fração 1,0 derruba a geração em 30%.

Confirmação do `-ub 768`:
- Uma conversa: 31,0 / 213.
- Duas simultâneas: 17,4 + 19,8 = 37 tok/s.
- Prompt de 52.067 tokens: leitura a 519 tok/s (contra 414 com `-ub 512`) e geração a 23,5 tok/s. VRAM estável em 7.760 MiB.

O que foi salvo (backups em `settings.before-qwen4-ub768-*.json` e `settings.before-combos-2x64k-*.json`):
- **Perfil "2-sessoes-16K":** `-ub 768`, o resto igual à seção 8.
- **Combinações com o Qwen4 em 2×64K:** as medições abaixo foram feitas com o principal no ajuste novo.

| Combinação | Principal (tg / pp) | Principal logo depois do revisor | Revisor / decisor |
|---|---|---|---|
| Qwen4 sozinho | 32,5 / 230 | — | — |
| Qwen4 + decisor | 30,7 / 226 | — | decisor ~3,4 s |
| Qwen4 + revisor Qwen3-4B (CPU) | 30,4 / 224 | 19,0 / 151 | 5,4 / 25 |
| Qwen4 + revisor Inkling 2 (CPU) + decisor | 25,6 / 201 | 27,5 / 195 | 3,8 / 9; decisor ~3,4 s |

Combinações que ficaram de fora:
- **Revisor na GPU:** "Qwen4 + revisor Qwen3-4B (GPU)" e "Qwen4 + revisor Qwen2.5-Coder-7B (GPU) + decisor lev" continuam em 32K, porque precisam da VRAM para o revisor.
- **LoRA:** continua em 1 sessão de 128K.

Todas as combinações com o Qwen4 em 2×64K pedem Sessões = 2 no launcher.

As 10 combinações foram exportadas no formato de importação do launcher (`llama-launcher-combinacoes`, versão 1) em [combinacoes.json](combinacoes.json).

## 10. Qwen Coder como principal com o Inkling 2 de revisor (2026-12-17)

Pedido do usuário: não havia nenhuma combinação com um Qwen Coder como principal e o Inkling 2 como revisor.

O Qwen3-Coder-30B-A3B **Q4_K_M não existe mais no PC**. O perfil Vulkan dele ficou órfão. Por isso os testes usaram o **Q2_K** (11,3 GB, de tensorblock/Qwen_Qwen3-Coder-30B-A3B-Instruct-GGUF) no llama.cpp b13023 CUDA, com 1 sessão.

**Qwen3-Coder-30B Q2_K sozinho (geração / leitura do prompt, tok/s):**

| Variante | Resultado | VRAM |
|---|---|---|
| 32K, q8, ajuste automático (`-fit`) | 25,3 / 441 | 6,8 GB |
| 32K, q8, `-ncmoe 24` | 28,9 / 499 | 7,6 GB |
| 32K, q8, `-ncmoe 24`, `-ub 768` | 27,3 / 598 | — |
| 32K, q8, `-ncmoe 20` ou `23` | não cabe | — |
| 32K, q8, `-ncmoe 26` com cache de especialistas de 700 MiB | não cabe | — |
| 64K, q8, ajuste automático | 21,5 / 378 | — |
| 64K, q8, `-ncmoe 28` ou `30` | não cabe | — |
| 64K, q4_0, `-ncmoe 24` | 28,3 / 497 | 7,7 GB |
| **64K, q4_0, `-ncmoe 25`, `-ub 768` (escolhido)** | **27,7 / 575** | 7,6 GB |

**Combinações com o revisor Inkling 2 na CPU (8K).** Os números vêm dos argumentos exatos que o launcher gera:

| Combinação | Principal com o revisor carregado | Principal depois do revisor | Revisor |
|---|---|---|---|
| **Qwen3-Coder-30B + revisor Inkling 2 (CPU)** | 27,3 / 551 | 27,1 / 417 | 3,8 / 10 |
| **Qwen2.5-Coder-7B + revisor Inkling 2 (CPU)**: Coder inteiro na GPU, 32K q8, 5,4 GB | 58,5 / 1582 | 59,2 / 1624 | 3,9 / 15 |

- O principal não perde velocidade com o revisor, porque o revisor fica na CPU.
- O revisor Inkling na CPU é lento: só serve para revisões curtas, como já tinha mostrado a combinação com o Qwen4.
- O swap chega a 2–3,6 GB enquanto o revisor trabalha.

As duas combinações foram salvas, o que dá 12 no total. O Coder-30B ganhou perfil cuda (64K, q4_0, ncmoe 25, ub 768). O perfil cuda do Coder-7B (8K) só muda quando a combinação dele for aplicada. A combinação "Qwen4 + revisor Coder-7B" usa o contexto 8K do próprio revisor.

Backup: `settings.before-combos-coder-inkling-20261215-223241.json` (data do relógio do remoto). As exportações de combinações e perfis desta pasta foram refeitas.

## 11. Motores llama.cpp b13435 (2026-12-18)

A atualização foi autorizada pelo usuário. Os 4 pacotes oficiais da release foram conferidos por SHA-256 e instalados em pastas novas; nenhuma pasta antiga foi apagada. O teste A/B usou os argumentos que o launcher gera para os perfis reais (tok/s de geração / leitura do prompt).

| Motor | Teste | Antes | b13435 | Ficou |
|---|---|---|---|---|
| CUDA | Qwen4 LoRA 128K | 23,7 / 185 (b13023) | 25,2 / 183 | **b13023**, porque o 2×64K não sobe na b13435 |
| CUDA | Qwen4 2×64K (cache 3100, ub 768) | 31,2 / 243 (b13023) | **falta VRAM** (`CUDA error: out of memory`, 7,79 GB) | |
| CUDA | Qwen4 2×64K com cache 2800 | — | 31,8 / 240 | opção: trocar o perfil e as combinações para cache 2800 e usar a b13435 |
| Vulkan | Jan-Nano 8K | 52,8 / 968 (b13002) | 52,9 / 1140 | b13435 instalada, sem uso configurado |
| CPU | decisor lev | 3393 ms (b11514) | 3318 ms | **b13435** (revisor e decisor) |
| CPU | Inkling 2 / Qwen3-4B como revisor | ~3,8 / ~5,4 | 4,0 / 6,7 | **b13435** |

As pastas novas são `cuda-engine/llama-b13435`, `engines/b13435-vulkan` e `engines/b13435-cpu`. Backup feito antes da troca: `settings.before-motores-b13435-20261215-232025.json`.

### 11.1 Segundo teste do CUDA b13435 (todas as combinações CUDA, com teste de carga)

| Combinação | b13023 | b13435 | Teste de carga na b13435 |
|---|---|---|---|
| Qwen4 2×64K (cache 3100 na b13023, 2800 na b13435) | 31,9 / 222 | 29,0 / 206 | ok: 2 sessões de 14K ao mesmo tempo |
| Qwen4 LoRA 128K | 24,4 / 181 | 25,9 / 161 | ok: prompt de 24K |
| Qwen3-Coder-30B 64K | 28,0 / 582 | 27,7 / 581 | ok: prompt de 30K |
| Qwen2.5-Coder-7B 32K | 59,5 / 1601 | 59,8 / 1585 | ok: prompt de 30K |
| Qwen4 + revisor na GPU (Qwen3-4B ou Coder-7B) | falta VRAM nos dois motores | falta VRAM nos dois motores | inconclusivo: no teste, o principal subiu antes e ocupou a GPU |

**Decisão:** o CUDA continua na **b13023**, porque a b13435 não foi melhor. O 2×64K, perfil mais usado, perdeu cerca de 9% de geração e ainda exige cache menor; os demais empataram. A b13435 fica instalada em `cuda-engine/llama-b13435` para um teste futuro.

## 12. Revisor na GPU com 12K (opção A, 2026-12-18)

Antes, a combinação **Qwen4 + revisor Qwen3-4B (GPU)** não subia o revisor. O launcher avisava: "Não cabe: VRAM de NVIDIA GeForce RTX 2070: pede 3,8 GB, há 3,7 GB livres".

VRAM medida com cada servidor sozinho:

| Servidor | Contexto | VRAM |
|---|---|---|
| Qwen4 (principal) | 32K / 24K / 16K | 3978 / 3872 / 3766 MiB |
| Revisor Qwen3-4B, cache f16 | 6K / 8K / 12K | 3448 / 3738 / 4318 MiB |
| Revisor Qwen3-4B, cache q8_0 | 12K | 3524 MiB |

O usuário escolheu a opção A: Qwen4 com 32K e revisor com 12K e cache q8_0. A alteração foi feita pela interface:
- perfil do Qwen3-4B no CUDA b13023 com `-ctk q8_0 -ctv q8_0 -fa on`;
- contexto do revisor na combinação de 8192 para 12288, salvo com o mesmo nome (as medições e o uso ficaram).

Resultado do "Iniciar tudo":
- Os dois subiram e ocupam 7494 MiB; sobram 306 MiB.
- Revisor: 100,5 tok/s em pedido curto; com prompt de 11K, 55 tok/s, leitura 1860 tok/s e pico de 7500 MiB.
- Principal: 23–30 tok/s em pedido curto depois do primeiro pedido (o primeiro foi lento, 6,7 tok/s). Com prompt de 18K, 10,7 tok/s e leitura 243 tok/s, com pico de 7618 MiB; nenhum servidor caiu.

Backup antes da mudança: `settings.before-opcaoA-revisor12k-q8-20261216-080127.json` (data do relógio do remoto).
