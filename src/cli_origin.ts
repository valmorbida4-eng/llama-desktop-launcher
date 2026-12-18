'use strict';
// Executor de CLI do repasse: entrega cada pedido de chat ou de decisão ao programa da assinatura (cli_run) e devolve a
// resposta no formato OpenAI (chat) ou no do Decisor Jev (/v1/systemone). Sem ferramentas e sem imagens: só texto.
const {createOriginServer}=require('./origin_server');
const {runCli}=require('./cli_run');
const {programById}=require('./cli_programs');

const TOOLS_TEXT='A origem CLI não executa ferramentas. Para o OpenCode com ferramentas, use a origem API ou Local.';
const IMAGES_TEXT='A origem CLI só lê texto. Para imagens, use Local (modelo com visão) ou API.';
const KIND_TEXT='A origem CLI do Decisor só responde perguntas de escolha ou de sim/não.';
const CHOICE_TEXT='A pergunta de escolha precisa de opções (criteria).';
const MANY_TEXT='Envie no máximo 10 perguntas por pedido.';
const INCOMPLETE_TEXT='O modelo de decisão não respondeu a todas as perguntas.';
const MAX_QUESTIONS=10;

type CliOptions={role: 'chat'|'reviewer'|'decider'; exposedModel: string; program: string; resolved: {command: string; prefixArgs: string[]}; model: string;
  launcherKey: string|null; run?: typeof runCli; timeoutMs?: number; now?: ()=>number; onEvent?: (e: any)=>void};

function contentText(content: any): string {
  if(typeof content==='string')return content;
  if(Array.isArray(content))return content.map(p=>typeof p==='string'?p:p?.type==='text'?String(p.text||''):'').join('');
  return '';
}
// As mensagens viram um texto só: o opencode run recebe um prompt, não uma lista de papéis.
function promptFromMessages(messages: any): string {
  if(!Array.isArray(messages)||!messages.length)throw Error('messages precisa ser uma lista não vazia.');
  const label: Record<string,string>={system:'Sistema',developer:'Sistema',user:'Usuário',assistant:'Assistente',tool:'Ferramenta'};
  const parts=messages.map((m: any)=>{const role=label[m?.role];if(!role)throw Error(`Papel de mensagem inválido: ${m?.role}`);return {role,text:contentText(m.content)};});
  if(parts.length===1&&parts[0].role==='Usuário')return parts[0].text;
  return parts.map((p: any)=>`### ${p.role}\n${p.text}`).join('\n\n')+'\n\n### Assistente\n';
}

function chatRefusal(body: any): string|null {
  if(Array.isArray(body?.tools)&&body.tools.length)return TOOLS_TEXT;
  if(body&&'tool_choice' in body&&body.tool_choice!=null&&body.tool_choice!=='none')return TOOLS_TEXT;
  for(const m of Array.isArray(body?.messages)?body.messages:[])
    if(Array.isArray(m?.content)&&m.content.some((p: any)=>p?.type!=='text'&&!(typeof p==='string')))return IMAGES_TEXT;
  return null;
}

const options=(q: any): string[]=>Object.keys(q.criteria&&typeof q.criteria==='object'?q.criteria:{});
const unit={type:'number',minimum:0,maximum:1};

function decisionRequest(state: any,questions: Record<string,any>): {prompt: string; schema: object} {
  const props: Record<string,any>={},lines: string[]=[];
  for(const [k,q] of Object.entries(questions)){
    if(q.type==='noul'){
      props[k]={type:'object',properties:{yes:unit},required:['yes']};
      lines.push(`- "${k}" (sim/não): ${q.instructions||''}\n  Responda {"yes": probabilidade de sim, de 0 a 1}.`);
    }else{
      const opts=options(q);
      props[k]={type:'object',properties:{choice:{type:'string',enum:opts},confidence:unit},required:['choice','confidence']};
      const list=opts.map(n=>`    - ${n}${q.criteria[n]?`: ${q.criteria[n]}`:''}`).join('\n');
      lines.push(`- "${k}" (escolha): ${q.instructions||''}\n  Opções:\n${list}\n  Responda {"choice": uma das opções, "confidence": de 0 a 1}.`);
    }
  }
  const schema={type:'object',properties:props,required:Object.keys(questions),additionalProperties:false};
  const prompt=`Você é um decisor. Com base no estado abaixo, responda a cada pergunta.\n\nEstado (JSON):\n${JSON.stringify(state??null,null,2)}\n\nPerguntas:\n${lines.join('\n')}\n\nEsquema JSON da resposta:\n${JSON.stringify(schema)}\n\nResponda somente com um objeto JSON que siga o esquema, com uma chave por pergunta, sem texto antes ou depois.`;
  return {prompt,schema};
}

const inUnit=(n: any)=>typeof n==='number'&&n>=0&&n<=1;
function toJevAnswers(questions: Record<string,any>,raw: any): Record<string,any>|null {
  if(!raw||typeof raw!=='object')return null;
  const out: Record<string,any>={};
  for(const [k,q] of Object.entries(questions)){
    const a=Object.hasOwn(raw,k)?raw[k]:null;
    if(!a||typeof a!=='object')return null;
    if(q.type==='noul'){if(!inUnit(a.yes))return null;out[k]={type:'noul',noul:a.yes};continue;}
    const opts=options(q);
    if(typeof a.choice!=='string'||!opts.includes(a.choice)||!inUnit(a.confidence))return null;
    const rest=opts.length>1?(1-a.confidence)/(opts.length-1):0,probabilities: Record<string,number>={};
    for(const n of opts)probabilities[n]=n===a.choice?(opts.length>1?a.confidence:1):rest;
    out[k]={type:'choice',choice:a.choice,confidence:a.confidence,probabilities};
  }
  return out;
}

