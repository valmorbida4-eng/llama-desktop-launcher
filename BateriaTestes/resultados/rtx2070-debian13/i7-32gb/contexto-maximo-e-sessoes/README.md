# Contexto máximo e várias conversas (RTX 2070 de 8 GB, i7, 32 GB)

28/12/2026. Debian 13, i7-9700K, placa em 165 W. PolyStrata poly.17 no Fable-5 e no Agent-Venus; motor da PrismML no Bonsai. Passar é achar os 3 códigos escondidos em todas as janelas, cheias ao mesmo tempo. **Passaram 10 de 15**, com uma medida por caso.

## Uma conversa

| Modelo | Contexto | KV | Resultado | Espera até responder | Geração com a janela cheia |
|---|---|---|---|---|---|
| Qwen4 Fable-5 IQ4_XS | 1 × 256K | q8_0 | passou | 365,8 s | 35,1 tok/s |
| Qwen4 Fable-5 IQ4_XS | 1 × 320K | q8_0 | passou | 472 s | 31,8 tok/s |
| Qwen4 Fable-5 IQ4_XS | 1 × 512K | q4_0 | faltou VRAM | – | – |
| Agent-Venus 35B IQ4_XS | 1 × 256K | q8_0 | passou | 373,6 s | 32,1 tok/s |
| Agent-Venus 35B IQ4_XS | 1 × 320K | q8_0 | faltou VRAM | – | – |
| Agent-Venus 35B IQ4_XS | 1 × 512K | q4_0 | faltou VRAM | – | – |
| Ternary Bonsai 2.5 27B PTQ1_0 | 1 × 128K | q4_0 | não abriu | – | – |
| Ternary Bonsai 2.5 27B PTQ1_0 | 1 × 96K | q4_0 | passou | 451,2 s | 15 tok/s |

## Várias conversas

Velocidade de cada conversa em tok/s (mediana), conforme quantas estão em uso.

| Modelo | Conversas × contexto | KV | 1 | 2 | 4 | Todas cheias | Maior espera |
|---|---|---|---|---|---|---|---|
| Qwen4 Fable-5 IQ4_XS | 2 × 128K | q8_0 | 83 | 28,8 | – | passou | 344,4 s |
| Qwen4 Fable-5 IQ4_XS | 4 × 64K | q8_0 | 78,5 | 29,4 | 17,1 | passou | 355,7 s |
| Agent-Venus 35B IQ4_XS | 2 × 128K | q8_0 | 67,8 | 28,9 | – | falhou em 1 janela | 372 s |
| Agent-Venus 35B IQ4_XS | 4 × 64K | q8_0 | 64,9 | 25,7 | 16,2 | passou | 394,1 s |
| Ternary Bonsai 2.5 27B PTQ1_0 | 2 × 20K | q8_0 | 45 | 20 | – | passou | 85 s |
| Ternary Bonsai 2.5 27B PTQ1_0 | 2 × 32K | q4_0 | 44,6 | 20,9 | – | passou | 173,3 s |
| Ternary Bonsai 2.5 27B PTQ1_0 | 4 × 16K | q4_0 | 44,5 | 21 | 12,1 | passou | 125,4 s |

- **Várias conversas não rendem mais no total.** No Fable-5, a soma cai de 83 tok/s com uma para 53 com duas e 49 com quatro.
- **A folga de memória é pequena.** O Fable-5 passou em 320K e em 2 × 128K, onde o Agent-Venus ficou sem VRAM; uma repetição pode dar outro resultado.
- **Bonsai:** 96K usou `-ub 64`.
