# Loyal 6GB na RTX 2070 de 8 GB (i7, 32 GB)

27/12/2026. Debian 13, i7-9700K, placa em 165 W. llama.cpp 1f1e6cb com o patch do Loyal, contexto de 40K, KV em `q8_0`, `-ub 512` (a v1 rodou com 128), sem rascunho, pensamento no padrão.

| | Loyal 6GB | Bonsai PTQ1_0, mesma máquina |
|---|---|---|
| Baterias | 43/52 (13 + 10 + 20) | **51/52** |
| Testes novos | 2/10, **não passou** | **9/10** |
| Velocidade | 15,4 tok/s | 48 tok/s |

- **Mesmo resultado da VM Linux:** 43/52 e 2 certos nos testes novos ([loyal-6gb](../../../rtx2070-vm-linux/loyal-6gb/README.md)).
- **Testes novos:** 7 das 10 respostas passaram dos 900 s, com cerca de 13.000 tokens gerados em cada uma. Aqui as duas rodadas foram até o fim; pela regra de 3 tempos esgotados seguidos, o registro é "não passou".
- **Baterias:** a revisão manteve os 9 erros. Um deles foi por tempo (`l-codigo-expr`) e outro por corte em 2.000 tokens (`x-contexto-16k`).
- **VRAM:** pico de 7.637 MiB.

## Contexto cheio, teste dos 3 códigos

| Janela | Texto | Códigos | Leitura | Espera até responder | Geração com a janela cheia | KV |
|---|---|---|---|---|---|---|
| 40K | 31.932 tokens | 3 de 3 | 289 tok/s | 110 s | 12,5 tok/s | `q8_0` |
| 64K | 60.831 tokens | 3 de 3 | 124 tok/s | 489 s | 10,6 tok/s | `q4_0`, `-ub 128` |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| loyal-6gb | `xhigh` | **2/10** | ✓ / ✓ | 50 / tempo | tempo / tempo | tempo / tempo | tempo / tempo | 127,0 |

Limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
