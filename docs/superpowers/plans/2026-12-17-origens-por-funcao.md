# Origens por função (etapa API) — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cada função (Principal, Revisor, Decisor) pode ser atendida por um modelo de API de nuvem num repasse que
escuta no mesmo host e na mesma faixa de portas da função local, sem que os clientes mudem de endereço ou de nome de
modelo.

**Architecture:** três módulos puros e testáveis sem Electron: `api_providers.ts` (tabela fixa, erros fixos, lista de
modelos), `api_keys.ts` (chaves cifradas por área) e `api_origin.ts` (o repasse HTTP, no molde de `cloud_bridge.ts` e
`conjunto.ts`). O `main.ts` liga o repasse como uma quarta forma de "função ativa": preenche `active`,
`reviewerActive` e `deciderActive` com `origin:'api'`, de modo que o modo conjunto, o terminal integrado, a API de
controle e o Monitor continuem lendo host, porta e nome de modelo dos mesmos objetos. O renderer ganha o bloco
*Origem* nos três cartões. As Combinações aprendem `{origin:'api',provider,model}`.

**Tech Stack:** Electron + TypeScript (compilado por `scripts/build.js` para `build/app`), `node:http`, `fetch`
nativo do Node, `safeStorage` do Electron, testes `node --test` em `tests/*.test.js` que fazem `require('../build/app/<módulo>')`.

**Spec:** `docs/superpowers/specs/2026-12-17-origens-por-funcao-design.md` (aprovado em 2026-12-17). Em conflito, o
spec vence.

## Global Constraints

- Branch `feat/origens-api`. Versão final `0.30.0` em `package.json` e `package-lock.json` (`npm run version:check`).
- Nunca chamar um provedor real nos testes: provedor falso em `127.0.0.1`, passado como objeto `{id,label,baseUrl,envVar}`.
- Provedores (fixos no código, nenhum digitado pelo usuário), todos com `Authorization: Bearer <chave>` e formato de chat da OpenAI:
  OpenRouter `https://openrouter.ai/api/v1` `OPENROUTER_API_KEY` · OpenAI `https://api.openai.com/v1` `OPENAI_API_KEY` ·
  Gemini `https://generativelanguage.googleapis.com/v1beta/openai` `GEMINI_API_KEY` · Anthropic `https://api.anthropic.com/v1` `ANTHROPIC_API_KEY` ·
  OpenCode Zen `https://opencode.ai/zen/v1` `OPENCODE_API_KEY` · Fireworks `https://api.fireworks.ai/inference/v1` `FIREWORKS_API_KEY` ·
  Groq `https://api.groq.com/openai/v1` `GROQ_API_KEY` · ZenMux `https://zenmux.ai/api/v1` `ZENMUX_API_KEY`.
  Chat em `<base>/chat/completions`, lista em `<base>/models`. Decisor: só OpenRouter, `POST <base>/decisions`, lista
  `GET <base>/models?output_modalities=decisions`.
- Toda chamada ao provedor usa `redirect:'error'`. O corpo de erro do provedor nunca chega ao cliente, ao log nem ao renderer.
- Textos fixos de erro (`<P>` = rótulo do provedor): 401/403 → `A <P> recusou a chave.`; 402/429 ou corpo com sinal
  de limite/saldo → `A <P> recusou o pedido por limite de uso ou saldo.`; outros → `A <P> falhou (HTTP <n>).`; rede →
  `Não foi possível falar com a <P>.`; sem chave → `Cadastre a chave da <P> ou defina <VARIÁVEL>.`; Decisor incompleto →
  `O modelo de decisão não respondeu a todas as perguntas.`; trocar origem com a função ligada → `Pare a função antes de trocar a origem.`
- Nomes expostos: Principal `modelo-local` (`core.apiModelId`), Revisor `modelo-revisor` (`review.ALIAS`), Decisor `decisor` (`decisions.ALIAS`).
- Portas: Principal `mainPort(host)` (8080 ou 8100–8180); Revisor `review.PORTS` 8081–8089; Decisor `decisions.PORTS` 8090–8098.
- Repasse: fora do escopo Local exige a chave do launcher (comparação em tempo constante); no Local não exige. Em
  todos os escopos, `Origin` presente ou `sec-fetch-site: cross-site` → 403 `Pedido de navegador recusado.`
- Prazo 10 min por pedido; cliente fechar a conexão aborta o pedido ao provedor; corpo até 4 MiB; sem fila própria.
- Chaves: `safeStorage` (DPAPI no Windows), áreas `funcoes` (Principal e Revisor) e `decisor`; ordem salva → variável
  de ambiente → erro. Sem cofre, só na memória (`Chave desta sessão`). O renderer nunca recebe a chave.
