# DeepSeek 4.1 Flash, Hy4.1 Flash, Muse Glimmer e Qwen4 na RTX 3090 de 24 GB

27/12/2026, máquina alugada (Vast.ai). Motor Strata pelo launcher 0.45.0, contexto de 72K, nível `high`.

**Limite maior que o das outras máquinas:** 65.000 tokens e 5.400 s por resposta. Nas demais são 30.000 tokens e 900 s, então as notas não se comparam direto. No Hy4.1, 8 das 18 respostas passaram de um desses limites menores, e 5 delas acertaram.

| Mesma placa e mesmo limite | Testes novos | Programação | Total | Minutos | Conversa curta |
|---|---|---|---|---|---|
| **DeepSeek 4.1 Flash** | 10/10 | 8/8 | **18/18** | 122,2 | 28,8 tok/s |
| **Muse Glimmer 30B** | 8/10 | 7/8 | **15/18** | 27,1 | 118,3 tok/s |
| Hy4.1 Flash | 10/10 | 5/8 | **15/18** | 292,9 | 28 tok/s |
| Qwen4 35B | 6/10 | 3/8 | **9/18** | 19,9 | 207,2 tok/s |

Muse e Qwen4 rodaram direto no motor, sem o launcher. São duas rodadas por teste, e a nota varia entre execuções.

## DeepSeek 4.1 Flash 1214 (GSQ-RCO-IQ1_S)

**Acertou as 18 respostas.** Na OpenRouter fez 17 de 18; a diferença é de uma resposta e não prova que a versão compactada seja melhor.

| | Na RTX 3090 | OpenRouter |
|---|---|---|
| Testes novos | **10/10** | 9/10 |
| Programação | **8/8** | 8/8 |
| Baterias v1, v2 curta e v2 longa | **52/52** (16 + 12 + 24) | – |
| Tempo dos 18 | 122,2 min | 20,2 min |
| Velocidade nos testes | 36,1 tok/s | – |

- **Memória:** 23,6 GB de VRAM e 92,7 GB de RAM. Em disco, 222,9 GB, contando a tabela Engram e o rascunho.
- **No limite padrão** (30.000 tokens e 900 s) seriam 16 de 18: as duas respostas do `c-central-asyncio` passaram dele, com cerca de 51.500 tokens, e acertaram.
- **Motor:** Strata 0.1.96, sem nenhum ajuste.

| Velocidade, 4 perguntas curtas | tok/s | VRAM | RAM |
|---|---|---|---|
| Com rascunho | 28,8 | 23,6 GB | 92,7 GB |
| Sem rascunho | 29,3 | 23,6 GB | 88,3 GB |
| Placa limitada a 16 GB | 30,9 | 15,6 GB | 95,4 GB |

As três são um empate. A de 16 GB é uma simulação na própria RTX 3090; texto longo e testes não foram medidos assim.

| Janela | Texto | Códigos | Leitura | Espera até responder | Geração |
|---|---|---|---|---|---|
| 64K | 59.441 tokens | 3 de 3 | 971,6 tok/s | 62,2 s | 24,7 tok/s |
| 128K | 120.518 tokens | 3 de 3 | 1007 tok/s | 122,8 s | 26,1 tok/s |
| 256K | 249.091 tokens | 3 de 3 | 956,4 tok/s | 263,1 s | 25,1 tok/s |
| 512K | 506.281 tokens | 3 de 3 | 854,4 tok/s | 598,2 s | 23,3 tok/s |
| 1M | 1.020.585 tokens | 3 de 3 | 693,7 tok/s | 1478,2 s | 23,4 tok/s |

**Sessões simultâneas,** com perguntas curtas: 2 sessões somam 18,5 tok/s e 4 somam 22,5, contando a espera. Uma sessão sozinha rende mais.

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| DeepSeek-V4.1-Flash-1214-GSQ-RCO-IQ1_S | `high` | **10/10** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 34,3 |

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| DeepSeek-V4.1-Flash-1214-GSQ-RCO-IQ1_S | `high` | **8/8** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 87,8 |

## Muse Glimmer e Qwen4 com 65.000 tokens

