# Estabilidade do PC (i7-9700K, 32 GB, RTX 2070) em 23 e 24/12/2026

BIOS 3202, CPU limitada a 70 W. Horários de Brasília.

| Teste ou queda | Placa | Resultado |
|---|---|---|
| Carga de 30 min (CPU e memória, só placa, tudo junto), de manhã | 175 W | passou |
| 16:42, carregando o Qwen4 | limite de 165 W | reiniciou sozinho; CPU 66 °C, placa 57 °C |
| 18:40, começo da v2 longa do Ornith | limite de 165 W | reiniciou sozinho; CPU 74 °C, placa 60 °C |
| Memória pelo Linux: 28 GB por 60 min | parada | passou: 79,9 TB gravados e lidos, 0 erros |
| 20:40, fim da v1 do Ornith no PolyStrata | limite de 125 W | reiniciou sozinho; CPU 78 °C, placa 64 °C |
| 24/12 às 03:00, Qwen4 LoRA 128K, 6h20 depois de ligar | limite de 125 W | reiniciou sozinho; CPU 73 °C, placa 64 °C |
| 24/12 às 04:21, começo da v2 longa do Bonsai, 1h20 depois de ligar | limite de 125 W | reiniciou sozinho; CPU 82 °C, placa 61 °C |
| 24/12 às 09:15, v2 longa do Bonsai, 18 min de carga | limite de 125 W | reiniciou sozinho; CPU 75 °C, placa 60 °C |
| **24/12, 09:18 às 20:08, mesma carga com a CPU limitada a 75% da velocidade** | limite de 125 W | **passou: 10h47 sem reiniciar**; CPU até 81 °C, placa até 65 °C, pico de 135 W |

Os logs do sistema das quedas das 16:42 e das 18:40 não têm erro de placa, processador, memória ou disco; os das quedas seguintes não foram lidos. As quedas da tabela foram com placa e CPU em carga juntas. A causa não está confirmada; a suspeita principal é a fonte.

Os resultados gravados antes de cada queda são válidos. As respostas em andamento foram descartadas.

O corte de velocidade (`max_perf_pct` em 75, de 4,9 para 3,7 GHz) foi mantido. Uma rodada sem queda é um bom sinal, não uma prova, e a causa continua sem confirmação: fonte, cabos, tomada ou placa-mãe.
