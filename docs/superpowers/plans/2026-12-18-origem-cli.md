# Origem CLI por função (v0.31.0): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ligar a opção **CLI** do seletor *Origem* nos cartões Principal, Revisor e Decisor (Claude Code, Codex, OpenCode, Antigravity, usando a assinatura do usuário), e remover o cartão *Modelos de nuvem*.

**Architecture:** a parte HTTP do `src/api_origin.ts` (rotas, chave, recusa de navegador, jobs, prazo, eventos, cancelamento) vira `src/origin_server.ts`, com uma fila opcional e dois executores: o de API (o código atual, sem mudar o comportamento) e o de CLI (`src/cli_origin.ts`). O executor de CLI chama `runCli` (`src/cli_run.ts`), que roda o programa uma vez por pedido numa pasta temporária. `runCli` usa a tabela de programas de `src/cli_programs.ts`: executável, argumentos, ambiente, leitura da saída, erros e conferência do isolamento. O `main.ts` passa a tratar "remoto" (API ou CLI) onde hoje testa `origin==='api'`.

**Tech Stack:** Electron + TypeScript, `node --test`, sem dependência npm nova.

**Spec:** `docs/superpowers/specs/2026-12-18-origem-cli-design.md` (ler inteiro antes de qualquer tarefa; ele manda sobre este plano).

## Global Constraints

- Versão **0.31.0** (`npm version 0.31.0 --no-git-tag-version`); regra de release do `AGENTS.md`.
- Sem dependência npm nova; Windows, Linux e macOS.
- Executável resolvido sem shell: PATH (ignorando `.`, vazio e entradas relativas) mais os caminhos conhecidos; no Windows, `.exe` direto (ou `node` + `.js` do Codex), nunca `.cmd`.
- Texto do pedido por **stdin** (Claude, Codex, agy) ou **arquivo** (OpenCode), nunca em argumento. O modelo só vai depois de `--model`, num argumento só, validado por `apiProviders.MODEL_ID`.
- Ambiente do programa **sem** `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CODEX_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY` (no Windows, sem diferenciar maiúsculas); `HOME`/`USERPROFILE` reais.
- Saída lida do programa: no máximo 4 MiB por pedido.
- Fila CLI: 2 execuções por função, 32 esperando; prazo de 10 min contando a fila.
- Textos fixos (copiar exatamente; `<Programa>` é o rótulo da tabela de programas):
  - ferramentas: `A origem CLI não executa ferramentas. Para o OpenCode com ferramentas, use a origem API ou Local.`
  - imagens: `A origem CLI só lê texto. Para imagens, use Local (modelo com visão) ou API.`
  - tipo de pergunta: `A origem CLI do Decisor só responde perguntas de escolha ou de sim/não.`
  - muitas perguntas: `Envie no máximo 10 perguntas por pedido.`
  - decisão incompleta (502): `O modelo de decisão não respondeu a todas as perguntas.`
  - fila (429): `Fila cheia: espere os pedidos em andamento terminarem.`
  - não instalado: `O <Programa> não foi encontrado nesta máquina.`
  - sem login: ``Entre na sua conta no <Programa> (rode `<comando de login>` num terminal).``
  - limite (429): `O <Programa> atingiu o limite da sua assinatura. Tente mais tarde.`
  - outra falha (502): `O <Programa> falhou ao responder (código N).`
  - prazo (504): `Tempo esgotado: o <Programa> demorou mais de 10 minutos.`
  - saída grande (502): `A resposta do <Programa> passou de 4 MiB.`
  - isolamento: `Esta versão do <Programa> não permite desligar as ferramentas; atualize o programa.`
  - lista de modelos: `Não foi possível listar os modelos do <Programa>; digite o nome.`
  - cartão: `Usa o login da sua assinatura nesse programa. Sem ferramentas: só texto.` (no Principal, mais ` Para o OpenCode com ferramentas, use a origem API.`)
- Rótulos dos programas: `claude` → `Claude Code`, `codex` → `Codex`, `opencode` → `OpenCode`, `agy` → `Antigravity`.
- Os testes da etapa 1 (`tests/api_origin.test.js`) passam **sem edição** depois da refatoração.
- Depois de mudar código: `PYTHONPATH="C:\Program Files\Python312\Lib\site-packages" py -3.12 -m graphify update .`
- Testes: `npm run build` e depois `node --test tests/<arquivo>.test.js`; suíte inteira com `npm test`.

## Decisões deste plano (rulings)

- **Modelo da CLI guardado à parte:** `configuration.origins[role]` ganha `program` e `cliModel` em vez de reaproveitar `model`. Assim, trocar Local/API/CLI não apaga o modelo de outra origem, e a etapa 1 continua igual. Para fora (combinações, estado da tela, API de controle), a parte CLI aparece como `{origin:'cli', program, model}`, como o desenho fixa. Se estiver errado, o custo é renomear um campo.
- **Programa desconhecido no `settings.json`** vira `claude`, como o provedor desconhecido vira `openrouter`.
- **Sem login e "não instalado" no meio de um pedido** respondem 502, com o texto fixo do caso.
- **Contexto exposto do Principal por CLI:** 32768, o mesmo valor de reserva da API.
- **API de controle:** `servers.<função>` de uma função por CLI traz `origin:'cli'`, `program`, `model` e `model_id: "cli:<programa>/<modelo ou padrao>"`. Ligar pela API de controle continua fora do escopo.
- **Firewall:** a ponte da 8180 nunca teve regra própria (escutava só em 127.0.0.1). `PORT_MAX=8180` em `src/firewall.ts` é o teto da faixa de regras e **não muda**.

## Review Focus

