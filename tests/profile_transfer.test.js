'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const t=require('../build/app/profile_transfer');
const c=require('../build/app/combinations');

const GIB=2**30;
const models=[
  {path:'/m/Qwen4.gguf',engine:'llamacpp',sizeBytes:1000},
  {path:'/m/Qwen4-copia.gguf',engine:'llamacpp',sizeBytes:1000},
  {path:'/m/qwen4-lora.gguf',engine:'llamacpp',sizeBytes:50},
  {path:'/s/strata-teste.json',engine:'strata',sizeBytes:0},
  {path:'/v/Modelo-HF',engine:'vllm',sizeBytes:0}
];
const machine={platform:'linux',cpu:'CPU X',ramBytes:64*GIB,gpu:'GPU Y',vramBytes:24*GIB};

test('portableArgs: remove chaves e reduz caminhos ao nome do arquivo',()=>{
  const r=t.portableArgs('--lora /home/u/m/qwen4-lora.gguf -ub 768 --api-key abc');
  assert.equal(r.args,'--lora qwen4-lora.gguf -ub 768');assert.deepEqual(r.files,['qwen4-lora.gguf']);
  assert.equal(t.portableArgs('--lora "C:\\Meus Modelos\\lora nova.gguf" -t 4').args,'--lora "lora nova.gguf" -t 4');
  const eq=t.portableArgs('--grammar-file=C:\\a\\b.gbnf --hf-token=zzz --api-key-file /k.txt');
  assert.equal(eq.args,'--grammar-file=b.gbnf');assert.deepEqual(eq.files,['b.gbnf']);
});
test('resolveArgs: troca o nome pelo caminho, acusa ausentes e não toca em números',()=>{
  const find=n=>n==='qwen4-lora.gguf'?'/m/qwen4-lora.gguf':null;
  const r=t.resolveArgs('--lora qwen4-lora.gguf --grammar-file=g.gbnf --moe-cache-cpu-share 0.95 -ub 768',find);
  assert.equal(r.args,'--lora /m/qwen4-lora.gguf --grammar-file=g.gbnf --moe-cache-cpu-share 0.95 -ub 768');
  assert.deepEqual(r.missing,['g.gbnf']);
});
test('portableEnv: sem segredos e com caminhos reduzidos',()=>{
  assert.equal(t.portableEnv('LLAMA_X=1;HF_TOKEN=abc;GGML_DIR=C:\\a\\b.bin;MY_SECRET=2'),'LLAMA_X=1;GGML_DIR=b.bin');
});

const store={
  '/m/Qwen4.gguf':{vulkan:{version:2,context:'8192',draftModel:'/m/qwen4-lora.gguf',extraArgs:'--lora /x/qwen4-lora.gguf --api-key k',extraEnv:'LLAMA_A=1;HF_TOKEN=abc'},cuda:{version:2,context:'4096'}},
  '/s/strata-teste.json':{strata:{version:2}},
  '/v/Modelo-HF':{vllm:{version:2,context:'2048'}}
};
const strataCfg=p=>p==='/s/strata-teste.json'?{model_name:'M',arch:'a1',parallel:2,exe:'/opt/py/python',args:['--model','/mod/x.gguf','--max-context','8192','--api-key','k'],cwd:'/opt',tokenizer:'/t.json',lib_dirs:['/l'],log:'/log.txt'}:null;
const exportText=()=>t.toFile({store,models,machine,sessions:2,strataConfig:strataCfg,exportedAt:'2026-01-01T00:00:00Z'});

