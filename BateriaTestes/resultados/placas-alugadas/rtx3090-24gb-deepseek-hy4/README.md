# Hy4.1 Flash e DeepSeek 4.1 Flash na RTX 3090 de 24 GB

27/12/2026, máquina alugada (Vast.ai). Motor Strata pelo launcher 0.45.0, contexto de 72K, nível `high`. O DeepSeek ainda está em teste e entra nesta pasta quando terminar.

**Limite maior que o das outras máquinas:** 65.000 tokens e 5.400 s por resposta. Nas demais são 30.000 tokens e 900 s, então as notas não se comparam direto. No Hy4.1, 8 das 18 respostas passaram de um desses limites menores, e 5 delas acertaram.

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

| Janela | Códigos | Leitura | Geração com a janela cheia |
|---|---|---|---|
| 64K (59.538 tokens) | 3 de 3 | 348,7 tok/s | 30,2 tok/s |

## Testes novos

| Modelo | Nível | Acertos | `l-razao` | `l-deps-semver` | `l-mcdc` | `l-conciliacao-regras` | `l-agenda` | Minutos |
|---|---|---|---|---|---|---|---|---|
| Hy4.1-Flash-IQ2_CH | `high` | **10/10** | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | 61,9 |

## Programação

| Modelo | Nível | Acertos | `c-fila-arrendada` | `c-painel-avisos` | `c-central-asyncio` | `c-estoque-lotes` | Minutos |
|---|---|---|---|---|---|---|---|
| Hy4.1-Flash-IQ2_CH | `high` | **5/8** | cortada / ✓ | cortada / cortada | ✓ / ✓ | ✓ / ✓ | 231,0 |

Duas rodadas. Só nota 100 é acerto (✓). Enunciados, respostas e gabaritos não são publicados.
