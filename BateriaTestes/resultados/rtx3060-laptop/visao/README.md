# Tiel lendo imagens e PDFs — RTX 3060 Laptop 6 GB (2026-12-21)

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

Arquivos:
- `teste-visao.js`: sobe o PolyStrata com a entrada `vision` e roda os casos. Variáveis: `DOC=nota`, `AMPLIADA=1`, `VGPU=1` e `VTOK`.
- `estragar.ps1`: gera as versões surradas.
- `ampliar.ps1`: amplia as imagens antes do envio.
- `resultados-visao.jsonl`: respostas completas.
- HTML e PDF de origem.
