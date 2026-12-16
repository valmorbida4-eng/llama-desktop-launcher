# Modo conjunto — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um quarto servidor, sem modelo, num endereço novo (8200–8209, modelo `conjunto`) que passa cada pedido pelo Decisor, Principal e Revisor já iniciados e devolve uma resposta só, conferida quando preciso.

**Architecture:** `src/conjunto.ts` é um servidor HTTP no molde de `src/cloud_bridge.ts` (chave, fila, cancelamento, `jobs()`), que só conhece `host:port` das funções e conversa com elas por `fetch`. `src/main.ts` liga/desliga, derruba o conjunto quando uma função usada para, entra no `state()`, Monitor, firewall e *Conectar aplicativo*. `src/api_chat.ts` é o cliente de chat pela API usado pelo terminal integrado (Principal com servidor rodando, ou Conjunto).

**Tech Stack:** Electron, TypeScript compilado por `scripts/build.js` para `build/app`, Node `http` + `fetch` global, testes `node --test` em `tests/*.test.js` que importam `../build/app/<módulo>`.

**Spec:** `docs/superpowers/specs/2026-12-16-modo-conjunto-design.md`

## Global Constraints

- Portas do conjunto: `8200`–`8209`. Modelo publicado: `conjunto`.
- Chave do launcher (`network.ensureKey(apiKeyPath())`) exigida em todo pedido ao conjunto, em qualquer escopo; pedido com `Origin` ou `sec-fetch-site: cross-site` → 403.
- Host do conjunto = `active.host` do Principal (segue o Endereço de acesso).
- Limiares: Decisor antes → conferir se `noul >= 0.5`; Decisor-juiz → aprova se `noul >= 0.8`.
- Refação: no máximo uma; a resposta refeita não é conferida de novo.
- Prazo por etapa: 10 min (`10*60*1000`), contado só em execução; fila total até 32 pedidos (`MAX_QUEUE=32`); corpo até 4 MiB.
- Limites por função: Principal = `active.parallel` (sem valor → 1); Revisor = 1; Decisor = 1.
- Textos de interface em pt-BR, mesmo tom dos cartões existentes. Código e identificadores em inglês/português como no projeto.
- SemVer: recurso novo → versão MINOR `0.29.0`; `npm run version:check` passa.
- Regra de release do `AGENTS.md`: validado → PR, merge, tag `v0.29.0`, release com todos os instaladores.

## Review Focus

- Cliente que pede `stream: true` num pedido que será conferido: deve receber um stream válido (chunk com o texto final + `finish_reason` + `[DONE]`), nunca o rascunho. → teste em Task 2.
- Cliente que fecha a conexão no meio (Ctrl+C no Aider): o pedido sai da fila e as chamadas às funções são abortadas. → teste em Task 2.
- Função usada que para com o conjunto ligado: o conjunto desliga e a tela avisa qual parou. → verificação manual em Task 3.
- Revisor devolvendo texto fora do formato (`Tudo certo.`): conta como aprovado e não refaz. → teste em Task 1.
- Conversa longa (muitas mensagens, conteúdo em lista de partes): o `state` do Decisor fica limitado e com as mensagens mais recentes. → teste em Task 1.

---

### Task 1: Regras puras do conjunto

**Files:**
- Create: `src/conjunto.ts` (só a parte pura nesta tarefa)
- Test: `tests/conjunto.test.js`

**Interfaces:**
- Produces (exportados em `module.exports`):
  - `MODEL_ID='conjunto'`, `PORTS={first:8200,last:8209}`, `DECIDE_THRESHOLD=0.5`, `JUDGE_THRESHOLD=0.8`
  - `conversationState(messages: any[], maxChars=6000): string` — linhas `Usuário: …`/`Assistente: …`/`Sistema: …`, conteúdo em partes vira texto (como `contentText` da ponte), mantém as mensagens mais recentes e corta pelo começo para caber em `maxChars`.
  - `decideBody(state: string): {state: string; questions: {conferir: {type:'noul'; instructions: string}}}`
  - `judgeBody(request: string, answer: string): {state: {pedido: string; resposta: string}; questions: {aprovada: {type:'noul'; instructions: string}}}`
  - `parseReview(text: string): {approved: boolean; parsed: boolean; problems: string}` — primeira linha não vazia começando por `APROVADO` → aprovado; por `PROBLEMAS` (com ou sem `:`) → reprovado e `problems` = o resto; outra coisa → `{approved:true, parsed:false}`. Sem diferenciar maiúsculas.
  - `reviewMessages(messages: any[], draft: string): any[]` — `[system: instrução fixa do Revisor, user: pedido (conversationState) + rascunho]`.
  - `redoMessages(messages: any[], draft: string, note: string): any[]` — mensagens originais + `{role:'assistant',content:draft}` + `{role:'user',content:<pedido de correção com a nota>}`.

