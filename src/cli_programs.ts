'use strict';
// Tabela de programas da origem CLI (Claude Code, Codex, OpenCode, Antigravity): onde ficam, como são chamados,
// com que ambiente e como conferir o isolamento. Só funções puras: quem roda o processo é o cli_run.
// Valores conferidos na sondagem: docs/superpowers/notes/2026-12-18-cli-sondagem.md.
const fs=require('node:fs');
const path=require('node:path');

type ProgramId='claude'|'codex'|'opencode'|'agy';
type Program={id: ProgramId; label: string; loginCommand: string; supported: boolean};
type Env=Record<string,string|undefined>;
type Resolved={command: string; prefixArgs: string[]};
type Invocation={args: string[]; stdin: string; files: Record<string,string>; outFile?: string};

const PROGRAMS: readonly Program[]=Object.freeze([
  {id:'claude',label:'Claude Code',loginCommand:'claude auth login',supported:true},
  {id:'codex',label:'Codex',loginCommand:'codex login',supported:true},
  {id:'opencode',label:'OpenCode',loginCommand:'opencode auth login',supported:true},
  {id:'agy',label:'Antigravity',loginCommand:'agy login',supported:false},
] as Program[]);
const PROGRAM_IDS: readonly ProgramId[]=PROGRAMS.map(p=>p.id);

function programById(id: string): Program {
  const p=PROGRAMS.find(x=>x.id===id);
  if(!p)throw Error(`Programa desconhecido: ${id}.`);
  return p;
}

// O Antigravity fica fora desta versão: não deu para provar que as ferramentas ficam desligadas (religar numa 0.31.x).
const UNSUPPORTED_TEXT='O Antigravity ainda não é suportado pela origem CLI: não foi possível confirmar que as ferramentas ficam desligadas.';
function unsupportedReason(id: string): string|null {
  const p=PROGRAMS.find(x=>x.id===id);
  return p&&!p.supported?UNSUPPORTED_TEXT:null;
}

function envGet(env: Env,name: string,platform: string): string {
  if(platform!=='win32')return String(env[name]||'');
  const k=Object.keys(env).find(x=>x.toLowerCase()===name.toLowerCase());
  return k?String(env[k]||''):'';
}

function resolveProgram(id: ProgramId,env: Env=process.env,platform: string=process.platform,exists: (f: string)=>boolean=f=>fs.existsSync(f)): Resolved|null {
  const win=platform==='win32',p=win?path.win32:path.posix;
  // PATH sem entradas vazias, "." ou relativas.
  const dirs=envGet(env,'PATH',platform).split(win?';':':').filter(d=>d&&d!=='.'&&p.isAbsolute(d));
  const first=(files: string[])=>files.find(f=>exists(f));
  const one=(f: string|undefined): Resolved|null=>f?{command:f,prefixArgs:[]}:null;
  const home=win?envGet(env,'USERPROFILE',platform):envGet(env,'HOME',platform);
  if(win){
    if(id==='claude'){
      const files=dirs.flatMap(d=>[p.join(d,'claude.exe'),p.join(d,'node_modules','@anthropic-ai','claude-code','bin','claude.exe')]);
      if(home)files.push(p.join(home,'.local','bin','claude.exe'));
      return one(first(files));
    }
    if(id==='codex'){
      for(const d of dirs){
        const js=p.join(d,'node_modules','@openai','codex','bin','codex.js');
        if(!exists(js))continue;
        const node=first([...dirs.map(x=>p.join(x,'node.exe')),p.join(d,'node.exe')]);
        return node?{command:node,prefixArgs:[js]}:null;
      }
      return null;
    }
    if(id==='opencode'){
      // O npm do Windows instala opencode.cmd, que só chama o .exe; chamar o .exe direto dispensa o shell.
      return one(first(dirs.flatMap(d=>[p.join(d,'node_modules','@opencode','cli','bin','opencode.exe'),p.join(d,'opencode.exe')])));
    }
    const files=dirs.map(d=>p.join(d,'agy.exe'));
    const local=envGet(env,'LOCALAPPDATA',platform);
    if(local)files.push(p.join(local,'agy','bin','agy.exe'));
    return one(first(files));
  }
  const files=dirs.map(d=>p.join(d,id));
  if(home){files.push(p.join(home,'.local','bin',id));if(id==='opencode')files.push(p.join(home,'.opencode','bin','opencode'));}
  return one(first(files));
}

const KEY_VARS=['ANTHROPIC_API_KEY','OPENAI_API_KEY','CODEX_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY',
  // Desviam a cobrança da assinatura para outro endereço ou para a nuvem do usuário (Bedrock, Vertex).
  'ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','OPENAI_BASE_URL'];
