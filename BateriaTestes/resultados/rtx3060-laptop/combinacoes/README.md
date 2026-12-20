# Combinações testadas na RTX 3060 Laptop (6 GB)

`combinacoes-rtx3060.json` está no formato de exportação do launcher (`llama-launcher-combinacoes`, versão 1). Importe em **Combinações → Importar**. O arquivo foi reimportado com `combinations.fromFile` do próprio launcher, sem erros.

| Combinação | Motor do principal | Revisora / decisor | Principal | Revisora | Decisão | RAM livre |
|---|---|---|---|---|---|---|
| Qwen4 + revisora Gemma E4B + decisor lev (GPU integrada) | llama.cpp CUDA | Vulkan0 (Radeon integrada) | 30–36 tok/s | 15,5 tok/s | ~1,1 s | 9,3 GB |
| Qwen4 + revisora Gemma E4B + decisor lev (CPU) | llama.cpp CUDA | CPU | 31–33 tok/s | 12–13 tok/s | ~4,2 s | 9,5 GB |
| Qwen4 sozinho (16K, MTP) | llama.cpp CUDA | — | 32–38 tok/s | — | — | ~20 GB |
| Tiel Coder 35B-A3B + revisora + decisor (CPU) | PolyStrata | CPU | 49–67 tok/s | 12–13 tok/s | ~4,2 s | 0,2–1 GB |
| Inkling 2 Mini + revisora + decisor (CPU) | PolyStrata | CPU | 27–28 tok/s | 12 tok/s | ~4,1 s | 0,7–1,5 GB |

- As três primeiras abrem direto no launcher. A primeira é a que ficou configurada nesta máquina.
- As do Tiel e do Inkling (`engine: strata`) servem de referência: aqui rodaram no PolyStrata 0.2.20-poly.16, que o launcher ainda não sobe. As configs do PolyStrata estão em `../polystrata/`.
- O `host` do revisor e do decisor foi exportado como `127.0.0.1`. Na máquina de teste ele era o endereço da rede privada, com chave de API.
- `exportar-combos.js` gera o arquivo a partir do `settings.json`, usando as funções `normalize` e `toFile` do launcher.