// Primeiro objeto JSON equilibrado do texto (tolera cerca ```json e conversa em volta).
function extractJson(text: string): any {
  for(let s=text.indexOf('{');s>=0;s=text.indexOf('{',s+1)){
    let depth=0,str=false,esc=false;
    for(let i=s;i<text.length;i++){
      const c=text[i];
      if(str){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')str=false;continue;}
      if(c==='"')str=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){
        try{const j=JSON.parse(text.slice(s,i+1));if(j&&typeof j==='object')return j;}catch{}
        break;
      }
    }
  }
  return null;
}

const usageOf=(u: any)=>u?{prompt_tokens:u.prompt,completion_tokens:u.completion,total_tokens:u.prompt+u.completion}:null;

function createCliOrigin(o: CliOptions) {
  const run=o.run||runCli,label=programById(o.program).label;

  // Falha do programa: CliFailure responde com o status e a mensagem dele; cancelamento e erro desconhecido, pelo job.
  const onError=(job: any,e: any)=>{
    if(job.finished)return;
    if(e?.name==='CliFailure')job.refuse(e.status,e.message,e.status===429?'rate_limit_exceeded':'upstream_error');
    else job.failure();
  };

  async function chat(job: any,_req: any,res: any,body: any){
    const stream=body.stream===true,cid=`chatcmpl-cli-${job.id}`,created=Math.floor((o.now||Date.now)()/1000);
    const chunk=(delta: any,finish: string|null=null,extra: any={})=>`data: ${JSON.stringify({id:cid,object:'chat.completion.chunk',created,model:o.exposedModel,choices:[{index:0,delta,finish_reason:finish}],...extra})}\n\n`;
    let opened=false;
    const open=()=>{if(opened)return;opened=true;res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store',connection:'keep-alive'});res.write(chunk({role:'assistant',content:''}));};
    try{
      const r=await run({program:o.program,resolved:o.resolved,model:o.model,prompt:promptFromMessages(body.messages),stream,signal:job.signal,
        ...(stream?{onText:(t: string)=>{if(job.finished||res.destroyed||!t)return;open();res.write(chunk({content:t}));}}:{})});
      if(job.finished)return;
      const usage=usageOf(r.usage);job.usage=usage?{prompt_tokens:usage.prompt_tokens,completion_tokens:usage.completion_tokens}:null;
      if(stream){
        if(!opened){open();if(r.text)res.write(chunk({content:r.text}));}
        res.write(chunk({},'stop',usage?{usage}:{}));job.end();res.end('data: [DONE]\n\n');return;
      }
      job.end();
      res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
      res.end(JSON.stringify({id:cid,object:'chat.completion',created,model:o.exposedModel,choices:[{index:0,message:{role:'assistant',content:r.text},finish_reason:'stop'}],...(usage?{usage}:{})}));
    }catch(e: any){onError(job,e);}
  }

  async function decide(job: any,_req: any,res: any,body: any){
    const q=body.questions,{prompt,schema}=decisionRequest(body.state,q);
    try{
      const r=await run({program:o.program,resolved:o.resolved,model:o.model,prompt,schema,stream:false,signal:job.signal});
      if(job.finished)return;
      const answers=toJevAnswers(q,r.json??extractJson(String(r.text||'')));
      if(!answers){job.refuse(502,INCOMPLETE_TEXT,'upstream_error');return;}
      const usage=usageOf(r.usage);if(usage)job.usage={prompt_tokens:usage.prompt_tokens,completion_tokens:usage.completion_tokens};
      job.end();
      res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify({answers}));
    }catch(e: any){onError(job,e);}
  }

  const executor={
    check(route: 'chat'|'decisions',body: any){
      if(route==='chat'){
        if(!Array.isArray(body?.messages)||!body.messages.length)return {status:400,message:'messages precisa ser uma lista não vazia.'};
        const refusal=chatRefusal(body);
        if(refusal)return {status:400,message:refusal};
        try{promptFromMessages(body.messages);}catch(e: any){return {status:400,message:e.message};}
        return null;
      }
      const q=body?.questions;
      if(!q||typeof q!=='object'||Array.isArray(q)||!Object.keys(q).length)return {status:400,message:'questions precisa ser um objeto com ao menos uma pergunta.'};
      const list: any[]=Object.values(q);
      if(list.length>MAX_QUESTIONS)return {status:400,message:MANY_TEXT};
      if(list.some(x=>x?.type!=='choice'&&x?.type!=='noul'))return {status:400,message:KIND_TEXT};
      if(list.some(x=>x?.type==='choice'&&!Object.keys(x.criteria&&typeof x.criteria==='object'&&!Array.isArray(x.criteria)?x.criteria:{}).length))return {status:400,message:CHOICE_TEXT};
      return null;
    },
    streamOf:(route: 'chat'|'decisions',body: any)=>route==='chat'&&body?.stream===true,
    chat,decide,
  };

  return createOriginServer({role:o.role,exposedModel:o.exposedModel,ownedBy:o.program,launcherKey:o.launcherKey,
    timeoutText:`Tempo esgotado: o ${label} demorou mais de 10 minutos.`,failureText:`O ${label} falhou ao responder (código ?).`,
    executor,limit:2,maxQueue:32,timeoutMs:o.timeoutMs??600000,now:o.now,onEvent:o.onEvent});
}

module.exports={promptFromMessages,chatRefusal,decisionRequest,toJevAnswers,createCliOrigin};