test('toFile/fromFile: ida e volta',()=>{
  const text=exportText();
  assert.ok(!/HF_TOKEN|"version"|\/opt|tokenizer|lib_dirs|log\.txt|\/x\//.test(text.replace(/"versao"/,'')));
  const j=JSON.parse(text);
  assert.equal(j.formato,'llama-launcher-perfis');assert.equal(j.versao,1);assert.equal(j.origem.sessoes,2);
  const r=t.fromFile(text);
  assert.deepEqual(r.errors,[]);assert.equal(r.perfis.length,4);
  const q=r.perfis.filter(p=>p.modelo.file==='Qwen4.gguf');
  assert.deepEqual(q.map(p=>p.motor).sort(),['cuda','vulkan']);
  const v=q.find(p=>p.motor==='vulkan');
  assert.equal(v.modelo.sizeBytes,1000);assert.equal(v.modelo.engine,'llamacpp');
  assert.equal(v.ajustes.draftModel,'qwen4-lora.gguf');assert.equal(v.ajustes.extraArgs,'--lora qwen4-lora.gguf');
  assert.equal(v.ajustes.extraEnv,'LLAMA_A=1');assert.equal(v.ajustes.version,undefined);assert.deepEqual(v.arquivos,['qwen4-lora.gguf']);
  const s=r.perfis.find(p=>p.modelo.engine==='strata');
  assert.deepEqual(s.strata,{model_name:'M',arch:'a1',parallel:2,exe:'python',args:['--model','x.gguf','--max-context','8192']});
  assert.equal(r.perfis.find(p=>p.motor==='vllm').modelo.engine,'vllm');
});
test('toFile: modelo fora do scan leva só o nome',()=>{
  const text=t.toFile({store:{'/z/Sumido.gguf':{cpu:{version:2}}},models:[],machine,sessions:1,strataConfig:()=>null,exportedAt:'x'});
  assert.deepEqual(JSON.parse(text).perfis[0].modelo,{file:'Sumido.gguf',engine:'llamacpp'});
});
test('fromFile: formato errado lança; entradas inválidas vão para errors',()=>{
  assert.throws(()=>t.fromFile('{"formato":"outro"}'),/formato desconhecido/);
  assert.throws(()=>t.fromFile('nao json'),/formato desconhecido/);
  const ok={modelo:{file:'a.gguf',engine:'llamacpp'},motor:'cuda',ajustes:{context:'1'}};
  const text=`{"formato":"llama-launcher-perfis","versao":1,"perfis":[${JSON.stringify(ok)},
    {"modelo":{"file":"x/b.gguf","engine":"llamacpp"},"motor":"cuda","ajustes":{}},
    {"modelo":{"file":"c.gguf","engine":"llamacpp"},"motor":"cu da","ajustes":{}},
    {"modelo":{"file":"d.gguf","engine":"llamacpp"},"motor":"cuda","ajustes":{"__proto__":{"x":1}}},
    {"modelo":{"file":"e.gguf","engine":"llamacpp"},"motor":"cuda","ajustes":[]}]}`;
  const r=t.fromFile(text);
  assert.equal(r.perfis.length,1);assert.equal(r.errors.length,4);assert.equal(({}).x,undefined);
});

const ctxBase=()=>({models,existing:()=>null,findFile:n=>models.find(m=>m.path.endsWith('/'+n))?.path||null,machine:{vramBytes:24*GIB,ramBytes:64*GIB,gpu:'GPU Y'},sessions:2});
test('planImport: hardlinks com o mesmo tamanho casam cada um com o seu nome',()=>{
  const read={origem:null,errors:[],perfis:[
    {modelo:{file:'Qwen4.gguf',sizeBytes:1000,engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]},
    {modelo:{file:'Qwen4-copia.gguf',sizeBytes:1000,engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]}]};
  const p=t.planImport(read,ctxBase());
  assert.deepEqual(p.rows.map(r=>r.modelPath),['/m/Qwen4.gguf','/m/Qwen4-copia.gguf']);assert.deepEqual(p.warnings,[]);
});
test('planImport: ausente, duplicado, substitui, LoRA ausente',()=>{
  const dup=[...models,{path:'/o/Qwen4.gguf',engine:'llamacpp',sizeBytes:7}];
  const read={origem:null,errors:[],perfis:[
    {modelo:{file:'Nada.gguf',engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]},
    {modelo:{file:'Qwen4.gguf',engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]},
    {modelo:{file:'qwen4-lora.gguf',sizeBytes:50,engine:'llamacpp'},motor:'cuda',ajustes:{extraArgs:'--lora qwen4-lora.gguf --grammar-file g.gbnf',draftModel:'rasc.gguf'},arquivos:[]}]};
  const ctx={...ctxBase(),models:dup,existing:(mp,k)=>mp==='/m/qwen4-lora.gguf'&&k==='cuda'?{context:'1'}:null};
  const p=t.planImport(read,ctx);
  assert.equal(p.rows[0].problem,'modelo não encontrado aqui');assert.equal(p.rows[0].modelPath,null);
  assert.equal(p.rows[1].problem,'mais de um modelo com esse nome');
  assert.equal(p.rows[2].problem,'');assert.equal(p.rows[2].replaces,true);
  assert.deepEqual(p.rows[2].missingFiles.sort(),['g.gbnf','rasc.gguf']);
  assert.equal(p.rows[2].settings.extraArgs,'--lora /m/qwen4-lora.gguf --grammar-file g.gbnf');
  assert.equal(p.rows[2].settings.draftModel,'rasc.gguf');
  const ok=t.planImport({origem:null,errors:[],perfis:[read.perfis[2]]},{...ctxBase(),existing:()=>null});
  assert.equal(ok.rows[0].replaces,false);
});
test('planImport: avisos de VRAM, RAM, sessões e Strata só quando diferem',()=>{
  const origem={vramBytes:24*GIB,ramBytes:64*GIB,gpu:'GPU Y',sessoes:2};
  const perfis=[{modelo:{file:'Qwen4.gguf',engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]}];
  assert.deepEqual(t.planImport({origem,errors:[],perfis},ctxBase()).warnings,[]);
  const w=t.planImport({origem,errors:[],perfis},{...ctxBase(),machine:{vramBytes:12*GIB,ramBytes:32*GIB,gpu:'Z'},sessions:1}).warnings;
  assert.equal(w.length,3);assert.match(w[0],/GPU Y com 24,0 GB de VRAM; esta máquina tem 12,0 GB/);assert.match(w[2],/Sessões = 2; aqui está em 1/);
  const s=t.planImport({origem,errors:[],perfis:[{modelo:{file:'strata-teste.json',engine:'strata'},motor:'strata',ajustes:{},arquivos:[],strata:{}}]},ctxBase());
  assert.equal(s.rows[0].strata,true);assert.deepEqual(s.warnings,[]);
  const sem=t.planImport({origem,errors:[],perfis:[{modelo:{file:'strata-sumido.json',engine:'strata'},motor:'strata',ajustes:{},arquivos:[],strata:{}}]},ctxBase());
  assert.equal(sem.warnings.length,1);assert.match(sem.warnings[0],/não vem no arquivo.*Configurações › 02/);
  assert.deepEqual(t.planImport({origem:null,errors:[],perfis},{...ctxBase(),machine:{vramBytes:1,ramBytes:1},sessions:9}).warnings,[]);
});
test('combinações: exportação mantém o LoRA e planApply o resolve',()=>{
  const combo=c.normalize({name:'x',main:{model:{file:'Qwen4.gguf',engine:'llamacpp'},settings:{extraArgs:'--lora /x/qwen4-lora.gguf -t 4'}}});
  const text=c.toFile([combo]);
  assert.equal(JSON.parse(text).combinacoes[0].main.settings.extraArgs,'--lora qwen4-lora.gguf -t 4');
  const back=c.fromFile(text).combos[0];
  const ctx={models,families:['cuda'],currentFamily:'cuda',existingProfile:()=>undefined};
  const p=c.planApply(back,ctx);
  assert.equal(p.steps[0].settings.extraArgs,'--lora /m/qwen4-lora.gguf -t 4');assert.deepEqual(p.missing,[]);
  const q=c.planApply(back,{...ctx,models:models.filter(m=>!/lora/.test(m.path))});
  assert.deepEqual(q.missing,['qwen4-lora.gguf']);assert.equal(q.ok,false);
});

// Achados do teste no PC remoto (LoRA fora das pastas, aspas, tamanho, version).
test('sameSettings: ignora version e aspas nos argumentos extras',()=>{
  assert.equal(t.sameSettings({version:2,extraArgs:'--lora "/a/x.gguf" -t 4'},{extraArgs:'--lora /a/x.gguf  -t 4'}),true);
  assert.equal(t.sameSettings({version:2},{}),true);
  assert.equal(t.sameSettings({extraArgs:'--lora /a/x.gguf'},{extraArgs:'--lora /b/x.gguf'}),false);
  assert.equal(c.planApply(c.normalize({name:'s',main:{model:{file:'strata-teste.json',engine:'strata'},settings:{}}}),
    {models,families:['cuda'],currentFamily:'cuda',existingProfile:()=>({version:2})}).conflicts.length,0);
});
test('fileFinder: pastas de modelos primeiro, depois caminhos dos perfis salvos que ainda existem',()=>{
  const paths=t.pathsInSettings([{extraArgs:'--lora "/fora/shards/qwen4-fix.gguf" --x=/g/gram.gbnf -t 4',draftModel:'/r/rasc.gguf'},{extraArgs:'--lora /sumiu/velha.gguf'},null]);
  assert.deepEqual(paths,['/r/rasc.gguf','/fora/shards/qwen4-fix.gguf','/g/gram.gbnf','/sumiu/velha.gguf']);
  const find=t.fileFinder(models,paths,p=>p!=='/sumiu/velha.gguf','linux');
  assert.equal(find('qwen4-lora.gguf'),'/m/qwen4-lora.gguf');
  assert.equal(find('qwen4-fix.gguf'),'/fora/shards/qwen4-fix.gguf');
  assert.equal(find('gram.gbnf'),'/g/gram.gbnf');
  assert.equal(find('velha.gguf'),null);
  assert.equal(find('QWEN4-FIX.gguf'),null);
  assert.equal(t.fileFinder(models,paths,()=>true,'win32')('QWEN4-FIX.gguf'),'/fora/shards/qwen4-fix.gguf');
});
test('planImport: reimportar na mesma máquina acha o LoRA fora das pastas e marca igual ao salvo',()=>{
  const saved={version:2,extraArgs:'--lora "/fora/qwen4-fix.gguf" -ub 512'};
  const read=t.fromFile(t.toFile({store:{'/m/Qwen4.gguf':{cuda:saved}},models,machine,sessions:1,strataConfig:()=>null,exportedAt:'x'}));
  const find=t.fileFinder(models,t.pathsInSettings([saved]),()=>true,'linux');
  const p=t.planImport(read,{...ctxBase(),findFile:find,existing:()=>saved});
  assert.deepEqual(p.rows[0].missingFiles,[]);assert.equal(p.rows[0].settings.extraArgs,'--lora /fora/qwen4-fix.gguf -ub 512');
  assert.equal(p.rows[0].replaces,true);assert.equal(p.rows[0].same,true);assert.equal(p.rows[0].sizeDiffers,false);
});
test('planImport: mesmo nome com tamanho diferente é sinalizado',()=>{
  const perfis=[{modelo:{file:'qwen4-lora.gguf',sizeBytes:51,engine:'llamacpp'},motor:'cuda',ajustes:{},arquivos:[]}];
  const p=t.planImport({origem:null,errors:[],perfis},ctxBase());
  assert.equal(p.rows[0].modelPath,'/m/qwen4-lora.gguf');assert.equal(p.rows[0].sizeDiffers,true);
});
test('combinações: planApply acha o LoRA fora das pastas pelo findFile',()=>{
  const back=c.fromFile(c.toFile([c.normalize({name:'x',main:{model:{file:'Qwen4.gguf',engine:'llamacpp'},settings:{extraArgs:'--lora /fora/qwen4-fix.gguf'}}})])).combos[0];
  const p=c.planApply(back,{models,families:['cuda'],currentFamily:'cuda',existingProfile:()=>undefined,findFile:n=>n==='qwen4-fix.gguf'?'/fora/qwen4-fix.gguf':null});
  assert.deepEqual(p.missing,[]);assert.equal(p.steps[0].settings.extraArgs,'--lora /fora/qwen4-fix.gguf');
});

test('diffSettings: lista só o que muda, ignora version e a forma dos argumentos extras',()=>{
  const d=t.diffSettings({version:2,context:'8192',extraArgs:'--lora "/a/x.gguf" -t 4',threads:'8'},{context:'16384',extraArgs:'--lora /a/x.gguf -t 4',batch:'512'});
  assert.deepEqual(d,[{key:'batch',from:'—',to:'512'},{key:'context',from:'8192',to:'16384'},{key:'threads',from:'8',to:'—'}]);
  assert.deepEqual(t.diffSettings({version:1,a:'1'},{a:'1'}),[]);
  assert.deepEqual(t.diffSettings({extraArgs:'-t 4'},{extraArgs:'-t 8'}),[{key:'extraArgs',from:'-t 4',to:'-t 8'}]);
});
test('planImport: linhas que substituem e diferem trazem changes',()=>{
  const r=t.planImport({origem:null,errors:[],perfis:[{modelo:{file:'Qwen4.gguf',engine:'llamacpp'},motor:'cuda',ajustes:{context:'16384'},arquivos:[]}]},{...ctxBase(),existing:()=>({version:2,context:'8192'})});
  assert.equal(r.rows[0].replaces,true);assert.deepEqual(r.rows[0].changes,[{key:'context',from:'8192',to:'16384'}]);
});
