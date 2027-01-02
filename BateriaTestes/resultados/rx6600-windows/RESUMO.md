# Resumo: RX 6600 (Windows, Strata 0.2.20 e llama.cpp Vulkan b13002)

> **Atualização de 19/12/2026:** o Gemma 4 26B e o Qwen3-Coder 30B foram removidos desta máquina depois dos testes. O Gemma corta o raciocínio no Strata e só tem ~16K de contexto útil no Vulkan; o Qwen3-Coder é lento e fraco na v2 longa. Os resultados deles continuam abaixo como referência. O Gemma 4 E4B fica, como revisor dos conjuntos. Na RX 6600 ficam: **Tiel Coder** (código), **Qwen4** (o mais preciso), **Qwen3.6** e **Ornith** (uso geral), **LFM2.5**, **Inkling 2** e **Gemma 4 E4B**.

As velocidades são de geração com o modelo já aquecido, sem contar as duas primeiras respostas. O "texto longo" tem ~7K tokens. A RAM livre foi medida antes de carregar e com o modelo carregado: sem nada carregado, ficam ~24 GB livres.

## Principal sozinho, com a configuração final

A configuração final usa 8 threads (10 no Inkling), janela 6, `--vram-reserve-mib 256`, `--vram-pool` e `STRATA_WDDM_MARGIN_MIB=256`.

| Modelo | Arquivo | Geração | Leitura do prompt | Nota equilibrada √(g×l) | Contexto aplicado (nativo) |
|---|---|---|---|---|---|
| Tiel Coder 35B-A3B | UD-Q3_K_XL | 49–57 tok/s | ~710 tok/s | 186–202 | 256K (256K) |
| Qwen3.6 35B-A3B | UD-Q4_K_M | 45–51 | ~655 | 171–178 | 256K (256K) |
| Ornith 1.5 35B-A3B | APEX-MTP I-Compact | 43–45 | ~686 | 173–176 | 256K (256K) |
| LFM2.5-24B-A2B | UD-Q4_K_XL | 30–32 | ~975 | 169–178 | 128K (128K) |
| Qwen4 35B-A3B | IQ4_XS | 37–43 | ~610 | 151–163 | 512K (1M) |
| Gemma 4 26B-A4B | QAT q4_0 | 29–30 | ~612 | 134–136 | 256K (256K) |
| Inkling 2 Mini | UD-Q4_K_M | 26–27 | ~383 | 100–102 | 512K (1M) |
| Qwen3-Coder 30B-A3B (llama.cpp) | Q4_K_M | 15–18 | 47–87 | — | 32K (removido) |

- **Contexto:** os 7 modelos carregaram com 128K, 256K, 512K e 1M, e a velocidade não mudou entre esses tamanhos. Só que, de 512K para 1M, a RAM ocupada ficou a mesma: o Strata só reserva o cache de contexto conforme ele é usado. Por isso, o teste prova que o modelo carrega, não que aguenta o contexto cheio. Ficou valendo o contexto nativo de cada modelo, com teto de 512K.
- **Strata contra llama.cpp, mesma pergunta:**

| Modelo | Strata | llama.cpp |
|---|---|---|
| Qwen4 | 30 tok/s | 17 |
| Inkling | 25 | 7 |
| Tiel | 42–55 | 17 |
| Ornith | 42–48 | 21 |
| LFM2.5 | 32–37 | 24 |

## Otimizações testadas no Strata (128K)

| Ajuste | Resultado |
|---|---|
| `--vram-pool` | ✅ É o único ganho real em todos os modelos: o texto longo passa a ser lido mais rápido (Inkling de 50 para 30 s, Qwen4 de 25 para 20 s, Tiel de 20 para 16 s) e a geração continua igual |
| `--kv q8_0` | Pior no Qwen4 (24–30 contra 29–37 tok/s). Neutro nos outros. A Gemma 4 nem carrega |
| Janela 4 ou 8 em vez de 6 | Neutro, ou um pouco pior. A janela 6 deixa o Qwen3.6 mais estável |
| `--expert-profile` (grava e lê) | Dentro do ruído |
| `--ram-experts-mib -1` | Dentro do ruído |
| `--draft-head-q4` com `--draft-vocab-file` | Neutro no Qwen4. No Tiel, não carrega |
| 12 threads | Pior: 13 tok/s |
| `--no-draft` | Pior: 16 tok/s |

## Conjuntos com a configuração final

O decisor é o Kev-4B Q8_0 e o revisor é o gemma-4-E4B Q4_K_M. Os dois rodam na CPU, pelo llama.cpp, com 4 threads.

