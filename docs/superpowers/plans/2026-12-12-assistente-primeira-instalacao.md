# Assistente de primeira instalação — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Roteiro guiado na primeira abertura até o primeiro modelo rodar, e um assistente de conversa que responde dúvidas sobre o launcher usando os manuais e o estado do PC.

**Architecture:** O conhecimento vem dos manuais `.md`, divididos por seção num índice JSON gerado no build e consultado com BM25. Cada pergunta vira mensagens OpenAI (sistema + trechos + resumo do PC) enviadas ao servidor principal quando ativo, ou a um `llama-server` próprio na CPU (papel "assistente") quando não. O roteiro é só renderer + um cálculo de estado dos passos no processo principal.

**Tech Stack:** Electron 45, TypeScript (sem dependências novas), `node --test`, llama.cpp `llama-server`.

**Spec:** `docs/superpowers/specs/2026-12-12-assistente-primeira-instalacao-design.md`

## Global Constraints

- Nenhum download sem mostrar nome, origem e tamanho e pedir confirmação.
- O assistente nunca executa ações (baixar, iniciar servidor, firewall): só explica e cita o botão/tela.
- Modelo pequeno sempre na CPU (`-ngl 0`), contexto 8192, host `127.0.0.1`, sem chave de API exposta.
- Com o servidor principal ativo, o modelo pequeno não sobe; a pergunta vai ao principal.
- Modelo pequeno sobe só ao perguntar, só se a admissão de memória aprovar, para após 10 min sem uso e é parado antes de iniciar principal/Decisor/Revisor quando a memória não der.
- Resumo do PC: no máximo 30 linhas finais do log do principal (só se falhou); pasta do usuário vira `~`; sem chaves/tokens; nenhum host além de 127.0.0.1.
- Escopo: só o launcher; fora disso responde que não sabe; idioma da interface (pt-BR ou en).
- Sem dependências npm novas. Versão MINOR (`npm version minor --no-git-tag-version`; `npm run version:check`).
- Testes rodam no PowerShell (`npm test`), não no Git Bash (o `tar` do Git Bash quebra um teste existente).

## Review Focus

- Manual com seção sem título ou com blocos de código contendo `#` → o índice não pode criar seções falsas a partir de `#` dentro de ``` ```.
- Pergunta sem nenhuma palavra que exista nos manuais (ex.: "oi") → busca devolve lista vazia e o prompt diz que não há trecho, sem quebrar.
- Download do modelo interrompido ou com hash errado → arquivo `.part` apagado, nada fica registrado como instalado.
- Servidor principal para no meio de uma resposta → erro claro no painel, sem subir o modelo pequeno sozinho no meio.
- Caminho do usuário com acento/espaço (ex.: `C:\Users\Célio Silva\...`) → anonimizado para `~` no resumo.

---

### Task 1: Índice dos manuais e busca BM25

**Files:**
- Create: `src/assistant_knowledge.ts`
- Create: `scripts/build-manual-index.js`
- Modify: `scripts/build.js` (chamar o novo script ao final)
- Test: `tests/assistant_knowledge.test.js`

**Interfaces:**
- Produces:
  - `type Section = {id: string; doc: 'MANUAL'|'INTEGRATION'|'DIAGNOSTICS'; lang: 'pt-BR'|'en'; title: string; text: string}`
  - `splitSections(markdown: string, doc: Section['doc'], lang: Section['lang']): Section[]` — corta em `##`/`###` fora de blocos ```; `id` = `${doc}-${lang}-${n}`; texto limitado a 1500 caracteres por seção (seções maiores viram partes `título (2)`).
  - `loadIndex(file: string): Section[]`
  - `search(sections: Section[], query: string, lang: Section['lang'], k = 4): Section[]` — BM25 (k1=1.2, b=0.75) sobre título×2 + texto, tokens em minúsculas sem acento, palavras de até 2 letras ignoradas; filtra pelo `lang`; descarta score 0.
  - Arquivo gerado: `build/app/manual-index.json` (array de `Section`).

- [ ] **Step 1: Testes que falham** em `tests/assistant_knowledge.test.js`:
  - `splitSections` de um markdown com `## A`, um bloco ``` contendo `## falso`, e `### B` → 2 seções, títulos `A` e `B`.
  - seção de 4000 caracteres → 3 partes, a segunda com título `A (2)`.
  - `search` com seções pt-BR e en, query `"instalar motor Vulkan"`, lang `pt-BR` → primeira é a seção cujo título contém "Motor"; nenhuma en no resultado.
  - `search(..., "oi", "pt-BR")` → `[]`.
  - `search` acha "configuração" com a query "configuracao".
  - índice real: após `npm run build`, `loadIndex('build/app/manual-index.json')` tem seções dos 3 docs nas 2 línguas, e `search(idx,'como liberar acesso pela rede firewall','pt-BR')[0].doc` é `'MANUAL'` ou `'INTEGRATION'`.
