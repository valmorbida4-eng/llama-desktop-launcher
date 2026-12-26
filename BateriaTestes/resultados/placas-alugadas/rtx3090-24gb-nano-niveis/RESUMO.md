# NVIDIA GeForce RTX 3090 (24576 MiB): notas de qualidade

AMD EPYC 7K62 48-Core Processor, 23 núcleos, 120.7 GB de RAM, PCIe gen 4 x8 (máx x16), driver 595.91.07, limite 350.00 W. Tempo de máquina: 82 min; custo: US$ 0,46.

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-low | polystrata-0.2.20-poly.18 | 65536 | 10/10 | 15/16 | 12/12 | 23/24 | 23822 | 19,3 |
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-max | polystrata-0.2.20-poly.18 | 65536 | 10/10 | 16/16 | 12/12 | 24/24 | 23822 | 38,5 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-low | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 10/10 | 56.650 | 12,5 |
| NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-max | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 10/10 | 128.074 | 27,0 |

## Falhas nas baterias

- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-low, v1: formato-json
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-low, v2-curta: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-low, v2-longa: l-instr-restricoes
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-max, v1: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-max, v2-curta: nenhuma
- NemoChonk-Nano-95B-A7B-Preview-UD-Q4_K_XL-nivel-max, v2-longa: nenhuma

Clock sob carga: clock em carga: medio 1859, maior 1950, limite da placa 2100 MHz (92%); pico 350 W; 222 medidas, 3 sem motivo -> normal

## Observações

- **O que muda nesta rodada:** só o nível de pensamento, enviado em cada pergunta no campo `reasoning_effort`. O fim do nome do modelo (`-nivel-low`, `-nivel-max`) é esse nível. Arquivo, motor, ajuste, contexto (64K) e temperatura são os mesmos da rodada em `high`, que é o padrão do modelo.
- **O nível foi provado antes de medir:** o motor recusou um nível inventado (erro 400) e aceitou os pedidos. Na mesma pergunta usou 385 tokens em `low`, 639 e 688 em `high` e 2.931 em `max`.
- **`high`, para comparar:** 9/10 nos testes novos em 17,6 min, com 90.270 tokens, e 52/52 nas baterias. Foi medido em 25/12/2026 em outra RTX 3090 (pasta `rtx3090-24gb-nano-q4`); os tempos não são da mesma máquina, os tokens podem ser comparados.
- **Nos testes novos os três níveis empatam na prática:** 10/10 em `low`, 9/10 em `high` e 10/10 em `max`. Uma questão em dez pode ser só variação entre rodadas.
- **O que muda é o gasto:** nos testes novos, `max` usou 128.074 tokens e 27,0 min; `low`, 56.650 tokens e 12,5 min.
- **Falhas do `low` nas baterias (50/52):** em `formato-json` a resposta veio no formato pedido, mas com a grafia "Camberra", e o corretor só aceita "Canberra"; em `l-instr-restricoes` as iniciais das linhas não formaram a palavra pedida. A nota não foi alterada.
- **Raciocínio encerrado pelo motor:** o PolyStrata encerra o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e força a resposta. Isso ocorreu em 2 respostas do `max`, as duas certas, e em nenhuma do `low`.
- Houve uma queda do túnel SSH durante a v1 do `max`; a fila reconectou sozinha e a bateria terminou completa.
- Não foram medidos velocidade em perguntas comuns nem contexto longo nesta rodada; esses números estão nas pastas `rtx3090-24gb-nano-q4` e `rtx3090-24gb-nano-ctx`.
- **RAM:** a ficha mostra 120,7 GB porque lê a máquina inteira; o aluguel dava 64 GB.
