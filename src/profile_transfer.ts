'use strict';
// Exportar e importar os perfis de ajuste (configuration.engineProfiles) entre máquinas.
// Identidade do modelo é o nome do arquivo, nunca o caminho; o arquivo não leva chaves nem caminhos desta máquina.
// Tudo aqui é puro (sem Electron) para ser testado; o main.ts lê e grava a configuração.
// combinations também usa portableArgs/resolveArgs: por isso o require dela é feito sob demanda (evita ciclo).
const combos=()=>require('./combinations');

const strataRun=require('./strata_run');
const FORMAT='llama-launcher-perfis',VERSION=1;
const SECRET_FLAGS=['--api-key','--api-key-file','--hf-token'];
const ABSOLUTE=/^(?:[A-Za-z]:[\\/]|\\\\|\/)/;
const FILE_NAME=/^[^\\/\s-][^\\/]*\.[A-Za-z0-9]{1,8}$/;
const SECRET_ENV=/TOKEN|KEY|SECRET|PASSWORD/i;
const MOTOR=/^[a-z0-9._-]{1,40}$/i;
const FORBIDDEN=['__proto__','constructor'];
const STRATA_FILE=/^strata-.+\.json$/i;

const isObject=(v: any)=>!!v&&typeof v==='object'&&!Array.isArray(v);
const baseName=(p: string)=>String(p).split(/[\\/]/).filter(Boolean).pop()||'';
const gb=(bytes: number)=>(bytes/2**30).toFixed(1).replace('.',',');
const positive=(v: any)=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const quote=(s: string)=>/\s/.test(s)?`"${s}"`:s;
const tokenize=(text: any): string[]=>(String(text||'').match(/"[^"]*"|'[^']*'|\S+/g)||[]).map(t=>t.replace(/^(["'])(.*)\1$/,'$2'));
const hasFileExtension=(name: string)=>FILE_NAME.test(name)&&/[A-Za-z]/.test(name.slice(name.lastIndexOf('.')+1));

// Argumentos extras sem chaves e sem caminhos desta máquina: "--lora /a/b/x.gguf" vira "--lora x.gguf".
function portableArgs(extraArgs: string): {args: string; files: string[]} {
  const tokens=tokenize(extraArgs),out: string[]=[],files: string[]=[];
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i],eq=token.startsWith('-')?token.indexOf('='):-1;
    const flag=eq>=0?token.slice(0,eq):token;
    if(SECRET_FLAGS.includes(flag)){if(eq<0)i++;continue;}
    const value=eq>=0?token.slice(eq+1):token;
    if(ABSOLUTE.test(value)){
      const name=baseName(value);if(name&&!files.includes(name))files.push(name);
      out.push(quote(eq>=0?`${flag}=${name}`:name));continue;
    }
    out.push(quote(token));
  }
  return {args:out.join(' '),files};
}

// Faz o caminho inverso: nomes de arquivo que são valor de uma opção viram o caminho achado nesta máquina.
function resolveArgs(args: string,find: (name: string)=>string|null): {args: string; missing: string[]} {
  const tokens=tokenize(args),out: string[]=[],missing: string[]=[];
  const swap=(name: string)=>{
    if(!hasFileExtension(name))return name;
    const found=find(name);if(found)return found;
    if(!missing.includes(name))missing.push(name);return name;
  };
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];
    if(token.startsWith('-')){
      const eq=token.indexOf('=');
      out.push(quote(eq>0?`${token.slice(0,eq+1)}${swap(token.slice(eq+1))}`:token));continue;
    }
    const before=i>0?tokens[i-1]:'';
    out.push(quote(before.startsWith('-')&&!before.includes('=')?swap(token):token));
  }
  return {args:out.join(' '),missing};
}

