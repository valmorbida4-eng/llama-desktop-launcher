'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const c=require('../build/app/combinations');

test('modelRef guarda só o nome do arquivo',()=>{
  assert.deepEqual(c.modelRef({path:'C:/m/Qwen-35B.gguf',engine:'llamacpp',sizeBytes:10}),{file:'Qwen-35B.gguf',sizeBytes:10,engine:'llamacpp'});
  assert.equal(c.modelRef({path:'/content/models/vllm/Qwen',engine:'vllm'}).file,'Qwen');
});
test('scrubArgs tira chaves dos argumentos extras',()=>{
  assert.equal(c.scrubArgs('--api-key xyz -t 8 --hf-token=abc'),'-t 8');
  assert.equal(c.scrubArgs('--api-key-file "C:/k.txt" -c 4096'),'-c 4096');
});
test('normalize recusa combinação sem principal ou com ajuste inválido',()=>{
  assert.throws(()=>c.normalize({name:'x'}),/Principal/);
  assert.throws(()=>c.normalize({name:'',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}}),/nome/);
  assert.throws(()=>c.normalize({name:'x',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'abc'}}}));
});
test('normalize aceita combinação só com o principal',()=>{
  const n=c.normalize({name:'Só um',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192'}}});
  assert.equal(n.decider,undefined);assert.equal(n.reviewer,undefined);assert.equal(n.note,'');assert.deepEqual(n.measurements,[]);
});

const models=[{path:'C:/a/Qwen.gguf',engine:'llamacpp',sizeBytes:100},{path:'D:/b/qwen.gguf',engine:'llamacpp',sizeBytes:200},{path:'C:/a/Kev-4B.gguf',engine:'llamacpp'}];
test('findModel ignora maiúsculas e desempata pelo tamanho',()=>{
  assert.equal(c.findModel({file:'QWEN.gguf',sizeBytes:200,engine:'llamacpp'},models).match,'D:/b/qwen.gguf');
  assert.equal(c.findModel({file:'qwen.gguf',engine:'llamacpp'},models).candidates.length,2);
  assert.equal(c.findModel({file:'qwen.gguf',engine:'llamacpp'},models).match,undefined);
});
test('planApply: ausente, família trocada e VRAM menor',()=>{
  const combo=c.normalize({name:'L4',machine:{vramBytes:22.5*2**30},main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},family:'cuda',settings:{context:'8192',device:'CUDA0'}},reviewer:{model:{file:'falta.gguf',engine:'llamacpp'},options:{}}});
  const p=c.planApply(combo,{models,families:['vulkan'],currentFamily:'vulkan',vramBytes:15*2**30,existingProfile:()=>undefined});
  assert.equal(p.ok,false);assert.deepEqual(p.missing,['falta.gguf']);
  assert.equal(p.steps[0].familyKey,'vulkan');assert.equal(p.steps[0].settings.device,undefined);
  assert.ok(p.warnings.some(w=>/22,5 GB de VRAM.*15,0 GB/.test(w)));
  assert.ok(p.warnings.some(w=>/cuda.*vulkan/.test(w)));
});
test('planApply aponta conflito com perfil existente diferente e ambiguidade',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},settings:{context:'8192'}}});
  const p=c.planApply(combo,{models,families:['vulkan'],currentFamily:'vulkan',existingProfile:()=>({context:'4096'})});
  assert.deepEqual(p.conflicts,['Kev-4B.gguf']);assert.equal(p.steps.length,1);assert.equal(p.ok,true);
  const amb=c.planApply(c.normalize({name:'y',main:{model:{file:'qwen.gguf',engine:'llamacpp'},settings:{}}}),{models,families:[],currentFamily:'vulkan',existingProfile:()=>undefined});
  assert.equal(amb.ok,false);assert.equal(amb.ambiguous[0].role,'main');
  const chosen=c.planApply(c.normalize({name:'y',main:{model:{file:'qwen.gguf',engine:'llamacpp'},settings:{}}}),{models,families:[],currentFamily:'vulkan',existingProfile:()=>undefined,choices:{main:'C:/a/Qwen.gguf'}});
  assert.equal(chosen.ok,true);assert.equal(chosen.steps[0].modelPath,'C:/a/Qwen.gguf');
});
test('toFile não leva caminho, chave nem uso',()=>{
  const combo=c.normalize({name:'x',usage:{applied:3,started:1},measurements:[{at:'2026-12-14',source:'manual',generationTps:41}],main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192',extraArgs:'--hf-token segredo -t 4'}}});
  const text=c.toFile([combo]);
  assert.ok(!/segredo|[A-Z]:[\\/]|\/content\/|usage/.test(text));
  const j=JSON.parse(text);assert.equal(j.formato,'llama-launcher-combinacoes');assert.equal(j.combinacoes[0].measurements[0].generationTps,41);
});
test('fromFile recusa outro formato e versão nova, separa inválidas, zera uso',()=>{
  assert.throws(()=>c.fromFile('{"formato":"outro","versao":1,"combinacoes":[]}'),/formato/i);
  assert.throws(()=>c.fromFile('{"formato":"llama-launcher-combinacoes","versao":2,"combinacoes":[]}'),/versão/i);
  assert.throws(()=>c.fromFile('não é json'),/JSON|arquivo/i);
  const r=c.fromFile(JSON.stringify({formato:'llama-launcher-combinacoes',versao:1,extra:1,combinacoes:[{name:'ok',usage:{applied:9,started:9},main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}},{name:'ruim'}]}));
  assert.equal(r.combos.length,1);assert.match(r.errors[0],/^ruim:/);assert.equal(r.combos[0].usage,undefined);
});
test('medições: inválida recusada, limite de 50, uso conta',()=>{
  const a=c.normalize({name:'a',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}});
  assert.throws(()=>c.addMeasurement(a,{source:'manual',generationTps:-1}),/tok\/s/);
  assert.throws(()=>c.addMeasurement(a,{source:'outro',generationTps:1}),/origem/i);
  let b=a;for(let i=0;i<55;i++)b=c.addMeasurement(b,{at:String(i),source:'manual',generationTps:i+1});
  assert.equal(b.measurements.length,50);assert.equal(b.measurements.at(-1).generationTps,55);
  assert.deepEqual(c.touch(c.touch(a,'applied','t1'),'started','t2').usage,{applied:1,started:1,lastUsedAt:'t2'});
});
test('merge substitui ou cria cópia numerada',()=>{
  const a=c.normalize({name:'L4',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}}});
  assert.deepEqual(c.merge([a,{...a,name:'L4 (2)'}],[a],()=>'copy').map(x=>x.name),['L4','L4 (2)','L4 (3)']);
  assert.equal(c.merge([a],[{...a,note:'nova'}],()=>'replace')[0].note,'nova');
});
test('capture monta a combinação dos papéis em uso',()=>{
  const ms=[{path:'C:/m/Q.gguf',engine:'llamacpp',sizeBytes:5},{path:'C:/m/K.gguf',engine:'llamacpp'}];
  const x=c.capture({mainPath:'C:/m/Q.gguf',settings:{context:'8192'},decider:{modelPath:'C:/m/K.gguf',options:{context:'4096'}}},ms,{platform:'linux',arch:'x64',cpu:'Xeon',memoryBytes:53e9,physicalCores:6,logicalCores:12},{name:'L4',memoryBytes:24e9},'cuda','b9000','L4','nota',{promptTps:900,generationTps:41});
  assert.equal(x.main.model.file,'Q.gguf');assert.equal(x.decider.model.file,'K.gguf');assert.equal(x.reviewer,undefined);
  assert.equal(x.machine.gpu,'L4');assert.equal(x.machine.ramBytes,53e9);assert.equal(x.main.family,'cuda');
  assert.equal(x.measurements[0].source,'autotuning');assert.equal(x.measurements[0].generationTps,41);
});

