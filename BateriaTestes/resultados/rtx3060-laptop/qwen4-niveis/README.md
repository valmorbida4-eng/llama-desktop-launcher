# Qwen4 35B-A3B: níveis de pensamento

RTX 3060 Laptop 6 GB (notebook), 26/12/2026. Arquivo Qwen4-35B-A3B-UD-IQ4_XS, PolyStrata 0.2.20-poly.16. Ajuste: `--vram-pool --vram-reserve-mib 256 --ram-experts-mib 8500 --ple-direct`, contexto de 40.960. Os testes novos do `high` são de 25/12/2026, com o mesmo ajuste.

Uma rodada das baterias e duas dos 5 testes novos (900 s e 30.000 tokens). `high` é o padrão do modelo; `off` desliga o pensamento.

| Nível | v1 | v2 curta | v2 longa | Oficial | Revisada | Tokens nas baterias | Tempo das baterias | Testes novos | Mediana por resposta |
|---|---|---|---|---|---|---|---|---|---|
| `low` | 15/16 | 12/12 | 22/24 | 49/52 | **50/52** | 13.616 | 7,7 min | **5/10** | 91 s |
| `high` | 14/16 | 11/12 | 24/24 | 49/52 | **51/52** | 24.346 | 12,7 min | **6/10** | 187 s |
| `xhigh` | 12/16 | 12/12 | 24/24 | 48/52 | **51/52** | 26.960 | 13,8 min | **7/10** | 251 s |
| `off` | 10/16 | 11/12 | 18/24 | 39/52 | **41/52** | 8.074 | 6,8 min | **0/10** | 13 s |

**Recomendação:** manter o `high`. O `xhigh` demora mais e não provou ganho. O `low` serve para perguntas simples. Desligar o pensamento custa cerca de 10 pontos nas baterias e quase todos os testes novos.

- **Revisada:** aceita respostas certas que o corretor da v1 recusou: grafia em português, erro comum citado na explicação e outro número na conta. Os JSON trazem a nota sem correção.
- O `xhigh` errou de fato só `codigo-cpf`; o `high`, só `c-codigo`; o `low`, `l-logica-grade` e `l-codigo-expr`.
- Uma rodada por nível: diferença de 1 ou 2 pontos pode ser acaso.

## Testes novos

| Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|
| `low` | 5/10 | ✓ / ✓ | 0 / ✓ | 0 / 80 | 78 / 78 | ✓ / ✓ |
| `high` | 6/10 | 75 / ✓ | ✓ / ✓ | 62 / 93 | ✓ / ✓ | 29 / ✓ |
| `xhigh` | 7/10 | ✓ / ✓ | ✓ / ✓ | ✓ / 33 | ✓ / ✓ | 12 / 19 |
| `off` | 0/10 | 75 / 50 | 0 / 0 | 2 / 1 | 38 / 35 | 0 / 0 |

Só nota 100 é acerto (✓). Nenhuma resposta foi cortada, mas o PolyStrata encerra o raciocínio perto de 22.500 tokens. Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
