'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const ct=require('../build/app/context_test.js');

test('códigos têm formato fixo e não se repetem',()=>{
  let i=0;const rand=()=>[0.1,0.5,0.9,0.3,0.7,0.2,0.8,0.4,0.6,0.05,0.95,0.15][i++%12];
  const codes=ct.makeCodes(rand);
  assert.equal(codes.length,3);
  for(const c of codes)assert.match(c,/^[A-Z]{2}-\d{4}-[A-Z]{2}$/);
  assert.equal(new Set(codes).size,3);
});

test('texto longo esconde os 3 códigos em 10%, 50% e 90%',()=>{
  const codes=['AB-1234-CD','EF-5678-GH','IJ-9012-KL'];
  const {text,approxTokens}=ct.buildHaystack(20000,codes,4);
  assert.ok(Math.abs(text.length-80000)<2000,String(text.length));
  assert.ok(Math.abs(approxTokens-20000)<600);
  const at=codes.map(c=>text.indexOf(c)/text.length);
  assert.ok(at[0]>0.07&&at[0]<0.13,String(at[0]));
  assert.ok(at[1]>0.47&&at[1]<0.53,String(at[1]));
  assert.ok(at[2]>0.87&&at[2]<0.93,String(at[2]));
  for(const c of codes)assert.equal(text.split(c).length,2,'cada código aparece uma vez');
  assert.throws(()=>ct.buildHaystack(100,codes,4),/pequeno demais/);
});

test('confere os códigos na resposta, sem diferenciar maiúsculas',()=>{
  const codes=['AB-1234-CD','EF-5678-GH','IJ-9012-KL'];
  assert.deepEqual(ct.checkCodes('ab-1234-cd, EF-5678-GH',codes),{found:[true,true,false],pass:false});
  assert.deepEqual(ct.checkCodes('AB-1234-CD EF-5678-GH IJ-9012-KL',codes).pass,true);
  assert.deepEqual(ct.checkCodes('',codes).pass,false);
});

test('tamanho alvo deixa margem para a pergunta e a resposta',()=>{
  assert.equal(ct.targetTokens(131072),131072-ct.MARGIN_TOKENS);
  assert.equal(ct.targetTokens(131072,0.5),65536);
  assert.throws(()=>ct.targetTokens(1000),/Contexto pequeno demais/);
});

function fakeServer(handler){
  return new Promise(resolve=>{const s=http.createServer(handler);s.listen(0,'127.0.0.1',()=>resolve(s));});
}
function readBody(req){return new Promise(r=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>r(b));});}

test('roda o teste por streaming e mede leitura, primeiro token e geração',async()=>{
  let seen=null;
  const server=await fakeServer(async(req,res)=>{
    const body=await readBody(req);
    if(req.url==='/tokenize'){const n=Math.round(JSON.parse(body).content.length/3.5);res.end(JSON.stringify({tokens:new Array(n).fill(1)}));return;}
    assert.equal(req.url,'/v1/chat/completions');
    seen={auth:req.headers.authorization,body:JSON.parse(body)};
    const codes=seen.body.messages[0].content.match(/[A-Z]{2}-\d{4}-[A-Z]{2}/g);
    res.writeHead(200,{'content-type':'text/event-stream'});
    await new Promise(r=>setTimeout(r,60));
    res.write(`data: ${JSON.stringify({choices:[{delta:{content:codes[0]+', '}}]})}\n\n`);
    await new Promise(r=>setTimeout(r,40));
    res.write(`data: ${JSON.stringify({choices:[{delta:{content:codes[1]+', '+codes[2]}}]})}\n\n`);
    res.write(`data: ${JSON.stringify({choices:[],usage:{prompt_tokens:4000,completion_tokens:20}})}\n\n`);
    res.end('data: [DONE]\n\n');
  });
  try{
    const r=await ct.runContextTest({host:'127.0.0.1',port:server.address().port,key:'k1',model:'modelo-local',context:8192});
    assert.equal(r.pass,true);
    assert.deepEqual(r.found,[true,true,true]);
    assert.equal(r.promptTokens,4000);
    assert.ok(r.firstTokenMs>=50,String(r.firstTokenMs));
    assert.ok(r.promptTps>0&&r.genTps>0);
    assert.equal(r.calibrated,true);
    assert.equal(seen.auth,'Bearer k1');
    assert.equal(seen.body.model,'modelo-local');
    assert.equal(seen.body.stream,true);
    assert.equal(seen.body.stream_options.include_usage,true);
    assert.equal(seen.body.temperature,0);
  }finally{server.close();}
});

test('sem /tokenize usa a estimativa e informa a falha do motor',async()=>{
  const server=await fakeServer(async(req,res)=>{
    await readBody(req);
    if(req.url==='/tokenize'){res.writeHead(404);res.end();return;}
    res.writeHead(500);res.end('{"error":{"message":"context size exceeded"}}');
  });
  try{
    await assert.rejects(ct.runContextTest({host:'127.0.0.1',port:server.address().port,model:'m',context:8192}),/HTTP 500.*context size exceeded/);
  }finally{server.close();}
});

test('códigos só no raciocínio não contam como aprovado',async()=>{
  const server=await fakeServer(async(req,res)=>{
    const body=await readBody(req);
    if(req.url==='/tokenize'){res.writeHead(404);res.end();return;}
    const codes=JSON.parse(body).messages[0].content.match(/[A-Z]{2}-\d{4}-[A-Z]{2}/g);
    res.writeHead(200,{'content-type':'text/event-stream'});
    res.write(`data: ${JSON.stringify({choices:[{delta:{reasoning_content:codes.join(' ')}}]})}\n\n`);
    res.end('data: [DONE]\n\n');
  });
  try{
    const r=await ct.runContextTest({host:'127.0.0.1',port:server.address().port,model:'m',context:8192});
    assert.equal(r.pass,false);
    assert.equal(r.onlyInReasoning,true);
    assert.equal(r.calibrated,false);
  }finally{server.close();}
});

test('teste de contexto ligado à interface e ao processo principal',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
  const html=read('src/index.html'),main=read('src/main.ts'),preload=read('src/preload.ts'),renderer=read('src/renderer.ts'),dts=read('src/electron-api.d.ts');
  assert.match(html,/id="context-test-box"[^>]*hidden/);
  assert.match(html,/id="context-test-fill"/);
  assert.match(html,/id="context-test-run"/);
  assert.match(html,/id="context-test-result"[^>]*role="status"/);
  assert.match(main,/ipcMain\.handle\('context-test',async\(e,fill\)=>\{validateSender\(e\);/);
  assert.match(main,/contextTest\.runContextTest\(/);
  assert.match(preload,/contextTest:fill=>invoke\('context-test',fill\)/);
  assert.match(dts,/contextTest\(fill: number\)/);
  assert.match(renderer,/\$\('context-test-box'\)\.hidden=!s\.running\|\|!s\.active/);
  assert.match(renderer,/\$\('context-test-run'\)\.onclick=/);
});
