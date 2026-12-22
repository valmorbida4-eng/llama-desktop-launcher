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

## OCRs dedicados e Qwen4 da nuvem (2026-12-22)

Limpos: 53 campos em 3 documentos. Gastos: 102 campos (3 notas, tamanho normal e ampliadas). O restante ficou null.

| Leitor | Limpos certos | Limpos errados | Gastos certos | Gastos errados |
|---|---|---|---|---|
| Qwen4 local | 53 | 0 | 15 | 35 |
| Qwen4 nuvem, com raciocínio | 53 | 0 | 23 | 26 |
| Qwen4 nuvem, sem raciocínio | 52 | 0 | 18 | 39 |
| LightOnOCR-3 4B * | 53 | 0 | 5 | 19 |
| Chandra OCR 2 * | 52 | 1 | 2 | 8 |
| Tiel | 51 | 1 | 14 | 39 |
| PaddleOCR-VL 1.8 * | 50 | 3 | 1 | 2 |
| Gemma E4B | 48 | 5 | 7 | 29 |

\* OCR transcreve (llama.cpp) e o Qwen4 local monta o JSON. Nuvem: OpenRouter pelo opencode, primeira de duas rodadas. Qwen4 local **com** raciocínio, só nas ampliadas: surrada 7/17 (4 erros), xerox 4/17 (10 erros).

Conferência simulada (aceita só quando os dois concordam):

| Par | Limpos certos | Limpos errados | Gastos certos | Gastos errados |
|---|---|---|---|---|
| Qwen4 + Chandra | 51 | 0 | 0 | 1 |
| Qwen4 + LightOnOCR | 48 | 0 | 0 | 3 |
| Qwen4 + PaddleOCR | 45 | 0 | 1 | 0 |
| Qwen4 + Gemma E4B | 43 | 0 | 4 | 4 |

- A versão da nuvem também inventa: o problema não é só a quantização local.
- Os OCRs inventam menos porque, quando não leem, entram em repetição ou devolvem pouco texto.
- Datas em ISO passaram a valer como certas; todas as respostas foram reavaliadas (`reavaliar.js`).

## Outros modelos da nuvem (2026-12-22)

OpenRouter pelo opencode, 2 rodadas (um número só vale para as duas), raciocínio padrão. Custo com as tentativas repetidas.

| Modelo da nuvem | Limpos: certos (de 53) | Limpos: errados | Gastos: certos (de 102) | Gastos: errados | Centavos de US$ por documento |
|---|---|---|---|---|---|
| Claude Sonnet 5.6 | 53 | 0 | 46 e 46 | 2 e 1 | ~1,0 |
| Gemini Helium | 53 | 0 | 57 e 57 | 19 e 14 | ~12 |
| Gemini 3.8 Flash | 53 | 0 | 46 e 51 | 41 e 38 | ~2,5 |
| Claude Haiku 5.5 | 51 e 52 | 2 e 0 | 23 e 23 | 20 e 16 | ~0,1 |
| Qwen4 com raciocínio | 53 | 0 | 23 e 20 | 26 e 27 | ~0,2 |
| DeepSeek 4.1 Flash 1214 | 53 | 0 | 24 e 17 | 34 e 42 | ~0,5 |
| Qwen4 sem raciocínio | 52 e 53 | 0 | 18 e 14 | 39 e 44 | ~0,02 |
| GPT-6 Luna | 53 | 0 | 6 e 3 | 4 e 6 | ~0,1 |

| Par (só aceita se concordam) | Limpos: certos (de 53) | Limpos: errados | Gastos: certos (de 102) | Gastos: errados |
|---|---|---|---|---|
| Sonnet 5.6 + Gemini Helium | 52 | 0 | 40 | 0 |
| Sonnet 5.6 + Gemini 3.8 Flash | 52 | 0 | 33 | 1 |
| Sonnet 5.6 + Haiku 5.5 | 50 | 0 | 15 | 0 |
| Sonnet 5.6 + Qwen4 local | 51 | 0 | 9 | 0 |

- Resposta que passou do tempo conta como em branco (`sem_resposta`), não como inventada. 10 casos do Gemini e do DeepSeek passaram de 150 s e foram repetidos com 300 s; vale a última tentativa.
- `resumo-nuvem.js` refaz a soma. `nuvem-par.js` aceita `MODELO_OR`, `NOME`, `CFG`, `LIMITE_S` e `SO`.

Arquivos:
- `teste-visao-nuvem.js` e `nuvem-par.js`: Qwen4 da OpenRouter. `ocr-transcrever.js` e `ocr-estruturar.js`: OCRs. `conferencia.js`: pares.
- `teste-visao.js`: sobe o PolyStrata com a entrada `vision` (padrão, Tiel) ou o llama.cpp com `--mmproj` (`MOTOR=llama MODELO=gemma-e4b|qwen4`) e roda os casos. Variáveis: `DOC=nota`, `AMPLIADA=1`, `VGPU=1`, `VTOK`, `IMGMAX` (`--image-max-tokens`) e `MMPROJ_CPU=1`.
- `rodar-visao-llama.sh`: roda os três grupos (romaneio, nota, nota ampliada) de um modelo no llama.cpp.
- `estragar.ps1`: gera as versões surradas.
- `ampliar.ps1`: amplia as imagens antes do envio.
- `resultados-visao.jsonl`: respostas completas.
- HTML e PDF de origem.
