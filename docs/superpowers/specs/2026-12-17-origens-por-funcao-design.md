# Origens por função: Principal, Revisor e Decisor por API

Status: desenho aprovado pelo usuário, etapa 1 (API). A etapa 2 (CLI) terá desenho próprio.

## Intenção e porquê

Hoje as três funções do launcher (Principal na 8080, Revisor na 8081, Decisor na 8090) só rodam modelos locais
(`llama-server`). O usuário quer que cada uma possa ser atendida também por um modelo de nuvem, **sem que os
clientes mudem de endereço**: o OpenCode, o Aider, o modo conjunto e o terminal integrado continuam apontando para as
portas de sempre, e o launcher decide de onde vem a resposta. O DepTriagem continua independente (ele já escolhe suas
próprias origens e funciona com ou sem o launcher).

Palavras do usuário: "se tem a ponte poderia escolher o modelo como no dep triagem para as até as 3 funções"; "outros
programas também, como opencode e aider". Jev (modelo de decisão TypeSafe, acessado pelo OpenRouter) é o Decisor de
nuvem pretendido.

Decisões do usuário:
- Abordagem geral **C**: primeiro API (com ferramentas e resposta em tempo real, o que atende o OpenCode e o Aider
  por completo), depois CLI (só texto). Este documento é a etapa API.
- A origem é escolhida **no cartão de cada função** (seletor *Origem*), como no DepTriagem.
- A função de nuvem **segue o Endereço de acesso** como as locais (Local, rede interna ou Tailscale), mesmo
  consumindo o saldo do usuário.

## Objetivos

1. Os cartões do Principal, do Revisor e do Decisor ganham o seletor **Origem: Local / API** (a opção *CLI* aparece
   desativada com "em breve").
2. Com **API**, o cartão mostra **Provedor**, **Modelo** (campo livre + **Buscar modelos**) e o estado da chave
   (*Chave salva neste computador* / *Chave da variável XXX_API_KEY* / *Sem chave*), com **Salvar chave** e
   **Remover**. Os campos de modelo local (arquivo, motor, dispositivo, contexto, perfil, ajustes de memória) ficam
   ocultos.
3. **Ligar** a função de nuvem abre um **repasse** no mesmo host e na mesma faixa de portas da função local. O repasse
   envia o pedido ao provedor quase como veio — com `tools`, `tool_choice`, `stream`, `temperature` etc. — trocando só o
   campo `model` pelo modelo escolhido, e devolve a resposta do provedor (SSE em tempo real quando `stream:true`).
4. O nome de modelo exposto aos clientes é o mesmo de hoje: Principal `modelo-local`, Revisor `modelo-revisor`,
   Decisor `decisor`. `GET /v1/models` lista esse nome. Clientes já configurados não mudam nada.
5. **Decisor por API**: só o provedor **OpenRouter** e só **modelos de decisão** (System One, como o Jev). O repasse
   recebe `POST /v1/systemone` (o mesmo corpo que o Decisor local recebe hoje: `{state, questions}`) e chama
   `POST https://openrouter.ai/api/v1/decisions` com `{model, state, questions}`; a resposta volta ao cliente como
   `{answers}`. O formato de cada resposta é o mesmo do Decisor local (`type`, `choice`, `probabilities` para
   `choice`; o DepTriagem já lê assim em `openRouterDecide`), então o repasse não converte: confere que cada
   pergunta enviada voltou em `answers` e, se não voltou ou veio `type: "refusal"`, responde 502 com texto fixo
   ("O modelo de decisão não respondeu a todas as perguntas."). Só o repasse do Decisor tem `/v1/systemone`; nos
   repasses do Principal e do Revisor essa rota responde 404. *Buscar modelos* no Decisor lista
   `GET https://openrouter.ai/api/v1/models?output_modalities=decisions` (pública, sem chave).
6. O **modo conjunto** funciona com qualquer mistura de funções locais e de nuvem, sem mudança no protocolo dele.
7. O **terminal integrado** com *Conversar com: Principal* usa a API do Principal (o `createApiChat` que o modo
   conjunto já usa) quando o Principal é de nuvem, em vez do `llama-cli`.
8. O **Monitor** mostra os pedidos em andamento de cada função de nuvem (função, modelo, cliente, tempo) e permite
   cancelar um pedido.
9. As **Combinações** guardam a origem de cada função (`{origin:'api', provider, model}`), nunca a chave, no mesmo
   formato de hoje com `origin` opcional (sem `origin` = local, então as combinações antigas continuam valendo).
   Aplicar uma combinação com função de nuvem restaura provedor e modelo; provedor desconhecido recusa a combinação
   com mensagem clara; chave ausente não impede aplicar (o erro de chave aparece ao ligar). Medições e ajustes de
   memória não existem para a função de nuvem.