| Principal (Strata) | Sozinho | Com decisor | Com revisor e decisor | RAM livre no trio |
|---|---|---|---|---|
| Tiel Coder | 42–57 tok/s | 38–46 | 34–51 | 7,7 GB |
| Qwen3.6 | 46–51 | 44–50 | 15–26 (oscila) | 7,3 GB |
| Ornith 1.5 | 34–38 | 39–42 | 32–36 | 8,1 GB |
| Qwen4 | 29–37 | 30–35 | 24–30 | 7,3 GB |
| LFM2.5 | 27–30 | 26–29 | 26–30 | 9,2 GB |
| Gemma 4 26B | 26–30 | 25–30 | 24–26 | 6,7 GB  (removido) |
| Inkling 2 | 25–26 | 25–26 | 24–25 | 8,1 GB |
| Qwen3-Coder 32K (llama.cpp) | 15–18 | 16 | 16 | 6,6 GB  (removido) |

- O decisor responde em 85–117 ms, e o revisor gera 10,3–11,6 tok/s.
- **O decisor na GPU** derruba o Strata para 2,7 tok/s: ele precisa ficar na CPU.
- **Sessões em paralelo** (`--parallel 2` ou `3`) somam só 10–11 tok/s, contra 30–55 com uma sessão. Não vale a pena.
- **Dois Strata ao mesmo tempo** não cabem nos 8 GB.

## Qwen3-Coder 30B-A3B Q4_K_M no llama.cpp Vulkan

A configuração é `-ncmoe 32`, KV q4_0, `-b/-ub 2048` e `-fit off`. Com lote 2048, a leitura do prompt em 32K subiu de 24 para 47 tok/s.

| Contexto | Geração | Leitura do prompt | RAM livre carregado |
|---|---|---|---|
| 8K | 17–18 tok/s | 87 tok/s | 16,4 GB |
| 32K | 15–16 | 47 | 15,7 GB |
| 128K | 15 | 41 | 13,7 GB |
| 256K | 12–15 | 36 | 10,5 GB |

## Qualidade (bateria v1 e v2)

Baterias sem modificação da branch `testes`. Os limites seguem o [LIMITES.md](../../LIMITES.md): corte em 9 tok/s, 180 s por pergunta na v1 e na v2 curta, e 300 s na v2 longa. Tiel, Qwen3.6 e Ornith rodaram antes desses limites, mas nenhuma pergunta deles passou de 125 s. O Strata não tem `/props`, então as baterias falaram com ele por uma ponte local (`ajustes/scripts/props-proxy.js`).

| Modelo | Motor | Geração | v1 | v2 curta | v2 longa* | Veredito |
|---|---|---|---|---|---|---|
| Qwen4 35B-A3B IQ4_XS | Strata 512K | 31–43 tok/s | 14/16 | 12/12 | **24/24** | ✅ Mais preciso |
| Tiel Coder 35B-A3B | Strata 256K | 42–57 | 15/16 | 12/12 | 23/24 | ✅ Mais rápido; bom para código |
| Qwen3.6 35B-A3B | Strata 256K | 45–51 | 15/16 | 12/12 | 23/24 | ✅ |
| Ornith 1.5 35B-A3B | Strata 256K | 43–45 | 15/16 | 12/12 | 23/24 | ✅ |
| Inkling 2 Mini | Strata 512K | 25–27 | 15/16 | 11/12 | 23/24 | ✅ |
| LFM2.5-24B-A2B | Strata 128K | 30–35 | 14/16 | 11/12 | 23/24 | ✅ |
| Agent-Venus 35B-A3B IQ4_XS | Strata 40K | 25–28 | 16/16 | 12/12 | 23/24 | ✅ Sem ganho sobre o Qwen4 |
| Gemma 4 E4B Q4_K_M | llama.cpp Vulkan 32K, `-ngl 99` | 43 | 15/16 | 12/12 | 19/24 | ✅ Bom para respostas rápidas e como revisor; não acha a informação em 16K e 24K |
| Gemma 4 26B-A4B QAT | llama.cpp Vulkan 32K | 19 | 15/16 | 12/12 | 20/24 | ⚠️ 3 perguntas passaram de 300 s, e a de 24K derrubou o driver (`device lost`) |
| Qwen3-Coder 30B-A3B Q4_K_M | llama.cpp Vulkan 32K | 15–17 | 11/16 | 11/12 | 15/24 | ⚠️ Fraco na longa; leituras de 16K e 24K passaram de 300 s |
| Gemma 4 26B-A4B QAT | Strata 256K | 36 | 7/16 | 6/12 | abortada | ❌ O Strata corta o raciocínio, com respostas cortadas em 437–448 tokens |
| Gemma 4 26B-A4B QAT, `reasoning_effort` low | Strata 256K | 36 | — | 5/12 | 9/24 (16 cortadas) | ❌ Limitar o raciocínio não resolveu |

