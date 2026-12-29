'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createModelCatalog}=require('../build/app/model_catalog');
const modelInfo=require('../build/app/model_info');
const {scan}=require('../build/app/model_scan');

function gguf(arch) {
  const str=s=>{const b=Buffer.from(s),n=Buffer.alloc(8);n.writeBigUInt64LE(BigInt(b.length));return Buffer.concat([n,b]);};
  const head=Buffer.alloc(24);head.write('GGUF','latin1');head.writeUInt32LE(3,4);head.writeBigUInt64LE(1n,16);
  const type=Buffer.alloc(4);type.writeUInt32LE(8);
  return Buffer.concat([head,str('general.architecture'),type,str(arch)]);
}
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalogo-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
const found=names=>({found:{gguf:names.map(name=>({path:'/m/'+name,name})),hf:[],basalt:[],ninfer:[]},entries:[]});
const names=c=>c.current()?.gguf.map(m=>m.name);

test('o worker lê as pastas e guarda os cabeçalhos em disco; erro de leitura não é guardado',async t=>{
  const dir=temp(t),cacheFile=path.join(dir,'dados','cache.json'),roots=[path.join(dir,'modelos')];fs.mkdirSync(roots[0]);
  fs.writeFileSync(path.join(roots[0],'a.gguf'),gguf('llama'));fs.writeFileSync(path.join(roots[0],'b.gguf'),'quebrado');
  const c=createModelCatalog({options:()=>({roots,hf:false,cacheFile,version:'1'}),onLate(){},direct(){throw Error('devia usar o worker');}});
  assert.equal(c.current(),null);assert.equal(await c.refresh(20000),true);
  assert.deepEqual(c.current().gguf.map(m=>[m.name,m.architecture]),[['a.gguf','llama'],['b.gguf','']]);
  const saved=JSON.parse(fs.readFileSync(cacheFile,'utf8'));
  assert.deepEqual(saved.entries.map(([f])=>path.basename(f)),['a.gguf']);
  assert.deepEqual(fs.readdirSync(path.dirname(cacheFile)),['cache.json'],'sem temporário esquecido');
});
test('o que está em disco é usado sem reler; arquivo trocado ou outra versão relê',t=>{
  const dir=temp(t),cacheFile=path.join(dir,'cache.json'),file=path.join(dir,'x.gguf');fs.writeFileSync(file,gguf('llama'));
  const run=version=>scan({roots:[dir],hf:false,cacheFile,version}).found.gguf[0].architecture;
  assert.equal(run('1'),'llama');
  const data=JSON.parse(fs.readFileSync(cacheFile,'utf8'));data.entries[0][1].info.architecture='do-disco';fs.writeFileSync(cacheFile,JSON.stringify(data));
  assert.equal(run('1'),'do-disco');
  fs.writeFileSync(file,gguf('qwen4moe'));assert.equal(run('1'),'qwen4moe');
  fs.writeFileSync(cacheFile,'{quebrado');assert.equal(run('1'),'qwen4moe');
  fs.writeFileSync(cacheFile,JSON.stringify({version:'1',entries:[null,['x'],[file,{stamp:'1',info:null}]]}));assert.equal(run('2'),'qwen4moe');
  assert.equal(JSON.parse(fs.readFileSync(cacheFile,'utf8')).version,'2');
});
test('mais de 200 modelos não são relidos a cada atualização',t=>{
  const dir=temp(t),files=Array.from({length:230},(_,i)=>path.join(dir,`m${i}.gguf`));for(const f of files)fs.writeFileSync(f,gguf('llama'));
  for(const f of files)modelInfo.modelInfo({path:f,engine:'llamacpp'});
  const open=t.mock.method(fs,'openSync');
  for(const f of files)assert.equal(modelInfo.modelInfo({path:f,engine:'llamacpp'}).architecture,'llama');
  assert.equal(open.mock.callCount(),0);
});
test('disco lento: devolve no prazo e avisa a tela só quando a lista mudar',async()=>{
  let finish,late=0;const c=createModelCatalog({options:()=>({roots:['/m'],hf:false}),onLate:()=>late++,run:()=>new Promise(r=>{finish=r;})});
  assert.equal(await c.refresh(20),false);assert.equal(c.current(),null);
  finish(found(['a']));await new Promise(r=>setTimeout(r,20));assert.deepEqual(names(c),['a']);assert.equal(late,1);
  assert.equal(await c.refresh(20),false);assert.deepEqual(names(c),['a'],'a lista anterior continua valendo');
  finish(found(['a']));await new Promise(r=>setTimeout(r,20));assert.equal(late,1,'sem mudança não atualiza de novo');
});
test('pedidos juntos fazem uma leitura só; pasta trocada não mostra a lista antiga',async()=>{
  let roots=['/a'],runs=0;const waiting=[];const c=createModelCatalog({options:()=>({roots,hf:false}),onLate(){},run:o=>{runs++;return new Promise(r=>waiting.push(()=>r(found([o.roots[0]]))));}});
  const both=[c.refresh(5000),c.refresh(5000)];await new Promise(r=>setImmediate(r));assert.equal(runs,1);waiting[0]();await Promise.all(both);assert.deepEqual(names(c),['/a']);
  const old=c.refresh(5000);await new Promise(r=>setImmediate(r));roots=['/b'];assert.equal(c.current(),null);
  const next=c.refresh(5000);await new Promise(r=>setImmediate(r));waiting[2]();await next;waiting[1]();await old;assert.deepEqual(names(c),['/b']);
});
test('sem worker, lê direto',async()=>{
  const c=createModelCatalog({options:()=>({roots:['/m'],hf:false}),onLate(){},run:()=>Promise.reject(Error('sem worker')),direct:()=>found(['d'])});
  assert.equal(await c.refresh(5000),true);assert.deepEqual(names(c),['d']);
});
test('ready espera a primeira leitura, segue a troca de pasta e repassa a falha',async()=>{
  let roots=['/a'],runs=0;const waiting=[];const c=createModelCatalog({options:()=>({roots,hf:false}),onLate(){},run:o=>{runs++;return new Promise(r=>waiting.push(()=>r(found([o.roots[0]]))));},direct(){throw Error('não devia ler na hora');}});
  let done=false;const wait=c.ready().then(()=>{done=true;});await new Promise(r=>setImmediate(r));assert.equal(done,false);
  roots=['/b'];waiting[0]();await new Promise(r=>setTimeout(r,10));assert.equal(done,false);waiting[1]();await wait;assert.deepEqual(names(c),['/b']);
  await c.ready();assert.equal(runs,2,'com a lista pronta não lê de novo');
  const bad=createModelCatalog({options:()=>({roots:['/x'],hf:false}),onLate(){},run:()=>Promise.reject(Error('w')),direct(){throw Error('disco');}});
  await assert.rejects(bad.ready(),/disco/);
});
