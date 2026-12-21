# Leitores de imagem: Tiel, Qwen4 e Gemma E4B — RTX 3060 Laptop 6 GB (2026-12-21)

Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL com o leitor de imagem `mmproj-BF16.gguf` (0,9 GB, do repositório do modelo) no PolyStrata 0.2.20-poly.16. O leitor rodou na CPU (8 threads, até 1.024 tokens por imagem), com contexto de 32K. Os documentos são fictícios, gerados para o teste, com valores conhecidos, e a correção foi automática, campo a campo. Relatório visual: `relatorio.html` (abre com as imagens de `img/`).

| Documento | Certos | Ilegível (null) | Errados | Tempo |
|---|---|---|---|---|
| Romaneio em PDF, texto via `pdftotext` | **18/18** | 0 | 0 | 15 s |
| Romaneio, PNG nítido | **18/18** | 0 | 0 | 19 s |
| Romaneio, foto levemente degradada | **18/18** | 0 | 0 | 18 s |
| Nota de transporte nítida (3 campos à mão) | **15/17** | 1 | 1 | 22 s |
| Nota surrada | 2/17 (ampliada: 5) | 7 (5) | **8 (7)** | 52 s (63 s) |
| Nota muito ruim | 0/17 (0) | 16 (17) | 1 (0) | 18 s (35 s) |
| Nota em xerox de fax | 2/17 (5) | 3 (1) | **12 (11)** | 56 s (63 s) |

- PDF gerado por sistema: extrair o texto e mandar como texto. Não precisa do leitor de imagem.
- Imagem limpa: o leitor funciona, inclusive com letra de mão. Errou um caractere da placa e não leu "Marcos".
- Papel gasto, manchado ou xerox: **o modelo inventa valores plausíveis** (placa, data, peso, frete), mesmo instruído a usar null. Não usar sem revisão humana. Pedir campos de conferência (peso − descontos = final, quebra × tolerância) ajuda a detectar leitura ruim.
- Ampliar a imagem 2,5× leva os tokens de imagem de ~220 ao limite de 1.024, mas só melhora de 2 para 5 campos certos. O limite é o leitor deste modelo, não a resolução.

## Comparação com Qwen4 e Gemma E4B (llama.cpp b13023 CUDA)

Mesmos documentos e pedido. Qwen4-35B-A3B-UD-IQ4_XS + `mmproj-F16` (0,9 GB) e gemma-4-E4B-it-Q4_K_M + `mmproj-F16` (1 GB), leitor na GPU, contexto de 32K, sem raciocínio (`enable_thinking: false`). Qwen4 sem MTP. Gemma com `--image-max-tokens 1120` (o padrão de 280 deu o mesmo resultado, exceto um JSON inválido); Qwen4 com o padrão de 2.116 (4.096 deu o mesmo).

| Documento | Qwen4 | Gemma E4B | Tiel |
|---|---|---|---|
| Romaneio, PDF via texto | 18/18 | 18/18 · 4 s | 18/18 |
| Romaneio, PNG nítido | **18/18** | 14/18 (separador de milhar: 41.380 → 41,38) | 18/18 |
| Romaneio, foto degradada | **18/18** | 17/18 | 18/18 |
| Nota nítida (3 campos à mão) | **17/17** | **17/17** | 15/17 |
| Nota surrada (ampliada) | 2 ok · 8 err (7 ok · 7 err) | 3 ok · 5 err (4 ok · 8 err) | 2 ok · 8 err (5 ok · 7 err) |
| Nota muito ruim | tudo null | tudo null | 16 null · 1 err |
| Nota xerox (ampliada) | 1 ok · 11 err (5 ok · 9 err) | 0 ok · 7 err (0 ok · 9 err) | 2 ok · 12 err (5 ok · 11 err) |
| Tempo por documento | 10–15 s (35–53 s no 1º e em imagem grande) | **3–5 s** | 15–63 s (leitor na CPU) |

- **Qwen4:** o único sem erro em documento limpo. Usa o mesmo tipo de leitor do Tiel, mas no llama.cpp roda na GPU e recebe mais tokens por imagem, o que ajuda nas imagens ampliadas.
- **Gemma E4B:** 10× mais rápida, boa para triagem. Lê a letra de mão, mas confunde o separador de milhar (pedir pesos em kg sem ponto). Nos surrados inventa menos, mas também acerta menos.
- **Nenhum dos três** serve para nota gasta ou xerox sem revisão humana: todos inventam valores plausíveis.

Arquivos:
- `teste-visao.js`: sobe o PolyStrata com a entrada `vision` (padrão, Tiel) ou o llama.cpp com `--mmproj` (`MOTOR=llama MODELO=gemma-e4b|qwen4`) e roda os casos. Variáveis: `DOC=nota`, `AMPLIADA=1`, `VGPU=1`, `VTOK`, `IMGMAX` (`--image-max-tokens`) e `MMPROJ_CPU=1`.
- `rodar-visao-llama.sh`: roda os três grupos (romaneio, nota, nota ampliada) de um modelo no llama.cpp.
- `estragar.ps1`: gera as versões surradas.
- `ampliar.ps1`: amplia as imagens antes do envio.
- `resultados-visao.jsonl`: respostas completas.
- HTML e PDF de origem.