1. **Acentos e emoji no texto (Windows).** "ação 🚀" tem que chegar ao programa e voltar igual: stdin e arquivo em UTF-8. Teste na Tarefa 5.
2. **Conversa grande (2 MiB) por stdin.** Não pode travar o processo; o stdin é escrito enquanto stdout e stderr são lidos. Teste na Tarefa 5.
3. **Programa que sai com código 0 e não escreve nada.** Deve responder 502 (`falhou ao responder (código 0)`), nunca uma resposta vazia. Teste na Tarefa 5.
4. **Programa que despeja muito texto no stderr (10 MiB).** Não pode travar; guarda-se só o fim para classificar o erro. Teste na Tarefa 5.
5. **Modelo com espaço ou começando com `-`.** Recusado ao salvar, e nunca vira opção na linha de comando. Testes nas Tarefas 3 e 7.

---

### Task 1 (Tarefa 1): Sondar as quatro CLIs e gravar amostras (etapa 0)

Quem faz: o orquestrador (precisa das CLIs logadas desta máquina e de julgamento). Nenhum código de produto nesta tarefa.

**Files:**
- Create: `docs/superpowers/notes/2026-12-18-cli-sondagem.md`
- Create: `tests/fixtures/cli/<programa>-<caso>.txt` (saída real, um arquivo por caso)

- [ ] **Step 1: Versões e ajuda.** Para cada programa, `--version` e a ajuda do subcomando usado: `claude --help`, `codex exec --help`, `opencode run --help`, `agy --help`. Anotar, para cada flag de isolamento do desenho (seção "Como cada programa é chamado"), se existe nesta versão.
- [ ] **Step 2: Fixar, por programa:**
  - os **argumentos finais**: texto, texto aos poucos e JSON com esquema;
  - a **lista de flags que precisam aparecer na ajuda** (usada pela conferência de isolamento);
  - o **comando de login**;
  - como **listar modelos** sem interação; se não houver jeito, anotar "sem lista" (vale o campo livre com o aviso).