- [ ] **Step 1: Write the failing tests** em `tests/conjunto.test.js`:

```js
const c = require('../build/app/conjunto');
test('parseReview', () => {
  assert.deepEqual(c.parseReview('APROVADO'), {approved:true, parsed:true, problems:''});
  assert.deepEqual(c.parseReview('\n  problemas: data errada\n- falta X'), {approved:false, parsed:true, problems:'data errada\n- falta X'});
  assert.equal(c.parseReview('Tudo certo.').approved, true);
  assert.equal(c.parseReview('Tudo certo.').parsed, false);
});
test('conversationState corta pelo começo e aceita partes', () => {
  const msgs = [{role:'user',content:'a'.repeat(5000)},{role:'assistant',content:'b'},{role:'user',content:[{type:'text',text:'última'}]}];
  const s = c.conversationState(msgs, 100);
  assert.ok(s.length <= 100); assert.match(s, /Usuário: última$/);
});
test('decideBody e judgeBody', () => {
  assert.equal(c.decideBody('x').questions.conferir.type, 'noul');
  assert.deepEqual(c.judgeBody('p','r').state, {pedido:'p', resposta:'r'});
});
test('redoMessages leva rascunho e nota', () => {
  const r = c.redoMessages([{role:'user',content:'oi'}], 'rasc', 'nota X');
  assert.equal(r.length, 3); assert.equal(r[1].content, 'rasc'); assert.match(r[2].content, /nota X/);
});
```

- [ ] **Step 2:** `npm run build && node --test tests/conjunto.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar as funções acima em `src/conjunto.ts` (`'use strict'`, `module.exports` como em `cloud_bridge.ts`). Textos fixos em pt-BR:
  - Decisor antes: `Este pedido é complexo ou arriscado o bastante para a resposta ser conferida por um segundo modelo antes de ir ao usuário?`
  - Juiz: `A resposta atende ao pedido, sem erros nem informações inventadas?`
  - Revisor (system): `Você confere a resposta de outro modelo. Comece com APROVADO se ela estiver correta e completa, ou com PROBLEMAS: seguido da lista do que está errado ou faltando. Não reescreva a resposta.`
  - Refação (user): `Um revisor apontou problemas na sua resposta anterior:\n<nota>\nResponda de novo ao pedido, corrigindo esses pontos. Escreva só a nova resposta.`
  - Nota do juiz: `Um verificador automático reprovou a resposta, sem dizer o motivo. Confira fatos, números e se tudo o que foi pedido foi atendido.`
- [ ] **Step 4:** `npm run build && node --test tests/conjunto.test.js` → PASS.
- [ ] **Step 5:** `git add src/conjunto.ts tests/conjunto.test.js && git commit -m "feat: regras do modo conjunto"`

### Task 2: Servidor do conjunto

**Files:**
- Modify: `src/conjunto.ts`
- Test: `tests/conjunto.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `type RoleTarget={host: string; port: number; model?: string; limit: number}`
  - `type Stage='fila'|'decisor'|'principal'|'revisor'|'juiz'|'refazendo'|'pronto'|'erro'`
  - `createConjunto(o: {key: string; principal: RoleTarget; reviewer?: RoleTarget; decider?: RoleTarget; useDecider: boolean; useReviewer: boolean; timeoutMs?: number; onEvent?: (e: {id: number; stage: Stage; info?: any})=>void; now?: ()=>number})` → `{server, mode(): 'trio'|'revisor'|'juiz', jobs(): {id:number; client:string; since:string; stage:Stage}[], cancel(id:number): boolean, listen(port:number, host:string): Promise<number>, close(): void}`. Lança se `!useDecider && !useReviewer`, ou se a função marcada não vier.
  - Resposta final sempre com `x_conjunto: {conferir: boolean|null; confianca: number|null; conferido: boolean; refeito: boolean; aviso?: string}`; evento `onEvent({id, stage:'pronto', info: x_conjunto})` ao fim, `stage:'erro'` em falha.
  - Rotas: `GET /v1/models` → `{object:'list', data:[{id:'conjunto', object:'model', owned_by:'launcher'}]}`; `POST /v1/chat/completions`; outra → 404.

