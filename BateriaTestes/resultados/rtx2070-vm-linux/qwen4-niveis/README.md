# Qwen4 35B-A3B: níveis de pensamento

RTX 2070 8 GB (VM Linux), 26/12/2026. Arquivo Qwen4-35B-A3B-UD-IQ4_XS, PolyStrata 0.2.20-poly.17. Ajuste: `--vram-pool --vram-reserve-mib 256 --threads 8 --window 6`, modelo no SSD, placa a 165 W, contexto de 40.960.

Uma rodada das baterias e duas dos 5 testes novos (900 s e 30.000 tokens). `high` é o padrão do modelo; `off` desliga o pensamento.

| Nível | v1 | v2 curta | v2 longa | Oficial | Revisada | Tokens nas baterias | Tempo das baterias | Testes novos | Mediana por resposta |
|---|---|---|---|---|---|---|---|---|---|
| `low` | 15/16 | 12/12 | 21/24 | 48/52 | **49/52** | 12.128 | 5,7 min | **6/10** | 56 s |
| `high` | 14/16 | 12/12 | 24/24 | 50/52 | **52/52** | 20.007 | 6,7 min | **5/10** | 58 s |
| `xhigh` | 15/16 | 12/12 | 24/24 | 51/52 | **52/52** | 25.003 | 7,8 min | **5/10** | 144 s |
| `off` | 11/16 | 10/12 | 20/24 | 41/52 | **42/52** | 12.487 | 5,1 min | **1/10** | 6 s |

**Recomendação:** manter o `high`. O `xhigh` demora mais e não provou ganho. O `low` serve para perguntas simples. Desligar o pensamento custa cerca de 10 pontos nas baterias e quase todos os testes novos.

- **Revisada:** aceita respostas certas que o corretor da v1 recusou: grafia em português, erro comum citado na explicação e outro número na conta. Os JSON trazem a nota sem correção.
- O `high` e o `xhigh` não tiveram erro real nas baterias; o `low` errou `l-logica-grade`, `l-instr-restricoes` e `l-codigo-expr`.
- O `low` rodou primeiro, com o modelo ainda sendo lido do disco: o tempo dele nas baterias está inflado.
- Uma rodada por nível: diferença de 1 ou 2 pontos pode ser acaso.

## Testes novos

| Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|
| `low` | 6/10 | ✓ / ✓ | 65 / ✓ | 0 / 64 | ✓ / 70 | ✓ / ✓ |
| `high` | 5/10 | ✓ / ✓ | ✓ / 65 | 72 / 76 | 78 / ✓ | ✓ / 23 |
| `xhigh` | 5/10 | ✓ / ✓ | ✓ / ✓ | 72 / 76 | 88 / ✓ | 16 / 4 |
| `off` | 1/10 | ✓ / 63 | 0 / 0 | 14 / 8 | 38 / 40 | 16 / 0 |

Só nota 100 é acerto (✓). Nenhuma resposta foi cortada, mas o PolyStrata encerra o raciocínio perto de 22.500 tokens. Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.

## Threads no llama.cpp

26/12/2026, b13591, só velocidade. Quatro respostas de 800 tokens seguidas por medida, com o modelo aquecido e os ajustes das baterias. O "4" foi medido antes e depois. Medidas em `threads-llamacpp.jsonl`.

| Modelo | 4 (antes) | 6 | 8 | 4 (depois) | Leitura |
|---|---|---|---|---|---|
| Qwen4 35B UD-IQ4_XS | 51,5 | 54,5 | 52,4 | 53,8 | 377 a 385 |
| Ornith 1.5 35B I-Compact | 71,6 | 72,3 | 70,0 | 70,3 | 509 a 515 |

Valores em tok/s. As duas medidas com 4 threads diferem 4,5% no Qwen4 e 1,8% no Ornith; o ganho de 6 threads sobre a média delas é 3,4% e 1,9%. Não justifica mudar as combinações. Repetir depois da troca do cooler.
