'use strict';
// Repasse de chat: servidor compatível com OpenAI no host/porta da função local, que entrega cada pedido a um provedor
// de API de nuvem (Bearer + formato de chat da OpenAI). O cliente continua usando o mesmo endereço e o mesmo nome de modelo.
// O corpo de erro do provedor nunca é repassado (pode ecoar a chave): o cliente, o log e os eventos só veem textos fixos.
const http=require('node:http');
const crypto=require('node:crypto');
const {once}=require('node:events');
const {providerFailure,networkFailure}=require('./api_providers');

const MAX_BODY=4*1024*1024;
const MAX_ERROR_BODY=16*1024;
const DEFAULT_TIMEOUT=10*60*1000;
const NOT_FOUND='Rota inexistente. Use /v1/models ou /v1/chat/completions.';
const NOT_FOUND_DECIDER='Rota inexistente. Use /v1/models ou /v1/systemone.';
const DECIDER_ONLY='O Decisor de nuvem só atende /v1/systemone.';

type OriginEvent={id: number; kind: 'inicio'|'fim'|'erro'; route: 'chat'|'decisions'; ms?: number; tokens?: {prompt?: number; completion?: number}; message?: string};
type Provider={id: string; label: string; baseUrl: string};
type Options={role: 'chat'|'reviewer'|'decider'; exposedModel: string; provider: Provider; model: string; providerKey: string; launcherKey: string|null;
  timeoutMs?: number; now?: ()=>number; onEvent?: (e: OriginEvent)=>void};

function originLogLine(e: OriginEvent): string {
  const head=`[nuvem] pedido ${e.id}: `;
  if(e.kind==='inicio')return `${head}início`;
  if(e.kind==='erro')return `${head}erro: ${e.message||''}`;
  const t=e.tokens;
  const tokens=t&&(t.prompt!==undefined||t.completion!==undefined)?` · ${t.prompt??0}+${t.completion??0} tokens`:'';
  return `${head}fim em ${((e.ms||0)/1000).toFixed(1).replace('.',',')} s${tokens}`;
}

function sameSecret(a: string,b: string){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}

// Lê no máximo `max` bytes do corpo e descarta o resto: só serve para detectar sinal de limite/saldo.
async function readPrefix(body: any,max: number): Promise<string> {
  if(!body)return '';
  const reader=body.getReader(),parts: Uint8Array[]=[];let size=0;
  try{while(size<max){const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length;}}
  finally{try{await reader.cancel();}catch{}}
  return Buffer.concat(parts).subarray(0,max).toString('utf8');
}

