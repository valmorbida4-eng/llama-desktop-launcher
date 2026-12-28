'use strict';
// Modo conjunto: um servidor sem modelo que passa cada pedido pelo Decisor, Principal e Revisor e devolve uma resposta só.
// Esta parte é pura (sem rede): monta o estado para o Decisor, interpreta o Revisor e monta as mensagens de conferência/refação.

const MODEL_ID='conjunto';
const PORTS=Object.freeze({first:8200,last:8209});
const DECIDE_THRESHOLD=0.5;
const JUDGE_THRESHOLD=0.8;

const DECIDE_INSTRUCTIONS="How should the answer to the user's last request be handled?";
const DECIDE_CRITERIA=Object.freeze({
  direct:'greeting, thanks, small talk, a simple translation, or a trivial question with one obvious well-known answer',
  check:'math or calculations, code, health or medicine, law, money or finance, or specific facts, numbers, dates or lists where a wrong answer is likely or costly'});
const JUDGE_INSTRUCTIONS='Check the assistant answer against the user request.';
const JUDGE_CRITERIA=Object.freeze({
  approved:'the answer is correct and complete: no wrong calculation, no factual error, no bug, nothing made up, nothing asked left out',
  rejected:'the answer has a wrong calculation or number, a factual error, buggy code, made-up information, or misses part of the request'});
const REVIEWER_SYSTEM='Você confere a resposta de outro modelo. Comece com APROVADO se ela estiver correta e completa, ou com PROBLEMAS: seguido da lista do que está errado ou faltando. Não reescreva a resposta.';
const JUDGE_NOTE='Um verificador automático reprovou a resposta, sem dizer o motivo. Confira fatos, números e se tudo o que foi pedido foi atendido.';
// Textos fixos para o cliente quando o pedido falha: o detalhe (que pode trazer resposta crua de outro servidor) fica no Registro do motor.
const CLIENT_FAILURE='O Principal falhou ao responder. Veja o Registro do motor do launcher.';
const CLIENT_TIMEOUT='Tempo esgotado: o Principal demorou mais que o prazo da etapa. Veja o Registro do motor do launcher.';
const REVIEW_UNPARSED='O Revisor respondeu fora do formato; a resposta saiu sem conferência.';

function contentText(content: any): string {
  if(typeof content==='string')return content;
  if(Array.isArray(content))return content.map(p=>typeof p==='string'?p:p?.type==='text'?String(p.text||''):'').join('');
  return '';
}

// Resumo da conversa para o Decisor: mensagens mais recentes, limitado a maxChars (corta pelo começo).
const LABELS={
  pt:{system:'Sistema',developer:'Sistema',user:'Usuário',assistant:'Assistente',tool:'Ferramenta'},
  en:{system:'System',developer:'System',user:'User',assistant:'Assistant',tool:'Tool'}} as Record<string,Record<string,string>>;
function conversationState(messages: any[], maxChars=6000, lang: 'pt'|'en'='pt'): string {
  const label=LABELS[lang];
  const lines: string[]=[];
  for(const m of Array.isArray(messages)?messages:[]){const role=label[m?.role];if(role)lines.push(`${role}: ${contentText(m.content)}`);}
  while(lines.length>1&&lines.join('\n').length>maxChars)lines.shift();
  const text=lines.join('\n');
  return text.length>maxChars?text.slice(text.length-maxChars):text;
}

function decideBody(state: string) {
  return {state,questions:{conferir:{type:'choice' as const,instructions:DECIDE_INSTRUCTIONS,criteria:DECIDE_CRITERIA}}};
}
function judgeBody(request: string, answer: string) {
  return {state:{pedido:request,resposta:answer},questions:{aprovada:{type:'choice' as const,instructions:JUDGE_INSTRUCTIONS,criteria:JUDGE_CRITERIA}}};
}

// Texto fora do formato conta como aprovado (parsed=false) para não refazer sem motivo.
function parseReview(text: string): {approved: boolean; parsed: boolean; problems: string} {
  const lines=String(text||'').split(/\r?\n/);
  const i=lines.findIndex(l=>l.trim());
  if(i<0)return {approved:true,parsed:false,problems:''};
  const first=lines[i].trim();
  if(/^APROVADO/i.test(first))return {approved:true,parsed:true,problems:''};
  const m=/^PROBLEMAS\s*:?\s*(.*)$/i.exec(first);
  if(m)return {approved:false,parsed:true,problems:[m[1],...lines.slice(i+1)].join('\n').trim()};
  return {approved:true,parsed:false,problems:''};
}