Fluxo (do spec): modo `trio` → Decisor `POST /v1/systemone` (`decideBody`); `noul >= 0.5` ou erro do Decisor → conferir. Modo `revisor` → conferir sempre. Modo `juiz` → Principal e depois juiz (`judgeBody`, aprova se `noul >= 0.8`; erro do juiz → aprova e `aviso`). Sem conferência e `stream:true` → repassa o stream do Principal byte a byte. Com conferência → Principal com `stream:false`; `message.tool_calls` não vazio → devolve sem conferir. Revisor reprova (`parseReview`) ou juiz reprova → `refazendo` com `redoMessages`, uma vez. Erro do Revisor → devolve o rascunho com `aviso`. Erro do Principal → 502 com a mensagem dele. Todas as chamadas às funções levam `Authorization: Bearer <key>` e `model` trocado pelo da função (Principal: `principal.model`; Revisor: `'modelo-revisor'`). Cada função tem um limitador próprio (`limit`); o prazo de `timeoutMs` (padrão 10 min) começa quando a etapa sai da fila, via `AbortController`. Fila total > 32 → 429. Fechar a conexão do cliente aborta as chamadas e tira o pedido de `jobs()`. Autenticação e `Origin` iguais à ponte (`sameSecret`). Stream do resultado final: um chunk `chat.completion.chunk` com `delta.content` + chunk com `finish_reason` e `x_conjunto` + `data: [DONE]`.

- [ ] **Step 1: Write the failing tests.** Helper `fakeRole(t, handler)` sobe um `http.createServer` em `127.0.0.1:0` e registra pedidos; `start(t, opts)` cria o conjunto com `key:'k'.repeat(32)` e `listen(0,'127.0.0.1')`. Testes (nomes e asserções):
  - `trio: decisor diz não → resposta direta, revisor não é chamado` — decider `{answers:{conferir:{type:'noul',noul:0.2}}}`; resposta `content` = texto do Principal; `x_conjunto` = `{conferir:false, confianca:0.2, conferido:false, refeito:false}`; revisor com 0 pedidos.
  - `trio: decisor diz sim, revisor aprova` — `noul:0.9`, revisor `APROVADO` → `conferido:true, refeito:false`, Principal chamado 1 vez.
  - `revisor reprova → refaz uma vez` — revisor `PROBLEMAS: X` → Principal chamado 2 vezes, a 2ª com 3 mensagens a mais no fim contendo `X`; resposta = 2º texto; `refeito:true`; revisor chamado 1 vez.
  - `juiz reprova abaixo de 0,8 e refaz` — modo `juiz`, decider `noul:0.79` → `refeito:true`; com `0.8` → `refeito:false`.
  - `tool_calls passam sem conferência` — Principal devolve `message.tool_calls:[{…}]` → resposta contém os `tool_calls`; revisor com 0 pedidos.
  - `stream conferido entrega só o final` — `stream:true`, revisor reprova → corpo SSE contém o texto refeito, não contém o rascunho, termina em `data: [DONE]`.
  - `stream direto é repassado` — trio com `noul:0.1`, Principal responde SSE com 2 chunks → cliente recebe os 2 chunks.
  - `falhas`: decider 500 → conferido (`conferir:true`); revisor 500 → 200 com rascunho e `aviso`; Principal 500 → 502.
  - `auth e origem`: sem chave → 401; `Origin: http://x` → 403; `GET /v1/models` → `[{id:'conjunto'}]`.
  - `cliente fecha a conexão` — Principal demora 2 s; cliente aborta após 100 ms → em ≤ 500 ms `jobs()` fica vazio e a conexão ao Principal foi fechada.
  - `createConjunto sem nenhuma função` lança.
- [ ] **Step 2:** `npm run build && node --test tests/conjunto.test.js` → FAIL.
- [ ] **Step 3:** Implementar `createConjunto` em `src/conjunto.ts`.
- [ ] **Step 4:** `npm run build && node --test tests/conjunto.test.js` → PASS; `npm test` → sem falhas.
- [ ] **Step 5:** `git commit -am "feat: servidor do modo conjunto"` (inclua o teste).

### Task 3: Ligar o conjunto no processo principal