- Combinações: `origin` opcional (ausente = local); nunca guardam chave; provedor desconhecido recusa.
- Depois de mudar código: `graphify update .`. Regra de release do `AGENTS.md` vale depois da validação no app.

## Review Focus

1. Provedor responde 3xx para outro host: a chave não pode seguir o redirecionamento; o cliente recebe `Não foi possível falar com a <P>.` (teste na Tarefa 3).
2. Cliente (Aider/OpenCode) fecha a conexão no meio do stream: o pedido ao provedor é abortado e sai da lista de pedidos (Tarefa 3).
3. Provedor manda um evento SSE `{"error":…}` com HTTP 200 no meio do stream: o cliente recebe o texto fixo, não o corpo, e não recebe `[DONE]` (Tarefa 3).
4. `settings.json` sem `origins` e combinações antigas sem `origin`: carregam como Local, sem erro (Tarefas 1 e 8).
5. Página web aberta no navegador chamando o repasse no escopo Local (sem chave): 403 (Tarefa 3).

---

### Task 1: Provedores, erros fixos e lista de modelos

**Files:**
- Create: `src/api_providers.ts`
- Test: `tests/api_providers.test.js`

**Interfaces:**
- Produces (`module.exports`):
  - `PROVIDERS: ReadonlyArray<{id: string; label: string; baseUrl: string; envVar: string}>` — ids `openrouter, openai, gemini, anthropic, opencode, fireworks, groq, zenmux`, na ordem da tabela.
  - `DECISION_PROVIDER = 'openrouter'`
  - `MODEL_ID: RegExp` = `/^[A-Za-z0-9][A-Za-z0-9._:\/@+-]{0,199}$/`
  - `providerById(id: string)` → o objeto; desconhecido lança `Provedor desconhecido: <id>.`
  - `providerFailure(label: string, status: number, bodyText: string): string`
  - `networkFailure(label: string): string`
  - `missingKeyMessage(p: {label; envVar}): string`
  - `normalizeOrigin(raw: any, role: 'chat'|'reviewer'|'decider'): {origin: 'local'|'api'; provider: string; model: string; host: string}`
  - `listModels(o: {provider; key: string|null; decisions?: boolean; fetchFn?: typeof fetch; timeoutMs?: number}): Promise<{id: string; context?: number}[]>`

- [ ] **Step 1: Confirmar as URLs.** Para cada provedor, ler a documentação oficial (WebFetch) e confirmar base, Bearer e
  formato OpenAI chat. Citar a fonte num comentário acima da tabela, como `DepTriagem/desktop/src/api-providers.ts` faz
  (pode ser lido como referência; não alterar nada no DepTriagem). Provedor que não fechar sai da tabela, com uma linha
  no ledger do plano.

- [ ] **Step 2: Escrever os testes que falham** em `tests/api_providers.test.js`:
  - `PROVIDERS` tem os 8 ids na ordem; todo `baseUrl` começa com `https://`; `providerById('xyz')` lança `/Provedor desconhecido: xyz/`.
  - `providerFailure('OpenRouter',401,'')` = `A OpenRouter recusou a chave.`; idem 403.
  - `providerFailure('Groq',429,'')` e `(…,402,'')` e `(…,400,'{"error":{"message":"Insufficient credits"}}')` = `A Groq recusou o pedido por limite de uso ou saldo.` (sinal: `/rate.?limit|quota|insufficient|credit|balance/i`).
  - `providerFailure('OpenAI',500,'sk-segredo')` = `A OpenAI falhou (HTTP 500).` e não contém `sk-segredo`.
  - `networkFailure('Gemini')` = `Não foi possível falar com a Gemini.`; `missingKeyMessage(providerById('groq'))` = `Cadastre a chave da Groq ou defina GROQ_API_KEY.`
  - `normalizeOrigin(undefined,'chat')` deepEqual `{origin:'local',provider:'openrouter',model:'',host:''}`; `normalizeOrigin({origin:'cli'},'chat').origin==='local'`; `normalizeOrigin({origin:'api',provider:'openai',model:'gpt-x'},'decider').provider==='openrouter'`; provedor desconhecido vira `openrouter`; `model` fora de `MODEL_ID` vira `''`.
  - `listModels` com `fetchFn` falso: sem chave na `openai` lança a mensagem de chave ausente sem chamar o fetch; sem chave na `openrouter` chama `https://openrouter.ai/api/v1/models` sem `authorization`; `decisions:true` acrescenta `?output_modalities=decisions`; com chave manda `authorization: Bearer k`; resposta `{data:[{id:'b',context_length:8192},{id:'a'}]}` → `[{id:'a'},{id:'b',context:8192}]` (ordenado por id); o `fetchFn` recebe `redirect:'error'`; HTTP 401 → lança `A OpenAI recusou a chave.`; fetch que rejeita → lança `Não foi possível falar com a OpenAI.`

