# Ternary Bonsai 2.5 27B PTQ1_0 no motor PrismML

RTX 2070 8 GB a 165 W (VM Linux), 27/12/2026. Motor `prism-b12397`; o arquivo PTQ1_0 só abre nele.

| Bateria (nível padrão, `xhigh`) | Nota |
|---|---|
| v1 | 15/16 |
| v2 curta | 12/12 |
| v2 longa | 23/24 |
| **Total** | **50/52** |

- As duas perdas (`codigo-cpf` e `l-codigo-expr`) são respostas cortadas no limite de tokens.
- **Velocidade em resposta curta:** 67,8 tok/s com rascunho (28K) e 48,8 sem rascunho (40K, usado nos testes novos). KV q8_0.
- **Contexto cheio:** 32K, 3 de 3 códigos, 30,1 tok/s; 64K, 3 de 3, 20,7 tok/s, com KV q4_0 (em q8_0 não carregou).
- **Memória da placa:** 7.036 a 7.670 MiB.
- O arquivo maior, [Q2_0](../bonsai-niveis/), fez 50/52 e 2/10 a cerca de 11,5 tok/s no llama.cpp. O motor é outro, então o ganho é do arquivo e do motor juntos.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `xhigh` | **8/10** | ✓ / ✓ | ✓ / ✓ | cortada / 93,2 | ✓ / ✓ | ✓ / ✓ | 71,5 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `medium` | **5/10** | ✓ / ✓ | 80 / ✓ | cortada / cortada | ✓ / ✓ | cortada / cortada | 73,4 |
| Ternary-Bonsai-2.5-27B-PTQ1_0 | `low` | **6/10** | ✓ / ✓ | ✓ / ✓ | cortada / cortada | ✓ / ✓ | cortada / cortada | 83,2 |

Baixar o nível não encurtou os testes difíceis. A diferença entre os níveis ainda pode ser acaso.

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
