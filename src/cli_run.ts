'use strict';
// Executa um pedido pela CLI de um programa (cli_programs): pasta temporária por pedido, texto por stdin,
// saída limitada, cancelamento que mata a árvore de processos, conferência do isolamento e lista de modelos.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {StringDecoder}=require('node:string_decoder');
const {killTree}=require('./proc');
const cp=require('./cli_programs');

const MAX_OUT=4*1024*1024,MAX_ERR=16*1024,SHORT_MS=15000,GRACE_MS=3000;

class CliFailure extends Error {
  status: number;
  constructor(status: number,message: string){super(message);this.name='CliFailure';this.status=status;}
}
const abortError=()=>{const e: any=new Error('Pedido cancelado.');e.name='AbortError';return e;};
const notFound=(id: string)=>new CliFailure(502,`O ${cp.programById(id).label} não foi encontrado nesta máquina.`);
const delay=(ms: number)=>new Promise<void>(r=>{const t: any=setTimeout(r,ms);t.unref?.();});

// Pastas que não deu para apagar (ex.: o Windows ainda segurava o diretório): o cleanupLeftovers tenta de novo ao sair.
const leftovers=new Set<string>();
function rmDir(d: string): void {
  try{fs.rmSync(d,{recursive:true,force:true});leftovers.delete(d);}catch{leftovers.add(d);}
}
function cleanupLeftovers(): void {for(const d of [...leftovers])rmDir(d);}

// Ao iniciar o app: pastas llama-cli-* com mais de 1 h (sobras de um pedido em curso quando o app fechou). Nunca lança.
function sweepOldTempDirs(root: string=os.tmpdir(),maxAgeMs: number=3600000,now: number=Date.now()): void {
  try{
    for(const e of fs.readdirSync(root,{withFileTypes:true})){
      if(!e.isDirectory()||!e.name.startsWith('llama-cli-'))continue;
      const d=path.join(root,e.name);
      try{if(now-fs.statSync(d).mtimeMs>maxAgeMs)fs.rmSync(d,{recursive:true,force:true});}catch{}
    }
  }catch{}
}

async function runCli(o: {program: string; resolved: {command: string; prefixArgs: string[]}; model: string; prompt: string; schema?: object; stream: boolean;
  signal: AbortSignal; onText?: (t: string)=>void; env?: Record<string,string|undefined>; tmpRoot?: string; spawnFn?: any}): Promise<any> {
  if(o.signal.aborted)throw abortError();
  const inv=cp.invocation(o.program,{model:o.model,prompt:o.prompt,schema:o.schema,stream:o.stream});
  const dir=fs.mkdtempSync(path.join(o.tmpRoot||os.tmpdir(),'llama-cli-'));
  let closed: Promise<void>=Promise.resolve();
  let sessionOf=()=>'';
  try{
    for(const [n,c] of Object.entries(inv.files))fs.writeFileSync(path.join(dir,n),c as string,'utf8');
    return await new Promise<any>((resolve,reject)=>{
      let settled=false,bytes=0,errTail='',lineBuf='';
      let markClosed: ()=>void=()=>{};closed=new Promise<void>(r=>{markClosed=r;});
      const child=(o.spawnFn||spawn)(o.resolved.command,[...o.resolved.prefixArgs,...inv.args],{cwd:dir,env:cp.programEnv(o.program,o.env||process.env),windowsHide:true,detached:process.platform!=='win32',stdio:['pipe','pipe','pipe']});
      const onAbort=()=>fail(abortError());
      const fail=(e: Error)=>{if(settled)return;settled=true;o.signal.removeEventListener('abort',onAbort);killTree(child);reject(e);};
      o.signal.addEventListener('abort',onAbort,{once:true});
      const reader=cp.createReader(o.program,(t: string)=>{if(o.onText)o.onText(t);});
      sessionOf=reader.sessionId;
      const dec=new StringDecoder('utf8'),edec=new StringDecoder('utf8');
      let agyDone=false;
      const feed=(s: string)=>{
        reader.push(s);
        if(o.program!=='agy'||agyDone)return;
        // O agy termina o pedido, mas deixa o --bg-updater vivo: ao ver a linha de resultado, encerra a árvore.
        lineBuf+=s;const parts=lineBuf.split('\n');lineBuf=parts.pop()||'';
        if(parts.some(l=>l.includes('"event":"result"'))){agyDone=true;killTree(child);}
      };
      child.stdout.on('data',(b: Buffer)=>{
        if(settled)return;
        bytes+=b.length;
        if(bytes>MAX_OUT){fail(new CliFailure(502,`A resposta do ${cp.programById(o.program).label} passou de 4 MiB.`));return;}
        feed(dec.write(b));
      });
      child.stderr.on('data',(b: Buffer)=>{errTail=(errTail+edec.write(b)).slice(-MAX_ERR);});
      child.on('error',(e: any)=>{markClosed();fail(e&&e.code==='ENOENT'?notFound(o.program):new CliFailure(502,`O ${cp.programById(o.program).label} falhou ao responder (código ?).`));});
      child.on('close',(code: number|null)=>{
        markClosed();
        if(settled)return;
        settled=true;o.signal.removeEventListener('abort',onAbort);
        let out: string|undefined;
        if(inv.outFile){try{out=fs.readFileSync(path.join(dir,inv.outFile),'utf8');}catch{}}
        const rest=dec.end();if(rest)reader.push(rest);
        const read=reader.end(out);
        const empty=!read.text&&read.json===undefined;
        // No Claude e no Antigravity o erro só existe em is_error/ERROR: nunca vira resposta, nem com código 0.
        const programError=read.error!==undefined&&(code!==0||o.program==='claude'||o.program==='agy');
        if(empty||programError){const f=cp.classifyFailure(o.program,code,errTail,read);reject(new CliFailure(f.status,f.message));}
        else resolve(read);
      });
      if(child.stdin){child.stdin.on('error',()=>{});child.stdin.end(Buffer.from(inv.stdin,'utf8'));}
    });
  }finally{
    await Promise.race([closed,delay(GRACE_MS)]);
    rmDir(dir);
    // O OpenCode grava a sessão mesmo com --archived: apaga em segundo plano (sem atrasar nem falhar o pedido).
    const sid=sessionOf();
    if(o.program==='opencode'&&sid)deleteOpencodeSession(sid,o.resolved,o.env||process.env,o.spawnFn);
  }
}
function deleteOpencodeSession(id: string,resolved: {command: string; prefixArgs: string[]},env: Record<string,string|undefined>,spawnFn?: any): void {
  try{
    runShort({spawnFn,command:resolved.command,args:[...resolved.prefixArgs,'session','delete',id],stdin:'',timeoutMs:SHORT_MS,env:cp.programEnv('opencode',env),cwd:os.tmpdir()}).catch(()=>{});
  }catch{}
}

