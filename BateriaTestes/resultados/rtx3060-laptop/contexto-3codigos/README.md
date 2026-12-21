# Teste dos 3 códigos — RTX 3060 Laptop 6 GB (2026-12-21)

Ryzen 7 6800H, 31 GB de RAM, Windows 11, Docker e WSL desligados. Cada modelo sozinho; prompt de ~90% da janela.
llama.cpp b13023 (CUDA); PolyStrata 0.2.20-poly.16 (CUDA 13) com `--vram-pool --vram-reserve-mib 256`.
Orquestrador: `rodada-3codigos.js`; script do teste: `BateriaTestes/contexto-3codigos/contexto-3codigos.js`.

| Modelo | Motor | Maior janela que passou | Prompt (tokens) | Leitura | Até o 1º token | Geração com a janela cheia | Onde parou |
|---|---|---|---|---|---|---|---|
| **Tiel Coder 35B-A3B UD-Q3_K_XL** | PolyStrata, KV q8_0 | **~118K** | 116.863 | **1.378 tok/s** | 85 s | **18,3 tok/s** | ~236K com `--kv-resident 65536`: **3/3**, mas gera 7,7 tok/s (abaixo de 9) |
| Gemma 4 E4B Q4_K_M | llama.cpp | **128K** | 117.761 | 525 tok/s | 225 s | 20,8 tok/s | (maior janela testada) |
| Inkling 2 Mini UD-Q4_K_M | PolyStrata, KV q8_0 | ~118K | 113.772 | 300 tok/s | 380 s | 13,2 tok/s | ~236K: faltou VRAM |
| Qwen4 35B-A3B UD-IQ4_XS + MTP | llama.cpp (perfil salvo) | **128K** | 117.786 | 215 tok/s | 548 s | 12,3 tok/s | (maior janela testada) |
| Qwen2.5-Coder-7B Q4_K_M | llama.cpp | 32K acertou 3/3, mas **baixa velocidade** | 29.395 | 862 tok/s | 34 s | **3,9 tok/s** | KV de 32K não cabe na placa com o modelo |

Janelas menores (todas passaram 3/3):

| Modelo | Janela | Leitura | Geração com a janela cheia |
|---|---|---|---|
| Gemma 4 E4B | 32K / 64K | 1.614 / 972 tok/s | 51,1 / 41,2 tok/s |
| Qwen4 | 32K / 64K | 225 / 223 tok/s | 22,9 / 15,2 tok/s |
| Tiel (KV q8_0) | ~59K | 1.569 tok/s | 27,9 tok/s |
| Inkling 2 (KV q8_0) | ~57K | 606 tok/s | 17,6 tok/s |

Observações:
- **KV em q8_0 no PolyStrata** foi o que fez o Tiel e o Inkling passarem de ~60K para ~118K (com fp16 faltou VRAM para crescer o cache em ~118K; arquivos `*-rodada1-kvfp16.jsonl`). No Inkling, a leitura também quase dobrou (335 → 606 tok/s em ~57K).
- A primeira rodada do Qwen4 (`qwen4-rodada1-kvfp16.jsonl`) foi abortada pela proteção de RAM do script por engano: o modelo é mapeado do disco e a RAM "disponível" do Windows cai perto de zero sem risco. Refeito com `MIN_RAM_GB=0`.
- O Tiel no PolyStrata gera 35–47 tok/s com prompt curto quando aberto com `--max-context 262144`, contra 56–58 tok/s com 16K: a janela grande custa velocidade mesmo vazia.
- **Tiel em ~236K (243.795 tokens) com `--kv q8_0 --kv-resident 65536`** (64K células do cache na VRAM, o resto lido da RAM): achou os 3 códigos. Leitura 475 tok/s em 513 s (8,5 min); geração com a janela cheia 7,7 tok/s, abaixo do mínimo de 9 tok/s, então fica como **baixa velocidade** nesse tamanho. RAM livre no piso de ~3 GB que o PolyStrata mantém (ele liberou memória duas vezes). Arquivo `tiel-236k-kvresident.jsonl`. O orquestrador aceita agora `POLY_EXTRA`, `CPT_TIEL` e `SUFIXO`.
