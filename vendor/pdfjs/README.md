# pdf.js (pdfjs-dist 6.5.438, build legacy)

Leitor de PDF da Mozilla (Apache-2.0, ver `LICENSE`), usado pela página de conversa do Strata para extrair o texto
de PDFs anexados no próprio navegador. Origem: pacote npm `pdfjs-dist@6.5.438`, arquivos `legacy/build/pdf.min.mjs` e
`legacy/build/pdf.worker.min.mjs`, sem alterações. O launcher serve esses arquivos em `/_chat/` (scripts/build.js
copia esta pasta para `build/app/vendor/pdfjs`). Para atualizar: `npm pack pdfjs-dist@<versão>` e copie os mesmos arquivos.