const OPENCODE_ENV: Record<string,string>={
  OPENCODE_PERMISSION:'{"*":"deny"}',
  OPENCODE_DISABLE_PROJECT_CONFIG:'1',OPENCODE_DISABLE_CLAUDE_CODE:'1',OPENCODE_DISABLE_EXTERNAL_SKILLS:'1',OPENCODE_DISABLE_DEFAULT_PLUGINS:'1',
  OPENCODE_CONFIG_CONTENT:'{"permission":{"*":"deny"},"mcp":{},"plugin":[]}',
};

// Ambiente do programa: sem as chaves de API (para valer a assinatura) e com HOME/XDG intactos (credenciais).
function programEnv(id: ProgramId,env: Env,platform: string=process.platform): Record<string,string> {
  const drop=new Set(KEY_VARS.map(k=>platform==='win32'?k.toLowerCase():k));
  const out: Record<string,string>={};
  for(const [k,v] of Object.entries(env)){
    if(v===undefined||drop.has(platform==='win32'?k.toLowerCase():k))continue;
    out[k]=v;
  }
  return id==='opencode'?{...out,...OPENCODE_ENV}:out;
}

const CLAUDE_BASE=['--print','--safe-mode','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--setting-sources','','--permission-mode','dontAsk','--no-session-persistence'];
const CODEX_BASE=['exec','--ignore-user-config','--ignore-rules','--sandbox','read-only','-c','approval_policy="never"','-c','web_search="disabled"','--ephemeral','--skip-git-repo-check'];
const CODEX_DISABLE=['shell_tool','unified_exec','shell_snapshot','multi_agent','multi_agent_v2','plugins','hooks','skill_search','skill_mcp_dependency_install','standalone_web_search'];
const AGY_SETTINGS='{"agentMode":"plan","toolPermission":"strict","allowNonWorkspaceAccess":false,"historySize":0,"permissions":{"deny":["command(*)","read_file(*)","write_file(*)","read_url(*)","execute_url(*)","mcp(*)"]}}';

// Texto do pedido sempre no stdin, nunca em argumento. Nomes de arquivo são relativos à pasta do pedido.
function invocation(id: ProgramId,r: {model: string; prompt: string; schema?: object; stream: boolean}): Invocation {
  const model=r.model?['--model',r.model]:[];
  const schema=r.schema?JSON.stringify(r.schema):'';
  if(id==='claude'){
    const out=schema?['--output-format','json','--json-schema',schema]:r.stream?['--output-format','stream-json','--verbose','--include-partial-messages']:['--output-format','json'];
    return {args:[...CLAUDE_BASE,...model,...out],stdin:r.prompt,files:{}};
  }
  if(id==='codex'){
    const args=[...CODEX_BASE,...CODEX_DISABLE.flatMap(f=>['--disable',f]),...model,'--json','-o','out.txt',...(schema?['--output-schema','schema.json']:[]),'-'];
    return {args,stdin:r.prompt,files:schema?{'schema.json':schema}:{},outFile:'out.txt'};
  }
  if(id==='opencode'){
    if(!r.model)throw Error('No OpenCode, escreva o modelo como provedor/modelo.');
    return {args:['run','--standalone','--archived','--format','json','--model',r.model],stdin:r.prompt,files:{}};
  }
  const args=['--settings',AGY_SETTINGS,'--sandbox','--disable-slash-commands','--input-format','stream-json','--output-format','stream-json',...model,...(schema?['--json-schema',schema]:[])];
  return {args,stdin:JSON.stringify({event:'user',message:{content:r.prompt}})+'\n',files:{}};
}

// Flags que a ajuda do programa precisa citar para o isolamento valer.
const REQUIRED: Record<ProgramId,{helpArgs: string[]; flags: string[]}>={
  claude:{helpArgs:['--help'],flags:['--print','--safe-mode','--tools','--strict-mcp-config','--mcp-config','--setting-sources','--permission-mode','--no-session-persistence','--output-format','--json-schema']},
  codex:{helpArgs:['exec','--help'],flags:['--ignore-user-config','--ignore-rules','--sandbox','--ephemeral','--skip-git-repo-check','--disable','--output-schema','--output-last-message','--json']},
  opencode:{helpArgs:['run','--help'],flags:['--standalone','--format','--archived','--model']},
  agy:{helpArgs:['--help'],flags:['--settings','--sandbox','--disable-slash-commands','--input-format','--output-format','--json-schema']},
};
function requiredFlags(id: ProgramId): {helpArgs: string[]; flags: string[]} {
  const r=REQUIRED[id];
  return {helpArgs:[...r.helpArgs],flags:[...r.flags]};
}
function missingIsolation(id: ProgramId,helpText: string): string[] {
  return REQUIRED[id].flags.filter(f=>!String(helpText).includes(f));
}

