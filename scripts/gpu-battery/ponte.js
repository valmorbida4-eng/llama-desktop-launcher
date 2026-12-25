'use strict';
// Ponte local para as baterias falarem com qualquer motor OpenAI: responde /props, acrescenta o prefixo da API, fixa o
// modelo e, no Magnitude (sem /tokenize), conta os tokens pela rota da Anthropic.
// Uso: node ponte.js <porta> <porta do motor> <contexto> <nome> [prefixo, ex.: /inference] [trechos do id do modelo, na ordem, separados por *]
const http=require('node:http');
const [,,PORT,ALVO,NCTX,NOME,PREFIXO='',FILTRO='']=process.argv;
// Compara sem maiúsculas nem separadores: "gemma4*26b" acha "gemma-4-26b-a4b-it".
const limpa=s=>s.toLowerCase().replace(/[-._]/g,''),trechos=FILTRO.split('*').map(limpa);let modelo=null;
function serve(id){const s=limpa(id);let i=0;for(const t of trechos){const k=s.indexOf(t,i);if(k<0)return false;i=k+t.length;}return true;}
function pede(method,path,body){return new Promise((ok,erro)=>{const d=body?Buffer.from(JSON.stringify(body)):null;
  const r=http.request({host:'127.0.0.1',port:ALVO,path,method,headers:d?{'content-type':'application/json','content-length':d.length,'anthropic-version':'2023-06-01'}:{}},x=>{const p=[];x.on('data',c=>p.push(c));x.on('end',()=>ok({status:x.statusCode,texto:Buffer.concat(p).toString('utf8')}));});r.on('error',erro);r.end(d);});}
async function id(){if(!modelo){const j=JSON.parse((await pede('GET',PREFIXO+'/v1/models')).texto);modelo=(j.data||[]).map(m=>m.id).find(serve)||null;}
  if(!modelo)throw Error('modelo não encontrado: '+FILTRO);return modelo;}
// GPU compartilhada para por dezenas de segundos: registra a velocidade sem os intervalos acima de 1,5 s entre pedaços.
function mede(x,t0){if(!/event-stream/.test(x.headers['content-type']||''))return;let pri=0,ult=0,ativo=0,pausa=0,n=0,cauda='';
  x.on('data',c=>{const t=Date.now(),s=c.toString('utf8');cauda=(cauda+s).slice(-4000);if(!/"(content|reasoning_content|reasoning|text)":"[^"]/.test(s))return;
    if(!pri)pri=t;else{const d=t-ult;if(d>1500)pausa+=d;else ativo+=d;}ult=t;n++;});
  x.on('end',()=>{const m=[...cauda.matchAll(/"completion_tokens":\s*(\d+)/g)].pop(),k=m?+m[1]:n;const e=[...cauda.matchAll(/"prompt_tokens":\s*(\d+)/g)].pop();
    console.log(JSON.stringify({inicio:t0,primeiroMs:pri-t0,prompt:e?+e[1]:null,tokens:k,pedacos:n,ativoMs:ativo,pausaMs:pausa,tpsSemPausa:ativo?Math.round(k/ativo*10000)/10:0}));});}
http.createServer((q,r)=>{const p=[];q.on('data',c=>p.push(c));q.on('end',async()=>{
  const falha=e=>{console.error('erro na ponte:',e);json(502,{error:'falha na ponte; veja o log dela'});};
  const json=(s,o)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  try{
    if(q.url.startsWith('/props'))return json(200,{model_path:NOME,default_generation_settings:{n_ctx:Number(NCTX)}});
    if(q.url==='/v1/models')return json(200,{data:[{id:await id()}]});
    let corpo=Buffer.concat(p),caminho=q.url.startsWith('/v1/')?PREFIXO+q.url:q.url;
    if(PREFIXO&&q.url==='/tokenize'){const t=await pede('POST',PREFIXO+'/anthropic/v1/messages/count_tokens',{model:await id(),messages:[{role:'user',content:JSON.parse(corpo).content}]});
      const n=JSON.parse(t.texto).input_tokens;return n>0?json(200,{tokens:Array(n).fill(0)}):json(404,{});}
    if(q.method==='POST'&&q.url.startsWith('/v1/'))corpo=Buffer.from(JSON.stringify({...JSON.parse(corpo),model:await id()}));
    const t0=Date.now();const alvo=http.request({host:'127.0.0.1',port:ALVO,path:caminho,method:q.method,headers:{'content-type':'application/json','content-length':corpo.length}},x=>{r.writeHead(x.statusCode,x.headers);mede(x,t0);x.pipe(r);});
    alvo.on('error',e=>r.headersSent?r.destroy():falha(e));r.on('close',()=>alvo.destroy());alvo.end(corpo);
  }catch(e){falha(e);}
});}).listen(Number(PORT),'127.0.0.1');