- [ ] **Step 3: Rodar e ver falhar:** `npm run build; node --test tests/api_providers.test.js` → falha por módulo ausente.

- [ ] **Step 4: Implementar `src/api_providers.ts`** (estilo CommonJS do repositório: `'use strict'`, `module.exports`). `listModels`: no máximo 2000 itens, ids fora de `MODEL_ID` descartados, prazo padrão 15 s via `AbortSignal.timeout`.

- [ ] **Step 5: Rodar e ver passar:** `npm run build; node --test tests/api_providers.test.js` → todos pass.

- [ ] **Step 6: Commit:** `git add src/api_providers.ts tests/api_providers.test.js; git commit -m "feat: provedores de API das funções"`

### Task 2: Cofre de chaves por área

**Files:**
- Create: `src/api_keys.ts`
- Test: `tests/api_keys.test.js`

**Interfaces:**
- Consumes: `providerById`, `DECISION_PROVIDER` (Task 1).
- Produces: `createKeyStore(o: {file: string; cipher: {isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string}; env?: Record<string,string|undefined>})` →
  - `save(area: 'funcoes'|'decisor', providerId: string, key: string): 'saved'|'session'`
  - `remove(area, providerId): void`
  - `resolve(area, providerId): {key: string; source: 'saved'|'session'|'env'} | null`
  - `status(area, providerId): {source: 'saved'|'session'|'env'|'none'; envVar: string}`

- [ ] **Step 1: Testes que falham** (cifra falsa: `encryptString=s=>Buffer.from('X'+[...s].reverse().join(''))`, `decryptString` inverso):
  - `save('funcoes','groq','gsk_123')` → `'saved'`; o arquivo existe e **não contém** `gsk_123`; um novo store no mesmo arquivo resolve `{key:'gsk_123',source:'saved'}`.
  - Áreas separadas: chave salva em `funcoes/openrouter` não aparece em `resolve('decisor','openrouter')`.
  - `save('decisor','groq',…)` lança `O Decisor por API usa só a OpenRouter.`; `save('funcoes','x',…)` lança `Provedor desconhecido`.
  - Chave vazia, só espaços, com quebra de linha ou com mais de 500 caracteres → lança `Chave inválida.`
  - `env:{GROQ_API_KEY:'env-key'}` sem chave salva → `{key:'env-key',source:'env'}` e `status().source==='env'`, `envVar==='GROQ_API_KEY'`; com chave salva, a salva vence.
  - `remove` volta para a variável de ambiente; sem nada → `resolve` = `null`, `status().source==='none'`.
  - `isEncryptionAvailable()` falso: `save` → `'session'`, o arquivo não é criado, `resolve` → `source:'session'`, um store novo não vê a chave.
  - Arquivo corrompido (texto qualquer) → o store abre vazio, sem lançar.

- [ ] **Step 2: Rodar e ver falhar.** `npm run build; node --test tests/api_keys.test.js`

- [ ] **Step 3: Implementar.** Arquivo JSON `{formato:'llama-launcher-chaves',versao:1,funcoes:{<id>:<base64>},decisor:{…}}`, gravado com `mode:0o600` (escrever em `.tmp` e renomear). A chave nunca entra em mensagem de erro.

- [ ] **Step 4: Rodar e ver passar.** Mesmo comando.

- [ ] **Step 5: Commit:** `git commit -m "feat: chaves das funções de API cifradas por área" -- src/api_keys.ts tests/api_keys.test.js` (depois de `git add` dos dois).

### Task 3: Repasse de chat (`api_origin.ts`)

**Files:**
- Create: `src/api_origin.ts`
- Test: `tests/api_origin.test.js`

**Interfaces:**
- Consumes: `providerFailure`, `networkFailure` (Task 1).
- Produces:
  - `createApiOrigin(o: {role: 'chat'|'reviewer'|'decider'; exposedModel: string; provider: {id; label; baseUrl}; model: string; providerKey: string; launcherKey: string|null; timeoutMs?: number; now?: ()=>number; onEvent?: (e: OriginEvent)=>void})` →
    `{server; jobs(): {id: number; route: 'chat'|'decisions'; model: string; client: string; since: string; stream: boolean}[]; cancel(id: number): boolean; listen(port: number, host: string): Promise<number>; close(): void}`
  - `type OriginEvent = {id: number; kind: 'inicio'|'fim'|'erro'; route: 'chat'|'decisions'; ms?: number; tokens?: {prompt?: number; completion?: number}; message?: string}`
  - `originLogLine(e: OriginEvent): string` — `[nuvem] pedido 3: início`; `[nuvem] pedido 3: fim em 1,2 s · 120+45 tokens` (parte de tokens só quando há); `[nuvem] pedido 3: erro: <message>`.

