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