function reviewMessages(messages: any[], draft: string): any[] {
  return [{role:'system',content:REVIEWER_SYSTEM},{role:'user',content:`Pedido:\n${conversationState(messages)}\n\nResposta a conferir:\n${draft}`}];
}
function redoMessages(messages: any[], draft: string, note: string): any[] {
  return [...messages,{role:'assistant',content:draft},{role:'user',content:`Um revisor apontou problemas na sua resposta anterior:\n${note}\nResponda de novo ao pedido, corrigindo esses pontos. Escreva só a nova resposta.`}];
}

// Linhas do Registro do motor para um evento do conjunto: uma por pedido concluído, mais cada aviso e cada erro.
function eventLogLines(ev: {id: number; stage: string; info?: any}, mode: 'trio'|'revisor'|'juiz'): string[] {
  const head=`[conjunto] pedido ${ev.id}:`,info=ev.info||{};
  const pct=(n: number)=>`${Math.round(n*100)}%`;
  if(ev.stage==='erro')return [`${head} erro: ${info.message||'falha sem detalhe'}`];
  if(ev.stage!=='pronto')return [];
  const parts: string[]=[];
  if(mode==='trio'){
    if(typeof info.confianca==='number'&&!info.conferir)parts.push(`direto (${pct(info.confianca)})`);
    else parts.push(typeof info.confianca==='number'?`decisor conferir (${pct(info.confianca)})`:'decisor sem resposta, conferir');
  }
  if(info.conferir){
    const who=mode==='juiz'?'juiz':'revisor';
    if(!info.conferido)parts.push(`${who} sem conferência`);
    else parts.push(`${who} ${info.refeito?'reprovado':'aprovado'}${mode==='juiz'&&typeof info.confianca==='number'?` (${pct(info.confianca)})`:''}`);
    parts.push(`refeito ${info.refeito?'sim':'não'}`);
  }
  const lines=[`${head} ${parts.join(' · ')}`];
  if(info.aviso)lines.push(`${head} aviso: ${info.aviso}`);
  return lines;
}

// ---- Servidor: no molde do repasse de origem (chave, fila, cancelamento, jobs()); só conhece host:port das funções. ----
const http=require('node:http');
const crypto=require('node:crypto');
const {once}=require('node:events');

const MAX_BODY=4*1024*1024;
const MAX_QUEUE=32;
const DEFAULT_TIMEOUT=10*60*1000;

type RoleTarget={host: string; port: number; model?: string; limit: number; temperature?: number};
type Stage='fila'|'decisor'|'principal'|'revisor'|'juiz'|'refazendo'|'pronto'|'erro';
type Info={conferir: boolean|null; confianca: number|null; conferido: boolean; refeito: boolean; aviso?: string};

function sameSecret(a: string,b: string){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}

// Endereço de escuta "todas as interfaces" não serve para conectar (no Windows falha): usa o loopback.
function roleUrl(t: RoleTarget, path: string){
  const host=t.host==='0.0.0.0'||!t.host?'127.0.0.1':t.host==='::'?'::1':t.host;
  return `http://${host.includes(':')?`[${host}]`:host}:${t.port}${path}`;
}

// Limitador de uma função: no máximo `limit` chamadas ao mesmo tempo; as outras esperam (e saem se o pedido for abortado).
function createLimiter(limit: number){
  let active=0;const queue: (()=>void)[]=[];
  const next=()=>{while(active<limit&&queue.length)queue.shift()();};
  return {
    waiting:()=>queue.length,
    acquire(signal: AbortSignal,onQueued: ()=>void){
      return new Promise<()=>void>((resolve,reject)=>{
        const grant=()=>{active++;let done=false;resolve(()=>{if(done)return;done=true;active--;next();});};
        if(active<limit){grant();return;}
        const onAbort=()=>{const i=queue.indexOf(entry);if(i>=0)queue.splice(i,1);reject(signal.reason);};
        const entry=()=>{signal.removeEventListener('abort',onAbort);grant();};
        signal.addEventListener('abort',onAbort,{once:true});
        queue.push(entry);onQueued();
      });
    },
  };
}