function createApiOrigin(o: Options) {
  const timeoutMs=o.timeoutMs||DEFAULT_TIMEOUT,now=o.now||Date.now,label=o.provider.label,decider=o.role==='decider';
  const timeoutText=`Tempo esgotado: a ${label} demorou mais de 10 minutos.`;
  let nextId=1;
  const jobs=new Map<number,any>();

  function send(res: any,status: number,payload: any){if(res.headersSent){res.end();return;}res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(payload));}
  const fail=(res: any,status: number,message: string,type='invalid_request_error')=>send(res,status,{error:{message,type}});

  function readBody(req: any,res: any,done: (body: any)=>void){
    const chunks: Buffer[]=[];let size=0,over=false;
    req.on('data',(c: Buffer)=>{
      if(over)return;size+=c.length;
      if(size>MAX_BODY){over=true;chunks.length=0;res.setHeader('connection','close');fail(res,413,'Pedido grande demais.');return;}
      chunks.push(c);
    });
    req.on('end',()=>{
      if(over)return;let body: any;
      try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(res,400,'JSON inválido.');return;}
      done(body);
    });
  }

  // Ciclo de vida comum de um pedido ao provedor: lista de jobs, prazo, abort, eventos e respostas de erro de texto fixo.
  function startJob(req: any,res: any,route: 'chat'|'decisions',stream: boolean){
    const id=nextId++,since=now(),ctrl=new AbortController();
    const job: any={id,route,model:o.exposedModel,client:`${String(req.socket.remoteAddress||'').replace(/^::ffff:/,'')}:${req.socket.remotePort||0}`,since,stream,
      reason: '' as ''|'timeout'|'client'|'cancel'|'upstream-error',abort:(reason: string)=>{if(!job.reason)job.reason=reason;ctrl.abort();}};
    jobs.set(id,job);
    const j={job,ctrl,finished:false,usage: null as any,
      emit:(e: Omit<OriginEvent,'id'|'route'>)=>{try{o.onEvent?.({id,route,...e});}catch{}},
      end:(_error?: string)=>{},refuse:(_s: number,_m: string,_t: string)=>{},failure:()=>{}};
    const timer=setTimeout(()=>job.abort('timeout'),timeoutMs);
    j.end=(error?: string)=>{
      if(j.finished)return;j.finished=true;clearTimeout(timer);jobs.delete(id);
      if(error)j.emit({kind:'erro',message:error});
      else j.emit({kind:'fim',ms:now()-since,...(j.usage?{tokens:{prompt:j.usage.prompt_tokens,completion:j.usage.completion_tokens}}:{})});
    };
    res.on('close',()=>{if(!res.writableFinished&&!j.finished){job.abort('client');j.end('Pedido cancelado.');}});
    j.emit({kind:'inicio'});
    // Resposta de erro ao cliente: JSON se ainda não há cabeçalho, evento SSE (sem [DONE]) se o stream já começou.
    j.refuse=(status: number,message: string,type: string)=>{
      j.end(message);
      if(res.destroyed)return;
      if(res.headersSent){res.write(`data: ${JSON.stringify({error:{message,type}})}\n\n`);res.end();}
      else fail(res,status,message,type);
    };
    j.failure=()=>job.reason==='timeout'?j.refuse(504,timeoutText,'timeout'):job.reason==='cancel'?j.refuse(502,'Pedido cancelado.','cancelled'):job.reason==='client'?j.end('Pedido cancelado.'):j.refuse(502,networkFailure(label),'upstream_error');
    return j;
  }

  // Lê a resposta JSON do provedor (HTTP ok). Devolve null depois de responder ao cliente com o erro de texto fixo.
  async function readJson(up: any,j: any): Promise<{text: string; json: any}|null>{
    const text=await up.text();let json: any;
    try{json=JSON.parse(text);}catch{j.refuse(502,networkFailure(label),'upstream_error');return null;}
    if(json&&json.error){j.refuse(502,providerFailure(label,200,text.slice(0,MAX_ERROR_BODY)),'upstream_error');return null;}
    return {text,json};
  }

  async function callProvider(j: any,path: string,payload: any){
    try{
      return await fetch(`${o.provider.baseUrl}${path}`,{method:'POST',redirect:'error',signal:j.ctrl.signal,
        headers:{'content-type':'application/json',authorization:`Bearer ${o.providerKey}`},body:JSON.stringify(payload)});
    }catch{j.failure();return null;}
  }

  async function decide(req: any,res: any,body: any){
    const q=body?.questions;
    if(!q||typeof q!=='object'||Array.isArray(q)||!Object.keys(q).length){fail(res,400,'questions precisa ser um objeto com ao menos uma pergunta.');return;}
    const j=startJob(req,res,'decisions',false);
    const up=await callProvider(j,'/decisions',{model:o.model,state:body.state,questions:q});
    if(!up)return;
    try{
      if(!up.ok){
        const text=await readPrefix(up.body,MAX_ERROR_BODY);
        j.refuse(up.status===429?429:502,providerFailure(label,up.status,text),up.status===429?'rate_limit_exceeded':'upstream_error');return;
      }
      const r=await readJson(up,j);if(!r)return;
      const answers=r.json?.answers;
      const complete=answers&&typeof answers==='object'&&Object.keys(q).every(k=>Object.hasOwn(answers,k)&&answers[k]&&typeof answers[k]==='object'&&answers[k].type!=='refusal');
      if(!complete){j.refuse(502,'O modelo de decisão não respondeu a todas as perguntas.','upstream_error');return;}
      j.end();
      res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify({answers}));
    }catch{if(!j.finished)j.failure();}
  }

  async function chat(req: any,res: any,body: any){
    if(!Array.isArray(body?.messages)||!body.messages.length){fail(res,400,'messages precisa ser uma lista não vazia.');return;}
    const stream=body.stream===true;
    const j=startJob(req,res,'chat',stream);
    const {job,ctrl,refuse,end}=j;
    const up=await callProvider(j,'/chat/completions',{...body,model:o.model});
    if(!up)return;
    try{
      if(!up.ok){
        const text=await readPrefix(up.body,MAX_ERROR_BODY);
        refuse(up.status===429?429:502,providerFailure(label,up.status,text),up.status===429?'rate_limit_exceeded':'upstream_error');return;
      }
      // Com stream pedido, só um corpo text/event-stream é repassado linha a linha; qualquer outro tipo é tratado como resposta comum.
      if(!stream||!/text\/event-stream/i.test(String(up.headers.get('content-type')||''))){
        const r=await readJson(up,j);if(!r)return;
        j.usage=r.json?.usage||null;end();
        res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(r.text);return;
      }
      res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store',connection:'keep-alive'});
      const write=async(s: string)=>{if(!res.write(s))await once(res,'drain',{signal:ctrl.signal});};
      const decoder=new TextDecoder();let buffer='';
      // Devolve false quando a linha era um erro do provedor (stream encerrado).
      const handle=async(line: string): Promise<boolean>=>{
        if(line.startsWith('data:')&&(line.includes('"error"')||line.includes('"usage"'))){
          let parsed: any;try{parsed=JSON.parse(line.slice(5));}catch{parsed=null;}
          if(parsed&&parsed.error){job.reason='upstream-error';refuse(502,providerFailure(label,200,line.slice(5,MAX_ERROR_BODY)),'upstream_error');ctrl.abort();return false;}
          if(parsed&&parsed.usage)j.usage=parsed.usage;
        }
        await write(line+'\n');return true;
      };
      const reader=up.body.getReader();
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        buffer+=decoder.decode(value,{stream:true});
        let i;
        while((i=buffer.indexOf('\n'))>=0){
          const line=buffer.slice(0,i).replace(/\r$/,'');buffer=buffer.slice(i+1);
          if(!await handle(line))return;
        }
      }
      buffer+=decoder.decode();
      if(buffer&&!await handle(buffer))return;
      end();res.end();
    }catch{if(!j.finished)j.failure();}
  }

  const server=http.createServer((req: any,res: any)=>{
    if(req.headers.origin||req.headers['sec-fetch-site']==='cross-site'){fail(res,403,'Pedido de navegador recusado.');return;}
    if(o.launcherKey!==null){
      const auth=String(req.headers.authorization||'');const token=auth.startsWith('Bearer ')?auth.slice(7).trim():'';
      if(!token||!sameSecret(token,o.launcherKey)){fail(res,401,'Chave ausente ou inválida. Use a chave do launcher (Copiar chave).','authentication_error');return;}
    }
    const url=String(req.url||'').split('?')[0];
    if(req.method==='GET'&&url==='/health'){send(res,200,{status:'ok'});return;}
    if(req.method==='GET'&&url==='/v1/models'){send(res,200,{object:'list',data:[{id:o.exposedModel,object:'model',owned_by:o.provider.id}]});return;}
    const internal=()=>{try{fail(res,500,'Erro interno do repasse.','server_error');}catch{}};
    if(decider){
      if(req.method==='POST'&&url==='/v1/systemone'){readBody(req,res,body=>{decide(req,res,body).catch(internal);});return;}
      if(url==='/v1/chat/completions'){fail(res,404,DECIDER_ONLY);return;}
      fail(res,404,NOT_FOUND_DECIDER);return;
    }
    if(req.method==='POST'&&url==='/v1/chat/completions'){readBody(req,res,body=>{chat(req,res,body).catch(internal);});return;}
    fail(res,404,NOT_FOUND);
  });
  server.requestTimeout=0;server.headersTimeout=10000;

  function cancel(id: number){const job=jobs.get(Number(id));if(!job)return false;job.abort('cancel');return true;}

  return {
    server,
    jobs:()=>[...jobs.values()].map(j=>({id:j.id,route:j.route,model:j.model,client:j.client,since:new Date(j.since).toISOString(),stream:j.stream})),
    cancel,
    listen(port: number,host: string){return new Promise<number>((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve(server.address().port);});});},
    close(){for(const id of [...jobs.keys()])cancel(id);server.close();server.closeAllConnections?.();},
  };
}

module.exports={createApiOrigin,originLogLine};
