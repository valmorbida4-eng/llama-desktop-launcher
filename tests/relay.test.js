'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const relayMod=require('../build/app/relay.js');
const network=require('../build/app/network.js');
const page=require('../build/app/chat_page.js');

// Dois modelos de mentira: "loaded" diz quem está na placa; "log" guarda a ordem do que foi pedido.
function setup(over={}){
  const loaded=new Set(over.loaded||['main']),log=[];
  const relay=relayMod.createRelay({
    target:r=>loaded.has(r)?{host:'127.0.0.1',port:over.ports?.[r]||1,key:null}:null,
    info:r=>({name:r==='main'?'Alfa':'Beta',context:4096,tools:true}),
    start:async r=>{log.push('liga '+r);if(over.start)await over.start(r);loaded.add(r);},
    stop:async r=>{log.push('para '+r);loaded.delete(r);},
    cancel:r=>{log.push('cancela '+r);over.onCancel?.();},
    keeps:over.keepsFn||(async()=>!!over.keeps),remote:r=>over.remote===r,why:over.why});
  return {relay,loaded,log};
}

test('não cabem juntos: descarrega quem sai antes de carregar quem entra, e volta do mesmo jeito',async()=>{
  const {relay,loaded,log}=setup();
  const job=relay.switchTo('reviewer');
  assert.equal(relay.status().switching.role,'reviewer');
  assert.equal(relay.target(),null,'durante a troca ninguém responde');
  await job;
  assert.deepEqual(log,['para main','liga reviewer']);
  assert.equal(relay.status().current,'reviewer');assert.deepEqual([...loaded],['reviewer']);
  await relay.switchTo('main');
  assert.deepEqual(log.slice(2),['para reviewer','liga main']);
});
test('cabem juntos: ninguém é descarregado e a volta é imediata',async()=>{
  const {relay,log}=setup({keeps:true});
  await relay.switchTo('reviewer');await relay.switchTo('main');
  assert.deepEqual(log,['liga reviewer']);assert.equal(relay.status().current,'main');
});
test('falha ao carregar: o motivo aparece e o outro modelo pode voltar',async()=>{
  const {relay,log}=setup({start:async r=>{if(r==='reviewer')throw Error('arquivo corrompido');}});
  await relay.switchTo('reviewer');
  assert.match(relay.status().error,/Revisor não carregou: arquivo corrompido/);
  assert.equal(relay.status().switching,null);assert.equal(relay.target(),null);
  await relay.switchTo('main');
  assert.equal(relay.status().error,'');assert.ok(relay.target());assert.equal(log.at(-1),'liga main');
});
test('interromper a carga cancela o início e não deixa a troca presa',async()=>{
  let fail;const {relay,log}=setup({start:()=>new Promise((_,no)=>{fail=no;}),onCancel:()=>fail(Error('Início cancelado.'))});
  const job=relay.switchTo('reviewer');await new Promise(r=>setTimeout(r,10));
  assert.equal(relay.cancel(),true);await job;
  assert.equal(relay.status().error,'Troca interrompida.');assert.ok(log.includes('cancela reviewer'));
  assert.equal(relay.cancel(),false);
});
test('interromper durante a conta de memória não espera a conta e mantém quem estava carregado',async()=>{
  const {relay,log}=setup({keepsFn:()=>new Promise(()=>{})});
  const job=relay.switchTo('reviewer');await new Promise(r=>setTimeout(r,10));relay.cancel();await job;
  assert.equal(relay.status().error,'Troca interrompida.');assert.equal(relay.status().current,'main');assert.ok(relay.target());assert.ok(!log.includes('para main'));
});
test('recusa trocar com resposta em andamento, com outra troca aberta ou função desconhecida',async()=>{
  const {relay}=setup();
  relay.track(1);assert.throws(()=>relay.switchTo('reviewer'),/ainda está respondendo/);relay.track(-1);
  assert.throws(()=>relay.switchTo('decider'),/inválida/);
  const job=relay.switchTo('reviewer');assert.throws(()=>relay.switchTo('main'),/troca em andamento/);await job;
  relay.close();assert.throws(()=>relay.switchTo('main'),/desligado/);
});
test('modelo por API não é descarregado nem ligado pelo revezamento',async()=>{
  const a=setup({remote:'main'});await a.relay.switchTo('reviewer');
  assert.deepEqual(a.log,['liga reviewer']);
  const b=setup({remote:'reviewer'});await b.relay.switchTo('reviewer');
  assert.match(b.relay.status().error,/API ou CLI/);assert.deepEqual(b.log,[]);assert.equal(b.relay.status().current,'main');
});

test('modelo parado sem pedido: o motivo vai para a conversa e some quando ele volta',async()=>{
  const {relay,loaded}=setup({why:r=>r==='main'?'Vigia: Principal parado por falta de memória.':''});
  assert.equal(relay.status().roles.main.why,'');
  loaded.delete('main');
  assert.match(relay.status().roles.main.why,/^Vigia/);assert.equal(relay.status().roles.reviewer.why,'');
});

