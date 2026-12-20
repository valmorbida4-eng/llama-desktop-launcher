'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const zlib=require('node:zlib');
const network=require('../build/app/network.js');
const {createShareProxy}=require('../build/app/share_proxy.js');

const ADMIN='Pela interface aberta no launcher os modelos não são apagados, baixados nem trocados. Use o launcher.';
function listen(s){return new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));}

test('rotas de gerenciamento de modelos do llama.cpp',()=>{
  for(const [m,p] of [['DELETE','/models'],['DELETE','/models?model=x'],['POST','/models'],['POST','/models/load'],['POST','/models/unload/'],['POST','/models/load?x=1']])assert.equal(network.modelAdminGuard(m,p),true,m+' '+p);
  assert.equal(network.modelAdminGuard('GET','/models'),false);
  assert.equal(network.modelAdminGuard('POST','/v1/chat/completions'),false);
});

test('injeção do servidor MCP do launcher no /props',()=>{
  const url='http://127.0.0.1:1/_launcher/mcp';
  let p=network.injectMcpServer({webui_settings:{}},url);
  let list=JSON.parse(p.webui_settings.mcpServers);
  assert.deepEqual(list,[{id:'launcher',name:'Launcher',displayName:'Launcher',url,enabled:true,useProxy:false}]);
  p=network.injectMcpServer({ui_settings:{mcpServers:JSON.stringify([{id:'meu',url:'http://x/mcp'},{id:'launcher',url:'http://velho'}])}},url);
  list=JSON.parse(p.ui_settings.mcpServers);
  assert.equal(list.length,2);assert.equal(list[0].id,'meu');assert.equal(list[1].url,url);
  assert.equal(p.webui_settings,undefined);
  p=network.injectMcpServer({},url);
  assert.equal(JSON.parse(p.webui_settings.mcpServers)[0].id,'launcher');
});

function upstreamFake(){
  const hits=[];let propsMode='json';
  const up=http.createServer((req,res)=>{hits.push(req.method+' '+req.url+' '+(req.headers['accept-encoding']||''));
    if(req.url.startsWith('/props')){
      if(propsMode==='gzip'){res.writeHead(200,{'content-type':'application/json','content-encoding':'gzip'});res.end(zlib.gzipSync('{"webui_settings":{}}'));return;}
      if(propsMode==='text'){res.writeHead(200,{'content-type':'text/plain'});res.end('não é json');return;}
      res.writeHead(200,{'content-type':'application/json'});res.end('{"webui_settings":{},"n":1}');return;}
    res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');});
  return {up,hits,setProps:m=>{propsMode=m;}};
}
function fakeMcp(on=true){const seen=[];return {seen,hasTools:()=>on,handle:(req,res,origem)=>{seen.push(origem);res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({origem}));}};}

test('proxy local do llama.cpp: MCP, /props e bloqueio de modelos',async()=>{
  const u=upstreamFake();const upPort=await listen(u.up);
  try{
  const token='t'.repeat(48);const mcp=fakeMcp();
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,{mcp});const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{mcp});
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method,path:p,headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,'content-type':'application/json','accept-encoding':'gzip'}},res=>{const ch=[];res.on('data',d=>ch.push(d));res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:Buffer.concat(ch)}));});req.on('error',fail);req.end(body);});
  try{
    let r=await call('GET','/props');
    const j=JSON.parse(r.body.toString());assert.equal(j.n,1);
    assert.equal(JSON.parse(j.webui_settings.mcpServers)[0].url,'http://127.0.0.1:'+port+'/_launcher/mcp');
    assert.match(u.hits.at(-1),/identity/);
    u.setProps('gzip');r=await call('GET','/props');
    assert.equal(r.headers['content-encoding'],'gzip');assert.equal(zlib.gunzipSync(r.body).toString(),'{"webui_settings":{}}');
    u.setProps('text');r=await call('GET','/props');assert.equal(r.body.toString(),'não é json');
    u.setProps('json');
    const before=u.hits.length;
    r=await call('DELETE','/models?model=x');
    assert.equal(r.status,403);assert.equal(JSON.parse(r.body).error.message,ADMIN);
    assert.equal(u.hits.length,before,'nada chega ao llama-server');
    r=await call('POST','/_launcher/mcp','{}');assert.deepEqual(JSON.parse(r.body),{origem:'local'});
    r=await call('GET','/v1/models');assert.equal(r.status,200);
  }finally{proxy.close();}
  const off=fakeMcp(false);
  const f2=await network.createProxy('127.0.0.1',upPort,null,0,token,{mcp:off});const p2=f2.address().port;f2.close();
  const proxy2=await network.createProxy('127.0.0.1',upPort,null,p2,token,{mcp:off});
  try{
    const body=await new Promise((ok,fail)=>http.get({host:'127.0.0.1',port:p2,path:'/props',headers:{host:'127.0.0.1:'+p2,cookie:'llama_token='+token}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok(b));}).on('error',fail));
    assert.equal(JSON.parse(body).webui_settings.mcpServers,undefined,'sem ferramentas ligadas, nada é anunciado');
  }finally{proxy2.close();}
  }finally{u.up.close();}
});

test('share proxy do llama.cpp: MCP pela rede e bloqueio de modelos',async()=>{
  const u=upstreamFake();const upPort=await listen(u.up);const mcp=fakeMcp();
  const original=network.scopeOf;network.scopeOf=h=>h==='127.0.0.1'?'LAN':original(h);
  let share;try{share=await createShareProxy('127.0.0.1',upPort,'permanent-test-key',0,{mcp});}finally{network.scopeOf=original;}
  const token=new URL(share.link()).hash.slice('#token='.length);
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request('http://127.0.0.1:'+share.port+p,{method,agent:false,headers:{authorization:'Bearer '+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);req.end(body);});
  try{
    const j=JSON.parse((await call('GET','/props')).body);
    assert.equal(JSON.parse(j.webui_settings.mcpServers)[0].url,'http://127.0.0.1:'+share.port+'/_launcher/mcp');
    assert.deepEqual(JSON.parse((await call('POST','/_launcher/mcp','{}')).body),{origem:'rede'});
    const r=await call('POST','/models/load','{"model":"x"}');assert.equal(r.status,403);assert.equal(JSON.parse(r.body).error.message,ADMIN);
  }finally{share.close();u.up.close();}
});
