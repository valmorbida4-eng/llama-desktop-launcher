# Agent-Venus 35B-A3B

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 27/12/2026. Arquivo IQ4_XS de 32,2 GB, PolyStrata 0.2.20-poly.15, nível `high`, contexto 40.960, 8 threads, janela 6, `--vram-pool`.

| Teste | Agent-Venus | Qwen4 original | Qwen4 Fable-5 |
|---|---|---|---|
| v1, corretor automático | **16/16** | 14/16 | 12/16 |
| v1, falhas lidas uma a uma | sem falhas | 16/16 | 16/16 |
| v2 curta | 12/12 | 12/12 | 12/12 |
| v2 longa | 23/24 | 24/24 | 23/24 |
| 5 testes novos (2 rodadas) | **6/10** | 9/10 | 3/10 |
| 4 testes de programação (2 rodadas) | **3/8**, média 62,4 | 4/8, média 72,2 | 3/8, média 67,6 |

- **Sem ganho sobre o Qwen4 original nesta placa.** Em programação a diferença é de 1 acerto em 8, que não prova nada, e ele levou 96,5 min contra 63,3. Nos testes novos ficou 3 acertos atrás; falta confirmar com mais rodadas.
- **Velocidade:** 25 a 32 tok/s nos testes novos e 30 a 33 em programação.
- **Memória:** a RAM livre caiu até 3,0 GB, e a VRAM chegou a 7,4 GB.
- **v2 longa:** a falha é em `l-instr-restricoes`.
- **Raciocínio cortado:** em 8 das 18 respostas, o motor encerrou o raciocínio no teto de 22.500 tokens (75% do limite). Duas delas acertaram mesmo assim.
- **Cabeçalho corrigido:** o arquivo grava as tabelas com 4 dimensões, e o PolyStrata recusa com `bad block_count or embedding_length`. Abriu depois de corrigir só o cabeçalho; os pesos não mudaram.

## 5 testes novos

Entre parênteses, os tokens gastos. Só nota 100 é acerto (✓). Limite de 900 s e 30.000 tokens por resposta. Tempo total: 79 min.

| Teste | Rodada 1 | Rodada 2 |
|---|---|---|
| `l-razao` | ✓ (3.451) | ✓ (3.592) |
| `l-deps-semver` | ✓ (10.827) | ✓ (14.557) |
| `l-mcdc` | 94 (22.752) | 0 (22.758) |
| `l-conciliacao-regras` | ✓ (4.717) | 90 (19.232) |
| `l-agenda` | 31,1 (22.653) | ✓ (17.499) |

O zero no `l-mcdc` é por resposta fora do formato pedido.

## 4 testes de programação

| Teste | Rodada 1 | Rodada 2 |
|---|---|---|
| `c-fila-arrendada` | ✓ (24.423) | 57,9 (24.506) |
| `c-painel-avisos` | 75 (11.532) | 0 (17.418) |
| `c-central-asyncio` | 0 (24.636) | 66 (24.776) |
| `c-estoque-lotes` | ✓ (21.474) | ✓ (26.025) |

Os dois zeros são de código que não funciona, não do corretor. Comparação com os outros modelos em [programacao](../programacao/README.md).

Notas dos testes novos em `notas.csv`; as de programação, em `../programacao/notas.csv`. Enunciados, respostas e gabaritos não são publicados. Os arquivos deste modelo em `v1/`, `v2-curta/` e `v2-longa/` estão sem o texto das respostas.
