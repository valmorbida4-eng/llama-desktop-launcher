# Mistral 5 Nano com leitor de imagem em 128K, 256K e 512K

RTX 2070 8 GB (VM Linux, 32 GB de RAM), 29/12/2026. NemoChonk 95B UD-IQ2_XXS no PolyStrata poly.18, leitor de imagem BF16 no processador, 1.024 tokens por imagem. Uma foto de romaneio fictício, 3 dados pedidos, conversa curta.

| Configuração | Resposta | 1ª imagem | Mesma imagem de novo | Texto antes | Texto logo depois |
|---|---|---|---|---|---|
| 128K | certa | 38,2 s | 2,2 s | 51,3 tok/s | 35,6 tok/s |
| 256K | certa | 30,4 s | 2,4 s | 50,2 tok/s | 44,0 tok/s |
| 512K | certa | 38,2 s | 2,3 s | 48,4 tok/s | 42,3 tok/s |
| 128K e decisor no processador | certa | 61,5 s | 2,7 s | 28,5 tok/s | 16,2 tok/s |

- **Com o decisor aberto, as primeiras respostas são lentas.** Em sequência, sem imagem: 12,6, 19,0, 14,5, 21,4, 30,5 e 32,1 tok/s, com a leitura do disco caindo de 2,1 para 0,1 GB. Com o leitor aberto chegou a 45 a 50 tok/s e, com ele fechado, ficou de 46,6 a 50,2. Isso indica que o arquivo do Nano estava sendo relido do disco, porque nem tudo cabe em 32 GB de RAM.
- **Decisor:** a primeira decisão após a imagem levou 24,7 s; a seguinte, 1,6 s.
- **Não testado:** imagem com a janela cheia.

Medidas: `tres-contextos.txt` e `com-decisor.txt`.