// ---- Leitura da saída ----
type Usage={prompt: number; completion: number};
type ReadResult={sessionId?: string; text: string; usage?: Usage; json?: any; error?: string};
const num=(v: any)=>Number(v)||0;
const obj=(v: any)=>v!==null&&typeof v==='object'&&!Array.isArray(v);

// Lê os pedaços do stdout (NDJSON; o texto do Codex vem do arquivo) e entrega o resultado no fim.
// `error` serve só para classifyFailure: nunca é mostrado ao usuário.
function createReader(id: ProgramId,onText: (t: string)=>void): {push(chunk: string): void; end(outFileText?: string): ReadResult; sessionId(): string} {
  let sessionId='',buffer='',text='',deltas='',usage: Usage|undefined,json: any,error: string|undefined,agentMsg='',ocIn=0,ocOut=0,ocTok=false;
  const line=(raw: string)=>{
    let j: any;try{j=JSON.parse(raw);}catch{return;}
    if(!obj(j))return;
    if(id==='opencode'&&!sessionId){const sid=j.sessionID||j.part?.sessionID;if(typeof sid==='string'&&sid)sessionId=sid;}
    if(id==='claude'){
      if(j.type==='stream_event'&&j.event?.type==='content_block_delta'&&j.event.delta?.type==='text_delta'&&typeof j.event.delta.text==='string')onText(j.event.delta.text);
      else if(j.type==='result'||typeof j.result==='string'&&'is_error' in j){
        text=typeof j.result==='string'?j.result:'';
        if(j.is_error===true)error=text||'erro';
        if(j.structured_output!==undefined&&j.structured_output!==null)json=j.structured_output;
        const u=j.usage;if(obj(u))usage={prompt:num(u.input_tokens)+num(u.cache_creation_input_tokens)+num(u.cache_read_input_tokens),completion:num(u.output_tokens)};
      }
    }else if(id==='codex'){
      if(j.type==='item.completed'&&j.item?.type==='agent_message'&&typeof j.item.text==='string')agentMsg=j.item.text;
      else if(j.type==='turn.completed'&&obj(j.usage))usage={prompt:num(j.usage.input_tokens),completion:num(j.usage.output_tokens)+num(j.usage.reasoning_output_tokens)};
    }else if(id==='opencode'){
      if(j.type==='text'&&typeof j.part?.text==='string'){text+=j.part.text;onText(j.part.text);}
      else if(j.type==='step_finish'){const t=j.part?.tokens||{};ocTok=true;ocIn+=num(t.input);ocOut+=num(t.output)+num(t.reasoning);}
      else if(j.type==='error'){const e=j.error||{};error=`${e.type||'-'} ${e.status||'-'} ${e.data?.message||e.message||e.name||''}`;}
    }else{
      if(j.event==='step_update'&&j.step_update?.step_type==='agent_response'&&typeof j.step_update.text_delta==='string'){deltas+=j.step_update.text_delta;onText(j.step_update.text_delta);}
      else if(j.event==='result'&&obj(j.result)){
        const r=j.result;
        text=typeof r.response==='string'&&r.response?r.response:deltas;
        if(obj(r.structured_output))json=r.structured_output;
        if(r.status==='ERROR')error=String(r.error||'erro');
        if(obj(r.usage))usage={prompt:num(r.usage.input_tokens),completion:num(r.usage.output_tokens)+num(r.usage.thinking_tokens)};
      }
    }
  };
  return {
    sessionId:()=>sessionId,
    push(chunk){buffer+=chunk;let i;while((i=buffer.indexOf('\n'))>=0){line(buffer.slice(0,i));buffer=buffer.slice(i+1);}},
    end(outFileText){
      if(buffer.trim())line(buffer);buffer='';
      if(id==='codex'){
        text=typeof outFileText==='string'?outFileText.replace(/\r?\n$/,''):agentMsg;
        if(typeof outFileText==='string'){try{const p=JSON.parse(outFileText);if(obj(p))json=p;}catch{}}
      }else if(id==='agy'&&!text)text=deltas;
      if(id==='opencode'&&ocTok)usage={prompt:ocIn,completion:ocOut};
      const r: ReadResult={text};
      if(usage)r.usage=usage;
      if(json!==undefined)r.json=json;
      if(error!==undefined)r.error=error;
      if(sessionId)r.sessionId=sessionId;
      return r;
    },
  };
}

