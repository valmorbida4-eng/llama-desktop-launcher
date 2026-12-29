'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const network=require('../build/app/network.js');
const page=require('../build/app/chat_page.js');
function listen(s){return new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));}

test('texto do cabeçalho',()=>{
  assert.equal(network.modelHeader('Ornith 1.5','Qwen4'),'Ornith 1.5 · iniciado como Qwen4');
  assert.equal(network.modelHeader(null,'Qwen4'),'Qwen4');
  assert.equal(network.modelHeader('qwen4','Qwen4'),'Qwen4');
  assert.equal(network.modelHeader('Qwen4 35B A3B','Qwen4-35B-A3B IQ4_XS (RX 6600)'),'Qwen4-35B-A3B IQ4_XS (RX 6600)','mesmo modelo escrito de outro jeito');
});

async function ask(upPort,probe){
  const token='tok'+'q'.repeat(40);const opts={chatPage:{model:'Qwen4',engine:'X',modelProbe:probe}};
  const first=await network.createProxy('127.0.0.1',upPort,null,0,token,opts);const port=first.address().port;first.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,opts);
  try{
    return await new Promise((ok,fail)=>http.get({host:'127.0.0.1',port,path:'/_chat/model',headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok(JSON.parse(b)));}).on('error',fail));
  }finally{proxy.close();}
}

test('a página pergunta ao motor qual modelo está rodando',async()=>{
  const up=http.createServer((req,res)=>{res.setHeader('content-type','application/json');
    if(req.url==='/api/models/current')res.end(JSON.stringify({model:{id:'ornith',display_name:'Ornith 1.5'},name:'ornith'}));
    else if(req.url==='/v1/models')res.end(JSON.stringify({data:[{id:'qwen-vllm'}]}));
    else{res.statusCode=404;res.end('{}');}});
  const upPort=await listen(up);
  try{
    assert.deepEqual(await ask(upPort,'strata'),{rodando:'Ornith 1.5',iniciado:'Qwen4'});
    assert.deepEqual(await ask(upPort,'openai'),{rodando:'qwen-vllm',iniciado:'Qwen4'});
  }finally{up.close();}
  const gone=http.createServer();const gonePort=await listen(gone);gone.close();
  assert.deepEqual(await ask(gonePort,'strata'),{rodando:null,iniciado:'Qwen4'});
});

test('cabeçalho na página e nome fora do meio da tela',()=>{
  const html=page.chatPage('n',{model:'Qwen4'});
  assert.ok(html.includes("fetch('/_chat/model')"));
  assert.ok(html.includes("' · iniciado como '"));
  assert.ok(html.includes("replace(/[^a-z0-9]/g,'')"),'a página compara os nomes sem espaços, hífens e caixa');
  assert.ok(!html.includes("el('h1',null,model"),'o nome do modelo sai do estado vazio');
});
test('mesmo identificador com outro nome de exibição não conta como troca de modelo',async()=>{
  const up=http.createServer((req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({model:{id:'Qwen4',display_name:'Hf'},name:'Qwen4'}));});
  const upPort=await listen(up);
  try{assert.deepEqual(await ask(upPort,'strata'),{rodando:'Qwen4',iniciado:'Qwen4'});}finally{up.close();}
});
