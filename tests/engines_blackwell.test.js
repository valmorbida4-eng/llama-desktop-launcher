'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const engines=require('../build/app/engines.js');
const params=require('../build/app/params.js');
const core=require('../build/app/core.js');

function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),'blackwell-'));}
function touch(file){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'x');}

test('catálogo traz Basalt e NInfer só no Windows e no Linux',()=>{
  for(const id of ['basalt','ninfer']){
    const win=engines.engineCatalog('win32').find(e=>e.id===id),mac=engines.engineCatalog('darwin').find(e=>e.id===id);
    assert.ok(win,id);assert.equal(win.supported,true);assert.equal(win.chatPage,true);assert.equal(win.mode,'folder');
    assert.equal(engines.engineCatalog('linux').find(e=>e.id===id).supported,true);
    assert.equal(mac.supported,false);assert.match(mac.unsupportedReason,/Blackwell/);
    assert.deepEqual(win.features,{chat:false,cli:false,bench:false,tuning:false});
  }
  assert.equal(engines.engineInfo('basalt','win32').tools,true);
  assert.equal(engines.engineInfo('ninfer','win32').tools,false);
  assert.ok(engines.ENGINE_IDS.includes('basalt')&&engines.ENGINE_IDS.includes('ninfer'));
});

test('acha o executável do Basalt e do NInfer na pasta escolhida',()=>{
  const b=tmp();assert.equal(engines.detectBasalt(b,'win32'),null);
  touch(path.join(b,'bin','basalt.exe'));
  assert.equal(engines.detectBasalt(b,'win32').exe,path.join(b,'bin','basalt.exe'));
  assert.equal(engines.detectBasalt(b,'linux'),null);
  const n=tmp();assert.equal(engines.detectNinfer(n,'linux'),null);
  touch(path.join(n,'build','apps','ninfer-serve'));
  assert.equal(engines.detectNinfer(n,'linux').exe,path.join(n,'build','apps','ninfer-serve'));
  const w=tmp();touch(path.join(w,'build-win','apps','Release','ninfer-serve.exe'));
  assert.equal(engines.detectNinfer(w,'win32').exe,path.join(w,'build-win','apps','Release','ninfer-serve.exe'));
  assert.equal(engines.detectBasalt('','win32'),null);assert.equal(engines.detectNinfer('','win32'),null);
});

test('as pastas de modelos listam arquivos .basalt e .ninfer',()=>{
  const root=tmp();
  touch(path.join(root,'q','Qwen4-35B-A3B-NVFP4.basalt'));
  touch(path.join(root,'n','qwen3_8_27b_nvfp4.ninfer'));
  touch(path.join(root,'g','modelo.gguf'));
  const found=core.walkModels([root]);
  assert.deepEqual(found.basalt.map(m=>m.name),['Qwen4-35B-A3B-NVFP4.basalt']);
  assert.deepEqual(found.ninfer.map(m=>m.name),['qwen3_8_27b_nvfp4.ninfer']);
  assert.equal(found.gguf.length,1);
});

test('comando do Basalt: nome modelo-local, saúde 503 ao carregar e chave por arquivo',()=>{
  const dir=tmp();touch(path.join(dir,'bin','basalt.exe'));
  const model={engine:'basalt',path:'C:/m/q.basalt',name:'q.basalt'};
  const c=engines.serverCommand(model,{context:'131072',basaltKv:'int8',basaltDrafter:'mtp',basaltSpec:'4'},
    {host:'0.0.0.0',port:8090,parallel:2,key:'segredo-que-nao-pode-aparecer-0123456789',keyFile:'C:/u/server-api-key.txt',platform:'win32',basaltDir:dir});
  assert.equal(c.file,path.join(dir,'bin','basalt.exe'));
  const a=c.args;
  assert.deepEqual(a.slice(0,2),['serve','C:/m/q.basalt']);
  const pair=f=>a[a.indexOf(f)+1];
  assert.equal(pair('--alias'),'modelo-local');assert.equal(pair('--host'),'0.0.0.0');assert.equal(pair('--port'),'8090');
  assert.equal(pair('--health-loading'),'503');assert.equal(pair('--max-running'),'2');assert.equal(pair('--max-context'),'131072');
  assert.equal(pair('--kv'),'int8');assert.equal(pair('--drafter'),'mtp');assert.equal(pair('--spec'),'4');
  assert.equal(pair('--api-key-file'),'C:/u/server-api-key.txt');
  assert.ok(!a.join(' ').includes('segredo'));
  assert.equal(c.parallel,2);
  const local=engines.serverCommand(model,{},{host:'127.0.0.1',port:8090,parallel:1,platform:'win32',basaltDir:dir}).args;
  assert.ok(!local.includes('--api-key-file')&&!local.includes('--max-context')&&!local.includes('--kv'));
  assert.throws(()=>engines.serverCommand(model,{},{host:'0.0.0.0',port:8090,parallel:1,key:'k'.repeat(40),platform:'win32',basaltDir:dir}),/arquivo da chave/);
  assert.throws(()=>engines.serverCommand(model,{},{host:'127.0.0.1',port:8090,parallel:1,platform:'win32',basaltDir:tmp()}),/pasta do Basalt/);
});

