# Resultados: RTX 3060 Laptop 6 GB · Ryzen 7 6800H · Windows

Parciais, salvos para revisão antes de subir para a `main`. Motor CUDA b13023, contexto de teste 12K.

- `v1/`: bateria v1 (19 perguntas). `velocidade.jsonl` tem as medições de ajuste de `-fitt` e `-ub`.
- `v2-curta/` e `v2-longa/`: bateria v2 (12 e 25 perguntas).
- `RESUMO.md`: tabela e revisão dos erros.

Os scripts que geraram estes arquivos estão em `../../windows/`. O Inkling 2 Mini ainda estava rodando quando estes arquivos foram salvos.

## Registros de VRAM e configurações

- `vram/<bateria>/`: VRAM usada na placa (MiB, uma medição por linha, sem cabeçalho) durante cada bateria. O arquivo `*.vram-ps.csv` traz hora, VRAM e RAM livre. A placa tem 6 GB.
- `contexto-3codigos/tiel-ctx.json` e `inkling-ctx.json`: última configuração do PolyStrata usada no teste dos 3 códigos (janela de 262.144). As janelas menores mudavam `--max-context`; veja `rodada-3codigos.js`.

- `qwen4-niveis/`: Qwen4 no PolyStrata com o pensamento em `low`, `high`, `xhigh` e desligado (26/12/2026).

## Modelos ajustados para código (27/12/2026)

Qwen4 Fable-5 e Agent-Venus comparados com o Qwen4 original, com 4 testes de programação: [modelos-de-codigo](modelos-de-codigo/README.md).

Inkling 2 (5/8) e Tiel (4/8) nos mesmos testes, em 28/12/2026: [programacao-tiel-inkling](programacao-tiel-inkling/README.md).