## Não objetivos

- Origem **CLI** (OpenCode, Claude Code, Codex, agy): etapa 2, outro desenho. O cartão *Modelos de nuvem* (ponte pelo
  `opencode run`, 8180) continua como está até lá.
- Modelos de chat no Decisor por API e Decisions API em outro provedor além do OpenRouter.
- Iniciar funções de nuvem pela API de controle (`/v1/control/start` do DepTriagem continua iniciando só modelos do
  catálogo local). `/v1/control/state` passa a informar a função de nuvem ligada, com `origin:'api'`.
- URL de provedor livre ("API compatível" digitada pelo usuário).
- Mostrar custo em dinheiro. Tokens de uso (`usage`) aparecem no Monitor quando o provedor informa.
- Abrir o Principal de nuvem no navegador (a interface web é do `llama-server`): o botão fica oculto.
- Teste de desempenho, autotuning, perfis e checagem de memória para funções de nuvem.

## Anti-objetivos (falha mesmo que funcione)

- A chave do provedor aparecer em texto puro no disco, em log, no Registro do motor, no Monitor, em mensagem de erro,
  em combinação exportada ou de volta na tela depois de salva.
- A chave ser enviada a um host diferente do provedor dela (sem redirecionamento seguido, URLs fixas no código).
- A chave do Decisor ser usada pelo Principal ou pelo Revisor, ou o contrário.
- Uma página web aberta no navegador conseguir usar a função de nuvem (gastando saldo) sem a chave do launcher.
- Um cliente configurado hoje para as portas locais precisar mudar endereço ou nome de modelo.
- Configurações e combinações salvas antes desta versão deixarem de funcionar.

## Restrições

- **Provedores e URLs fixas** (o construtor confirma cada URL na documentação oficial e cita a fonte num comentário,
  como o DepTriagem faz em `desktop/src/api-providers.ts`):

  | Provedor | Base (chat em `/chat/completions`, lista em `/models`) | Variável |
  |---|---|---|
  | OpenRouter | `https://openrouter.ai/api/v1` | `OPENROUTER_API_KEY` |
  | OpenAI | `https://api.openai.com/v1` | `OPENAI_API_KEY` |
  | Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `GEMINI_API_KEY` |
  | Anthropic | `https://api.anthropic.com/v1` (compatibilidade com o formato OpenAI) | `ANTHROPIC_API_KEY` |
  | OpenCode Zen | `https://opencode.ai/zen/v1` | `OPENCODE_API_KEY` |
  | Fireworks | `https://api.fireworks.ai/inference/v1` | `FIREWORKS_API_KEY` |
  | Groq | `https://api.groq.com/openai/v1` | `GROQ_API_KEY` |
  | ZenMux | `https://zenmux.ai/api/v1` | `ZENMUX_API_KEY` |

  Todos por `Authorization: Bearer <chave>` no formato de chat da OpenAI. Se algum provedor não aceitar esse formato
  ou essa autenticação na documentação, ele sai da lista (registrar no ledger) em vez de ganhar rotina própria.
- **Chaves**: arquivo no `userData` cifrado com `safeStorage` do Electron (DPAPI no Windows), com duas áreas:
  `funcoes` (Principal e Revisor compartilham a chave de cada provedor) e `decisor`. Ordem de uso: chave salva da área →
  variável de ambiente → erro "Cadastre a chave da <Provedor> ou defina <VARIÁVEL>.". Sem `safeStorage` disponível
  (`isEncryptionAvailable()` falso), **Salvar** guarda só na memória do processo e o estado diz *Chave desta sessão*.
  O renderer nunca recebe a chave, só o estado.
- **Autenticação do repasse** (escolha do desenho, igual às funções locais): fora do escopo Local exige a chave do
  launcher (`Authorization: Bearer`, comparação em tempo constante como no conjunto); no escopo Local não exige chave,
  como o `llama-server` local hoje, para que clientes já configurados sem chave continuem funcionando. Em **todos**
  os escopos o repasse recusa pedidos de navegador (`Origin` presente ou `sec-fetch-site: cross-site` → 403): é o
  que impede uma página web de gastar o saldo. *Conectar aplicativo* segue a mesma regra de hoje (chave só fora do
  Local).
- **Erros do provedor**: o corpo do erro do provedor nunca é repassado (pode ecoar a chave). O cliente recebe um texto
  fixo com o status mapeado: 401/403 → "A <Provedor> recusou a chave."; 402/429 ou corpo com sinal de limite/saldo →
  "A <Provedor> recusou o pedido por limite de uso ou saldo."; outros → "A <Provedor> falhou (HTTP <n>)."; falha de
  rede → "Não foi possível falar com a <Provedor>.". Mesma regra no stream já começado: evento SSE de erro, sem `[DONE]`
  (o padrão do conjunto, v0.29.1).
