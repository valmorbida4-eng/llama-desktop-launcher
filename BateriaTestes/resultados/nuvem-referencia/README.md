# Rodada de referência dos 5 testes novos

23/12/2026, com o Mistral 5 Nano acrescentado em 24/12 e o Qwen 3.8 27B em 26/12. 28 modelos, 5 testes, 2 rodadas: 280 respostas. Cada pergunta foi uma sessão nova, numa pasta vazia, só com o enunciado. Nenhuma resposta usou ferramenta. Raciocínio pedido em nível médio para todos.

Só nota 100 é acerto. "tempo" é resposta que passou de 900 s.

| Modelo | Por onde | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao` | `l-agenda` | Tempo mediano | Custo (US$) |
|---|---|---|---|---|---|---|---|---|---|
| claude-opus-5-6 | Claude Code | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 13 s | assinatura |
| claude-sonnet-5-6 | Claude Code | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 13 s | assinatura |
| gpt-6.2-sol | Codex CLI | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 15 s | assinatura |
| claude-fable-5-2 | Claude Code | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 18 s | assinatura |
| gemini-4-hydrogen-medium | AGY | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 32 s | assinatura |
| deepseek-v4.1-flash-1214 | OpenRouter | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 18 s | 0,018 |
| gemini-helium-medium | AGY | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 31 s | assinatura |
| gpt-6.3-astra | Codex CLI | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 16 s | assinatura |
| gemini-4-carbon-medium | AGY | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 71 s | assinatura |
| inkling-2-mini | OpenRouter | 10/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 42 s | 0,061 |
| gpt-6.1-terra | Codex CLI | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 31 / ✓ | 14 s | assinatura |
| mistral-5-nano | OpenRouter | 9/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 48 | ✓ / ✓ | ✓ / ✓ | 15 s | 0,009 |
| muse-glimmer-1.5 | OpenRouter | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 94 | ✓ / 83 | ✓ / ✓ | 19 s | 0,055 |
| claude-haiku-5-5 | Claude Code | 8/10 | ✓ / ✓ | ✓ / 72 | ✓ / ✓ | ✓ / ✓ | ✓ / 80 | 21 s | assinatura |
| ergo-1.0 | OpenRouter | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 60 | ✓ / 93 | ✓ / ✓ | 64 s | 0,376 |
| qwen3.8-27b | OpenRouter | 7/10 | 88 / ✓ | ✓ / ✓ | 0 / 79 | ✓ / ✓ | ✓ / ✓ | 18 s | 0,285 |
| gemma-4-31b-it | OpenRouter | 6/10 | ✓ / ✓ | ✓ / ✓ | 10 / 0 | ✓ / ✓ | 88 / 60 | 20 s | 0,045 |
| gpt-oss-120b | OpenRouter | 6/10 | ✓ / ✓ | ✓ / 23 | 92 / 16 | ✓ / ✓ | ✓ / 33 | 28 s | 0,028 |
| qwen4-35b-a3b | OpenRouter | 6/10 | ✓ / ✓ | ✓ / 50 | ✓ / 79 | 85 / 78 | ✓ / ✓ | 26 s | 0,031 |
| qwen3.6-35b-a3b | OpenRouter | 6/10 | ✓ / ✓ | ✓ / ✓ | 66 / 10 | ✓ / ✓ | 21 / 21 | 30 s | 0,110 |
| gpt-6-luna | Codex CLI | 4/10 | ✓ / ✓ | 92 / 80 | 74 / 0 | ✓ / ✓ | 18 / 14 | 20 s | assinatura |
| gemma-4-26b-a4b-it | OpenRouter | 4/10 | ✓ / ✓ | 80 / 80 | 74 / 0 | ✓ / ✓ | 67 / 50 | 22 s | 0,033 |
| gpt-oss-20b | OpenRouter | 3/10 | ✓ / 63 | ✓ / ✓ | 54 / 48 | 85 / 83 | 8 / 0 | 98 s | 0,013 |
| qwen3.5-9b | OpenRouter | 2/10 | 88 / ✓ | 0 / 15 | 0 / 3 | 80 / ✓ | 4 / 64 | 26 s | 0,008 |
| nemotron-3.5-lightning | OpenRouter | 2/10 | 63 / 63 | ✓ / 0 | 76 / 14 | 88 / ✓ | 29 / 27 | 59 s | 0,026 |
| flint-v1.1:free | OpenRouter | 2/10 | ✓ / 88 | tempo / tempo | tempo / tempo | ✓ / 88 | tempo / tempo | 901 s | 0,000 |
| qwen3-coder-30b-a3b-instruct | OpenRouter | 0/10 | 13 / 25 | 23 / 23 | 1 / 10 | 20 / 35 | 2 / 2 | 5 s | 0,004 |
| llama-3.3-70b-instruct | OpenRouter | 0/10 | 25 / 38 | 15 / 15 | 31 / 3 | 33 / 0 | 6 / 4 | 5 s | 0,013 |

| Teste | Respostas certas | Modelos com 2 de 2 |
|---|---|---|
| `l-razao` | 46 de 56 | 21 de 28 |
| `l-deps-semver` | 40 de 56 | 18 de 28 |
| `l-mcdc` | 28 de 56 | 12 de 28 |
| `l-conciliacao-regras` | 43 de 56 | 19 de 28 |
| `l-agenda` | 33 de 56 | 15 de 28 |

Custo na OpenRouter: US$ 1,11

## Observações
- Os modelos da OpenRouter não são os arquivos comprimidos que rodam nas máquinas locais; servem de teto para comparar.
- Codex: três modelos tentaram usar ferramentas; as tentativas foram bloqueadas. O Codex também recebe as instruções gerais do usuário, que não falam dos testes.
- Quem criou o teste pode ter vantagem nele: o Fable no `l-razao` e o Astra no `l-mcdc` e no `l-agenda`. O Neon, que criou o `l-deps-semver`, não entrou na rodada.
- AGY: não tem opção para desligar ferramentas; foram negadas por regra de permissão, e nenhuma foi usada. Cada pergunta leva cerca de 20 mil tokens de instruções da própria AGY, o que aumenta o tempo.
- Flint: 6 das 10 perguntas passaram de 900 s na versão gratuita. Não dá para julgar a qualidade.
- Gemma 4 31B passou do limite de tokens nas duas rodadas do `l-mcdc`, mas respondeu, e errou.
- gpt-oss-20b: um dos erros do `l-agenda` foi JSON sem a chave final.
- Mistral 5 Nano (NemoChonk 95B): servido pela própria Mistral, na opção que não guarda dados. O raciocínio pedido foi "medium", mas a página do modelo só lista low, high e max.
- Qwen 3.8 27B: só servidores de 8 bits ou mais que não guardam dados.
- Com 2 rodadas, diferença de 1 ou 2 acertos é empate.

Notas uma a uma em `notas.csv`. Este registro não traz enunciados, respostas nem gabaritos.

## Nível high (27/12/2026)

DeepSeek 4.1 Flash e Hy4.1 Flash nos testes novos e em 4 de programação: [nivel-high-27dez](nivel-high-27dez/README.md).
