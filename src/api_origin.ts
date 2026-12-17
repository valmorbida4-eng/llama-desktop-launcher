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
  const timeoutMs=o.timeoutMs||DEFAULT_TIMEOUT,now=o.now||Date.now,label=o.provider.label;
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

  async function chat(req: any,res: any,body: any){
    if(!Array.isArray(body?.messages)||!body.messages.length){fail(res,400,'messages precisa ser uma lista não vazia.');return;}
    const id=nextId++,stream=body.stream===true,since=now(),ctrl=new AbortController();
    const job: any={id,route:'chat',model:o.exposedModel,client:`${String(req.socket.remoteAddress||'').replace(/^::ffff:/,'')}:${req.socket.remotePort||0}`,since,stream,
      reason: '' as ''|'timeout'|'client'|'cancel'|'upstream-error',abort:(reason: string)=>{if(!job.reason)job.reason=reason;ctrl.abort();}};
    jobs.set(id,job);
    let finished=false,usage: any=null;
    const emit=(e: Omit<OriginEvent,'id'|'route'>)=>{try{o.onEvent?.({id,route:'chat',...e});}catch{}};
    const end=(error?: string)=>{
      if(finished)return;finished=true;clearTimeout(timer);jobs.delete(id);
      if(error)emit({kind:'erro',message:error});
      else emit({kind:'fim',ms:now()-since,...(usage?{tokens:{prompt:usage.prompt_tokens,completion:usage.completion_tokens}}:{})});
    };
    const timer=setTimeout(()=>job.abort('timeout'),timeoutMs);
    res.on('close',()=>{if(!res.writableFinished&&!finished){job.abort('client');end('Pedido cancelado.');}});
    emit({kind:'inicio'});
    // Resposta de erro ao cliente: JSON se ainda não há cabeçalho, evento SSE (sem [DONE]) se o stream já começou.
    const refuse=(status: number,message: string,type: string)=>{
      end(message);
      if(res.destroyed)return;
      if(res.headersSent){res.write(`data: ${JSON.stringify({error:{message,type}})}\n\n`);res.end();}
      else fail(res,status,message,type);
    };
    const failure=()=>job.reason==='timeout'?refuse(504,timeoutText,'timeout'):job.reason==='cancel'?refuse(502,'Pedido cancelado.','cancelled'):job.reason==='client'?end('Pedido cancelado.'):refuse(502,networkFailure(label),'upstream_error');
    let up: any;
    try{
      up=await fetch(`${o.provider.baseUrl}/chat/completions`,{method:'POST',redirect:'error',signal:ctrl.signal,
        headers:{'content-type':'application/json',authorization:`Bearer ${o.providerKey}`},body:JSON.stringify({...body,model:o.model})});
    }catch{failure();return;}
    try{
      if(!up.ok){
        const text=await readPrefix(up.body,MAX_ERROR_BODY);
        refuse(up.status===429?429:502,providerFailure(label,up.status,text),up.status===429?'rate_limit_exceeded':'upstream_error');return;
      }
      if(!stream){
        const text=await up.text();let json: any;
        try{json=JSON.parse(text);}catch{refuse(502,networkFailure(label),'upstream_error');return;}
        if(json&&json.error){refuse(502,providerFailure(label,200,text.slice(0,MAX_ERROR_BODY)),'upstream_error');return;}
        usage=json?.usage||null;end();
        res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(text);return;
      }
      res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store',connection:'keep-alive'});
      const write=async(s: string)=>{if(!res.write(s))await once(res,'drain',{signal:ctrl.signal});};
      const decoder=new TextDecoder();let buffer='';
      // Devolve false quando a linha era um erro do provedor (stream encerrado).
      const handle=async(line: string): Promise<boolean>=>{
        if(line.startsWith('data:')&&(line.includes('"error"')||line.includes('"usage"'))){
          let j: any;try{j=JSON.parse(line.slice(5));}catch{j=null;}
          if(j&&j.error){job.reason='upstream-error';refuse(502,providerFailure(label,200,line.slice(5,MAX_ERROR_BODY)),'upstream_error');ctrl.abort();return false;}
          if(j&&j.usage)usage=j.usage;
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
    }catch{if(!finished)failure();}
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
    if(req.method==='POST'&&url==='/v1/chat/completions'){readBody(req,res,body=>{chat(req,res,body).catch(()=>{try{fail(res,500,'Erro interno do repasse.','server_error');}catch{}});});return;}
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
