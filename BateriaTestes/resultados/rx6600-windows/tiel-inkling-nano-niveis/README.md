# Tiel Coder, Inkling 2 e Mistral 5 Nano: níveis de pensamento

RX 6600 8 GB (Windows, Ryzen 5 PRO 4650G, 32 GB), 26/12/2026. PolyStrata 0.2.20: poly.15 no Tiel e no Inkling 2, poly.18 no Mistral 5 Nano (40K).

Só os 5 testes novos, 2 rodadas por nível, com 900 s e 30.000 tokens por resposta. As baterias v1 e v2 não foram repetidas por nível. O `high` do Mistral e o `medium` do Tiel são de rodadas anteriores com o mesmo motor.

| Modelo | Nível | Testes novos | Sem tempo | No teto de raciocínio | Minutos dos 10 | Mediana (s) |
|---|---|---|---|---|---|---|
| Inkling 2 Mini UD-Q4_K_M | low | **4/10** | 1 | 4 | 98,3 | 657 |
| Inkling 2 Mini UD-Q4_K_M | medium (padrão) | **6/10** | 1 | 4 | 110,4 | 711 |
| Inkling 2 Mini UD-Q4_K_M | high | **6/10** | 0 | 4 | 100,4 | 680 |
| Mistral 5 Nano UD-IQ2_XXS | low | **6/10** | 1 | 0 | 45,3 | 179 |
| Mistral 5 Nano UD-IQ2_XXS | high (padrão) | **8/10** | 1 | 0 | 65,5 | 301 |
| Tiel Coder UD-Q3_K_XL | low | **7/10** | 0 | 4 | 70,2 | 422 |
| Tiel Coder UD-Q3_K_XL | medium (padrão) | **5/10** | 0 | 4 | 77,1 | 565 |
| Tiel Coder UD-Q3_K_XL | xhigh | **4/10** | 0 | 4 | 80,1 | 568 |

- **Mistral 5 Nano:** o `high` acertou mais; o `low` leva menos tempo.
- **Inkling 2:** `medium` e `high` empataram. O `l-mcdc` errou nas 6 tentativas.
- **Tiel:** o `low` foi o melhor aqui, mas isso não se repetiu nas duas RTX 2070 ([VM](../../rtx2070-vm-linux/tiel-inkling-nano-niveis/README.md) e [i7](../../rtx2070-debian13/i7-32gb/tiel-nano-niveis/README.md)), que usam outra quantização e outra versão do motor.
- "No teto de raciocínio" conta as respostas com 22.450 a 23.100 tokens, onde o PolyStrata encerra o raciocínio.
- Poucas rodadas por nível: diferença de 1 ou 2 acertos pode ser acaso.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` |
|---|---|---|---|---|---|---|---|
| Inkling-2-Mini-UD-Q4_K_M | `low` | 4/10 | ✓ / ✓ | tempo / 80 | 50 / 0 | ✓ / ✓ | 14 / 16 |
| Inkling-2-Mini-UD-Q4_K_M | `medium` | 6/10 | ✓ / ✓ | tempo / ✓ | 1 / 0 | ✓ / ✓ | ✓ / 4 |
| Inkling-2-Mini-UD-Q4_K_M | `high` | 6/10 | ✓ / ✓ | ✓ / ✓ | 1 / 0 | ✓ / ✓ | 2 / 2 |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | `low` | 6/10 | ✓ / ✓ | ✓ / 80 | tempo / 36 | ✓ / 90 | ✓ / ✓ |
| NemoChonk-Nano-95B-A7B-UD-IQ2_XXS | `high` | 8/10 | ✓ / ✓ | ✓ / ✓ | ✓ / tempo | ✓ / 83 | ✓ / ✓ |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `low` | 7/10 | ✓ / ✓ | ✓ / ✓ | 65 / 13 | ✓ / ✓ | 21 / ✓ |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `medium` | 5/10 | ✓ / 75 | ✓ / ✓ | 66 / 3 | ✓ / ✓ | 14 / 10 |
| Tiel-Coder-35B-A3B-UD-Q3_K_XL | `xhigh` | 4/10 | 75 / 88 | ✓ / ✓ | 74 / 46 | ✓ / ✓ | 12 / 14 |

Só nota 100 é acerto (✓). Notas em `testes-novos-notas.csv`; enunciados, respostas e gabaritos não são publicados.
