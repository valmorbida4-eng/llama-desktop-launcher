'use strict';
// Repasse comum de uma função: servidor compatível com OpenAI no host/porta da função, com chave do launcher, recusa de
// navegador, jobs (prazo, abort, eventos, cancelamento) e fila opcional. Quem fala com o provedor de fato é o executor
// (API de nuvem ou CLI). O corpo de erro do provedor nunca é repassado: o cliente, o log e os eventos só veem textos fixos.
const http=require('node:http');
const crypto=require('node:crypto');

const MAX_BODY=4*1024*1024;
const DEFAULT_TIMEOUT=10*60*1000;
const DEFAULT_MAX_QUEUE=32;
const NOT_FOUND='Rota inexistente. Use /v1/models ou /v1/chat/completions.';
const NOT_FOUND_DECIDER='Rota inexistente. Use /v1/models ou /v1/systemone.';
const DECIDER_ONLY='O Decisor de nuvem só atende /v1/systemone.';
const QUEUE_FULL='Fila cheia: espere os pedidos em andamento terminarem.';

type Route='chat'|'decisions';
type OriginEvent={id: number; kind: 'inicio'|'fim'|'erro'; route: Route; ms?: number; tokens?: {prompt?: number; completion?: number}; message?: string};
type Job={id: number; route: Route; signal: AbortSignal; reason: ''|'timeout'|'client'|'cancel'|'upstream-error';
  usage: {prompt_tokens?: number; completion_tokens?: number}|null; finished: boolean;
  refuse(status: number,message: string,type: string): void; end(error?: string): void; failure(): void};