// ---- Erros: só textos fixos com o rótulo do programa; nada de stderr/eventos vaza ----
const LOGIN_SIGNS: Record<ProgramId,RegExp>={
  claude:/not logged in|\/login/i,
  codex:/\b401\b|unauthorized/i,
  opencode:/^\S*no-route\b/i,
  agy:/sign in|login|unauthenticated|\b401\b/i,
};
const LIMIT_SIGNS: Record<ProgramId,RegExp>={
  claude:/usage limit|limit reached|rate limit|\b429\b/i,
  codex:/\b429\b|usage limit|rate limit|quota/i,
  // provider.rate-limit é a trava do provedor de cima (ex.: modelo gratuito da OpenRouter), não a assinatura: vira o 502 genérico.
  opencode:/^(?!\S*rate-limit)(\S*limit\S* |\S+ 429 )/i,
  agy:/resource_exhausted|quota|\b429\b/i,
};
function classifyFailure(id: ProgramId,code: number|null,stderrTail: string,read: ReadResult): {status: number; message: string} {
  const p=programById(id),err=String(read?.error||''),hay=id==='opencode'?err:`${err}\n${stderrTail||''}`;
  if(LOGIN_SIGNS[id].test(hay))return {status:502,message:`Entre na sua conta no ${p.label} (rode \`${p.loginCommand}\` num terminal).`};
  if(LIMIT_SIGNS[id].test(hay))return {status:429,message:`O ${p.label} atingiu o limite da sua assinatura. Tente mais tarde.`};
  return {status:502,message:`O ${p.label} falhou ao responder (código ${code===null||code===undefined?'?':code}).`};
}

// ---- Lista de modelos ----
type ModelListCall={args: string[]; stdin: string; done?: (stdoutSoFar: string)=>boolean};
const jsonLines=(out: string): any[]=>String(out).split('\n').map(l=>{try{return JSON.parse(l);}catch{return null;}}).filter(obj);
function modelListCall(id: ProgramId): ModelListCall|null {
  if(id==='claude')return {
    args:[...CLAUDE_BASE,'--input-format','stream-json','--output-format','stream-json','--verbose'],
    stdin:'{"type":"control_request","request_id":"m","request":{"subtype":"initialize"}}\n',
    done:out=>jsonLines(out).some(j=>j.type==='control_response'),
  };
  if(id==='codex')return {
    args:['app-server','--stdio','--disable','plugins','--disable','hooks','-c','mcp_servers={}'],
    stdin:[{id:1,method:'initialize',params:{clientInfo:{name:'llama_launcher',title:'Llama Launcher',version:'0.0.0'}}},{method:'initialized'},{id:2,method:'model/list',params:{limit:100,includeHidden:false}}].map(m=>JSON.stringify(m)).join('\n')+'\n',
    done:out=>jsonLines(out).some(j=>j.id===2),
  };
  if(id==='opencode')return {args:['models','--standalone'],stdin:''};
  if(id==='agy')return {args:['models'],stdin:''};
  return null;
}
function parseModelList(id: ProgramId,stdout: string): string[] {
  const MODEL_ID: RegExp=require('./api_providers').MODEL_ID; // lazy: api_providers importa este módulo
  let raw: any[]=[];
  if(id==='claude'){const r=jsonLines(stdout).find(j=>j.type==='control_response');const m=r?.response?.response?.models;if(Array.isArray(m))raw=m.map((x: any)=>x?.value);}
  else if(id==='codex'){const r=jsonLines(stdout).find(j=>j.id===2);const d=r?.result?.data;if(Array.isArray(d))raw=d.filter((x: any)=>x&&!x.hidden).map((x: any)=>x.model);}
  else if(id==='opencode')raw=String(stdout).split('\n').map(l=>l.trim());
  else raw=String(stdout).split('\n').map(l=>l.split('\t')[0].trim());
  const out: string[]=[],seen=new Set<string>();
  for(const n of raw){
    if(typeof n!=='string'||n.startsWith('-')||!MODEL_ID.test(n)||seen.has(n))continue;
    seen.add(n);out.push(n);if(out.length>=2000)break;
  }
  return out;
}

module.exports={PROGRAMS,unsupportedReason,UNSUPPORTED_TEXT,PROGRAM_IDS,programById,resolveProgram,programEnv,invocation,requiredFlags,missingIsolation,createReader,classifyFailure,modelListCall,parseModelList};
