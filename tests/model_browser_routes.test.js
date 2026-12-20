'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const network=require('../build/app/network.js');
const {createShareProxy}=require('../build/app/share_proxy.js');

function listen(server){return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server.address().port)));}
function fakeBrowser(){
  const state={enabled:false,network:false,calls:[]};
  const api={
    config:origem=>({enabled:state.enabled,defaultOn:false,mode:'aprovar',allowed:state.enabled&&(origem==='local'||state.network)}),
    act:async(input,origem)=>{
      state.calls.push({input,origem});
      if(input.tool==='parado')throw Object.assign(Error('O usuário interrompeu o navegador do modelo.'),{status:409});
      if(input.tool==='aprovar')throw Object.assign(Error('Precisa de aprovação.'),{status:428,aprovacao:{id:'a1',descricao:'clicar em [3]'}});
      if(input.tool==='falha')throw Error('A página não carregou.');
      return {text:'pagina '+input.tool,step:'Leu a página'};
    }};
  return {api,state};
}

test('rotas do navegador pelo proxy local',async()=>{
  assert.equal(network.chatBrowserRoute('GET','/_chat/browser/config'),'config');
  assert.equal(network.chatBrowserRoute('POST','/_chat/browser/act'),'act');
  assert.equal(network.chatBrowserRoute('GET','/_chat/browser/act'),null);
  assert.equal(network.chatBrowserRoute('POST','/_chat/browser/../v1'),null);
  const {api,state}=fakeBrowser();
  const up=http.createServer((req,res)=>res.end('upstream'));const upPort=await listen(up);
  const token='tok'+'x'.repeat(40);
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,{chatPage:{model:'m',engine:'Strata',browser:api}});
  const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'m',engine:'Strata',browser:api}});
  const call=(method,path,body,headers={})=>new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method,path,headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,...headers}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);if(body)req.write(body);req.end();});
  const json={'content-type':'application/json'};
  try{
    let r=await call('GET','/_chat/browser/config');assert.equal(r.status,200);assert.equal(JSON.parse(r.body).allowed,false);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read',conversa:'c1'}),json);assert.equal(r.status,403);
    state.enabled=true;
    r=await call('GET','/_chat/browser/config');assert.equal(JSON.parse(r.body).allowed,true);
    r=await call('POST','/_chat/browser/act','tool=x',{'content-type':'text/plain'});assert.equal(r.status,415);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read',pad:'x'.repeat(5000)}),json);assert.equal(r.status,413);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'parado',conversa:'c1'}),json);assert.equal(r.status,409);assert.match(JSON.parse(r.body).error,/interrompeu/);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'aprovar',conversa:'c1'}),json);assert.equal(r.status,428);assert.deepEqual(JSON.parse(r.body).aprovacao,{id:'a1',descricao:'clicar em [3]'});
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'falha',conversa:'c1'}),json);assert.equal(r.status,502);assert.match(JSON.parse(r.body).error,/não carregou/);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read',args:{},max:3000,conversa:'c1',reset:true,modo:'automatico'}),json);
    assert.equal(r.status,200);assert.deepEqual(JSON.parse(r.body),{text:'pagina browser_read',step:'Leu a página'});
    const last=state.calls.at(-1);assert.equal(last.origem,'local');assert.equal(last.input.modo,'automatico');assert.equal(last.input.reset,true);assert.equal(last.input.max,3000);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read'}),{...json,cookie:''});assert.equal(r.status,403);
  }finally{proxy.close();up.close();}
});

test('página aberta pela rede só usa o navegador com permissão',async()=>{
  const {api,state}=fakeBrowser();state.enabled=true;
  const up=http.createServer((req,res)=>res.end('upstream'));const upPort=await listen(up);
  const original=network.scopeOf;network.scopeOf=host=>host==='127.0.0.1'?'LAN':original(host);
  let share;try{share=await createShareProxy('127.0.0.1',upPort,'permanent-test-key',0,{chatPage:{model:'m',engine:'Strata',browser:api}});}finally{network.scopeOf=original;}
  const token=new URL(share.link()).hash.slice('#token='.length);
  const call=(method,path,body)=>new Promise((ok,fail)=>{const req=http.request('http://127.0.0.1:'+share.port+path,{method,agent:false,headers:{authorization:'Bearer '+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);req.end(body||undefined);});
  try{
    let r=await call('GET','/_chat/browser/config');assert.equal(JSON.parse(r.body).allowed,false);
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read',conversa:'c'}));assert.equal(r.status,403);assert.match(JSON.parse(r.body).error,/página aberta pela rede/);
    assert.equal(state.calls.length,0);
    state.network=true;
    r=await call('POST','/_chat/browser/act',JSON.stringify({tool:'browser_read',conversa:'c'}));assert.equal(r.status,200);
    assert.equal(state.calls.at(-1).origem,'rede');
  }finally{share.close();up.close();}
});
