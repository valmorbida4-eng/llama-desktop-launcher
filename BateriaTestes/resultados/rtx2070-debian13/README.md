# Resultados: RTX 2070 8 GB · Debian 13 (agora em i7 · 32 GB; antes i3-8100 · 16 GB)

A máquina da RTX 2070 trocou de processador e memória: os resultados até 19/12/2026 foram feitos com i3-8100 e 16 GB de RAM; o teste de contexto dos 3 códigos e os seguintes, com i7 e 32 GB.

Parciais, salvos para revisão antes de subir para a `main`. Launcher 0.31.3, motor CUDA b13023.

- `v1/`: bateria v1 (19 perguntas) em cada modelo sozinho, com os ajustes das combinações salvas. Os arquivos `*-sozinho-*` usam as combinações "sozinho" novas (Qwen3-4B 32K f16, Coder-7B 32K f16, Jan-Nano 16K f16).
- `v1-conjuntos/`: bateria v1 pelo conjunto do launcher (Principal + Revisor e/ou Decisor). `*.events.jsonl` registra o que o Decisor conferiu e o que o Revisor refez. Só as 3 primeiras de 9 combinações estão aqui; o resto ainda está rodando.
- `ajustes/`: medições do ajuste de cada modelo sozinho (velocidade de geração e leitura, carga em ~80% do contexto, VRAM).
- `RESUMO.md`: tabela e revisão dos erros da primeira rodada.

Os erros de grafia em português, outro número na conta e erro comum citado na explicação são falsos erros do corretor da v1; a v2 corrige isso.