- [ ] **Step 3: Gravar amostras reais.** Pedido curto ("Responda só: ok"), sem a chave de API no ambiente, em pasta temporária. Por programa, cinco amostras:
  - `texto` (saída comum);
  - `stream` (saída aos poucos, se houver);
  - `esquema` (Decisor com uma pergunta `choice` de opções `a`/`b`);
  - `sem-login` (rodar com um diretório de configuração vazio, por exemplo `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `XDG_CONFIG_HOME`/`XDG_DATA_HOME` ou equivalente, para provocar o erro de conta);
  - `lista-modelos`.

  Cada amostra guarda stdout, stderr e o código de saída, separados por `=== stdout ===`, `=== stderr ===` e `=== code: N ===`. O limite da assinatura não dá para provocar: anotar o texto conhecido da documentação ou da ajuda, ou "desconhecido".
- [ ] **Step 4: Limpar as amostras.** Trocar e-mail, nome de conta, IDs de sessão/organização, caminhos com o nome do usuário e tokens por `<removido>`. Depois rodar `grep -rniE "@|celio|session_id\":\"[0-9a-f-]{8}|sk-|Bearer" tests/fixtures/cli` e confirmar que só sobram os marcadores.
- [ ] **Step 5: PC remoto (Linux).** Pedir ao usuário o OK para perguntar à sessão do PC remoto quais destas CLIs estão instaladas lá, em que versão, e o resultado de `--help` das flags de isolamento, só leitura. Anotar no mesmo arquivo de notas. Sem OK, anotar "remoto não conferido".
- [ ] **Step 6: Commit.**
```bash
git add docs/superpowers/notes/2026-12-18-cli-sondagem.md tests/fixtures/cli
git commit -m "docs: sondagem das CLIs para a origem CLI (amostras reais)"
```

As notas são a **fonte dos valores por programa** nas Tarefas 3 e 4 (argumentos, flags exigidas, comando de login, sinais de erro).

### Task 2 (Tarefa 2): Repasse comum com fila (`origin_server`) e API como executor

**Files:**
- Create: `src/origin_server.ts`
- Modify: `src/api_origin.ts` (vira executor sobre `createOriginServer`; mantém `module.exports={createApiOrigin,originLogLine}`)
- Test: `tests/origin_server.test.js` (novo); `tests/api_origin.test.js` (sem edição)

**Interfaces:**
- Produces, em `src/origin_server.ts`:
  ```ts
  type OriginEvent={id: number; kind: 'inicio'|'fim'|'erro'; route: 'chat'|'decisions'; ms?: number; tokens?: {prompt?: number; completion?: number}; message?: string};
  type Job={id: number; route: 'chat'|'decisions'; signal: AbortSignal; reason: ''|'timeout'|'client'|'cancel'|'upstream-error';
    usage: {prompt_tokens?: number; completion_tokens?: number}|null; finished: boolean;
    refuse(status: number,message: string,type: string): void; end(error?: string): void; failure(): void};
  type Executor={
    check?(route: 'chat'|'decisions',body: any): {status: number; message: string}|null; // antes de criar o job (400 etc.)
    chat?(job: Job,req: any,res: any,body: any): Promise<void>;
    decide?(job: Job,req: any,res: any,body: any): Promise<void>;
    streamOf?(route: 'chat'|'decisions',body: any): boolean;
  };
  function createOriginServer(o: {role: 'chat'|'reviewer'|'decider'; exposedModel: string; ownedBy: string; launcherKey: string|null;
    timeoutText: string; failureText: string; executor: Executor; limit?: number; maxQueue?: number;
    timeoutMs?: number; now?: ()=>number; onEvent?: (e: OriginEvent)=>void}):
    {server: any; jobs(): {id: number; route: string; model: string; client: string; since: string; stream: boolean; state: 'queued'|'running'}[];
     cancel(id: number): boolean; listen(port: number,host: string): Promise<number>; close(): void};
  function originLogLine(e: OriginEvent): string; // movida sem mudança
  module.exports={createOriginServer,originLogLine};
  ```
- `src/api_origin.ts`: `createApiOrigin(o)` com a mesma assinatura de hoje. Monta o executor com o `chat`/`decide` atuais (fetch ao provedor) e chama `createOriginServer` sem `limit`. `timeoutText` = `` `Tempo esgotado: a ${label} demorou mais de 10 minutos.` ``; `failureText` = `networkFailure(label)`; `ownedBy` = `provider.id`.

Regras do servidor comum (o que hoje está no `api_origin`, mais a fila):
- Mantém a recusa de navegador, a chave do launcher, `/health`, `/v1/models` (com `owned_by: ownedBy`), as rotas e os 404 do Decisor, o limite de 4 MiB do corpo (413) e o `JSON inválido.` (400).
- `executor.check` roda antes do job; se devolver algo, responde `{error:{message,type:'invalid_request_error'}}` com o status dado. A validação atual de `messages` e de `questions` do API vira o `check` do executor de API, com os mesmos textos.
- **Fila** (só quando há `limit`): job novo com `limit` execuções em andamento → `state:'queued'`. Com `maxQueue` (padrão 32) já esperando → 429 `Fila cheia: espere os pedidos em andamento terminarem.` (`type:'rate_limit_exceeded'`), sem criar job. O prazo começa ao criar o job. Quando um job termina (`end`), o próximo da fila começa.
- Cancelamento, saída do cliente ou prazo **enquanto na fila**: sai da fila sem chamar o executor. Cancelar → 502 `Pedido cancelado.`; cliente → só `end('Pedido cancelado.')`; prazo → 504 `timeoutText`.
- `job.signal` aborta em cancelar, cliente, prazo e `close()`; o executor deve parar o que estiver fazendo.

- [ ] **Step 1: Escrever os testes que falham** em `tests/origin_server.test.js`, com um executor falso cujo `chat` espera um sinal externo ou o abort:
  - `fila: com limit 2, o terceiro pedido fica queued e começa quando um termina` (confere `jobs()` com dois `running` e um `queued`, depois três respostas 200);
  - `fila cheia: limit 1 e maxQueue 1, o terceiro pedido recebe 429 com o texto fixo`, com `assert.equal(body.error.message,'Fila cheia: espere os pedidos em andamento terminarem.')`;
  - `prazo conta a fila: timeoutMs 50 e limit 1, o pedido na fila recebe 504 com timeoutText e o executor não é chamado para ele`;
  - `cancel(id) de um pedido na fila responde 502 "Pedido cancelado." e não chama o executor`;
  - `cliente que fecha na fila tira o pedido da fila`, com `jobs().length===1` logo depois;
  - `close() aborta o signal dos jobs em andamento` (o executor falso registra `signal.aborted===true`);
  - `check do executor responde 400 antes de criar job` (nenhum evento `inicio`);
  - `/v1/models usa ownedBy`.
- [ ] **Step 2:** `npm run build; node --test tests/origin_server.test.js` → falha (`Cannot find module '../build/app/origin_server'`).
- [ ] **Step 3:** Implementar `src/origin_server.ts` e reescrever `src/api_origin.ts` sobre ele, sem mudar textos, status ou ordem de eventos.
- [ ] **Step 4:** `npm run build; node --test tests/origin_server.test.js tests/api_origin.test.js tests/conjunto.test.js` → tudo passa, e `git diff --stat tests/api_origin.test.js` vazio.
- [ ] **Step 5: Commit.** `git add src/origin_server.ts src/api_origin.ts tests/origin_server.test.js && git commit -m "refactor: repasse comum com fila; API vira executor"`

### Task 3 (Tarefa 3): Tabela de programas: executável, argumentos, ambiente e isolamento

**Files:**
- Create: `src/proc.ts` (`killTree`, movida de `src/cloud_bridge.ts`, sem mudança)
- Create: `src/cli_programs.ts`
- Test: `tests/cli_programs.test.js`

**Interfaces:**
- Produces:
  ```ts
  type ProgramId='claude'|'codex'|'opencode'|'agy';
  const PROGRAMS: readonly {id: ProgramId; label: string; loginCommand: string}[]; // ordem: claude, codex, opencode, agy
  const PROGRAM_IDS: readonly ProgramId[];
  function programById(id: string): {id: ProgramId; label: string; loginCommand: string}; // desconhecido → throw Error(`Programa desconhecido: ${id}.`)
  type Resolved={command: string; prefixArgs: string[]};
  function resolveProgram(id: ProgramId,env?: Record<string,string|undefined>,platform?: string,exists?: (f: string)=>boolean): Resolved|null;
  function programEnv(id: ProgramId,env: Record<string,string|undefined>,platform?: string): Record<string,string>;
  type Invocation={args: string[]; stdin: string; files: Record<string,string>; outFile?: string};
  function invocation(id: ProgramId,r: {model: string; prompt: string; schema?: object; stream: boolean}): Invocation; // nomes de arquivo relativos à pasta do pedido
  function requiredFlags(id: ProgramId): {helpArgs: string[]; flags: string[]};
  function missingIsolation(id: ProgramId,helpText: string): string[];
  // proc.ts
  function killTree(child: any): void;
  ```
- Valores por programa (argumentos, `requiredFlags`, `loginCommand`, variáveis de isolamento do OpenCode, settings do agy) vêm **das notas da Tarefa 1**. O ponto de partida é a seção "Como cada programa é chamado" do desenho.
- `resolveProgram`:
  - **OpenCode:** a lógica atual de `resolveOpencode`.
  - **Codex no Windows:** `{command: process.execPath do node encontrado no PATH, prefixArgs: [<dir>/node_modules/@openai/codex/bin/codex.js]}`. O caminho exato vem das notas.
  - **Claude e agy:** o `.exe` (Windows) ou o binário (Linux/macOS) no PATH, mais os caminhos conhecidos das notas (por exemplo `~/.local/bin`).
  - Entradas de PATH vazias, `.` ou relativas são ignoradas.
- `programEnv`: copia `env` sem as cinco variáveis de chave (comparação sem diferenciar maiúsculas no `win32`). No `opencode`, acrescenta `OPENCODE_PERMISSION={"*":"deny"}` e as variáveis `OPENCODE_DISABLE_*` das notas.

- [ ] **Step 1: Testes que falham** em `tests/cli_programs.test.js`:
  - `PROGRAMS tem os quatro rótulos fixos` (`['Claude Code','Codex','OpenCode','Antigravity']`);
  - `programById recusa desconhecido` (`/Programa desconhecido: gemini\./`);
  - `resolveProgram ignora PATH relativo e "."` (com `exists` falso que só aceita `./opencode` → `null`);
  - `resolveProgram acha o opencode.exe que o .cmd do npm chama` (o teste atual de `cloud_bridge.test.js`, movido);
  - `resolveProgram do codex no Windows devolve node + codex.js`;
  - `programEnv remove as cinco chaves, inclusive com outra caixa no Windows` (`{Openai_Api_Key:'x', PATH:'p'}` → sem a chave, com PATH);
  - `programEnv do opencode nega permissões` (`JSON.parse(env.OPENCODE_PERMISSION)['*']==='deny'`);
  - `invocation nunca põe o texto nos argumentos` (para cada programa, prompt `"PROMPT-ÚNICO"`: nenhum `args` contém o texto; ele aparece em `stdin` ou em `files`);
  - `invocation põe o modelo num argumento só, logo depois de --model` (modelo `a/b:c` → `args[args.indexOf('--model')+1]==='a/b:c'`); modelo vazio → sem `--model` (exceto opencode, que lança `Error('No OpenCode, escreva o modelo como provedor/modelo.')`);
  - `invocation com schema grava o esquema em arquivo (codex) ou passa como argumento JSON (claude/agy), conforme as notas`;
  - `missingIsolation acusa as flags ausentes` (ajuda sem `--strict-mcp-config` → lista que contém essa flag; ajuda real das notas → `[]`).
- [ ] **Step 2:** `npm run build; node --test tests/cli_programs.test.js` → falha (módulo ausente).
- [ ] **Step 3:** Implementar `src/proc.ts` e `src/cli_programs.ts`. Não apagar nada de `src/cloud_bridge.ts` ainda (a Tarefa 9 apaga).
- [ ] **Step 4:** `node --test tests/cli_programs.test.js` → passa.
- [ ] **Step 5: Commit.** `git commit -m "feat: tabela de programas da origem CLI"` (com os três arquivos).

### Task 4 (Tarefa 4): Leitura da saída, erros e lista de modelos

**Files:**
- Modify: `src/cli_programs.ts`
- Test: `tests/cli_programs.test.js` (mais casos, lendo `tests/fixtures/cli/*`)

**Interfaces:**
- Produces:
  ```ts
  type ReadResult={text: string; usage?: {prompt: number; completion: number}; json?: any; error?: string};
  function createReader(id: ProgramId,onText: (t: string)=>void): {push(chunk: string): void; end(outFileText?: string): ReadResult};
  function classifyFailure(id: ProgramId,code: number|null,stderrTail: string,read: ReadResult): {status: number; message: string};
  function modelListArgs(id: ProgramId): string[]|null; // null = programa sem lista
  function parseModelList(id: ProgramId,stdout: string): string[]; // só nomes que passam em apiProviders.MODEL_ID, sem repetição, no máximo 2000
  ```
- `createReader`:
  - **OpenCode:** a lógica de `createEventReader`, movida. Tokens = `input` e `output+reasoning`.
  - **Claude, Codex e agy:** o formato registrado nas notas. O Codex lê a resposta de `outFileText`.
  - `onText` só é chamado quando o programa entrega partes. `json` é a resposta estruturada do esquema, quando houver.
  - `usage` só existe se o programa informou tokens.
- `classifyFailure` usa os sinais das notas (código de saída e trechos de stderr/eventos) e devolve um texto fixo das Global Constraints, sempre com o rótulo do programa:
  - sem login → 502 com o texto de login, usando `loginCommand`;
  - limite → 429;
  - os demais → 502 `falhou ao responder (código N)`; `code===null` vira `?`.

- [ ] **Step 1: Testes que falham**, um por amostra gravada:
  - `reader de <programa> lê a amostra texto` (texto esperado `ok`, ignorando maiúsculas e pontuação no fim);
  - `reader de <programa> com stream chama onText em partes` (`parts.length>=1` e `parts.join('')===result.text`);
  - `reader de <programa> lê o JSON do esquema` (`result.json` com a chave da pergunta);
  - `classifyFailure da amostra sem-login dá o texto de login`;
  - `classifyFailure nunca devolve texto do stderr` (stderr `"conta x@y.com token sk-abc"` com código 1 → mensagem sem `@` e sem `sk-`);
  - `parseModelList da amostra lista-modelos` (pelo menos um nome; nenhum começa com `-`);
  - `createEventReader do OpenCode`: os casos atuais de `tests/cloud_bridge.test.js` que leem eventos, movidos.
- [ ] **Step 2:** `npm run build; node --test tests/cli_programs.test.js` → os novos falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `node --test tests/cli_programs.test.js` → passa.
- [ ] **Step 5: Commit.** `git commit -m "feat: leitura da saída e erros fixos das CLIs"`

### Task 5 (Tarefa 5): Executar um pedido (`runCli`), conferir isolamento e listar modelos

**Files:**
- Create: `src/cli_run.ts`
- Create: `tests/fixtures/cli/fake-cli.js` (programa falso em node, comandado por variáveis de ambiente `FAKE_MODE`)
- Test: `tests/cli_run.test.js`

**Interfaces:**
- Consumes: `cli_programs` (Tarefas 3 e 4) e `proc.killTree`.
- Produces:
  ```ts
  class CliFailure extends Error {status: number}
  function runCli(o: {program: ProgramId; resolved: Resolved; model: string; prompt: string; schema?: object; stream: boolean;
    signal: AbortSignal; onText?: (t: string)=>void; env?: Record<string,string|undefined>; tmpRoot?: string; spawnFn?: any}): Promise<ReadResult>;
  function checkIsolation(program: ProgramId,resolved: Resolved,o?: {spawnFn?: any; statFn?: (f: string)=>{mtimeMs: number}}): Promise<void>; // falta flag → throw Error(texto de isolamento)
  function listCliModels(program: ProgramId,resolved: Resolved,o?: {spawnFn?: any; timeoutMs?: number}): Promise<string[]>; // falha ou null → throw Error(texto da lista de modelos)
  ```
- `runCli`:
  1. Cria a pasta com `fs.mkdtempSync(path.join(tmpRoot||os.tmpdir(),'llama-cli-'))` e grava `files` em UTF-8.
  2. Faz `spawn(resolved.command,[...prefixArgs,...args],{cwd: pasta, env: programEnv(...), windowsHide:true, stdio:['pipe','pipe','pipe']})` e escreve o `stdin` em UTF-8 enquanto lê stdout e stderr.
  3. Guarda no máximo os últimos 16 KiB de stderr. Passou de 4 MiB de stdout → `killTree` + `CliFailure(502, texto de saída grande)`.
  4. `signal` abortado → `killTree` e rejeita com um erro de `name:'AbortError'`.
  5. Erro de spawn `ENOENT` → `CliFailure(502, texto de não instalado)`.
  6. Ao fechar: `outFile` lido, se houver; sem texto e sem `json` → `CliFailure` com `classifyFailure`.
  7. A pasta é apagada no `finally`, depois de o processo fechar (`fs.rmSync(dir,{recursive:true,force:true})`).
- `checkIsolation` roda `requiredFlags(id).helpArgs` (prazo de 15 s) e guarda o resultado num `Map` chaveado por `command+mtimeMs`.
- `listCliModels` roda `modelListArgs` (prazo de 15 s, padrão) e usa `parseModelList`.

- [ ] **Step 1: Testes que falham** com o `fake-cli.js`, rodado por `resolved={command: process.execPath, prefixArgs:[<caminho do fake-cli.js>]}` e `program:'claude'`, para usar o leitor do Claude. O fake imprime a amostra `claude-texto` com o texto trocado pelo stdin recebido:
  - `devolve o texto e apaga a pasta temporária` (depois do `await`, nenhuma pasta `llama-cli-*` sobra em `tmpRoot`);
  - `acentos e emoji voltam iguais` (prompt `"ação 🚀"` → `result.text` contém `"ação 🚀"`);
  - `conversa de 2 MiB não trava` (prompt de 2 MiB, em menos de 10 s);
  - `código 0 sem texto vira 502 "falhou ao responder (código 0)"` (`FAKE_MODE=vazio`);
  - `stderr de 10 MiB não trava e não vaza` (`FAKE_MODE=stderr-grande`, termina com texto `ok`);
  - `saída acima de 4 MiB vira 502 com o texto fixo e mata o processo` (`FAKE_MODE=saida-grande`);
  - `abort mata a árvore de processos` (`FAKE_MODE=dorme` gera um filho que grava o próprio PID num arquivo; depois do abort, `process.kill(pid,0)` lança em até 3 s);
  - `programa inexistente vira 502 "não foi encontrado"` (`command:'C:/nao/existe.exe'`);
  - `variáveis de chave não chegam ao programa` (`FAKE_MODE=env` imprime as chaves do ambiente; `OPENAI_API_KEY` ausente);
  - `checkIsolation recusa ajuda sem as flags e guarda o resultado` (o `spawnFn` contado é chamado uma vez em duas conferências com o mesmo `mtimeMs`).
- [ ] **Step 2:** `npm run build; node --test tests/cli_run.test.js` → falha.
- [ ] **Step 3:** Implementar `src/cli_run.ts` e `tests/fixtures/cli/fake-cli.js`.
- [ ] **Step 4:** `node --test tests/cli_run.test.js` → passa no Windows. Depois, a suíte inteira com `npm test`.
- [ ] **Step 5: Commit.** `git commit -m "feat: execução de um pedido pela CLI, com isolamento conferido"`

### Task 6 (Tarefa 6): Executor CLI do repasse (`createCliOrigin`)

**Files:**
- Create: `src/cli_origin.ts`
- Test: `tests/cli_origin.test.js`

**Interfaces:**
- Consumes: `createOriginServer` (Tarefa 2), `runCli` (Tarefa 5), `programById` (Tarefa 3).
- Produces:
  ```ts
  function promptFromMessages(messages: any): string; // movida de cloud_bridge, sem mudança
  function chatRefusal(body: any): string|null; // texto de ferramentas ou de imagens; senão null
  function decisionRequest(state: any,questions: Record<string,any>): {prompt: string; schema: object};
  function toJevAnswers(questions: Record<string,any>,raw: any): Record<string,any>|null; // null = incompleta
  function createCliOrigin(o: {role: 'chat'|'reviewer'|'decider'; exposedModel: string; program: ProgramId; resolved: Resolved; model: string;
    launcherKey: string|null; run?: typeof runCli; timeoutMs?: number; now?: ()=>number; onEvent?: (e: OriginEvent)=>void}): ReturnType<typeof createOriginServer>;
  ```
- `createCliOrigin` chama `createOriginServer` com `limit:2`, `maxQueue:32` e `ownedBy:o.program`. Usa os textos de prazo e de falha com o rótulo do programa.
- **Chat:**
  - `check`: `messages` como no API; `chatRefusal` → 400. `tools` não vazio, ou `tool_choice` presente e diferente de `'none'`, recusa. Parte de `content` com `type` diferente de `text` recusa. Mensagens `role:'tool'` e `tool_calls` antigos não recusam.
  - **Com `stream:true`:** abre o SSE no primeiro texto ou no fim. Cada parte vira um `chat.completion.chunk` com `delta.content`, depois um chunk final `finish_reason:'stop'` (com `usage` só se houver) e `data: [DONE]`. O `id` é `chatcmpl-cli-<id>` e o `model` é o `exposedModel`.
  - **Sem stream:** uma `chat.completion` com `message:{role:'assistant',content:text}`.
  - **Erro:** `CliFailure` → `job.refuse(status,message,status===429?'rate_limit_exceeded':'upstream_error')`; `AbortError` → `job.failure()`.
- **Decisor:**
  - `check`: `questions` como no API; mais de 10 → 400; tipo diferente de `choice`/`noul` → 400 com o texto fixo.
  - `decisionRequest` monta o texto (estado em JSON, cada pergunta com instruções e opções) e o esquema: `choice` → `{choice: enum das opções, confidence: number 0..1}`; `noul` → `{yes: number 0..1}`, todas obrigatórias. As opções vêm das chaves de `criteria`.
  - `toJevAnswers`: `choice` → `{type:'choice', choice, confidence, probabilities}`, com `probabilities[choice]=confidence` e `(1-confidence)/(n-1)` para cada outra opção (com `n===1`, só a escolhida, com 1). `noul` → `{type:'noul', noul: yes}`. Opção fora da lista, pergunta faltando, número fora de 0..1 ou NaN → `null`, que vira 502.
- `/v1/chat/completions` no Decisor → 404, pelo servidor comum.

- [ ] **Step 1: Testes que falham** com `run` falso (devolve `{text, usage?}`, ou chama `onText` em partes, ou lança `CliFailure`):
  - `ferramentas: tools [{...}] → 400 com o texto fixo; tool_choice "none" passa`;
  - `histórico com role tool não recusa`;
  - `imagem em content → 400 com o texto fixo`;
  - `sem stream devolve chat.completion com o texto e sem usage quando o programa não informou` (`'usage' in body===false`);
  - `stream com partes manda um chunk por parte e termina com [DONE]`;
  - `stream sem partes manda um pedaço só e [DONE]`;
  - `CliFailure 429 vira 429 rate_limit_exceeded com a mensagem do erro`;
  - `promptFromMessages` (os casos atuais de `tests/cloud_bridge.test.js`, movidos);
  - `Decisor choice: {choice:'b', confidence:0.7} com opções a,b,c → probabilities {a:0.15, b:0.7, c:0.15}` (comparar com tolerância de 1e-9);
  - `Decisor noul: {yes:0.2} → {type:'noul', noul:0.2}`;
  - `Decisor: opção fora da lista → 502 "O modelo de decisão não respondeu a todas as perguntas."`;
  - `Decisor: tipo score → 400; 11 perguntas → 400 "Envie no máximo 10 perguntas por pedido."`;
  - `Decisor manda o schema ao run` (o `run` falso registra `schema.required` com a chave de cada pergunta);
  - `fila: três pedidos simultâneos → dois running e um queued em jobs()`.
- [ ] **Step 2:** `npm run build; node --test tests/cli_origin.test.js` → falha.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `node --test tests/cli_origin.test.js tests/origin_server.test.js tests/api_origin.test.js` → passa.
- [ ] **Step 5: Commit.** `git commit -m "feat: repasse da origem CLI (chat e decisor)"`

### Task 7 (Tarefa 7): Configuração e combinações com `origin:'cli'`

**Files:**
- Modify: `src/api_providers.ts` (`normalizeOrigin`)
- Modify: `src/combinations.ts`
- Test: `tests/api_providers.test.js`, `tests/combinations.test.js`

**Interfaces:**
- Produces:
  ```ts
  // api_providers.ts
  function normalizeOrigin(raw: any,role): {origin: 'local'|'api'|'cli'; provider: string; model: string; program: ProgramId; cliModel: string; host: string};
  // combinations.ts
  type CliRole={origin: 'cli'; program: ProgramId; model: string};
  const isRemote=(part: any)=>isApi(part)||isCli(part);
  function capture(..., origins: {main?: Remote; decider?: Remote; reviewer?: Remote}) // Remote = {origin:'api',provider,model}|{origin:'cli',program,model}
  ```
- `normalizeOrigin`:
  - `origin:'cli'` é aceito;
  - `program` desconhecido → `'claude'`;
  - `cliModel` precisa passar em `MODEL_ID`, senão `''`;
  - os outros campos não mudam.
- Combinações:
  - `normalizeCli` recusa programa desconhecido com `Programa desconhecido na combinação: <id>.` e modelo inválido com `Modelo da CLI inválido no <Principal|Decisor|Revisor>.`;
  - no OpenCode, modelo vazio → `No OpenCode, escreva o modelo como provedor/modelo.`;
  - `planApply` gera `{role, origin:'cli', program, model}`;
  - `localizeCombo`, `exportable` e o filtro de papéis locais passam a usar `isRemote`;
  - exportar/importar leva `{origin, program, model}` e nada mais.

- [ ] **Step 1: Testes que falham:**
  - em `tests/api_providers.test.js`, trocar a expectativa atual de `normalizeOrigin(undefined)` para incluir `program:'claude', cliModel:''`, e a de `{origin:'cli'}` para `origin:'cli'`;
  - novo teste `normalizeOrigin cli: programa desconhecido vira claude; modelo "-x" ou "a b" vira vazio`;
  - em `tests/combinations.test.js`:
    - `combinação com Revisor por CLI normaliza, planeja e exporta {origin, program, model}`;
    - `programa desconhecido recusa`;
    - `OpenCode sem modelo recusa`;
    - `modelo "--help" recusa`;
    - `capture com origins.reviewer cli grava a parte CLI`;
    - `import de arquivo com Decisor por CLI preserva os campos`.
- [ ] **Step 2:** `npm run build; node --test tests/api_providers.test.js tests/combinations.test.js` → os novos falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando → passa.
- [ ] **Step 5: Commit.** `git commit -m "feat: origem CLI na configuração e nas combinações"`

### Task 8 (Tarefa 8): Ligar a origem CLI no processo principal

**Files:**
- Modify: `src/main.ts`, `src/preload.ts`

**Interfaces:**
- Consumes: `createCliOrigin`, `resolveProgram`, `checkIsolation`, `listCliModels`, `PROGRAMS`, `normalizeOrigin` (Tarefas 2 a 7).
- Produces (para a Tarefa 10):
  - `state().cliPrograms: {id, label, found: boolean}[]` (resolução guardada por 10 s);
  - `state().origins[role]` com `program` e `cliModel`;
  - IPC `origin-set` aceita `{origin:'cli', program, cliModel}`;
  - IPC novo `origin-cli-models(role, program)` → `string[]`, e no preload `originCliModels:(role,program)=>invoke('origin-cli-models',role,program)`;
  - `origin-start` liga API ou CLI conforme a origem salva;
  - objeto ativo da função por CLI: `origin:'cli'`, `program`, `sourceLabel` (rótulo do programa), `sourceModel` (`cliModel` ou `'modelo padrão'`), `name:` `` `${sourceLabel} · ${sourceModel}` ``, `host`, `scope`, `port`, `endpoint` (Decisor: `/v1/systemone`), `resources:null`. O ativo de API ganha também `sourceLabel`/`sourceModel` (provedor/modelo).
  - Monitor: `origins[]` inclui CLI, com `provider: sourceLabel` e `model: sourceModel`.

Passos de código (sem teste unitário: `main.ts` não tem testes; a verificação é o build, a suíte e o app na Tarefa 11):
- [ ] **Step 1:** Criar `const isRemote=(o: any)=>o?.origin==='api'||o?.origin==='cli';` e rever **cada** `origin==='api'`/`origin!=='api'` do `main.ts` (17 hoje). Onde a pergunta é "a função roda sem modelo local" (combinações, terminal `open-cli-terminal`, `copy-browser-link`, firewall, `following` de motores, controle), trocar por `isRemote`. Onde lê provedor, chave ou `apiModel`, manter `api`. O comentário do commit lista a decisão de cada linha.
- [ ] **Step 2:** Renomear `startApiOrigin` → `startOrigin(role, host, persist)`. Com `cfg.origin==='cli'`:
  - programa → `resolveProgram`; não achou → `O <Programa> não foi encontrado nesta máquina.`;
  - OpenCode sem modelo → `No OpenCode, escreva o modelo como provedor/modelo.`;
  - `await checkIsolation(...)`;
  - depois `launchCliOrigin`, espelhando `launchApiOrigin`: mesma escolha de porta, chave do launcher fora do Local, contexto 32768 no Principal, log `` `[launcher] Ligando ${label} por CLI · ${programLabel} · ${cliModel||'modelo padrão'} · ${scope} ${host}:${port}` ``, mesmos eventos e `originUsage`.
  
  `cfg.origin==='local'` → `Escolha a origem API ou CLI para esta função primeiro.`
- [ ] **Step 3:** `origin-set`:
  - tirar o `throw` de "próxima versão";
  - aceitar `program` (`programById`) e `cliModel` (`MODEL_ID` ou vazio, senão `ID de modelo inválido.`);
  - gravar `{origin, provider, model, program, cliModel, host}`;
  - o Decisor por CLI aceita qualquer programa; a regra "só OpenRouter" continua só para `api`.
- [ ] **Step 4:** Combinações: `comboApply` grava `{...saved, origin:'cli', program, cliModel: step.model}` para passo CLI; `combinations-start` liga passo CLI com `startOrigin`; `combinations-save` recusa CLI do OpenCode sem modelo e passa `{origin:'cli', program, model: cliModel}` ao `capture`.
- [ ] **Step 5:** API de controle (`controlCloud`): parte CLI conforme os rulings. Monitor e `activeOf` usam `sourceLabel`/`sourceModel`.
- [ ] **Step 6:** `npm test` → tudo passa; `git commit -m "feat: liga a origem CLI nas três funções"`.

### Task 9 (Tarefa 9): Remover o cartão *Modelos de nuvem*

**Files:**
- Delete: `src/cloud_bridge.ts`, `tests/cloud_bridge.test.js` (os testes úteis já foram movidos nas Tarefas 3, 4 e 6)
- Modify: `src/main.ts`, `src/renderer.ts`, `src/index.html`, `src/preload.ts`

- [ ] **Step 1:** Em `src/main.ts`:
  - tirar o `require('./cloud_bridge')`, `cloudBridge`/`cloudActive`, o trecho no `before-quit`, `cloud:` no `state()` e no Monitor, `cloudState` e os IPC `cloud-start`, `cloud-stop`, `cloud-copy-endpoint` e `monitor-cancel-cloud`;
  - no `load()`, `delete configuration.cloudBridge` (configuração antiga abre sem erro e a chave não volta a ser gravada).
- [ ] **Step 2:** Em `src/index.html`, tirar a `<section id="cloud-card">` e a seção do Monitor "Pedidos na ponte do opencode". Em `src/renderer.ts`, tirar `renderCloud`, `snapshotCloud`, os handlers `cloud-*`, a tabela `monitor-cloud`, o `makeCollapsible('cloud-card',…)` e o tipo `cloud` do mapa de rótulos. Em `src/preload.ts`, tirar as funções `cloud*` e `monitorCancelCloud`.
- [ ] **Step 3:** `grep -rn "cloud_bridge\|cloudBridge\|cloud-card\|cloudStart\|monitor-cloud" src tests` → nenhum resultado.
- [ ] **Step 4:** `npm test` → passa; `git rm src/cloud_bridge.ts tests/cloud_bridge.test.js` e `git commit -m "feat: remove o cartão Modelos de nuvem (substituído pela origem CLI)"`.

### Task 10 (Tarefa 10): Cartão CLI na tela

**Files:**
- Modify: `src/index.html`, `src/renderer.ts` (e o CSS do `index.html`, se precisar)

**Interfaces:**
- Consumes: `state().cliPrograms`, `state().origins[role].program/cliModel`, `window.llama.originSet`, `originCliModels` e `originStart` (Tarefa 8).

- [ ] **Step 1:** Em cada cartão (`main`, `reviewer`, `decider`):
  - habilitar `<option value="cli">CLI</option>`, sem "(em breve)";
  - acrescentar `<div id="${card}-cli" class="origin-cli" hidden>` com:
    - `Programa`: `<select id="${card}-program">`, preenchido de `cliPrograms`; não encontrado aparece como `"<Rótulo> (não encontrado)"`, `disabled`;
    - `Modelo`: `<input id="${card}-cli-model" list="${card}-cli-models">` e um `<datalist>`;
    - botão `Buscar modelos` (`${card}-cli-fetch`);
    - `<p class="hint">` com o texto do cartão das Global Constraints.
- [ ] **Step 2:** Em `src/renderer.ts`:
  - `fillOrigins` mostra o bloco CLI com `origin==='cli'`, esconde os campos locais e de API e põe `data-origin="cli"` no cartão;
  - o selo vira `` `Ativo · CLI · ${scope}` ``;
  - trocar programa e modelo chama `originSet(role,{program})`/`originSet(role,{cliModel})` (o modelo no `change`, como o da API);
  - `Buscar modelos` preenche o datalist; se falhar, mostra a mensagem do erro no cartão;
  - Iniciar com programa não encontrado ou OpenCode sem modelo fica desabilitado, com a razão do texto fixo;
  - os botões Iniciar dos três cartões chamam `originStart` para `api` e `cli` (hoje só `isApiOrigin`).
- [ ] **Step 3:**
  - rever os 8 `origin==='api'` do `renderer.ts` com a mesma regra da Tarefa 8, usando `isRemoteOrigin`;
  - a lista de combinações mostra `` `CLI · ${rótulo} · ${model||'modelo padrão'}` ``;
  - a validação de salvar combinação recusa OpenCode sem modelo;
  - o Monitor mostra a linha da função CLI como as de API.
- [ ] **Step 4:** `npm test` → passa; `git commit -m "feat: cartão da origem CLI na tela"`.

### Task 11 (Tarefa 11): Documentação, versão e teste no app

**Files:**
- Modify:
  - `docs/MANUAL-pt-BR.md` e `docs/MANUAL-en.md` (seção *Origem*, cartão *Modelos de nuvem* removido);
  - `docs/INTEGRATION-pt-BR.md` e `docs/INTEGRATION-en.md` (`servers.<função>` com `origin:'cli'`);
  - `docs/DIAGNOSTICS-pt-BR.md` e `docs/DIAGNOSTICS-en.md` (tabela com os textos fixos novos);
  - `docs/DESENHO-opencode.md` (cartão saiu na 0.31.0; uso equivalente: **Origem: CLI → OpenCode**);
  - `README.md` (linha da v0.31.0);
  - `package.json` e `package-lock.json`;
  - PDFs do manual e `graphify-out/`.

- [ ] **Step 1:** Escrever as docs (textos fixos copiados das Global Constraints) e a linha do README. Depois `npm version 0.31.0 --no-git-tag-version` e `npm run version:check`.
- [ ] **Step 2:** `PYTHONPATH="<scratchpad>/pylibs" py -3.12 scripts/build_manual_pdfs.py` e o `graphify update .`. Depois `npm test` → tudo passa. Commit.
- [ ] **Step 3: Teste no app** (`npm start`), nesta máquina:
  1. cada uma das quatro CLIs como **Revisor** no Modo conjunto (uma pergunta curta) → resposta e linha no Monitor;
  2. uma como **Principal** no terminal integrado, com e sem stream;
  3. uma como **Decisor** na tela de teste do Decisor;
  4. pedido com `tools` ao Principal por CLI → 400 com o texto fixo;
  5. cancelar no Monitor durante um pedido → nenhum processo do programa sobra no Gerenciador de Tarefas;
  6. fechar o app com uma função CLI ligada → idem;
  7. `settings.json` antigo com `cloudBridge` abre sem erro.

  No PC remoto (Linux), com o OK do usuário, pedir à sessão de lá o mesmo roteiro com as CLIs instaladas lá. Corrigir o que falhar antes de seguir.
- [ ] **Step 4: Release** (regra do `AGENTS.md`):
  1. push do branch `feat/origem-cli`;
  2. abrir o PR (com os itens adiados no corpo);
  3. CI verde;
  4. `gh pr merge N --squash --admin`;
  5. tag anotada `v0.31.0`;
  6. conferir que o workflow *Build installers* publicou os 9 instaladores e o `SHA256SUMS.txt`.