// Mesmos argumentos escritos de outro jeito ("--lora "/a"" e "--lora /a") contam como iguais.
function sameArgs(a: any,b: any) {
  const x=tokenize(a),y=tokenize(b);
  return x.length===y.length&&x.every((t,i)=>t===y[i]);
}
// Compara ajustes ignorando version (perfil salvo tem, o do arquivo não) e a forma de escrever os argumentos extras.
function sameSettings(a: any,b: any) {
  const keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);keys.delete('version');
  return [...keys].every(k=>k==='extraArgs'?sameArgs(a?.[k],b?.[k]):String(a?.[k]??'')===String(b?.[k]??''));
}
// O que muda entre o perfil salvo e o do arquivo, com a mesma comparação de sameSettings (version fica de fora; extraArgs por tokens, sem aspas).
// Valor ausente aparece como "—".
function diffSettings(saved: any,incoming: any): {key: string; from: string; to: string}[] {
  const keys=new Set([...Object.keys(saved||{}),...Object.keys(incoming||{})]);keys.delete('version');
  const show=(k: string,v: any)=>{const t=k==='extraArgs'?tokenize(v).join(' '):String(v??'');return t===''?'—':t;};
  return [...keys].filter(k=>!(k==='extraArgs'?sameArgs(saved?.[k],incoming?.[k]):String(saved?.[k]??'')===String(incoming?.[k]??''))).sort()
    .map(k=>({key:k,from:show(k,saved?.[k]),to:show(k,incoming?.[k])}));
}
// Caminhos absolutos que os perfis salvos já usam (modelo rascunho, LoRA, gramática…): servem para achar nesta
// máquina um arquivo que está fora das pastas de modelos.
function pathsInSettings(list: any[]): string[] {
  const out: string[]=[];
  const add=(p: string)=>{if(ABSOLUTE.test(p)&&!out.includes(p))out.push(p);};
  for(const s of list||[]){
    if(!isObject(s))continue;
    if(typeof s.draftModel==='string')add(s.draftModel);
    const tokens=tokenize(s.extraArgs);
    for(const t of tokens)add(t.startsWith('-')&&t.includes('=')?t.slice(t.indexOf('=')+1):t);
  }
  return out;
}
// Procura um arquivo pelo nome: primeiro entre os modelos llama.cpp das pastas, depois nos caminhos já usados pelos
// perfis (só se o arquivo ainda existe). Sem diferenciar maiúsculas no Windows.
function fileFinder(models: any[],paths: string[],exists: (p: string)=>boolean,platform=process.platform) {
  const norm=(s: string)=>platform==='win32'?s.toLowerCase():s;
  return (name: string)=>{
    const wanted=norm(name);
    const model=(models||[]).find(m=>(m.engine||'llamacpp')==='llamacpp'&&norm(baseName(m.path))===wanted);
    if(model)return model.path;
    return (paths||[]).find(p=>norm(baseName(p))===wanted&&exists(p))||null;
  };
}

// extraEnv é "NOME=valor;NOME2=valor" (ver params.parseExtraEnv).
function portableEnv(extraEnv: any): string {
  const out: string[]=[];
  for(const part of String(extraEnv||'').split(';').map(s=>s.trim()).filter(Boolean)){
    const at=part.indexOf('=');if(at<=0)continue;
    const name=part.slice(0,at).trim(),value=part.slice(at+1).trim();
    if(SECRET_ENV.test(name))continue;
    out.push(`${name}=${ABSOLUTE.test(value)?baseName(value):value}`);
  }
  return out.join(';');
}

// Lista de argumentos do Strata (já separada): sem chaves e com caminhos reduzidos ao nome.
function portableList(list: any): string[] {
  const out: string[]=[];
  const items=Array.isArray(list)?list.map(String):[];
  for(let i=0;i<items.length;i++){
    const item=items[i],eq=item.startsWith('-')?item.indexOf('='):-1,flag=eq>=0?item.slice(0,eq):item;
    if(SECRET_FLAGS.includes(flag)){if(eq<0)i++;continue;}
    const value=eq>=0?item.slice(eq+1):item;
    out.push(ABSOLUTE.test(value)?(eq>=0?`${flag}=${baseName(value)}`:baseName(value)):item);
  }
  return out;
}

const engineOf=(modelPath: string,motor: string)=>STRATA_FILE.test(baseName(modelPath))?'strata':['vllm','basalt','ninfer'].includes(motor)?motor:'llamacpp';

