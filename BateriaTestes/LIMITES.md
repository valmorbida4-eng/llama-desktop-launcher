# Limites para rodar as baterias

Valem para todas as máquinas, para que os resultados possam ser comparados. Foram definidos em 19/12/2026 durante os testes da RX 6600.

| Regra | Valor | Como aplicar |
|---|---|---|
| Velocidade mínima | **9 tok/s** de geração | Antes de começar, mande 2 perguntas curtas e meça a geração. Se der menos de 9 tok/s, registre `{"abortado":"baixa velocidade","tok_s":X}` no JSON de cada bateria e passe para o próximo modelo ou combinação. Durante a bateria, confira a cada 30 s a média das últimas 3 respostas e interrompa se ela cair abaixo de 9 tok/s. Um modelo abaixo disso não é usável. |
| Tempo por pergunta na v1 e na v2 curta | **180 s** | `TIMEOUT_S=180`. As duas baterias já leem essa variável. |
| Tempo por pergunta na v2 longa | **300 s** | `TIMEOUT_S=300 NIVEL=longa CTX_LONGO=16k,24k` |
| Pergunta que estoura o tempo | Conta como erro por tempo, não como resposta errada | É o comportamento padrão das baterias. |
| Modelo que pensa demais | Se estourar o tempo em várias perguntas, repita só essas com menos raciocínio e registre as duas medidas | No Strata, use `"reasoning_effort": "low"` na config do modelo. No llama.cpp, use `--reasoning-budget`, ou `chat_template_kwargs` com `reasoning_effort` ou `enable_thinking`. |
| Versões das baterias | As desta branch, sem modificar | v1: `bateria-testes.js`. v2: `v2/bateria-v2.js`. O caminho do Python pode ser trocado com `PYTHON_EXE`. |
| Ambiente | Docker e WSL desligados, e só o modelo testado carregado | Com o WSL ligado, a RX 6600 perde ~10 GB de RAM e até 50% de velocidade. |

## Servidores sem `/props` (Strata, LM Studio)

As baterias leem `/props` para saber o modelo e o contexto. Servidores que não têm esse endereço precisam de uma ponte local que responda `/props` e repasse o resto para o servidor de verdade. Uma ponte assim está em `resultados/rx6600-windows/ajustes/scripts/props-proxy.js`:

```
node props-proxy.js <porta da bateria> <porta do servidor> <n_ctx> <nome do modelo>
```

O servidor do Strata (PolyStrata 0.2.20) devolve `tool_calls` normalmente, então os testes de ferramenta valem.
