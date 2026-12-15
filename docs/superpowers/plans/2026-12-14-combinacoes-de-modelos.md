# Combinações de modelos — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Salvar, aplicar, iniciar, exportar e importar combinações de 1 a 3 modelos (Principal, Decisor, Revisor) com motor, ajustes, recursos da máquina de origem, medições e dados de uso, entre máquinas.

**Architecture:** Um módulo puro `src/combinations.ts` (montar, validar, achar modelos, serializar), testado sem Electron. `main.ts` expõe canais IPC finos que leem/gravam `configuration.combinations` e reusam `profiles.set`, `startServer`, `startDecider`, `startReviewer`. A tela ganha a faixa Combinação na tela Llama.

**Tech Stack:** Electron, TypeScript, `node:test` (`npm.cmd test` compila antes), `tsc --noEmit -p .`.

**Spec:** `docs/superpowers/specs/2026-12-14-combinacoes-de-modelos-design.md`

## Global Constraints

- Formato do arquivo: `formato: "llama-launcher-combinacoes"`, `versao: 1`, lista `combinacoes`. Recusar outro formato ou versão maior que 1; ignorar campos desconhecidos.
- O arquivo exportado nunca contém caminho absoluto, token da API de controle, `server-api-key.txt` ou qualquer chave.
- Identidade do modelo: nome do arquivo (pasta no vLLM, `strata-*.json` no Strata), tamanho em bytes quando conhecido, origem (URL) opcional. Comparação de nome sem diferenciar maiúsculas; desempate pelo tamanho; ainda ambíguo → perguntar.
- Aplicar ou importar nunca apaga perfil existente sem perguntar.
- Ordem de *Iniciar tudo*: Principal → Decisor → Revisor; cada um só depois do anterior pronto; para no primeiro erro dizendo o papel.
- Ajustes passam por `validateSettings` (Principal) e `validateOptions` (Revisor/Decisor) ao importar e ao aplicar.
- Toda regra no processo principal; a tela só mostra e chama IPC. Textos em pt-BR.
- Versão do pacote: 0.27.0 (MINOR), `package.json` e `package-lock.json` iguais.
- Commit só quando o usuário pedir.

## Review Focus

- Arquivo `.json` de outro programa, corrompido ou de versão 2 → mensagem clara, nada gravado.
- Dois modelos com o mesmo nome em pastas diferentes → desempate por tamanho, senão pergunta (não escolhe o primeiro em silêncio).
- Combinação só com o Principal → Decisor e Revisor ficam desligados e *Iniciar tudo* sobe só o Principal.
- Família de motor da combinação não instalada aqui → aplica na atual sem `device`, com aviso.
- Exportar com `extraArgs` contendo `--api-key xyz` → o valor não vai para o arquivo.
- Importar combinação com `usage` no arquivo (feito à mão) → o uso daqui começa do zero, não herda o do arquivo.

---

### Task 1: Módulo `combinations` — modelo de dados e validação

**Files:**
- Create: `src/combinations.ts`
- Test: `tests/combinations.test.js`

**Interfaces:**
- Produces:
  - `type ModelRef={file:string; sizeBytes?:number; source?:string; engine:'llamacpp'|'vllm'|'strata'}`
  - `type Combination={name:string; note:string; createdAt:string; machine?:{platform?:string; arch?:string; cpu?:string; physicalCores?:number; logicalCores?:number; ramBytes?:number; gpu?:string; vramBytes?:number; family?:string; build?:string}; measurements:{at:string; source:'autotuning'|'teste'|'manual'; promptTps?:number; generationTps?:number; context?:number; draftAcceptance?:number; note?:string}[]; usage?:{applied:number; started:number; lastUsedAt?:string}; main:{model:ModelRef; family?:string; build?:string; settings:any}; decider?:{model:ModelRef; options:any}; reviewer?:{model:ModelRef; options:any}}`
  - `FORMAT='llama-launcher-combinacoes'`, `VERSION=1`
  - `normalize(raw:any): Combination` — lança `Error` com mensagem pt-BR se inválida; aplica `validateSettings` em `main.settings` e `reviewer.validateOptions` em `reviewer.options`; valida `decider.options` com as chaves de `decider.DEFAULTS`.
  - `modelRef(model:{path:string; engine:string; sizeBytes?:number; source?:string}): ModelRef` — só o nome do arquivo.
  - `scrubArgs(extraArgs:string): string` — remove `--api-key`, `--api-key-file`, `--hf-token` e seus valores (forma `=` e separada).

- [ ] **Step 1: testes que falham**

