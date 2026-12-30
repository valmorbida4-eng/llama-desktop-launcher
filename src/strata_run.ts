'use strict';
// Ajustes do launcher sobre a configuração do Strata/PolyStrata. O strata-*.json do instalador nunca é alterado:
// com algum ajuste (ou outro motor), o launcher grava uma cópia própria e inicia o servidor com ela.
const path=require('node:path');
const crypto=require('node:crypto');
const fs=require('node:fs');

// Campo do perfil → formas da opção nos args da configuração. A primeira é a que o PolyStrata aceita.
const ARG_FIELDS: Record<string,string[]>=Object.freeze({
  strataContext:['--max-context','-c','--ctx','--ctx-size','--context'],strataReserve:['--vram-reserve-mib'],strataKv:['--kv'],strataThreads:['--threads'],strataWindow:['--window']});
const ENV_NAME=/^(STRATA|CUDA|HIP|HSA|ROCR|OMP)_[A-Z0-9_]{1,64}$/;
const SECRET=/(KEY|TOKEN|SECRET|PASSWORD)/;

function parseEnv(text: unknown): Record<string,string> {
  const env: Record<string,string>={};
  for(const part of String(text??'').split(';').map(s=>s.trim()).filter(Boolean)) {
    const at=part.indexOf('='),name=at>0?part.slice(0,at).trim():'',value=at>0?part.slice(at+1).trim():'';
    if(!ENV_NAME.test(name)||SECRET.test(name))throw Error(`Variáveis de ambiente: "${name||part}" não é permitida. Use NOME=valor com prefixo STRATA_, CUDA_, HIP_, HSA_, ROCR_ ou OMP_, sem chaves.`);
    if(value.length>256||/[\u0000-\u001f\u007f]/.test(value))throw Error(`Variáveis de ambiente: valor inválido em ${name}.`);
    env[name]=value;
  }
  return env;
}
// Só valores simples viajam para outra máquina: caminho é desta.
function portableEnv(env: any): string {
  return Object.entries(env&&typeof env==='object'?env:{}).filter(([name,value])=>ENV_NAME.test(name)&&!SECRET.test(name)&&/^[\w.,:+-]{1,64}$/.test(String(value))).map(([name,value])=>`${name}=${value}`).join(';');
}
function valueOf(args: any,key: string): string {
  const list=Array.isArray(args)?args.map(String):[];
  for(const flag of ARG_FIELDS[key])for(let i=0;i<list.length;i++){
    if(list[i]===flag&&i+1<list.length)return list[i+1];
    if(list[i].startsWith(flag+'='))return list[i].slice(flag.length+1);
  }
  return '';
}
function setArg(args: string[],key: string,value: string,distribution: string): string[] {
  const flags=ARG_FIELDS[key],out=[...args];
  for(const flag of flags)for(let i=0;i<out.length;i++){
    if(out[i]===flag&&i+1<out.length){out[i+1]=value;return out;}
    if(out[i].startsWith(flag+'=')){out[i]=`${flag}=${value}`;return out;}
  }
  // O motor do Strata original usa outras opções: só troca as que a configuração já tem.
  if(distribution!=='PolyStrata')throw Error(`Esta configuração do Strata não usa ${flags[0]}: deixe o campo em automático.`);
  return [...out,flags[0],value];
}
const filled=(v: unknown)=>String(v??'').trim()!=='';
function changes(settings: any) {return Object.keys(ARG_FIELDS).some(key=>filled(settings?.[key]))||filled(settings?.strataEnv)||filled(settings?.strataVision);}
// Leitor de imagens da configuração: a seção "vision" (Strata e PolyStrata) ou, no Hy4-Flash, só --vision <arquivo> nos args.
// cpu: dá para passar da placa para a CPU (a AMD traz outro programa em cpu_exe; na NVIDIA e no Mac é o mesmo).
function visionOf(cfg: any): {gpu: boolean; cpu: boolean}|null {
  const v=cfg?.vision,args=Array.isArray(cfg?.args)?cfg.args.map(String):[];
  if(!v||typeof v!=='object')return args.includes('--vision')?{gpu:true,cpu:false}:null;
  return {gpu:!!v.gpu,cpu:!!v.gpu&&(!!v.cpu_exe||SAME_READER.test(String(v.exe||'')))};
}
const SAME_READER=/(?:^|[\\/:])strata-vision(?:\.exe)?$/i;
function setVision(cfg: any,value: string): any {
  const has=visionOf(cfg);
  if(!has)return cfg; // modelo sem leitor de imagens: nada a mudar
  const out={...cfg};
  if(value==='off'){
    delete out.vision;
    const args=Array.isArray(cfg.args)?cfg.args.map(String):[],at=args.indexOf('--vision');
    // No Hy4-Flash (--engram) a opção leva o arquivo; nos outros é um sinal sozinho.
    if(at>=0)args.splice(at,args.includes('--engram')?2:1);
    out.args=args;
  } else if(value==='cpu'&&has.gpu) {
    if(!has.cpu)throw Error('Este motor não tem leitor de imagens para a CPU: deixe em automático ou desligue.');
    const {cpu_exe:cpuExe,elastic:_e,elastic_mib:_m,elastic_idle_s:_i,elastic_release_after_encode:_r,...rest}=cfg.vision;
    out.vision={...rest,exe:cpuExe||rest.exe,gpu:false};
  }
  return out;
}

