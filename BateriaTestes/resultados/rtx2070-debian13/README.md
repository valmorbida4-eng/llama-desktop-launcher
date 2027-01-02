# Resultados: RTX 2070 8 GB · Debian 13 (agora em i7 · 32 GB; antes i3-8100 · 16 GB)

A máquina da RTX 2070 trocou de processador e memória: os resultados até 19/12/2026 foram feitos com i3-8100 e 16 GB de RAM; o teste de contexto dos 3 códigos e os seguintes, com i7 e 32 GB.

Parciais, salvos para revisão antes de subir para a `main`. Launcher 0.31.3, motor CUDA b13023.

- `v1/`: bateria v1 (19 perguntas) em cada modelo sozinho, com os ajustes das combinações salvas. Os arquivos `*-sozinho-*` usam as combinações "sozinho" novas (Qwen3-4B 32K f16, Coder-7B 32K f16, Jan-Nano 16K f16).
- `v1-conjuntos/`: bateria v1 pelo conjunto do launcher (Principal + Revisor e/ou Decisor). `*.events.jsonl` registra o que o Decisor conferiu e o que o Revisor refez. Só as 3 primeiras de 9 combinações estão aqui; o resto ainda está rodando.
- `ajustes/`: medições do ajuste de cada modelo sozinho (velocidade de geração e leitura, carga em ~80% do contexto, VRAM).
- `i7-32gb/`: a mesma placa com i7-9700K e 32 GB: combinações (v1), janelas de 192K e 256K, v2 curta no PolyStrata e no Magnitude, ajustes e teste de carga.
- `i7-32gb/cascade-3/`: Nemotron Cascade 3 em cinco ajustes de raciocínio e janelas cheias de 32K a 512K (26/12/2026).
- `i7-32gb/qwen4-niveis/`: Qwen4 no PolyStrata com o pensamento em `low`, `high`, `xhigh` e desligado (26/12/2026).
- `i7-32gb/inkling-niveis/`: Inkling 2 em `low`, `medium`, `high` e `xhigh`, com e sem o corte de raciocínio do servidor (26 e 27/12/2026).
- `i7-32gb/bonsai-ptq1/`: Ternary Bonsai 2.5 27B PTQ1_0 no motor PrismML, 51/52 e 9/10 (27/12/2026).
- `i7-32gb/loyal-6gb/`: Loyal 6GB, 43/52; não passou nos testes novos (27/12/2026).
- `i7-32gb/qwen4-fable5/`: Qwen4 Fable-5, 50/52, 3/10 nos testes novos e 2/8 em programação (27/12/2026).
- `i7-32gb/agent-venus/`: Agent-Venus 35B, 50/52, 4/10 nos testes novos e 4/8 em programação (27/12/2026).
- `i7-32gb/qwen4-programacao/`: Qwen4 original nos testes de programação, 6/8, e a comparação nas quatro máquinas (27/12/2026).
- `i7-32gb/programacao/`: Mistral 5 Nano 8/8, Inkling 2 6/8 e outros quatro modelos em programação (28/12/2026).
- `i7-32gb/contexto-maximo-e-sessoes/`: contexto máximo e várias conversas no Qwen4 Fable-5, no Agent-Venus e no Bonsai (28/12/2026).
- `i7-32gb/cubo-com-ferramentas/`: Qwen4 criando um cubo 3D com ferramentas, pelo OpenCode, em 256K: funciona, arrastar 90 de 108 (31/12/2026).
- `i7-32gb/cubo-sem-ferramentas/`: o mesmo cubo 3D em 13 modelos, sem ferramentas e com até três rodadas: nenhum passou; o melhor foi o Qwen4, com arrastar 90 de 108 (30 e 31/12/2026).
- `RESUMO.md`: tabela e revisão dos erros da primeira rodada.

Os erros de grafia em português, outro número na conta e erro comum citado na explicação são falsos erros do corretor da v1; a v2 corrige isso.