**Files:**
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`

**Interfaces:**
- Consumes: `createConjunto`, `PORTS`, `MODEL_ID` (Task 2).
- Produces (IPC, expostos em `window.llama` com estes nomes):
  - `conjuntoStart(opts: {useDecider: boolean; useReviewer: boolean}): Promise<State>` (`'conjunto-start'`)
  - `conjuntoStop(): Promise<State>` (`'conjunto-stop'`)
  - `conjuntoCopyEndpoint(): Promise<string>` (`'conjunto-copy-endpoint'`)
  - `copyConjuntoSetup(application: string, format: 'bash'|'powershell'|'config'): Promise<boolean>` (`'copy-conjunto-setup'`)
  - `onConjuntoStopped(fn: (reason: string)=>void)` (evento `'conjunto-stopped'`) e `onConjuntoStage(fn: (e: {id:number; stage:string; info?:any})=>void)` (evento `'conjunto-stage'`)
  - `state().conjunto = {running: boolean; endpoint: string|null; mode: 'trio'|'revisor'|'juiz'|null; useDecider: boolean; useReviewer: boolean; counts: {direto: number; conferido: number; refeito: number}}`

- [ ] **Step 1:** Em `main.ts`: `let conjunto=null, conjuntoActive=null`; `conjuntoState()` lê `configuration.conjunto` (padrão `{useDecider:true,useReviewer:true}`); `'conjunto-start'` com `validateSender`: exige `active` (senão `Inicie o Principal primeiro.`), `reviewerActive` se `useReviewer` (`Inicie o Revisor primeiro.`), `deciderActive` se `useDecider` (`Inicie o Decisor primeiro.`); porta `freePort(active.host, 8200, 8209)`; `principal={host:active.host,port:active.port,model:active.modelId,limit:active.parallel||1}`, revisor/decisor `{host,port,limit:1}`; grava a escolha em `configuration.conjunto`; `sockets.watch(conjunto.server,'conjunto')`; `onEvent` envia `'conjunto-stage'` e soma `counts` no `pronto`.
- [ ] **Step 2:** Função `stopConjunto(reason: string)` chamada em `cleanupServer` (motivo `O Principal parou.`), no `cleanup` do revisor (`O Revisor parou.`, só se `useReviewer`) e do decisor (`O Decisor parou.`, só se `useDecider`), e no `before-quit`; envia `'conjunto-stopped'`.
- [ ] **Step 3:** `state()` ganha `conjunto: conjuntoState()`; o snapshot do Monitor (perto de `cloud:cloudBridge?…`) ganha `conjunto: conjunto?{endpoint, jobs: conjunto.jobs()}:null`; `'monitor-cancel-conjunto'` cancela pelo id.
- [ ] **Step 4:** Firewall: na lista `rules` do handler de regras (onde está o `shareProxy`), acrescentar `{program:process.execPath,port:conjuntoActive.port,remoteAddress:range,sharing:true}` quando o conjunto estiver ligado fora de `Local`.
- [ ] **Step 5:** `'copy-conjunto-setup'`: `connection={...active, endpoint: conjuntoActive.endpoint, modelId:'conjunto'}`, chave `network.ensureKey(apiKeyPath())`, mesmo caminho de `clientConfiguration`/`clientCommand` usado em `'copy-client-setup'`.
- [ ] **Step 6:** Preload e `electron-api.d.ts` com as assinaturas acima. `npm run build` sem erros de tipo; `npm test` sem falhas.
- [ ] **Step 7:** `git commit -am "feat: modo conjunto no processo principal"`

### Task 4: Cartão Modo conjunto

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`

**Interfaces:**
- Consumes: IPC da Task 3; `makeCollapsible` existente.

- [ ] **Step 1:** `index.html`: `<section id="conjunto-card" class="card model-card">` logo depois do cartão do Decisor, com eyebrow `MODO CONJUNTO · UM ENDEREÇO`, `<h2>Decisor, Principal e Revisor juntos</h2>`, badge `#conjunto-badge` (`Desligado`), caixas `#conjunto-decider` (`Decisor decide se precisa conferir`) e `#conjunto-reviewer` (`Revisor confere`), linha `#conjunto-roles`, botões `#conjunto-start` (`Ligar modo conjunto`), `#conjunto-stop` (`Desligar`, hidden), `#conjunto-copy-endpoint` (`Copiar link da API`), `#conjunto-copy-key` (`Copiar chave`), `#conjunto-endpoint` (`API: … · modelo "conjunto"`), `#conjunto-counts`, seletor `#conjunto-client` com as mesmas opções de `#client-application` + botões `#conjunto-copy-config`, `#conjunto-copy-bash`, `#conjunto-copy-powershell`, e `#conjunto-message` (`role="status"`).
- [ ] **Step 2:** `renderer.ts`: `renderConjunto(st)` chamado em `refresh()`; a linha de funções mostra cada uma `rodando`/`parada`; as caixas ficam travadas com o conjunto ligado; nenhuma marcada → botão desligado com `Marque o Decisor, o Revisor ou os dois.`; contagens `Últimos pedidos: conferido N · direto N · refeito N`; `onConjuntoStopped` mostra o motivo; erros com `plainError`. `makeCollapsible('conjunto-card',{summary:()=>…})` com resumo `Em execução: conjunto · Decisor + Principal + Revisor` (ou o par em uso).
- [ ] **Step 3:** CSS só o que faltar, reaproveitando `.fields`, `.actions`, `.message`.
- [ ] **Step 4:** `npm run build`; abrir o app com perfil temporário (como em `scripts/smoke-ui.js`) e conferir: cartão aparece, caixas, mensagem com função parada, sem erros no console.
- [ ] **Step 5:** `git commit -am "feat: cartão do modo conjunto"`

