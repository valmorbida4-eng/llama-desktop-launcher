# Qwen4 35B-A3B: níveis de pensamento

RTX 2070 8 GB (Debian, i7-9700K, 32 GB), 26/12/2026. Arquivo Qwen4-35B-A3B-UD-IQ4_XS, PolyStrata 0.2.20-poly.17. Ajuste: contexto de 128K, placa limitada a 150 W e processador a 70 W, com teto de 75%. O nível foi enviado em cada pedido.

Uma rodada das baterias e duas dos 5 testes novos (900 s e 30.000 tokens). `high` é o padrão do modelo; `off` desliga o pensamento.

| Nível | v1 | v2 curta | v2 longa | Oficial | Revisada | Tokens nas baterias | Tempo das baterias | Testes novos | Mediana por resposta |
|---|---|---|---|---|---|---|---|---|---|
| `low` | 14/16 | 12/12 | 24/24 | 50/52 | **51/52** | 13.250 | 4,9 min | **5/10** | 37 s |
| `high` | 14/16 | 12/12 | 23/24 | 49/52 | **51/52** | 21.563 | 6,7 min | **4/10** | 59 s |
| `xhigh` | 13/16 | 12/12 | 24/24 | 49/52 | **51/52** | 22.681 | 6,9 min | **6/10** | 140 s |
| `off` | 12/16 | 11/12 | 18/24 | 41/52 | **42/52** | 8.232 | 3,8 min | **2/10** | 5 s |

**Recomendação:** manter o `high`. O `xhigh` demora mais e não provou ganho. O `low` serve para perguntas simples. Desligar o pensamento custa cerca de 10 pontos nas baterias e quase todos os testes novos.

- **Revisada:** aceita respostas certas que o corretor da v1 recusou: grafia em português, erro comum citado na explicação e outro número na conta. Os JSON trazem a nota sem correção.
- O `low` e o `xhigh` erraram de fato só `codigo-cpf`; o `high`, só `l-codigo-expr`.
- O PolyStrata encerrou o raciocínio perto de 22.500 tokens em 4 respostas no `low`, 4 no `high` e 3 no `xhigh`; só uma delas acertou.
- Uma rodada por nível: diferença de 1 ou 2 pontos pode ser acaso.

## Testes novos

| Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|
| `low` | 5/10 | ✓ / ✓ | ✓ / ✓ | 71 / 87 | 88 / ✓ | 16 / 0 |
| `high` | 4/10 | ✓ / 50 | ✓ / ✓ | 46 / 10 | 88 / 78 | ✓ / 23 |
| `xhigh` | 6/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 0 | ✓ / 88 | 23 / 27 |
| `off` | 2/10 | ✓ / ✓ | 0 / 0 | 0 / 0 | 38 / 38 | 2 / 2 |

Só nota 100 é acerto (✓). Nenhuma resposta foi cortada, mas o PolyStrata encerra o raciocínio perto de 22.500 tokens. Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
