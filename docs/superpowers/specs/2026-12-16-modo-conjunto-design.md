# Modo conjunto (Decisor, Principal e Revisor num endereço só) — desenho

## Intenção

Hoje o launcher entrega o Principal (8080), o Revisor (8081–8089) e o Decisor (8090–8098) como servidores
separados; quem combina os três é o cliente (o DepTriagem faz isso sozinho). Clientes como **OpenCode** e
**Aider** só sabem falar com um endereço compatível com OpenAI. O modo conjunto dá a eles um endereço único em
que cada pedido passa pelas funções escolhidas e volta como uma resposta só, já conferida quando preciso.

O DepTriagem continua independente: funciona com ou sem o launcher e não depende deste modo.

## Objetivos

- Um **endereço novo** (`http://<host>:8200–8209/v1`, modelo `conjunto`) compatível com OpenAI
  (`/v1/chat/completions`, `/v1/models`), que orquestra as funções já iniciadas.
- Três combinações, escolhidas pelo usuário:

| Modelos | Fluxo |
|---|---|
| Decisor + Principal + Revisor | O Decisor decide **se o pedido precisa ser conferido**; o Principal responde; o Revisor confere só quando o Decisor pediu. |
| Principal + Revisor | O Principal responde; o Revisor confere sempre. |
| Principal + Decisor | O Principal responde; o Decisor julga a resposta depois (uso "juiz" do Jev). |

- Quando a conferência reprova (Revisor aponta problema ou o Decisor-juiz reprova), o Principal **refaz uma vez**
  com a observação; o cliente recebe só a versão final. Nunca há segunda refação.
- Pedidos em que o Principal responde com **chamadas de ferramenta** (`tool_calls`, uso do OpenCode) passam
  direto, sem conferência. Só a resposta em texto é conferida.
- O **terminal integrado** ganha a escolha *Conversar com: Principal / Conjunto*. *Principal* é o `llama-cli` de
  hoje; *Conjunto* conversa pela API do modo conjunto e mostra a etapa em andamento.
- **Rede:** segue o **Endereço de acesso** escolhido, como o Principal, o Revisor e o Decisor (local, rede interna ou
  Tailscale), sempre exigindo a chave do launcher.
- O cartão mostra os dados para configurar o cliente (link da API, nome do modelo, chave), reaproveitando
  *Conectar aplicativo* (OpenCode, Aider, Genérico).

## Não objetivos

- Origens de nuvem por função (API e CLI, incluindo o Jev pelo OpenRouter): é o projeto seguinte. O modo
  conjunto só fala com as portas das funções, então passa a funcionar com elas sem mudança quando chegarem.
- Guardar o modo conjunto nas Combinações (fica para depois).
- Mais de uma refação, votação entre revisores ou escolha de modelo pelo Decisor.
- Conferir chamadas de ferramenta.

## Anti-objetivos (falha mesmo que funcione)

- O cliente receber o rascunho reprovado, ou rascunho e correção misturados.
- Entrar em ciclo (refazer mais de uma vez) ou travar um pedido sem prazo.
- Expor o modo conjunto sem a chave do launcher.
- Quebrar o uso direto das funções nos endereços de sempre.

## Abordagens consideradas

| Abordagem | Como | Troca |
|---|---|---|
| **1. Endereço novo** (escolhida) | Um quarto servidor leve, sem modelo, na faixa 8200–8209, que chama as portas das funções. | Cada função continua acessível sozinha; funciona igual com função local, API ou CLI. O cliente aponta para o endereço novo. |
| 2. No lugar do Principal (8080) | Ligado o modo, a 8080 vira o conjunto e o Principal vai para porta interna. | Clientes atuais ganham a conferência sem mudar nada, mas a 8080 muda de significado e o acesso direto ao Principal muda de lugar. |
| 3. Lógica dentro de cada motor | — | Descartada: as funções já são servidores separados; duplicaria código. |

O usuário escolheu a 1, e o modo conjunto antes das origens de nuvem.

## O que o usuário vê

Na tela Llama, um cartão novo **Modo conjunto** (recolhível como os outros), abaixo do Decisor:

```
MODO CONJUNTO · UM ENDEREÇO                                   [Desligado]
▾ Decisor, Principal e Revisor juntos
  [x] Decisor decide se precisa conferir    [x] Revisor confere
  Principal: Qwen3-8B (rodando) · Decisor: Julia-1 (rodando) · Revisor: parado
  [Ligar modo conjunto]  [Copiar link da API]  [Copiar chave]
  API: http://<endereço de acesso>:8200/v1 · modelo "conjunto"
  Últimos pedidos: conferido 3 · direto 5 · refeito 1
```

- As duas caixas definem a combinação: as duas marcadas = três modelos; só *Revisor* = Principal + Revisor;
  só *Decisor* = Principal + Decisor (juiz). Pelo menos uma marcada.
- **Ligar** exige o Principal e as funções marcadas já rodando; se faltar alguma, a mensagem diz qual iniciar
  (a faixa Combinações já tem *Iniciar tudo*). Desligar uma função usada derruba o modo conjunto com aviso.
- Ligado, as caixas ficam travadas; para mudar, desliga e liga de novo.
- Recolhido e ligado, a linha de resumo mostra `Em execução: conjunto · Decisor + Principal + Revisor`.

No **terminal integrado**, um seletor *Conversar com* (Principal / Conjunto). Em *Conjunto*, a conversa usa a API
do modo conjunto (exige o modo ligado), guarda o histórico só na memória e mostra a etapa:
`Decisor: conferir (72%) · Principal respondendo · Revisor conferindo · refazendo`.

## Como funciona um pedido