const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
function call(port,method,path,{cookie,body,origin}={}){return new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port,method,path,headers:{host:`127.0.0.1:${port}`,...(cookie?{cookie}:{}),...(origin?{origin}:{}),...(body?{'content-type':'application/json'}:{})}},res=>{let t='';res.on('data',d=>t+=d);res.on('end',()=>resolve({status:res.statusCode,body:t}));});
  req.on('error',reject);req.end(body?JSON.stringify(body):undefined);});}

test('proxy do revezamento: um endereço só, o pedido segue quem está na vez e exige o token',async()=>{
  const engines={};for(const r of ['main','reviewer'])engines[r]=http.createServer((req,res)=>{req.resume();res.end(r);});
  const ports={main:await listen(engines.main),reviewer:await listen(engines.reviewer)};
  const {relay,loaded}=setup({ports});
  const free=http.createServer();const port=await listen(free);await new Promise(r=>free.close(r));
  const token='t'.repeat(48),cookie='llama_token='+token;
  const proxy=await network.createProxy('127.0.0.1',0,null,port,token,{chatPage:{engine:'launcher',monitor:false,relay:true},relay});
  try{
    assert.equal((await call(port,'GET','/_chat/relay')).status,403);
    assert.equal((await call(port,'POST','/_chat/relay/switch',{cookie,origin:'http://exemplo.com',body:{role:'reviewer'}})).status,403);
    const html=(await call(port,'GET','/',{cookie})).body;assert.match(html,/"relay":true/);assert.match(html,/"monitor":null/);
    assert.equal((await call(port,'POST','/v1/chat/completions',{cookie,body:{}})).body,'main');
    const moved=await call(port,'POST','/_chat/relay/switch',{cookie,body:{role:'reviewer'}});assert.equal(moved.status,202);
    for(let i=0;i<50&&relay.status().switching;i++)await new Promise(r=>setTimeout(r,10));
    assert.equal((await call(port,'POST','/v1/chat/completions',{cookie,body:{}})).body,'reviewer');
    assert.equal((await call(port,'POST','/models/unload',{cookie,body:{}})).status,403);
    // O motor cai com a vez dele: a resposta explica em vez de um 502 vazio.
    engines.reviewer.close();engines.reviewer.closeAllConnections();
    const gone=await call(port,'POST','/v1/chat/completions',{cookie,body:{}});assert.equal(gone.status,502);assert.match(gone.body,/parou de responder/);
    loaded.clear();
    const none=await call(port,'POST','/v1/chat/completions',{cookie,body:{}});assert.equal(none.status,409);assert.match(none.body,/Nenhum modelo carregado/);
    assert.equal((await call(port,'GET','/',{cookie})).status,200,'a página continua abrindo');
    assert.equal((await call(port,'POST','/_chat/relay/switch',{cookie,body:{role:'x'}})).status,409);
  }finally{proxy.close();proxy.closeAllConnections();for(const s of Object.values(engines))s.close();}
});

const script=page.chatPage('n',{relay:true,tools:true}).match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
const pick=name=>{const m=script.match(new RegExp('^function '+name+'\\([\\s\\S]*?\\}$','m'));assert.ok(m,name);return m[0];};
const fn=name=>new Function(pick(name)+';return '+name+';')();
test('veredito: vale o último; sem veredito conta como corrigir',()=>{
  const approved=fn('approved');
  assert.equal(approved('Tudo certo.\nVEREDITO: APROVADO'),true);
  assert.equal(approved('**VEREDITO:** **APROVADO**'),true);
  assert.equal(approved('Não use VEREDITO: APROVADO aqui.\nVEREDITO: CORRIGIR'),false);
  assert.equal(approved('Está bom.'),false);
});
test('botão de passagem: revisar a resposta do Principal, corrigir depois da revisão',()=>{
  const next=fn('nextHandoff'),u={role:'user',content:'oi'},main={role:'assistant',content:'a',by:{role:'main'}},rev={role:'assistant',content:'r',by:{role:'reviewer'}};
  assert.equal(next([]),'');assert.equal(next([u]),'');assert.equal(next([u,main]),'review');
  assert.equal(next([u,main,{role:'user',handoff:'review',content:'x'},rev]),'fix');
  assert.equal(next([u,rev]),'','resposta comum do Revisor não é revisão');
  assert.equal(next([u,{...main,error:'x',content:''}]),'');
});
test('imagem vira aviso em texto para o modelo que não a lê',()=>{
  const out=fn('withoutImages')({role:'user',content:'Veja',files:[{kind:'image',name:'foto.png'},{kind:'text',name:'a.txt',text:'t'}]});
  assert.match(out.content,/^Veja\n\n\[Imagem anexada.*foto\.png\]$/);assert.deepEqual(out.files.map(f=>f.name),['a.txt']);
});
test('sem revezamento a página não mostra a barra nem muda de comportamento',()=>{
  const html=page.chatPage('n',{model:'x'});assert.match(html,/"relay":false/);assert.match(html,/id="relay"[^>]* hidden/);
});
