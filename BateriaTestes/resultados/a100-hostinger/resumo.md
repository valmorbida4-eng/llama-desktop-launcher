# A100 80 GB · Hostinger · 24/12/2026

VM com 2 núcleos de CPU, 64 GB de RAM, Ubuntu 24.04, driver 580.173.02, 179 créditos/h. Magnitude 0.3.51 e llama.cpp b13559 (CUDA 12.8), com o mesmo arquivo: Gemma 4 26B-A4B QAT UD-Q4_K_XL, janela de 262144 tokens, uma sessão.

**O Magnitude usou a GPU desta VM** ("CUDA acceleration · in use"), ao contrário da RTX 4090 da Hostinger. Não apareceram as pausas de GPU vistas na 4090.

| Medida | Magnitude (sem acelerador) | llama.cpp sem MTP | llama.cpp com MTP |
|---|---|---|---|
| Geração, prompt curto: mediana (tok/s) | 141,6 | 148,3 | 173,0 |
| Geração, prompt curto: melhor rodada (tok/s) | 147,4 | 148,6 | 173,9 |
| Leitura de 33 mil tokens (tok/s) | 5681 | 5635 | 5637 |
| Leitura de 130 mil tokens (tok/s) | 3102 | 3444 | 3442 |
| Leitura de 248 mil tokens (tok/s) | 2061 | 2319 | 2315 |
| 3 códigos (4, 33, 130 e 248 mil tokens) | 4/4 | 4/4 | 4/4 |
| v1 | 15/16 | não medido | 15/16 |
| v2 curta | 12/12 | não medido | 12/12 |
| VRAM pico (MiB) | 23491 | 19533 | 19967 |

- **Geração:** pela mediana, o Magnitude fica uns 5% atrás do llama.cpp sem MTP, e o llama.cpp com MTP gera uns 22% mais rápido que o Magnitude. São 12 rodadas do Magnitude, 9 do llama.cpp sem MTP e 6 com MTP. O campo `genTps` de `results.jsonl` guarda a melhor de 3 rodadas; todas estão em `runs`. A primeira rodada com MTP (72,2) inclui uma pausa de 6 s na primeira execução.
- **Acelerador:** o Magnitude não encontrou um acelerador compatível com este GGUF e rodou sem ele. A comparação de motor para motor é com o llama.cpp sem MTP.
- **v1:** o Magnitude perdeu `formato-json` por escrever "Camberra", grafia correta em português que o corretor não aceita. O llama.cpp perdeu `codigo-cpf` porque bateu no limite de 3000 tokens ainda raciocinando.
- **Contexto longo:** a geração depois de 130 e 248 mil tokens foi medida em respostas de menos de 30 tokens, então serve só como indicação: Magnitude 68 e 48; llama.cpp sem MTP 85 e 62.
- **Configuração:** o llama.cpp usou cache KV em 8 bits (`q8_0`), `-b 2048 -ub 2048`, 2 threads. O formato do cache do Magnitude não foi conferido.
- **Primeira execução:** o Magnitude levou 7 min 22 s até o primeiro token, calibrando a GPU. O llama.cpp levou cerca de 1 min até o primeiro token, provavelmente compilando os kernels.
- **llama.cpp CUDA 13.5 falhou** nesta placa com este driver: `the provided PTX was compiled with an unsupported toolchain`. O pacote CUDA 12.8 da mesma versão funcionou. As quatro linhas de erro e VRAM das 01:07 em `results.jsonl` são dessa falha.