Comportamento (exatamente):
- 403 `Pedido de navegador recusado.` para `Origin` ou `sec-fetch-site: cross-site`, antes de tudo.
- `launcherKey` não nulo: falta ou diferença → 401 `Chave ausente ou inválida. Use a chave do launcher (Copiar chave).` (`authentication_error`), comparação com `crypto.timingSafeEqual`.
- `GET /health` → 200 `{status:'ok'}`. `GET /v1/models` → `{object:'list',data:[{id:exposedModel,object:'model',owned_by:provider.id}]}`.
- `POST /v1/chat/completions` (chat e reviewer): corpo JSON até 4 MiB (413 `Pedido grande demais.`, 400 `JSON inválido.`); `messages` ausente/vazio → 400 `messages precisa ser uma lista não vazia.`; envia `{...body, model:o.model}` a `<baseUrl>/chat/completions` com `redirect:'error'`, `Authorization: Bearer <providerKey>`.
  - Provedor não-ok: status do cliente 429 (`rate_limit_exceeded`) se o provedor deu 429, senão 502 (`upstream_error`); mensagem `providerFailure(label,status,corpo)`.
  - Sem stream: devolve o JSON do provedor (200); se o JSON tiver `error`, trata como `providerFailure(label,200,…)` com 502.
  - Com `stream:true`: cabeçalho `text/event-stream`, linhas repassadas na ordem; a linha `data:` cujo JSON tem `error` vira `data: {"error":{"message":"<providerFailure(label,200,…)>","type":"upstream_error"}}` seguida do fim da resposta (sem `[DONE]`) e do abort ao provedor; `usage` visto num chunk entra no evento `fim`.
  - Falha de rede antes da resposta → 502 `networkFailure`; no meio do stream → evento SSE de erro com esse texto, sem `[DONE]`.
  - Prazo (`timeoutMs`, padrão 10 min): 504 `Tempo esgotado: a <P> demorou mais de 10 minutos.` (ou evento SSE com esse texto se o stream começou).
  - `res` fechado antes do fim → abort ao provedor, job removido, evento `erro` com `Pedido cancelado.`
- Outras rotas → 404 `Rota inexistente. Use /v1/models ou /v1/chat/completions.` (no Decisor, Task 4 muda o texto).
- `onEvent`: `inicio` ao aceitar; `fim` com `ms` e `tokens`; `erro` com o **texto fixo** do cliente (nunca o corpo do provedor).

- [ ] **Step 1: Testes que falham.** Provedor falso: `http.createServer` em `127.0.0.1:0` que grava cada pedido (cabeçalhos e corpo) e responde conforme o modelo pedido. Casos:
  - `/health` 200; `/v1/models` lista só `modelo-local`.
  - `Origin: https://site.example` sem chave no Local (`launcherKey:null`) → 403; `sec-fetch-site: cross-site` → 403.
  - `launcherKey:'L'`: sem Bearer → 401; Bearer `L` → passa.
  - `launcherKey:null` com `Authorization: Bearer qualquer` → passa (o modo conjunto e o terminal sempre mandam a chave do launcher).
  - Chat sem stream: o provedor recebe `model` trocado, `tools` e `temperature` intactos e `authorization: Bearer P`; o cliente recebe o JSON do provedor.
  - Chat com stream: chunks chegam ao cliente em ordem e terminam em `[DONE]`; evento `fim` traz os tokens do `usage`.
  - Provedor 401 com corpo `"sua chave sk-or-SEGREDO"` → cliente 502, mensagem `A Teste recusou a chave.`, corpo sem `SEGREDO`; evento `erro` sem `SEGREDO`.
  - Provedor 429 → cliente 429 com o texto de limite.
  - Review Focus 1: provedor responde 302 para um segundo servidor local; o segundo servidor não recebe nenhum pedido; cliente 502 `Não foi possível falar com a Teste.`
  - Review Focus 3: stream com HTTP 200 que manda um chunk e depois `data: {"error":{"message":"SEGREDO"}}` → cliente recebe o texto fixo, sem `SEGREDO` e sem `[DONE]`.
  - Review Focus 2: cliente aborta (`AbortController`) no meio de um stream lento → o provedor falso vê a conexão fechada e `jobs()` fica vazio.
  - `timeoutMs:200` com provedor que não responde → 504.
  - Corpo maior que 4 MiB → 413; `cancel(id)` de um pedido em andamento → `true` e o pedido termina.
  - `originLogLine` nos três formatos.

- [ ] **Step 2: Rodar e ver falhar.** `npm run build; node --test tests/api_origin.test.js`

- [ ] **Step 3: Implementar `src/api_origin.ts`** seguindo `cloud_bridge.ts` e `conjunto.ts` (`send`, `fail`, `server.requestTimeout=0`, `headersTimeout=10000`, `close()` cancela tudo e chama `closeAllConnections`). Stream: ler `up.body` com `TextDecoder`, buffer por linha, respeitar `drain` (`once(res,'drain',{signal})`).