### Task 5: Terminal integrado pela API

**Files:**
- Create: `src/api_chat.ts`
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`, `src/index.html`, `src/renderer.ts`
- Test: `tests/api_chat.test.js`

**Interfaces:**
- Produces: `createApiChat(o: {endpoint: string; key: string; model: string}) → {send(text: string, onText: (t: string)=>void): Promise<{text: string; info?: any}>; stop(): void; history(): any[]}` — mantém o histórico só na memória, pede `stream:true`, lê SSE, devolve `x_conjunto` em `info` quando vier; `stop()` aborta o pedido em andamento.
- IPC: `startApiChat(target: 'principal'|'conjunto'): Promise<boolean>` (`'start-api-chat'`); `'send-chat'` e `'stop-chat'` passam a atender também a conversa pela API; o texto sai pelo evento `chat-output` já existente.

- [ ] **Step 1: Failing tests** em `tests/api_chat.test.js` com servidor falso SSE: `send acumula histórico` (2º pedido leva user/assistant/user), `lê o texto em chunks` (onText chamado 2× e `text` concatenado), `info traz x_conjunto`, `stop aborta` (promessa rejeita e histórico não ganha a resposta), `erro HTTP vira mensagem` (`401` → rejeita com a mensagem do corpo).
- [ ] **Step 2:** `npm run build && node --test tests/api_chat.test.js` → FAIL.
- [ ] **Step 3:** Implementar `src/api_chat.ts`.
- [ ] **Step 4:** `main.ts`: `'start-api-chat'` — `principal` exige `active` (endpoint `http://<active.host>:<active.port>/v1`, modelo `active.modelId`); `conjunto` exige o conjunto ligado (`Ligue o modo conjunto primeiro.`). Durante a conversa do Conjunto, os eventos `'conjunto-stage'` viram linhas `[Decisor: conferir (72%)]`, `[Principal respondendo]`, `[Revisor conferindo]`, `[refazendo]` no `chat-output`. A exclusão "conversa × servidor" continua só para o `llama-cli`.
- [ ] **Step 5:** `index.html`/`renderer.ts`: seletor `#chat-target` (`Principal`/`Conjunto`) no cartão Terminal integrado; `start-chat` usa `startApiChat` quando `Conjunto`, ou `Principal` com o servidor rodando; senão o `llama-cli` de hoje. A regra de `disabled` do botão (hoje `busy`) passa a considerar o alvo.
- [ ] **Step 6:** `npm test` sem falhas; no app: conversa pelo Principal com servidor rodando e pelo Conjunto mostra as etapas.
- [ ] **Step 7:** `git commit -am "feat: terminal integrado conversa pela API e pelo modo conjunto"`

### Task 6: Manual, validação completa e release

**Files:**
- Modify: `docs/MANUAL-pt-BR.md`, `docs/MANUAL-en.md`, `docs/DIAGNOSTICS-pt-BR.md`, `docs/DIAGNOSTICS-en.md`, `package.json`, `package-lock.json`

- [ ] **Step 1:** Manual (pt-BR e en): seção `### Modo conjunto: um endereço para as três funções` depois de *Revisor: um segundo modelo*, com as três combinações, a regra de refazer uma vez, `tool_calls` sem conferência, rede e chave, e o seletor do terminal. Diagnóstico: as linhas da tabela de falhas do spec.
- [ ] **Step 2:** `npm version 0.29.0 --no-git-tag-version` e `npm run version:check` → `SemVer valid: 0.29.0`.
- [ ] **Step 3:** Validação no app (perfil temporário com modelo de teste não serve para gerar texto): com modelos reais desta máquina, ligar Principal + Revisor + Decisor (ex.: Julia-1), ligar o conjunto, mandar 2 pedidos pelo terminal (um simples, um que peça conferência) e um pelo `curl` com `stream:true`; conferir `x_conjunto`, o Registro do motor e o Monitor.
- [ ] **Step 4:** `npm test` → 0 falhas. Commit, push, PR para `main`, CI verde, merge, `git tag -a v0.29.0 -m v0.29.0`, push da tag e conferir a release com todos os instaladores.