test('exportar: rascunho por nome, sem variáveis de ambiente nem caminhos nos extras',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{specType:'draft-simple',draftModel:'C:/Modelos/rascunho.gguf',extraEnv:'LLAMA_X=segredo',extraArgs:'--grammar-file C:/g/x.gbnf -t 4 --lora=/home/u/l.gguf'}}});
  const text=c.toFile([combo]);const j=JSON.parse(text).combinacoes[0].main.settings;
  assert.equal(j.draftModel,'rascunho.gguf');assert.equal(j.extraEnv,undefined);assert.equal(j.extraArgs,'--grammar-file x.gbnf -t 4 --lora=l.gguf');assert.ok(!/segredo|[A-Z]:\//.test(text));
});
test('planApply: rascunho achado pelo nome, troca de motor e família de papel ausente',()=>{
  const ms=[...models,{path:'E:/r/rascunho.gguf',engine:'llamacpp'}];
  const combo=c.normalize({name:'x',main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},family:'cuda',settings:{specType:'draft-simple',draftModel:'rascunho.gguf'}},
    reviewer:{model:{file:'qwen.gguf',sizeBytes:100,engine:'llamacpp'},family:'rocm',options:{}}});
  const p=c.planApply(combo,{models:ms,families:['cuda','vulkan'],currentFamily:'vulkan',existingProfile:()=>undefined});
  assert.equal(p.ok,true);assert.equal(p.steps[0].familyKey,'cuda');assert.equal(p.steps[0].settings.draftModel,'E:/r/rascunho.gguf');
  assert.ok(p.warnings.some(w=>/passa para cuda/.test(w)));assert.equal(p.steps[1].family,undefined);assert.ok(p.warnings.some(w=>/rocm/.test(w)));
  const semRascunho=c.planApply(combo,{models,families:['cuda'],currentFamily:'cuda',existingProfile:()=>undefined});
  assert.deepEqual(semRascunho.missing,['rascunho.gguf']);
});