*Sem os 3 itens de avaliação manual.

- **Strata poly.16 contra poly.15 (Inkling):** 25,6 contra 25,7 tok/s, com 16/16, 11/12 e 23/24. Ficou igual, porque os ganhos da poly.16 são em CUDA e Metal. A RX 6600 continua na poly.15.
- **Gemma 26B no Vulkan com `-ub 512` e KV q8_0** (pasta `gemma26b-contexto/`): carrega com 32K e com 64K (15,9 GB livres), gera a 19 tok/s e o driver não cai mais. A leitura de 16K passa (~207 s), mas a de 24K ainda leva mais de 300 s. Na prática, o contexto útil dele fica em ~16K.

## Segunda rodada e contexto cheio (25/12/2026)

PolyStrata 0.2.20-poly.15, com a mesma configuração final. Docker fechado e os outros programas também; antes de carregar havia de 20 a 21 GB de RAM livre.

**Qwen4 IQ4_XS, segunda rodada:** v1 14/16, v2 curta 12/12 e v2 longa 24/24, iguais às de 19/12. As duas falhas da v1 são do corretor nas duas rodadas: as respostas do `mat-problema` (com a conta mostrada) e a grafia em português estão certas. Lida uma a uma, a v1 dá 16/16. A geração teve mediana de 32,7 tok/s (27 a 40), e a RAM livre caiu até 3,1 GB. Arquivos com o sufixo `-rodada2`.

**Contexto com 3 códigos** (cerca de 90% da janela, uma rodada por janela, pasta `contexto-3codigos/`):

| Modelo | Janela | Códigos | Leitura | Até o 1º token | Geração com a janela cheia | Menor RAM livre |
|---|---|---|---|---|---|---|
| Qwen4 IQ4_XS | 32K | 3/3 | 730 tok/s | 40 s | 25,1 tok/s | 4,3 GB |
| Qwen4 IQ4_XS | 64K | 3/3 | 794 | 73 s | 28,8 | 3,1 GB |
| Qwen4 IQ4_XS | 128K | 3/3 | 772 | 152 s | 24,0 | 3,0 GB |
| Ornith I-Compact | 32K | 3/3 | 543 | 53 s | 30,8 | 8,0 GB |
| Ornith I-Compact | 64K | 3/3 | 381 | 151 s | 24,0 | 7,2 GB |
| Ornith I-Compact | 128K | 3/3 | 233 | 502 s | 16,9 | 5,4 GB |
| Tiel Coder UD-Q3_K_XL | 32K | 3/3 | 573 | 50 s | 29,1 | 8,4 GB |
| Tiel Coder UD-Q3_K_XL | 64K | 3/3 | 396 | 146 s | 23,2 | 7,5 GB |
| Tiel Coder UD-Q3_K_XL | 128K | 3/3 | 238 | 492 s | 14,3 | 5,8 GB |

- Em prompt curto, o Tiel e o Ornith geram a 45 a 46 tok/s, e o Qwen4, a 28. Em documento longo, o Qwen4 é o melhor: a leitura quase não cai até 128K.
- A RAM livre ao longo dos testes está em `medicoes/10-memoria-qwen4-rodada2.csv` e `medicoes/11-memoria-contexto-3codigos.csv`.

## Mistral 5 Nano e Cascade 3 (25 e 26/12/2026)

Docker, WSL e os outros programas fechados; cerca de 22,5 GB de RAM livre antes de carregar.

- **Mistral 5 Nano** (NemoChonk Nano 95B-A7B, UD-IQ2_XXS): PolyStrata 0.2.20-poly.18, KV q8_0, 6 threads. 5 testes novos: **8/10**, a 21 a 25 tok/s.
- **Cascade 3** (Nemotron-Labs-Cascade-3-30B-A3B, Q4_K_M): llama.cpp b13468 Vulkan. 5 testes novos: **2/10**, com 7 respostas acima de 900 s, a 17 a 18 tok/s. Com o raciocínio limitado a 10.000 tokens, errou as 3 que rodaram. **Não aprovado nesta placa.**

Na mesma placa, com o PolyStrata 0.2.20-poly.15: Qwen4 IQ4_XS **9/10**, Tiel UD-Q3_K_XL 5/10 e Ornith I-Compact 1/10. Os níveis de pensamento do Qwen4 estão em [qwen4-niveis](qwen4-niveis/README.md). O Inkling 2 UD-Q4_K_M fez 6/10; os níveis dele, do Tiel e do Mistral 5 Nano estão em [tiel-inkling-nano-niveis](tiel-inkling-nano-niveis/README.md). O Ternary Bonsai PTQ1_0 fez 6/10 e o gpt-oss-20b, 4/10, no nível padrão; os níveis dos dois estão em [gpt-oss-bonsai-niveis](gpt-oss-bonsai-niveis/README.md). O Qwen4 Fable-5 fez 3/10 ([qwen4-fable5](qwen4-fable5/README.md)), o Agent-Venus, 6/10 ([agent-venus](agent-venus/README.md)), o LFM2.5-24B, 2/10 e o Gemma 4 E4B, 1/10. Os 4 testes de programação estão em [programacao](programacao/README.md).

