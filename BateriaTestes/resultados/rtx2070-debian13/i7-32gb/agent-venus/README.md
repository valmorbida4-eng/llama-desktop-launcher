# Agent-Venus 35B na RTX 2070 de 8 GB (i7, 32 GB)

27/12/2026. Debian 13, i7-9700K, placa em 165 W. PolyStrata poly.17, nível `high`, contexto de 128K.

| Mesma máquina, nível `high` | Agent-Venus | Qwen4 original | Qwen4 Fable-5 |
|---|---|---|---|
| Baterias, revisada | 51/52 | 51/52 | 52/52 |
| Testes novos | 4/10 | 4/10 | 3/10 |
| Programação | 4/8, média 76 | **6/8**, média 90,1 | 2/8, média 45 |

- **Baterias:** 50/52 pelo corretor (15 + 12 + 23). O `mat-problema` estava certo e foi recusado porque a explicação citava outro número. O `l-codigo-sql` é erro real.
- **Sem ganho sobre o Qwen4 original.** A comparação de programação nas quatro máquinas está em [qwen4-programacao](../qwen4-programacao/README.md).
- **Limite de raciocínio:** as 4 respostas de `l-mcdc` e `l-agenda` pararam no teto de 22.500 tokens do motor, e nenhuma acertou.
- **O arquivo precisou de correção no cabeçalho** para abrir no PolyStrata; os pesos não mudaram.
- **VRAM:** 7.489 MiB ao carregar.

## Contexto cheio, teste dos 3 códigos

Com a janela de 128K carregada. As respostas são curtas, então a velocidade de geração é aproximada.

| Texto | Códigos | Leitura | Espera até responder | Geração com a janela cheia |
|---|---|---|---|---|
| 35.085 tokens | 3 de 3 | 722,8 tok/s | 48,6 s | 38,8 tok/s |
| 70.223 tokens | 3 de 3 | 722,4 tok/s | 97,5 s | 57 tok/s |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Agent-Venus-35BA3B-IQ4_XS | `high` | **4/10** | ✓ / ✓ | ✓ / ✓ | 0,8 / 58,2 | 92,5 / 92,5 | 88 / 88 | 35,9 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Agent-Venus-35BA3B-IQ4_XS | `high` | **4/8** | ✓ / ✓ | ✓ / 50 | 67 / 91 | 0 / ✓ | 44,9 |

Duas rodadas, limite de 900 s e 30.000 tokens. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