test('comando do NInfer: model-id modelo-local, sessões e chave por arquivo',()=>{
  const dir=tmp();touch(path.join(dir,'build','apps','ninfer-serve'));
  const model={engine:'ninfer',path:'/m/q.ninfer',name:'q.ninfer'};
  const c=engines.serverCommand(model,{context:'32768',ninferKv:'fp8',ninferSpec:'mtp',ninferDraftTokens:'3',ninferReserve:'6GiB'},
    {host:'127.0.0.1',port:8091,parallel:3,key:'k'.repeat(40),keyFile:'/u/key.txt',platform:'linux',ninferDir:dir});
  const a=c.args,pair=f=>a[a.indexOf(f)+1];
  assert.equal(a[0],'/m/q.ninfer');
  assert.equal(pair('--model-id'),'modelo-local');assert.equal(pair('--max-concurrency'),'3');assert.equal(pair('--max-context'),'32768');
  assert.equal(pair('--kv-dtype'),'fp8');assert.equal(pair('--spec'),'mtp');assert.equal(pair('--draft-tokens'),'3');assert.equal(pair('--desktop-reserve'),'6GiB');
  assert.equal(pair('--api-key-file'),'/u/key.txt');
  const plain=engines.serverCommand(model,{ninferSpec:'none'},{host:'127.0.0.1',port:8091,parallel:1,platform:'linux',ninferDir:dir}).args;
  assert.ok(!plain.includes('--spec')&&!plain.includes('--draft-tokens'));
});

test('opções do Basalt e do NInfer recusam valores fora da lista',()=>{
  assert.throws(()=>params.validateParams({basaltKv:'q4'},{engine:'basalt'}),/Cache KV/);
  assert.throws(()=>params.validateParams({ninferKv:'int4'},{engine:'ninfer'}),/Cache KV/);
  assert.throws(()=>params.validateParams({ninferReserve:'6 GB; rm'},{engine:'ninfer'}),/Reserva/);
  assert.ok(params.validateParams({basaltKv:'nvfp4',basaltSpec:'0',context:'1048576'},{engine:'basalt'}));
  assert.ok(params.validateParams({ninferKv:'bf16',ninferReserve:'512MiB'},{engine:'ninfer'}));
});

// v0.44.1: a v0.44.0 saiu com o catálogo sem ligação com a tela e o início do servidor.
test('Basalt e NInfer têm seletor de pasta, modelos na lista e pasta e chave passadas ao iniciar',()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
  const main=read('src/main.ts'),html=read('src/index.html'),renderer=read('src/renderer.ts');
  for(const id of ['basalt','ninfer']){
    for(const part of ['badge','hint','detail','link'])assert.ok(html.includes(`id="${id}-${part}"`),`${id}-${part}`);
    assert.ok(html.includes(`id="select-${id}"`));
    assert.ok(main.includes(`configuration.${id}Dir=dir`));
    assert.ok(main.includes(`found.${id}:[]`));
    assert.ok(main.includes(`${id}Dir:configuration.${id}Dir`));
  }
  assert.match(main,/keyFile:key\?apiKeyPath\(\):null/);
  assert.match(renderer,/for\(const id of \['basalt','ninfer'\]/);
});

test('perfil padrão, tipo do perfil e transferência conhecem Basalt e NInfer',()=>{
  const profiles=require('../build/app/profiles.js'),transfer=require('../build/app/profile_transfer.js'),info=require('../build/app/model_info.js');
  for(const engine of ['basalt','ninfer']){
    const d=profiles.defaultsFor(engine);assert.equal(d.context,'32768');
    assert.ok(params.validateParams(d,{engine}));
    assert.equal(info.modelInfo({engine,path:'/m/x.'+engine}).error,undefined);
    const text=transfer.toFile({store:{['/m/x.'+engine]:{[engine]:d}},models:[],machine:{},sessions:1,strataConfig:()=>null,exportedAt:'2026-12-22'});
    assert.equal(transfer.fromFile(text).perfis[0].modelo.engine,engine);
  }
});