```js
test('modelRef guarda só o nome do arquivo',()=>{
  assert.deepEqual(c.modelRef({path:'C:/m/Qwen-35B.gguf',engine:'llamacpp',sizeBytes:10}),{file:'Qwen-35B.gguf',sizeBytes:10,engine:'llamacpp'});
  assert.equal(c.modelRef({path:'/content/models/vllm/Qwen',engine:'vllm'}).file,'Qwen');
});
test('scrubArgs tira chaves dos argumentos extras',()=>{
  assert.equal(c.scrubArgs('--api-key xyz -t 8 --hf-token=abc'),'-t 8');
});
test('normalize recusa combinação sem principal ou com ajuste inválido',()=>{
  assert.throws(()=>c.normalize({name:'x'}),/Principal/);
  assert.throws(()=>c.normalize({name:'x',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'abc'}}}),/contexto|context/i);
});
test('normalize aceita combinação só com o principal',()=>{
  const n=c.normalize({name:'Só um',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192'}}});
  assert.equal(n.decider,undefined);assert.equal(n.reviewer,undefined);assert.equal(n.note,'');
});
```

- [ ] **Step 2:** `npm.cmd test` → falha com `Cannot find module '../build/app/combinations'`.
- [ ] **Step 3:** implementar `src/combinations.ts` com as interfaces acima (estilo CommonJS `module.exports` como os outros módulos). Nome vazio → erro "Dê um nome à combinação."
- [ ] **Step 4:** `npm.cmd test` → passa; `npx.cmd tsc --noEmit -p .` limpo.

### Task 2: Achar modelos nesta máquina e planejar a aplicação