- [ ] **Step 4: Rodar e ver passar.**

- [ ] **Step 5: Commit:** `git commit -m "feat: repasse de chat para funções de API" -- src/api_origin.ts tests/api_origin.test.js`

### Task 4: Repasse do Decisor (`/v1/systemone`)

**Files:**
- Modify: `src/api_origin.ts`
- Test: `tests/api_origin.test.js`

**Interfaces:**
- Consumes: `createApiOrigin` (Task 3). Produces: o mesmo objeto, com a rota nova quando `role==='decider'`.

Comportamento: só com `role:'decider'`. `POST /v1/systemone` com `{state, questions}` (`questions` objeto não vazio; senão 400 `questions precisa ser um objeto com ao menos uma pergunta.`) → `POST <baseUrl>/decisions` com `{model, state, questions}`. Resposta ok: para cada nome em `questions`, `answers[nome]` existe e `type!=='refusal'`; senão 502 `O modelo de decisão não respondeu a todas as perguntas.` Sucesso: 200 `{answers}` como veio. Erros do provedor: mesmas regras da Task 3. No Decisor, `POST /v1/chat/completions` → 404 `O Decisor de nuvem só atende /v1/systemone.`; outras rotas → 404 `Rota inexistente. Use /v1/models ou /v1/systemone.` Nos outros papéis, `/v1/systemone` → 404 da Task 3.

- [ ] **Step 1: Testes que falham:** o provedor falso recebe `{model,state,questions}` em `/decisions`; resposta `{answers:{conferir:{type:'choice',choice:'check',probabilities:{check:0.8,direct:0.2}}}}` volta igual; pergunta faltando → 502 com o texto fixo; `type:'refusal'` → 502; `questions` vazio → 400; chat no Decisor → 404; `/v1/systemone` num repasse `chat` → 404.
- [ ] **Step 2: Ver falhar.** `npm run build; node --test tests/api_origin.test.js`
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Ver passar.**
- [ ] **Step 5: Commit:** `git commit -m "feat: Decisor de nuvem pela Decisions API da OpenRouter" -- src/api_origin.ts tests/api_origin.test.js`

### Task 5: Regra de firewall para a função de nuvem

**Files:**
- Modify: `src/firewall.ts` (`validateRuleOptions`)
- Test: `tests/firewall.test.js`

**Interfaces:**
- Produces: `validateRuleOptions({program, port, remoteAddress, origin:true})` aceita só o programa do launcher (`SHARING_PROGRAMS`) e porta em `PORT_MIN..PORT_MAX` (8080–8180); devolve `{program,port,remoteAddress,origin:true}`. Programa errado → `A regra da função de nuvem só pode liberar o launcher.` `origin` e `sharing` juntos → `Regra de firewall inválida.` O comportamento atual (servidor e compartilhamento) não muda.

- [ ] **Step 1: Testes que falham:** `{program:'C:/Apps/Llama Desktop Launcher.exe',port:8081,remoteAddress:'192.168.1.0/24',origin:true}` passa e mantém `origin:true`; `port:8200` com `origin` lança; `llama-server.exe` com `origin` lança a mensagem nova; `buildFirewallScript` da regra nova contém `-LocalPort 8081`; os testes antigos continuam passando.
- [ ] **Step 2: Ver falhar.** `npm run build; node --test tests/firewall.test.js`
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Ver passar.**
- [ ] **Step 5: Commit:** `git commit -m "feat: regra de firewall da função de nuvem" -- src/firewall.ts tests/firewall.test.js`

### Task 6: Integração no processo principal

**Files:**
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces (IPC, expostos em `window.llama` pelo preload e tipados no `.d.ts`):
  - `originSet(role, {origin, provider, model})` → `state()`; `originKeySave(role, provider, key)` → `state()`; `originKeyRemove(role, provider)` → `state()`;
    `originModels(role, provider)` → `{id, context?}[]`; `originStart(role, {host})` → `state()`; `monitorCancelOrigin(role, id)` → `true`.
    `role` ∈ `'chat'|'reviewer'|'decider'` (outro valor → `Função inválida.`). Canais: `origin-set`, `origin-key-save`, `origin-key-remove`, `origin-models`, `origin-start`, `monitor-cancel-origin`, todos com `validateSender(e)`.
  - `state().origins = {chat, reviewer, decider}`, cada um `{...normalizeOrigin(configuration.origins?.[role], role), running: boolean, key: keyStore.status(area, provider)}`;
    `state().apiProviders = PROVIDERS.map(({id,label,envVar})=>({id,label,envVar}))`.
  - Objetos ativos de nuvem (lidos pelo renderer, conjunto, terminal, controle, Monitor), todos com `origin:'api', provider, providerLabel, apiModel, name: '<P> · <modelo>', host, scope, port, endpoint`:
    `active` também com `engine:'api', engineLabel:'API · <P>', modelId: core.apiModelId, parallel: 4, context, modelPath:'', remoteUrl:null, browserUrl:null, containerName:null, firewallProgram: process.execPath, runtime:{}, resources:null, sharingEndpoint:null`;
    `reviewerActive` com `modelId: review.ALIAS, resources:null`; `deciderActive` com `modelId: decisions.ALIAS, endpoint: 'http://<host>:<port>/v1/systemone', resources:null`.

