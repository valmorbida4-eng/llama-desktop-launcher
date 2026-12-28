# Placas alugadas (Vast.ai e Hostinger)

Medidas de 24 a 28/12/2026. As pastas com `deepseek-hy4` são do DeepSeek 4.1 Flash e do Hy4.1 Flash; as com `par-qwen4-nano`, do Qwen4 e do Mistral 5 Nano juntos ([COMPARACAO-PAR-QWEN4-NANO.md](COMPARACAO-PAR-QWEN4-NANO.md)). Comece por [COMPARACAO-DAS-PLACAS.md](COMPARACAO-DAS-PLACAS.md), [COMPARACAO-MUSE-GLIMMER.md](COMPARACAO-MUSE-GLIMMER.md) e [COMPARACAO-NANO-Q4.md](COMPARACAO-NANO-Q4.md). As pastas com `muse-` são do Muse-Glimmer; as com `qualidade`, das notas nos 5 testes novos, na v1 e na v2 longa; as com `cascade3`, do Nemotron-Labs-Cascade-3-30B-A3B (`-nvidia` usa a temperatura e o top_p recomendados pela NVIDIA); a `rtx5090-32gb-hostinger`, da RTX 5090 da Hostinger, dividida com outros clientes: as notas valem, as velocidades não representam a placa; a `rtx3090-24gb-pensamento-limitado`, do Cascade 3 e do Nemotron 3.5 Lightning com o raciocínio limitado; as com `nano-q4`, do Mistral 5 Nano 95B em 4 bits; a `rtx3090-24gb-nano-niveis`, do mesmo arquivo com o pensamento em `low` e `max`; as com `nano-ctx`, dos contextos de 128K a 512K; as com `basalt` e `magnitude`, desses motores.

**Atenção nos 5 testes novos:** o PolyStrata e o Basalt encerram o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e mandam o modelo responder. No llama.cpp, o raciocínio vai até os 30.000 e, se não terminar, a resposta conta como cortada. Por isso "nenhuma cortada" nos resumos não quer dizer raciocínio completo.

Em cada pasta: `RESUMO.md`, `ficha.json` (máquina), `velocidade.jsonl`, `sessoes.jsonl`, as baterias e `contexto-3codigos/`. O `energia.csv`, quando existe, traz uso, clock, potência e temperatura a cada 5 s, sem cabeçalho.

**Clock travado pelo dono da máquina:** `muse-teslap40-24gb` (544 MHz) e `muse-rtx4090-24gb` (2.040 MHz). As duas foram refeitas em máquinas normais: use `muse-teslap40-24gb-b` e, para a Q5 na RTX 4090, `muse-rtx4090-24gb-q5`. As pastas antigas ficam só como registro. `teslap40-24gb-launcher` não gravou o clock e provavelmente tem o mesmo problema.

Cada placa estava em outro computador, então a velocidade dos modelos que usam RAM é aproximada.