test('capture inclui a medição feita ao ligar o modelo (origem teste)', () => {
  const ms = [{ path: 'C:/m/Q.gguf', engine: 'llamacpp', sizeBytes: 9 }];
  const x = c.capture({ mainPath: 'C:/m/Q.gguf', settings: { context: '8192' } }, ms, { platform: 'win32' }, {}, 'vulkan', 'b1', 'X', '', undefined, {},
    { source: 'teste', promptTps: 310.4, generationTps: 22.1, context: 8192 });
  assert.equal(x.measurements.length, 1);
  assert.equal(x.measurements[0].source, 'teste');
  assert.equal(x.measurements[0].generationTps, 22.1);
});

test('parseTimings lê os tok/s do log do llama-server e bestOf guarda os maiores', () => {
  const log = 'prompt eval time =     120.00 ms /    50 tokens (    2.40 ms per token,   416.67 tokens per second)\n' +
    '       eval time =    4000.00 ms /   100 tokens (   40.00 ms per token,    25.04 tokens per second)\n' +
    '       eval time =     300.00 ms /     8 tokens (   37.50 ms per token,    90.00 tokens per second)\n';
  const seen = c.parseTimings(log);
  assert.deepEqual(seen, [{ promptTps: 416.7 }, { generationTps: 25 }]);
  const best = c.bestOf({ promptTps: 500, generationTps: 20 }, seen);
  assert.deepEqual(best, { promptTps: 500, generationTps: 25 });
});

// ---- Origem por papel (API) ----
const localCombo={name:'Antiga',note:'n',createdAt:'2026-01-01T00:00:00.000Z',measurements:[],
  main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192'}},
  decider:{model:{file:'d.gguf',engine:'llamacpp'},options:{context:'4096'}},reviewer:{model:{file:'r.gguf',engine:'llamacpp'},options:{}}};
