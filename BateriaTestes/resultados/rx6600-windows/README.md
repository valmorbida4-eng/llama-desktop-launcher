# Resultados: RX 6600 8 GB · Ryzen 5 PRO 4650G · 31 GB · Windows 11

Resultados parciais, guardados aqui para revisar antes de irem para a `main`. Foram medidos de 15 a 19/12/2026 com o Docker fechado e o WSL desligado. Com os dois ligados, sobram ~10 GB a menos de RAM e o Strata fica até 50% mais lento.

Motores:
- **PolyStrata 0.2.20-poly.15**, com o motor HIP para RDNA2. É usado pelo principal.
- **llama.cpp Vulkan b13002**, usado pelo Qwen3-Coder, pelo decisor e pelo revisor.

O que tem em cada pasta:
- `RESUMO.md`: as tabelas de velocidade, memória, contexto e conjuntos.
- `ajustes/strata/`: as configurações finais do servidor do PolyStrata. Troque `MODELOS/` pela pasta onde estão os seus modelos.
- `ajustes/combinacoes-rx6600.json`: as 23 combinações que ficaram (as do Gemma 4 26B e do Qwen3-Coder foram removidas), no formato que o launcher importa.
- `ajustes/combinacoes-testadas-rx6600.json`: todas as 28 combinações testadas nesta máquina, incluindo as do Gemma 4 26B e do Qwen3-Coder, no mesmo formato de importação.
- `ajustes/scripts/`: os scripts que fizeram as medições. `$SCRATCH` é a pasta dos prompts de teste: `short.json`, `long.json` e `long2.json`, os dois últimos com ~7K tokens.
- `medicoes/`: a saída bruta de cada bateria, numerada na ordem em que rodou.
- `v1/`, `v2-curta/` e `v2-longa/`: as baterias de qualidade, quando terminarem.
- `contexto-3codigos/`: Qwen4, Ornith e Tiel com a janela cheia em 32K, 64K e 128K (25/12/2026); Mistral 5 Nano e Cascade 3 de 32K a 256K (26/12/2026).
- `qwen4-niveis/`: Qwen4 nos 5 testes novos com o pensamento em `low`, `high` e desligado, e `xhigh` só no `l-mcdc` (26/12/2026).
- `tiel-inkling-nano-niveis/`: Tiel, Inkling 2 e Mistral 5 Nano nos 5 testes novos, por nível de pensamento (26/12/2026).
- `gpt-oss-bonsai-niveis/`: gpt-oss-20b e Ternary Bonsai nos 5 testes novos, por nível de pensamento (27/12/2026).
- `qwen4-fable5/`: Qwen4 Fable-5 Coding Distilled nos 5 testes novos, nas baterias v1 e v2, no contexto de 32K e 64K e nos 4 testes de programação (27/12/2026).
- `agent-venus/`: Agent-Venus 35B nas baterias v1 e v2, nos 5 testes novos e nos 4 de programação (27/12/2026).
- `programacao/`: Qwen4 original, Qwen4 Fable-5, Tiel-Coder, Agent-Venus, Inkling 2 e Mistral 5 Nano nos 4 testes de programação (27 e 28/12/2026).