- **Prazo e cancelamento**: 10 minutos por pedido; o cliente fechar a conexão aborta o pedido ao provedor.
  Corpo de entrada até 4 MiB (como a ponte). Sem fila própria: o provedor limita.
- **Rede e firewall**: o repasse escuta no host do Endereço de acesso escolhido no cartão, na faixa de portas da
  função (Principal: a mesma escolha de porta de hoje, `mainPort`, 8080 ou a próxima livre; Revisor 8081–8089;
  Decisor 8090–8098). Fora do escopo Local, o firewall libera **aquela porta para o programa do launcher**
  (`llama desktop launcher.exe` / `electron.exe`), uma regra por programa e porta como a do modo conjunto; a
  validação de `firewall.ts` passa a aceitar esse programa nas faixas das funções.
- **Uma função, uma origem**: ligar a função de nuvem segue as mesmas travas da local (não liga se a função já está
  ligada; parar a função para o repasse e, como hoje, desliga o conjunto que depende dela).
- **Registro do motor** de cada função mostra uma linha por pedido (início, fim com duração e tokens, ou erro), sem
  chave e sem conteúdo das mensagens.
- **SemVer**: recurso novo → `0.30.0`. Regra de release do `AGENTS.md` vale (PR, CI, merge, tag, release com todos os
  instaladores).
- Testes no padrão do repositório (`node --test`, provedor falso em `127.0.0.1` injetado por parâmetro de base URL
  nos testes; nunca chamar um provedor real nos testes).

## Abordagens consideradas

| Abordagem | Como | Troca |
|---|---|---|
| **1. Origem no cartão de cada função** (escolhida) | Seletor *Origem* em cada cartão; com API, o cartão pede provedor e modelo e liga um repasse na porta de sempre. | Segue o modelo do DepTriagem, deixa claro em cada cartão de onde vem a resposta e recebe a CLI depois no mesmo seletor. Cada cartão ganha um modo, e as Combinações aprendem a guardar a origem. |
| 2. Modelos de API na biblioteca | "Modelo de API" ao lado dos GGUF, motor "API", escolhido como qualquer modelo. | Reaproveita seleção e Combinações, mas mistura arquivos e serviços pagos e obriga memória, perfis e teste de desempenho a pular esses modelos. |
| 3. Ampliar o cartão Modelos de nuvem | Ponte atual com provedores de API; funções apontam para ela. | Descartada: a nuvem fica em outra porta (8180) e os clientes teriam de mudar de endereço. |

O usuário escolheu a 1.

## O que o usuário vê

```
REVISOR                                                  [Ligado]
  Origem   [ API ▾ ]        (Local · API · CLI em breve)
  Provedor [ OpenRouter ▾ ]  Modelo [ qwen/qwen4-35b-a3b      ] [Buscar modelos]
  Chave: salva neste computador                [Trocar chave] [Remover]
  Endereço de acesso [ Rede interna ▾ ]
  ⚠ Acessível pela rede com a chave do launcher. Cada pedido consome o seu saldo na OpenRouter.
  [Ligar revisor]  [Copiar link da API]  [Copiar chave]
```

- *Buscar modelos* preenche uma lista para escolher (o campo continua aceitando um ID digitado). Só a OpenRouter
  (modelos de chat e de decisão) é buscada sem chave; nos outros provedores, sem chave a busca pede a chave.
- No Decisor, o Provedor é só OpenRouter e a lista traz só modelos de decisão.
- Trocar a Origem com a função ligada não é permitido ("Pare a função antes de trocar a origem.").

## Rotas que a função de nuvem não tem

`/props` e `/slots` são do `llama-server`. O repasse não os oferece: o launcher não lê `/props` para função de
nuvem (contexto "do provedor"), e o Monitor mostra os pedidos da função de nuvem pela lista do próprio repasse, não
por `/slots`. O terminal integrado e o modo conjunto usam só `/v1/chat/completions` e `/v1/systemone`.

## Deixado ao construtor

- Nome e formato do arquivo de chaves; nomes internos dos provedores.
- Como o repasse vive no código (módulo novo, por exemplo `src/api_origin.ts`, com `createApiOrigin({...})` testável
  sem Electron, no molde de `cloud_bridge.ts` e `conjunto.ts`).
- Detalhes de layout do cartão, desde que o esboço acima e os textos dos estados sejam respeitados.
- Quais rotas extras do `llama-server` o repasse responde (`/health` pronto e `/v1/models` são obrigatórios; o
  resto pode responder 404 com texto claro).
- Como o `waitReady` atual se aplica ao repasse.
- Atualizar `docs/MANUAL-pt-BR.md`, `docs/MANUAL-en.md`, `docs/DIAGNOSTICS-*.md` e o README com a seção nova.
