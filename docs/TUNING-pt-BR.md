# Ajustes de modelos: o que já foi medido

Este guia reúne ajustes de motor e parâmetros medidos em três máquinas reais e um resumo de uma referência externa. O Assistente do launcher consulta este texto.

- **Medido aqui:** números de testes feitos com o launcher nas máquinas descritas. Valem para máquinas parecidas.
- **Referência externa:** números de um vídeo, em placas NVIDIA. Ninguém os conferiu nestas máquinas.

Use o **Ajuste automático** (autotuning) do launcher para chegar ao seu número; os valores daqui são o ponto de partida.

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
- **Strata:** não roda na RX 6600 (gfx1032); o pacote RDNA2 só atende gfx1030 e gfx1031.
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

- **1 sessão:** UD-IQ4_XS, contexto 8K, `-ncmoe 36`, MTP de 2 tokens. Melhor variante: com LoRA Multilingual-Fix e MTP, 15/27 na Hanói e 286,9 s para 15 chamadas.
- **2 sessões de 16K:** `-ncmoe 38`, **sem MTP**. Com duas sessões, o MTP ocupa ~2,2 GB a mais de VRAM e ora ajuda, ora atrasa.
- **Strata nesta placa:** UD-Q4_K_XL a 4,70 tok/s, contra 6,97 no llama.cpp Vulkan.
- Antes do b13023, o IQ4_XS no Vulkan b13002 com `-ncmoe 32` e sem MTP dava só 4,6 tok/s.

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

## Regras que se repetiram

- **MoE em GPU de 6–8 GB:** passe especialistas para a CPU (`-ncmoe`) até a VRAM dedicada parar de transbordar. Transbordar para a memória compartilhada custa mais que rodar na CPU.
- **MTP:** use rascunho de **2 tokens** como ponto de partida. 3 ou mais só ajuda com CPU forte. Desligue com 2 ou mais sessões em 8 GB.
- **Cache q8_0 (KV em 8 bits):** aumenta o contexto que cabe, mas no llama.cpp não acelerou a geração nestas máquinas.
- **Motor novo para modelo novo:** confira a versão mínima do llama.cpp antes de culpar o perfil.
- **Decisor e revisor:** rodam bem na CPU (Lev, Kev-4B, Qwen2.5-Coder 7B) e deixam a GPU para o principal.

## Referência externa: vídeo da Cognix sobre o Qwen4 35B

Fonte: "6 GPUs BARATAS que AGORA rodam o Qwen 4 35B com 400K de contexto!", canal Cognix (youtube.com/watch?v=hlvFaBwgR6c). Placas NVIDIA, Qwen4 35B A3B em 4 bits da Unsloth.

- **Strata contra llama.cpp:** no vídeo, o Strata foi 1,3–2,3× mais rápido em todas as placas e faz offload do KV cache antigo para a RAM, chegando a 512K de contexto em 8 GB. **Nestas máquinas o resultado foi o oposto** (ver RTX 3060 e RTX 2070 acima), e na RX 6600 o Strata nem roda.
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
