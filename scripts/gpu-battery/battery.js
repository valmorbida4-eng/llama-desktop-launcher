'use strict';
// Bateria de um servidor já rodando (API OpenAI): velocidade de geração e teste de contexto cheio em vários tamanhos.
// Uso: node battery.js --port 8081 --context 1048576 --fills 0.125,0.5,0.95 --label basalt --out results.jsonl [--ct caminho/context_test.js]
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');

const args=Object.fromEntries(process.argv.slice(2).reduce((acc,v,i,a)=>{if(v.startsWith('--'))acc.push([v.slice(2),a[i+1]]);return acc;},[]));
const port=Number(args.port),context=Number(args.context),label=args.label||'motor',out=args.out||'results.jsonl';
const fills=String(args.fills||'1').split(',').map(Number).filter(n=>n>0&&n<=1);
const ct=require(path.resolve(args.ct||path.join(__dirname,'ct','context_test.js')));
const host='127.0.0.1';

function request(method,pathName,body){
  return new Promise((resolve,reject)=>{
    const data=body?Buffer.from(JSON.stringify(body)):null;
    const req=http.request({hostname:host,port,path:pathName,method,headers:data?{'content-type':'application/json','content-length':data.length}:{}},resolve);
    req.on('error',reject);req.end(data);
  });
}
function readAll(res){return new Promise(r=>{const p=[];res.on('data',d=>p.push(d));res.on('end',()=>r(Buffer.concat(p).toString('utf8')));});}
async function modelId(){const res=await request('GET','/v1/models');const j=JSON.parse(await readAll(res));return j.data?.[0]?.id||'default';}

// Geração: texto longo com temperatura 0, medido do primeiro token ao fim (usage.completion_tokens).
async function genSpeed(model){
  const body={model,stream:true,stream_options:{include_usage:true},temperature:0,max_tokens:768,chat_template_kwargs:{enable_thinking:false},
    messages:[{role:'user',content:'Escreva uma história original de cerca de 600 palavras sobre o faroleiro de uma ilha pequena que recebe uma carta inesperada.'}]};
  const start=Date.now();const res=await request('POST','/v1/chat/completions',body);
  if(res.statusCode!==200)throw Error(`HTTP ${res.statusCode}: ${(await readAll(res)).slice(0,200)}`);
  let first=0,usage=null,buf='',chunks=0;
  await new Promise(resolve=>{res.setEncoding('utf8');res.on('data',d=>{buf+=d;let nl;while((nl=buf.indexOf('\n'))>=0){const line=buf.slice(0,nl).trim();buf=buf.slice(nl+1);
    if(!line.startsWith('data:'))continue;const p=line.slice(5).trim();if(p==='[DONE]')continue;let ev;try{ev=JSON.parse(p);}catch{continue;}
    if(ev.usage)usage=ev.usage;const dl=ev.choices?.[0]?.delta||{};const piece=(dl.content||'')+(dl.reasoning_content||dl.reasoning||'');if(piece){chunks++;if(!first)first=Date.now();}}});res.on('end',resolve);});
  const end=Date.now(),tokens=usage?.completion_tokens||chunks;
  return {tokens,firstTokenMs:first-start,genTps:first&&tokens>1?(tokens-1)/((end-first)/1000):0};
}

function save(row){const line=JSON.stringify({label,at:new Date().toISOString(),...row});fs.appendFileSync(out,line+'\n');console.log(line);}

(async()=>{
  const model=await modelId();
  const runs=[];for(let i=0;i<3;i++)runs.push(await genSpeed(model));
  const best=runs.slice(1).sort((a,b)=>b.genTps-a.genTps)[0]||runs[0];
  save({test:'geracao',model,genTps:Math.round(best.genTps*10)/10,tokens:best.tokens,runs:runs.map(r=>Math.round(r.genTps*10)/10)});
  for(const fill of fills){
    try{
      const r=await ct.runContextTest({host,port,model,context,fill,timeoutMs:3*3600*1000});
      save({test:'contexto',fill,context,promptTokens:r.promptTokens,pass:r.pass,found:r.found,onlyInReasoning:r.onlyInReasoning,
        promptTps:Math.round(r.promptTps),firstTokenS:Math.round(r.firstTokenMs/100)/10,genTps:Math.round(r.genTps*10)/10,answer:r.answer.slice(0,120)});
    }catch(e){save({test:'contexto',fill,context,error:String(e.message||e).slice(0,300)});}
  }
})().catch(e=>{save({test:'erro',error:String(e.message||e).slice(0,300)});process.exitCode=1;});