function toFile(input: {store: any; models: any[]; machine: any; sessions: number; strataConfig: (modelPath: string)=>any; exportedAt: string}): string {
  const {modelRef}=combos();
  const sizes=new Map<string, number>();
  for(const m of input.models||[]){const size=m.sizeBytes??m.size;if(positive(size))sizes.set(m.path,size);}
  const known=new Set((input.models||[]).map((m: any)=>m.path));
  const perfis: any[]=[];
  for(const [modelPath,byMotor] of Object.entries(input.store||{}) as [string,any][]){
    if(!isObject(byMotor))continue;
    for(const [motor,saved] of Object.entries(byMotor)){
      if(!isObject(saved)||!MOTOR.test(motor))continue;
      const engine=engineOf(modelPath,motor);
      const modelo=modelRef({path:modelPath,engine,...(known.has(modelPath)&&sizes.has(modelPath)?{sizeBytes:sizes.get(modelPath)}:{})});
      const {version: _version,...ajustes}=saved as any;
      const arquivos: string[]=[];
      const add=(name: string)=>{if(name&&!arquivos.includes(name))arquivos.push(name);};
      if(ajustes.draftModel){ajustes.draftModel=baseName(ajustes.draftModel);add(ajustes.draftModel);}
      if(ajustes.extraArgs){const r=portableArgs(ajustes.extraArgs);ajustes.extraArgs=r.args;r.files.forEach(add);if(!r.args)delete ajustes.extraArgs;}
      if(ajustes.extraEnv){ajustes.extraEnv=portableEnv(ajustes.extraEnv);if(!ajustes.extraEnv)delete ajustes.extraEnv;}
      if(ajustes.strataEnv){ajustes.strataEnv=strataRun.portableEnv(strataRun.parseEnv(ajustes.strataEnv));if(!ajustes.strataEnv)delete ajustes.strataEnv;}
      const entry: any={modelo,motor,ajustes,arquivos};
      if(engine==='strata'){
        const cfg=input.strataConfig?.(modelPath);
        if(isObject(cfg)){
          const block: any={};
          if(typeof cfg.model_name==='string')block.model_name=cfg.model_name;
          if(typeof cfg.arch==='string')block.arch=cfg.arch;
          if(cfg.parallel!==undefined)block.parallel=cfg.parallel;
          if(typeof cfg.exe==='string')block.exe=baseName(cfg.exe).replace(/\.exe$/i,'');
          if(Array.isArray(cfg.args))block.args=portableList(cfg.args);
          entry.strata=block;
        }
      }
      perfis.push(entry);
    }
  }
  perfis.sort((a,b)=>a.modelo.file.localeCompare(b.modelo.file)||a.motor.localeCompare(b.motor));
  const m=input.machine||{};
  return JSON.stringify({formato:FORMAT,versao:VERSION,exportadoEm:input.exportedAt,
    origem:{plataforma:m.platform,cpu:m.cpu,ramBytes:m.ramBytes,gpu:m.gpu,vramBytes:m.vramBytes,sessoes:input.sessions},perfis},null,2);
}

function hasForbiddenKey(value: any,depth=0): boolean {
  if(!value||typeof value!=='object'||depth>5)return false;
  for(const key of Object.getOwnPropertyNames(value)){
    if(FORBIDDEN.includes(key)||hasForbiddenKey(value[key],depth+1))return true;
  }
  return false;
}

function fromFile(text: string): {origem: any; perfis: any[]; errors: string[]} {
  const unknown=Error('Este arquivo não é de perfis do Llama Desktop Launcher (formato desconhecido).');
  let data: any;
  try{data=JSON.parse(String(text).replace(/^﻿/,''));}catch{throw unknown;}
  if(!isObject(data)||data.formato!==FORMAT)throw unknown;
  if(Number.isInteger(data.versao)&&data.versao>VERSION)throw Error(`Arquivo de uma versão mais nova (${data.versao}). Atualize o launcher.`);
  const perfis: any[]=[],errors: string[]=[];
  for(const [index,raw] of (Array.isArray(data.perfis)?data.perfis:[]).entries()){
    const label=isObject(raw)&&isObject(raw.modelo)&&typeof raw.modelo.file==='string'&&raw.modelo.file?`${raw.modelo.file}${typeof raw.motor==='string'?` · ${raw.motor}`:''}`:`perfil ${index+1}`;
    const fail=(why: string)=>{errors.push(`${label}: ${why}`);};
    if(!isObject(raw)||!isObject(raw.modelo)){fail('entrada inválida');continue;}
    if(hasForbiddenKey(raw)){fail('chave não permitida');continue;}
    const file=raw.modelo.file;
    if(typeof file!=='string'||!file.trim()||/[\\/]/.test(file)){fail('nome de arquivo do modelo inválido');continue;}
    if(typeof raw.motor!=='string'||!MOTOR.test(raw.motor)){fail('tipo de motor inválido');continue;}
    if(!isObject(raw.ajustes)){fail('ajustes inválidos');continue;}
    const {version: _version,...ajustes}=raw.ajustes;
    perfis.push({modelo:{file:file.trim(),...(positive(raw.modelo.sizeBytes)?{sizeBytes:raw.modelo.sizeBytes}:{}),engine:['llamacpp','vllm','strata','basalt','ninfer'].includes(raw.modelo.engine)?raw.modelo.engine:'llamacpp'},
      motor:raw.motor,ajustes,arquivos:Array.isArray(raw.arquivos)?raw.arquivos.filter((n: any)=>typeof n==='string'):[],
      ...(isObject(raw.strata)?{strata:raw.strata}:{})});
  }
  return {origem:isObject(data.origem)?data.origem:null,perfis,errors};
}