test('combinação antiga (sem origin) faz ida e volta por toFile/fromFile sem ganhar origin',()=>{
  const first=c.toFile([c.normalize(localCombo)]);
  const {combos,errors}=c.fromFile(first);
  assert.deepEqual(errors,[]);
  assert.equal(c.toFile(combos),first);
  assert.ok(!/origin/.test(first));
  assert.equal(combos[0].main.origin,undefined);
});
test('Principal de API normaliza sem settings, família, build nem medições de autotuning',()=>{
  const n=c.normalize({name:'Nuvem',main:{origin:'api',provider:'openai',model:'gpt-4.1',settings:{context:'9'},family:'x',build:'y'}});
  assert.deepEqual(n.main,{origin:'api',provider:'openai',model:'gpt-4.1'});
});
test('Decisor de API só na OpenRouter; provedor e modelo inválidos recusam',()=>{
  const base=(role,part)=>({name:'x',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{}},[role]:part});
  assert.throws(()=>c.normalize(base('decider',{origin:'api',provider:'openai',model:'m'})),/O Decisor por API usa só a OpenRouter\./);
  assert.equal(c.normalize(base('decider',{origin:'api',provider:'openrouter',model:'a/b'})).decider.provider,'openrouter');
  assert.throws(()=>c.normalize(base('reviewer',{origin:'api',provider:'xyz',model:'m'})),/Provedor desconhecido na combinação: xyz\./);
  assert.throws(()=>c.normalize(base('reviewer',{origin:'api',provider:'openai',model:'ruim modelo!'})),/Modelo da API inválido no Revisor\./);
  assert.throws(()=>c.normalize({name:'x',main:{origin:'api',provider:'openai',model:''}}),/Modelo da API inválido no Principal\./);
});
test('planApply: Revisor de API não acusa falta e devolve o passo de API; findModel/status ignoram',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},settings:{}},reviewer:{origin:'api',provider:'groq',model:'llama-3'}});
  const plan=c.planApply(combo,{models,families:['cpu'],currentFamily:'cpu',existingProfile:()=>null});
  assert.equal(plan.ok,true);assert.deepEqual(plan.missing,[]);
  assert.deepEqual(plan.steps.find(s=>s.role==='reviewer'),{role:'reviewer',origin:'api',provider:'groq',model:'llama-3'});
  const cloud=c.normalize({name:'y',main:{origin:'api',provider:'openai',model:'gpt'}});
  const p2=c.planApply(cloud,{models:[],families:[],currentFamily:'cpu',existingProfile:()=>null});
  assert.equal(p2.ok,true);assert.deepEqual(p2.steps,[{role:'main',origin:'api',provider:'openai',model:'gpt'}]);
});
test('capture com origins.main grava o Principal de API e ignora lastTune',()=>{
  const combo=c.capture({mainPath:'',settings:{context:'8192'}},models,{},{},'cpu','b1','N','',{promptTps:10,generationTps:5},{},undefined,{main:{provider:'openai',model:'gpt-4.1'},reviewer:{provider:'groq',model:'llama-3'}});
  assert.deepEqual(combo.main,{origin:'api',provider:'openai',model:'gpt-4.1'});
  assert.deepEqual(combo.measurements,[]);
  assert.deepEqual(combo.reviewer,{origin:'api',provider:'groq',model:'llama-3'});
});
test('toFile de combinação com API não contém chave',()=>{
  const combo=c.normalize({name:'x',main:{origin:'api',provider:'openai',model:'gpt',key:'sk-1',apiKey:'sk-2'},reviewer:{origin:'api',provider:'groq',model:'m',key:'Bearer z'}});
  const text=c.toFile([combo]);
  assert.ok(!/key|apiKey|Bearer|sk-/i.test(text.replace(/"provider"/g,'')));
});

test('capture com Principal de API guarda também Decisor e Revisor locais',()=>{
  const combo=c.capture({mainPath:'',settings:{},decider:{modelPath:'C:/a/Qwen.gguf',options:{context:'4096'}},reviewer:{modelPath:'C:/a/Kev-4B.gguf',options:{}}},
    models,{},{},'cpu','b1','N','',undefined,{},undefined,{main:{provider:'openai',model:'gpt-4.1'}});
  assert.deepEqual(combo.main,{origin:'api',provider:'openai',model:'gpt-4.1'});
  assert.equal(combo.decider.model.file,'Qwen.gguf');assert.equal(combo.decider.origin,undefined);
  assert.equal(combo.reviewer.model.file,'Kev-4B.gguf');assert.equal(combo.reviewer.origin,undefined);
});