- **O limite maior não ajudou:** o Muse não passou de 33.099 tokens. O Qwen4 ficou com 3 de 8 em programação, contra 4 a 7 de 8 nas máquinas de 6 e 8 GB com o limite padrão; com duas rodadas, a diferença pode ser acaso.
- **Muse:** a única falha em programação foi uma das respostas do `c-central-asyncio`.

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `high` | **8/10** | ✓ / 87,5 | ✓ / ✓ | ✓ / ✓ | 92,5 / ✓ | ✓ / ✓ | 10,6 |
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **6/10** | ✓ / ✓ | 80 / 72 | ✓ / ✓ | 77,5 / ✓ | 13,6 / ✓ | 7,6 |

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Muse-Glimmer-1.5-30B-UD-Q4_K_XL | `high` | **7/8** | ✓ / ✓ | ✓ / ✓ | 17 / ✓ | ✓ / ✓ | 16,6 |
| Qwen4-35B-A3B-UD-IQ4_XS | `high` | **3/8** | ✓ / 64,1 | ✓ / 0 | 86 / ✓ | 20 / 35 | 12,3 |

## Hy4.1 Flash (IQ2_CH)

| | Hy4.1 Flash IQ2_CH | Hy4.1 Flash na OpenRouter |
|---|---|---|
| Testes novos | **10/10** | 8/10 |
| Programação | 5/8 | 8/8 |
| Total | 15/18 | 16/18 |
| Velocidade, com rascunho | 28 tok/s | – |
| Velocidade, sem rascunho | 18,1 tok/s | – |

- **As 3 falhas em programação** são respostas cortadas em 65.000 tokens. Não é código errado. Na OpenRouter, as mesmas perguntas tiveram nota 100. A causa pode ser a compactação do modelo ou o corte de raciocínio abaixo; não está provada.
- **VRAM:** 22,1 GB.
- **Velocidade nos testes:** 32,3 tok/s de média, já com a configuração final. Os 28 tok/s da tabela foram medidos antes do último ajuste abaixo.
- **Máquina:** RTX 3090 em 315 W, PCIe 4.0 x16, processador Intel de 24 núcleos e 129 GB de RAM contratados.
- **Ajustes que o Hy4.1 exigiu no Strata 0.1.96:** `STRATA_HY4_FLASH_CPU_WORKERS=24`; `--engine-path` com o arquivo real do motor; rascunho `dfly` no lugar de `dfly2.1`; e `STRATA_HY4_FLASH_PREFILL_BORROW=0` com bloco de 512. Sem o último, com o rascunho ligado, um texto acima de cerca de 1.000 tokens derrubava o motor.
- **Teto de raciocínio:** o Strata encerra o raciocínio em 48.750 tokens (75% do limite) e manda responder. No Hy4.1, isso atingiu 8 das 18 respostas. A OpenRouter não faz isso.
- **Correção refeita:** na primeira passagem, o corretor não encontrou o Python e deixou 14 respostas sem nota. As respostas são as mesmas; só a correção foi repetida.

## Contexto cheio, teste dos 3 códigos

| Janela | Texto | Códigos | Leitura | Espera até responder | Geração |
|---|---|---|---|---|---|
| 64K | 59.538 tokens | 3 de 3 | 348,7 tok/s | 172,1 s | 30,2 tok/s |
| 128K | 120.771 tokens | 3 de 3 | 332,2 tok/s | 367,6 s | 28,5 tok/s |
| 256K | 249.420 tokens | 3 de 3 | 316,2 tok/s | 792,8 s | 26,5 tok/s |
| 512K | 506.936 tokens | 3 de 3 | 324,1 tok/s | 1572,3 s | 16,9 tok/s |
| 1M | 1.021.831 tokens | 3 de 3 | 207,4 tok/s | 4937,2 s | 12,1 tok/s |

- **Passou até 1M, mas a espera é longa:** 26 minutos com 512K e 82 com 1M. O DeepSeek respondeu em 10 e 25 na mesma placa.
- **Placa limitada a 16 GB:** 20,1 tok/s em perguntas curtas. É uma simulação na RTX 3090; testes e texto longo não foram medidos assim.
- **O de 1M foi forçado:** o Strata recusa essa janela no Hy4.1; abriu com `--expert-vram 0`.
- **Sem sessões simultâneas:** no Strata 0.1.96, o Hy4.1 atende um pedido por vez e os outros esperam na fila.

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Hy4.1-Flash-IQ2_CH | `high` | **10/10** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 61,9 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Hy4.1-Flash-IQ2_CH | `high` | **5/8** | cortada / ✓ | cortada / cortada | ✓ / ✓ | ✓ / ✓ | 231,0 |

Duas rodadas. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