Passos de código (cada um com o detalhe que o código atual não decide):
- [ ] **Step 1: Estado e cofre.** `safeStorage` entra no `require('electron')`; `keyStore = apiKeys.createKeyStore({file: path.join(app.getPath('userData'),'api-keys.json'), cipher: safeStorage, env: process.env})` criado depois do `app` pronto; `apiOrigins: Record<OriginRole, any> = {chat:null, reviewer:null, decider:null}`; `keyArea(role) = role==='decider'?'decisor':'funcoes'`. `serverBusy`, `reviewerBusy` e `deciderBusy` passam a contar `apiOrigins[role]`. `modelsLoaded()` não muda (a nuvem não usa memória).
- [ ] **Step 2: IPC de configuração e chave.** `origin-set` recusa com `Pare a função antes de trocar a origem.` quando a função está ocupada; `origin:'cli'` → `A origem CLI chega numa próxima versão.`; decider com provedor diferente de OpenRouter → `O Decisor por API usa só a OpenRouter.`; `model` fora de `MODEL_ID` → `ID de modelo inválido.`; grava `configuration.origins[role]` mantendo `host`. `origin-key-save` nunca devolve nem registra a chave. `origin-models` usa `keyStore.resolve(...)?.key ?? null`.
- [ ] **Step 3: Ligar.** `startApiOrigin(role, host, persist=true)`: mesmas travas da função local (mesmas mensagens; para `chat` também `chatBusy()`, `tuneAbort`, `engineBusy`); origem precisa ser `api` e ter modelo (`Escolha o modelo da API.`); chave via `keyStore.resolve` ou `missingKeyMessage`; `access` como hoje (`Escolha um endereço de rede disponível.`). Dentro de `starts.run(role, …)`: `launcherKey = scope==='Local'?null:network.ensureKey(apiKeyPath())`; porta por `mainPort`/`freePort` com as faixas da função; `createApiOrigin(...)` com `onEvent` escrevendo `originLogLine(ev)+'\n'` no registro da função (`log`, `reviewerLogText`, `deciderLogText`); `await origin.listen(port, host)` é o "pronto" (Ruling: sem `waitReady`); se `signal.aborted` depois do listen, fecha e lança. Contexto do Principal de nuvem: `context_length` do modelo por `listModels` em até 3 s, senão `32768` (Ruling: `clientCommands` exige contexto). Limpa o registro e escreve `[launcher] Ligando <Principal|Revisor|Decisor> por API · <P> · <modelo> · <scope> <host>:<port>`. `persist`: grava `configuration.origins[role].host` (e `accessHost` no Principal). `sockets.watch(origin.server, 'origin')`.
- [ ] **Step 4: Parar.** `stopServer`, `stopReviewer` e `stopDecider` também fecham `apiOrigins[role]`, zeram o objeto ativo, escrevem `[launcher] <função> de nuvem desligado.`, chamam `endApiChat`/`stopConjunto` como a saída do processo local faz hoje e mandam `stopped` / `reviewer-stopped` / `decider-stopped`. O `before-quit` fecha os três repasses.
- [ ] **Step 5: Pontos que hoje exigem o processo local.** `start-api-chat`: Principal vale com `server` **ou** `apiOrigins.chat`. `open-cli-terminal` e `copy-browser-link` com Principal de nuvem → `O Principal de nuvem não tem terminal CLI nem interface de navegador.` `controlServers()`: função de nuvem ligada vira `{origin:'api', provider, model: apiModel, model_id: 'api:<provider>/<modelo>', port, host, api_model?}` (Ruling: `model_id` informativo, `/v1/control/start` continua só local). `launcherServers()`: função de nuvem entra com `pid:null, key:null, slots:false` e rótulo `<função> · API <P>`. `monitor-snapshot` acrescenta `origins: [{role, label, provider, model, jobs}]`; `monitor-cancel-origin` chama `cancel` (`O pedido já terminou.` se falso). Rótulo de soquete `origin` → `Função de nuvem` (no renderer, Task 7).
- [ ] **Step 6: Firewall.** `create-firewall-rule` monta a lista a partir de todo alvo fora do Local cujo host está na faixa: Principal local (regra atual), Principal de nuvem, Revisor de nuvem e Decisor de nuvem (`{program: process.execPath, port, remoteAddress, origin:true}`), compartilhamento e conjunto (como hoje). Sem nenhum alvo → `Inicie um servidor LAN ou Tailscale no Windows primeiro.`; nenhum na faixa → `A faixa de clientes precisa conter o endereço da rede selecionada.`
- [ ] **Step 7: Verificar.** `npm test` → tudo pass (os testes atuais não podem quebrar). `npm run build` sem erro de tipo.
- [ ] **Step 8: Commit:** `git commit -m "feat: funções de nuvem no processo principal" -- src/main.ts src/preload.ts src/electron-api.d.ts`