- [ ] **Step 2:** `npm test` no PowerShell → os novos falham (módulo inexistente).
- [ ] **Step 3:** Implementar `src/assistant_knowledge.ts` e `scripts/build-manual-index.js` (lê `docs/{MANUAL,INTEGRATION,DIAGNOSTICS}-{pt-BR,en}.md`, grava o JSON); chamar no fim de `scripts/build.js`.
- [ ] **Step 4:** `npm test` → passam.
- [ ] **Step 5: Commit** `feat: índice dos manuais com busca BM25 para o assistente`

### Task 2: Resumo do PC e montagem do prompt

**Files:**
- Create: `src/assistant_prompt.ts`
- Test: `tests/assistant_prompt.test.js`

**Interfaces:**
- Consumes: `Section` (Task 1).
- Produces:
  - `type PcSummary = {lang:'pt-BR'|'en'; ramGb:number; freeRamGb:number; gpu:string; vramGb:number|null; engine:string|null; models:string[]; mainRunning:boolean; lastError:string|null}`
  - `anonymize(text: string, home: string): string` — troca o `home` (comparação sem diferenciar maiúsculas no Windows, barras `\` e `/`) por `~`; remove `sk-…`, `Bearer …`, e IPs que não sejam 127.0.0.1.
  - `summarize(state: any, home: string, lastLog: string|null): PcSummary` — `lastError` = últimas 30 linhas de `lastLog`, anonimizadas, só se `lastLog` não for null; `models` só nomes de arquivo (no máx. 20).
  - `buildMessages(question: string, sections: Section[], pc: PcSummary): {role:'system'|'user'; content:string}[]` — sistema com as regras do Global Constraints (escopo, não inventar botões, "não sei", idioma, citar seção pelo título); user com trechos numerados `[n] título` + resumo do PC + pergunta. Sem trechos: o sistema diz "nenhum trecho do manual encontrado".

- [ ] **Step 1: Testes que falham:**
  - `anonymize('C:\\Users\\Célio Silva\\Models\\a.gguf', 'C:\\Users\\Célio Silva')` → `'~\\Models\\a.gguf'`.
  - `anonymize('key sk-abc123 host 192.168.0.5 e 127.0.0.1', home)` não contém `sk-abc123` nem `192.168.0.5`, contém `127.0.0.1`.
  - `summarize` com log de 100 linhas → `lastError` com 30 linhas; com `lastLog=null` → `lastError === null`.
  - `buildMessages` com 2 seções → `messages[0].role==='system'`, o user contém `[1]` e `[2]` e a pergunta; com 0 seções o sistema contém o aviso de nenhum trecho.
  - `JSON.stringify(buildMessages(...))` não contém o `home` original.
- [ ] **Step 2:** rodar → falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** rodar → passam.
- [ ] **Step 5: Commit** `feat: resumo do PC e prompt do assistente sem dados pessoais`

### Task 3: Estado dos passos do roteiro

**Files:**
- Create: `src/onboarding.ts`
- Test: `tests/onboarding.test.js`

**Interfaces:**
- Produces: `type Step = {id:'engine'|'folder'|'model'|'start'|'assistant'; done:boolean}`; `onboardingSteps(state: any): Step[]` — engine: `state.engineReady`; folder: alguma `state.config.modelDirs` não vazia; model: existe modelo em `state.models` com `engine==='llamacpp'`, não `mmproj` e sem `.part`; start: `!!state.active`; assistant: `state.assistant?.modelInstalled===true`.

- [ ] **Step 1: Testes que falham:** estado vazio → todos `false`; com só um `mmproj-x.gguf` → model `false`; com `qwen.gguf` → model `true`; com `active` → start `true`.
- [ ] **Step 2–4:** falha → implementar → passa.
- [ ] **Step 5: Commit** `feat: estado dos passos do roteiro de primeira instalação`

### Task 4: Download verificado do modelo do assistente

**Files:**
- Create: `src/assistant_model.ts`
- Test: `tests/assistant_model.test.js`

**Interfaces:**
- Produces:
  - `type AssistantModel = {id:string; repo:string; file:string; url:string; bytes:number; sha256:string}`
  - `const CANDIDATES: AssistantModel[]` (preenchido na Task 8; até lá, valores de teste só nos testes) e `const CHOSEN: string` (id).
  - `downloadVerified(url:string, dest:string, sha256:string, onProgress:(done:number,total:number)=>void, signal:AbortSignal, fetchImpl=fetch): Promise<void>` — grava em `dest+'.part'`, confere SHA-256 em streaming, renomeia no fim; em erro, hash diferente ou abort, apaga o `.part` e lança.
  - `modelPath(userData:string): string` → `<userData>/assistant/<file>`.

- [ ] **Step 1: Testes que falham** (servidor `http` local em 127.0.0.1 servindo bytes conhecidos): hash certo → arquivo existe, sem `.part`, `onProgress` chamado com total final; hash errado → rejeita e nem `dest` nem `.part` existem; abort no meio → rejeita e `.part` apagado.
- [ ] **Step 2–4:** falha → implementar → passa.
- [ ] **Step 5: Commit** `feat: download com SHA-256 do modelo do assistente`

### Task 5: Papel "assistente" no processo principal

**Files:**
- Create: `src/assistant.ts`
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`
- Test: `tests/assistant.test.js`

**Interfaces:**
- Consumes: Tasks 1, 2, 4; `admit`, `freePort`, `waitReady`, `roleEngineDir`, `active` de `src/main.ts`.
- Produces:
  - `createAssistant({spawnServer, stopServer, mainEndpoint, admitMemory, post, now, idleMs=600000})` em `src/assistant.ts` com métodos `ask(messages): AsyncIterable<string>`, `stop(): Promise<void>`, `yieldFor(role:string): Promise<void>`, `status(): {running:boolean; via:'main'|'small'|null}`. Regra: `mainEndpoint()` não nulo → posta em `${endpoint}/chat/completions` com `stream:true`, `via='main'`, nunca sobe o pequeno. Senão: `admitMemory()` falso → erro `ASSISTANT_NO_MEMORY`; senão sobe o pequeno (uma vez), `via='small'`. Timer de ociosidade para após `idleMs` sem `ask`. Principal cai no meio → erro `ASSISTANT_MAIN_GONE`, sem subir o pequeno nessa pergunta.
  - IPC: `assistant-ask(question)` (stream por evento `assistant-chunk`, fim `assistant-done`), `assistant-stop`, `assistant-download` (pede confirmação no renderer antes; recebe o id), `assistant-status`. `state().assistant = {modelInstalled, running, via, model: {id,bytes}}`.
  - Em `launch` (principal), `startDecider`, `startReviewer`: `await assistant.yieldFor(role)` antes da admissão de memória, se o pequeno estiver rodando.
  - Args do pequeno: `-m <modelPath> -ngl 0 -c 8192 --host 127.0.0.1 --port <freePort>`.

- [ ] **Step 1: Testes que falham** (com dublês para spawn/post/admit/now):
  - com `mainEndpoint` → `post` chamado com a URL do principal e `spawnServer` nunca chamado.
  - sem principal e `admitMemory=false` → rejeita `ASSISTANT_NO_MEMORY`, sem spawn.
  - sem principal e memória ok → spawn uma vez em duas perguntas seguidas.
  - `now` avançado 10 min sem perguntas → `stopServer` chamado.
  - `yieldFor('main')` com pequeno rodando → `stopServer` chamado antes de resolver.
  - `post` falha com principal ativo → `ASSISTANT_MAIN_GONE`, sem spawn.
- [ ] **Step 2–4:** falha → implementar `src/assistant.ts` → passa.
- [ ] **Step 5:** Ligar no `src/main.ts` (IPC, `state()`, chamadas de `yieldFor`, parar no `before-quit`) e no preload/tipos. `npm test` e `npm run build` passam.
- [ ] **Step 6: Commit** `feat: papel assistente que cede memória e usa o principal quando ativo`

### Task 6: Tela "Primeiros passos" e painel do assistente

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`, `src/main.ts` (expor `onboardingSteps` em `state()`)
- Test: `scripts/smoke` existente, se houver; senão verificação manual da Task 8.

**Interfaces:**
- Consumes: `state().onboarding: Step[]` (Task 3), IPCs da Task 5, `openManual`.
- Produces: com `config.firstRun===true`, abre a view `onboarding-view` (no lugar das Configurações); botões "Pular" e "Concluir" chamam `completeSetup()`. Botão "Primeiros passos" na tela Llama reabre a view. Cada passo: estado (✓/pendente), texto curto, botão que leva à ação existente, "Saiba mais" → `openManual(lang, doc)`. Passo 5 abre um `<dialog>` de confirmação com nome, origem (`huggingface.co/<repo>`) e tamanho em GB antes de `assistant-download`; barra de progresso.
- Painel "Assistente" recolhível na tela Llama: campo de pergunta, resposta em streaming com `aria-live="polite"`, selo "Respondendo com o modelo principal" quando `via==='main'`, mensagens de erro para `ASSISTANT_NO_MEMORY` / `ASSISTANT_MAIN_GONE`, botão Parar. Textos em pt-BR e en pelo `navigator.language`, como em `videoText`.

- [ ] **Step 1:** Implementar HTML/CSS/renderer seguindo os cartões e tokens existentes; consultar o Modern Web Guidance para `<dialog>` e região `aria-live`.
- [ ] **Step 2:** `npm test` e `npm run build` passam; abrir o app com `firstRun` verdadeiro num `userData` temporário e conferir os 5 passos.
- [ ] **Step 3: Commit** `feat: tela Primeiros passos e painel do assistente`

### Task 7: Ambiente de teste Linux em container

**Files:**
- Create: `tests/linux/Dockerfile`, `tests/linux/run.sh`
- Modify: `README.md` (seção de desenvolvimento: como rodar)

**Interfaces:**
- Produces: `docker build -t launcher-linux tests/linux` e `docker run --rm -v <repo>:/app launcher-linux` rodam `npm ci && npm test` e abrem o launcher sob `xvfb-run` por 20 s, saindo com 0 se a janela carregar sem erro no console.

- [ ] **Step 1:** Escrever Dockerfile (Ubuntu 24.04, Node 22, libs do Electron, xvfb) e `run.sh`.
- [ ] **Step 2:** Rodar; esperado: testes passam e "janela carregada" no log.
- [ ] **Step 3: Commit** `test: ambiente Linux em container para o launcher`

### Task 8: Escolha do modelo na VM-PROD e versão

**Files:**
- Modify: `src/assistant_model.ts` (`CANDIDATES`, `CHOSEN` com repo, arquivo, bytes e SHA-256 reais), `package.json`, `package-lock.json`
- Create: `tests/assistant_questions.json` (20 perguntas de iniciante com a seção esperada)

- [ ] **Step 1:** Escrever as 20 perguntas (escopo do usuário: primeiros passos, iniciar, baixar e configurar modelos, recursos), cada uma com a palavra/seção que a resposta deve conter.
- [ ] **Step 2:** Pedir ao usuário permissão para baixar os três candidatos (Qwen3 0,6B, Qwen3 1,7B, Gemma 3 1B, instrução, Q4_K_M), informando nome, origem e tamanho; anotar SHA-256 publicados.
- [ ] **Step 3:** Ligar a VM-PROD (VirtualBox, 8 GB, sem GPU), instalar o `.deb` gerado por `npm run dist` (ou o pacote Linux do CI), rodar as 20 perguntas com cada candidato sem servidor principal. Critério: ≥ 16 acertos e ≤ 20 s por resposta; vence o menor que passar.
- [ ] **Step 4:** Preencher `CANDIDATES`/`CHOSEN`; percorrer o roteiro do zero na VM; testar a regra de memória iniciando o principal com o assistente rodando.
- [ ] **Step 5:** `npm version minor --no-git-tag-version`; `npm run version:check`; `npm test`; `npm run build`.
- [ ] **Step 6: Commit** `feat: assistente de primeira instalação (vX.Y.0)`
