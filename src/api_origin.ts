'use strict';
// Repasse de chat: servidor compatível com OpenAI no host/porta da função local, que entrega cada pedido a um provedor
// de API de nuvem (Bearer + formato de chat da OpenAI). O cliente continua usando o mesmo endereço e o mesmo nome de modelo.
// A parte HTTP (rotas, chave, jobs, prazo, fila) vive em origin_server; aqui fica o executor que fala com o provedor.
// O corpo de erro do provedor nunca é repassado (pode ecoar a chave): o cliente, o log e os eventos só veem textos fixos.
const {once}=require('node:events');
const {providerFailure,networkFailure}=require('./api_providers');
const {createOriginServer,originLogLine}=require('./origin_server');

const MAX_ERROR_BODY=16*1024;

type OriginEvent={id: number; kind: 'inicio'|'fim'|'erro'; route: 'chat'|'decisions'; ms?: number; tokens?: {prompt?: number; completion?: number}; message?: string};
type Provider={id: string; label: string; baseUrl: string};
type Options={role: 'chat'|'reviewer'|'decider'; exposedModel: string; provider: Provider; model: string; providerKey: string; launcherKey: string|null;
  timeoutMs?: number; now?: ()=>number; onEvent?: (e: OriginEvent)=>void};

// Lê no máximo `max` bytes do corpo e descarta o resto: só serve para detectar sinal de limite/saldo.
async function readPrefix(body: any,max: number): Promise<string> {
  if(!body)return '';
  const reader=body.getReader(),parts: Uint8Array[]=[];let size=0;
  try{while(size<max){const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length;}}
  finally{try{await reader.cancel();}catch{}}
  return Buffer.concat(parts).subarray(0,max).toString('utf8');
}

function createApiOrigin(o: Options) {
  const label=o.provider.label;

  // Lê a resposta JSON do provedor (HTTP ok). Devolve null depois de responder ao cliente com o erro de texto fixo.
  async function readJson(up: any,job: any): Promise<{text: string; json: any}|null>{
    const text=await up.text();let json: any;
    try{json=JSON.parse(text);}catch{job.refuse(502,networkFailure(label),'upstream_error');return null;}
    if(json&&json.error){job.refuse(502,providerFailure(label,200,text.slice(0,MAX_ERROR_BODY)),'upstream_error');return null;}
    return {text,json};
  }

  async function callProvider(job: any,ctrl: AbortController,path: string,payload: any){
    try{
      return await fetch(`${o.provider.baseUrl}${path}`,{method:'POST',redirect:'error',signal:ctrl.signal,
        headers:{'content-type':'application/json',authorization:`Bearer ${o.providerKey}`},body:JSON.stringify(payload)});
    }catch{job.failure();return null;}
  }

  // Controlador próprio, ligado ao sinal do job (cancelar, cliente, prazo e close): também aborta o fetch ao provedor.
  function linked(job: any){const ctrl=new AbortController();job.signal.addEventListener('abort',()=>ctrl.abort(),{once:true});if(job.signal.aborted)ctrl.abort();return ctrl;}

  async function decide(job: any,_req: any,res: any,body: any){
    const q=body.questions,ctrl=linked(job);
    const up=await callProvider(job,ctrl,'/decisions',{model:o.model,state:body.state,questions:q});
    if(!up)return;
    try{
      if(!up.ok){
        const text=await readPrefix(up.body,MAX_ERROR_BODY);
        job.refuse(up.status===429?429:502,providerFailure(label,up.status,text),up.status===429?'rate_limit_exceeded':'upstream_error');return;
      }
      const r=await readJson(up,job);if(!r)return;
      const answers=r.json?.answers;
      const complete=answers&&typeof answers==='object'&&Object.keys(q).every(k=>Object.hasOwn(answers,k)&&answers[k]&&typeof answers[k]==='object'&&answers[k].type!=='refusal');
      if(!complete){job.refuse(502,'O modelo de decisão não respondeu a todas as perguntas.','upstream_error');return;}
      job.end();
      res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify({answers}));
    }catch{if(!job.finished)job.failure();}
  }

  async function chat(job: any,_req: any,res: any,body: any){
    const stream=body.stream===true,ctrl=linked(job);
    const up=await callProvider(job,ctrl,'/chat/completions',{...body,model:o.model});
    if(!up)return;
    try{
      if(!up.ok){
        const text=await readPrefix(up.body,MAX_ERROR_BODY);
        job.refuse(up.status===429?429:502,providerFailure(label,up.status,text),up.status===429?'rate_limit_exceeded':'upstream_error');return;
      }
      // Com stream pedido, só um corpo text/event-stream é repassado linha a linha; qualquer outro tipo é tratado como resposta comum.
      if(!stream||!/text\/event-stream/i.test(String(up.headers.get('content-type')||''))){
        const r=await readJson(up,job);if(!r)return;
        job.usage=r.json?.usage||null;job.end();
        res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(r.text);return;
      }
      res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store',connection:'keep-alive'});
      const write=async(s: string)=>{if(!res.write(s))await once(res,'drain',{signal:ctrl.signal});};
      const decoder=new TextDecoder();let buffer='';
      // Devolve false quando a linha era um erro do provedor (stream encerrado).
      const handle=async(line: string): Promise<boolean>=>{
        if(line.startsWith('data:')&&(line.includes('"error"')||line.includes('"usage"'))){
          let parsed: any;try{parsed=JSON.parse(line.slice(5));}catch{parsed=null;}
          if(parsed&&parsed.error){job.reason='upstream-error';job.refuse(502,providerFailure(label,200,line.slice(5,MAX_ERROR_BODY)),'upstream_error');ctrl.abort();return false;}
          if(parsed&&parsed.usage)job.usage=parsed.usage;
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
      job.end();res.end();
    }catch{if(!job.finished)job.failure();}
  }

  const executor={
    // Mesmas validações de corpo de antes (400), feitas antes de criar o job.
    check(route: 'chat'|'decisions',body: any){
      if(route==='chat'){
        if(!Array.isArray(body?.messages)||!body.messages.length)return {status:400,message:'messages precisa ser uma lista não vazia.'};
        return null;
      }
      const q=body?.questions;
      if(!q||typeof q!=='object'||Array.isArray(q)||!Object.keys(q).length)return {status:400,message:'questions precisa ser um objeto com ao menos uma pergunta.'};
      return null;
    },
    streamOf:(route: 'chat'|'decisions',body: any)=>route==='chat'&&body?.stream===true,
    chat,decide,
  };

  return createOriginServer({role:o.role,exposedModel:o.exposedModel,ownedBy:o.provider.id,launcherKey:o.launcherKey,
    timeoutText:`Tempo esgotado: a ${label} demorou mais de 10 minutos.`,failureText:networkFailure(label),executor,
    timeoutMs:o.timeoutMs,now:o.now,onEvent:o.onEvent});
}

module.exports={createApiOrigin,originLogLine};