As notas por teste estão em [testes-novos-locais](../testes-novos-locais/README.md).

**Contexto com 3 códigos** (cerca de 90% da janela, uma rodada por janela):

| Modelo | Janela | Códigos | Leitura | Até o 1º token | Geração com a janela cheia |
|---|---|---|---|---|---|
| Mistral 5 Nano | 32K | 3/3 | 151 tok/s | 195 s | 19,3 tok/s |
| Mistral 5 Nano | 64K | 3/3 | 134 | 436 s | 18,8 |
| Mistral 5 Nano | 128K | 3/3 | 121 | 972 s | 16,5 |
| Mistral 5 Nano | 256K | 3/3 | 111 | 2.123 s | 15,3 |
| Cascade 3 | 32K | 3/3 | 90 | 328 s | 16,9 |
| Cascade 3 | 64K | 3/3 | 39 | 1.503 s | 16,9 |
| Cascade 3 | 128K | 3/3 | 24 | 4.849 s | 15,5 |
| Cascade 3 | 256K | falhou | — | — | RAM livre abaixo de 0,6 GB |

- **Mistral, RAM a partir de 64K:** o motor mantém mapeadas as páginas do arquivo do modelo, e a RAM livre some durante a leitura. Três tentativas em 64K pararam na trava de 0,6 GB do teste. Os resultados de 64K em diante usam `--conversation-cache-mib 0` e um script que devolvia essas páginas ao Windows (`EmptyWorkingSet`) abaixo de 2 GB livres. A memória própria do motor ficou em cerca de 3,3 GB.
- **Cascade, configuração estável:** `--load-mode none -fitt 1536 --no-host --no-repack -ctxcp 4 --cache-ram 0`. Sem `--no-host`, a memória fixada do driver acabava e o servidor dava erro. Com `-ub 2048`, o driver caiu na leitura de 64K; de 64K em diante foi usado `-b 512 -ub 512`.

## Tipos de teste feitos

1. **Velocidade, modelo sozinho:** geração (tok/s) com o modelo aquecido em pergunta curta e em prompt longo (~7K tokens); leitura de prompt; tempo total do texto longo; RAM livre e VRAM usada.
2. **Otimizações do Strata (etapa 1, em 128K):** `--vram-pool` (a única que melhorou todos), janela de experts 6, reserva de VRAM de 256 MiB, threads (6, 10 e 12), KV q8_0 (não carrega na Gemma), draft leve (não carrega no Tiel), 2 e 3 sessões em paralelo.
3. **Conjuntos (etapa 2, config final):** cada principal sozinho, com decisor (Kev-4B na CPU) e em trio (mais o revisor Gemma 4 E4B na CPU). Medidos: tok/s do principal, latência do decisor (85–117 ms), velocidade do revisor (10–12 tok/s), RAM livre no trio. O decisor na GPU não compensou.
4. **Contexto máximo:** carga em 128K, 256K, 512K e 1M; velocidade por contexto (não muda, o Strata aloca o KV sob demanda); nota equilibrada entre velocidade e contexto. Qwen3-Coder no llama.cpp em 8K, 32K, 128K e 256K (`-ncmoe`, KV q4_0, lotes 2048).
5. **Qualidade:** v1 (16 perguntas: lógica, matemática, código, instruções, português, ferramentas), v2 curta (12) e v2 longa (24 + 3 manuais, com leitura de 16K e 24K). Limites: corte em 9 tok/s, 180 s por pergunta, 300 s na longa.
6. **Variações:**
   - Gemma 4 26B no Strata com raciocínio padrão e com `reasoning_effort: low`.
   - Gemma 4 26B no llama.cpp Vulkan em 32K.
   - Gemma 4 26B no Vulkan com `-ub 512` e KV q8_0 em 32K e 64K.
   - Gemma 4 E4B contra o 26B.
   - Strata poly.15 contra poly.16 (Inkling).
   - Ponte `/props` para as baterias e conferência dos `tool_calls` do Strata.
7. **Integração com o launcher:** 29 combinações criadas e importadas com as medições; hoje ficam 23 da RX 6600, depois de remover o Gemma 4 26B e o Qwen3-Coder.