type Executor={
  check?(route: Route,body: any): {status: number; message: string}|null;
  chat?(job: Job,req: any,res: any,body: any): Promise<void>;
  decide?(job: Job,req: any,res: any,body: any): Promise<void>;
  streamOf?(route: Route,body: any): boolean;
};
type Options={role: 'chat'|'reviewer'|'decider'; exposedModel: string; ownedBy: string; launcherKey: string|null;
  timeoutText: string; failureText: string; executor: Executor; limit?: number; maxQueue?: number;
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

function createOriginServer(o: Options) {
  const timeoutMs=o.timeoutMs||DEFAULT_TIMEOUT,now=o.now||Date.now,decider=o.role==='decider',ex=o.executor;
  const maxQueue=o.maxQueue??DEFAULT_MAX_QUEUE;
  let nextId=1,running=0,closed=false;
  const jobs=new Map<number,any>();
  const queue: any[]=[];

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

  // Começa os jobs da fila enquanto houver vaga.
  function pump(){
    while(!closed&&queue.length&&running<(o.limit as number)){const e=queue.shift();e.state='running';running++;e.start();}
  }

  // Ciclo de vida comum de um pedido: fila, lista de jobs, prazo, abort, eventos e respostas de erro de texto fixo.
  function startJob(req: any,res: any,route: Route,stream: boolean,run: (job: Job)=>Promise<void>){
    const id=nextId++,since=now(),ctrl=new AbortController();
    const queued=o.limit!==undefined&&running>=o.limit;
    const entry: any={id,route,model:o.exposedModel,client:`${String(req.socket.remoteAddress||'').replace(/^::ffff:/,'')}:${req.socket.remotePort||0}`,since,stream,state: queued?'queued':'running'};
    const emit=(e: Omit<OriginEvent,'id'|'route'>)=>{try{o.onEvent?.({id,route,...e});}catch{}};
    const job: Job={id,route,signal:ctrl.signal,reason:'',usage:null,finished:false,end:()=>{},refuse:()=>{},failure:()=>{}};
    jobs.set(id,entry);
    const timer=setTimeout(()=>abort('timeout'),timeoutMs);
    function abort(reason: Job['reason']){
      if(!job.reason)job.reason=reason;
      ctrl.abort();
      // Na fila o executor nunca foi chamado: o pedido sai da fila e a resposta sai daqui.
      if(entry.state==='queued'&&!job.finished){queue.splice(queue.indexOf(entry),1);entry.state='cancelled';job.failure();}
    }
    entry.abort=abort;
    job.end=(error?: string)=>{
      if(job.finished)return;job.finished=true;clearTimeout(timer);jobs.delete(id);
      if(entry.state==='running'&&o.limit!==undefined){running--;entry.state='done';pump();}
      if(error)emit({kind:'erro',message:error});
      else emit({kind:'fim',ms:now()-since,...(job.usage?{tokens:{prompt:job.usage.prompt_tokens,completion:job.usage.completion_tokens}}:{})});
    };
    res.on('close',()=>{if(!res.writableFinished&&!job.finished){abort('client');job.end('Pedido cancelado.');}});
    emit({kind:'inicio'});
    // Resposta de erro ao cliente: JSON se ainda não há cabeçalho, evento SSE (sem [DONE]) se o stream já começou.
    job.refuse=(status: number,message: string,type: string)=>{
      job.end(message);
      if(res.destroyed)return;
      if(res.headersSent){res.write(`data: ${JSON.stringify({error:{message,type}})}\n\n`);res.end();}
      else fail(res,status,message,type);
    };
    job.failure=()=>job.reason==='timeout'?job.refuse(504,o.timeoutText,'timeout'):job.reason==='cancel'?job.refuse(502,'Pedido cancelado.','cancelled'):job.reason==='client'?job.end('Pedido cancelado.'):job.refuse(502,o.failureText,'upstream_error');
    // Falha do executor (rejeição ou throw síncrono): responde 500 de texto fixo e libera a vaga.
    const crashed=()=>{if(!job.finished)job.refuse(500,'Erro interno do repasse.','server_error');};
    entry.start=()=>{try{run(job).catch(crashed);}catch{crashed();}};
    if(queued)queue.push(entry);
    else{if(o.limit!==undefined)running++;entry.start();}
  }

  function handle(req: any,res: any,route: Route,body: any){
    const handler=route==='chat'?ex.chat:ex.decide;
    if(!handler){fail(res,404,route==='chat'?NOT_FOUND:NOT_FOUND_DECIDER);return;}
    const bad=ex.check?.(route,body);
    if(bad){fail(res,bad.status,bad.message);return;}
    if(o.limit!==undefined&&running>=o.limit&&queue.length>=maxQueue){fail(res,429,QUEUE_FULL,'rate_limit_exceeded');return;}
    const stream=ex.streamOf?ex.streamOf(route,body):false;
    startJob(req,res,route,stream,job=>handler.call(ex,job,req,res,body));
  }

  const server=http.createServer((req: any,res: any)=>{
    if(req.headers.origin||req.headers['sec-fetch-site']==='cross-site'){fail(res,403,'Pedido de navegador recusado.');return;}
    if(o.launcherKey!==null){
      const auth=String(req.headers.authorization||'');const token=auth.startsWith('Bearer ')?auth.slice(7).trim():'';
      if(!token||!sameSecret(token,o.launcherKey)){fail(res,401,'Chave ausente ou inválida. Use a chave do launcher (Copiar chave).','authentication_error');return;}
    }
    const url=String(req.url||'').split('?')[0];
    if(req.method==='GET'&&url==='/health'){send(res,200,{status:'ok'});return;}
    if(req.method==='GET'&&url==='/v1/models'){send(res,200,{object:'list',data:[{id:o.exposedModel,object:'model',owned_by:o.ownedBy}]});return;}
    const internal=()=>{try{fail(res,500,'Erro interno do repasse.','server_error');}catch{}};
    if(decider){
      if(req.method==='POST'&&url==='/v1/systemone'){readBody(req,res,body=>{try{handle(req,res,'decisions',body);}catch{internal();}});return;}
      if(url==='/v1/chat/completions'){fail(res,404,DECIDER_ONLY);return;}
      fail(res,404,NOT_FOUND_DECIDER);return;
    }
    if(req.method==='POST'&&url==='/v1/chat/completions'){readBody(req,res,body=>{try{handle(req,res,'chat',body);}catch{internal();}});return;}
    fail(res,404,NOT_FOUND);
  });
  server.requestTimeout=0;server.headersTimeout=10000;

  function cancel(id: number){const e=jobs.get(Number(id));if(!e)return false;e.abort('cancel');return true;}

  return {
    server,
    jobs:()=>[...jobs.values()].map(j=>({id:j.id,route:j.route,model:j.model,client:j.client,since:new Date(j.since).toISOString(),stream:j.stream,state:j.state as 'queued'|'running'})),
    cancel,
    listen(port: number,host: string){return new Promise<number>((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve(server.address().port);});});},
    close(){closed=true;for(const id of [...jobs.keys()])cancel(id);server.close();server.closeAllConnections?.();},
  };
}

module.exports={createOriginServer,originLogLine};
