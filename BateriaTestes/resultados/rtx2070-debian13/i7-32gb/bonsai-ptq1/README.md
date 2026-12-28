# Ternary Bonsai 2.5 27B PTQ1_0 no motor PrismML

RTX 2070 8 GB a 165 W, i7-9700K, 32 GB, Debian 13, 27/12/2026. Motor `prism-b12397`, contexto de 40K, KV q8_0, sem rascunho.

| Bateria (nível padrão, `xhigh`) | Nota |
|---|---|
| v1 | 16/16 |
| v2 curta | 12/12 |
| v2 longa | 23/24 |
| **Total** | **51/52** |

- A única perda (`l-codigo-expr`) é uma resposta cortada no limite de tokens.
- **Velocidade:** 48 tok/s em resposta curta e cerca de 41 nos testes novos. Com rascunho, em 28K, 51 a 63 tok/s.
- **Não carregaram:** 28K em f16 com rascunho, 40K em f16, 40K em q8_0 com rascunho e 64K em q8_0.
- **Ficar no `xhigh`:** o `medium` teve três respostas cortadas em 30.000 tokens.
- **A 64K só abre com KV q4_0** e bloco de 128; com q8_0, vai até 40K.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `xhigh` | **9/10** | ✓ / ✓ | ✓ / ✓ | ✓ / cortada | ✓ / ✓ | ✓ / ✓ | 61,7 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `medium` | **6/10** | ✓ / ✓ | ✓ / ✓ | cortada / cortada | 87,5 / ✓ | ✓ / cortada | 68,7 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `low` | **8/10** | 62,5 / ✓ | ✓ / ✓ | cortada / ✓ | ✓ / ✓ | ✓ / ✓ | 70,2 |

Aqui não há o corte de raciocínio em 22.500 tokens que o PolyStrata aplica aos outros modelos.

## Programação

Com o raciocínio limitado a 22.500 tokens (`--reasoning-budget 22500`), nível `xhigh`:

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `xhigh` | **4/8** | 98,3 / ✓ | ✓ / ✓ | 6 / 0 | 65 / ✓ | 92,3 |

- **Média 71,2, a 35,9 tok/s.** O Qwen4 original fez [6 de 8](../qwen4-programacao/README.md) nesta máquina, em 28,5 minutos.
- **Sem o limite,** as 3 primeiras respostas foram cortadas em 30.000 tokens e o teste foi interrompido. Notas em `programacao-notas-sem-limite.csv`.
- Os testes novos acima rodaram sem esse limite.

## Contexto cheio, teste dos 3 códigos

| Texto | Códigos | Leitura | Espera até responder | Geração com a janela cheia |
|---|---|---|---|---|
| 31.932 tokens | 3 de 3 | 321,6 tok/s | 99,3 s | 28,3 tok/s |
| 60.831 tokens | 3 de 3 | 260,9 tok/s | 233,2 s | 19,6 tok/s |

A primeira linha usa a janela de 40K com KV q8_0; a segunda, a de 64K com KV q4_0.

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