**Files:**
- Modify: `src/combinations.ts`
- Test: `tests/combinations.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `findModel(ref:ModelRef, models:{path:string; engine:string; sizeBytes?:number}[]): {match?:string; candidates:string[]}` — `match` só quando há um único candidato depois do desempate por tamanho.
  - `planApply(combo:Combination, ctx:{models:any[]; families:string[]; currentFamily:string; vramBytes?:number; existingProfile:(modelPath:string,familyKey:string)=>any|undefined}): {ok:boolean; missing:string[]; ambiguous:{role:string; candidates:string[]}[]; warnings:string[]; conflicts:string[]; steps:{role:'main'|'decider'|'reviewer'; modelPath:string; familyKey?:string; settings?:any; options?:any}[]}`
    - família ausente → `familyKey=currentFamily`, `settings` sem `device`, aviso `combinação feita em <fam>, aplicada em <atual>: confira o dispositivo`.
    - `vramBytes` menor que `combo.machine.vramBytes` → aviso `feita para X GB de VRAM, esta tem Y GB`; o mesmo para `ramBytes` com "de RAM" (GB com 1 casa, vírgula). `ctx` ganha `ramBytes?:number`.
    - perfil existente diferente do da combinação → nome do modelo em `conflicts` (a tela pergunta).
    - `ok=false` se `missing` ou `ambiguous` não vazios.

- [ ] **Step 1: testes que falham**

```js
const models=[{path:'C:/a/Qwen.gguf',engine:'llamacpp',sizeBytes:100},{path:'D:/b/qwen.gguf',engine:'llamacpp',sizeBytes:200},{path:'C:/a/Kev-4B.gguf',engine:'llamacpp'}];
test('findModel ignora maiúsculas e desempata pelo tamanho',()=>{
  assert.equal(c.findModel({file:'QWEN.gguf',sizeBytes:200,engine:'llamacpp'},models).match,'D:/b/qwen.gguf');
  assert.deepEqual(c.findModel({file:'qwen.gguf',engine:'llamacpp'},models).candidates.length,2);
  assert.equal(c.findModel({file:'qwen.gguf',engine:'llamacpp'},models).match,undefined);
});
test('planApply: ausente, família trocada e VRAM menor',()=>{
  const combo=c.normalize({name:'L4',machine:{vramBytes:22.5*2**30},main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},family:'cuda',settings:{context:'8192',device:'CUDA0'}},reviewer:{model:{file:'falta.gguf',engine:'llamacpp'},options:{}}});
  const p=c.planApply(combo,{models,families:['vulkan'],currentFamily:'vulkan',vramBytes:15*2**30,existingProfile:()=>undefined});
  assert.equal(p.ok,false);assert.deepEqual(p.missing,['falta.gguf']);
  assert.equal(p.steps[0].familyKey,'vulkan');assert.equal(p.steps[0].settings.device,undefined);
  assert.ok(p.warnings.some(w=>/22,5 GB de VRAM.*15,0 GB/.test(w)));
});
test('planApply aponta conflito com perfil existente diferente',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},settings:{context:'8192'}}});
  const p=c.planApply(combo,{models,families:['vulkan'],currentFamily:'vulkan',existingProfile:()=>({context:'4096'})});
  assert.deepEqual(p.conflicts,['Kev-4B.gguf']);assert.equal(p.steps.length,1);
});
```

- [ ] **Step 2:** rodar → falha (`findModel is not a function`).
- [ ] **Step 3:** implementar `findModel` e `planApply`.
- [ ] **Step 4:** testes passam; tsc limpo.

### Task 3: Exportar e importar o arquivo

**Files:**
- Modify: `src/combinations.ts`
- Test: `tests/combinations.test.js`

**Interfaces:**
- Produces:
  - `toFile(list:Combination[]): string` — JSON indentado com `formato`, `versao`, `combinacoes`; `main.settings.extraArgs` passa por `scrubArgs`; nenhum campo `path`; **sem `usage`** (dado local); `machine` e `measurements` vão.
  - `addMeasurement(combo, m): Combination` — valida números positivos e `source`; mantém no máximo 50, as mais recentes.
  - `touch(combo, kind:'applied'|'started', now:string): Combination` — incrementa `usage`.
  - `fromFile(text:string): {combos:Combination[]; errors:string[]}` — recusa formato errado ou `versao>1` com `Error`; combinação inválida vai para `errors` (`"<nome>: <mensagem>"`) e as válidas seguem.
  - `merge(existing:Combination[], incoming:Combination[], decide:(name:string)=>'replace'|'copy'): Combination[]` — cópia recebe `"<nome> (2)"`, `(3)`… até ficar único.

- [ ] **Step 1: testes que falham**

```js
test('toFile não leva caminho nem chave',()=>{
  const combo=c.normalize({name:'x',usage:{applied:3,started:1},measurements:[{at:'2026-12-14',source:'manual',generationTps:41}],main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192',extraArgs:'--api-key segredo -t 4'}}});
  const text=c.toFile([combo]);
  assert.ok(!/segredo|[A-Z]:[\\/]|\/content\/|usage/.test(text));assert.equal(JSON.parse(text).formato,'llama-launcher-combinacoes');
});
test('fromFile recusa outro formato e versão nova, separa inválidas',()=>{
  assert.throws(()=>c.fromFile('{"formato":"outro","versao":1,"combinacoes":[]}'),/formato/i);
  assert.throws(()=>c.fromFile('{"formato":"llama-launcher-combinacoes","versao":2,"combinacoes":[]}'),/versão/i);
  assert.throws(()=>c.fromFile('não é json'),/JSON|arquivo/i);
  const r=c.fromFile(JSON.stringify({formato:'llama-launcher-combinacoes',versao:1,extra:1,combinacoes:[{name:'ok',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}},{name:'ruim'}]}));
  assert.equal(r.combos.length,1);assert.match(r.errors[0],/^ruim:/);
});
test('medições: inválida recusada, limite de 50, uso conta',()=>{
  const a=c.normalize({name:'a',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}});
  assert.throws(()=>c.addMeasurement(a,{source:'manual',generationTps:-1}),/tok\/s/);
  let b=a;for(let i=0;i<55;i++)b=c.addMeasurement(b,{at:String(i),source:'manual',generationTps:i+1});
  assert.equal(b.measurements.length,50);assert.equal(b.measurements.at(-1).generationTps,55);
  assert.deepEqual(c.touch(c.touch(a,'applied','t1'),'started','t2').usage,{applied:1,started:1,lastUsedAt:'t2'});
});
test('merge substitui ou cria cópia numerada',()=>{
  const a=c.normalize({name:'L4',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}});
  assert.deepEqual(c.merge([a,{...a,name:'L4 (2)'}],[a],()=>'copy').map(x=>x.name),['L4','L4 (2)','L4 (3)']);
  assert.equal(c.merge([a],[{...a,note:'nova'}],()=>'replace')[0].note,'nova');
});
```

- [ ] **Step 2:** rodar → falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** testes passam; tsc limpo.

### Task 4: IPC no processo principal

**Files:**
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`
- Test: `tests/combinations.test.js` (só a função pura de captura, ver abaixo)

**Interfaces:**
- Consumes: Tasks 1–3; existentes `profiles.settingsOf/set`, `mainKey()`, `roleEngines.listInstalled`, `gpuDetails()`, `allModels()`, `startDecider`, `startReviewer`, a função usada por `start-server`.
- Produces (canais e `window.llama`):
  - `combinations-list` → `{list:Combination[]; status:Record<string,{ok:boolean; missing:string[]}>}`
  - `combinations-save(name, note, current:{mainPath:string; settings:any; decider?:{modelPath:string; options:any}; reviewer?:{modelPath:string; options:any}}, replace:boolean)` → lista; nome repetido sem `replace` → erro `"Já existe uma combinação com esse nome."`
  - `combinations-plan(name)` → resultado de `planApply`
  - `combinations-apply(name, choices:{[role:string]:string}, overwrite:boolean)` → grava perfil do Principal (`profiles.set`), `configuration.decider`/`configuration.reviewer` (ou remove o papel ausente) e `selectedModelPath`; devolve `state()`. Com `conflicts` e `overwrite=false` → erro `"O perfil de <modelo> seria substituído."`
  - `combinations-start(name)` → aplica e sobe em ordem; erro `"<Papel> não subiu: <mensagem>"`.
  - `combinations-measure(name, m)` → `addMeasurement` e grava.
  - `apply`/`start` chamam `touch` e gravam.
  - O handler `tune` guarda o `best` do resultado num `Map` em memória por caminho do modelo; `combinations-save` inclui-o como medição `autotuning`.
  - `combinations-delete(name)`, `combinations-export(names:string[])` (diálogo Salvar, padrão `combinacoes.json`), `combinations-import-read()` (diálogo Abrir → `{combos, errors, status}`), `combinations-import(combos, decisions:{[name:string]:'replace'|'copy'})`.
