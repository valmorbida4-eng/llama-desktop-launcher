# Ferramentas do launcher em todos os motores (v0.42.0) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** levar Pesquisa na web, Navegador e Pastas à interface do llama.cpp por um servidor MCP do launcher, dar ao vLLM a página de conversa do launcher sem ferramentas, acrescentar a pasta de trabalho, mostrar no cabeçalho o modelo que está rodando e bloquear o gerenciamento de modelos pela interface do llama.cpp.

**Architecture:**
- As definições das ferramentas saem da página para um módulo compartilhado, usado pela página e pelo MCP.
- O MCP (`/_launcher/mcp`) é um módulo próprio, montado nos dois proxies. Ele chama as mesmas funções `act`, `search` e `read` que a página usa.
- No llama.cpp, o proxy fica sempre na frente. Ele injeta o servidor MCP em `/props` e recusa as rotas de gerenciamento de modelos.

**Tech Stack:** Electron 45, TypeScript compilado por `node scripts/build.js`, testes `node --test`, `node:http`; sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-20-mcp-motores-design.md`

## Global Constraints

- **Textos:** toda mensagem ao usuário e ao modelo é em português do Brasil. Use as frases do spec ao pé da letra:
  - recusa de gravação sem elicitação: "Gravações pedem aprovação. Mude o modo para Automático em Configurações ou use a página do launcher.";
  - botão do vLLM: "API do vLLM";
  - formato do cabeçalho: "<rodando> · iniciado como <iniciado>".
- **`src/chat_page.ts`:** o HTML/JS fica dentro de um template literal TS. Barras invertidas vão dobradas, e não pode haver crase nem `${` dentro do JS da página.
- **Erros:** nenhum caminho completo do sistema em texto que vá ao modelo, ao MCP ou à página. Use o caminho do modelo (apelido/resto), como em `model_folders.ts`.
- **Escopo das ferramentas:** só aparecem quando ligadas em Configurações. Pela rede (`'rede'`), só com a opção de rede ligada, exatamente como `config(origem).allowed` já decide.
- **Modo Aprovar:** gravações (e ações do navegador que já pedem aprovação, ou seja, todo `428` de `act`) nunca acontecem sem a confirmação do launcher.
- **Protocolo MCP:**
  - versões aceitas: `2025-11-25`, `2025-06-18` e `2025-03-26`; uma versão desconhecida pedida pelo cliente resulta em `2025-06-18`;
  - `serverInfo` é `{name:'llama-desktop-launcher', version:<versão do package.json>}`;
  - o cabeçalho de sessão é `Mcp-Session-Id`.
- **Versão:** `0.42.0` em `package.json` e `package-lock.json`, com `npm run version:check` OK.
- **Commits:** e-mail `279383975+valmorbida4-eng@users.noreply.github.com`, rodapé `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Falha conhecida:** "electron-winstaller uses the local directory API and tracks nested files" falha só nesta máquina e passa no CI. Não conta como regressão.

## Review Focus

1. **Cliente MCP manda notificação (sem `id`) ou lote (array):** notificação responde 202 sem corpo. Lote responde 400 com erro JSON-RPC `-32600`, sem derrubar o proxy. → Task 3.
2. **Sessão MCP desconhecida** (o launcher reiniciou e a página continuou aberta): responde 404 com erro JSON-RPC, para o cliente refazer o `initialize`. → Task 3.
3. **Elicitação nunca respondida** (o usuário fecha a aba): em 5 minutos a chamada termina com `isError` "A aprovação expirou." e o fluxo SSE fecha. A desconexão do cliente cancela na hora. → Task 3.
4. **`/props` do llama.cpp não vem em JSON**, ou vem comprimido: o proxy repassa sem mexer. → Task 4.
5. **Pasta de trabalho removida de Configurações** com uma conversa ainda usando o apelido dela: a ferramenta responde "A pasta de trabalho <apelido> não está mais liberada.", sem exceção solta. → Task 2.

---

### Task 1: Definições das ferramentas num só lugar

**Files:**
- Create: `src/model_tools.ts`
- Modify: `src/chat_page.ts` (remover as constantes `WEB_TOOLS`, `BROWSER_TOOLS` e `FOLDER_TOOLS` e ler de `CONFIG.toolDefs`), `src/network.ts` (`sendChatPage` passa `toolDefs`)
- Test: `tests/model_tools.test.js`

**Interfaces:**
- Produces:
  - `WEB_TOOLS`, `BROWSER_TOOLS` e `FOLDER_TOOLS`: arrays no formato OpenAI `{type:'function',function:{name,description,parameters}}`, com os mesmos nomes, descrições e esquemas de hoje (copiados de `chat_page.ts`).
  - `toolDefs(): {web: any[]; browser: any[]; folders: any[]}`.
  - `mcpTool(def): {name: string; description: string; inputSchema: object}`, que converte uma definição OpenAI para o formato do MCP.

- [ ] **Step 1: Teste**
  - `toolDefs().web.map(t=>t.function.name)` é `['web_search','open_page']`;
  - `.browser` traz os 6 `browser_*`;
  - `.folders` é `['folder_list','file_read','file_search','folder_create','file_write']`;
  - `mcpTool(FOLDER_TOOLS[4])` devolve `{name:'file_write', description:<a mesma>, inputSchema:{type:'object', properties:{path..., content...}, required:['path','content']}}`;
  - `chatPage('n',{})` contém `"toolDefs"`, e o texto da página não contém mais `const FOLDER_TOOLS=[`.
- [ ] **Step 2:** `npm run build` e `node --test tests/model_tools.test.js`. Esperado: FAIL (módulo ausente).
- [ ] **Step 3:** Criar o módulo e fazer a página usar `CONFIG.toolDefs` nos lugares onde usava as constantes (`toolList` em `generate`).
- [ ] **Step 4:** `node --test tests/model_tools.test.js tests/chat_page.test.js`. Esperado: PASS.
- [ ] **Step 5:** Commit "refactor: definições das ferramentas do modelo num módulo só".

### Task 2: Pasta de trabalho (núcleo, servidor e telas)

**Files:**
- Modify: `src/model_folders_core.ts`, `src/model_folders.ts`, `src/main.ts` (IPC `folders-set` aceita `work`), `src/index.html` + `src/renderer.ts` (card 11), `src/chat_page.ts` (botão Pastas)
- Test: `tests/model_folders.test.js`

**Interfaces:**
- Consumes: `FOLDER_TOOLS` da Task 1 (descrições atualizadas aqui).
- Produces:
  - `FoldersConfig.work: string|null`: o caminho absoluto da pasta de trabalho padrão. `normalizeFoldersConfig` só o aceita se for igual, sem diferenciar maiúsculas, a um `list[i].path`; senão fica `null`.
  - `core.applyWorkFolder(p: string, aliases: string[], work: string|null): string`:
    - com `work` e o primeiro segmento de `p` fora de `aliases` (comparação sem maiúsculas), devolve `work + '/' + p`;
    - em qualquer outro caso, devolve `p`.
  - `config(origem)` passa a incluir `trabalho: string|null`, o apelido de `work`.
  - `act(input)` aceita `input.trabalho?: string` (apelido):
    - ausente: usa o apelido de `c.work`;
    - apelido que não existe mais: falha com "A pasta de trabalho <apelido> não está mais liberada.".

- [ ] **Step 1: Testes**
  - `applyWorkFolder('notas/a.md',['Projeto','Arquivo'],'Projeto')` é `'Projeto/notas/a.md'`;
  - `applyWorkFolder('Arquivo/x.txt',…)` não muda;
  - `applyWorkFolder('arquivo/x.txt',…)` não muda (apelido vence, sem diferenciar maiúsculas);
  - `normalizeFoldersConfig({list:[{path:'C:\\A'}],work:'c:\\a'}).work` é `'C:\\A'`, e com `work:'C:\\B'` é `null`;
  - `act({tool:'file_read',args:{path:'leia-me.txt'},trabalho:'Projeto'})` lê `Projeto/leia-me.txt`;
  - `act({tool:'folder_list',args:{},trabalho:'Projeto'})` lista o conteúdo de Projeto e termina com a linha `Outras pastas liberadas: Arquivo`;
  - `act({...,trabalho:'Sumiu'})` rejeita com a mensagem exata (Review Focus 5);
  - a página contém o seletor `#folders-work` e envia `trabalho` no corpo de `/_chat/folders/act`.
- [ ] **Step 2:** Rodar `node --test tests/model_folders.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar**
  - **Núcleo:** `applyWorkFolder` é chamado no início de `resolve` (antes de `splitModelPath`) e no `path` do `file_search`.
  - **Descrições:** as de `FOLDER_TOOLS` e o `foldersPrompt` explicam a regra: "Com pasta de trabalho, caminhos sem o nome de uma pasta liberada são lidos dentro dela."
  - **Card 11:** ganha o select `#folders-work` "Pasta de trabalho padrão", com "Nenhuma" mais a lista. Ao mudar, chama `foldersSet({work})`.
  - **Página:** o botão Pastas abre um menu com "Pasta de trabalho: <select>". A escolha fica salva na conversa (`conv.trabalho`), e o padrão é `fdCfg.trabalho`.
- [ ] **Step 4:** Rodar `node --test tests/model_folders.test.js tests/model_folders_routes.test.js tests/chat_page.test.js`. Esperado: PASS.
- [ ] **Step 5:** Commit "feat: pasta de trabalho do modelo".

### Task 3: Servidor MCP do launcher

**Files:**
- Create: `src/launcher_mcp.ts`
- Test: `tests/launcher_mcp.test.js`

**Interfaces:**
- Consumes:
  - `toolDefs` e `mcpTool` (Task 1);
  - `web.config()`, `web.search(q, signal)` e `web.read(url, signal, max)`, que devolvem `{text}`;
  - `browser.config(origem)` e `browser.act(input, origem, signal)`;
  - `folders.config(origem)` e `folders.act(input, origem, signal)`.
  - `act` lança `{status:428, aprovacao:{id, descricao, aviso?, previa?}}` quando pede aprovação, e `{status:409}` quando o navegador está parado.
- Produces:
  - `createLauncherMcp({web, browser, folders, version}): {handle(req, res, origem: 'local'|'rede'): void; sessions(): number}`.
  - `tools/list`: `web_search` e `open_page`, se `web.config().enabled`; os `browser_*`, se `browser.config(origem).allowed`; as ferramentas de pasta, se `folders.config(origem).allowed`.

Comportamento que os testes fixam:
- **POST com `initialize`:**
  - cria a sessão e responde `application/json` com `{protocolVersion, capabilities:{tools:{}}, serverInfo}` e o cabeçalho `Mcp-Session-Id`;
  - guarda `params.capabilities.elicitation` da sessão;
  - mantém no máximo 50 sessões, descartando a mais antiga.
- **Pedidos sem sessão válida:** qualquer outro POST sem cabeçalho de sessão válido responde 404 com `{jsonrpc:'2.0', id, error:{code:-32001, message:'Sessão MCP desconhecida. Reconecte.'}}`.
- **Notificação** (sem `id`): 202. **Lote** (array): 400 com `-32600`. **GET:** 405. **DELETE com sessão:** encerra a sessão e responde 204.
- **`ping`:** `{}`.
- **`tools/call`:**
  - chama `act` com `{tool, args, max:12000, conversa:<id da sessão>}`, sem `modo`, de modo que vale o modo de Configurações;
  - nas pastas, não manda `trabalho`, de modo que vale o padrão;
  - sucesso: `{content:[{type:'text', text}], isError:false}`;
  - erro: `isError:true` com a mensagem;
  - nome desconhecido ou desligado: `isError:true` com "Ferramenta indisponível: <nome>.".
- **Aprovação (`428`), quando a sessão declarou elicitação:**
  - a resposta passa a ser `text/event-stream`;
  - o servidor emite `elicitation/create` com `id:'aprovacao-<n>'` e `params:{message, requestedSchema:{type:'object', properties:{}}}`, em que `message` junta `descricao`, `aviso` e, se houver, `\n\n` + `previa`;
  - o cliente responde num POST separado com `{id:'aprovacao-<n>', result:{action}}`, e esse POST recebe 202;
  - `accept`: repete `act` com `aprovado:id` e emite o resultado no fluxo;
  - `decline` ou `cancel`: o resultado é "O usuário recusou esta ação. Não tente de novo; siga sem ela ou pergunte ao usuário.";
  - fecha o fluxo em seguida.
- **Aprovação (`428`) sem elicitação:** `isError:true` com a frase do spec.
- **Elicitação sem resposta em 5 min:** "A aprovação expirou." (Review Focus 3). Fechar a conexão aborta o `signal` do `act`.

- [ ] **Step 1: Testes com servidores `http` falsos** (`web`, `browser` e `folders` de mentira)
  - `initialize` com cabeçalho e versão negociada;
  - `tools/list` com e sem cada ferramenta ligada, para `'local'` e `'rede'`;
  - `tools/call` com sucesso, com erro e com ferramenta desconhecida;
  - 428 com elicitação, em `accept` e em `decline`;
  - 428 sem elicitação, com a frase exata;
  - expiração, com o tempo injetável por parâmetro `approvalTimeoutMs` no teste;
  - notificação 202, lote 400, sessão desconhecida 404 (Review Focus 1 e 2);
  - limite de 50 sessões.
- [ ] **Step 2:** `npm run build` e `node --test tests/launcher_mcp.test.js`. Esperado: FAIL.
- [ ] **Step 3:** Implementar com `readJsonBody` de `network.ts` (limite de 3 MB). As mensagens SSE seguem o formato `event: message\ndata: <json>\n\n`.
- [ ] **Step 4:** `node --test tests/launcher_mcp.test.js`. Esperado: PASS.
- [ ] **Step 5:** Commit "feat: servidor MCP do launcher".

### Task 4: llama.cpp com o launcher na frente (MCP, `/props` e bloqueio de modelos)

**Files:**
- Modify: `src/engines.ts`, `src/network.ts`, `src/share_proxy.ts`, `src/main.ts`
- Test: `tests/launcher_mcp_proxy.test.js`

**Interfaces:**
- Consumes: `createLauncherMcp` (Task 3).
- Produces:
  - campos novos do motor em `engines.ts`:
    - llamacpp: `alwaysProxy:true`, `mcp:true`;
    - vllm: `chatPage:true`, `tools:false`, `monitorPath:'/docs'`, `monitorLabel:'API do vLLM'` (o vLLM é usado na Task 5);
  - opção nova dos proxies: `createProxy(..., {chatPage, mcp})` e `createShareProxy(..., {chatPage, mcp})`, em que `mcp` é o objeto de `createLauncherMcp`, ou `null`;
  - `network.modelAdminGuard(method, path): boolean`, verdadeiro para:
    - `DELETE /models`;
    - `POST /models`;
    - `POST /models/load`;
    - `POST /models/unload`.
    - O caminho é comparado sem a query e sem a barra final.
  - `network.injectMcpServer(props: any, url: string): any`:
    - lê `props.webui_settings ?? props.ui_settings`;
    - grava no mesmo campo (ou em `webui_settings`, se nenhum existir) o `mcpServers`, uma string JSON com os servidores já presentes mais `{id:'launcher', name:'Launcher', displayName:'Launcher', url, enabled:true, useProxy:false}`;
    - substitui uma entrada existente com `id:'launcher'`.

- [ ] **Step 1: Testes**
  - `modelAdminGuard` dá verdadeiro nos 4 casos (com e sem `?model=x`, com barra final) e falso em `GET /models` e `POST /v1/chat/completions`;
  - `injectMcpServer` com e sem servidores prévios e com uma entrada `launcher` antiga;
  - **proxy local com `mcp`**, contra um upstream falso que responde `/props`:
    - `GET /props` volta com o servidor injetado e `url` `http://127.0.0.1:<porta>/_launcher/mcp`;
    - com o MCP sem nenhuma ferramenta ligada, `/props` volta sem mexer;
    - `/props` com `content-encoding: gzip` ou corpo não JSON passa igual (Review Focus 4);
    - `DELETE /models?model=x` dá 403 com `error.message` "Pela interface aberta no launcher os modelos não são apagados, baixados nem trocados. Use o launcher.", e o upstream não recebe nada;
    - `POST /_launcher/mcp` chega ao `handle` com `'local'`;
  - **share proxy:** o mesmo, com `'rede'` e a URL da origem do share.
- [ ] **Step 2:** `npm run build` e `node --test tests/launcher_mcp_proxy.test.js`. Esperado: FAIL.
- [ ] **Step 3: Implementar**
  - Nos dois proxies, antes do repasse, nesta ordem:
    1. `/_launcher/mcp` → `mcp.handle`;
    2. `modelAdminGuard` → 403;
    3. `GET /props` com `mcp` e ferramentas ligadas → buscar no upstream (com os mesmos cabeçalhos, mas `accept-encoding: identity`), aplicar `injectMcpServer` e responder JSON.
  - Em `main.ts`:
    - criar `launcherMcp` no app ready, junto de `modelFolders`;
    - montar o proxy local quando `key || chatPage || info.alwaysProxy`;
    - no llama.cpp sem chave, `interfaceUrl = browserUrl`;
    - com chave, `interfaceUrl` é o share, como no Strata;
    - passar `mcp: info.mcp ? launcherMcp : null`.
- [ ] **Step 4:** Rodar `node --test tests/launcher_mcp_proxy.test.js tests/chat_monitor_guard.test.js tests/model_folders_routes.test.js`. Esperado: PASS.
- [ ] **Step 5:** Commit "feat: ferramentas do launcher na interface do llama.cpp".

### Task 5: vLLM com a página do launcher, sem ferramentas

**Files:**
- Modify: `src/chat_page.ts`, `src/network.ts` (`chatRoute`/`sendChatPage` levam `monitorPath`/`monitorLabel`/`tools`), `src/main.ts` (`chatPage` recebe esses campos de `info`)
- Test: `tests/chat_page.test.js`, `tests/chat_monitor_guard.test.js`

**Interfaces:**
- Consumes: campos do vLLM em `engines.ts` (Task 4).
- Produces:
  - `chatPage(nonce, {model, engine, monitor, monitorLabel, tools, toolDefs})`;
  - no proxy, `/monitor` mapeia para `options.chatPage.monitorPath || '/'`.

- [ ] **Step 1: Testes**
  - `chatPage('n',{engine:'vLLM', tools:false, monitorLabel:'API do vLLM'})` tem `"tools":false` e `"monitorLabel":"API do vLLM"` no CONFIG;
  - no JS da página, com `CONFIG.tools===false`, `#browser-toggle` e `#folders-toggle` ficam `disabled`, com o título "O vLLM só aceita ferramentas com um ajuste próprio para cada família de modelo." (verificar pela presença do texto e do ramo);
  - no proxy com `monitorPath:'/docs'`, `GET /monitor` chega ao upstream como `/docs`.
- [ ] **Step 2:** Rodar os testes. Esperado: FAIL.
- [ ] **Step 3:** Implementar. O rótulo do botão do monitor usa `CONFIG.monitorLabel || 'Monitor do ' + CONFIG.engine`.
- [ ] **Step 4:** Rodar os testes. Esperado: PASS.
- [ ] **Step 5:** Commit "feat: página de conversa do launcher no vLLM".

### Task 6: Cabeçalho com o modelo que está rodando

**Files:**
- Modify: `src/network.ts`, `src/share_proxy.ts`, `src/chat_page.ts`, `src/engines.ts` (`modelProbe:'strata'|'openai'`)
- Test: `tests/chat_model_header.test.js`

**Interfaces:**
- Produces:
  - rota `GET /_chat/model` nos dois proxies, quando houver `chatPage`, que responde `{rodando: string|null, iniciado: string}`. O proxy pergunta ao upstream:
    - Strata: `/api/models/current`, usando `model.display_name || model.id || name`;
    - `openai`: `/v1/models`, usando `data[0].id`.
    - Em falha, `rodando:null`.
  - `network.modelHeader(rodando: string|null, iniciado: string): string`:
    - sem `rodando`, ou igual a `iniciado` sem diferenciar maiúsculas: devolve `iniciado`;
    - diferente: devolve `rodando + ' · iniciado como ' + iniciado`.

- [ ] **Step 1: Testes**
  - `modelHeader('Ornith 1.5','Qwen4')` é `'Ornith 1.5 · iniciado como Qwen4'`;
  - `modelHeader(null,'Qwen4')` é `'Qwen4'`;
  - `modelHeader('qwen4','Qwen4')` é `'Qwen4'`;
  - a rota, com upstream falso Strata e upstream falso OpenAI, devolve `rodando` certo, e com upstream fora do ar devolve `null`;
  - a página busca `/_chat/model` ao abrir e a cada nova conversa, mostra o texto no cabeçalho e não tem mais o nome do modelo no estado vazio do meio da tela (o elemento que hoje mostra `CONFIG.model` no estado vazio sai).
- [ ] **Step 2:** Rodar os testes. Esperado: FAIL.
- [ ] **Step 3:** Implementar. A página aplica a mesma regra de `modelHeader`, replicada no JS sem `${`.
- [ ] **Step 4:** Rodar os testes. Esperado: PASS.
- [ ] **Step 5:** Commit "feat: cabeçalho mostra o modelo que está rodando".

### Task 7: Versão 0.42.0

**Files:** `package.json`, `package-lock.json`

- [ ] **Step 1:** Subir as duas versões para `0.42.0`.
- [ ] **Step 2:** Rodar `npm run version:check`. Esperado: OK.
- [ ] **Step 3:** Rodar `npm test > <workspace>/suite.log 2>&1` e ler o resumo. Esperado: só a falha conhecida do electron-winstaller.
- [ ] **Step 4:** Commit "chore: versão 0.42.0 (ferramentas do launcher em todos os motores)".

## Verificação no app (depois da revisão final)

Usar o launcher de teste (o electron do checkout principal apontado para a worktree), com a cópia de segurança do `settings.json`. Conferir:
- **llama.cpp no ROCm:**
  - a interface do llama.cpp abre pelo launcher;
  - o grupo "Launcher" aparece em Tools quando Pastas ou Navegador estão ligados, e some quando desligados;
  - leitura, busca, gravação em Aprovar (com elicitação ou com a recusa com a frase do spec, conforme a interface suportar) e pesquisa na web;
  - "Delete from disk" recusado.
- **Configuração salva no navegador:** se a interface do llama.cpp ignorar o `mcpServers` do `/props` por causa de uma configuração salva, aplicar o plano B do spec (aviso no Monitor com o passo a passo).
- **Strata:** cabeçalho com o modelo real, pasta de trabalho por conversa.
- **vLLM:** se iniciar nesta máquina, página com Navegador e Pastas desligados e botão "API do vLLM". Se não iniciar, informar.
- **Lançamento:** seguir a regra do AGENTS.md (PR, CI, tag `v0.42.0`, 10 instaladores).