// source: pasta da configuração; engine: pasta do motor que vai rodar (a mesma, ou outra versão instalada).
function build(cfg: any,{source,engine,settings,distribution,exists=fs.existsSync}: {source: string; engine: string; settings: any; distribution: string; exists?: (p: string)=>boolean}) {
  if(filled(settings?.strataVision))cfg=setVision(cfg,String(settings.strataVision).trim());
  let args=Array.isArray(cfg.args)?cfg.args.map(String):[];
  for(const key of Object.keys(ARG_FIELDS))if(filled(settings?.[key]))args=setArg(args,key,String(settings[key]).trim(),distribution);
  const out: any={...cfg,args};
  const env={...(cfg.env&&typeof cfg.env==='object'?cfg.env:{}),...parseEnv(settings?.strataEnv)};
  if(Object.keys(env).length)out.env=env;
  const base=path.resolve(source,String(cfg.cwd||'.'));
  if(path.resolve(source)===path.resolve(engine))return {...out,cwd:base};
  // Outra versão: o executável e as bibliotecas vêm da mesma posição dentro da pasta dela; o resto continua na pasta de origem.
  const inEngine=(p: string)=>{const full=path.resolve(base,p),relative=path.relative(source,full);
    return relative&&!relative.startsWith('..')&&!path.isAbsolute(relative)?path.join(engine,relative):null;};
  // component:… é resolvido pelo próprio servidor do motor escolhido.
  const component=/^component:/i.test(String(cfg.exe||'')),exe=component?cfg.exe:typeof cfg.exe==='string'?inEngine(cfg.exe):null;
  if(!exe||!component&&!exists(exe))throw Error('O motor escolhido não tem o executável que esta configuração usa. Escolha outro motor ou deixe em automático.');
  out.exe=exe;out.cwd=path.resolve(engine);
  if(Array.isArray(cfg.lib_dirs))out.lib_dirs=cfg.lib_dirs.map((d: any)=>{const there=inEngine(String(d));return there&&exists(there)?there:path.resolve(base,String(d));});
  const local=(value: any): any=>{
    if(typeof value==='string'){if(!value||path.isAbsolute(value)||/^[a-z]+:\/\//i.test(value))return value;const full=path.resolve(base,value);return exists(full)?full:value;}
    if(Array.isArray(value))return value.map(local);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,local(v)]));
    return value;
  };
  for(const key of Object.keys(out))if(!['exe','cwd','lib_dirs','env','model_name','arch','backend','log'].includes(key))out[key]=local(out[key]);
  return out;
}
// Grava a cópia em <dir>. Os ajustes que a pessoa mudou na página do motor ficam ao lado da configuração: na primeira
// cópia, vêm junto.
function write(dir: string,modelPath: string,config: any): string {
  fs.mkdirSync(dir,{recursive:true});
  const stem=path.basename(modelPath).replace(/\.json$/i,''),id=crypto.createHash('sha256').update(path.resolve(modelPath)).digest('hex').slice(0,8);
  const file=path.join(dir,`${stem}-${id}.json`),shared=(p: string)=>p.replace(/\.json$/i,'.shared-settings.json');
  fs.writeFileSync(file,JSON.stringify(config,null,1));
  if(!fs.existsSync(shared(file))&&fs.existsSync(shared(modelPath)))fs.copyFileSync(shared(modelPath),shared(file));
  return file;
}

// "PolyStrata poly.18": a versão só aparece no nome das pastas do pacote. Sem ela, o nome da pasta.
function describe(dir: string,distribution: string): string {
  const parts=path.resolve(dir).split(/[\\/]/).reverse();
  for(const part of parts){const poly=/poly[.\-_ ]?(\d+)(?:-rc\.?\d+)?$/i.exec(part);if(poly)return `${distribution} poly.${poly[1]}`;}
  for(const part of parts){const v=/strata[-_ ]?v?(\d+\.\d+(?:\.\d+)?)/i.exec(part);if(v)return `${distribution} ${v[1]}`;}
  const name=parts.find(p=>p&&!/^(terminal|src|app|control)$/i.test(p))||'';
  return !name||name.toLowerCase()===distribution.toLowerCase()?distribution:`${distribution} (${name})`;
}
// Instalações com rótulo único, que é o que o perfil guarda (sem caminho).
function label(installs: {dir: string; distribution: string}[]) {
  const used=new Map<string,number>();
  return installs.map(i=>{const base=describe(i.dir,i.distribution),n=(used.get(base)||0)+1;used.set(base,n);return {...i,label:n>1?`${base} (${n})`:base};});
}

// O que viaja numa combinação: a configuração sem caminhos, o GGUF e a versão do motor.
function portable(cfg: any,{distribution,version}: {distribution: string; version: string}) {
  const args=Array.isArray(cfg?.args)?cfg.args.map(String):[],at=args.findIndex((a: string)=>['--model','--gguf','-m'].includes(a));
  const settings: Record<string,string>={};
  for(const key of Object.keys(ARG_FIELDS)){const v=valueOf(args,key);if(v&&/^[\w.]{1,16}$/.test(v))settings[key]=v;}
  const env=portableEnv(cfg?.env);if(env)settings.strataEnv=env;
  return {distribution,version,gguf:at>=0&&args[at+1]?args[at+1].split(/[\\/]/).pop()||'':'',settings,flags:args.filter((a: string)=>/^--[a-z0-9-]+$/i.test(a)&&!SECRET.test(a.toUpperCase())).slice(0,60)};
}
module.exports={ARG_FIELDS,visionOf,parseEnv,portableEnv,valueOf,changes,build,write,describe,label,portable};