// Corpo JSON de uma função; erro HTTP vira exceção com a mensagem que ela mandou.
async function readJson(res: any,label: string){
  const text=await res.text();let j: any=null;try{j=JSON.parse(text);}catch{}
  if(!res.ok)throw Error(`${label}: ${j?.error?.message||text.trim().slice(0,300)||`HTTP ${res.status}`}`);
  if(!j||typeof j!=='object')throw Error(`${label}: resposta não é JSON.`);
  return j;
}
function probOf(j: any,name: string,option: string){const n=j?.answers?.[name]?.probabilities?.[option];if(typeof n!=='number'||!(n>=0&&n<=1))throw Error(`Decisor: resposta sem ${option} para ${name}.`);return n;}

function createConjunto(o: {key: string; principal: RoleTarget; reviewer?: RoleTarget; decider?: RoleTarget; useDecider: boolean; useReviewer: boolean; timeoutMs?: number; onEvent?: (e: {id: number; stage: Stage; info?: any; tag?: string})=>void; now?: ()=>number}){
  if(!o.useDecider&&!o.useReviewer)throw Error('O modo conjunto precisa do Revisor, do Decisor ou dos dois.');
  if(o.useReviewer&&!o.reviewer)throw Error('O Revisor não está iniciado.');
  if(o.useDecider&&!o.decider)throw Error('O Decisor não está iniciado.');
  if(!o.principal)throw Error('O Principal não está iniciado.');
  const mode: 'trio'|'revisor'|'juiz'=o.useDecider&&o.useReviewer?'trio':o.useReviewer?'revisor':'juiz';
  const timeoutMs=o.timeoutMs||DEFAULT_TIMEOUT,now=o.now||Date.now;
  const lim=(t?: RoleTarget)=>createLimiter(Math.max(1,Math.floor(Number(t?.limit))||1));
  const limiters={principal:lim(o.principal),revisor:lim(o.reviewer),decisor:lim(o.decider)};
  const waiting=()=>limiters.principal.waiting()+limiters.revisor.waiting()+limiters.decisor.waiting();
  const jobs=new Map<number,any>();let nextId=1;

  const emit=(job: any,stage: Stage,info?: any)=>{job.stage=stage;try{o.onEvent?.({id:job.id,stage,info,...(job.tag?{tag:job.tag}:{})});}catch{}};

  // Uma etapa numa função: espera a vez na fila dela; o prazo só começa quando sai da fila.
  async function step<T>(job: any,role: 'principal'|'revisor'|'decisor',stage: Stage,label: string,fn: (signal: AbortSignal)=>Promise<T>): Promise<T>{
    const release=await limiters[role].acquire(job.ctrl.signal,()=>emit(job,'fila'));
    emit(job,stage);
    const timer=new AbortController();
    const t=setTimeout(()=>timer.abort(Error(`Tempo esgotado: ${label}.`)),timeoutMs);
    try{return await fn(AbortSignal.any([job.ctrl.signal,timer.signal]));}
    catch(e: any){
      if(job.ctrl.signal.aborted)throw e;
      if(timer.signal.aborted)throw timer.signal.reason;
      throw e?.name==='TypeError'&&e.cause?Error(`${label} não respondeu: ${e.cause.message||e.message}`):e;
    }
    finally{clearTimeout(t);release();}
  }
  const postTo=(t: RoleTarget,path: string,body: any,signal: AbortSignal)=>fetch(roleUrl(t,path),{method:'POST',signal,
    headers:{'content-type':'application/json',authorization:`Bearer ${o.key}`},body:JSON.stringify(body)});
  const askPrincipal=(job: any,{stream_options,...body}: any,stage: Stage='principal')=>step(job,'principal',stage,'Principal',
    async s=>readJson(await postTo(o.principal,'/v1/chat/completions',{...body,model:o.principal.model,stream:false},s),'Principal'));
  const askDecider=(job: any,stage: Stage,body: any,name: string,option: string)=>step(job,'decisor',stage,'Decisor',
    async s=>probOf(await readJson(await postTo(o.decider,'/v1/systemone',body,s),'Decisor'),name,option));
  const askReviewer=(job: any,messages: any[])=>step(job,'revisor','revisor','Revisor',
    async s=>contentText((await readJson(await postTo(o.reviewer,'/v1/chat/completions',{model:o.reviewer.model,messages,stream:false,...(o.reviewer.temperature===undefined?{}:{temperature:o.reviewer.temperature})},s),'Revisor'))?.choices?.[0]?.message?.content));

  function send(res: any,status: number,payload: any){if(res.headersSent){res.end();return;}res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(payload));}
  const fail=(res: any,status: number,message: string,type='invalid_request_error')=>send(res,status,{error:{message,type}});

  // Resposta já pronta em stream de um bloco só: texto (ou tool_calls), fim com x_conjunto e [DONE].
  function sendStream(res: any,data: any,info: Info){
    const choice=data?.choices?.[0]||{},msg=choice.message||{};
    const base={id:data?.id||'chatcmpl-conjunto',object:'chat.completion.chunk',created:data?.created||Math.floor(now()/1000),model:data?.model||MODEL_ID};
    const delta: any={role:'assistant',content:msg.content??''};
    if(Array.isArray(msg.tool_calls)&&msg.tool_calls.length)delta.tool_calls=msg.tool_calls.map((c: any,index: number)=>({index,...c}));
    const line=(x: any)=>`data: ${JSON.stringify(x)}\n\n`;
    res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store',connection:'keep-alive'});
    res.write(line({...base,choices:[{index:0,delta,finish_reason:null}]}));
    res.write(line({...base,choices:[{index:0,delta:{},finish_reason:choice.finish_reason||'stop'}],...(data?.usage?{usage:data.usage}:{}),x_conjunto:info}));
    res.end('data: [DONE]\n\n');
  }

  // Sem conferência e com stream: repassa o stream do Principal como veio.
  const passthrough=(job: any,res: any,body: any)=>step(job,'principal','principal','Principal',async s=>{
    const up=await postTo(o.principal,'/v1/chat/completions',{...body,model:o.principal.model},s);
    if(!up.ok)await readJson(up,'Principal');
    res.writeHead(200,{'content-type':up.headers.get('content-type')||'text/event-stream','cache-control':'no-store'});
    for await(const chunk of up.body as any){if(!res.write(chunk))await once(res,'drain',{signal:s});}
    res.end();
  });

  async function pipeline(job: any,res: any,body: any){
    const messages=body.messages,wantsStream=body.stream===true;
    const info: Info={conferir:true,confianca:null,conferido:false,refeito:false};
    const warn=(text: string)=>{info.aviso=info.aviso?`${info.aviso} · ${text}`:text;};
    if(mode==='trio'){
      try{info.confianca=await askDecider(job,'decisor',decideBody(conversationState(messages,6000,'en')),'conferir','check');info.conferir=info.confianca>=DECIDE_THRESHOLD;emit(job,'decisor',{conferir:info.conferir,confianca:info.confianca});}
      catch(e: any){if(job.ctrl.signal.aborted)throw e;warn(`${e.message} Conferindo por segurança.`);}
    }
    if(!info.conferir&&wantsStream){await passthrough(job,res,body);return info;}
    let data=await askPrincipal(job,body);
    const msg=data?.choices?.[0]?.message;
    if(info.conferir&&!(Array.isArray(msg?.tool_calls)&&msg.tool_calls.length)){
      const draft=contentText(msg?.content);let note='';
      try{
        if(mode==='juiz'){info.confianca=await askDecider(job,'juiz',judgeBody(conversationState(messages),draft),'aprovada','approved');if(info.confianca<JUDGE_THRESHOLD)note=JUDGE_NOTE;info.conferido=true;}
        else{
          // Fora do formato APROVADO/PROBLEMAS: não refaz, mas avisa que a resposta não foi conferida.
          const review=parseReview(await askReviewer(job,reviewMessages(messages,draft)));
          if(!review.parsed)warn(REVIEW_UNPARSED);
          else{if(!review.approved)note=review.problems||'Problemas não detalhados.';info.conferido=true;}
        }
      }catch(e: any){if(job.ctrl.signal.aborted)throw e;warn(`${e.message} Resposta entregue sem conferência.`);}
      if(note){data=await askPrincipal(job,{...body,messages:redoMessages(messages,draft,note)},'refazendo');info.refeito=true;}
    }
    if(wantsStream)sendStream(res,data,info);else send(res,200,{...data,x_conjunto:info});
    return info;
  }

  function cancel(id: number){
    const job=jobs.get(Number(id));if(!job)return false;
    jobs.delete(job.id);job.ctrl.abort(Error('Pedido cancelado.'));
    try{job.res.destroy();}catch{}
    return true;
  }

  function completion(req: any,res: any,body: any){
    if(!Array.isArray(body?.messages)||!body.messages.length){fail(res,400,'messages precisa ser uma lista não vazia.');return;}
    if(waiting()>=MAX_QUEUE){fail(res,429,'Fila cheia.','rate_limit_exceeded');return;}
    const id=nextId++;
    const job: any={id,res,ctrl:new AbortController(),stage:'fila',since:now(),
      tag:String(req.headers['x-conjunto-tag']||'').slice(0,100)||undefined,
      client:`${String(req.socket.remoteAddress||'').replace(/^::ffff:/,'')}:${req.socket.remotePort||0}`};
    jobs.set(id,job);
    res.on('close',()=>{if(!res.writableFinished&&jobs.has(id))cancel(id);});
    pipeline(job,res,body).then(info=>{jobs.delete(id);emit(job,'pronto',info);},(e: any)=>{
      const cancelled=job.ctrl.signal.aborted;jobs.delete(id);
      const message=cancelled?'Pedido cancelado.':String(e?.message||e);
      emit(job,'erro',{message});
      if(cancelled)return;
      // O detalhe da exceção vai só para o Registro do motor (evento 'erro'); o cliente recebe um texto fixo.
      const client=/^Tempo esgotado/.test(message)?CLIENT_TIMEOUT:CLIENT_FAILURE;
      // Stream já começou: o erro vai como evento SSE, para Aider/OpenCode não tomarem a resposta como completa.
      if(res.headersSent){try{res.end(`\n\ndata: ${JSON.stringify({error:{message:client,type:'conjunto_error'}})}\n\n`);}catch{}return;}
      fail(res,502,client,'upstream_error');
    });
  }

  const server=http.createServer((req: any,res: any)=>{
    // Sem navegador de outro site e sempre com a chave do launcher, em qualquer escopo.
    if(req.headers.origin||req.headers['sec-fetch-site']==='cross-site'){fail(res,403,'Pedido de navegador recusado.');return;}
    const auth=String(req.headers.authorization||'');const token=auth.startsWith('Bearer ')?auth.slice(7).trim():'';
    if(!token||!sameSecret(token,o.key)){fail(res,401,'Chave ausente ou inválida. Use a chave do launcher (Copiar chave).','authentication_error');return;}
    const url=String(req.url||'').split('?')[0];
    if(req.method==='GET'&&url==='/v1/models'){send(res,200,{object:'list',data:[{id:MODEL_ID,object:'model',owned_by:'launcher'}]});return;}
    if(req.method==='POST'&&url==='/v1/chat/completions'){
      let raw='',size=0;req.setEncoding('utf8');
      req.on('data',(c: string)=>{size+=c.length;if(size>MAX_BODY){fail(res,413,'Pedido grande demais.');req.destroy();return;}raw+=c;});
      req.on('end',()=>{if(res.headersSent)return;let body: any;try{body=JSON.parse(raw);}catch{fail(res,400,'JSON inválido.');return;}completion(req,res,body);});
      return;
    }
    fail(res,404,'Rota inexistente. Use /v1/models ou /v1/chat/completions.');
  });
  server.requestTimeout=0;server.headersTimeout=10000;

  return {
    server,
    mode:()=>mode,
    jobs:()=>[...jobs.values()].map(j=>({id:j.id,client:j.client,since:new Date(j.since).toISOString(),stage:j.stage as Stage})),
    cancel,
    listen(port: number,host: string){return new Promise<number>((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve(server.address().port);});});},
    close(){for(const id of [...jobs.keys()])cancel(id);server.close();server.closeAllConnections?.();},
  };
}

module.exports={MODEL_ID,PORTS,DECIDE_THRESHOLD,JUDGE_THRESHOLD,DECIDE_CRITERIA,JUDGE_CRITERIA,JUDGE_NOTE,conversationState,decideBody,judgeBody,parseReview,eventLogLines,reviewMessages,redoMessages,createConjunto};
