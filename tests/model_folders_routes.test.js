'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const network=require('../build/app/network.js');
const {createShareProxy}=require('../build/app/share_proxy.js');
const {createModelFolders}=require('../build/app/model_folders.js');

function listen(server){return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server.address().port)));}
function folders(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'rotas-'));fs.writeFileSync(path.join(root,'a.txt'),'oi');
  const cfg={enabled:false,network:false,mode:'aprovar',list:[{path:root,write:true}]};
  return {cfg,root,api:createModelFolders(()=>cfg,{trash:async p=>fs.rmSync(p)})};
}

test('rotas das pastas pelo proxy local',async()=>{
  assert.equal(network.chatFoldersRoute('GET','/_chat/folders/config'),'config');
  assert.equal(network.chatFoldersRoute('POST','/_chat/folders/act'),'act');
  assert.equal(network.chatFoldersRoute('GET','/_chat/folders/act'),null);
  const {cfg,root,api}=folders();
  const up=http.createServer((req,res)=>res.end('upstream'));const upPort=await listen(up);
  const token='tok'+'x'.repeat(40);
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,{chatPage:{model:'m',engine:'Strata',folders:api}});
  const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'m',engine:'Strata',folders:api}});
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method,path:p,headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:JSON.parse(b||'{}')}));});req.on('error',fail);if(body)req.write(body);req.end();});
  try{
    let r=await call('GET','/_chat/folders/config');assert.equal(r.status,200);assert.equal(r.body.allowed,false);
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'folder_list'}));assert.equal(r.status,403);
    cfg.enabled=true;
    r=await call('GET','/_chat/folders/config');assert.equal(r.body.allowed,true);assert.equal(r.body.folders[0].gravacao,true);assert.ok(!JSON.stringify(r.body).includes(root),'sem caminho completo');
    const alias=r.body.folders[0].nome;
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'file_read',args:{path:alias+'/a.txt'},conversa:'c'}));assert.equal(r.status,200);assert.match(r.body.text,/1: oi/);
    const big='x'.repeat(200000);
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'file_write',args:{path:alias+'/b.txt',content:big},conversa:'c'}));assert.equal(r.status,428);assert.match(r.body.aprovacao.descricao,/criar o arquivo/);
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'file_write',args:{path:alias+'/b.txt',content:big},conversa:'c',aprovado:r.body.aprovacao.id}));assert.equal(r.status,200);
    assert.equal(fs.readFileSync(path.join(root,'b.txt'),'utf8').length,200000);
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'file_read',args:{path:'C:\\Windows\\win.ini'},conversa:'c'}));assert.equal(r.status,400);assert.match(r.body.error,/fora/);
  }finally{proxy.close();up.close();}
});

test('página aberta pela rede só usa as pastas com permissão',async()=>{
  const {cfg,api}=folders();cfg.enabled=true;
  const up=http.createServer((req,res)=>res.end('upstream'));const upPort=await listen(up);
  const original=network.scopeOf;network.scopeOf=host=>host==='127.0.0.1'?'LAN':original(host);
  let share;try{share=await createShareProxy('127.0.0.1',upPort,'permanent-test-key',0,{chatPage:{model:'m',engine:'Strata',folders:api}});}finally{network.scopeOf=original;}
  const token=new URL(share.link()).hash.slice('#token='.length);
  const call=(method,p,body)=>new Promise((ok,fail)=>{const req=http.request('http://127.0.0.1:'+share.port+p,{method,agent:false,headers:{authorization:'Bearer '+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:JSON.parse(b||'{}')}));});req.on('error',fail);req.end(body||undefined);});
  try{
    let r=await call('GET','/_chat/folders/config');assert.equal(r.body.allowed,false);
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'folder_list',conversa:'c'}));assert.equal(r.status,403);assert.match(r.body.error,/página aberta pela rede/);
    cfg.network=true;
    r=await call('POST','/_chat/folders/act',JSON.stringify({tool:'folder_list',conversa:'c'}));assert.equal(r.status,200);
  }finally{share.close();up.close();}
});

test('revisão: corpo grande em vários pedaços não corrompe acentos',async()=>{
  const {cfg,root,api}=folders();cfg.enabled=true;cfg.mode='automatico';
  const up=http.createServer((req,res)=>res.end('upstream'));const upPort=await listen(up);
  const token='tok'+'y'.repeat(40);
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,{chatPage:{model:'m',engine:'Strata',folders:api}});
  const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'m',engine:'Strata',folders:api}});
  const alias=api.config('local').folders[0].nome;
  const content='ação '.repeat(40000);
  const body=Buffer.from(JSON.stringify({tool:'file_write',args:{path:alias+'/acentos.txt',content},conversa:'c'}),'utf8');
  const cut=body.indexOf(Buffer.from('ç','utf8'),70000)+1;
  try{
    const r=await new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method:'POST',path:'/_chat/folders/act',headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,'content-type':'application/json'}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);
      req.write(body.subarray(0,cut));setTimeout(()=>{req.end(body.subarray(cut));},30);});
    assert.equal(r.status,200,r.body);
    assert.equal(fs.readFileSync(path.join(root,'acentos.txt'),'utf8'),content);
  }finally{proxy.close();up.close();}
});
