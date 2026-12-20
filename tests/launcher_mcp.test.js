'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {createLauncherMcp}=require('../build/app/launcher_mcp.js');

const DECLINED='O usuário recusou esta ação. Não tente de novo; siga sem ela ou pergunte ao usuário.';
const NO_ELICIT='Gravações pedem aprovação. Mude o modo para Automático em Configurações ou use a página do launcher.';

function fakes(over={}){
  const calls=[];
  const web={config:()=>({enabled:true}),search:async q=>({text:'resultados de '+q}),read:async u=>({text:'página '+u})};
  const browser={config:o=>({enabled:true,allowed:o==='local'}),act:async i=>{calls.push(i);return {text:'navegador '+i.tool,step:'ok'};}};
  let approved=false;
  const folders={config:o=>({enabled:true,allowed:true}),act:async i=>{calls.push(i);
    if(i.tool==='file_write'&&!(i.aprovado==='ap1')){const e=Error('Aprovação necessária.');e.status=428;e.aprovacao={id:'ap1',descricao:'Gravar Docs/a.md (3 caracteres)',aviso:'',previa:'abc'};throw e;}
    if(i.tool==='file_read'&&i.args.path==='erro'){throw Error('Docs/erro não existe.');}
    return {text:'pastas '+i.tool,step:'ok'};}};
  return {web,browser,folders,calls,...over};
}
async function start(opts={},origem='local'){
  const f=fakes(opts.fakes);
  const mcp=createLauncherMcp({web:f.web,browser:f.browser,folders:f.folders,version:'9.9.9',approvalTimeoutMs:opts.timeout||300000});
  const server=http.createServer((req,res)=>mcp.handle(req,res,origem));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const port=server.address().port;
  function send(body,session,method='POST',onData){
    return new Promise((ok,fail)=>{
      const req=http.request({host:'127.0.0.1',port,method,path:'/_launcher/mcp',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...(session?{'mcp-session-id':session}:{})}},res=>{
        let b='';res.setEncoding('utf8');res.on('data',d=>{b+=d;if(onData)onData(b);});res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:b}));});
      req.on('error',fail);req.end(body===undefined?undefined:JSON.stringify(body));
    });
  }
  async function init(caps={}){
    const r=await send({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:caps,clientInfo:{name:'t',version:'1'}}});
    return {r,session:r.headers['mcp-session-id']};
  }
  return {mcp,server,send,init,f,close:()=>server.close()};
}
const events=b=>b.split('\n\n').filter(Boolean).map(e=>JSON.parse(e.split('\n').find(l=>l.startsWith('data: ')).slice(6)));

test('initialize negocia a versão e abre a sessão',async()=>{
  const t=await start();
  try{
    const {r,session}=await t.init();
    assert.equal(r.status,200);assert.ok(session);
    const j=JSON.parse(r.body);
    assert.equal(j.result.protocolVersion,'2025-06-18');
    assert.deepEqual(j.result.serverInfo,{name:'llama-desktop-launcher',version:'9.9.9'});
    assert.ok(j.result.capabilities.tools);
    const odd=await t.send({jsonrpc:'2.0',id:2,method:'initialize',params:{protocolVersion:'1999-01-01',capabilities:{}}});
    assert.equal(JSON.parse(odd.body).result.protocolVersion,'2025-06-18');
    assert.equal((await t.send({jsonrpc:'2.0',id:3,method:'ping'},session)).status,200);
    assert.deepEqual(JSON.parse((await t.send({jsonrpc:'2.0',id:3,method:'ping'},session)).body).result,{});
  }finally{t.close();}
});

test('tools/list mostra só o que está ligado para a origem',async()=>{
  const t=await start();
  try{
    const {session}=await t.init();
    const names=JSON.parse((await t.send({jsonrpc:'2.0',id:2,method:'tools/list'},session)).body).result.tools.map(x=>x.name);
    assert.ok(names.includes('web_search')&&names.includes('browser_open')&&names.includes('file_write'));
    assert.ok(JSON.parse((await t.send({jsonrpc:'2.0',id:2,method:'tools/list'},session)).body).result.tools[0].inputSchema);
  }finally{t.close();}
  const rede=await start({},'rede');
  try{
    const {session}=await rede.init();
    const names=JSON.parse((await rede.send({jsonrpc:'2.0',id:2,method:'tools/list'},session)).body).result.tools.map(x=>x.name);
    assert.ok(!names.some(n=>n.startsWith('browser_')),'navegador sem a opção de rede não aparece');
    assert.ok(names.includes('file_read'));
  }finally{rede.close();}
  const off=await start({fakes:{web:{config:()=>({enabled:false})},browser:{config:()=>({enabled:false,allowed:false})},folders:{config:()=>({enabled:true,allowed:false})}}});
  try{
    const {session}=await off.init();
    assert.deepEqual(JSON.parse((await off.send({jsonrpc:'2.0',id:2,method:'tools/list'},session)).body).result.tools,[]);
    const r=JSON.parse((await off.send({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'file_read',arguments:{path:'x'}}},session)).body).result;
    assert.equal(r.isError,true);assert.equal(r.content[0].text,'Ferramenta indisponível: file_read.');
  }finally{off.close();}
});