1. **Autenticação:** `Authorization: Bearer <chave do launcher>` sempre, como na ponte de nuvem.
2. **Decisor antes** (combinação de três): `POST /v1/systemone` na porta do Decisor com
   `{state: <conversa resumida>, questions: {conferir: {type: 'noul', instructions: <pergunta fixa>}}}`.
   `noul ≥ 0,5` → conferir. Pergunta fixa em português, definida no código (ex.: "Este pedido é complexo ou
   arriscado o bastante para a resposta ser conferida por um segundo modelo antes de ir ao usuário?").
3. **Principal:** `POST /v1/chat/completions` repassando o corpo do cliente (mensagens, ferramentas, parâmetros),
   com `model` trocado pelo do Principal.
   - Se não haverá conferência e o cliente pediu `stream`, o modo conjunto repassa o stream do Principal.
   - Se haverá conferência, pede sem stream; a resposta vai ao cliente só no fim (em stream de um bloco só, se ele
     pediu stream).
   - Resposta com `tool_calls` → devolve direto, sem conferência.
4. **Conferência:**
   - **Revisor:** recebe o pedido (últimas mensagens) e o rascunho, com instrução para começar a resposta por
     `APROVADO` ou `PROBLEMAS:` seguido da lista. Saída fora desse formato conta como aprovado e vai para o registro.
   - **Decisor-juiz** (Principal + Decisor): `noul` "A resposta atende ao pedido, sem erros nem informações
     inventadas?" com `state = {pedido, resposta}`; reprova se `noul < 0,8`.
5. **Refação (uma vez):** o Principal recebe a conversa original + o rascunho + uma mensagem com a observação
   (a lista do Revisor, ou "um verificador automático reprovou a resposta" no caso do juiz, que não explica). A
   nova resposta vai ao cliente sem nova conferência.
6. **Resposta:** formato OpenAI normal; um campo extra `x_conjunto: {conferir, confianca, conferido, refeito}`
   para o Monitor e o terminal. Cada etapa vai para o **Registro do motor**.

### Falhas

| Falha | Comportamento |
|---|---|
| Decisor não responde ou erro | Confere (lado seguro) e registra. |
| Revisor não responde ou erro | Devolve a resposta do Principal e registra o aviso. |
| Principal falha | 502 com a mensagem do Principal. |
| Prazo | Mesmo prazo da ponte de nuvem por etapa (10 min); cancelar no Monitor cancela o pedido inteiro. |

Concorrência (decisão do orquestrador): uma fila por função, cada uma com o limite da própria função (`--parallel`
do Principal; 1 para Revisor e Decisor, que sobem com `--parallel 1`), até 32 pedidos esperando no total. O prazo
de 10 min conta só o tempo em execução na etapa, não a espera na fila; assim um Revisor ocupado atrasa, mas não
pula a conferência.

## Rede (decisão do usuário)

O servidor do modo conjunto escuta no mesmo **Endereço de acesso** das outras funções e exige a chave do launcher
em qualquer escopo. Fora de `127.0.0.1`, o launcher cria a regra de firewall do próprio executável (o tipo
`sharing` de `firewall.ts`, que já libera `llama desktop launcher.exe`/`electron.exe`) só para a porta do conjunto, e
*Conectar aplicativo* mostra o endereço remoto. Pedidos com cabeçalho `Origin` de navegador são recusados, como na
ponte. As chamadas às funções vão ao endereço onde cada uma escuta: o Principal pela porta interna do motor (atrás do
proxy de chave quando está na rede), e o Revisor e o Decisor no `host:port` deles, com a chave do launcher quando
não estão em `127.0.0.1` (eles sobem com `--host <endereço>` e `--api-key-file`).

## Motores aceitos (decisão do orquestrador)

Qualquer Principal iniciado por este launcher (llama.cpp, vLLM, Strata/PolyStrata, contêiner): todos expõem
`/v1/chat/completions`. O conjunto usa o `active.modelId` do Principal e a porta interna do motor
(nunca o proxy de compartilhamento entre usuários). Sem `--parallel` conhecido (PolyStrata), o limite é 1.
Se o motor não devolver `tool_calls`, o pedido segue como texto e é conferido normalmente.

## Terminal integrado (decisão do orquestrador)

- O seletor *Conversar com* vale só para a conversa integrada da tela Llama; *Abrir CLI no terminal* não muda.
- *Principal* com o servidor parado: `llama-cli`, como hoje. *Principal* com o servidor rodando: conversa pela
  API da 8080 (hoje o botão fica desligado nesse caso). *Conjunto*: conversa pela API do modo conjunto.
- Um único cliente de chat pela API atende os dois casos de servidor rodando; a exclusão "conversa × servidor"
  continua valendo só para o `llama-cli`.

## Onde fica no código

- `src/conjunto.ts` (novo): servidor HTTP do modo conjunto, no molde de `cloud_bridge.ts` (porta livre, chave,
  fila, cancelamento, `jobs()` para o Monitor). Recebe as portas e o modo; não conhece os processos.
- `src/main.ts`: IPC `conjunto-start/stop/state`, derruba o modo quando uma função usada para, entra no `state()`
  e no Monitor.
- `src/index.html`, `src/renderer.ts`, `src/style.css`: o cartão e o seletor do terminal integrado.
- Manual pt-BR e en; Guia de diagnóstico com as falhas acima.
- Testes (`node --test`) com servidores falsos para Principal, Revisor e Decisor cobrindo as três combinações,
  `tool_calls`, refação única, stream e cada linha da tabela de falhas.

## Deixado ao construtor

- Textos exatos das instruções ao Revisor e das perguntas ao Decisor (em português, fixos no código).
- Como resumir a conversa para o `state` do Decisor (limite de tamanho; últimas mensagens primeiro).
- Detalhes visuais do cartão, seguindo os cartões existentes.