### Task 7: Cartões, Monitor e terminal na tela

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`

**Interfaces:**
- Consumes: os IPC e o `state().origins` da Task 6.

Marcação (prefixo `P` = `main`, `reviewer`, `decider`), no topo dos campos de cada cartão:
`P-origin` (select: `local` "Local", `api` "API", `cli` "CLI (em breve)" desativado) e o bloco `P-api` (oculto no Local) com
`P-provider` (no Decisor só OpenRouter, desativado), `P-api-model` (input com `list="P-api-models"`, datalist), `P-fetch-models` "Buscar modelos",
`P-key-state`, `P-key-input` (`type=password`, `autocomplete=off`), `P-key-save` ("Salvar chave"; com chave salva o botão mostra "Trocar chave" e revela o campo), `P-key-remove` "Remover", `P-api-cost` (aviso).
Elementos só locais recebem a classe `local-only` e somem com API: no Principal modelo, motor, perfil, sessões simultâneas, recursos, "Abrir no navegador" e "Ajustar perfil"; no Revisor e no Decisor modelo, motor, dispositivo, contexto, ajustes de memória e recursos. O Endereço de acesso fica visível nas duas origens.

Textos:
- Chave: `Chave salva neste computador` · `Chave desta sessão (não foi possível cifrar no disco)` · `Chave da variável <VAR>` · `Sem chave`.
- Aviso: Local → `Cada pedido consome o seu saldo na <P>.`; fora do Local → `Acessível pela rede com a chave do launcher. Cada pedido consome o seu saldo na <P>.`
- Botão de iniciar com API: `Ligar principal` / `Ligar revisor` / `Ligar decisor` (com Local, os textos de hoje). Selo ligado: `Ativo · API · <scope>`. Endereço: `API: <endpoint> · <P> · <modelo>`.
- Revisor/Decisor de nuvem fora do Local no Windows: `Fora deste computador, crie a regra de firewall (Firewall do Windows, nesta tela) para liberar a porta <n>.` (como o conjunto).

- [ ] **Step 1: Marcação e estilos** (sem cores novas; reaproveitar classes de campos e botões existentes).
- [ ] **Step 2: `fillOrigin(s, role)`** chamado onde hoje se preenchem os cartões (`fillDecider`, revisor, Principal): mostra/oculta, preenche provedores de `s.apiProviders`, desativa os campos com a função ligada, mostra o estado da chave. Mudança em `P-origin`, `P-provider` ou `P-api-model` (no `change`) chama `originSet`. `P-key-save` lê o campo, chama `originKeySave`, **limpa o campo** já depois da chamada (sucesso ou erro). `P-fetch-models` preenche o datalist com `originModels`.
- [ ] **Step 3: Ligar e parar.** Com API, os botões de iniciar chamam `originStart(role,{host})` com o host do cartão; parar continua nos handlers atuais. No terminal integrado, *Conversar com: Principal* com Principal de nuvem já cai em `startApiChat` (porque `s.running`); o botão da CLI fica desativado.
- [ ] **Step 4: Monitor.** Tabela "Funções de nuvem" com `m.origins` (função, modelo, cliente, rota, tempo desde `since`, botão Cancelar → `monitorCancelOrigin`), no molde da tabela da ponte (`monitor-cloud`); vazia → `Nenhuma função de nuvem ligada.`; rótulo de soquete `origin` → `Função de nuvem`.
- [ ] **Step 5: Verificar.** `npm run build` sem erro; `npm test` pass; abrir o app (skill `run`) e conferir no Revisor: trocar para API mostra o bloco e oculta os campos locais; com a função ligada, origem e campos ficam desativados.
- [ ] **Step 6: Commit:** `git commit -m "feat: seletor de origem nos cartões e funções de nuvem no Monitor" -- src/index.html src/renderer.ts src/style.css`

### Task 8: Combinações com origem

**Files:**
- Modify: `src/combinations.ts`, `src/main.ts` (combinações), `src/renderer.ts` (texto dos papéis)
- Test: `tests/combinations.test.js`

**Interfaces:**
- Consumes: `providerById`, `DECISION_PROVIDER`, `MODEL_ID` (Task 1); `startApiOrigin` (Task 6).
- Produces: cada papel (`main`, `decider`, `reviewer`) pode ser `{origin:'api', provider: string, model: string}`; `capture(..., lastRun?, origins?: {main?: {provider; model}; decider?: …; reviewer?: …})` (parâmetro novo no fim); `planApply` devolve para o papel de API `{role, origin:'api', provider, model}`.

Regras: `normalize` de papel de API: provedor desconhecido → `Provedor desconhecido na combinação: <id>.`; Decisor fora da OpenRouter → `O Decisor por API usa só a OpenRouter.`; modelo fora de `MODEL_ID` → `Modelo da API inválido no <papel>.`; sem `settings`, `family`, `build` nem `measurements` de autotuning para o Principal de API. `findModel`/faltantes ignoram papéis de API. `exportable` não mexe em `settings` quando o Principal é de API.

- [ ] **Step 1: Testes que falham:** combinação antiga (sem `origin`) faz ida e volta por `toFile`/`fromFile` igual ao que faz hoje (Review Focus 4); Principal de API normaliza; Decisor `{origin:'api',provider:'openai',…}` lança; provedor `xyz` lança a mensagem; `planApply` com Revisor de API não acusa falta e devolve o passo de API; `capture` com `origins.main` grava o Principal de API e ignora `lastTune`; `toFile` de combinação com API não contém `key`, `apiKey` nem `Bearer`.
- [ ] **Step 2: Ver falhar.** `npm run build; node --test tests/combinations.test.js`
- [ ] **Step 3: Implementar `combinations.ts`.**
- [ ] **Step 4: `main.ts`.** `comboStatus` ignora papéis de API. `comboApply`: papel de API grava `configuration.origins[role]={origin:'api',provider,model,host:<o atual>}`; papel local grava `origin:'local'`; papel ausente fica local e desligado; Principal de API pula perfil e motor. `combinations-start`: papel de API liga por `startApiOrigin(role, host)` (host salvo da função ou `127.0.0.1`). `combinations-save` passa `origins` com as funções cuja origem atual é API.
- [ ] **Step 5: `renderer.ts`.** A linha de papéis da combinação mostra `API · <P> · <modelo>` para papel de API.
- [ ] **Step 6: Ver passar.** `npm test` → tudo pass.
- [ ] **Step 7: Commit:** `git commit -m "feat: combinações guardam a origem de cada função" -- src/combinations.ts src/main.ts src/renderer.ts tests/combinations.test.js`

### Task 9: Documentação, versão e grafo

**Files:**
- Modify: `docs/MANUAL-pt-BR.md`, `docs/MANUAL-en.md`, `docs/DIAGNOSTICS-pt-BR.md`, `docs/DIAGNOSTICS-en.md`, `docs/INTEGRATION-pt-BR.md`, `docs/INTEGRATION-en.md`, os PDFs correspondentes, `README.md`, `package.json`, `package-lock.json`, `graphify-out/` (versionado)

- [ ] **Step 1: Manuais e README.** Seção "Origem de cada função (Local ou API)": o seletor, provedores, onde a chave fica e a ordem salva → variável, o aviso de saldo, Decisor só OpenRouter com modelos de decisão, o que não existe na nuvem (navegador, CLI, perfis, teste de desempenho, `/props`, `/slots`). Diagnóstico: os textos de erro fixos e o que cada um quer dizer. Integração: `/v1/control/state` pode trazer função com `origin:'api'` e `model_id:'api:<provedor>/<modelo>'`; `/v1/control/start` continua só local.
- [ ] **Step 2: PDFs.** Regerar com `scripts/build_manual_pdfs.py` (ler o script para saber como chamá-lo); se faltar dependência na máquina, registrar no ledger e seguir sem os PDFs.
- [ ] **Step 3: Versão.** `npm version 0.30.0 --no-git-tag-version`; `npm run version:check` → `SemVer valid: 0.30.0`.
- [ ] **Step 4: Grafo e testes.** `graphify update .`; `npm test` → tudo pass.
- [ ] **Step 5: Commit:** `git add` dos arquivos acima e `git commit -m "docs: origens por função e versão 0.30.0" -- docs README.md package.json package-lock.json graphify-out`.

## Depois do plano (fora das tarefas)

Validação no app com o usuário: ele cadastra a própria chave da OpenRouter no cartão (o agente nunca digita chave),
liga o Revisor por API, confere o OpenCode/Aider na porta de sempre, liga o Decisor com o Jev e o modo conjunto, e cancela
um pedido no Monitor. Depois: PR, CI, merge pelo usuário, tag `v0.30.0` e conferência dos instaladores (regra de release).
