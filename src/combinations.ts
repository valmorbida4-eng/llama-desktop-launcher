'use strict';
// Combinações: 1 a 3 modelos (Principal, Decisor, Revisor) com motor, ajustes, máquina de origem, medições e uso.
// Tudo aqui é puro (sem Electron) para ser testado; o main.ts lê e grava configuration.combinations.
// Identidade do modelo é o nome do arquivo, nunca o caminho: a combinação viaja entre máquinas.
const path=require('node:path');
const {validateSettings}=require('./core');
const reviewer=require('./reviewer');
const decider=require('./decider');
const apiProviders=require('./api_providers');
const transfer=require('./profile_transfer');
const cliPrograms=require('./cli_programs');
const strataRun=require('./strata_run');

type ModelRef={file: string; sizeBytes?: number; source?: string; engine: string};
type Measurement={at: string; source: string; promptTps?: number; generationTps?: number; context?: number; draftAcceptance?: number; note?: string};
type ApiRole={origin: 'api'; provider: string; model: string};
type CliRole={origin: 'cli'; program: string; model: string};
type Remote={origin?: 'api'; provider: string; model: string}|{origin: 'cli'; program: string; model: string};
type Combination={name: string; note: string; createdAt: string; machine?: any; measurements: Measurement[]; usage?: {applied: number; started: number; lastUsedAt?: string};
  main: any; decider?: any; reviewer?: any};

const FORMAT='llama-launcher-combinacoes',VERSION=1,MAX_MEASUREMENTS=50;
const ENGINES=['llamacpp','vllm','strata','basalt','ninfer'],SOURCES=['autotuning','teste','manual'];
const SECRET_FLAGS=['--api-key','--api-key-file','--hf-token'];
const ABSOLUTE=/^(?:[A-Za-z]:[\\/]|\\\\|\/)/;
const MACHINE_KEYS=['platform','arch','cpu','physicalCores','logicalCores','ramBytes','gpu','vramBytes','family','build'];

const {engineName: engineLabel}=require('./role_engines');
const STRATA_KEYS=[...Object.keys(strataRun.ARG_FIELDS),'strataEnv','strataVision'];
const isObject=(v: any)=>!!v&&typeof v==='object'&&!Array.isArray(v);
const positive=(v: any)=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const gb=(bytes: number)=>(bytes/2**30).toFixed(1).replace('.',',');
const baseName=(p: string)=>String(p).split(/[\\/]/).filter(Boolean).pop()||'';

