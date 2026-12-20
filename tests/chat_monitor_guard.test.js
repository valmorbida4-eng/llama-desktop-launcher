'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const network=require('../build/app/network.js');
const {createShareProxy}=require('../build/app/share_proxy.js');

function listen(server){return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server.address().port)));}

test('monitor do motor aberto pelo launcher não troca o modelo',async()=>{
  assert.equal(network.chatEngineGuard('GET','/api/models'),'hide');
  for(const p of ['/api/models/load','/api/models/load/','/api/models/load?x=1','/api/models/unload'])assert.equal(network.chatEngineGuard('POST',p),'block',p);
  assert.equal(network.chatEngineGuard('POST','/v1/chat/completions'),null);
  assert.equal(network.chatEngineGuard('GET','/metrics'),null);
  const hits=[];const up=http.createServer((req,res)=>{hits.push(req.method+' '+req.url);res.setHeader('content-type','application/json');res.end('{"models":[{"id":"a"},{"id":"b"}]}');});const upPort=await listen(up);
  const token='tok'+'z'.repeat(40);
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,{chatPage:{model:'m',engine:'Strata'}});
  const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'m',engine:'Strata'}});
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method,path:p,headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);req.end(body||undefined);});
  try{
    let r=await call('GET','/api/models');assert.equal(r.status,200);assert.deepEqual(JSON.parse(r.body).models,[]);
    r=await call('POST','/api/models/load','{"model":"b"}');assert.equal(r.status,403);assert.match(JSON.parse(r.body).error.message,/launcher/);
    assert.deepEqual(hits,[],'nada chega ao motor');
    r=await call('GET','/metrics');assert.equal(r.status,200);assert.equal(hits.length,1);
  }finally{proxy.close();up.close();}
  // sem página de conversa (llama-server), o proxy não interfere
  const up2=http.createServer((req,res)=>{res.setHeader('content-type','application/json');res.end('{"models":[1,2]}');});const up2Port=await listen(up2);
  const f2=await network.createProxy('127.0.0.1',up2Port,null,0,token,{});const p2=f2.address().port;f2.close();
  const proxy2=await network.createProxy('127.0.0.1',up2Port,null,p2,token,{});
  try{
    const r=await new Promise((ok,fail)=>{http.get({host:'127.0.0.1',port:p2,path:'/api/models',headers:{host:'127.0.0.1:'+p2,cookie:'llama_token='+token}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok(b));}).on('error',fail);});
    assert.deepEqual(JSON.parse(r).models,[1,2]);
  }finally{proxy2.close();up2.close();}
});

test('monitor pela rede também não troca o modelo',async()=>{
  const hits=[];const up=http.createServer((req,res)=>{hits.push(req.url);res.end('{}');});const upPort=await listen(up);
  const original=network.scopeOf;network.scopeOf=host=>host==='127.0.0.1'?'LAN':original(host);
  let share;try{share=await createShareProxy('127.0.0.1',upPort,'permanent-test-key',0,{chatPage:{model:'m',engine:'Strata'}});}finally{network.scopeOf=original;}
  const token=new URL(share.link()).hash.slice('#token='.length);
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request('http://127.0.0.1:'+share.port+p,{method,agent:false,headers:{authorization:'Bearer '+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);req.end(body||undefined);});
  try{
    assert.deepEqual(JSON.parse((await call('GET','/api/models')).body).models,[]);
    assert.equal((await call('POST','/api/models/load','{"model":"b"}')).status,403);
    assert.deepEqual(hits,[]);
  }finally{share.close();up.close();}
});

test('o botão do motor abre o caminho do motor (/docs no vLLM)',async()=>{
  const hits=[];const up=http.createServer((req,res)=>{hits.push(req.url);res.end('ok');});const upPort=await listen(up);
  const token='tok'+'z'.repeat(40);const opts={chatPage:{model:'m',engine:'vLLM',monitorPath:'/docs',tools:false}};
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,opts);const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,opts);
  try{
    await new Promise((ok,fail)=>http.get({host:'127.0.0.1',port,path:'/monitor',headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token}},res=>{res.resume();res.on('end',ok);}).on('error',fail));
    assert.deepEqual(hits,['/docs']);
  }finally{proxy.close();up.close();}
});