// Roda um programa por pouco tempo e junta o stdout. Com `done`, o stdin fica aberto até done(stdout) ser verdadeiro.
function runShort(o: {spawnFn?: any; command: string; args: string[]; stdin: string; done?: (out: string)=>boolean; timeoutMs: number; env: Record<string,string>; cwd: string}):
  Promise<{code: number|null; out: string; err: string; error?: any; timedOut: boolean; finished: boolean}> {
  return new Promise(resolve=>{
    let out='',err='',finished=false,timedOut=false,ended=false,error: any;
    const dec=new StringDecoder('utf8'),edec=new StringDecoder('utf8');
    const child=(o.spawnFn||spawn)(o.command,o.args,{cwd:o.cwd,env:o.env,windowsHide:true,detached:process.platform!=='win32',stdio:['pipe','pipe','pipe']});
    let timer: any;
    const end=(code: number|null)=>{if(ended)return;ended=true;clearTimeout(timer);resolve({code,out,err,error,timedOut,finished});};
    const stop=()=>{killTree(child);const t: any=setTimeout(()=>end(null),GRACE_MS);t.unref?.();};
    timer=setTimeout(()=>{timedOut=true;stop();},o.timeoutMs);
    child.stdout.on('data',(b: Buffer)=>{
      if(finished||out.length>MAX_OUT)return;
      out+=dec.write(b);
      if(o.done&&o.done(out)){finished=true;stop();}
    });
    child.stderr.on('data',(b: Buffer)=>{err=(err+edec.write(b)).slice(-MAX_ERR);});
    child.on('error',(e: any)=>{error=e;end(null);});
    child.on('close',(c: number|null)=>end(c));
    if(child.stdin){child.stdin.on('error',()=>{});if(o.done)child.stdin.write(Buffer.from(o.stdin,'utf8'));else child.stdin.end(Buffer.from(o.stdin,'utf8'));}
  });
}

// Confere se a ajuda do programa cita as flags de isolamento. Resultado guardado por executável+data de modificação.
const isoCache=new Map<string,string[]>();
async function checkIsolation(program: string,resolved: {command: string; prefixArgs: string[]},o: {spawnFn?: any; statFn?: (f: string)=>{mtimeMs: number}}={}): Promise<void> {
  const label=cp.programById(program).label;
  const notInstalled=()=>new Error(`O ${label} não foi encontrado nesta máquina.`);
  const isolation=()=>new Error(`Esta versão do ${label} não permite desligar as ferramentas; atualize o programa.`);
  let key: string;
  try{
    const st=o.statFn||fs.statSync,script=resolved.prefixArgs[0];
    // O Codex no Windows é node.exe + .js: o script também entra na chave.
    key=`${program}:${resolved.command}:${st(resolved.command).mtimeMs}:${script?`${script}:${st(script).mtimeMs}`:''}`;
  }catch{throw notInstalled();}
  let missing=isoCache.get(key);
  if(!missing){
    const {helpArgs}=cp.requiredFlags(program);
    const r=await runShort({spawnFn:o.spawnFn,command:resolved.command,args:[...resolved.prefixArgs,...helpArgs],stdin:'',timeoutMs:SHORT_MS,env:cp.programEnv(program,process.env),cwd:os.tmpdir()});
    if(r.error)throw r.error.code==='ENOENT'?notInstalled():isolation();
    if(r.timedOut||r.code!==0&&!r.out.trim())throw isolation();
    missing=cp.missingIsolation(program,r.out+'\n'+r.err);
    isoCache.set(key,missing);
  }
  if(missing.length)throw isolation();
}

async function listCliModels(program: string,resolved: {command: string; prefixArgs: string[]},o: {spawnFn?: any; timeoutMs?: number}={}): Promise<string[]> {
  const fail=()=>new Error(`Não foi possível listar os modelos do ${cp.programById(program).label}; digite o nome.`);
  const call=cp.modelListCall(program);
  if(!call)throw fail();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'llama-cli-'));
  try{
    const r=await runShort({spawnFn:o.spawnFn,command:resolved.command,args:[...resolved.prefixArgs,...call.args],stdin:call.stdin,done:call.done,timeoutMs:o.timeoutMs||SHORT_MS,env:cp.programEnv(program,process.env),cwd:dir});
    if(r.error||r.timedOut)throw fail();
    const list=cp.parseModelList(program,r.out);
    if(!list.length)throw fail();
    return list;
  }finally{rmDir(dir);}
}

module.exports={CliFailure,runCli,checkIsolation,listCliModels,cleanupLeftovers,sweepOldTempDirs};
