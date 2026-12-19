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