// same: igual ao perfil salvo; sizeDiffers: mesmo nome, tamanho diferente do exportado (outro quant ou download?).
type Row={id: string; file: string; motor: string; modelPath: string|null; replaces: boolean; same: boolean; sizeDiffers: boolean; missingFiles: string[]; strata: boolean; problem: string; settings: any; changes?: {key: string; from: string; to: string}[]};

function planImport(read: {origem: any; perfis: any[]},ctx: {models: any[]; existing: (modelPath: string,key: string)=>any; findFile: (name: string)=>string|null;
  machine: {vramBytes?: number; ramBytes?: number; gpu?: string}; sessions: number}): {rows: Row[]; warnings: string[]} {
  const {findModel}=combos();
  const rows: Row[]=[];
  for(const [index,entry] of read.perfis.entries()){
    const found=findModel({file:entry.modelo.file,sizeBytes:entry.modelo.sizeBytes,engine:entry.modelo.engine},ctx.models);
    const row: Row={id:String(index),file:entry.modelo.file,motor:entry.motor,modelPath:found.match||null,replaces:false,same:false,sizeDiffers:false,missingFiles:[],strata:entry.modelo.engine==='strata',
      problem:found.match?'':found.candidates.length?'mais de um modelo com esse nome':'modelo não encontrado aqui',settings:{...entry.ajustes}};
    if(row.modelPath){
      const miss=(name: string)=>{if(!row.missingFiles.includes(name))row.missingFiles.push(name);};
      const s=row.settings;
      if(s.draftModel){const local=ctx.findFile(baseName(s.draftModel));if(local)s.draftModel=local;else{s.draftModel=baseName(s.draftModel);miss(s.draftModel);}}
      if(s.extraArgs){const r=resolveArgs(s.extraArgs,ctx.findFile);s.extraArgs=r.args;r.missing.forEach(miss);}
      const saved=ctx.existing(row.modelPath,entry.motor);
      row.replaces=!!saved;row.same=!!saved&&sameSettings(saved,s);
      if(saved&&!row.same)row.changes=diffSettings(saved,s);
      const local=ctx.models.find(m=>m.path===row.modelPath),size=local?.sizeBytes??local?.size;
      row.sizeDiffers=positive(entry.modelo.sizeBytes)&&positive(size)&&size!==entry.modelo.sizeBytes;
    }
    rows.push(row);
  }
  const warnings: string[]=[],o=read.origem;
  if(isObject(o)){
    const m=ctx.machine||{};
    const gib=(b: number)=>Math.round(b/2**30);
    if(positive(o.vramBytes)&&positive(m.vramBytes)&&gib(o.vramBytes)!==gib(m.vramBytes!))
      warnings.push(`Perfis calibrados para ${o.gpu||'outra GPU'} com ${gb(o.vramBytes)} GB de VRAM; esta máquina tem ${gb(m.vramBytes!)} GB. Confira contexto, camadas de especialistas na CPU (-ncmoe) e o cache de especialistas.`);
    if(positive(o.ramBytes)&&positive(m.ramBytes)&&gib(o.ramBytes)!==gib(m.ramBytes!))
      warnings.push(`Perfis calibrados para ${gb(o.ramBytes)} GB de RAM; esta máquina tem ${gb(m.ramBytes!)} GB.`);
    if(Number.isFinite(o.sessoes)&&Number.isFinite(ctx.sessions)&&o.sessoes!==ctx.sessions)
      warnings.push(`Exportados com Sessões = ${o.sessoes}; aqui está em ${ctx.sessions}. Perfis com várias conversas ao mesmo tempo dependem desse valor.`);
  }
  if(rows.some(r=>r.strata&&!r.modelPath))warnings.push('O motor Strata/PolyStrata não vem no arquivo: os perfis Strata só funcionam se ele estiver instalado nesta máquina (Configurações › 02).');
  return {rows,warnings};
}

module.exports={FORMAT,VERSION,portableArgs,resolveArgs,portableEnv,sameArgs,sameSettings,diffSettings,pathsInSettings,fileFinder,toFile,fromFile,planImport};