function modelRef(model: {path: string; engine?: string; sizeBytes?: number; source?: string}): ModelRef {
  const ref: ModelRef={file:baseName(model.path),engine:model.engine||'llamacpp'};
  if(positive(model.sizeBytes))ref.sizeBytes=model.sizeBytes;
  if(typeof model.source==='string'&&/^https:\/\//.test(model.source))ref.source=model.source;
  return {file:ref.file,...(ref.sizeBytes?{sizeBytes:ref.sizeBytes}:{}),...(ref.source?{source:ref.source}:{}),engine:ref.engine};
}

// Tira chaves e tokens dos argumentos extras e apaga os que têm caminho absoluto (a exportação usa portableArgs, que mantém o nome do arquivo) (forma "--flag valor" e "--flag=valor").
function scrubArgs(extraArgs: string): string {
  // Tokenizador próprio: o de params recusa --api-key (que o launcher controla) e aqui só queremos removê-lo.
  const tokens: string[]=(String(extraArgs||'').match(/"[^"]*"|'[^']*'|\S+/g)||[]).map(t=>t.replace(/^(["'])(.*)\1$/,'$2'));
  const out: string[]=[];
  for(let i=0;i<tokens.length;i++){
    const [flag]=tokens[i].split('=');
    if(SECRET_FLAGS.includes(flag)){if(!tokens[i].includes('='))i++;continue;}
    // Caminho absoluto (arquivo de gramática, LoRA…) é desta máquina: sai junto com a opção que o introduz.
    const value=tokens[i].includes('=')?tokens[i].slice(tokens[i].indexOf('=')+1):tokens[i];
    if(ABSOLUTE.test(value)){if(!tokens[i].includes('=')&&out.length&&out[out.length-1].startsWith('-'))out.pop();continue;}
    out.push(/\s/.test(tokens[i])?`"${tokens[i]}"`:tokens[i]);
  }
  return out.join(' ');
}

// Strata/PolyStrata: a configuração sem caminhos, o GGUF e a versão do motor, para reconhecer o modelo em outra máquina.
function strataBlock(cfg: any,model: any) {return strataRun.portable(cfg||{},{distribution:model.distribution||'Strata',version:model.strataVersion||''});}
function normalizeStrata(raw: any) {
  if(!isObject(raw))return undefined;
  const text=(v: any,max=120)=>typeof v==='string'&&!/[\\/\u0000-\u001f]/.test(v)?v.trim().slice(0,max):'';
  const settings: Record<string,string>={};
  for(const key of STRATA_KEYS)if(typeof raw.settings?.[key]==='string'&&raw.settings[key].trim())settings[key]=raw.settings[key].trim();
  // De fora só entram valores simples (portableEnv); os campos passam pela mesma validação do perfil.
  if(settings.strataEnv){const env=strataRun.portableEnv(strataRun.parseEnv(settings.strataEnv));if(env)settings.strataEnv=env;else delete settings.strataEnv;}
  validateSettings(settings,'strata');
  return {distribution:raw.distribution==='PolyStrata'?'PolyStrata':'Strata',version:text(raw.version),gguf:text(raw.gguf,200),settings,
    flags:Array.isArray(raw.flags)?raw.flags.filter((f: any)=>typeof f==='string'&&/^--[a-z0-9-]{1,40}$/i.test(f)).slice(0,60):[]};
}
function normalizeRef(raw: any,role: string): ModelRef {
  if(!isObject(raw)||typeof raw.file!=='string'||!raw.file.trim()||/[\\/]/.test(raw.file))throw Error(`Modelo do ${role} ausente ou inválido.`);
  const engine=ENGINES.includes(raw.engine)?raw.engine:'llamacpp';
  return modelRef({path:raw.file.trim(),engine,sizeBytes:raw.sizeBytes,source:raw.source});
}
// Sessões simultâneas do Principal. No PolyStrata quem manda é o JSON dele: o número não é gravado nem aplicado.
function sessionsOf(value: any,model?: any): number|undefined {
  if(value===undefined||value===null||value===''||model?.distribution==='PolyStrata')return undefined;
  const n=Number(value);
  if(!Number.isInteger(n)||n<1||n>8)throw Error('Sessões simultâneas da combinação: use de 1 a 8.');
  return n;
}
// Opções de papel sem caminhos locais (pastas de motor etc. não viajam).
function portableOptions(options: any) {
  return Object.fromEntries(Object.entries(isObject(options)?options:{}).filter(([k])=>!/(dir|path)$/i.test(k)));
}
function normalizeMeasurement(m: any): Measurement {
  if(!isObject(m)||!SOURCES.includes(m.source))throw Error('Origem da medição inválida.');
  for(const k of ['promptTps','generationTps'])if(m[k]!==undefined&&!positive(m[k]))throw Error('Medição com tok/s inválido.');
  if(m.promptTps===undefined&&m.generationTps===undefined)throw Error('Informe ao menos um valor de tok/s.');
  const out: Measurement={at:typeof m.at==='string'&&m.at?m.at:new Date().toISOString(),source:m.source};
  for(const k of ['promptTps','generationTps','context','draftAcceptance'])if(positive(m[k]))(out as any)[k]=m[k];
  if(typeof m.note==='string'&&m.note.trim())out.note=m.note.trim().slice(0,200);
  return out;
}

const isApi=(part: any): part is ApiRole=>!!part&&part.origin==='api';
// Papel de nuvem: só provedor e modelo; nunca chave. Provedor desconhecido recusa.
function normalizeApi(raw: any,role: 'main'|'decider'|'reviewer',label: string): ApiRole {
  const id=typeof raw.provider==='string'?raw.provider:'';
  if(!apiProviders.PROVIDERS.some((p: any)=>p.id===id))throw Error(`Provedor desconhecido na combinação: ${id}.`);
  if(role==='decider'&&id!==apiProviders.DECISION_PROVIDER)throw Error('O Decisor por API usa só a OpenRouter.');
  if(typeof raw.model!=='string'||!apiProviders.MODEL_ID.test(raw.model))throw Error(`Modelo da API inválido no ${label}.`);
  return {origin:'api',provider:id,model:raw.model};
}

const isCli=(part: any): part is CliRole=>!!part&&part.origin==='cli';
const isRemote=(part: any): part is ApiRole|CliRole=>isApi(part)||isCli(part);
// Papel por CLI: só programa e modelo. Modelo vazio = padrão do programa (menos no OpenCode, que exige provedor/modelo).
function normalizeCli(raw: any,label: string): CliRole {
  const id=typeof raw.program==='string'?raw.program:'';
  if(!cliPrograms.PROGRAM_IDS.includes(id))throw Error(`Programa desconhecido na combinação: ${id}.`);
  const model=typeof raw.model==='string'?raw.model:'';
  if(model&&!apiProviders.MODEL_ID.test(model))throw Error(`Modelo da CLI inválido no ${label}.`);
  if(id==='opencode'&&!model)throw Error('No OpenCode, escreva o modelo como provedor/modelo.');
  return {origin:'cli',program:id,model};
}

function normalize(raw: any): Combination {
  if(!isObject(raw))throw Error('Combinação inválida.');
  const name=typeof raw.name==='string'?raw.name.trim():'';
  if(!name)throw Error('Dê um nome à combinação.');
  if(!isObject(raw.main))throw Error('A combinação precisa do modelo Principal.');
  const head={name:name.slice(0,120),note:typeof raw.note==='string'?raw.note.slice(0,500):'',createdAt:typeof raw.createdAt==='string'?raw.createdAt:new Date().toISOString(),measurements:[]};
  let combo: Combination;
  if(raw.main.origin==='api')combo={...head,main:normalizeApi(raw.main,'main','Principal')};
  else if(raw.main.origin==='cli')combo={...head,main:normalizeCli(raw.main,'Principal')};
  else{
    const mainModel=normalizeRef(raw.main.model,'Principal');
    const settings=isObject(raw.main.settings)?{...raw.main.settings}:{};
    validateSettings(settings,mainModel.engine);
    const main: any={model:mainModel,settings};
    combo={...head,main};
    if(typeof raw.main.family==='string'&&raw.main.family)main.family=raw.main.family;
    if(typeof raw.main.build==='string'&&raw.main.build)main.build=raw.main.build;
    if(typeof raw.main.engineName==='string'&&raw.main.engineName.trim())try{const own=engineLabel(raw.main.engineName,raw.main.engineUrl);main.engineName=own.name;if(own.url)main.engineUrl=own.url;}catch{}
    const strata=mainModel.engine==='strata'?normalizeStrata(raw.main.strata):undefined;if(strata)main.strata=strata;
    const parallel=sessionsOf(raw.main.parallel);if(parallel)main.parallel=parallel;
  }
  if(isObject(raw.machine)){const m=Object.fromEntries(MACHINE_KEYS.filter(k=>raw.machine[k]!==undefined&&raw.machine[k]!==null&&raw.machine[k]!=='').map(k=>[k,raw.machine[k]]));if(Object.keys(m).length)combo.machine=m;}
  if(raw.decider?.origin==='api')combo.decider=normalizeApi(raw.decider,'decider','Decisor');
  else if(raw.decider?.origin==='cli')combo.decider=normalizeCli(raw.decider,'Decisor');
  else if(raw.decider){const options=portableOptions(raw.decider.options);decider.validateOptions(options);combo.decider={model:normalizeRef(raw.decider.model,'Decisor'),options,...(typeof raw.decider.family==='string'&&raw.decider.family?{family:raw.decider.family}:{})};}
  if(raw.reviewer?.origin==='api')combo.reviewer=normalizeApi(raw.reviewer,'reviewer','Revisor');
  else if(raw.reviewer?.origin==='cli')combo.reviewer=normalizeCli(raw.reviewer,'Revisor');
  else if(raw.reviewer){const options=portableOptions(raw.reviewer.options);reviewer.validateOptions(options);const model=normalizeRef(raw.reviewer.model,'Revisor'),strata=model.engine==='strata'?normalizeStrata(raw.reviewer.strata):undefined;combo.reviewer={model,options,...(strata?{strata}:{}),...(typeof raw.reviewer.family==='string'&&raw.reviewer.family?{family:raw.reviewer.family}:{})};}
  if(Array.isArray(raw.measurements))combo.measurements=raw.measurements.map(normalizeMeasurement).slice(-MAX_MEASUREMENTS);
  if(isObject(raw.usage))combo.usage={applied:Math.max(0,Number(raw.usage.applied)||0),started:Math.max(0,Number(raw.usage.started)||0),...(typeof raw.usage.lastUsedAt==='string'?{lastUsedAt:raw.usage.lastUsedAt}:{})};
  return combo;
}

// Sem uma configuração do Strata com o mesmo nome, serve outra desta máquina que use o mesmo GGUF.
function findModel(ref: ModelRef,models: {path: string; engine?: string; sizeBytes?: number; gguf?: string; distribution?: string}[],strata?: any): {match?: string; candidates: string[]} {
  const name=ref.file.toLowerCase();
  let found=models.filter(m=>(m.engine||'llamacpp')===ref.engine&&baseName(m.path).toLowerCase()===name);
  if(found.length>1&&ref.sizeBytes){const same=found.filter(m=>m.sizeBytes===ref.sizeBytes);if(same.length)found=same;}
  if(!found.length&&strata?.gguf)found=models.filter(m=>m.engine==='strata'&&m.distribution===strata.distribution&&m.gguf?.toLowerCase()===strata.gguf.toLowerCase());
  const candidates=found.map(m=>m.path);
  return candidates.length===1?{match:candidates[0],candidates}:{candidates};
}

// Ignora version e a forma de escrever os argumentos extras (aspas), ver profile_transfer.sameSettings.
function sameSettings(a: any,b: any) {return transfer.sameSettings(a,b);}

function planApply(combo: Combination,ctx: {models: any[]; families: string[]; currentFamily: string; engineNames?: string[]; vramBytes?: number; ramBytes?: number;
  existingProfile: (modelPath: string,familyKey: string)=>any; choices?: Record<string, string>; findFile?: (name: string)=>string|null}) {
  const missing: string[]=[],warnings: string[]=[],conflicts: string[]=[],ambiguous: {role: string; candidates: string[]}[]=[],steps: any[]=[];
  const resolve=(role: string,ref: ModelRef,strata?: any)=>{
    const r=findModel(ref,ctx.models,strata);const chosen=ctx.choices?.[role];
    if(chosen&&r.candidates.includes(chosen))return chosen;
    if(r.match)return r.match;
    if(r.candidates.length)ambiguous.push({role,candidates:r.candidates});else missing.push(ref.file);
    return '';
  };
  // Arquivos nos argumentos extras (LoRA, gramática…) viajam só pelo nome: aqui viram o caminho desta máquina.
  // Fora das pastas de modelos (ex.: LoRA baixado em outra pasta), ctx.findFile procura nos caminhos que os perfis já usam.
  const byName=(name: string)=>ctx.models.find(m=>(m.engine||'llamacpp')==='llamacpp'&&baseName(m.path).toLowerCase()===name.toLowerCase())?.path||ctx.findFile?.(name)||null;
  const localArgs=(args: string)=>{const r=transfer.resolveArgs(args,byName);for(const name of r.missing)if(!missing.includes(name))missing.push(name);return r.args;};
  const mainPath=isRemote(combo.main)?'':resolve('main',combo.main.model,combo.main.strata);
  const pack=isRemote(combo.main)?null:combo.main.strata;
  if(pack&&!mainPath&&missing.includes(combo.main.model.file)&&pack.gguf)warnings.push(`Falta uma configuração do ${pack.version||pack.distribution} para ${pack.gguf}. Crie com o instalador dele nesta máquina; os ajustes da combinação serão aplicados.`);
  if(isApi(combo.main))steps.push({role:'main',origin:'api',provider:combo.main.provider,model:combo.main.model});
  else if(isCli(combo.main))steps.push({role:'main',origin:'cli',program:combo.main.program,model:combo.main.model});
  else if(mainPath){
    let familyKey: string|undefined,settings={...combo.main.settings};
    if(combo.main.model.engine==='llamacpp'){
      familyKey=combo.main.family&&ctx.families.includes(combo.main.family)?combo.main.family:ctx.currentFamily;
      if(combo.main.family&&familyKey!==combo.main.family){delete settings.device;warnings.push(`Combinação feita em ${combo.main.family}, aplicada em ${familyKey}: confira o dispositivo.`);}
      if(familyKey!==ctx.currentFamily)warnings.push(`O motor do principal passa para ${familyKey}.`);
      // Modelo rascunho: no arquivo vem só o nome; aqui vira o caminho desta máquina.
      if(settings.draftModel){
        const draft=findModel({file:baseName(settings.draftModel),engine:'llamacpp'},ctx.models);
        const local=ctx.models.some(m=>m.path===settings.draftModel);
        const elsewhere=!local&&!draft.match?ctx.findFile?.(baseName(settings.draftModel)):null;
        if(!local){if(draft.match)settings.draftModel=draft.match;else if(elsewhere)settings.draftModel=elsewhere;else missing.push(baseName(settings.draftModel));}
      }
      if(settings.extraArgs)settings.extraArgs=localArgs(settings.extraArgs);
      // Motor de outro projeto: a família (Vulkan, CUDA…) igual não garante que ele leia o modelo.
      if(combo.main.engineName&&!(ctx.engineNames||[]).some(n=>n.toLowerCase()===combo.main.engineName.toLowerCase()))warnings.push(`Feita no motor ${combo.main.engineName}${combo.main.engineUrl?` (${combo.main.engineUrl})`:''}, que não está nesta máquina. O modelo pode não abrir em outro.`);
    } else familyKey=combo.main.model.engine;
    if(combo.main.model.engine==='strata'){
      const local=ctx.models.find(m=>m.path===mainPath);
      if(pack&&baseName(mainPath).toLowerCase()!==combo.main.model.file.toLowerCase()){
        // Outra configuração do mesmo GGUF: leva os valores da original para o perfil.
        for(const [key,value] of Object.entries(pack.settings))if(!settings[key]&&(key!=='strataKv'||pack.distribution==='PolyStrata'))settings[key]=value;
        warnings.push(`Usa ${baseName(mainPath)}, a configuração desta máquina para o mesmo GGUF, com os ajustes da combinação.`);
      }
      const versions=ctx.models.filter(m=>m.engine==='strata').map(m=>m.strataVersion);
      if(settings.strataEngine&&!versions.includes(settings.strataEngine)){warnings.push(`O motor ${settings.strataEngine} não está nesta máquina: usa o da configuração.`);delete settings.strataEngine;}
      else if(settings.strataEngine===local?.strataVersion)delete settings.strataEngine;
      if(pack?.version&&local?.strataVersion&&!settings.strataEngine&&local.strataVersion!==pack.version)warnings.push(`Combinação feita no ${pack.version}; aqui roda no ${local.strataVersion}.`);
    }
    const existing=ctx.existingProfile(mainPath,familyKey||'');
    if(existing&&!sameSettings(existing,settings))conflicts.push(combo.main.model.file);
    const parallel=sessionsOf(combo.main.parallel,ctx.models.find(m=>m.path===mainPath));
    steps.push({role:'main',modelPath:mainPath,familyKey,settings,...(parallel?{parallel}:{})});
  }
  for(const role of ['decider','reviewer'] as const){
    const part=combo[role];if(!part)continue;
    if(isApi(part)){steps.push({role,origin:'api',provider:part.provider,model:part.model});continue;}
    if(isCli(part)){steps.push({role,origin:'cli',program:part.program,model:part.model});continue;}
    const modelPath=resolve(role,part.model,part.strata);
    let family=part.family;
    if(family&&!ctx.families.includes(family)){warnings.push(`O ${role==='decider'?'decisor':'revisor'} foi salvo em ${family}, que não está instalado aqui: usa o motor do principal.`);family=undefined;}
    const options={...part.options};if(options.extraArgs)options.extraArgs=localArgs(options.extraArgs);
    if(modelPath)steps.push({role,modelPath,family,options});
  }
  const m=combo.machine||{};
  if(positive(m.vramBytes)&&positive(ctx.vramBytes)&&ctx.vramBytes!<m.vramBytes)warnings.push(`Feita para ${gb(m.vramBytes)} GB de VRAM, esta tem ${gb(ctx.vramBytes!)} GB.`);
  if(positive(m.ramBytes)&&positive(ctx.ramBytes)&&ctx.ramBytes!<m.ramBytes)warnings.push(`Feita para ${gb(m.ramBytes)} GB de RAM, esta tem ${gb(ctx.ramBytes!)} GB.`);
  return {ok:!missing.length&&!ambiguous.length,missing,ambiguous,warnings,conflicts,steps};
}

// Troca nomes de arquivo (rascunho, LoRA, gramática…) pelo caminho desta máquina. Usada na importação: sem isso a combinação
// salva fica só com o nome e o llama-server não acha o arquivo. O ModelRef de cada papel não muda (findModel resolve ao aplicar).
// Arquivos aparecem nos ajustes do Principal (llama.cpp) e nos argumentos extras do Revisor.
function localizeCombo(combo: Combination,findFile: (name: string)=>string|null): {combo: Combination; missing: string[]} {
  const missing: string[]=[];
  const miss=(name: string)=>{if(!missing.includes(name))missing.push(name);};
  const local=(args: string)=>{const r=transfer.resolveArgs(args,findFile);r.missing.forEach(miss);return r.args;};
  if(combo.reviewer?.options?.extraArgs)combo={...combo,reviewer:{...combo.reviewer,options:{...combo.reviewer.options,extraArgs:local(combo.reviewer.options.extraArgs)}}};
  if(isRemote(combo.main)||combo.main.model.engine!=='llamacpp')return {combo,missing};
  const settings={...combo.main.settings};
  if(settings.draftModel&&!ABSOLUTE.test(String(settings.draftModel))){
    const name=baseName(settings.draftModel),local=findFile(name);
    if(local)settings.draftModel=local;else{settings.draftModel=name;miss(name);}
  }
  if(settings.extraArgs)settings.extraArgs=local(settings.extraArgs);
  return {combo:{...combo,main:{...combo.main,settings}},missing};
}

// O endereço de rede do Decisor e do Revisor é desta máquina: não sai no arquivo nem entra por ele (há arquivos
// antigos com IP). Sem ele, o papel inicia em 127.0.0.1. Nas combinações salvas aqui o endereço continua.
function withoutHosts(combo: Combination): Combination {
  const out: any={...combo};
  for(const role of ['decider','reviewer'])if(out[role]?.options){const {host,...options}=out[role].options;out[role]={...out[role],options};}
  return out;
}
function exportable(combo: Combination) {
  const {usage,...rest}=withoutHosts(combo);
  if(rest.reviewer?.options?.extraArgs)rest.reviewer={...rest.reviewer,options:{...rest.reviewer.options,extraArgs:transfer.portableArgs(rest.reviewer.options.extraArgs).args}};
  if(isRemote(rest.main))return rest;
  const settings={...rest.main.settings};
  if(settings.extraArgs)settings.extraArgs=transfer.portableArgs(settings.extraArgs).args;
  if(settings.draftModel)settings.draftModel=baseName(settings.draftModel);
  delete settings.extraEnv;
  if(settings.strataEnv){settings.strataEnv=strataRun.portableEnv(strataRun.parseEnv(settings.strataEnv));if(!settings.strataEnv)delete settings.strataEnv;}
  return {...rest,main:{...rest.main,settings}};
}
// Uma combinação inválida não impede a exportação das outras.
function exportSet(raws: any[]): {combos: Combination[]; errors: string[]} {
  const combos: Combination[]=[],errors: string[]=[];
  for(const raw of raws)try{combos.push(normalize(raw));}catch(err: any){errors.push(rejected(raw,err));}
  return {combos,errors};
}
const rejected=(raw: any,err: any)=>`${isObject(raw)&&typeof raw.name==='string'&&raw.name?raw.name:'(sem nome)'}: ${err.message}`;
function toFile(list: Combination[]): string {
  return JSON.stringify({formato:FORMAT,versao:VERSION,combinacoes:list.map(exportable)},null,2);
}
function fromFile(text: string): {combos: Combination[]; errors: string[]} {
  let data: any;
  try{data=JSON.parse(String(text).replace(/^﻿/,''));}catch{throw Error('O arquivo não é um JSON válido.');}
  if(!isObject(data)||data.formato!==FORMAT)throw Error('Este arquivo não é de combinações do Llama Desktop Launcher (formato desconhecido).');
  if(!Number.isInteger(data.versao)||data.versao>VERSION)throw Error(`Arquivo de uma versão mais nova (${data.versao}). Atualize o launcher.`);
  if(!Array.isArray(data.combinacoes))throw Error('O arquivo não tem a lista de combinações.');
  const combos: Combination[]=[],errors: string[]=[];
  for(const raw of data.combinacoes){
    try{const c=withoutHosts(normalize(raw));delete c.usage;combos.push(c);}
    catch(err: any){errors.push(rejected(raw,err));}
  }
  return {combos,errors};
}

function addMeasurement(combo: Combination,m: any): Combination {
  return {...combo,measurements:[...combo.measurements,normalizeMeasurement(m)].slice(-MAX_MEASUREMENTS)};
}
function touch(combo: Combination,kind: 'applied'|'started',now: string): Combination {
  const usage={applied:0,started:0,...(combo.usage||{})};
  usage[kind]++;usage.lastUsedAt=now;
  return {...combo,usage};
}
function merge(existing: Combination[],incoming: Combination[],decide: (name: string)=>'replace'|'copy'): Combination[] {
  const out=[...existing];
  for(const combo of incoming){
    const at=out.findIndex(c=>c.name===combo.name);
    if(at<0){out.push(combo);continue;}
    if(decide(combo.name)==='replace'){out[at]={...combo,usage:out[at].usage};continue;}
    let n=2;while(out.some(c=>c.name===`${combo.name} (${n})`))n++;
    out.push({...combo,name:`${combo.name} (${n})`});
  }
  return out;
}

function capture(current: {mainPath?: string; settings: any; parallel?: number; decider?: {modelPath: string; options: any}; reviewer?: {modelPath: string; options: any}},
  models: any[],hw: any,gpu: any,family: string,build: string,name: string,note: string,lastTune?: {promptTps?: number; generationTps?: number; draftAcceptance?: number},roleFamilies: {decider?: string; reviewer?: string}={},lastRun?: any,
  origins: {main?: Remote; decider?: Remote; reviewer?: Remote}={}): Combination {
  const ref=(p: string)=>{const m=models.find(x=>x.path===p);if(!m)throw Error('Modelo não encontrado nas pastas configuradas.');return modelRef(m);};
  const machine={platform:hw?.platform,arch:hw?.arch,cpu:hw?.cpu,physicalCores:hw?.physicalCores,logicalCores:hw?.logicalCores,ramBytes:hw?.memoryBytes,
    gpu:gpu?.name||undefined,vramBytes:gpu?.memoryBytes||undefined,family:family||undefined,build:build||undefined};
  const api=(o: Remote)=>o.origin==='cli'?{origin:'cli',program:o.program,model:o.model}:{origin:'api',provider:o.provider,model:o.model};
  const raw: any={name,note,createdAt:new Date().toISOString(),machine,main:origins.main?api(origins.main):{model:ref(current.mainPath||''),family,build,settings:current.settings,parallel:sessionsOf(current.parallel,models.find(m=>m.path===current.mainPath))},measurements:[]};
  if(origins.decider)raw.decider=api(origins.decider);
  else if(current.decider?.modelPath)raw.decider={model:ref(current.decider.modelPath),family:roleFamilies.decider,options:current.decider.options};
  if(origins.reviewer)raw.reviewer=api(origins.reviewer);
  else if(current.reviewer?.modelPath)raw.reviewer={model:ref(current.reviewer.modelPath),family:roleFamilies.reviewer,options:current.reviewer.options};
  if(!origins.main&&lastTune&&(positive(lastTune.promptTps)||positive(lastTune.generationTps)))
    raw.measurements.push({source:'autotuning',promptTps:lastTune.promptTps,generationTps:lastTune.generationTps,draftAcceptance:lastTune.draftAcceptance,context:Number(current.settings?.context)||undefined});
  if(!origins.main&&lastRun&&(positive(lastRun.promptTps)||positive(lastRun.generationTps)))raw.measurements.push({...lastRun,source:'teste'});
  return normalize(raw);
}

// Tempos que o llama-server escreve no log a cada resposta ("prompt eval time" e "eval time", com tokens por segundo).
// Gerações curtas (menos de 16 tokens) ficam de fora porque distorcem a média.
function parseTimings(text: string): {promptTps?: number; generationTps?: number}[] {
  const out: {promptTps?: number; generationTps?: number}[]=[];
  const re=/(prompt eval|eval) time\s*=\s*[\d.]+\s*ms\s*\/\s*(\d+)\s*(?:tokens|runs)\s*\([^)]*?([\d.]+)\s*tokens per second\)/g;
  for(const m of String(text).matchAll(re)){const n=Number(m[2]),tps=Math.round(Number(m[3])*10)/10;
    if(!(n>=16&&tps>0))continue;out.push(m[1]==='prompt eval'?{promptTps:tps}:{generationTps:tps});}
  return out;
}
// Maior prompt e maior geração vistos até agora (cada um pelo seu máximo).
function bestOf(best: any,seen: {promptTps?: number; generationTps?: number}[]) {
  const b={...(best||{})};
  for(const s of seen){if(s.promptTps&&!(b.promptTps>=s.promptTps))b.promptTps=s.promptTps;if(s.generationTps&&!(b.generationTps>=s.generationTps))b.generationTps=s.generationTps;}
  return b;
}

module.exports={strataBlock,isApi,isCli,isRemote,FORMAT,VERSION,modelRef,scrubArgs,normalize,findModel,planApply,localizeCombo,exportSet,toFile,fromFile,addMeasurement,touch,merge,capture,parseTimings,bestOf};