test('localizeCombo troca LoRA e rascunho por caminhos locais e não mexe no ModelRef',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'a.gguf',sizeBytes:5,engine:'llamacpp'},settings:{specType:'draft-simple',draftModel:'rascunho.gguf',extraArgs:'--lora l.gguf -t 4'}},
    decider:{model:{file:'d.gguf',engine:'llamacpp'},options:{}}});
  const files={'rascunho.gguf':'E:/r/rascunho.gguf','l.gguf':'/home/u/l.gguf'};
  const r=c.localizeCombo(combo,n=>files[n]||null);
  assert.deepEqual(r.missing,[]);
  assert.equal(r.combo.main.settings.draftModel,'E:/r/rascunho.gguf');
  assert.equal(r.combo.main.settings.extraArgs,'--lora /home/u/l.gguf -t 4');
  assert.deepEqual(r.combo.main.model,combo.main.model);assert.deepEqual(r.combo.decider,combo.decider);
  assert.equal(combo.main.settings.draftModel,'rascunho.gguf');
});
test('localizeCombo: arquivo não achado mantém o nome e vai para missing',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'a.gguf',engine:'llamacpp'},settings:{specType:'draft-simple',draftModel:'r.gguf',extraArgs:'--lora l.gguf --lora-scaled m.gguf 0.5'}}});
  const r=c.localizeCombo(combo,n=>n==='m.gguf'?'/x/m.gguf':null);
  assert.deepEqual(r.missing,['r.gguf','l.gguf']);
  assert.equal(r.combo.main.settings.draftModel,'r.gguf');assert.match(r.combo.main.settings.extraArgs,/--lora l\.gguf/);
});

const localMain={model:{file:'a.gguf',engine:'llamacpp'},settings:{context:'8192'}};
test('combinação com Revisor por CLI normaliza, planeja e exporta {origin, program, model}',()=>{
  const n=c.normalize({name:'x',main:localMain,reviewer:{origin:'cli',program:'claude',model:'sonnet',extra:1}});
  assert.deepEqual(n.reviewer,{origin:'cli',program:'claude',model:'sonnet'});
  assert.equal(c.normalize({name:'x',main:localMain,reviewer:{origin:'cli',program:'codex',model:''}}).reviewer.model,'');
  const plan=c.planApply(n,{models:[{path:'C:/a/a.gguf',engine:'llamacpp'}],families:['cuda'],currentFamily:'cuda',existingProfile:()=>null});
  assert.deepEqual(plan.steps.find(s=>s.role==='reviewer'),{role:'reviewer',origin:'cli',program:'claude',model:'sonnet'});
  assert.deepEqual(JSON.parse(c.toFile([n])).combinacoes[0].reviewer,{origin:'cli',program:'claude',model:'sonnet'});
  assert.equal(c.isCli(n.reviewer),true);assert.equal(c.isRemote(n.reviewer),true);assert.equal(c.isRemote(n.main),false);
});
test('programa desconhecido recusa',()=>{
  assert.throws(()=>c.normalize({name:'x',main:localMain,reviewer:{origin:'cli',program:'zzz',model:'m'}}),/Programa desconhecido na combinação: zzz\./);
});
test('OpenCode sem modelo recusa',()=>{
  assert.throws(()=>c.normalize({name:'x',main:localMain,decider:{origin:'cli',program:'opencode',model:''}}),/No OpenCode, escreva o modelo como provedor\/modelo\./);
});
test('modelo "--help" recusa',()=>{
  assert.throws(()=>c.normalize({name:'x',main:localMain,reviewer:{origin:'cli',program:'claude',model:'--help'}}),/Modelo da CLI inválido no Revisor\./);
  assert.throws(()=>c.normalize({name:'x',main:{origin:'cli',program:'claude',model:'a b'}}),/Modelo da CLI inválido no Principal\./);
});
test('capture com origins.reviewer cli grava a parte CLI',()=>{
  const combo=c.capture({mainPath:'C:/m/Q.gguf',settings:{context:'8192'}},[{path:'C:/m/Q.gguf',engine:'llamacpp'}],{},{},'cpu','b1','N','',undefined,{},undefined,{reviewer:{origin:'cli',program:'agy',model:'m1'}});
  assert.deepEqual(combo.reviewer,{origin:'cli',program:'agy',model:'m1'});
  const m=c.capture({settings:{}},[],{},{},'cpu','b1','N','',undefined,{},undefined,{main:{origin:'cli',program:'codex',model:''}});
  assert.deepEqual(m.main,{origin:'cli',program:'codex',model:''});
});
test('import de arquivo com Decisor por CLI preserva os campos',()=>{
  const text=JSON.stringify({formato:c.FORMAT,versao:c.VERSION,combinacoes:[{name:'d',main:localMain,decider:{origin:'cli',program:'opencode',model:'anthropic/claude'}}]});
  const r=c.fromFile(text);
  assert.deepEqual(r.errors,[]);
  assert.deepEqual(r.combos[0].decider,{origin:'cli',program:'opencode',model:'anthropic/claude'});
  const cm=c.normalize({name:'y',main:{origin:'cli',program:'claude',model:''}});
  assert.equal(c.localizeCombo(cm,()=>null).combo,cm);
  assert.deepEqual(JSON.parse(c.toFile([cm])).combinacoes[0].main,{origin:'cli',program:'claude',model:''});
});

