'use strict';
// Tabela de programas da origem CLI (Claude Code, Codex, OpenCode, Antigravity): onde ficam, como são chamados,
// com que ambiente e como conferir o isolamento. Só funções puras: quem roda o processo é o cli_run.
// Valores conferidos na sondagem: docs/superpowers/notes/2026-12-18-cli-sondagem.md.
const fs=require('node:fs');
const path=require('node:path');

type ProgramId='claude'|'codex'|'opencode'|'agy';
type Program={id: ProgramId; label: string; loginCommand: string};
type Env=Record<string,string|undefined>;
type Resolved={command: string; prefixArgs: string[]};
type Invocation={args: string[]; stdin: string; files: Record<string,string>; outFile?: string};

const PROGRAMS: readonly Program[]=Object.freeze([
  {id:'claude',label:'Claude Code',loginCommand:'claude auth login'},
  {id:'codex',label:'Codex',loginCommand:'codex login'},
  {id:'opencode',label:'OpenCode',loginCommand:'opencode auth login'},
  {id:'agy',label:'Antigravity',loginCommand:'agy login'},
] as Program[]);
const PROGRAM_IDS: readonly ProgramId[]=PROGRAMS.map(p=>p.id);

function programById(id: string): Program {
  const p=PROGRAMS.find(x=>x.id===id);
  if(!p)throw Error(`Programa desconhecido: ${id}.`);
  return p;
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

const KEY_VARS=['ANTHROPIC_API_KEY','OPENAI_API_KEY','CODEX_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY'];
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

module.exports={PROGRAMS,PROGRAM_IDS,programById,resolveProgram,programEnv,invocation,requiredFlags,missingIsolation};