test('tools/call chama as mesmas funções da página',async()=>{
  const t=await start();
  try{
    const {session}=await t.init();
    const call=async(name,args)=>JSON.parse((await t.send({jsonrpc:'2.0',id:9,method:'tools/call',params:{name,arguments:args}},session)).body).result;
    assert.deepEqual(await call('web_search',{query:'llama'}),{content:[{type:'text',text:'resultados de llama'}],isError:false});
    assert.equal((await call('open_page',{url:'https://x.y'})).content[0].text,'página https://x.y');
    assert.equal((await call('file_read',{path:'Docs/a.md'})).content[0].text,'pastas file_read');
    const sent=t.f.calls.find(c=>c.tool==='file_read');
    assert.equal(sent.conversa,session);assert.equal(sent.modo,undefined);assert.equal(sent.trabalho,undefined);
    const err=await call('file_read',{path:'erro'});
    assert.equal(err.isError,true);assert.equal(err.content[0].text,'Docs/erro não existe.');
    assert.equal((await call('nada',{})).content[0].text,'Ferramenta indisponível: nada.');
  }finally{t.close();}
});

test('gravação no modo Aprovar pede a confirmação do launcher por elicitação',async()=>{
  for(const action of ['accept','decline']){
    const t=await start();
    try{
      const {session}=await t.init({elicitation:{}});
      let answered=false;
      const r=await t.send({jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'file_write',arguments:{path:'Docs/a.md',content:'abc'}}},session,'POST',b=>{
        if(answered||!b.includes('elicitation/create'))return;answered=true;
        const ev=events(b)[0];
        assert.equal(ev.method,'elicitation/create');assert.match(ev.params.message,/Gravar Docs\/a\.md/);assert.match(ev.params.message,/abc/);
        assert.deepEqual(ev.params.requestedSchema,{type:'object',properties:{}});
        t.send({jsonrpc:'2.0',id:ev.id,result:{action}},session).then(x=>assert.equal(x.status,202));
      });
      assert.match(r.headers['content-type'],/text\/event-stream/);
      const final=events(r.body).find(e=>e.id===5).result;
      if(action==='accept'){assert.equal(final.isError,false);assert.equal(final.content[0].text,'pastas file_write');assert.equal(t.f.calls.at(-1).aprovado,'ap1');}
      else{assert.equal(final.content[0].text,DECLINED);assert.equal(t.f.calls.filter(c=>c.tool==='file_write').length,1);}
    }finally{t.close();}
  }
});

test('sem elicitação, a gravação no modo Aprovar é recusada com a frase do launcher',async()=>{
  const t=await start();
  try{
    const {session}=await t.init({});
    const r=JSON.parse((await t.send({jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'file_write',arguments:{path:'Docs/a.md',content:'abc'}}},session)).body).result;
    assert.equal(r.isError,true);assert.equal(r.content[0].text,NO_ELICIT);
  }finally{t.close();}
});

test('aprovação sem resposta expira',async()=>{
  const t=await start({timeout:150});
  try{
    const {session}=await t.init({elicitation:{}});
    const r=await t.send({jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'file_write',arguments:{path:'Docs/a.md',content:'abc'}}},session);
    const final=events(r.body).find(e=>e.id===5).result;
    assert.equal(final.isError,true);assert.equal(final.content[0].text,'A aprovação expirou.');
  }finally{t.close();}
});

test('notificação, lote, GET, sessão desconhecida e limite de sessões',async()=>{
  const t=await start();
  try{
    const {session}=await t.init();
    assert.equal((await t.send({jsonrpc:'2.0',method:'notifications/initialized'},session)).status,202);
    const batch=await t.send([{jsonrpc:'2.0',id:1,method:'ping'}],session);
    assert.equal(batch.status,400);assert.equal(JSON.parse(batch.body).error.code,-32600);
    assert.equal((await t.send(undefined,session,'GET')).status,405);
    const lost=await t.send({jsonrpc:'2.0',id:7,method:'tools/list'},'nao-existe');
    assert.equal(lost.status,404);assert.deepEqual(JSON.parse(lost.body).error,{code:-32001,message:'Sessão MCP desconhecida. Reconecte.'});
    assert.equal((await t.send({jsonrpc:'2.0',id:7,method:'tools/list'})).status,404);
    assert.equal((await t.send({jsonrpc:'2.0',id:8,method:'nada'},session)).status,200);
    assert.equal(JSON.parse((await t.send({jsonrpc:'2.0',id:8,method:'nada'},session)).body).error.code,-32601);
    assert.equal((await t.send(undefined,session,'DELETE')).status,204);
    assert.equal((await t.send({jsonrpc:'2.0',id:9,method:'ping'},session)).status,404);
    for(let i=0;i<55;i++)await t.init();
    assert.equal(t.mcp.sessions(),50);
  }finally{t.close();}
});

test('notifications/cancelled encerra a espera da aprovação e não grava',async()=>{
  const t=await start();
  try{
    const {session}=await t.init({elicitation:{}});
    let sawAsk;const asked=new Promise(r=>{sawAsk=r;});
    const call=t.send({jsonrpc:'2.0',id:7,method:'tools/call',params:{name:'file_write',arguments:{path:'Docs/a.md',content:'abc'}}},session,'POST',b=>{if(b.includes('elicitation/create'))sawAsk();});
    await asked;
    const c=await t.send({jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:7,reason:'timeout'}},session);
    assert.equal(c.status,202);
    const r=await call;
    assert.ok(!events(r.body).some(e=>e.id===7&&e.result&&!e.result.isError),'nenhum resultado de sucesso depois do cancelamento');
    assert.equal(t.f.calls.filter(i=>i.tool==='file_write').length,1,'o act não é repetido');
  }finally{t.close();}
});