const withIp=()=>({name:'Rede',main:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},settings:{}},
  decider:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},options:{device:'cpu',context:'4096',host:'10.0.0.7'}},
  reviewer:{model:{file:'Kev-4B.gguf',engine:'llamacpp'},options:{device:'',context:'8192',host:'10.0.0.7',fit:'on'}}});
test('exportar não leva o endereço de rede do Decisor nem do Revisor, e não mexe na combinação salva',()=>{
  const saved=c.normalize(withIp()),text=c.toFile([saved]);
  assert.ok(!/10\.0\.0\.7|"host"/.test(text));
  assert.deepEqual(JSON.parse(text).combinacoes[0].reviewer.options,{device:'',context:'8192',fit:'on'});
  assert.equal(saved.decider.options.host,'10.0.0.7');assert.equal(saved.reviewer.options.host,'10.0.0.7');
});
test('importar arquivo antigo com IP ignora o endereço; os papéis voltam a 127.0.0.1',()=>{
  const r=c.fromFile(JSON.stringify({formato:c.FORMAT,versao:1,combinacoes:[withIp()]}));
  assert.deepEqual(r.errors,[]);
  const [combo]=r.combos;
  assert.equal(combo.decider.options.host,undefined);assert.equal(combo.reviewer.options.host,undefined);
  assert.equal(combo.reviewer.options.fit,'on');
  assert.equal(require('../build/app/decider').validateOptions(combo.decider.options).host,'127.0.0.1');
  assert.equal(require('../build/app/reviewer').validateOptions(combo.reviewer.options).host,'127.0.0.1');
});
test('aplicar combinação salva nesta máquina mantém o endereço de rede dos papéis',()=>{
  const p=c.planApply(c.normalize(withIp()),{models,families:[],currentFamily:'vulkan',existingProfile:()=>undefined});
  assert.equal(p.ok,true);
  for(const role of ['decider','reviewer'])assert.equal(p.steps.find(s=>s.role===role).options.host,'10.0.0.7',role);
});
test('exportSet: exporta as válidas e diz o nome e o motivo das recusadas',()=>{
  const bad={...withIp(),name:'Medição ruim',measurements:[{source:'manual',generationTps:-1}]};
  const r=c.exportSet([withIp(),bad,{name:'Sem principal'},{}]);
  assert.deepEqual(r.combos.map(x=>x.name),['Rede']);
  assert.equal(r.errors.length,3);
  assert.match(r.errors[0],/^Medição ruim: .*tok\/s/);assert.match(r.errors[1],/^Sem principal: .*Principal/);assert.match(r.errors[2],/^\(sem nome\): /);
});
