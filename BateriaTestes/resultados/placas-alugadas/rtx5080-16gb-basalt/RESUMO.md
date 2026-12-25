# NVIDIA GeForce RTX 5080 (16303 MiB): notas de qualidade

AMD Ryzen 7 7700X 8-Core Processor, 15 núcleos, 59.4 GB de RAM, PCIe gen 5 x16 (máx x16), driver 620.73.04, limite 360.00 W. Tempo de máquina: 11 min; custo: US$ 0,23.

Alertas: disco livre 96 GB: o roteiro pede 120

As perguntas e os corretores rodaram no computador do dono dos testes; a placa alugada só serviu o modelo, por túnel SSH. Por isso os tempos incluem o atraso da internet, pequeno perto do tempo de resposta.

| Modelo | Motor | Contexto | 5 testes novos | v1 | v2 curta | v2 longa | VRAM MiB | Minutos nas baterias |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-STQ-3.000bpw | basalt-0.11.0 | 65536 | 6/10 | — | 12/12 | — | 15128 | 3,8 |

## Os 5 testes novos

Só a nota 100 conta como acerto. Cada casa mostra as rodadas 1 e 2: ✓ é nota 100; número é a nota parcial de uma resposta errada; "cortado" é resposta que bateu em 30.000 tokens; "tempo" é resposta que passou de 900 s. Cortado e tempo não são respostas erradas.

| Modelo | l-razao | l-deps-semver | l-mcdc | l-conciliacao-regras | l-agenda | Acertos | Tokens | Minutos |
|---|---|---|---|---|---|---|---|---|
| Qwen4-35B-A3B-STQ-3.000bpw | ✓ / ✓ | 93 / ✓ | 67,23 / 0 | ✓ / ✓ | 23,33 / ✓ | 6/10 | 106.652 | 3,6 |

## Falhas nas baterias

- Qwen4-35B-A3B-STQ-3.000bpw, v2-curta: nenhuma

## Velocidade

- Qwen4-35B-A3B-STQ-3.000bpw (basalt-0.11.0): perguntas comuns 484,2 tok/s; texto previsível 514,6 tok/s; leitura 6849,4 tok/s; 15122 MiB.
  - Conversas ao mesmo tempo: 1 = 445,8 tok/s cada, 447,6 somados; 2 = 196,8 tok/s cada, 380,1 somados; 4 = 214,8 tok/s cada, 847 somados.
  - Contexto 32K: passa (3/3 códigos, 370,3 tok/s)
  - Contexto 64K: passa (3/3 códigos, 338 tok/s)
  - Contexto 128K: passa (3/3 códigos, 468,8 tok/s)
- Qwen4-35B-A3B-UD-IQ4_XS (polystrata-0.2.20-poly.17): perguntas comuns 217,9 tok/s; texto previsível 330,1 tok/s; leitura 5398,8 tok/s; 15614 MiB.

Clock sob carga: clock em carga: medio 2831, maior 2902, limite da placa 3090 MHz (93%); pico 326 W; 31 medidas, 0 sem motivo -> normal

## Observações

- Basalt contra PolyStrata na mesma máquina, em perguntas comuns: 484,2 contra 217,9 tok/s (2,2 vezes). Os arquivos são diferentes (STQ de 3,0 bits e UD-IQ4_XS), porque cada motor só abre o seu formato: a comparação é entre os melhores ajustes de cada um, não entre motores com o mesmo arquivo.
- Velocidade, conversas e contexto foram medidos dentro da própria máquina, sem passar pela internet. A v2 curta e os 5 testes novos rodaram por túnel SSH.
- Com 2 conversas, cada uma ficou mais lenta (196,8 tok/s) do que com 4 (214,8 tok/s). Foi uma medida só; não usar para concluir nada sobre 2 conversas.
- O Qwen4 no Basalt usa também a RAM do computador: 11 GB com 28K de contexto e quase 16 GB com 128K. Em um PC com menos RAM ou PCIe mais lento, a velocidade pode ser menor.
- O arquivo do Basalt é o mesmo usado na RTX 5060 Ti (STQ de 3,0 bits).
- **Raciocínio encerrado pelo motor:** o PolyStrata e o Basalt encerram o raciocínio perto de 22.500 tokens (75% do limite de 30.000) e forçam a resposta final. Isso não aparece como "cortado". Nesta placa atingiu 3 respostas do Qwen4 STQ 3,0 bits nos 5 testes, todas erradas.
