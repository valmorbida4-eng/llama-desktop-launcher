# DeepSeek 4.1 Flash e Hy4.1 Flash na RTX 5060 Ti de 16 GB

27/12/2026, máquina alugada (Vast.ai), PCIe 3.0 x8. Motor Strata 0.1.96 pelo launcher 0.45.0. Só velocidade e contexto; as notas são da [RTX 3090](../rtx3090-24gb-deepseek-hy4/README.md).

| | DeepSeek 4.1 Flash (IQ1_S) | Hy4.1 Flash (IQ2_CH) |
|---|---|---|
| Conversa curta | **24,5 tok/s** | 17,4 tok/s |
| Texto de 256K, códigos achados | 3 de 3 | 3 de 3 |
| Leitura | 518,5 tok/s | 226,9 tok/s |
| Espera até responder | 482,6 s | 1101,2 s |
| Geração com a janela cheia | 19,1 tok/s | 15,4 tok/s |
| VRAM com 256K | 15 GiB | 15 GiB |
| RAM do modelo | 89 a 96 GiB | 54 a 55 GiB, contando o arquivo em cache |
| Disco | 223 GB | 127 GB |

- **256K é o máximo prático em 16 GB.** O Strata não abre o DeepSeek acima disso nesta placa. O Hy4.1 abre em 512K, mas a leitura ficou lenta demais e foi interrompida.
- **RAM:** a máquina tinha muito mais do que o necessário. Um PC com menos RAM não foi testado; para o DeepSeek, conte com 128 GB.
- 64K e 128K não foram medidos, porque 256K passou.
