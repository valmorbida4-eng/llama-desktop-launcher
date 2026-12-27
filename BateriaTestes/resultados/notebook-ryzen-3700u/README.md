# Resultados: notebook Ryzen 7 3700U · Vega 10 integrada · Windows 11

Medidos em 27/12/2026 por outra sessão, que enviou o resumo abaixo. Os arquivos de saída da bateria não vieram junto.

| Item | Valor |
|---|---|
| Processador | Ryzen 7 3700U, 4 núcleos e 8 threads |
| Vídeo | Vega 10 integrada, via Vulkan |
| Memória | 17,9 GB DDR4-2400, cerca de 11 GB livres |
| Sistema | Windows 11 |
| Launcher | 0.45.1 |
| Motor | llama.cpp b13435 Vulkan, iniciado direto, fora do launcher |

## Bateria v1 (16 testes)

Uma execução por modelo, temperatura 0,3. Argumentos: `-ngl 99 -dev Vulkan0 -fit off -c 16384 -ub 128 -fa on --parallel 1`.

| Modelo | Raciocínio | Limite de tokens | Nota | tok/s (mediana) | Errou |
|---|---|---|---|---|---|
| Gemma 4 E4B Q4_K_M | ligado | 3.000 | **15/16** | ~6 | `logica-letras` |
| LFM2.5-24B-A2B UD-IQ3_XXS | sempre ligado | 3.000 | 14/16 | 11,2 | `logica-ordem` e `codigo-cpf`, cortados no limite |
| Gemma 4 E4B Q4_K_M | desligado | 900 | 13/16 | 6,4 | `mat-percent`, `logica-letras`, `codigo-cpf` |
| Qwen3-4B Q4_K_M | desligado | 900 | 11/16 | 7,6 | `logica-letras`, `conhecimento-br`, `codigo-cpf`, `codigo-bug`; `contexto-longo` passou de 420 s |
| Qwen3.5-4B Q4_K_M | desligado | 900 | 11/16 | 6,6 | `mat-percent`, `logica-ordem`, `logica-letras`, `codigo-bug`; `contexto-longo` passou de 420 s |

- **Tempo:** o Gemma com raciocínio levou 26,4 min no total (mediana de 74 s por resposta) e o LFM2.5-24B, 31,5 min (73 s).
- **Comparação:** as notas sem raciocínio não se comparam às das outras máquinas, feitas com raciocínio.
- **Velocidade:** parte das baterias rodou com downloads em paralelo, o que pode ter reduzido um pouco os números.
- **Texto longo é o gargalo:** o `contexto-longo` (cerca de 7.700 tokens no Gemma) levou de 5,5 a 8,5 min.

## Só velocidade (contexto 8192)

| Modelo | Ajuste | tok/s |
|---|---|---|
| gpt-oss-20b Q4_K_M | `-ncmoe 18 --no-repack --no-host` (1,4 GB de RAM livres) | 5,5 |
| gpt-oss-20b Q4_K_M | só CPU | 3,3 |
| Gemma 4 26B-A4B UD-IQ2_M | `-ncmoe 12 --no-repack --no-host` | 4,57 |
| Gemma 4 26B-A4B UD-IQ2_M | só CPU | 4,53 |

Sem `--no-host`, os dois ficaram sem memória na GPU integrada. O LFM2.5-8B-A1B Q4_K_M fez de 16,5 a 18 tok/s, com a bateria só parcial (4 testes, 2 certos).

## Conjunto

Gemma E4B como principal e Qwen3-4B como revisor na GPU, mais o Julia-1 como decisor na CPU, com contexto 8192: cabem e sobram 3,1 GB de RAM. O principal fez 6,7 tok/s e o revisor, 5,1.

**Escolha para esta máquina:** Gemma E4B como principal, LFM2.5-24B como alternativa e Qwen3-4B como revisor.