- Função pura nova em `combinations.ts`: `capture(current, models, family, build, gpu): Combination` (usa `modelRef`, copia ajustes, `createdAt` ISO, `machine` de `detectHardware()`+`gpu`).

- [ ] **Step 1: teste de `capture`**

```js
test('capture monta a combinação dos papéis em uso',()=>{
  const ms=[{path:'C:/m/Q.gguf',engine:'llamacpp',sizeBytes:5},{path:'C:/m/K.gguf',engine:'llamacpp'}];
  const x=c.capture({mainPath:'C:/m/Q.gguf',settings:{context:'8192'},decider:{modelPath:'C:/m/K.gguf',options:{context:'4096'}}},ms,{platform:'linux',cpu:'Xeon',memoryBytes:53e9,physicalCores:6,logicalCores:12},{name:'L4',memoryBytes:24e9},'cuda','b9000','L4','nota',{promptTps:900,generationTps:41});
  assert.equal(x.main.model.file,'Q.gguf');assert.equal(x.decider.model.file,'K.gguf');assert.equal(x.reviewer,undefined);assert.equal(x.machine.gpu,'L4');assert.equal(x.machine.ramBytes,53e9);
  assert.equal(x.measurements[0].source,'autotuning');assert.equal(x.measurements[0].generationTps,41);
});
```
  (assinatura final: `capture(current, models, hw, gpu, family, build, name, note, lastTune?)`, onde `hw` é `detectHardware()`; com `lastTune` cria a medição `autotuning`.)
- [ ] **Step 2:** rodar → falha; implementar `capture`; passa.
- [ ] **Step 3:** adicionar os canais em `main.ts` com `validateSender(e)` em todos; caminhos só via `dialog`; `save()` após gravar. `defaultConfig()` ganha `combinations:[]`.
- [ ] **Step 4:** expor em `preload.ts` e tipar em `electron-api.d.ts`.
- [ ] **Step 5:** `npm.cmd test` e tsc limpos.

### Task 5: Faixa Combinação na tela Llama

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, estilos no CSS já usado pela tela Llama
- Docs: `docs/MANUAL-pt-BR.md`, `docs/MANUAL-en.md` (seção "Combinações")

**Interfaces:**
- Consumes: canais da Task 4.

- [ ] **Step 1:** HTML: `<section id="combos">` acima dos cartões, com `select#combo-select`, botões `#combo-apply`, `#combo-start`, `#combo-save`, `#combo-export`, `#combo-import`, `#combo-delete`, linha `#combo-note`, bloco `#combo-machine` (máquina de origem), `#combo-measures` (últimas medições, tok/s) com botão `#combo-measure` (*Anotar medição*), `#combo-usage` (aplicada N vezes, último uso) e `#combo-status` (`aria-live="polite"`).
- [ ] **Step 2:** renderer: carregar a lista ao abrir a tela; opção com modelo ausente mostra "faltam: …" (e link de origem se houver) e desliga Aplicar/Iniciar; Aplicar chama `combinations-plan`, mostra avisos, pergunta conflitos (confirm) e ambiguidades (escolha entre candidatos) e só então `combinations-apply`.
- [ ] **Step 3:** diálogos de Exportar e Importar com lista de caixas todas marcadas; Importar mostra, por combinação, se os modelos foram achados e pergunta substituir/cópia para nomes repetidos.
- [ ] **Step 4:** Salvar pede nome e nota; Excluir confirma.
- [ ] **Step 5:** abrir o app (`npm.cmd start`) e conferir à mão: salvar com 1 e com 3 papéis, exportar, importar numa lista vazia, aplicar, iniciar tudo. Registrar o resultado no PR.
- [ ] **Step 6:** manuais com a seção nova; `npm.cmd test` e tsc limpos.

### Task 6: Versão 0.27.0

- [ ] `npm.cmd version 0.27.0 --no-git-tag-version`; `npm.cmd run version:check` → `SemVer valid: 0.27.0`; `npm.cmd test` limpo.
- [ ] `graphify update .`
- [ ] Commit e PR só quando o usuário pedir.
