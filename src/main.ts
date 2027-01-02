'use strict';
// Antes de qualquer outro módulo: nada é executado da pasta de onde o app foi aberto.
require('./safe_exec').hardenExecutableSearch();
const {app,BrowserWindow,ipcMain,dialog,shell,clipboard,safeStorage,Notification}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const http=require('node:http');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
import {resolveVideoLocal} from './video_local';
const hostMemory=require('./host_memory');
const fragmentation=require('./memory_fragmentation');
const runHints=require('./run_hints');
const engineDevices=require('./engine_devices');
const strataLaunch=require('./strata_launch');
const strataRun=require('./strata_run');
const headlessMode=require('./headless');
const core=require('./core');
const engine=require('./engine');
const engines=require('./engines');
const engineBuild=require('./engine_build');
const benchmark=require('./benchmark');
const network=require('./network');
const cli=require('./cli');
const clientCommands=require('./client_commands');
const sharing=require('./share_proxy');
let shareProxy:any=null;
const terminalCli=require('./terminal_cli');
const guidance=require('./guidance');
const hardware=require('./hardware');
const firewall=require('./firewall');
const updater=require('./updater');
const helpVideos=require('./help_videos');
const contextTest=require('./context_test');
const diagnostics=require('./diagnostics');
const {parseLegacyProfiles}=require('./profile_import');
const profileTransfer=require('./profile_transfer');
const params=require('./params');
const profileStore=require('./profiles');
const modelInfo=require('./model_info');
const {createModelCatalog}=require('./model_catalog');
const decisions=require('./decider');
const control=require('./control_api');
const monitor=require('./monitor');
const monitorLinux=require('./monitor_linux');
const conjuntoMod=require('./conjunto');
const relayMod=require('./relay');
const apiChatMod=require('./api_chat');
const apiProviders=require('./api_providers');
const apiKeys=require('./api_keys');
const webTools=require('./web_tools');
const browserCore=require('./model_browser_core');
const modelBrowserModule=require('./model_browser');
const foldersCore=require('./model_folders_core');
const modelFoldersModule=require('./model_folders');
const apiOrigin=require('./api_origin');
const cliOriginMod=require('./cli_origin');
// Tipos escritos à mão: o require devolve any e o tsc não conferiria o formato das chamadas (checkIsolation e listCliModels pedem o id, não o programa).
type CliResolved={command: string; prefixArgs: string[]};
const cliRun: {checkIsolation(program: string,resolved: CliResolved): Promise<void>; listCliModels(program: string,resolved: CliResolved): Promise<string[]>; cleanupLeftovers(): void; sweepOldTempDirs(): void}=require('./cli_run');
const cliPrograms: {PROGRAMS: {id: string; label: string; supported: boolean}[]; unsupportedReason(id: string): string|null; programById(id: string): {id: string; label: string}; resolveProgram(id: string): CliResolved|null}=require('./cli_programs');
const audio=require('./audio');
const {createAssistant}=require('./assistant');
const assistantKnowledge=require('./assistant_knowledge');
const assistantPrompt=require('./assistant_prompt');
const assistantModel=require('./assistant_model');
const {onboardingSteps}=require('./onboarding');
const zoomMod=require('./zoom');
let audioGguf: any[]=[];
let relay: any=null,relayStarting=false;
let conjunto: any=null,conjuntoActive: any=null,conjuntoStarting=false,conjuntoCounts={direto:0,conferido:0,refeito:0};
const sockets=monitor.createSocketTracker();
const review=require('./reviewer');
const roleEngines=require('./role_engines');
const combos=require('./combinations');
const {createPlanner}=require('./admission');
const {createStarts,createClosing,untilAborted}=require('./starts');
const {createRoleStatus}=require('./role_status');
// API local de controle (DepTriagem): desligada por padrão; liga só pelas Configurações.
let controlServer: any=null,controlError: string | null=null;
// Decisor: segundo llama-server, independente do principal, para modelos de decisão (/v1/systemone).
let deciderProcess: any=null,deciderActive: any=null;
const deciderLog=diagnostics.createLogBuffer();
// Revisor: segundo modelo que gera texto, sempre em loopback.
let reviewerProcess: any=null,reviewerActive: any=null;
const reviewerLog=diagnostics.createLogBuffer();
// Funções de nuvem: repasse no mesmo host e faixa de portas da função local, preenchendo active/reviewerActive/deciderActive.
type OriginRole='chat'|'reviewer'|'decider';
const ORIGIN_ROLES: OriginRole[]=['chat','reviewer','decider'];
const ORIGIN_LABELS: Record<OriginRole,string>={chat:'Principal',reviewer:'Revisor',decider:'Decisor'};
// Repasses remotos ligados (API ou CLI): o nome ficou apiOrigins para não renomear dezenas de usos; guarda os dois tipos.
const apiOrigins: Record<OriginRole,any>={chat:null,reviewer:null,decider:null};
// A função roda sem modelo local (origem API ou CLI). Quem lê provedor, chave ou apiModel continua testando api.
const isRemote=(o: any)=>o?.origin==='api'||o?.origin==='cli';
// Programas da origem CLI e se foram achados nesta máquina: a resolução olha o disco, então fica guardada por 10 s.
let cliProgramsCache: {at: number; value: {id: string; label: string; found: boolean; supported: boolean; unsupportedReason: string|null}[]}|null=null;
function cliProgramsState() {
  if(!cliProgramsCache||Date.now()-cliProgramsCache.at>10000)cliProgramsCache={at:Date.now(),value:cliPrograms.PROGRAMS.map((p: any)=>({id:p.id,label:p.label,found:!!cliPrograms.resolveProgram(p.id),supported:p.supported,unsupportedReason:cliPrograms.unsupportedReason(p.id)}))};
  return cliProgramsCache.value;
}
// Uso (tokens) do último pedido concluído de cada repasse de nuvem; aparece no Monitor.
const originUsage: Record<OriginRole,{prompt: number; completion: number}|null>={chat:null,reviewer:null,decider:null};
// Criado depois do app pronto (safeStorage e userData só existem então).
let keyStore: any=null;
// Pesquisa na web da página de conversa: chave da Brave cifrada à parte; a API lê a configuração atual a cada pedido.
let webKeys: any=null;
const webConfig=()=>webTools.normalizeWebConfig(configuration?.web);
const webApi=webTools.createWebApi(webConfig,()=>webKeys?webKeys.get():null);
function webState() {return {config:webConfig(),providers:webTools.PROVIDERS,braveKey:webKeys?webKeys.status():'none'};}
// Navegador do modelo: janela que o modelo da página de conversa controla (criada depois do app pronto).
const browserConfig=()=>browserCore.normalizeBrowserConfig(configuration?.browser);
let modelBrowser: any=null;
function browserState() {return {config:browserConfig()};}
const foldersConfig=()=>foldersCore.normalizeFoldersConfig(configuration?.folders);
let modelFolders: any=null;
// Servidor MCP do launcher (Pesquisa na web, Navegador e Pastas) para a interface do llama.cpp.
let launcherMcp: any=null;
function foldersState() {return {config:foldersConfig()};}
const keyArea=(role: OriginRole)=>role==='decider'?'decisor':'funcoes';
function originRole(role: any): OriginRole {if(!ORIGIN_ROLES.includes(role))throw Error('Função inválida.');return role;}
// Papéis com início pendente (checagem de memória, fila ou carga): chat, decider, reviewer e conversation.
const starts=createStarts(()=>send('control-changed',null));
const roleStatus=createRoleStatus();
const closing=createClosing(hasExited,waitExit);
// Início de uma função com a situação registrada: erro fica no selo (vermelho); cancelar não é falha.
async function startRole<T>(role: OriginRole,task: (signal: AbortSignal)=>Promise<T>): Promise<T> {
  if(!starts.has(role))roleStatus.starting(role);
  // Lida antes da carga e escrita no log depois: iniciar limpa o log. Sem tela, sai também no terminal, já no início.
  const fragmented=isRemote(originConfig(role))?'':fragmentation.warning(fragmentation.state());if(fragmented&&headless)console.log(`[launcher] ${fragmented}`);
  try{return await starts.run(role,task);}
  catch(error: any){
    if(error?.message!=='Início cancelado.'&&!starts.has(role)){roleStatus.startFailed(role,String(error?.message||error));send('control-changed',null);}
    throw error;
  } finally {if(fragmented)guardLog(role,fragmented);}
}
const planner=createPlanner({engineDir:()=>configuration.engineDir,supportsMoeCache:async(dir: string)=>!!(roleEngines.samePath(dir,configuration.engineDir)?await refreshBuild():await buildFor(dir))?.moeCache});
let win: import('electron').BrowserWindow | null,server: any=null,proxy: any=null,active: any=null,conversation: any=null,apiChat: {chat: any,target: 'principal'|'conjunto',sending: boolean}|null=null,tuneAbort: AbortController | null=null,configuration: any,configPath: string;
let gpuProbe;
let docker: any={daemon:false,image:false,checked:false},engineBusy=false,serverContainer: string | null=null;
let updateInfo: any=null,updateBusy=false;
// Fim do registro do motor, guardado aqui para o relatório de diagnóstico (a janela recebe só os pedaços).
const engineLog=diagnostics.createLogBuffer();

function validateSender(event: any) {
  if(!win||win.isDestroyed()||!event?.senderFrame||event.senderFrame!==win.webContents.mainFrame) {
    throw Error('Chamada IPC não autorizada.');
  }
}

function defaultConfig() {return {modelDirs:[path.join(app.getPath('home'),'Models','GGUF'),''],engineDir:'',vllmDir:'',strataDir:'',basaltDir:'',ninferDir:'',profiles:{},selectedModelPath:'',firstRun:true,accessHost:'127.0.0.1',parallel:1,updateCheck:true};}
function save() {fs.mkdirSync(path.dirname(configPath),{recursive:true});fs.writeFileSync(configPath,JSON.stringify(configuration,null,2));}
function load() {configPath=path.join(app.getPath('userData'),'settings.json');try {configuration={...defaultConfig(),...JSON.parse(fs.readFileSync(configPath,'utf8'))};}catch{configuration=defaultConfig();save();}delete configuration.cloudBridge;configuration.roleEngines=roleEngines.normalizeRoles(configuration.roleEngines);configuration.modelEngines=roleEngines.normalizeModelEngines(configuration.modelEngines);configuration.engineNames=roleEngines.normalizeNames(configuration.engineNames);rememberExternal(configuration.engineDir);migrateProfiles();}
// Pastas de motor escolhidas pelo usuário (fora de <userData>/engines): ficam na lista mesmo quando o principal muda.
function rememberExternal(dir: string) {
  const list=(Array.isArray(configuration.externalEngines)?configuration.externalEngines:[]).filter((item: any)=>typeof item==='string'&&item);
  if(dir&&roleEngines.hasServer(dir)&&!core.isWithin(enginesRoot(),dir)&&!list.some((item: string)=>roleEngines.samePath(item,dir)))list.push(dir);
  configuration.externalEngines=list;
}
// Perfis anteriores à v0.9.0 ganham version 2 sem mudar os valores salvos (ver params.migrateProfile).
function migrateProfiles() {
  let changed=false;const profiles=configuration.profiles&&typeof configuration.profiles==='object'?configuration.profiles:{};
  for(const [key,profile] of Object.entries(profiles)){const next=params.migrateProfile(profile);if(next!==profile){profiles[key]=next;changed=true;}}
  configuration.profiles=profiles;
  // v0.17.0: um perfil por modelo e tipo de motor. Os antigos vão para o tipo do motor em uso (ver profiles.migrate).
  // Sem a pasta do motor (apagada, antivírus), vale o tipo do último download: foi com ele que os perfis foram feitos.
  const moved=profileStore.migrate(configuration,mainKey()||roleEngines.familyOf(configuration.engineBackend));
  if(moved.done){configuration.engineProfiles=moved.store;configuration.profilesMigrated=true;changed=true;}
  if(changed)save();
}
// Tipo do motor (vulkan, cuda, cpu…) que identifica o perfil. vLLM e Strata usam o próprio nome.
function mainKey() {return profileKey({engine:'llamacpp'},configuration.engineDir);}
function profileKey(model: any,dir: string=configuration.engineDir) {
  if((model?.engine||'llamacpp')!=='llamacpp')return model.engine;
  return roleEngines.hasServer(dir)?roleEngines.engineKey(dir):'';
}
// Sem perfil salvo para o tipo do motor, vale o ajuste padrão desse motor (profiles.DEFAULTS).
function savedProfile(model: any,dir: string=configuration.engineDir) {return profileStore.settingsOf(configuration.engineProfiles,model.path,profileKey(model,dir),model.engine||'llamacpp');}
function storeProfile(model: any,settings: any,dir: string=configuration.engineDir) {configuration.engineProfiles=profileStore.set(configuration.engineProfiles,model.path,profileKey(model,dir),settings);}
// Pasta de motor pedida pela tela: vazia = a do principal; outra precisa ser um dos motores instalados.
function engineDirFor(dir: any) {
  if(!dir||roleEngines.samePath(dir,configuration.engineDir))return configuration.engineDir;
  if(typeof dir!=='string')throw Error('Motor inválido.');
  const found=installedEngines().find((item: any)=>roleEngines.samePath(item.dir,dir));
  if(!found)throw Error('Este motor não está mais instalado. Atualize a lista ou escolha outro.');
  return found.dir;
}
function send(channel,data) {if(win&&!win.isDestroyed()) win.webContents.send(channel,data);}
function log(text: string) {engineLog.append(text);send('log',text);}
function llamaReady() {return !!(configuration.engineDir&&fs.existsSync(path.join(configuration.engineDir,process.platform==='win32'?'llama-server.exe':'llama-server')));}
// Pastas do Strata/PolyStrata: a primeira escolhida (strataDir) e as adicionadas depois (strataDirs).
function strataDirs(): string[] {
  const out: string[]=[];
  for(const dir of [configuration.strataDir,...(Array.isArray(configuration.strataDirs)?configuration.strataDirs:[])])if(typeof dir==='string'&&dir&&!out.some(d=>roleEngines.samePath(d,dir)))out.push(dir);
  return out;
}
function setStrataDirs(dirs: string[]) {configuration.strataDir=dirs[0]||'';configuration.strataDirs=dirs.slice(1);}
function strataRunsDir() {return path.join(app.getPath('userData'),'strata-runs');}
// Pasta do motor que vai rodar esta configuração: a versão escolhida no perfil ou a da própria configuração.
function strataServerDir(model: any,settings: any={}) {return engines.strataInstalls(strataDirs()).find((i: any)=>i.label===settings?.strataEngine)?.dir||model?.strataDir||'';}
function engineReady(id: string) {
  if(id==='llamacpp')return llamaReady();
  if(id==='vllm')return engines.vllmMode()==='venv'?engines.vllmVenvReady(configuration.vllmDir):engines.vllmMode()==='docker'?!!docker.image:false;
  if(id==='strata')return engines.engineInfo('strata').supported&&engines.strataInstalls(strataDirs()).length>0;
  if(id==='basalt')return engines.engineInfo('basalt').supported&&!!engines.detectBasalt(configuration.basaltDir);
  if(id==='ninfer')return engines.engineInfo('ninfer').supported&&!!engines.detectNinfer(configuration.ninferDir);
  return false;
}
function engineStatus() {
  return engines.engineCatalog().map((info: any)=>{
    const strata=info.id==='strata'?engines.strataInstalls(strataDirs()):null;
    const detail=info.id==='llamacpp'?(configuration.engineDir||''):info.id==='strata'?(strata.length?strata.map((i: any)=>i.label).join(', '):configuration.strataDir||''):
      info.id==='basalt'?(configuration.basaltDir||''):info.id==='ninfer'?(configuration.ninferDir||''):
      info.mode==='venv'?(configuration.vllmDir||''):info.mode==='docker'?(docker.checked?(docker.daemon?(docker.image?`Imagem ${engines.VLLM_IMAGE} pronta`:`Docker pronto; falta baixar ${engines.VLLM_IMAGE}`):'Docker Desktop não encontrado ou parado'):'Verificando Docker…'):'';
    return {...info,ready:info.supported&&engineReady(info.id),detail,version:info.id==='vllm'?engines.VLLM_VERSION:info.id==='llamacpp'?(engineBuild.describeBuild(currentBuild(),engine.ENGINE_TAG)||configuration.engineVersion||engine.ENGINE_TAG):null,build:info.id==='llamacpp'?currentBuild():null};
  });
}
function supportedEngines() {return new Set(engines.engineCatalog().filter((e: any)=>e.supported).map((e: any)=>e.id));}
const catalog=createModelCatalog({options:()=>({roots:configuration.modelDirs.filter(Boolean),hf:supportedEngines().has('vllm'),cacheFile:path.join(app.getPath('userData'),'model-info-cache.json'),version:app.getVersion()}),onLate:()=>send('engines-changed',null)});
// Pedidos que usam a lista de modelos esperam a primeira leitura das pastas; a janela continua respondendo.
function handleWithModels(channel: string,run: (e: any,...args: any[])=>any) {ipcMain.handle(channel,async(e,...args)=>{validateSender(e);await catalog.ready();return run(e,...args);});}
// Lista pronta, sem ler o disco dos modelos. Antes da primeira leitura terminar, lê na hora.
function allModels() {return modelList(catalog.current()||catalog.now());}
function modelList(found: any) {
  const supported=supportedEngines(),all=found.gguf;
  // Modelos de decisão (metadados <arquitetura>.decision.*) só rodam no decisor, não no servidor principal.
  // Modelos de voz (arquitetura *tts*, como o Higgs) não rodam no llama-server: vão para o cartão Áudio.
  audioGguf=audio.ggufAudio(all);
  const gguf=all.filter((m: any)=>!audio.isAudioArchitecture(m.architecture)),hf=found.hf;
  const strata=supported.has('strata')?engines.scanStrataAll(strataDirs()):[];
  return [...gguf,...hf,...strata,...(supported.has('basalt')?found.basalt:[]),...(supported.has('ninfer')?found.ninfer:[])];
}
async function refreshDocker() {if(engines.vllmMode()!=='docker')return docker;docker=await engines.dockerStatus();return docker;}
function requireLlama(model: any,action: string) {if(model.engine!=='llamacpp')throw Error(`${action} está disponível só para modelos GGUF no llama.cpp.`);}
function requireGenerative(model: any) {if(model.decision)throw Error('Este é um modelo de decisão: ele não gera texto. Inicie-o no card Decisor da tela Llama.');}
function modelsLoaded() {return !!(server||conversation||deciderProcess||reviewerProcess);}
// Linux sem chaveiro: o Electron cai em texto simples; trata como "sem cofre" (chave só da sessão).
function keyCipher() {
  const basic=typeof safeStorage.getSelectedStorageBackend==='function'&&safeStorage.getSelectedStorageBackend()==='basic_text';
  if(!basic)return safeStorage;
  return {isEncryptionAvailable:()=>false,encryptString:(t: string)=>safeStorage.encryptString(t),decryptString:(b: Buffer)=>safeStorage.decryptString(b)};
}
function anythingRunning() {return modelsLoaded()||starts.any()||ORIGIN_ROLES.some(r=>!!apiOrigins[r]);}
function serverBusy() {return !!server||!!apiOrigins.chat||starts.has('chat');}
function chatBusy() {return !!conversation||!!apiChat||starts.has('conversation');}
function deciderBusy() {return !!deciderProcess||!!apiOrigins.decider||starts.has('decider');}
function reviewerBusy() {return !!reviewerProcess||!!apiOrigins.reviewer||starts.has('reviewer');}
function roleBusy(role: OriginRole) {return role==='chat'?serverBusy():role==='reviewer'?reviewerBusy():deciderBusy();}
function activeOf(role: OriginRole) {return role==='chat'?active:role==='reviewer'?reviewerActive:deciderActive;}
function originsState() {
  const out: any={};
  for(const role of ORIGIN_ROLES){
    const o=apiProviders.normalizeOrigin(configuration?.origins?.[role],role);
    out[role]={...o,running:!!apiOrigins[role],key:keyStore?keyStore.status(keyArea(role),o.provider):{source:'none',envVar:apiProviders.providerById(o.provider).envVar}};
  }
  return out;
}
function reviewerState() {return {running:reviewerBusy(),active:reviewerActive,config:{...review.DEFAULTS,...(configuration.reviewer||{})}};}
function deciderState() {return {running:deciderBusy(),active:deciderActive,config:{...decisions.DEFAULTS,...(configuration.decider||{})},models:decisions.MODELS,cpuMaxBytes:decisions.CPU_MAX_BYTES};}
function audioState() {const voz=audio.findVoz();return {models:[...audioGguf,...audio.scanHfAudio(audio.hfCacheDir())],voz:!!voz,vozMissing:voz?'':audio.vozNotFoundMessage(),videoReady:!!resolveVideoLocal(configuration.hyperFramesDir),platform:process.platform};}
// Um modelo de voz salvo como modelo principal (versões antigas) é ignorado aqui, sem reescrever o settings.json.
function stateConfig(models: any[],loading=false) {return loading||models.some((m: any)=>m.path===configuration.selectedModelPath)||!configuration.selectedModelPath?configuration:{...configuration,selectedModelPath:''};}
// Avisos do que está rodando agora (run_hints.ts).
let warming: any=null;
function currentHints(): string[] {
  const roles=[server&&active?{label:'Principal',threads:active.cpuThreads||0}:null,reviewerProcess&&reviewerActive?{label:'Revisor',threads:reviewerActive.cpuThreads||0}:null,deciderProcess&&deciderActive?{label:'Decisor',threads:deciderActive.cpuThreads||0}:null].filter(Boolean);
  return [server&&active&&warming?runHints.warmupHint(warming.remaining()):'',runHints.threadsHint(roles,core.detectHardware().logicalCores),server&&active?.mirrorHint||''].filter(Boolean);
}
function strataFacts(model: any,settings: any) {
  const info=modelInfo.strataConfig(model.path),args=info.args||[],at=args.findIndex((a: any)=>['--model','--gguf','-m'].includes(String(a)));let bytes=0;
  if(at>=0)try{bytes=fs.statSync(path.resolve(model.strataDir||path.dirname(model.path),String(args[at+1]))).size;}catch{}
  let env=info.env||{};try{env={...env,...strataRun.parseEnv(settings?.strataEnv)};}catch{}
  const reserve=String(settings?.strataReserve||strataRun.valueOf(args,'strataReserve')||'').trim();
  return {reserve:/^\d+$/.test(reserve)?Number(reserve):null,threads:Number(settings?.strataThreads)||Number(strataRun.valueOf(args,'strataThreads'))||core.detectHardware().physicalCores,mirror:model.distribution==='PolyStrata'?runHints.mirrorHint(bytes,hostMemory.total(),env):''};
}
function strataFolders() {const ready=engines.strataInstalls(strataDirs());return strataDirs().map(dir=>{const i=ready.find((x: any)=>roleEngines.samePath(x.dir,dir));return {dir,label:i?i.label+(i.borrowed?' · usa o Python de outra pasta':''):'Instalação não encontrada',ready:!!i};});}
function state() {const found=catalog.current(),modelsLoading=!found,models=modelList(found||{gguf:[],hf:[],basalt:[],ninfer:[]});const s={modelsLoading,strataFolders:strataFolders(),runHints:currentHints(),guard:guardState(),appVersion:app.getVersion(),llamaEngines:installedEngines(),mainEngineKey:mainKey(),enginesRoot:enginesRoot(),profileDefaults:profileStore.DEFAULTS,roleEngines:roleEngineState(),controlApi:controlApiState(),web:webState(),browser:browserState(),folders:foldersState(),config:stateConfig(models,modelsLoading),models,audio:audioState(),engines:engineStatus(),hardware:core.detectHardware(),platform:process.platform,backendOptions:engine.backendOptions(),engineReady:llamaReady(),running:serverBusy(),roles:Object.fromEntries(ORIGIN_ROLES.map(r=>[r,roleStatus.of(r,roleBusy(r),!!activeOf(r))])),chatRunning:chatBusy(),chatReady:!!conversation||!!apiChat,accessOptions:network.accessOptions(),active,update:updateInfo,decider:deciderState(),reviewer:reviewerState(),conjunto:conjuntoState(),relay:relayState(),assistant:assistantState(),origins:originsState(),cliPrograms:cliProgramsState(),apiProviders:apiProviders.PROVIDERS.map(({id,label,envVar}: any)=>({id,label,envVar}))};return {...s,onboarding:onboardingSteps(s)};}
function freePort(host: string='127.0.0.1',first=0,last=0): Promise<number> {return new Promise<number>((resolve,reject)=>{let port=first;const tryNext=()=>{const s=net.createServer();s.once('error',e=>{if(e.code==='EADDRINUSE'&&port<last){port++;tryNext();}else reject(e);});s.listen(port,host,()=>{const found=s.address().port;s.close(()=>resolve(found));});};tryNext();});}
// 8081–8089 são do revisor e 8090–8098 do decisor: com a 8080 ocupada, o principal vai para 8100–8180.
async function mainPort(host: string) {
  try{return await freePort(host,8080,8080);}catch(error){if(error.code!=='EADDRINUSE')throw error;}
  return freePort(host,8100,8180);
}
// Um processo morto por sinal fica com exitCode null.
function hasExited(child: any) {return child.exitCode!==null||!!child.signalCode;}
function waitExit(child: any,ms=15000): Promise<void> {
  return new Promise<void>(resolve=>{if(!child||hasExited(child)){resolve();return;}const timer=setTimeout(resolve,ms);child.once('exit',()=>{clearTimeout(timer);resolve();});});
}
function waitReady(host: string,port: number,child: any,key: string | null,limitSeconds=300): Promise<void> {return new Promise<void>((resolve,reject)=>{let count=0,done=false;const finish=(error?: Error)=>{if(done)return;done=true;clearInterval(timer);error?reject(error):resolve();};child.once('error',(e: Error)=>finish(e));const timer=setInterval(()=>{if(hasExited(child)){finish(Error('O motor encerrou antes de ficar pronto.'));return;}http.get({hostname:host,port,path:'/health',headers:key?{Authorization:`Bearer ${key}`}:{},timeout:3000},r=>{r.resume();if(r.statusCode===200)finish();}).on('error',()=>{});if(++count>limitSeconds)finish(Error('Tempo esgotado ao carregar o modelo.'));},1000);});}
// Checagem de memória antes de iniciar: só "não cabe" impede; sem medição o launcher avisa e segue.
async function admit(signal: AbortSignal,check: (measured: any) => Promise<any>,dir: string=configuration.engineDir) {
  const measured=await untilAborted(planner.snapshot([],dir),signal);
  const admitted=await check(measured);
  signal.throwIfAborted();
  if(admitted.result.level==='no')throw Object.assign(Error(`${admitted.result.text}. Escolha outro dispositivo, um modelo ou contexto menor, ou pare outro modelo.`),{code:'insufficient_resources'});
  return admitted;
}
// Sozinho, o principal inicia como sempre (o -fit ajusta). A conta só entra com outro modelo do launcher carregado.
async function admitMain(model: any,settings: any,signal: AbortSignal,mode='server') {
  if(model.engine==='llamacpp')await checkDevice(settings?.device,configuration.engineDir);
  await assistant.yieldFor('main');
  return modelsLoaded()?admit(signal,measured=>planner.main(model,settings,measured,signal,mode)):{settings,result:null};
}
function memoryLine(result: any) {return result?`[launcher] Memória · ${result.text}\n`:'';}
function apiKeyPath(){return path.join(app.getPath('userData'),'server-api-key.txt');}
function addressInRange(address: string,range: string){const [networkAddress,prefixText]=range.split('/');const prefix=prefixText===undefined?32:Number(prefixText);const toInt=(value: string)=>value.split('.').reduce((number,octet)=>(number*256+Number(octet))>>>0,0);const mask=prefix===0?0:(0xffffffff<<(32-prefix))>>>0;return (toInt(address)&mask)===(toInt(networkAddress)&mask);}
function selectedModel(modelPath) {
  // Fora da lista ou apagado depois da última leitura: confere no disco antes de recusar.
  let model=allModels().find(m=>m.path===modelPath);if(!model||!fs.existsSync(model.path)){catalog.now();model=allModels().find(m=>m.path===modelPath);}
  if(!model) throw Error('Modelo não encontrado nas pastas configuradas.');return model;}
function availableModelDiskBytes() {for(const configured of configuration.modelDirs){if(!configured)continue;let dir=configured;while(!fs.existsSync(dir)){const parent=path.dirname(dir);if(parent===dir)break;dir=parent;}try{const stat=fs.statfsSync(dir);return Number(stat.bavail)*Number(stat.bsize);}catch{}}return null;}
let nvidiaProbe: Promise<any[]> | null=null;
const devicesProbes=new Map<string, Promise<any>>();
const fitCache=new Map<string, any>();
// Dispositivos que cada motor enxerga. Lista vazia ou falha não fica guardada: na próxima consulta mede de novo
// (a GPU dedicada de notebook pode demorar a acordar na primeira vez).
function llamaDevices(dir: string=configuration.engineDir) {
  if(!dir||!roleEngines.hasServer(dir))return Promise.resolve(null);
  if(!devicesProbes.has(dir))devicesProbes.set(dir,benchmark.listDevices(dir).catch(()=>null).then((list: any)=>{if(!list?.length)devicesProbes.delete(dir);return list;}));
  return devicesProbes.get(dir);
}
// Placa que o motor não tem: recusa antes de iniciar, com o nome dela. A lista guardada pode ser de quando a placa do
// notebook ainda dormia, então mede de novo antes de recusar.
async function checkDevice(wanted: any,dir: string) {
  if(!wanted||!engineDevices.missing(wanted,await llamaDevices(dir)).length)return;
  devicesProbes.delete(dir);engineDevices.check(wanted,await llamaDevices(dir));
}
function enginesRoot() {return path.join(app.getPath('userData'),'engines');}
function installedEngines() {return roleEngines.listInstalled(enginesRoot(),configuration.engineDir,{mainRelease:configuration.engineVersion||'',extra:configuration.externalEngines||[],names:configuration.engineNames||[]});}
// Motor do revisor ou do decisor: o escolhido para o papel ou, sem escolha, o do principal.
function roleEngineDir(role: string) {return roleEngines.resolve(configuration.roleEngines,role,configuration.engineDir);}
function roleEngineState() {
  const out: Record<string, any>={};
  for(const role of roleEngines.ROLES){const dir=roleEngineDir(role),chosen=configuration.roleEngines?.[role]||'';out[role]={dir,key:profileKey({engine:'llamacpp'},dir),chosen,same:roleEngines.samePath(dir,configuration.engineDir),missing:!!chosen&&!roleEngines.samePath(chosen,dir)};}
  return out;
}
function roleEngineNote(role: string) {
  const dir=roleEngineDir(role);
  return roleEngines.samePath(dir,configuration.engineDir)?'':` · motor ${roleEngines.describe(dir,{main:configuration.engineDir}).label}`;
}
function nvidiaGpus() {nvidiaProbe ||= hardware.detectNvidiaGpus().catch(()=>[]);return nvidiaProbe;}
// Build do llama-server da pasta do motor (oficial, Avalon, tandem.cpp), lido com --version e --help.
function currentBuild() {const b=configuration.engineBuild;return b&&b.dir===configuration.engineDir?b:null;}
let buildProbe: Promise<any> | null=null;
function refreshBuild(force=false) {
  const dir=configuration.engineDir;
  if(!dir||(!force&&currentBuild()?.build&&currentBuild().reasoning!==undefined&&currentBuild().moeCache!==undefined&&currentBuild().reasoningBudget!==undefined)) return Promise.resolve(currentBuild());
  buildProbe=engineBuild.probeBuild(dir).then((b: any)=>{if(b&&configuration.engineDir===dir){configuration.engineBuild={...b,dir};save();send('engines-changed',null);}return currentBuild();}).catch(()=>null);
  return buildProbe;
}
// Build (e suporte a raciocínio) de outro motor instalado, lido uma vez por pasta.
const otherBuilds=new Map<string, Promise<any>>();
async function buildFor(dir: string) {
  if(!dir||roleEngines.samePath(dir,configuration.engineDir))return currentBuild();
  if(!otherBuilds.has(dir))otherBuilds.set(dir,engineBuild.probeBuild(dir).catch(()=>null));
  return otherBuilds.get(dir);
}
function draftModelsFor(model: any) {return allModels().filter((m: any)=>m.engine==='llamacpp'&&m.path!==model.path&&(!model.size||m.size<model.size)).map((m: any)=>({path:m.path,name:m.name}));}
async function paramContext(model: any,settings: any={},dir: string=configuration.engineDir) {
  const info=modelInfo.modelInfo(model,{strataDir:strataServerDir(model,settings)});
  const base: any={engine:model.engine||'llamacpp',info,settings,parallel:Number(configuration.parallel)||1,hw:core.detectHardware()};
  if(base.engine==='llamacpp'){base.projector=model.projector||null;const build=await buildFor(dir);base.reasoning=build?.reasoning;base.reasoningBudget=build?.reasoningBudget;base.specTypes=build?.specTypes;base.devices=await llamaDevices(dir);base.draftModels=draftModelsFor(model);}
  if(base.engine==='vllm'){const gpus=await nvidiaGpus();base.gpuCount=gpus.length||null;}
  if(base.engine==='strata'){base.distribution=model.distribution;base.strataOptions=info?.server?.options||[];
    base.strataEngines=engines.strataInstalls(strataDirs()).filter((i: any)=>i.distribution===model.distribution&&!roleEngines.samePath(i.dir,model.strataDir)).map((i: any)=>i.label);}
  return base;
}
// Valida os ajustes contra o motor, o modelo e o hardware antes de salvar ou iniciar.
async function checkSettings(model: any,settings: any,dir: string=configuration.engineDir) {
  const ctx=await paramContext(model,settings,dir);
  core.validateSettings(settings,ctx.engine,ctx);
  return ctx;
}
function fitKey(model: any,settings: any,dir: string) {return dir+'|'+model.path+'|'+params.llamaArgs(settings,'fit').join(' ');}
async function gpuDetails(){gpuProbe ||= hardware.detectGpu().catch(()=>({name:null,memoryBytes:null,source:null}));return gpuProbe;}
async function modelGuidance(model=null,settings=null){return guidance.buildGuidance({hardware:core.detectHardware(),gpu:await gpuDetails(),availableDiskBytes:availableModelDiskBytes(),model,settings});}
// Aplica o zoom na janela, guarda nas configurações e avisa a tela para atualizar o rótulo.
function setZoom(value: unknown,persist=true){const factor=zoomMod.clampZoom(value);if(win&&!win.isDestroyed()){win.webContents.setZoomFactor(factor);win.webContents.send('zoom-changed',factor);}if(persist&&configuration.zoom!==factor){configuration.zoom=factor;save();}return factor;}
function createWindow() {
  // Sem o menu nativo (Arquivo/Editar/Exibir...): todas as funções estão na própria tela.
  win=new BrowserWindow({width:1100,height:850,minWidth:860,minHeight:650,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,zoomFactor:zoomMod.clampZoom(configuration.zoom)}});
  win.removeMenu();
  // Fechar a janela principal fecha também a do navegador do modelo (senão o app ficaria aberto só com ela).
  win.on('closed',()=>{modelBrowser?.close();});
  // Zoom: sem o menu nativo, os atalhos Ctrl + +, Ctrl + - e Ctrl + 0 e a roda do mouse com Ctrl são tratados aqui.
  win.webContents.on('before-input-event',(event,input)=>{const direction=zoomMod.zoomKey(input);if(!direction)return;event.preventDefault();setZoom(zoomMod.stepZoom(configuration.zoom,direction));});
  // Um clique da roda pode chegar como dois eventos seguidos: um degrau por clique.
  let lastWheel=0;win.webContents.on('zoom-changed',(_event,direction)=>{const now=Date.now();if(now-lastWheel<80)return;lastWheel=now;setZoom(zoomMod.stepZoom(configuration.zoom,direction));});
  win.webContents.on('did-finish-load',()=>setZoom(configuration.zoom,false));
  // O primeiro ShowWindow do Windows segue o modo de início do processo pai (SW_HIDE com windowsHide); o segundo, não.
  win.once('ready-to-show',()=>{if(!win?.isDestroyed()&&!win.isVisible())win.show();});
  win.loadFile(path.join(__dirname,'index.html'));
  win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://')||url.startsWith('http://')) shell.openExternal(url);return {action:'deny'};});
  win.webContents.on('will-navigate',(event,url)=>{event.preventDefault();if(url.startsWith('https://')||url.startsWith('http://')) shell.openExternal(url);});
  win.webContents.once('did-finish-load',()=>{const automatic=()=>{if(configuration.updateCheck!==false)checkUpdates().catch(()=>{});};automatic();setInterval(automatic,updater.CHECK_INTERVAL_MS);});
}
async function checkUpdates() {
  const info=await updater.checkForUpdate(app.getVersion());
  updateInfo=info;configuration.lastUpdateCheck=Date.now();save();
  if(info.available) send('update-available',info);
  return info;
}
// Linux: a AppImage é trocada no lugar e o .deb/.rpm é instalado pelo pkexec (o sistema pede a senha); depois o
// launcher reabre na versão nova. Sem permissão, sem pkexec ou se a instalação falhar, volta ao modo manual.
const RUNNING_NOTICE=' Os modelos em execução (servidor, conversa, revisor e decisor) serão encerrados.';
async function confirmInstall(message,always) {
  const running=anythingRunning();if(!always&&!running)return true;
  updateStage('Pacote conferido','Pacote conferido. Confirme a instalação na janela aberta.');
  const answer=await dialog.showMessageBox(win,{type:'question',buttons:['Instalar e reabrir','Cancelar'],defaultId:0,cancelId:1,message:message+(running?RUNNING_NOTICE:'')});
  return answer.response===0;
}
// Etapa da atualização na frase principal do cartão (o texto da barra sozinho passava despercebido).
function updateStage(label,message){send('update-progress',{percent:100,label,message});}
// Comando da última instalação que ficou para o usuário fazer à mão; o botão Copiar só copia este.
let updateCommand: string|null=null;
async function installLinuxUpdate(file) {
  const version=updateInfo.version;
  if(file.endsWith('.AppImage')) {
    const current=process.env.APPIMAGE;
    if(current&&fs.existsSync(current)) {
      if(!await confirmInstall(`Instalar a v${version} agora?`,false))return {action:'cancelled',file};
      try {
        updater.replaceAppImage(file,current);
        app.relaunch({execPath:current,args:[]});setTimeout(()=>app.quit(),300);
        return {action:'restarting',file:current};
      } catch {}
    }
    let target=file;
    if(current){const beside=path.join(path.dirname(current),path.basename(file));try{if(!fs.existsSync(beside))fs.copyFileSync(file,beside);target=beside;}catch{}}
    fs.chmodSync(target,0o755);shell.showItemInFolder(target);
    return {action:'appimage',file:target};
  }
  const command=updater.linuxInstallCommand(file),hint=updater.installHint(file);
  if(!command){updateCommand=hint;shell.showItemInFolder(file);return {action:'package',file,command:hint};}
  if(!await confirmInstall(`Instalar a v${version} agora? O sistema vai pedir a senha de administrador e o launcher reabre na versão nova.`,true))return {action:'cancelled',file};
  updateStage('Instalando','Instalando (aguardando a senha do sistema)…');
  const result=updater.installOutcome(await updater.runInstaller(command.command,command.args),file);
  if(result.action==='restarting'){app.relaunch();setTimeout(()=>app.quit(),300);}
  updateCommand=result.command||null;
  return result;
}
// Downloads the verified package; Windows runs the installer and quits, Linux installs and relaunches, macOS opens the disk image.
async function installUpdate() {
  if(!updateInfo?.available)throw Error('Nenhuma atualização disponível.');
  if(updateBusy)throw Error('A atualização já está em andamento.');
  if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');
  updateBusy=true;updateCommand=null;
  try {
    const file=await updater.downloadUpdate(updateInfo,path.join(app.getPath('userData'),'updates'),percent=>send('update-progress',{percent,label:`Baixando v${updateInfo.version}`}));
    if(process.platform==='win32') {
      if(anythingRunning()){updateStage('Pacote conferido','Pacote conferido. Confirme a instalação na janela aberta.');const answer=await dialog.showMessageBox(win,{type:'question',buttons:['Encerrar e atualizar','Cancelar'],defaultId:0,cancelId:1,message:'Os modelos em execução (servidor, conversa, revisor e decisor) serão encerrados para instalar a atualização.'});if(answer.response!==0)return {action:'cancelled',file};}
      spawn(file,[],{detached:true,stdio:'ignore'}).unref();
      setTimeout(()=>app.quit(),500);
      return {action:'installer',file};
    }
    if(process.platform==='darwin'){const error=await shell.openPath(file);if(error)throw Error(error);return {action:'opened',file};}
    return await installLinuxUpdate(file);
  } finally {updateBusy=false;}
}
// Uma instância só: abrir pelo atalho com o launcher aberto traz a janela existente (e a API de controle dela).
const headless=headlessMode.requested(process.argv);
const singleInstance=app.requestSingleInstanceLock();
if(!singleInstance)app.quit();
// Quem inicia o launcher oculto (ex.: windowsHide de outro app) deixa a janela invisível: abrir de novo precisa mostrá-la.
else app.on('second-instance',()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();if(!win.isVisible())win.show();win.focus();}else if(headless&&configuration&&app.isReady())createWindow();});
{const libs=core.nvidiaLibraryPath();if(libs)process.env.LD_LIBRARY_PATH=libs;}
require('./system_ca').trustSystem();
app.whenReady().then(()=>{if(!singleInstance)return;cliRun.sweepOldTempDirs();load();catalog.refresh().catch(()=>{});keyStore=apiKeys.createKeyStore({file:path.join(app.getPath('userData'),'api-keys.json'),cipher:keyCipher(),env:process.env});webKeys=webTools.createWebKeyStore(path.join(app.getPath('userData'),'web-search-key.json'),keyCipher());modelBrowser=modelBrowserModule.createModelBrowser(browserConfig);modelFolders=modelFoldersModule.createModelFolders(foldersConfig);launcherMcp=require('./launcher_mcp').createLauncherMcp({web:webApi,browser:modelBrowser,folders:modelFolders,version:app.getVersion()});if(!headless)createWindow();refreshControlApi().catch(()=>{}).then(()=>{if(headless){console.log(headlessMode.banner(controlApiState(),controlTokenPath()));if(!controlServer)app.exit(1);}});refreshBuild().catch(()=>{});refreshDocker().then(()=>send('engines-changed',null)).catch(()=>{});app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});
app.on('window-all-closed',()=>{if(process.platform!=='darwin'&&!headless) app.quit();});
app.on('before-quit',()=>{stopRelay();stopGuard();modelBrowser?.close();conjunto?.close();conjunto=null;conjuntoActive=null;assistantDownload?.abort();assistantProcess?.kill();assistant.stop().catch(()=>{});starts.cancelAll();reviewerProcess?.kill();controlServer?.close();controlServer=null;tuneAbort?.abort();shareProxy?.close();shareProxy=null;proxy?.close();conversation?.stop();apiChat?.chat.stop();stopContainer();if(server)server.kill();if(deciderProcess)deciderProcess.kill();for(const role of ORIGIN_ROLES){apiOrigins[role]?.close();apiOrigins[role]=null;}cliRun.cleanupLeftovers();});

ipcMain.handle('choose-video-local',async e=>{
  validateSender(e);
  if(process.platform!=='win32')return false;
  const result=await dialog.showOpenDialog(win,{properties:['openDirectory']});
  if(result.canceled)return false;
  const video=resolveVideoLocal(result.filePaths[0]);
  if(!video)throw Error('VIDEO_INVALID');
  const previous=configuration.hyperFramesDir;
  configuration.hyperFramesDir=video.root;
  try{save();}catch(error){configuration.hyperFramesDir=previous;throw error;}
  return true;
});
ipcMain.handle('abrir-video-local',async e=>{
  validateSender(e);
  const video=resolveVideoLocal(configuration.hyperFramesDir);
  if(!video)throw Error('VIDEO_UNAVAILABLE');
  const {root:pasta,exe,entry:entrada}=video;
  await new Promise<void>((resolve,reject)=>{
    const filho=spawn(exe,[entrada],{cwd:pasta,detached:true,stdio:'ignore',windowsHide:true});
    filho.once('error',reject);
    filho.once('spawn',()=>{filho.unref();resolve();});
  });
});
ipcMain.handle('state',async e=>{validateSender(e);await catalog.refresh();return state();});
ipcMain.handle('check-update',e=>{validateSender(e);return checkUpdates();});
ipcMain.handle('install-update',e=>{validateSender(e);return installUpdate();});
ipcMain.handle('copy-update-command',async e=>{validateSender(e);if(!updateCommand)throw Error('Nenhum comando de instalação para copiar.');await clipboard.writeText(updateCommand);return true;});
ipcMain.handle('zoom-get',e=>{validateSender(e);return zoomMod.clampZoom(configuration.zoom);});
ipcMain.handle('zoom-step',(e,direction)=>{validateSender(e);if(!['in','out','reset'].includes(direction))throw Error('Valor inválido.');return setZoom(zoomMod.stepZoom(configuration.zoom,direction));});
ipcMain.handle('set-update-check',(e,enabled)=>{validateSender(e);if(typeof enabled!=='boolean')throw Error('Valor inválido.');configuration.updateCheck=enabled;save();return state();});
handleWithModels('select-model',async(e,modelPath)=>{validateSender(e);const model=selectedModel(modelPath);configuration.selectedModelPath=modelPath;const engineHeld=await useModelEngine(model);save();return {...state(),engineHeld};});
ipcMain.handle('complete-setup',e=>{validateSender(e);configuration.firstRun=false;save();return state();});
ipcMain.handle('choose-dir',async(e,kind,index)=>{validateSender(e);if(kind==='engine'&&(anythingRunning()||tuneAbort))throw Error('Pare a execução atual antes de trocar o motor.');if(!['engine','models','strata','vllm','basalt','ninfer'].includes(kind))throw Error('Tipo de pasta inválido.');if(['strata','vllm','basalt','ninfer'].includes(kind)&&(serverBusy()||engineBusy))throw Error('Pare o servidor antes de trocar o motor.');if(kind==='vllm'&&engines.vllmMode()!=='venv')throw Error('No Windows o vLLM roda pelo Docker Desktop; não há pasta para escolher.');if(['strata','basalt','ninfer'].includes(kind)&&!engines.engineInfo(kind).supported)throw Error(engines.engineInfo(kind).unsupportedReason);const titles={engine:'Pasta dos binários llama.cpp',models:'Pasta de modelos (GGUF ou Hugging Face)',strata:'Pasta do Strata ou do PolyStrata',vllm:'Ambiente Python com vLLM (contém bin/vllm)',basalt:'Pasta do Basalt (contém bin/basalt)',ninfer:'Pasta do NInfer (com o ninfer-serve compilado)'};const result=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory'],title:titles[kind]});if(result.canceled)return state();const dir=result.filePaths[0];const installRoot=app.isPackaged?path.dirname(process.execPath):null;if(installRoot&&core.isWithin(installRoot,dir))throw Error('Escolha uma pasta fora da instalação do aplicativo; ela será removida na desinstalação.');if(kind==='engine'){const executable=path.join(dir,process.platform==='win32'?'llama-server.exe':'llama-server');if(!fs.existsSync(executable))throw Error('A pasta precisa conter llama-server.');useMainEngine(dir);rememberExternal(dir);configuration.engineBackend='external';configuration.engineVersion='';refreshBuild(true);devicesProbes.delete(dir);otherBuilds.delete(dir);}else if(kind==='strata'){if(!engines.strataInstalls([...strataDirs(),dir]).some((i: any)=>roleEngines.samePath(i.dir,dir)))throw Error('A pasta precisa ser uma instalação do Strata ou do PolyStrata já configurada (serve/server.py e .venv). Rode o instalador deles primeiro. Uma versão sem .venv só serve ao lado de outra completa do mesmo motor.');if(!strataDirs().some(d=>roleEngines.samePath(d,dir)))setStrataDirs([...strataDirs(),dir]);}else if(kind==='basalt'){if(!engines.detectBasalt(dir))throw Error('A pasta precisa conter bin/basalt (no Windows, bin\\basalt.exe). Descompacte o pacote do Basalt e escolha a pasta dele.');configuration.basaltDir=dir;}else if(kind==='ninfer'){if(!engines.detectNinfer(dir))throw Error('Não há ninfer-serve nessa pasta. Compile o NInfer primeiro e escolha a pasta do projeto.');configuration.ninferDir=dir;}else if(kind==='vllm'){if(!engines.vllmVenvReady(dir))throw Error('A pasta precisa conter bin/vllm.');configuration.vllmDir=dir;}else {if(index!==0&&index!==1)throw Error('Local de modelos inválido.');if(core.isWithin(app.getPath('userData'),dir))throw Error('Escolha uma pasta de modelos fora dos dados internos do aplicativo.');configuration.modelDirs[index]=dir;}save();if(kind==='models')await catalog.refresh();return state();});
ipcMain.handle('set-engine-name',(e,dir,name,url)=>{validateSender(e);const found=installedEngines().find((x: any)=>roleEngines.samePath(x.dir,String(dir||'')));if(!found)throw Error('Este motor não está mais instalado.');
  const own=roleEngines.engineName(name,url),rest=roleEngines.normalizeNames(configuration.engineNames).filter((n: any)=>!roleEngines.samePath(n.dir,found.dir));
  configuration.engineNames=own?[...rest,{dir:found.dir,...own}]:rest;save();return state();});
ipcMain.handle('import-strata-launch',async e=>{validateSender(e);const installs=engines.strataInstalls(strataDirs());if(!installs.length)throw Error('Adicione primeiro a pasta do Strata ou do PolyStrata.');
  const result=strataLaunch.importAll(installs);if(result.imported.length)await catalog.refresh();return result;});
ipcMain.handle('remove-strata-dir',(e,dir)=>{validateSender(e);if(serverBusy()||reviewerBusy()||engineBusy)throw Error('Pare o servidor e o revisor antes de tirar uma pasta.');
  const left=strataDirs().filter(d=>!roleEngines.samePath(d,String(dir||'')));if(left.length===strataDirs().length)throw Error('Esta pasta não está na lista.');setStrataDirs(left);save();return state();});
ipcMain.handle('clear-dir',async(e,index)=>{validateSender(e);if(index!==1)throw Error('A primeira localização é obrigatória.');configuration.modelDirs[1]='';save();await catalog.refresh();return state();});
ipcMain.handle('install-engine',async(e,backend)=>{validateSender(e);if(anythingRunning()||tuneAbort)throw Error('Pare a execução atual antes de trocar o motor.');if(!engine.backendOptions().some(item=>item.id===backend))throw Error('Backend inválido para este sistema.');const dir=path.join(enginesRoot(),Date.now().toString());let result;try{result=await engine.installEngine(dir,backend,(percent,label)=>send('progress',{percent,label}));}catch(error){log(`
[launcher] Falha ao instalar o llama.cpp (${backend}): ${error.message}
`);throw error;}try{roleEngines.writeManifest(result.path,result);}catch{}
  // O tipo do principal é lido antes de apagar a pasta antiga: depois dela sumir, não dá mais para saber se mudou.
  const previousKey=mainKey(),outcome=replaceSameType(result.path);
  // O novo vira o principal quando substitui o principal ou quando ainda não havia motor; senão fica disponível na lista.
  if(outcome.mainReplaced||!llamaReady())useMainEngine(result.path,previousKey);
  save();await refreshBuild(true);
  return {...state(),installed:{dir:result.path,key:roleEngines.engineKey(result.path),label:roleEngines.familyLabel(roleEngines.engineKey(result.path)),main:roleEngines.samePath(configuration.engineDir,result.path),replaced:outcome.replaced.length,failed:outcome.failed}};});
// Um download do mesmo tipo (outro Vulkan, outro CUDA…) substitui o anterior: só pastas que o launcher baixou em
// <userData>/engines, nunca uma pasta escolhida pelo usuário nem um link. Os papéis que usavam o antigo passam para o novo.
function replaceSameType(fresh: string) {
  const old: string[]=roleEngines.replaceable(installedEngines(),fresh,enginesRoot());
  let mainReplaced=false;const failed: string[]=[];
  for(const dir of old){
    if(roleEngines.samePath(dir,configuration.engineDir))mainReplaced=true;
    for(const role of roleEngines.ROLES)if(roleEngines.samePath(configuration.roleEngines?.[role],dir))configuration.roleEngines={...configuration.roleEngines,[role]:fresh};
    configuration.modelEngines=roleEngines.repointModelEngines(configuration.modelEngines,dir,fresh);
    try{fs.rmSync(dir,{recursive:true,force:true});}catch(error){failed.push(dir);log(`\n[launcher] Não foi possível apagar o motor antigo em ${dir}: ${error.message}\n`);}
    devicesProbes.delete(dir);otherBuilds.delete(dir);
  }
  fitCache.clear();
  return {replaced:old,mainReplaced,failed};
}
// Troca o motor do principal por outro já instalado. Os papéis em "Mesmo motor do principal" mudam junto: se o tipo
// mudou, o dispositivo salvo deles volta para Automático (Só CPU fica), como ao trocar o motor do papel.
function useMainEngine(dir: string,before: string=mainKey()) {
  const manifest=roleEngines.readManifest(dir);
  configuration.engineDir=dir;configuration.engineVersion=String(manifest?.release||'');configuration.engineBackend=String(manifest?.backend||'external');
  const after=mainKey();
  for(const role of roleEngines.ROLES){
    if(roleEngines.samePath(configuration.roleEngines?.[role],dir))configuration.roleEngines={...configuration.roleEngines,[role]:''};
    if(!configuration.roleEngines?.[role]&&before!==after&&configuration[role]?.device&&configuration[role].device!=='cpu')configuration[role]={...configuration[role],device:''};
  }
  fitCache.clear();migrateProfiles();
}
// Por que o motor do principal não pode mudar agora ('' = pode).
function mainEngineBlocked() {
  if(serverBusy()||chatBusy()||tuneAbort||engineBusy)return 'Pare o servidor, a conversa e o teste antes de trocar o motor do principal.';
  const following=roleEngines.ROLES.filter((role: string)=>!configuration.roleEngines?.[role]&&!apiOrigins[role as OriginRole]&&(role==='decider'?deciderBusy():reviewerBusy()));
  return following.length?`Pare o ${following.map((role: string)=>role==='decider'?'decisor':'revisor').join(' e o ')}: ele usa o mesmo motor do principal.`:'';
}
// Passa o principal para o motor salvo com o modelo. Devolve o motivo quando há um motor salvo e a troca não pode acontecer agora.
let engineHeldFor='';
async function useModelEngine(model: any) {
  engineHeldFor='';
  if((model?.engine||'llamacpp')!=='llamacpp')return '';
  const dir=roleEngines.modelEngine(configuration.modelEngines,model.path,installedEngines());
  if(!dir||roleEngines.samePath(dir,configuration.engineDir))return '';
  const blocked=mainEngineBlocked();if(blocked){engineHeldFor=model.path;return blocked;}
  useMainEngine(dir);save();await refreshBuild(true);return '';
}
ipcMain.handle('set-main-engine',async(e,dir)=>{
  validateSender(e);
  const blocked=mainEngineBlocked();if(blocked)throw Error(blocked);
  engineHeldFor='';
  const target=engineDirFor(dir);
  if(!roleEngines.samePath(target,configuration.engineDir)){useMainEngine(target);save();await refreshBuild(true);}
  return state();
});
// Abre a pasta de um motor instalado ou, sem pasta, a pasta onde o launcher guarda os motores baixados.
ipcMain.handle('open-engine-dir',async(e,dir)=>{
  validateSender(e);
  const target=dir?engineDirFor(dir):enginesRoot();
  fs.mkdirSync(target,{recursive:true});
  const error=await shell.openPath(target);if(error)throw Error(error);return true;
});
ipcMain.handle('refresh-engines',async e=>{validateSender(e);await refreshDocker();return state();});
ipcMain.handle('install-vllm',async e=>{
  validateSender(e);
  if(serverBusy()||engineBusy)throw Error('Pare o servidor antes de preparar o vLLM.');
  const mode=engines.vllmMode();
  if(!mode)throw Error(engines.engineInfo('vllm').unsupportedReason);
  engineBusy=true;
  const installLog=(text: string)=>log(String(text).slice(-3000));
  try {
    if(mode==='venv') {
      const dir=path.join(app.getPath('userData'),'engines',`vllm-${engines.VLLM_VERSION}-${Date.now()}`);
      const result=await engines.installVllm(dir,{onLog:installLog,onStep:(percent,label)=>send('progress',{percent,label})});
      configuration.vllmDir=result.path;save();
    } else {
      await refreshDocker();
      if(!docker.daemon)throw Error('Docker Desktop não encontrado ou parado. Instale-o com o backend WSL2 e suporte a GPU, abra-o e tente de novo.');
      send('progress',{percent:0,label:`Baixando ${engines.VLLM_IMAGE}`});
      await engines.pullVllmImage(installLog);
      await refreshDocker();
      send('progress',{percent:100,label:'vLLM pronto'});
    }
    return state();
  } catch(error) {log(`
[launcher] Falha ao preparar o vLLM: ${error.message}
`);throw error;} finally {engineBusy=false;}
});
handleWithModels('engine-recipe',async(e,modelPath,dir)=>{validateSender(e);const model=selectedModel(modelPath);if(model.engine!=='llamacpp')return null;const target=engineDirFor(dir);
  const build=roleEngines.samePath(target,configuration.engineDir)?currentBuild()||await refreshBuild():await buildFor(target);return engineBuild.recipeFor(build,model,draftModelsFor(model));});
ipcMain.handle('open-engine-link',async(e,kind)=>{validateSender(e);const url=Object.hasOwn(engineBuild.links,kind)?engineBuild.links[kind]:Object.hasOwn(engines.links,kind)?engines.links[kind]:Object.hasOwn(guidance.engineLinks,kind)?guidance.engineLinks[kind]:Object.hasOwn(decisions.links,kind)?decisions.links[kind]:Object.hasOwn(audio.APP_LINKS,kind)?audio.APP_LINKS[kind]:null;if(!url)throw Error('Link inválido.');await shell.openExternal(url);return url;});
// dir: motor do perfil editado em Configurações (vazio = o do principal). Salvar no mesmo tipo substitui o perfil desse tipo.
// keepEngine: guarda também o motor com o modelo (botão de Configurações › 03); o esforço do revisor salva só os ajustes.
handleWithModels('save-profile',async(e,modelPath,settings,dir,keepEngine=false)=>{validateSender(e);const model=selectedModel(modelPath);const target=engineDirFor(dir);await checkSettings(model,settings,target);storeProfile(model,settings,target);
  let engineHeld='';
  if(keepEngine===true&&model.engine==='llamacpp'&&target){configuration.modelEngines={...configuration.modelEngines,[model.path]:target};if(configuration.selectedModelPath===model.path)engineHeld=await useModelEngine(model);}
  save();return {...state(),engineHeld};});
handleWithModels('parameter-schema',async(e,modelPath,settings,dir)=>{validateSender(e);const model=selectedModel(modelPath);const target=engineDirFor(dir);const ctx=await paramContext(model,settings||{},target);
  const fit=ctx.engine==='llamacpp'&&!params.manualPlacement(settings||{})?fitCache.get(fitKey(model,settings||{},target))||null:null;return params.schemaFor(ctx,fit);});
handleWithModels('fit-values',async(e,modelPath,settings,dir)=>{validateSender(e);const model=selectedModel(modelPath);requireLlama(model,'O cálculo dos valores automáticos');
  if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');const target=engineDirFor(dir);if(!roleEngines.hasServer(target))throw Error('Instale o llama.cpp primeiro.');
  const ctx=await checkSettings(model,settings,target);if(params.manualPlacement(settings))throw Error('Com camadas na GPU, -cmoe ou --lazy-mode definidos, o ajuste automático (-fit) fica desligado e não há valores a calcular.');if(core.tensorPlacementSet(settings))return {...params.schemaFor(ctx,null),notice:'Valores automáticos não calculados: este perfil define a colocação dos tensores (Especialistas na CPU, -ncmoe ou -ot).'};
  const fit=await benchmark.fitParams(target,model,settings,{info:ctx.info});
  fitCache.set(fitKey(model,settings,target),fit);if(fitCache.size>50)fitCache.delete(fitCache.keys().next().value);return params.schemaFor(ctx,fit);});
ipcMain.handle('cancel-tune',e=>{validateSender(e);tuneAbort?.abort();return true;});
// Importação do TSV do launcher anterior: só entram perfis de modelos que existem nas pastas e que ainda não têm perfil.
function importLegacyFile(file: string) {
  const content=fs.readFileSync(file,'utf8');
  if(Buffer.byteLength(content,'utf8')>10*1024*1024)throw Error('Arquivo de perfis grande demais.');
  const parsed=parseLegacyProfiles(content),models=core.scanModels(configuration.modelDirs);
  const normalize=(value: string)=>process.platform==='win32'?path.win32.normalize(value).toLowerCase():path.normalize(value);
  const byPath=new Map<string,string>(models.map((model: any)=>[normalize(model.path),model.path] as [string,string]));
  let imported=0,missing=0,existing=0;
  // Os perfis importados valem para o tipo do motor em uso.
  if(parsed.profiles.length&&!mainKey())throw Error('Instale ou escolha o llama.cpp antes de importar: os perfis ficam ligados ao tipo do motor em uso.');
  for(const profile of parsed.profiles){const current=byPath.get(normalize(profile.path));if(!current){missing++;continue;}if(profileStore.get(configuration.engineProfiles,current,mainKey())){existing++;continue;}storeProfile({path:current,engine:'llamacpp'},params.migrateProfile(profile.settings));imported++;}
  if(imported)save();return {imported,missing,existing,invalid:parsed.ignored.length};
}
ipcMain.handle('import-legacy-profiles',async(e)=>{
  validateSender(e);
  const result=await dialog.showOpenDialog(win,{title:'Importar perfis do launcher anterior',properties:['openFile'],filters:[{name:'Perfis do launcher (*.tsv)',extensions:['tsv']}]});
  if(result.canceled)return null;
  return importLegacyFile(result.filePaths[0]);
});
// Exportar e importar todos os perfis de ajuste (todos os modelos e motores) em JSON, sem caminhos nem chaves.
// Sugestão de arquivo: pasta Documentos, nome com a máquina e a data local (vários PCs exportam sem sobrescrever um ao outro).
function exportDefaultPath(prefix: string) {
  const host=os.hostname().replace(/[^A-Za-z0-9._-]/g,'-')||'pc',now=new Date(),pad=(n: number)=>String(n).padStart(2,'0');
  return path.join(app.getPath('documents'),`${prefix}-${host}-${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}.json`);
}
function profileModels() {return allModels().map((m: any)=>({path:m.path,engine:m.engine||'llamacpp',sizeBytes:m.size}));}
// Acha um arquivo (LoRA, rascunho…) pelo nome: nas pastas de modelos ou num caminho que um perfil ou combinação salvos já usam.
function localFileFinder(models: any[]) {
  const saved=[...Object.values(profileStore.normalize(configuration.engineProfiles)).flatMap((byEngine: any)=>Object.values(byEngine)),
    ...comboList().map((c: any)=>c?.main?.settings).filter(Boolean)];
  return profileTransfer.fileFinder(models,profileTransfer.pathsInSettings(saved),(p: string)=>{try{return fs.statSync(p).isFile();}catch{return false;}});
}
function strataConfigOf(modelPath: string) {
  try{
    if(!/^strata-.+\.json$/i.test(path.basename(modelPath))||!strataDirs().some(dir=>core.isWithin(dir,modelPath)))return null;
    return JSON.parse(fs.readFileSync(modelPath,'utf8'));
  }catch{return null;}
}
handleWithModels('profiles-export',async(e)=>{validateSender(e);
  const store=profileStore.normalize(configuration.engineProfiles);
  if(!Object.keys(store).length)throw Error('Nenhum perfil salvo para exportar.');
  const res=await dialog.showSaveDialog(win,{title:'Exportar perfis de ajuste',defaultPath:exportDefaultPath('perfis-ajuste'),filters:[{name:'JSON',extensions:['json']}]});
  if(res.canceled||!res.filePath)return null;
  const hw=core.detectHardware(),gpu=await gpuDetails();
  const text=profileTransfer.toFile({store,models:profileModels(),machine:{platform:hw.platform,cpu:hw.cpu,ramBytes:hw.memoryBytes,gpu:gpu.name||undefined,vramBytes:gpu.memoryBytes||undefined},
    sessions:Number(configuration.parallel)||1,strataConfig:strataConfigOf,exportedAt:new Date().toISOString()});
  fs.writeFileSync(res.filePath,text);return res.filePath;});
let pendingProfileImport: {rows: any[]} | null=null;
handleWithModels('profiles-import-read',async(e)=>{validateSender(e);
  const res=await dialog.showOpenDialog(win,{title:'Importar perfis de ajuste',properties:['openFile'],filters:[{name:'Perfis (*.json, *.tsv)',extensions:['json','tsv']}]});
  if(res.canceled||!res.filePaths[0])return null;
  const file=res.filePaths[0];
  if(/\.tsv$/i.test(file))return {legacy:importLegacyFile(file)};
  if(fs.statSync(file).size>5*1024*1024)throw Error('Arquivo grande demais para ser de perfis.');
  const read=profileTransfer.fromFile(fs.readFileSync(file,'utf8'));
  const models=profileModels(),hw=core.detectHardware(),gpu=await gpuDetails();
  const plan=profileTransfer.planImport(read,{models,existing:(modelPath: string,key: string)=>profileStore.get(configuration.engineProfiles,modelPath,key),
    findFile:localFileFinder(models),
    machine:{vramBytes:gpu.memoryBytes||undefined,ramBytes:hw.memoryBytes,gpu:gpu.name||undefined},sessions:Number(configuration.parallel)||1});
  // O arquivo vem de fora: ajuste que o launcher recusaria ao salvar não entra.
  for(const row of plan.rows){if(!row.modelPath)continue;
    try{core.validateSettings(row.settings,row.strata?'strata':['vllm','basalt','ninfer'].includes(row.motor)?row.motor:'llamacpp');}catch(error: any){row.problem=`ajustes inválidos: ${error.message}`;row.modelPath=null;}}
  // Perfil de um tipo de motor llama.cpp que não está instalado aqui (ex.: CUDA vindo do Linux): entra, mas fica guardado sem uso.
  const installedKeys=new Set(installedEngines().map((e: any)=>e.key).filter(Boolean));
  for(const row of plan.rows as any[])if(row.modelPath&&!row.strata&&!['vllm','basalt','ninfer'].includes(row.motor)&&!installedKeys.has(row.motor))row.engineMissing=roleEngines.familyLabel(row.motor)||row.motor;
  pendingProfileImport=plan;
  return {rows:plan.rows.map(({settings: _settings,...row}: any)=>row),warnings:plan.warnings,errors:read.errors,origem:read.origem};});
ipcMain.handle('profiles-import',(e,ids)=>{validateSender(e);
  if(!pendingProfileImport)throw Error('Escolha o arquivo de perfis de novo.');
  const wanted=new Set(Array.isArray(ids)?ids.map(String):[]);
  const rows=pendingProfileImport.rows.filter((r: any)=>wanted.has(r.id)&&r.modelPath&&!r.problem);
  let replaced=0;const missingFiles: {file: string; motor: string; names: string[]}[]=[];
  for(const row of rows){
    if(profileStore.get(configuration.engineProfiles,row.modelPath,row.motor))replaced++;
    configuration.engineProfiles=profileStore.set(configuration.engineProfiles,row.modelPath,row.motor,row.settings);
    if(row.missingFiles.length)missingFiles.push({file:row.file,motor:row.motor,names:row.missingFiles});
  }
  if(rows.length)save();
  pendingProfileImport=null;
  return {imported:rows.length,replaced,missingFiles,state:state()};});
handleWithModels('recommend',async(e,modelPath,current)=>{validateSender(e);const model=selectedModel(modelPath);
  const info=modelInfo.modelInfo(model,{strataDir:model.strataDir||''});
  if(model.engine==='vllm')return core.recommendVllm(model,info,await nvidiaGpus());
  requireLlama(model,'A sugestão de ajustes');const gpu=await gpuDetails();const suggested=core.recommend(model,{...core.detectHardware(),gpuMemoryBytes:gpu.memoryBytes},info);
  // Contexto automático só funciona com o -fit ligado: com distribuição manual mantida, fica o contexto atual (ou 8192).
  return core.keepContextIfManual(suggested,current);});
ipcMain.handle('model-guidance',e=>{validateSender(e);return modelGuidance();});
ipcMain.handle('copy-guidance-prompt',async(e)=>{validateSender(e);const result=await modelGuidance();clipboard.writeText(result.prompt);return result.prompt;});
handleWithModels('analyze-with-model',async(e,modelPath,settings)=>{
  validateSender(e);
  if(serverBusy()||chatBusy()||tuneAbort)throw Error('Pare o servidor, a conversa ou o teste antes da análise.');
  const model=selectedModel(modelPath);requireLlama(model,'A análise pelo modelo');requireGenerative(model);
  settings=settings||savedProfile(model);
  const {prompt,session}=await starts.run('conversation',async(signal: AbortSignal)=>{
    await checkSettings(model,settings);
    const guide=await modelGuidance(model,settings),admitted=await admitMain(model,settings,signal,'cli');
    signal.throwIfAborted();
    return {prompt:guide.prompt,session:openConversation(model,admitted)};
  });
  try{await session.send(prompt);}catch(error){session.stop();conversation=null;throw error;}
  configuration.firstRun=false;save();
  return {prompt};
});
handleWithModels('tune',async(e,modelPath,settings,options: {budgetMinutes?: number; priority?: string; engineDir?: string}={})=>{
  validateSender(e);
  // O teste procura o teto da máquina: qualquer modelo ao lado falsearia os números e pode derrubar os dois.
  const requireIdle=()=>{if(anythingRunning()||engineBusy)throw Error('Pare o servidor, a conversa, o revisor e o decisor antes do teste.');if(tuneAbort)throw Error('Já existe um teste em execução.');};
  requireIdle();
  const model=selectedModel(modelPath);requireGenerative(model);
  if(model.engine==='strata')throw Error('O Strata e o PolyStrata não têm autotuning: quantização, contexto e GPU vêm da configuração do instalador deles.');
  if(model.engine==='basalt'||model.engine==='ninfer')throw Error(`O ${engines.engineInfo(model.engine).label} não tem autotuning: ajuste os campos do perfil.`);
  const dir=model.engine==='llamacpp'?engineDirFor(options?.engineDir):configuration.engineDir;
  const ctx=await checkSettings(model,settings,dir);requireIdle();
  const budgetMinutes=Number(options?.budgetMinutes)||10,priority=String(options?.priority||'generation');
  const controller=new AbortController();tuneAbort=controller;
  const progress=(text: string)=>send('tune-progress',text);
  try{
    if(model.engine==='vllm'){
      if(engines.engineInfo('vllm').mode==='docker'&&!docker.image)await refreshDocker();
      if(!engineReady('vllm'))throw Error('Prepare o vLLM em Configurações primeiro.');
      const probe=async(candidate: any,timeoutMs: number)=>{
        const port=await freePort('127.0.0.1',8300,8400);
        const command=engines.serverCommand(model,candidate,{host:'127.0.0.1',port,parallel:1,key:null,vllmDir:configuration.vllmDir,strataDirs:strataDirs(),runsDir:strataRunsDir(),
          containerName:engines.VLLM_CONTAINER_PREFIX+crypto.randomBytes(6).toString('hex')});
        return benchmark.probeServer({command,port,timeoutMs,signal:controller.signal,measure:(p: number)=>benchmark.measureOpenAi(p,controller.signal),stop:()=>stopContainer(command.containerName||null)});
      };
      const tuned=await benchmark.tuneVllm(model,settings,{probe,info:ctx.info,gpuCount:ctx.gpuCount,budgetMinutes,priority,onProgress:progress,signal:controller.signal});
      if(tuned?.best)lastTune.set(model.path,tuned.best);return tuned;
    }
    if(!roleEngines.hasServer(dir))throw Error('Instale o motor primeiro.');
    const tuned=await benchmark.tune(dir,model,settings,progress,controller.signal,{budgetMinutes,priority,info:ctx.info,devices:ctx.devices,hw:ctx.hw});
    if(tuned?.best)lastTune.set(model.path,tuned.best);return tuned;
  }finally{tuneAbort=null;}
});
handleWithModels('launch',async(e,modelPath,settings,options: {host?: string; parallel?: number; openBrowser?: boolean; keepHost?: boolean}={})=>{validateSender(e);return startServer(modelPath,settings,options);});
// Sem settings, usa o perfil salvo do modelo para o tipo do motor do principal (tela Llama e API de controle).
// persist:false (API de controle) não grava endereço nem sessões escolhidos na tela. keepHost: o endereço gravado está fora do
// ar (Tailscale desligado, por exemplo) e este início usa outro só desta vez.
async function startServer(modelPath: string,settings: any,options: {host?: string; parallel?: number; openBrowser?: boolean; persist?: boolean; keepHost?: boolean}={}) {
  await closing.wait('chat',()=>server);
  if(!(server&&active)) {
    if(serverBusy()||chatBusy()||tuneAbort||engineBusy)throw Error('Pare a execução atual antes de iniciar outra.');
    const model=selectedModel(modelPath);requireGenerative(model);
    // Troca de motor que esperava o servidor parar, ou modelo pedido pela API de controle: vale o motor salvo com ele.
    if(engineHeldFor===model.path||configuration.selectedModelPath!==model.path){const held=await useModelEngine(model);if(held)log(`\n[launcher] O motor salvo com este modelo não foi usado. ${held}\n`);}
    await startRole('chat',(signal: AbortSignal)=>launchMain(model,settings,options,signal));
  }
  const started=active;
  if(!started)throw Error('O servidor parou logo depois de iniciar.');
  // Sem navegador (VPS, Colab, VM sem interface) devolve a URL, o túnel SSH e onde fica a chave para abrir de outro computador.
  let browserOpened=false;
  if(options.openBrowser!==false&&network.hasBrowser()){try{await shell.openExternal(started.browserUrl);browserOpened=true;}catch{}}
  const remote=options.openBrowser!==false&&!browserOpened?network.remoteBrowserHelp(started.browserUrl,started.scope==='Local'?null:apiKeyPath()):null;
  return {...started,browserOpened,remote};
}
async function launchMain(model: any,requested: any,options: {host?: string; parallel?: number; persist?: boolean; keepHost?: boolean},signal: AbortSignal) {
  const modelPath=model.path,settings=requested||savedProfile(model);
  try{await checkSettings(model,settings);}
  catch(error){if(requested)throw error;throw Error(`${error.message} Corrija o perfil deste modelo para ${roleEngines.familyLabel(profileKey(model))||'este motor'} em Configurações › 03.`);}
  const info=engines.engineInfo(model.engine);
  if(!info.supported)throw Error(info.unsupportedReason);
  const access=network.accessOptions().find(item=>item.host===options.host);
  if(!access)throw Error('Escolha um endereço de rede disponível.');
  const parallel=network.validateParallel(options.parallel);
  if(model.engine==='vllm'&&info.mode==='docker'&&!docker.image)await refreshDocker();
  if(!engineReady(model.engine))throw Error(model.engine==='llamacpp'?'Instale ou selecione o llama.cpp primeiro.':model.engine==='vllm'?'Prepare o vLLM em Configurações primeiro.':model.engine==='strata'?'Escolha a pasta do Strata ou do PolyStrata em Configurações primeiro.':`Escolha a pasta do ${info.label} em Configurações › 01B primeiro.`);
  const admitted=await admitMain(model,settings,signal);
  const key=access.scope==='Local'?null:network.ensureKey(apiKeyPath());
  const port=await mainPort(access.host);
  signal.throwIfAborted();
  if(options.persist!==false){configuration.firstRun=false;if(!options.keepHost)configuration.accessHost=access.host;configuration.parallel=parallel;save();}
  let command: any;
  if(model.engine==='llamacpp') {
    const executable=path.join(configuration.engineDir,process.platform==='win32'?'llama-server.exe':'llama-server');
    command={file:executable,args:core.argsForModel(model,admitted.settings,'server',port,{host:access.host,parallel,keyPath:key?apiKeyPath():null}),env:params.llamaEnv(admitted.settings),cwd:configuration.engineDir};
  } else {
    command=engines.serverCommand(model,settings,{host:access.host,port,parallel,key,keyFile:key?apiKeyPath():null,vllmDir:configuration.vllmDir,strataDirs:strataDirs(),runsDir:strataRunsDir(),basaltDir:configuration.basaltDir,ninferDir:configuration.ninferDir,
      containerName:engines.VLLM_CONTAINER_PREFIX+crypto.randomBytes(6).toString('hex')});
  }
  const child=spawn(command.file,command.args,{cwd:command.cwd,env:{...process.env,...command.env},windowsHide:true,stdio:['ignore','pipe','pipe']});server=child;
  const containerName=command.containerName||null;serverContainer=containerName;
  // Cada início começa um registro novo: o relatório não mistura a saída de execuções anteriores.
  engineLog.clear();mainFailed=false;
  log(`
[launcher] Iniciando ${info.label} · ${model.name} · ${access.scope} ${access.host}:${port} · sessões ${parallel}
${memoryLine(admitted.result)}`);
  warming=null;
  if(model.engine==='strata'){const at=Number(settings.strataContext)||model.context||undefined;
    warming=runHints.strataMeter((tps: number)=>{lastRun.set(modelPath,{...combos.bestOf(lastRun.get(modelPath),[{generationTps:tps}]),context:at,note:'maior em uso, com o motor aquecido'});},()=>send('control-changed',null));
    log('[launcher] As primeiras respostas saem mais devagar, enquanto o modelo vem do disco. A medida de velocidade começa depois delas.\n');}
  const meter=warming,speed=model.engine==='llamacpp'?trackSpeed(modelPath,admitted.settings?.context):meter?(text: string)=>meter.feed(text):null;
  child.stdout.on('data',d=>{log(String(d).slice(-3000));speed?.(String(d));});
  child.stderr.on('data',d=>{log(String(d).slice(-3000));speed?.(String(d));});
  const cleanupServer=(code: any)=>{if(server===child){server=null;serverContainer=null;shareProxy?.close();shareProxy=null;proxy?.close();proxy=null;roleStopped('chat',code);}};
  child.on('exit',cleanupServer);
  child.on('error',err=>{log(`
[erro ao iniciar ${info.label}: ${err.message}]
`);cleanupServer(err);});
  try {
    // vLLM e Strata carregam mais devagar (compilação de grafos, modelos grandes): até 30 minutos.
    await waitReady(access.host,port,child,key,model.engine==='llamacpp'?300:1800);
    let browserUrl=`http://127.0.0.1:${port}${info.browserPath}`;
    const modelId=model.engine==='strata'?model.modelName:core.apiModelId;
    // Motor sem página de conversa (Strata): os proxies servem a do launcher na raiz e o monitor do motor em /monitor.
    // Sem chave (só 127.0.0.1) também passa por um proxy local, que é quem serve a página.
    const chatPage=info.chatPage?{model:modelId,engine:info.label.split(' /')[0],web:webApi,browser:modelBrowser,folders:modelFolders,tools:info.tools!==false,monitorPath:info.monitorPath||'/',monitorLabel:info.monitorLabel||null,modelProbe:info.modelProbe||'openai'}:null;
    let interfaceUrl=`http://${access.host}:${port}${info.browserPath}`;
    // llama.cpp: o launcher fica sempre na frente da interface (MCP do launcher e bloqueio do gerenciamento de modelos).
    const mcp=info.mcp?launcherMcp:null;
    if(key||chatPage||info.alwaysProxy){
      const [firstLocal,lastLocal]=network.localProxyRange(info);
      const localPort=await freePort('127.0.0.1',firstLocal,lastLocal).catch(()=>freePort());
      const sessionToken=crypto.randomBytes(24).toString('hex');
      proxy=await network.createProxy(access.host,port,key,localPort,sessionToken,{chatPage,mcp});sockets.watch(proxy,'proxy');
      browserUrl=`http://127.0.0.1:${localPort}${info.browserPath}?token=${sessionToken}`;
      if((chatPage||info.alwaysProxy)&&!key)interfaceUrl=browserUrl;
    }
    if(key){const sharePort=await freePort(access.host,8181,8280);shareProxy=await sharing.createShareProxy(access.host,port,key,sharePort,{chatPage,mcp});sockets.watch(shareProxy.server,'share');
      if(chatPage||info.alwaysProxy)interfaceUrl=`http://${access.host}:${shareProxy.port}/`;}
    // Valores em uso: registro do motor e, no llama.cpp, o /props (contexto real quando o -fit escolheu).
    const runtime=params.parseRuntimeLog(model.engine,engineLog.text());
    if(model.engine==='llamacpp'){try{const props=await new Promise<any>((resolve,reject)=>{http.get({hostname:access.host,port,path:'/props',headers:key?{Authorization:`Bearer ${key}`}:{},timeout:3000},r=>{let body='';r.on('data',d=>body+=d);r.on('end',()=>{try{resolve(JSON.parse(body));}catch(err){reject(err);}});}).on('error',reject);});
      const n=props?.default_generation_settings?.n_ctx;if(Number.isSafeInteger(n))runtime.context=String(n);if(Number.isSafeInteger(props?.total_slots))runtime.slots=String(props.total_slots);}catch{}}
    const context=model.engine==='strata'?(Number(settings.strataContext)||model.context||null):Number(runtime.context||settings.context)||(model.engine==='basalt'?8192:null);
    // PolyStrata não aceita --parallel: vale o número de sessões da configuração dele.
    const effectiveParallel=command.parallel??(model.engine==='strata'?model.parallel||1:parallel);
    if(signal.aborted||server!==child)throw Error('O motor encerrou antes de ficar pronto.');
    active={modelPath,resources:admitted.result,engine:model.engine,engineLabel:info.label,containerName,sharingEndpoint:shareProxy?.endpoint||null,context,modelId,host:access.host,scope:access.scope,port,parallel:effectiveParallel,runtime,executable:containerName?null:command.file,firewallProgram:containerName?null:(command.firewallProgram===undefined?command.file:command.firewallProgram),browserUrl,endpoint:`http://${access.host}:${port}/v1`,remoteUrl:interfaceUrl,chatPage:!!(chatPage||info.alwaysProxy)};
    active.place=model.engine==='llamacpp'?placeOf((await llamaDevices(configuration.engineDir))||[],String(admitted.settings?.device||'')):'dedicated';
    const facts=model.engine==='strata'?strataFacts(model,settings):null;
    const mainDevices=model.engine==='llamacpp'?await llamaDevices(configuration.engineDir):null,own=admitted.settings||{};
    active.autoDevice=autoDevices(mainDevices);active.cpuThreads=facts?facts.threads:model.engine==='llamacpp'?runHints.cpuThreads(engineLog.text(),runHints.splitsToCpu({...own,cpuMoe:own.cpuMoeAll==='on'?1:own.cpuMoe,devices:mainDevices,modelBytes:model.size})):0;active.mirrorHint=facts?.mirror||'';active.vramReserveMb=facts?.reserve??null;active.buffers=model.engine==='llamacpp'?runHints.buffersMib(engineLog.text()):{};
    active.device=String(admitted.settings?.device||'');active.cpuMoe=String(admitted.settings?.cpuMoe||'');active.moeCacheMib=String(admitted.settings?.moeCacheMib||'');active.fit=model.engine==='llamacpp'?params.manualPlacement(admitted.settings)?'off':'on':'';
    if(facts?.mirror)log(`[launcher] ${facts.mirror}\n`);
    startGuard();
  }catch(caught){const e=signal.aborted?caught:engineDevices.withReason(caught,engineLog.text());log(`
[launcher] Falha ao iniciar ${info.label}: ${e.message}
`);mainFailed=true;shareProxy?.close();shareProxy=null;proxy?.close();proxy=null;cleanupServer(null);stopContainer(containerName);try{child.kill();}catch{}await waitExit(child);throw e;}
}
function stopContainer(name: string | null=serverContainer) {
  if(!name)return;
  try{const command=engines.stopCommand({containerName:name});spawn(command.file,command.args,{windowsHide:true,stdio:'ignore'}).on('error',()=>{});}catch{}
}
function stopServer(): Promise<void> {closing.stop('chat',server);if(serverBusy())roleStatus.stopRequested('chat');const pending=starts.cancel('chat');shareProxy?.close();shareProxy=null;proxy?.close();proxy=null;stopContainer();server?.kill();stopApiOrigin('chat');return pending;}
ipcMain.handle('stop',e=>{validateSender(e);stopServer();return true;});
function deciderLogText(text: string) {deciderLog.append(text);send('decider-log',text);}
ipcMain.handle('decider-devices',async(e,role='decider')=>{validateSender(e);if(role==='main')return (await llamaDevices(configuration.engineDir))||[];if(!roleEngines.ROLES.includes(role))throw Error('Papel inválido.');return (await llamaDevices(roleEngineDir(role)))||[];});
ipcMain.handle('set-role-engine',(e,role,dir)=>{
  validateSender(e);
  if(!roleEngines.ROLES.includes(role))throw Error('Papel inválido.');
  if(role==='decider'?deciderBusy():reviewerBusy())throw Error(`Pare o ${role==='decider'?'decisor':'revisor'} antes de trocar o motor dele.`);
  const chosen=roleEngines.validateChoice(role,dir,installedEngines());
  const next=roleEngines.samePath(chosen,configuration.engineDir)?'':chosen;
  // Os nomes dos dispositivos são do motor (CUDA0, Vulkan1…): ao trocar de motor, o salvo volta para Automático (Só CPU vale em qualquer motor).
  if(!roleEngines.samePath(roleEngineDir(role),next||configuration.engineDir)&&configuration[role])configuration[role]={...configuration[role],device:configuration[role].device==='cpu'?'cpu':''};
  configuration.roleEngines={...roleEngines.normalizeRoles(configuration.roleEngines),[role]:next};
  save();return state();
});
handleWithModels('decider-start',async(e,modelPath,options: any={})=>{validateSender(e);return startDecider(modelPath,options);});
async function startDecider(modelPath: string,options: any={},persist=true) {
  await closing.wait('decider',()=>deciderProcess);
  if(deciderBusy())throw Error('O decisor já está em execução.');
  if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');
  if(!llamaReady())throw Error('Instale ou selecione o llama.cpp primeiro.');
  const model=selectedModel(modelPath);
  if(model.engine!=='llamacpp'||!model.decision)throw Error('Escolha um modelo de decisão (GGUF com metadados de decisão).');
  const opts=decisions.validateOptions(options);
  const access=network.accessOptions().find((item: any)=>item.host===opts.host);
  if(!access)throw Error('Escolha um endereço de rede disponível.');
  await startRole('decider',(signal: AbortSignal)=>launchDecider(model,opts,access,persist,signal));
  return state();
}
async function launchDecider(model: any,opts: any,access: any,persist: boolean,signal: AbortSignal) {
  const modelPath=model.path;
  const dir=roleEngineDir('decider');
  await checkDevice(opts.device,dir);
  await assistant.yieldFor('decider');
  const checked=modelsLoaded()?await admit(signal,async measured=>({result:await planner.decider(model,opts,measured,signal,dir)}),dir):{result:null};
  const key=access.scope==='Local'?null:network.ensureKey(apiKeyPath());
  const port=await freePort(access.host,decisions.PORTS.first,decisions.PORTS.last);
  signal.throwIfAborted();
  const executable=roleEngines.hasServer(dir)?path.join(dir,process.platform==='win32'?'llama-server.exe':'llama-server'):'';
  if(!executable)throw Error('O motor do decisor não foi encontrado. Escolha outro em Motor, no card do decisor.');
  const devices=(await llamaDevices(dir))||[];
  const args=decisions.serverArgs(model,opts,port,key?apiKeyPath():null,{vulkan:devices.some((d: any)=>/^vulkan/i.test(d.name))});
  if(persist){configuration.decider={modelPath,...opts};save();}
  const child=spawn(executable,args,{cwd:dir,env:process.env,windowsHide:true,stdio:['ignore','pipe','pipe']});deciderProcess=child;
  deciderLog.clear();deciderLogText(`[launcher] Iniciando o decisor · ${model.name} · ${access.scope} ${access.host}:${port}${roleEngineNote('decider')}\n${memoryLine(checked.result)}`);
  child.stdout.on('data',(d: Buffer)=>deciderLogText(String(d).slice(-3000)));
  child.stderr.on('data',(d: Buffer)=>deciderLogText(String(d).slice(-3000)));
  const cleanup=(code: any)=>{if(deciderProcess===child){deciderProcess=null;roleStopped('decider',code);}};
  child.on('exit',cleanup);
  child.on('error',(err: Error)=>{deciderLogText(`\n[erro ao iniciar o decisor: ${err.message}]\n`);cleanup(err.message);});
  try {
    await waitReady(access.host,port,child,key,180);
    if(signal.aborted||deciderProcess!==child)throw Error('O decisor encerrou antes de ficar pronto.');
    deciderActive={modelPath,resources:checked.result,name:model.name,type:model.decision,host:access.host,scope:access.scope,port,device:opts.device,context:opts.context,
      endpoint:`http://${access.host}:${port}/v1/systemone`,place:placeOf(devices,opts.device)};
    deciderActive.cpuThreads=runHints.cpuThreads(deciderLog.text(),runHints.splitsToCpu({device:opts.device,devices,modelBytes:model.size}));deciderActive.buffers=runHints.buffersMib(deciderLog.text());
    startGuard();
  } catch(error) {deciderLogText(`\n[launcher] Falha ao iniciar o decisor: ${error.message}\n`);try{child.kill();}catch{}cleanup(null);await waitExit(child);
    const hint=signal.aborted?'':decisions.loadHint(deciderLog.text(),roleEngines.describe(dir).release||(roleEngines.samePath(dir,configuration.engineDir)?configuration.engineVersion:''));throw hint?Error(hint):signal.aborted?error:engineDevices.withReason(error,deciderLog.text());}
}
function stopDecider(): Promise<void> {closing.stop('decider',deciderProcess);if(deciderBusy())roleStatus.stopRequested('decider');const pending=starts.cancel('decider');deciderProcess?.kill();stopApiOrigin('decider');return pending;}
ipcMain.handle('decider-stop',e=>{validateSender(e);stopDecider();return true;});
ipcMain.handle('copy-decider-endpoint',e=>{validateSender(e);if(!deciderActive)throw Error('Inicie o decisor primeiro.');clipboard.writeText(deciderActive.endpoint);return deciderActive.endpoint;});
// Teste da tela: o renderer não acessa a rede (CSP), então o pedido sai daqui, com a chave quando na rede.
ipcMain.handle('decider-test',async(e,input)=>{
  validateSender(e);if(!deciderActive)throw Error('Inicie o decisor primeiro.');
  const body=JSON.stringify(decisions.testRequest(input||{}));
  const key=deciderActive.scope==='Local'?null:network.ensureKey(apiKeyPath());
  const started=Date.now();
  const response: any=await new Promise((resolve,reject)=>{
    const req=http.request({hostname:deciderActive.host,port:deciderActive.port,path:'/v1/systemone',method:'POST',timeout:60000,
      headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),...(key?{Authorization:`Bearer ${key}`}:{})}},(r: any)=>{
      let text='';r.setEncoding('utf8');r.on('data',(d: string)=>{text+=d;if(text.length>1<<20)req.destroy(Error('Resposta grande demais.'));});
      r.on('end',()=>{let json: any=null;try{json=JSON.parse(text);}catch{}if(r.statusCode!==200)reject(Error(json?.error?.message||`O decisor respondeu ${r.statusCode}.`));else if(!json)reject(Error('Resposta inválida do decisor.'));else resolve(json);});});
    req.on('timeout',()=>req.destroy(Error('O decisor demorou demais para responder.')));req.on('error',reject);req.end(body);
  });
  return {...decisions.describeAnswer(response),ms:Date.now()-started};
});
function reviewerLogText(text: string) {reviewerLog.append(text);send('reviewer-log',text);}
function requireLlamaReady() {if(!llamaReady())throw Error('Instale ou selecione o llama.cpp primeiro.');}
async function startReviewer(modelPath: string,options: any={},persist=true) {
  await closing.wait('reviewer',()=>reviewerProcess);
  if(reviewerBusy())throw Error('O revisor já está em execução.');
  if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');
  const model=selectedModel(modelPath);review.requireModel(model);if(model.engine==='llamacpp')requireLlamaReady();
  const opts=review.validateOptions(options);
  const access=network.accessOptions().find((item: any)=>item.host===opts.host);
  if(!access)throw Error('Escolha um endereço de rede disponível.');
  await startRole('reviewer',(signal: AbortSignal)=>launchReviewer(model,opts,access,persist,signal));
  return state();
}
// Strata/PolyStrata: o motor se ajusta à VRAM livre e não informa a conta antes de carregar.
function strataReviewerCheck(model: any) {
  const profile=savedProfile(model),info=modelInfo.strataConfig(model.path),reserve=profile.strataReserve||strataRun.valueOf(info.args,'strataReserve');
  return {result:{level:'unknown',label:'Sem medição',text:`${model.distribution} se ajusta à VRAM livre ao carregar${reserve?` e deixa ${reserve} MiB de reserva`:''}. Se o Principal já ocupa a placa, aumente a reserva de VRAM dele antes.`},device:'',fit:'',cpuMoe:'',moeCacheMib:'',choice:''};
}
async function launchReviewer(model: any,opts: any,access: any,persist: boolean,signal: AbortSignal) {
  const strata=model.engine==='strata',dir=roleEngineDir('reviewer'),profile=savedProfile(model,dir);
  if(!strata)params.validateReasoning(profile,await paramContext(model,profile,dir));
  await assistant.yieldFor('reviewer');
  const {result,...placed}=strata?strataReviewerCheck(model):await admit(signal,measured=>planner.reviewer(model,opts,profile,measured,signal,dir),dir);
  const {device}=placed;
  const key=access.scope==='Local'?null:network.ensureKey(apiKeyPath());
  const port=await freePort(access.host,review.PORTS.first,review.PORTS.last);
  signal.throwIfAborted();
  let command: any,settings: any=profile;
  if(strata){
    settings=review.strataSettings(opts,profile,model,modelInfo.strataConfig(model.path));
    // Pasta própria: o Principal pode usar a mesma configuração com outros ajustes.
    command=engines.serverCommand(model,settings,{host:access.host,port,parallel:1,key,strataDirs:strataDirs(),runsDir:path.join(strataRunsDir(),'revisor')});
  } else {
    const executable=roleEngines.hasServer(dir)?path.join(dir,process.platform==='win32'?'llama-server.exe':'llama-server'):'';
    if(!executable)throw Error('O motor do revisor não foi encontrado. Escolha outro em Motor, no card do revisor.');
    command={file:executable,args:review.serverArgs(model,{...opts,...placed},port,profile,key?apiKeyPath():null),cwd:dir,env:{}};
  }
  // Guarda o que foi pedido: com Automático, o dispositivo e o cache de especialistas são escolhidos de novo a cada início.
  if(persist){configuration.reviewer={modelPath:model.path,...opts};save();}
  const child=spawn(command.file,command.args,{cwd:command.cwd,env:{...process.env,...command.env},windowsHide:true,stdio:['ignore','pipe','pipe']});reviewerProcess=child;
  reviewerLog.clear();reviewerLogText(`[launcher] Iniciando o revisor · ${model.name}${device?` · ${device}`:''}${placed.choice?` · ${placed.choice}`:''} · ${access.scope} ${access.host}:${port}${strata?'':roleEngineNote('reviewer')}\n${memoryLine(result)}`);
  child.stdout.on('data',(d: Buffer)=>reviewerLogText(String(d).slice(-3000)));
  child.stderr.on('data',(d: Buffer)=>reviewerLogText(String(d).slice(-3000)));
  const cleanup=(code: any)=>{if(reviewerProcess===child){reviewerProcess=null;roleStopped('reviewer',code);}};
  child.on('exit',cleanup);
  child.on('error',(err: Error)=>{reviewerLogText(`\n[erro ao iniciar o revisor: ${err.message}]\n`);cleanup(err.message);});
  try {
    await waitReady(access.host,port,child,key,strata?1800:300);
    if(signal.aborted||reviewerProcess!==child)throw Error('O revisor encerrou antes de ficar pronto.');
    reviewerActive={modelPath:model.path,name:model.name,engine:model.engine,host:access.host,scope:access.scope,port,device,context:strata?settings.strataContext||model.context:opts.context,fit:placed.fit,cpuMoe:placed.cpuMoe,moeCacheMib:placed.moeCacheMib,requested:{fit:opts.fit,cpuMoe:opts.cpuMoe,moeCacheMib:opts.moeCacheMib,extraArgs:opts.extraArgs},effort:strata?'':profile.effort||'',modelId:strata?model.modelName:review.ALIAS,resources:result,
      endpoint:`http://${access.host}:${port}/v1`,place:strata?'dedicated':placeOf((await llamaDevices(dir))||[],device)};
    const facts=strata?strataFacts(model,settings):null;reviewerActive.vramReserveMb=facts?.reserve??null;reviewerActive.buffers=strata?{}:runHints.buffersMib(reviewerLog.text());
    reviewerActive.cpuThreads=facts?facts.threads:runHints.cpuThreads(reviewerLog.text(),runHints.splitsToCpu({...placed,devices:await llamaDevices(dir),modelBytes:model.size}));
    startGuard();
  } catch(error) {reviewerLogText(`\n[launcher] Falha ao iniciar o revisor: ${error.message}\n`);try{child.kill();}catch{}cleanup(null);await waitExit(child);throw signal.aborted?error:engineDevices.withReason(error,reviewerLog.text());}
}
function stopReviewer(): Promise<void> {closing.stop('reviewer',reviewerProcess);if(reviewerBusy())roleStatus.stopRequested('reviewer');const pending=starts.cancel('reviewer');reviewerProcess?.kill();stopApiOrigin('reviewer');return pending;}
handleWithModels('reviewer-start',(e,modelPath,options: any={})=>{validateSender(e);return startReviewer(modelPath,options);});
ipcMain.handle('reviewer-stop',e=>{validateSender(e);stopReviewer();return true;});

// ---- Vigia dos modelos locais (regras em monitor.guardCheck, relógio em monitor.createGuard) ----
// Roda no processo principal enquanto o principal, o revisor ou o decisor locais estão no ar, com ou sem o Monitor aberto.
// Liga, desliga e limites em Configurações › Vigia (chave "guard" do settings.json). Desligado, nenhuma leitura roda.
// Automático: o llama.cpp pode usar qualquer placa do motor, então conta como integrada se houver uma na lista.
function onIntegrated(devices: any[],device: string) {
  if(device==='cpu')return false;
  return device?!!devices.find((d: any)=>d.name===device)?.integrated:devices.some((d: any)=>d.integrated);
}
function placeOf(devices: any[],device: string): 'integrated'|'dedicated'|'cpu' {return device==='cpu'?'cpu':onIntegrated(devices,device)?'integrated':'dedicated';}
// Sem dispositivo escolhido, o llama.cpp usa as placas dedicadas; sem nenhuma, a integrada; sem GPU, a CPU.
function autoDevices(devices: any[]|null): string {
  if(!devices)return '';
  const own=devices.filter(d=>!onIntegrated(devices,d.name));return (own.length?own:devices).map(d=>d.name).join(',')||'cpu';
}
let guardStatus: {at: string; lines: string[]}|null=null;
function guardTargets() {
  const keyFor=(scope: string)=>scope==='Local'?null:network.ensureKey(apiKeyPath());
  const out: any[]=[];
  if(server&&active)out.push({role:'chat',vramReserveMb:active.vramReserveMb,place:active.place||'dedicated',slots:active.engine==='llamacpp'&&!active.containerName,host:active.host,port:active.port,key:keyFor(active.scope)});
  if(reviewerProcess&&reviewerActive)out.push({role:'reviewer',vramReserveMb:reviewerActive.vramReserveMb,place:reviewerActive.place||'dedicated',slots:reviewerActive.engine!=='strata',host:reviewerActive.host,port:reviewerActive.port,key:keyFor(reviewerActive.scope)});
  if(deciderProcess&&deciderActive)out.push({role:'decider',place:deciderActive.place||'dedicated',slots:true,host:deciderActive.host,port:deciderActive.port,key:keyFor(deciderActive.scope)});
  return out;
}
const guard=monitor.createGuard({
  config:()=>configuration.guard,
  targets:guardTargets,
  readRam:()=>hostMemory.available()/1024**2,
  readWindows:process.platform==='win32'?async(since: number)=>{const out=await monitor.runScript(monitor.guardScript(since),15000);return out?monitor.parseGuard(out):null;}:undefined,
  readNvidia:()=>monitor.readNvidia(),
  readSlots:async(t: any)=>{const r=await monitor.fetchSlots(t.host,t.port,t.key,5000);return r.slots?monitor.slotStates(r.slots):r.noAnswer?null:undefined;},
  onStop:guardStop,
  onWarn:guardWarn,
  onStatus:(status: any)=>{guardStatus=status;send('guard-status',status);},
});
function startGuard() {guard.start();}
function stopGuard() {guard.stop();}
const GUARD_NAMES: Record<string,string>={chat:'Principal',reviewer:'Revisor',decider:'Decisor'};
function guardLog(role: string,text: string) {(role==='reviewer'?reviewerLogText:role==='decider'?deciderLogText:log)(`\n[launcher] ${text}\n`);}
function guardNotify(text: string) {try{if(Notification.isSupported())new Notification({title:'Llama Desktop Launcher',body:text}).show();}catch{}}
function guardStop(role: string,reason: string) {
  const text=`Vigia: ${GUARD_NAMES[role]||role} parado porque ${reason}.`;
  roleStatus.guardStopped(role,text);
  guardLog(role,text);send('guard-stop',{role,text});guardNotify(text);
  (role==='reviewer'?stopReviewer():role==='decider'?stopDecider():stopServer()).catch(()=>{});
}
function guardWarn(role: string|null,text: string) {
  const line=`Vigia: ${text}`;
  if(role)guardLog(role,line);
  send('guard-warn',{role,text:line});guardNotify(line);
}
function guardState() {return {config:monitor.guardConfig(configuration.guard),defaults:monitor.GUARD_DEFAULTS,limits:monitor.GUARD_LIMITS,status:guardStatus,running:guard.running()};}
ipcMain.handle('guard-set',(e,value)=>{
  validateSender(e);
  configuration.guard=monitor.validateGuard(value,configuration.guard);save();
  if(configuration.guard.enabled)guard.start();else{guard.stop();guardStatus=null;}
  return guardState();
});
ipcMain.handle('guard-reset',e=>{validateSender(e);const enabled=monitor.guardConfig(configuration.guard).enabled;configuration.guard={...monitor.guardConfig({}),enabled};save();if(enabled)guard.start();return guardState();});

// ---- Funções de nuvem (origem API): repasse em processo, mesmo host e faixa de portas da função local ----
const originLog=(role: OriginRole)=>role==='chat'?log:role==='reviewer'?reviewerLogText:deciderLogText;
function originConfig(role: OriginRole) {return apiProviders.normalizeOrigin(configuration.origins?.[role],role);}
function storeOrigin(role: OriginRole,value: any) {
  const origins=configuration.origins&&typeof configuration.origins==='object'?configuration.origins:{};
  configuration.origins={...origins,[role]:value};
}
// Fecha o repasse e segue o mesmo caminho de parada da saída do processo local (roleStopped).
function stopApiOrigin(role: OriginRole) {
  const origin=apiOrigins[role];
  if(!origin)return;
  apiOrigins[role]=null;originUsage[role]=null;
  try{origin.close();}catch{}
  originLog(role)(`\n[launcher] ${ORIGIN_LABELS[role]} remoto desligado.\n`);
  roleStopped(role,null);
}
// Um só caminho de parada por função (processo local ou repasse de nuvem): zera o objeto ativo, desliga o que depende dela e avisa a tela.
function roleStopped(role: OriginRole,code: any) {
  roleStatus.exited(role,!!activeOf(role),`${ORIGIN_LABELS[role]} encerrou sozinho${code==null?'':` (${code?.message||code})`}. Veja o registro do motor.`);
  if(role==='chat'){active=null;endApiChat('O Principal parou.');stopConjunto('O Principal parou.');send('stopped',code);}
  else if(role==='reviewer'){reviewerActive=null;if(conjuntoActive?.useReviewer)stopConjunto('O Revisor parou.');send('reviewer-stopped',code);}
  else {deciderActive=null;if(conjuntoActive?.useDecider)stopConjunto('O Decisor parou.');send('decider-stopped',code);}
}
// Contexto do Principal de nuvem (os comandos de cliente exigem): o context_length do provedor em até 3 s, senão 32768.
async function apiContext(provider: any,model: string,key: string,signal: AbortSignal) {
  try{
    const list=await untilAborted(apiProviders.listModels({provider,key,timeoutMs:3000}),signal) as {id: string; context?: number}[];
    const found=list.find(item=>item.id===model);
    if(found?.context)return found.context;
  }catch{signal.throwIfAborted();}
  return 32768;
}
// persist:false (API de controle, combinações) não grava o endereço escolhido.
async function startOrigin(role: OriginRole,host: any,persist=true) {
  role=originRole(role);
  if(role==='chat'){if(serverBusy()||chatBusy()||tuneAbort||engineBusy)throw Error('Pare a execução atual antes de iniciar outra.');}
  else {
    if(roleBusy(role))throw Error(role==='decider'?'O decisor já está em execução.':'O revisor já está em execução.');
    if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');
  }
  const cfg=originConfig(role);
  if(cfg.origin==='local')throw Error('Escolha a origem API ou CLI para esta função primeiro.');
  if(cfg.origin==='cli'){
    const program=cliPrograms.programById(cfg.program);
    const unsupported=cliPrograms.unsupportedReason(program.id);
    if(unsupported)throw Error(unsupported);
    const resolved=cliPrograms.resolveProgram(program.id);
    if(!resolved)throw Error(`O ${program.label} não foi encontrado nesta máquina.`);
    if(program.id==='opencode'&&!cfg.cliModel)throw Error('No OpenCode, escreva o modelo como provedor/modelo.');
    const access=network.accessOptions().find((item: any)=>item.host===host);
    if(!access)throw Error('Escolha um endereço de rede disponível.');
    // A conferência (até 15 s) roda dentro do início pendente: a função fica ocupada e Parar a cancela.
    await startRole(role,async(signal: AbortSignal)=>{await untilAborted(cliRun.checkIsolation(program.id,resolved),signal);return launchCliOrigin(role,cfg,program,resolved,access,persist,signal);});
    return state();
  }
  if(role==='decider'&&cfg.provider!==apiProviders.DECISION_PROVIDER)throw Error('O Decisor por API usa só a OpenRouter.');
  if(!cfg.model)throw Error('Escolha o modelo da API.');
  const provider=apiProviders.providerById(cfg.provider);
  // Lida uma vez por início: o resolve lê o arquivo do cofre a cada chamada.
  const providerKey=keyStore?.resolve(keyArea(role),provider.id)?.key;
  if(!providerKey)throw Error(apiProviders.missingKeyMessage(provider));
  const access=network.accessOptions().find((item: any)=>item.host===host);
  if(!access)throw Error('Escolha um endereço de rede disponível.');
  await startRole(role,(signal: AbortSignal)=>launchApiOrigin(role,cfg,provider,providerKey,access,persist,signal));
  return state();
}
// Lançamento comum do repasse remoto (API ou CLI): porta, log, persistência, servidor e objeto ativo. O que muda entre
// os dois vem em spec: texto do log, contexto do Principal, fábrica do servidor e identidade do objeto ativo.
async function launchOrigin(role: OriginRole,access: any,persist: boolean,signal: AbortSignal,cfg: any,spec: {kind: 'API'|'CLI'; logDetail: string; context: number|null;
  create: (o: {exposedModel: string; launcherKey: string|null; onEvent: (ev: any)=>void})=>any; identity: any; engine: string; engineLabel: string}) {
  const launcherKey=access.scope==='Local'?null:network.ensureKey(apiKeyPath());
  const port=role==='chat'?await mainPort(access.host):role==='reviewer'?await freePort(access.host,review.PORTS.first,review.PORTS.last):await freePort(access.host,decisions.PORTS.first,decisions.PORTS.last);
  signal.throwIfAborted();
  const write=originLog(role),label=ORIGIN_LABELS[role];
  if(role==='chat'){engineLog.clear();mainFailed=false;}else if(role==='reviewer')reviewerLog.clear();else deciderLog.clear();
  write(`[launcher] Ligando ${label} por ${spec.kind} · ${spec.logDetail} · ${access.scope} ${access.host}:${port}\n`);
  if(persist){
    storeOrigin(role,{...(configuration.origins?.[role]||{}),...cfg,host:access.host});
    if(role==='chat'){configuration.firstRun=false;configuration.accessHost=access.host;}
    save();
  }
  const exposedModel=role==='chat'?core.apiModelId:role==='reviewer'?review.ALIAS:decisions.ALIAS;
  const origin=spec.create({exposedModel,launcherKey,
    onEvent:(ev: any)=>{if(ev.kind==='fim')originUsage[role]=ev.tokens&&(ev.tokens.prompt!==undefined||ev.tokens.completion!==undefined)?{prompt:ev.tokens.prompt??0,completion:ev.tokens.completion??0}:null;write(`${apiOrigin.originLogLine(ev)}\n`);}});
  try{
    // O listen é o "pronto": não há modelo para carregar.
    await origin.listen(port,access.host);
    if(signal.aborted)throw Error(`O ${label} remoto foi desligado antes de ficar pronto.`);
  }catch(error){
    try{origin.close();}catch{}
    write(`\n[launcher] Falha ao ligar o ${label} por ${spec.kind}: ${error.message}\n`);
    throw error;
  }
  sockets.watch(origin.server,'origin');
  apiOrigins[role]=origin;
  const common={...spec.identity,host:access.host,scope:access.scope,port,endpoint:`http://${access.host}:${port}/v1`,resources:null};
  if(role==='chat')active={...common,engine:spec.engine,engineLabel:spec.engineLabel,modelId:core.apiModelId,parallel:4,context:spec.context,modelPath:'',remoteUrl:null,browserUrl:null,
    containerName:null,firewallProgram:process.execPath,runtime:{},sharingEndpoint:null};
  else if(role==='reviewer')reviewerActive={...common,modelId:review.ALIAS};
  else deciderActive={...common,modelId:decisions.ALIAS,endpoint:`http://${access.host}:${port}/v1/systemone`};
}
async function launchApiOrigin(role: OriginRole,cfg: any,provider: any,providerKey: string,access: any,persist: boolean,signal: AbortSignal) {
  const context=role==='chat'?await apiContext(provider,cfg.model,providerKey,signal):null;
  return launchOrigin(role,access,persist,signal,cfg,{kind:'API',logDetail:`${provider.label} · ${cfg.model}`,context,engine:'api',engineLabel:`API · ${provider.label}`,
    identity:{origin:'api',provider:provider.id,providerLabel:provider.label,apiModel:cfg.model,sourceLabel:provider.label,sourceModel:cfg.model,name:`${provider.label} · ${cfg.model}`},
    create:({exposedModel,launcherKey,onEvent})=>apiOrigin.createApiOrigin({role,exposedModel,provider:{id:provider.id,label:provider.label,baseUrl:provider.baseUrl},model:cfg.model,providerKey,launcherKey,onEvent})});
}
// Origem CLI: o executor entrega cada pedido ao programa da assinatura (sem chave de provedor); contexto de reserva 32768.
async function launchCliOrigin(role: OriginRole,cfg: any,program: {id: string; label: string},resolved: CliResolved,access: any,persist: boolean,signal: AbortSignal) {
  const sourceModel=cfg.cliModel||'modelo padrão';
  return launchOrigin(role,access,persist,signal,cfg,{kind:'CLI',logDetail:`${program.label} · ${sourceModel}`,context:32768,engine:'cli',engineLabel:`CLI · ${program.label}`,
    identity:{origin:'cli',program:program.id,sourceLabel:program.label,sourceModel,name:`${program.label} · ${sourceModel}`},
    create:({exposedModel,launcherKey,onEvent})=>cliOriginMod.createCliOrigin({role,exposedModel,program:program.id,resolved,model:cfg.cliModel,launcherKey,onEvent})});
}
ipcMain.handle('origin-set',(e,role,value)=>{
  validateSender(e);role=originRole(role);
  const input=value&&typeof value==='object'?value:{};
  const current=originConfig(role);
  const origin=input.origin===undefined?current.origin:input.origin;
  if(origin!=='local'&&origin!=='api'&&origin!=='cli')throw Error('Origem inválida.');
  const provider=input.provider===undefined?current.provider:input.provider;
  // A regra "só OpenRouter" vale só para o Decisor por API; o Decisor por CLI aceita qualquer programa.
  if(origin==='api'&&role==='decider'&&provider!==apiProviders.DECISION_PROVIDER)throw Error('O Decisor por API usa só a OpenRouter.');
  apiProviders.providerById(provider);
  const model=input.model===undefined?current.model:typeof input.model==='string'?input.model.trim():input.model;
  if(model!==''&&(typeof model!=='string'||!apiProviders.MODEL_ID.test(model)))throw Error('ID de modelo inválido.');
  const program=input.program===undefined?current.program:cliPrograms.programById(input.program).id;
  const cliModel=input.cliModel===undefined?current.cliModel:typeof input.cliModel==='string'?input.cliModel.trim():input.cliModel;
  if(cliModel!==''&&(typeof cliModel!=='string'||!apiProviders.MODEL_ID.test(cliModel)))throw Error('ID de modelo inválido.');
  if(origin===current.origin&&provider===current.provider&&model===current.model&&program===current.program&&cliModel===current.cliModel)return state();
  if(roleBusy(role))throw Error('Pare a função antes de trocar a origem.');
  storeOrigin(role,{origin,provider,model,program,cliModel,host:current.host});save();
  return state();
});
ipcMain.handle('origin-key-save',(e,role,provider,key)=>{
  validateSender(e);role=originRole(role);
  // A chave nunca volta para a tela nem entra no registro: só o estado (salva, desta sessão, variável ou nenhuma).
  keyStore.save(keyArea(role),String(provider),key);
  return state();
});
ipcMain.handle('origin-key-remove',(e,role,provider)=>{validateSender(e);role=originRole(role);keyStore.remove(keyArea(role),String(provider));return state();});
ipcMain.handle('origin-models',async(e,role,providerId)=>{
  validateSender(e);role=originRole(role);
  if(role==='decider'&&providerId!==apiProviders.DECISION_PROVIDER)throw Error('O Decisor por API usa só a OpenRouter.');
  const provider=apiProviders.providerById(String(providerId));
  const key=keyStore.resolve(keyArea(role),provider.id)?.key??null;
  return apiProviders.listModels({provider,key,decisions:role==='decider'});
});
ipcMain.handle('origin-cli-models',async(e,role,programId)=>{
  validateSender(e);originRole(role);
  const program=cliPrograms.programById(String(programId));
  const unsupported=cliPrograms.unsupportedReason(program.id);
  if(unsupported)throw Error(unsupported);
  const resolved=cliPrograms.resolveProgram(program.id);
  if(!resolved)throw Error(`O ${program.label} não foi encontrado nesta máquina.`);
  return cliRun.listCliModels(program.id,resolved);
});
ipcMain.handle('origin-start',(e,role,options)=>{validateSender(e);return startOrigin(originRole(role),options?.host);});
ipcMain.handle('monitor-cancel-origin',(e,role,id)=>{
  validateSender(e);role=originRole(role);
  const origin=apiOrigins[role as OriginRole];
  if(!origin)throw Error('A função remota está desligada.');
  if(!origin.cancel(Number(id)))throw Error('O pedido já terminou.');
  return true;
});

// ---- Combinações (1 a 3 modelos com motor, ajustes, máquina de origem, medições e uso) ----
// Melhor resultado do último autotuning de cada modelo nesta sessão: entra como medição ao salvar a combinação.
const lastTune=new Map<string, any>();
// Velocidade em uso: o log do llama-server traz os tok/s de cada resposta. Fica na memória o maior prompt e a maior
// geração por modelo nesta sessão; entram na combinação no próximo "Salvar atual".
const lastRun=new Map<string, any>();
function trackSpeed(modelPath: string,context: any) {
  let tail='';
  return (chunk: string)=>{const text=tail+chunk,cut=text.lastIndexOf('\n');if(cut<0){tail=text.slice(-2000);return;}
    tail=text.slice(cut+1).slice(-2000);const seen=combos.parseTimings(text.slice(0,cut));if(!seen.length)return;
    lastRun.set(modelPath,{...combos.bestOf(lastRun.get(modelPath),seen),context:Number(context)||undefined,note:'maior em uso'});};
}
function comboList(): any[] {return Array.isArray(configuration.combinations)?configuration.combinations:[];}
function comboModels() {return allModels().map((m: any)=>({...(m.engine==='strata'?{gguf:m.gguf,strataVersion:m.strataVersion}:{}),path:m.path,engine:m.engine||'llamacpp',sizeBytes:m.size,distribution:m.distribution}));}
function comboFind(name: string) {const c=comboList().find((x: any)=>x.name===name);if(!c)throw Error('Combinação não encontrada.');return combos.normalize(c);}
function comboStore(list: any[]) {configuration.combinations=list;save();}
function comboReplace(combo: any) {comboStore(comboList().map((x: any)=>x.name===combo.name?combo:x));}
async function comboPlan(combo: any,choices: Record<string, string>={}) {
  const gpu=await gpuDetails(),hw=core.detectHardware();
  return combos.planApply(combo,{models:comboModels(),families:installedEngines().map((e: any)=>e.key),currentFamily:mainKey(),engineNames:installedEngines().map((e: any)=>e.name).filter(Boolean),vramBytes:gpu.memoryBytes||undefined,ramBytes:hw.memoryBytes,
    existingProfile:(modelPath: string,key: string)=>profileStore.get(configuration.engineProfiles,modelPath,key),choices,findFile:localFileFinder(profileModels())});
}
function comboStatus(list: any[]) {
  const models=comboModels();
  return Object.fromEntries(list.map((c: any)=>{const roles=[c.main,c.decider,c.reviewer].filter((r: any)=>r&&!isRemote(r));
    const missing=roles.filter((r: any)=>!combos.findModel(r.model,models,r.strata).candidates.length).map((r: any)=>r.model.file);
    return [c.name,{ok:!missing.length,missing,sources:roles.filter((r: any)=>missing.includes(r.model.file)&&r.model.source).map((r: any)=>r.model.source)}];}));
}
function comboListState() {const list=comboList();return {list,status:comboStatus(list)};}
// Aplica o plano: perfil do Principal, decisor e revisor (papel ausente fica desligado) e o modelo selecionado.
async function comboApply(name: string,choices: Record<string, string>={},overwrite=false) {
  const combo=comboFind(name),plan=await comboPlan(combo,choices);
  for(const step of plan.steps)if(step.origin==='cli'){const unsupported=cliPrograms.unsupportedReason(step.program);if(unsupported)throw Error(unsupported);}
  if(plan.missing.length)throw Error(`Faltam nesta máquina: ${plan.missing.join(', ')}.`);
  if(plan.ambiguous.length)throw Error('Escolha qual modelo usar quando há mais de um com o mesmo nome.');
  if(plan.conflicts.length&&!overwrite)throw Error(`O perfil de ${plan.conflicts.join(', ')} seria substituído.`);
  if(serverBusy()||chatBusy()||tuneAbort||engineBusy||deciderBusy()||reviewerBusy())throw Error('Pare o servidor, a conversa, o decisor, o revisor e o teste antes de aplicar uma combinação.');
  roleStatus.clear();
  const main=plan.steps.find((s: any)=>s.role==='main');
  const mainApi=isRemote(main);
  engineHeldFor='';
  // Motor do principal: troca para o da combinação quando ele está instalado aqui.
  const engineOf=(key: string)=>installedEngines().find((x: any)=>x.key===key)?.dir;
  // Entre builds do mesmo tipo, vale a que foi salva com o modelo.
  const own=mainApi?'':roleEngines.modelEngine(configuration.modelEngines,main.modelPath,installedEngines()),pinned=own&&roleEngines.engineKey(own)===main.familyKey?own:'';
  if(!mainApi&&main.familyKey&&combo.main.model.engine==='llamacpp'&&(main.familyKey!==mainKey()||pinned||combo.main.engineName)){const own20=combo.main.engineName?installedEngines().find((x: any)=>x.name&&x.name.toLowerCase()===combo.main.engineName.toLowerCase()&&x.key===main.familyKey)?.dir:'';const dir=own20||pinned||engineOf(main.familyKey);if(dir&&!roleEngines.samePath(dir,configuration.engineDir)){useMainEngine(dir);await refreshBuild(true);}}
  if(!mainApi){
    configuration.engineProfiles=profileStore.set(configuration.engineProfiles,main.modelPath,main.familyKey||profileKey(selectedModel(main.modelPath)),main.settings);
    configuration.selectedModelPath=main.modelPath;
    if(main.parallel)configuration.parallel=main.parallel;
  }
  const role=(r: string)=>plan.steps.find((s: any)=>s.role===r);
  const d=role('decider'),r=role('reviewer');
  if(d&&!isRemote(d))configuration.decider={modelPath:d.modelPath,...d.options};else delete configuration.decider;
  if(r&&!isRemote(r))configuration.reviewer={modelPath:r.modelPath,...r.options};else delete configuration.reviewer;
  // Origem de cada função: API grava provedor e modelo (nunca chave); CLI grava programa e modelo; local ou ausente volta a Local.
  for(const [name,step] of [['main',main],['decider',d],['reviewer',r]] as [string,any][]){
    const originRoleName=(name==='main'?'chat':name) as OriginRole,saved=configuration.origins?.[originRoleName]||{};
    storeOrigin(originRoleName,step?.origin==='api'?{...saved,origin:'api',provider:step.provider,model:step.model,host:saved.host||''}:step?.origin==='cli'?{...saved,origin:'cli',program:step.program,cliModel:step.model,host:saved.host||''}:{...saved,origin:'local'});
  }
  // Motor de cada papel: o da combinação, ou o do principal quando a família é a mesma ou não está instalada.
  for(const step of [d,r].filter((x: any)=>x&&!isRemote(x))){const dir=step.family?engineOf(step.family):'';
    configuration.roleEngines={...roleEngines.normalizeRoles(configuration.roleEngines),[step.role]:dir&&!roleEngines.samePath(dir,configuration.engineDir)?dir:''};}
  comboReplace(combos.touch(combo,'applied',new Date().toISOString()));
  return {plan,main,decider:d,reviewer:r};
}
handleWithModels('combinations-list',e=>{validateSender(e);return comboListState();});
handleWithModels('combinations-save',async(e,name,note,current,replace=false)=>{validateSender(e);
  const exists=comboList().some((c: any)=>c.name===String(name||'').trim());
  if(exists&&!replace)throw Error('Já existe uma combinação com esse nome.');
  const mainApi=isRemote(originConfig('chat'));
  for(const [r,l] of [['chat',''],['reviewer',' do Revisor'],['decider',' do Decisor']] as [OriginRole,string][]){const c=originConfig(r);if(c.origin==='api'&&!c.model)throw Error(`Escolha o modelo da API${l}.`);if(c.origin==='cli'&&c.program==='opencode'&&!c.cliModel)throw Error(`No OpenCode, escreva o modelo como provedor/modelo${l}.`);}
  const mainModel=mainApi?null:selectedModel(current?.mainPath);const dir=configuration.engineDir;
  const release=installedEngines().find((x: any)=>roleEngines.samePath(x.dir,dir))?.release||configuration.engineVersion||'';
  const roleKey=(role: string)=>{const dir=roleEngineDir(role);return dir&&roleEngines.hasServer(dir)?roleEngines.engineKey(dir):undefined;};
  const apiOf=(role: OriginRole)=>{const o=originConfig(role);return o.origin==='api'&&o.model?{origin:'api',provider:o.provider,model:o.model}:o.origin==='cli'?{origin:'cli',program:o.program,model:o.cliModel}:undefined;};
  const combo=combos.capture(current,comboModels(),core.detectHardware(),await gpuDetails(),profileKey(mainModel),release,String(name||''),String(note||''),mainModel?lastTune.get(mainModel.path):undefined,{decider:roleKey('decider'),reviewer:roleKey('reviewer')},mainModel?lastRun.get(mainModel.path):undefined,{main:apiOf('chat'),decider:apiOf('decider'),reviewer:apiOf('reviewer')});
  const named=mainModel?.engine==='llamacpp'?installedEngines().find((x: any)=>roleEngines.samePath(x.dir,dir)):null;if(named?.name){combo.main.engineName=named.name;if(named.url)combo.main.engineUrl=named.url;}
  const second=combo.reviewer?.model&&typeof combo.reviewer.model==='object'&&combo.reviewer.model.engine==='strata'?allModels().find((m: any)=>m.path===current?.reviewer?.modelPath):null;if(second)combo.reviewer.strata=combos.strataBlock(strataConfigOf(second.path),second);
  if(mainModel?.engine==='strata')combo.main.strata=combos.strataBlock(strataConfigOf(mainModel.path),mainModel);
  const old=comboList().find((c: any)=>c.name===combo.name);
  if(old){combo.usage=old.usage;combo.measurements=[...(old.measurements||[]),...combo.measurements].slice(-50);}
  comboStore(old?comboList().map((c: any)=>c.name===combo.name?combo:c):[...comboList(),combo]);
  return comboListState();});
handleWithModels('combinations-plan',async(e,name,choices={})=>{validateSender(e);return comboPlan(comboFind(name),choices);});
handleWithModels('combinations-apply',async(e,name,choices={},overwrite=false)=>{validateSender(e);await comboApply(name,choices,overwrite);save();return state();});
// Parar tudo durante a partida impede que os papéis seguintes subam.
let comboCancel=false;
// options: endereço e sessões que estão na tela; sem endereço escolhido, vale o gravado. As sessões gravadas na combinação valem mais.
handleWithModels('combinations-start',async(e,name,choices={},overwrite=false,options: {host?: string; parallel?: number}={})=>{validateSender(e);
  const applied=await comboApply(name,choices,overwrite);save();
  comboCancel=false;
  const step=async(label: string,run: ()=>Promise<any>)=>{if(comboCancel)throw Error('Partida interrompida por Parar tudo.');try{await run();}catch(err: any){throw Error(`${label} não subiu: ${err.message}`);}};
  const picked=network.pickHost(network.accessOptions(),[options?.host,...(isRemote(applied.main)?[configuration.origins?.chat?.host]:[]),configuration.accessHost]);
  const parallel=applied.main?.parallel||Number(options?.parallel)||Number(configuration.parallel)||1;
  // Papel de API: liga o repasse no host salvo da função (ou 127.0.0.1) sem gravar o endereço.
  const apiHost=(role: OriginRole)=>{const saved=configuration.origins?.[role]?.host;return network.accessOptions().some((x: any)=>x.host===saved)?saved:'127.0.0.1';};
  if(isRemote(applied.main))await step('Principal',()=>startOrigin('chat',picked.host,false));
  else await step('Principal',()=>startServer(applied.main.modelPath,applied.main.settings,{host:picked.host,parallel,keepHost:!!picked.missing}));
  if(isRemote(applied.decider))await step('Decisor',()=>startOrigin('decider',apiHost('decider'),false));
  else if(applied.decider)await step('Decisor',()=>startDecider(applied.decider.modelPath,applied.decider.options,true));
  if(isRemote(applied.reviewer))await step('Revisor',()=>startOrigin('reviewer',apiHost('reviewer'),false));
  else if(applied.reviewer)await step('Revisor',()=>startReviewer(applied.reviewer.modelPath,applied.reviewer.options,true));
  comboReplace(combos.touch(comboFind(name),'started',new Date().toISOString()));
  return {...state(),comboNote:picked.missing?`O endereço ${picked.missing} não está disponível agora (Tailscale ou rede desligados?): o Principal iniciou em ${picked.host}.`:''};});
// Parar tudo: Revisor, Decisor e Principal (ordem inversa da partida), cada um só se estiver ligado ou subindo; local ou nuvem.
ipcMain.handle('combinations-stop',async e=>{validateSender(e);comboCancel=true;roleStatus.clear();
  stopRelay();
  if(reviewerBusy())await stopReviewer();
  if(deciderBusy())await stopDecider();
  if(serverBusy())await stopServer();
  return state();});
handleWithModels('combinations-measure',(e,name,m)=>{validateSender(e);comboReplace(combos.addMeasurement(comboFind(name),{...m,at:new Date().toISOString()}));return comboListState();});
handleWithModels('combinations-delete',(e,name)=>{validateSender(e);comboFind(name);comboStore(comboList().filter((c: any)=>c.name!==name));return comboListState();});
ipcMain.handle('combinations-export',async(e,names)=>{validateSender(e);
  const picked=comboList().filter((c: any)=>Array.isArray(names)&&names.includes(c.name));
  if(!picked.length)throw Error('Marque ao menos uma combinação.');
  const {combos: chosen,errors}=combos.exportSet(picked);
  if(!chosen.length)throw Error(`Nenhuma combinação foi exportada. ${errors.join(' · ')}`);
  const res=await dialog.showSaveDialog(win,{title:'Exportar combinações',defaultPath:exportDefaultPath('combinacoes'),filters:[{name:'JSON',extensions:['json']}]});
  if(res.canceled||!res.filePath)return null;
  fs.writeFileSync(res.filePath,combos.toFile(chosen));return {file:res.filePath,exported:chosen.length,errors};});
handleWithModels('combinations-import-read',async e=>{validateSender(e);
  const res=await dialog.showOpenDialog(win,{title:'Importar combinações',properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});
  if(res.canceled||!res.filePaths[0])return null;
  const stat=fs.statSync(res.filePaths[0]);if(stat.size>5*1024*1024)throw Error('Arquivo grande demais para ser de combinações.');
  const read=combos.fromFile(fs.readFileSync(res.filePaths[0],'utf8'));
  return {...read,status:comboStatus(read.combos),existing:comboList().map((c: any)=>c.name)};});
handleWithModels('combinations-import',(e,list,decisions={})=>{validateSender(e);
  // Nomes de arquivo viram caminhos desta máquina já aqui: aplicar a combinação salva (versões antigas) não resolve nada.
  const find=localFileFinder(profileModels()),notFound: {name: string; files: string[]}[]=[];
  const incoming=(Array.isArray(list)?list:[]).map((c: any)=>{const n=combos.normalize(c);delete n.usage;
    const r=combos.localizeCombo(n,find);if(r.missing.length)notFound.push({name:n.name,files:r.missing});return r.combo;});
  comboStore(combos.merge(comboList(),incoming,(name: string)=>decisions?.[name]==='replace'?'replace':'copy'));
  return {...comboListState(),imported:incoming.length,missing:notFound};});
// Assistente: pergunta vai ao principal quando ativo; senão a um llama-server pequeno na CPU (-ngl 0), só em loopback.
const ASSISTANT_PORTS=Object.freeze({first:8390,last:8399});
let assistantProcess: any=null,mainFailed=false,assistantDownload: AbortController | null=null,manualIndex: any[] | null=null;
function assistantChosen() {return assistantModel.CANDIDATES.find((c: any)=>c.id===assistantModel.CHOSEN)||null;}
function assistantModelFile() {return assistantModel.modelPath(app.getPath('userData'));}
function assistantInstalled() {return !!assistantChosen()&&fs.existsSync(assistantModelFile());}
function assistantState() {const chosen=assistantChosen();return {modelInstalled:assistantInstalled(),...assistant.status(),model:chosen?{id:chosen.id,repo:chosen.repo,file:chosen.file,bytes:chosen.bytes}:null};}
async function spawnAssistant(): Promise<string> {
  if(!assistantInstalled())throw Error('ASSISTANT_NO_MODEL');
  const dir=configuration.engineDir;
  const executable=roleEngines.hasServer(dir)?path.join(dir,process.platform==='win32'?'llama-server.exe':'llama-server'):'';
  if(!executable)throw Error('Instale ou selecione o llama.cpp primeiro.');
  const port=await freePort('127.0.0.1',ASSISTANT_PORTS.first,ASSISTANT_PORTS.last);
  const child=spawn(executable,['-m',assistantModelFile(),'-ngl','0','-c','8192','--host','127.0.0.1','--port',String(port)],{cwd:dir,env:process.env,windowsHide:true,stdio:['ignore','ignore','ignore']});
  assistantProcess=child;
  child.on('exit',()=>{if(assistantProcess===child)assistantProcess=null;});
  child.on('error',()=>{});
  try{await waitReady('127.0.0.1',port,child,null,180);}
  catch(error){if(assistantProcess===child)assistantProcess=null;try{child.kill();}catch{}await waitExit(child);throw error;}
  return `http://127.0.0.1:${port}/v1`;
}
async function stopAssistantProcess() {const child=assistantProcess;assistantProcess=null;if(child){try{child.kill();}catch{}await waitExit(child);}}
// Mesma admissão dos outros papéis (medição do planner + llama-fit-params): só "não cabe" recusa.
async function assistantFits() {
  const chosen=assistantChosen();if(!chosen)return false;
  const model={path:assistantModelFile(),size:chosen.bytes},signal=new AbortController().signal;
  try{await admit(signal,async measured=>({result:await planner.assistant(model,measured,signal)}));return true;}
  catch(error){if(error?.code==='insufficient_resources')return false;throw error;}
}
function assistantMainEndpoint() {
  if(!active||!server)return null;
  const host=active.host==='0.0.0.0'||active.host==='::'?'127.0.0.1':active.host;
  return `http://${host.includes(':')?`[${host}]`:host}:${active.port}/v1`;
}
// SSE da API compatível OpenAI → pedaços de texto (choices[0].delta.content).
async function* assistantPost(url: string,body: any,signal?: AbortSignal): AsyncIterable<string> {
  const main=assistantMainEndpoint(),viaMain=!!main&&url.startsWith(main);
  const key=viaMain&&active.scope!=='Local'?network.ensureKey(apiKeyPath()):null;
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},
    body:JSON.stringify({...body,...(viaMain&&active.modelId?{model:active.modelId}:{})}),signal});
  if(!response.ok||!response.body)throw Error(`O servidor respondeu ${response.status}.`);
  const reader=(response.body as any).getReader(),decoder=new TextDecoder();let buffer='';
  try{for(;;){
    const {value,done}=await reader.read();if(done)break;
    buffer+=decoder.decode(value,{stream:true});
    let index;while((index=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,index).trim();buffer=buffer.slice(index+1);
      if(!line.startsWith('data:'))continue;const data=line.slice(5).trim();if(data==='[DONE]')return;
      let text: any=null;try{text=JSON.parse(data)?.choices?.[0]?.delta?.content;}catch{}
      if(text)yield String(text);
    }
  }}finally{reader.cancel().catch(()=>{});}
}
const assistant=createAssistant({spawnServer:spawnAssistant,stopServer:stopAssistantProcess,mainEndpoint:assistantMainEndpoint,admitMemory:assistantFits,post:assistantPost,smallExtra:()=>assistantModel.smallRequestExtra(),
  onStopped:(info: any)=>send('assistant-stopped',info)});
function manualSections() {if(!manualIndex){try{manualIndex=assistantKnowledge.loadIndex(path.join(__dirname,'manual-index.json'));}catch{manualIndex=[];}}return manualIndex;}
// Resposta em pedaços pelo evento assistant-chunk; assistant-done ao fim (com ou sem erro).
ipcMain.handle('assistant-ask',async(e,question,lang)=>{
  validateSender(e);
  const text=String(question||'').trim().slice(0,2000);if(!text)throw Error('Escreva uma pergunta.');
  const language=lang==='en'?'en':'pt-BR';
  const gpu=await gpuDetails();const base: any=state();
  const pc=assistantPrompt.summarize({...base,lang:language,hardware:{...base.hardware,freeMemoryBytes:hostMemory.available(),gpuName:gpu?.name||'',gpuMemoryBytes:gpu?.memoryBytes||null}},os.homedir(),mainFailed?engineLog.text():null);
  const messages=assistantPrompt.buildMessages(text,assistantKnowledge.search(manualSections(),text,language),pc);
  // ASSISTANT_BUSY: outra pergunta está em andamento e é dela o assistant-done.
  let busy=false;
  try{for await(const chunk of assistant.ask(messages))send('assistant-chunk',chunk);}
  catch(error){busy=error?.message==='ASSISTANT_BUSY';throw error;}
  finally{if(!busy)send('assistant-done',null);}
  return assistant.status();
});
ipcMain.handle('assistant-stop',async e=>{validateSender(e);await assistant.stop();return assistant.status();});
ipcMain.handle('assistant-status',e=>{validateSender(e);return assistantState();});
// O renderer mostra nome, origem e tamanho e pede confirmação antes de chamar.
ipcMain.handle('assistant-download',async(e,id)=>{
  validateSender(e);
  const chosen=assistantChosen();
  if(!chosen||chosen.id!==id)throw Error('ASSISTANT_NO_MODEL');
  if(assistantDownload)throw Error('O download do assistente já está em andamento.');
  assistantDownload=new AbortController();
  try{await assistantModel.downloadVerified(chosen.url,assistantModelFile(),chosen.sha256,(done: number,total: number)=>send('assistant-download-progress',{done,total}),assistantDownload.signal);}
  finally{assistantDownload=null;}
  return assistantState();
});
// A conta do card: não inicia nada.
handleWithModels('reviewer-check',async(e,modelPath,options: any={})=>{
  validateSender(e);
  const model=selectedModel(modelPath);review.requireModel(model);
  if(model.engine==='strata'){review.validateOptions(options);return strataReviewerCheck(model);}
  requireLlamaReady();const dir=roleEngineDir('reviewer');
  return planner.reviewer(model,options,savedProfile(model,dir),await planner.snapshot([],dir),undefined,dir);
});
ipcMain.handle('copy-reviewer-endpoint',e=>{validateSender(e);if(!reviewerActive)throw Error('Inicie o revisor primeiro.');clipboard.writeText(reviewerActive.endpoint);return reviewerActive.endpoint;});
handleWithModels('suggest-trio',async e=>{
  validateSender(e);requireLlamaReady();
  if(tuneAbort||starts.any())throw Error('Aguarde o início ou o teste em andamento.');
  if(conversation||serverContainer)throw Error('Pare a conversa integrada e o vLLM antes de pedir a sugestão: o launcher não mede a memória deles.');
  if(roleEngines.ROLES.some((role: string)=>!roleEngines.samePath(roleEngineDir(role),configuration.engineDir)))
    throw Error('A sugestão de trio usa um motor só. No revisor e no decisor, escolha "Mesmo motor do principal" em Motor para pedir a sugestão.');
  const pids=[server,deciderProcess,reviewerProcess].map((child: any)=>child?.pid).filter(Boolean);
  const deciderOrder=[deciderActive?.modelPath,configuration.decider?.modelPath].filter(Boolean);
  return planner.trio({models:allModels(),profiles:profileStore.flatten(configuration.engineProfiles,mainKey()),deciderOrder,pids,architecture:(model: any)=>modelInfo.modelInfo(model)?.architecture||''});
});
function openConversation(model: any,admitted: any) {
  const session=cli.createSession({engineDir:configuration.engineDir,model,settings:admitted.settings,
    onOutput:(data: any)=>send('chat-output',data),
    onExit:(result: any)=>{if(conversation===session){conversation=null;send('chat-stopped',result);}},
    onError:(error: Error)=>send('chat-output',{stream:'stderr',text:`\n${error.message}\n`})});
  conversation=session;
  if(admitted.result)send('chat-output',{stream:'stderr',text:memoryLine(admitted.result)});
  return session;
}
handleWithModels('start-chat',async(e,modelPath,settings)=>{
  validateSender(e);
  if(serverBusy()||chatBusy())throw Error('Pare a execução atual antes de iniciar outra.');
  if(tuneAbort)throw Error('Aguarde o fim do teste de desempenho.');
  const model=selectedModel(modelPath);requireLlama(model,'A conversa integrada');requireGenerative(model);
  settings=settings||savedProfile(model);
  await starts.run('conversation',async(signal: AbortSignal)=>{
    await checkSettings(model,settings);
    const admitted=await admitMain(model,settings,signal,'cli');
    signal.throwIfAborted();
    openConversation(model,admitted);
  });
  configuration.firstRun=false;save();return true;
});
const CLOUD_MAIN_NO_CLI='O Principal remoto (API ou CLI) não tem terminal CLI nem interface de navegador.';
handleWithModels('open-cli-terminal',async(e,modelPath,settings)=>{
  validateSender(e);
  if(apiOrigins.chat||isRemote(originConfig('chat')))throw Error(CLOUD_MAIN_NO_CLI);
  if(serverBusy()||chatBusy()||tuneAbort)throw Error('Pare o servidor, a conversa ou o teste antes de abrir o terminal.');
  const model=selectedModel(modelPath);requireLlama(model,'A CLI no terminal');requireGenerative(model);
  settings=settings||savedProfile(model);
  await starts.run('conversation',async(signal: AbortSignal)=>{
    await checkSettings(model,settings);
    const admitted=await admitMain(model,settings,signal,'cli');
    signal.throwIfAborted();
    await terminalCli.openExternalCli({engineDir:configuration.engineDir,model,settings:admitted.settings});
  });
  configuration.firstRun=false;save();
  return true;
});
// Terminal integrado pela API: Principal (servidor rodando) ou Conjunto. O texto sai pelo mesmo evento chat-output.
const localEndpoint=(host: string,port: number)=>`http://${host==='0.0.0.0'?'127.0.0.1':host}:${port}/v1`;
function endApiChat(reason: string,target?: 'principal'|'conjunto') {
  if(!apiChat||(target&&apiChat.target!==target))return;
  const current=apiChat;apiChat=null;current.chat.stop();
  send('chat-stopped',{code:null,signal:reason});
}
function apiStageLine(ev: any) {
  if(!apiChat?.sending||apiChat.target!=='conjunto'||!ev.tag||ev.tag!==apiChat.chat.tag)return '';
  if(ev.stage==='principal')return '[Principal respondendo]';
  if(ev.stage==='revisor')return '[Revisor conferindo]';
  if(ev.stage==='juiz')return '[Juiz conferindo]';
  if(ev.stage==='refazendo')return '[refazendo]';
  if(ev.stage==='decisor'&&typeof ev.info?.confianca==='number')return `[Decisor: ${ev.info.conferir?'conferir':'direto'} (${Math.round(ev.info.confianca*100)}%)]`;
  return '';
}
ipcMain.handle('start-api-chat',(e,target)=>{
  validateSender(e);
  if(target!=='principal'&&target!=='conjunto')throw Error('Escolha o Principal ou o Conjunto.');
  if(chatBusy())throw Error('Pare a execução atual antes de iniciar outra.');
  let endpoint: string,model: string;
  if(target==='conjunto'){
    if(!conjunto||!conjuntoActive)throw Error('Ligue o modo conjunto primeiro.');
    endpoint=localEndpoint(conjuntoActive.host,conjuntoActive.port);model=conjuntoMod.MODEL_ID;
  }else{
    if(!active||!(server||apiOrigins.chat))throw Error('Inicie o servidor do Principal primeiro.');
    endpoint=localEndpoint(active.host,active.port);model=active.modelId;
  }
  apiChat={chat:apiChatMod.createApiChat({endpoint,key:network.ensureKey(apiKeyPath()),model}),target,sending:false};
  send('chat-output',{stream:'stderr',text:`Conversa pela API: ${target==='conjunto'?'Conjunto':'Principal'} (${model}).\n`});
  return true;
});
ipcMain.handle('send-chat',(e,value)=>{
  validateSender(e);
  if(apiChat){
    const current=apiChat;
    if(current.sending)throw Error('Aguarde a resposta terminar.');
    current.sending=true;
    send('chat-output',{stream:'stdout',text:`\n> ${value}\n`});
    current.chat.send(String(value),(t: string)=>send('chat-output',{stream:'stdout',text:t})).then((r: any)=>{
      if(apiChat!==current)return;
      const note=current.target==='conjunto'&&r.info?.aviso?`\n[Aviso: ${r.info.aviso}]`:'';
      send('chat-output',{stream:'stdout',text:`${note}\n`});
    }).catch((error: Error)=>{
      if(apiChat!==current)return;
      send('chat-output',{stream:'stderr',text:`\n${error.message}\n`});
    }).finally(()=>{current.sending=false;});
    return true;
  }
  if(!conversation)throw Error('Inicie uma conversa no terminal primeiro.');return conversation.send(value);
});
ipcMain.handle('stop-chat',e=>{validateSender(e);starts.cancel('conversation');conversation?.stop();endApiChat('encerrada');return true;});
ipcMain.handle('get-key',e=>{validateSender(e);return network.ensureKey(apiKeyPath());});
ipcMain.handle('copy-key',e=>{validateSender(e);clipboard.writeText(network.ensureKey(apiKeyPath()));return true;});
ipcMain.handle('rotate-key',e=>{validateSender(e);if(serverBusy()||deciderBusy()||reviewerBusy())throw Error('Pare o servidor, o decisor e o revisor antes de gerar outra chave.');if(relay)throw Error('Desligue o revezamento antes de gerar outra chave.');return network.rotateKey(apiKeyPath());});
ipcMain.handle('copy-endpoint',e=>{validateSender(e);if(!active)throw Error('Inicie o servidor primeiro.');clipboard.writeText(active.endpoint);return active.endpoint;});
// Itens avulsos do bloco "Usar em programas": modelo, endereço Anthropic e teste de conexão. Sem a chave no texto copiado.
ipcMain.handle('copy-connection-value',async(e,kind)=>{validateSender(e);if(!active)throw Error('Inicie o servidor primeiro.');
 const value=kind==='model'?clientCommands.modelIdOf(active):kind==='anthropic'?clientCommands.anthropicBase(active):kind==='test-bash'?clientCommands.connectionTest(active,'bash'):kind==='test-powershell'?clientCommands.connectionTest(active,'powershell'):null;
 if(!value)throw Error('Este item não está disponível para o motor em uso.');
 await clipboard.writeText(value);return true;});
ipcMain.handle('copy-opencode-command',async(e,platform)=>{validateSender(e);if(!active)throw Error('Inicie o servidor primeiro.');const command=clientCommands.openCodeCommand(active,platform);await clipboard.writeText(command);return true;});
ipcMain.handle('copy-client-setup',async(e,application,format,shared)=>{
 validateSender(e);if(!active)throw Error('Inicie o servidor primeiro.');
 if(typeof shared!=='boolean'||!['bash','powershell','config'].includes(format))throw Error('Formato inválido.');
 if(shared&&!shareProxy)throw Error('Inicie o servidor em LAN ou Tailscale para compartilhar.');
 const connection=shared?{...active,endpoint:shareProxy.endpoint}:active;
 const key=shared?shareProxy.accessKey():null;
 const output=format==='config'?clientCommands.clientConfiguration(connection,application,key):clientCommands.clientCommand(connection,application,format,key);
 await clipboard.writeText(output);return true;
});
ipcMain.handle('copy-conjunto-setup',async(e,application,format)=>{
 validateSender(e);if(!active||!conjuntoActive)throw Error('Ligue o conjunto primeiro.');
 if(!['bash','powershell','config'].includes(format))throw Error('Formato inválido.');
 if(application==='codex')throw Error('O conjunto só atende /v1/chat/completions; o Codex exige a Responses API.');
 // O conjunto exige a chave do launcher em qualquer escopo: escopo não-Local e sem chave embutida fazem os comandos
 // pedirem a chave na hora e a configuração trazer o marcador SUBSTITUA_PELA_CHAVE_DA_API (a chave sai por Copiar chave).
 const connection={...active,endpoint:conjuntoActive.endpoint,modelId:conjuntoMod.MODEL_ID,scope:'Conjunto'};
 const output=format==='config'?clientCommands.clientConfiguration(connection,application,null):clientCommands.clientCommand(connection,application,format,null);
 await clipboard.writeText(output);return true;
});
ipcMain.handle('copy-shared-link',async(e)=>{validateSender(e);if(!shareProxy)throw Error('Inicie o servidor em LAN ou Tailscale.');await clipboard.writeText(shareProxy.link());return true;});
ipcMain.handle('revoke-shared-access',e=>{validateSender(e);if(!shareProxy)throw Error('Nenhum acesso compartilhado ativo.');shareProxy.revoke();return true;});
ipcMain.handle('copy-shared-command',async(e,platform)=>{validateSender(e);if(!shareProxy||!active)throw Error('Inicie o servidor em LAN ou Tailscale.');const command=clientCommands.openCodeCommand({...active,endpoint:shareProxy.endpoint},platform,shareProxy.accessKey());await clipboard.writeText(command);return true;});
ipcMain.handle('copy-browser-link',e=>{validateSender(e);if(!active)throw Error('Inicie o servidor primeiro.');if(isRemote(active))throw Error(CLOUD_MAIN_NO_CLI);const link=active.chatPage&&shareProxy?shareProxy.link():active.remoteUrl;clipboard.writeText(link);return active.remoteUrl;});
ipcMain.handle('list-firewall-rules',async e=>{validateSender(e);return firewall.listRules();});
// Remove todas as regras LlamaDesktopLauncher-…; o Windows pede autorização de administrador só se houver alguma.
ipcMain.handle('remove-firewall-rules',async e=>{validateSender(e);return firewall.removeRules();});
ipcMain.handle('create-firewall-rule',async(e,remoteAddress)=>{
  validateSender(e);
  // Alvos fora do Local: Principal (local ou de nuvem), Revisor e Decisor de nuvem, compartilhamento e conjunto.
  const targets: {host: string; scope: string; rule: any}[]=[];
  const mainLocal=!!(server&&active&&!isRemote(active)&&active.scope!=='Local');
  if(mainLocal){
    if(active.containerName)throw Error('O vLLM no Docker escuta pelo Docker Desktop; libere a porta pelo firewall do Windows manualmente, apenas para a faixa de clientes necessária.');
    if(!active.firewallProgram)throw Error(`Não foi possível localizar o Python base do ${active.engineLabel} (pyvenv.cfg). Libere a porta ${active.port} manualmente no firewall do Windows, apenas para a faixa de clientes necessária.`);
    targets.push({host:active.host,scope:active.scope,rule:{program:active.firewallProgram,port:active.port}});
  }
  for(const role of ORIGIN_ROLES){const a=activeOf(role);if(apiOrigins[role]&&a&&a.scope!=='Local')targets.push({host:a.host,scope:a.scope,rule:{program:process.execPath,port:a.port,origin:true}});}
  if(shareProxy&&active&&active.scope!=='Local')targets.push({host:active.host,scope:active.scope,rule:{program:process.execPath,port:shareProxy.port,sharing:true}});
  if(conjunto&&conjuntoActive&&conjuntoActive.scope!=='Local')targets.push({host:conjuntoActive.host,scope:conjuntoActive.scope,rule:{program:process.execPath,port:conjuntoActive.port,sharing:true}});
  if(relay?.share)targets.push({host:relay.share.host,scope:relay.share.scope,rule:{program:process.execPath,port:relay.share.proxy.port,sharing:true}});
  if(process.platform!=='win32'||!targets.length)throw Error('Inicie um servidor LAN ou Tailscale no Windows primeiro.');
  const range=firewall.validateRemoteAddress(remoteAddress);
  const rangeScope=network.scopeOf(range.split('/')[0]);
  const rules=targets.filter(t=>t.scope===rangeScope&&addressInRange(t.host,range)).map(t=>({...t.rule,remoteAddress:range}));
  if(!rules.length)throw Error('A faixa de clientes precisa conter o endereço da rede selecionada.');
  return firewall.createRules(rules);
});
ipcMain.handle('open-hf',async(e,kind)=>{validateSender(e);const url=guidance.links[kind];if(!url)throw Error('Filtro inválido.');await shell.openExternal(url);return url;});
ipcMain.handle('open-model-example',async(e,url)=>{validateSender(e);if(typeof url!=='string'||!/^https:\/\/huggingface\.co\/Qwen\/Qwen2\.5-(?:0\.5|1\.5|3|7|14)B-Instruct-GGUF$/.test(url))throw Error('Link de modelo inválido.');await shell.openExternal(url);return url;});
ipcMain.handle('open-model-dir',async(e,index)=>{validateSender(e);const dir=configuration.modelDirs[index];if(!dir)throw Error('Localização vazia.');fs.mkdirSync(dir,{recursive:true});await shell.openPath(dir);return true;});
// Teste de contexto cheio no principal em execução: 3 códigos num texto do tamanho escolhido (25%, 50% ou o contexto inteiro).
let contextTestRunning=false;
ipcMain.handle('context-test',async(e,fill)=>{validateSender(e);
  if(!server||!active||isRemote(active))throw Error('Inicie o servidor principal (modelo local) primeiro.');
  const share=[0.25,0.5,1].includes(Number(fill))?Number(fill):1,context=Number(active.context);
  if(!Number.isSafeInteger(context)||context<2048)throw Error('O launcher não sabe o contexto deste servidor: defina o contexto no perfil e inicie de novo.');
  if(contextTestRunning)throw Error('Já há um teste de contexto em andamento.');
  contextTestRunning=true;
  const key=active.scope==='Local'?null:network.ensureKey(apiKeyPath());
  try{
    log(`\n[launcher] Teste de contexto: ${Math.round(context*share)} de ${context} tokens…\n`);
    const r=await contextTest.runContextTest({host:active.host,port:active.port,key,model:active.modelId,context,fill:share});
    log(`[launcher] Teste de contexto ${r.pass?'passou':'falhou'} · ${r.promptTokens} tokens · leitura ${Math.round(r.promptTps)} tok/s · primeiro token em ${(r.firstTokenMs/1000).toFixed(1)} s · geração ${r.genTps.toFixed(1)} tok/s\n`);
    return r;
  }finally{contextTestRunning=false;}
});
// Vídeos de ajuda: lista lida do repositório, com prazo e limite; abrir no navegador só endereços das releases de vídeos.
ipcMain.handle('help-videos',async(e,lang)=>{validateSender(e);return helpVideos.fetchHelpVideos(lang==='en'?'en':'pt-BR',app.getVersion(),helpVideos.readLimited);});
ipcMain.handle('open-help-video',async(e,url)=>{validateSender(e);if(!helpVideos.isHelpVideoUrl(url))throw Error('Endereço de vídeo inválido.');await shell.openExternal(url);return true;});
ipcMain.handle('open-manual',async(e,language,doc='MANUAL')=>{validateSender(e);if(!['pt-BR','en'].includes(language))throw Error('Idioma inválido.');if(!['MANUAL','INTEGRATION','DIAGNOSTICS'].includes(doc))throw Error('Documento inválido.');const resourcesPath=(process as NodeJS.Process & {resourcesPath: string}).resourcesPath;const base=app.isPackaged?path.join(resourcesPath,'docs'):path.join(app.getAppPath(),'docs');const error=await shell.openPath(path.join(base,`${doc}-${language}.pdf`));if(error)throw Error(error);return true;});
async function diagnosticData() {
  const s=state(),selected=s.models.find((m: any)=>m.path===configuration.selectedModelPath);
  let apiKey: string|null=null;
  try{if(fs.existsSync(apiKeyPath()))apiKey=fs.readFileSync(apiKeyPath(),'utf8').trim();}catch{}
  const byEngine: Record<string,number>={};for(const m of s.models)byEngine[m.engine]=(byEngine[m.engine]||0)+1;
  return {
    generatedAt:new Date().toISOString(),
    app:{version:app.getVersion(),packaged:app.isPackaged,electron:process.versions.electron,node:process.versions.node},
    system:{platform:process.platform,arch:process.arch,release:os.release(),version:typeof os.version==='function'?os.version():''},
    hardware:s.hardware,gpu:await gpuDetails(),
    engines:s.engines,
    llama:{backend:configuration.engineBackend||'',release:configuration.engineVersion||'',roleEngines:Object.fromEntries(roleEngines.ROLES.map((role: string)=>[role,roleEngineNote(role).replace(/^ · motor /,'')||'mesmo do principal'])),pinned:engine.ENGINE_TAG,build:engineBuild.describeBuild(currentBuild(),engine.ENGINE_TAG)},
    docker:engines.vllmMode()==='docker'?docker:null,
    paths:{userData:app.getPath('userData'),modelDirs:configuration.modelDirs.map((dir: string)=>({path:dir,exists:!!dir&&fs.existsSync(dir)})),apiKeySaved:!!apiKey},
    models:{total:s.models.length,byEngine,selected:selected?{name:selected.name,engine:selected.engine,size:selected.size,path:selected.path,engineKey:profileKey(selected),profile:profileStore.get(configuration.engineProfiles,selected.path,profileKey(selected)),profileEngines:profileStore.keys(configuration.engineProfiles,selected.path)}:null},
    access:{host:configuration.accessHost,scope:network.scopeOf(configuration.accessHost),parallel:configuration.parallel},
    decider:deciderActive?{name:deciderActive.name,type:deciderActive.type,scope:deciderActive.scope,port:deciderActive.port,device:deciderActive.device,context:deciderActive.context}:null,
    reviewer:reviewerActive?{name:reviewerActive.name,effort:reviewerActive.effort,port:reviewerActive.port,device:reviewerActive.device,context:reviewerActive.context,memory:reviewerActive.resources?.text||null}:null,
    run:{server:!!server,chat:!!conversation,benchmark:!!tuneAbort,engineBusy,active:active?{engineLabel:active.engineLabel,scope:active.scope,host:active.host,port:active.port,modelId:active.modelId,context:active.context,parallel:active.parallel,sharing:!!active.sharingEndpoint,container:active.containerName}:null},
    update:{enabled:configuration.updateCheck!==false,lastCheck:configuration.lastUpdateCheck?new Date(configuration.lastUpdateCheck).toISOString():null,checked:!!updateInfo,available:!!updateInfo?.available,version:updateInfo?.version||null},
    log:engineLog.text(),
    secrets:[apiKey,shareProxy?.accessKey?.()||null,relay?.share?.proxy.accessKey()||null],
    home:app.getPath('home')
  };
}
ipcMain.handle('copy-diagnostic-report',async e=>{validateSender(e);const report=diagnostics.buildReport(await diagnosticData());clipboard.writeText(report);return report;});

// ---- API local de controle (DepTriagem) ----
// Liga só pela caixa das Configurações. O token vem de DEPTRIAGEM_LAUNCHER_TOKEN (ou DEVTOOLS_LAUNCHER_TOKEN, o nome antigo) quando definida; senão, de
// control-api-token.txt, gerado pelo launcher. Os três serviços sempre iniciam em 127.0.0.1.
function controlTokenPath() {return path.join(app.getPath('userData'),'control-api-token.txt');}
function controlApiState() {
  const token=configuration?control.resolveToken(controlTokenPath()):{source:'file'};
  return {enabled:configuration?.controlApi===true||headless,running:!!controlServer,address:`http://${control.HOST}:${control.PORT}`,tokenSource:token.source,envVar:token.envVar||control.TOKEN_ENV,error:controlError||token.error||null};
}
async function refreshControlApi() {
  const stop=()=>{if(controlServer){controlServer.close();controlServer.closeAllConnections?.();controlServer=null;}};
  if(configuration.controlApi!==true&&!headless){stop();controlError=null;return;}
  const token=control.ensureToken(controlTokenPath());
  if(!token.token){stop();controlError=token.error||'Token da API de controle indisponível.';return;}
  if(controlServer){controlError=null;return;}
  try {
    controlServer=await control.createControlServer({token:()=>control.resolveToken(controlTokenPath()).token,
      handlers:{models:async()=>{await catalog.refresh();await catalog.ready();return control.catalog(allModels());},servers:controlServers,start:controlStart,check:controlCheck,stop:controlStop,quit:()=>app.quit()}});
    sockets.watch(controlServer,'control');
    controlError=null;
  } catch(error) {controlError=error.code==='EADDRINUSE'?`A porta ${control.PORT} já está em uso por outro programa.`:String(error.message||error);}
}
// Função de nuvem: model_id só informativo (api:<provedor>/<modelo>); /v1/control/start continua só para modelos locais.
function controlCloud(a: any,withApiModel: boolean) {
  if(a.origin==='cli')return {origin:'cli',program:a.program,model:a.sourceModel==='modelo padrão'?'':a.sourceModel,model_id:`cli:${a.program}/${a.sourceModel==='modelo padrão'?'padrao':a.sourceModel}`,port:a.port,host:a.host,...(withApiModel?{api_model:a.modelId}:{})};
  return {origin:'api',provider:a.provider,model:a.apiModel,model_id:`api:${a.provider}/${a.apiModel}`,port:a.port,host:a.host,...(withApiModel?{api_model:a.modelId}:{})};
}
function controlServers() {
  return {
    chat:server&&active?{model_id:control.modelId(active.modelPath),port:active.port,api_model:active.modelId,host:active.host,...controlDetails(active)}:apiOrigins.chat&&active?controlCloud(active,true):null,
    decider:deciderProcess&&deciderActive?{model_id:control.modelId(deciderActive.modelPath),port:deciderActive.port,host:deciderActive.host,...controlDetails(deciderActive)}:apiOrigins.decider&&deciderActive?controlCloud(deciderActive,false):null,
    reviewer:reviewerProcess&&reviewerActive?{model_id:control.modelId(reviewerActive.modelPath),port:reviewerActive.port,api_model:reviewerActive.modelId,host:reviewerActive.host,...controlDetails(reviewerActive)}:apiOrigins.reviewer&&reviewerActive?controlCloud(reviewerActive,true):null,
  };
}
// Onde o modelo ficou e a conta de memória do início (null quando não houve conta).
function controlDetails(a: any) {
  const count=(value: any)=>value===''||value===undefined||value===null?null:Number(value);
  // Com dispositivo automático, vale onde o motor de fato reservou memória.
  const used=a.buffers||{},gpus=Object.keys(used).filter(name=>name!=='host');
  return {device:a.device||gpus.join(',')||a.autoDevice||null,context:count(a.context),fit:a.fit||null,cpu_moe:count(a.cpuMoe),moe_cache_mib:count(a.moeCacheMib),memory:a.resources?{level:a.resources.level,text:a.resources.text}:null,...(Object.keys(used).length?{memory_used_mib:used}:{})};
}
// Opções do pedido por cima do que está salvo no launcher. Nada é gravado.
function controlSettings(role: string,model: any,options: any={}) {
  if(role==='reviewer'){const saved=configuration.reviewer||{},out: any={host:control.HOST};
    for(const key of ['device','context','fit','cpuMoe','moeCacheMib','extraArgs'])out[key]=options[key]??saved[key]??review.DEFAULTS[key];return out;}
  if(role==='decider'){const saved=configuration.decider||{};return {device:options.device??saved.device??decisions.DEFAULTS.device,context:options.context??saved.context??decisions.DEFAULTS.context,host:control.HOST};}
  const settings: any=savedProfile(model);
  if(options.context!==undefined)settings[model.engine==='strata'?'strataContext':'context']=options.context;
  for(const key of ['device','cpuMoe','moeCacheMib'])if(options[key]!==undefined)settings[key]=options[key];
  if(options.fit==='off')settings.gpuLayers='all';
  if(options.fit==='on'){settings.gpuLayers='';settings.cpuMoeAll='';}
  return settings;
}
async function controlCheck(role: string,model: any,options: any) {
  const settings=controlSettings(role,model,options),full=selectedModel(model.path);let r: any;
  if(role==='reviewer'&&full.engine==='strata')r=strataReviewerCheck(full);
  else if(role==='chat'&&full.engine!=='llamacpp')r={result:{level:'unknown',text:'a estimativa existe só para o llama.cpp'}};
  else {
    if(!llamaReady())throw controlConflict('Instale ou selecione o llama.cpp no launcher primeiro.');
    const dir=role==='chat'?configuration.engineDir:roleEngineDir(role),measured=await planner.snapshot([],dir);
    if(role==='reviewer')r=await planner.reviewer(full,review.validateOptions(settings),savedProfile(full,dir),measured,undefined,dir);
    else if(role==='decider'){const opts=decisions.validateOptions(settings);r={device:opts.device,result:await planner.decider(full,opts,measured,undefined,dir)};}
    else {await checkSettings(full,settings);const planned=await planner.main(full,settings,measured);r={device:settings.device||'',fit:params.manualPlacement(settings)?'off':'on',cpuMoe:settings.cpuMoe,moeCacheMib:settings.moeCacheMib,result:planned.result};}
  }
  return controlDetails({...r,context:settings.strataContext??settings.context,resources:r.result});
}
const controlConflict=(message: string)=>new control.ControlError(409,'conflict',message);
// Reaproveita startServer/startDecider/startReviewer (mesma validação e ciclo de vida da tela), sempre em loopback e sem
// gravar escolhas da tela. O mesmo modelo já ativo em 127.0.0.1 devolve sucesso sem reiniciar.
async function controlStart(role: string,model: any,options: any={}) {
  // Já rodando: opções novas não mudam o modelo carregado, então o pedido é recusado em vez de ignorado.
  const changed=Object.keys(options).length>0,same=(a: any)=>{if(changed&&a)throw controlConflict('Este papel já está em execução. Pare-o antes de iniciar com outras opções.');};
  try {
    await closing.wait(role,()=>role==='reviewer'?reviewerProcess:role==='decider'?deciderProcess:server);
    if(role==='reviewer') {
      if(reviewerActive?.modelPath===model.path&&reviewerActive.host===control.HOST){same(reviewerActive);return;}
      if(reviewerBusy())throw controlConflict(reviewerActive?'O revisor já está em execução com outro modelo ou na rede. Pare-o antes.':'O revisor está iniciando.');
      if(tuneAbort)throw controlConflict('Aguarde o fim do teste de desempenho no launcher.');
      if(model.engine==='llamacpp'&&!llamaReady())throw controlConflict('Instale ou selecione o llama.cpp no launcher primeiro.');
      await startReviewer(model.path,controlSettings(role,model,options),false);
    } else if(role==='decider') {
      if(tuneAbort)throw controlConflict('Aguarde o fim do teste de desempenho no launcher.');
      if(deciderBusy()){if(deciderActive?.modelPath===model.path&&deciderActive.host===control.HOST){same(deciderActive);return;}throw controlConflict(deciderActive?'O decisor já está em execução com outro modelo ou na rede. Pare-o antes.':'O decisor está iniciando.');}
      if(!llamaReady())throw controlConflict('Instale ou selecione o llama.cpp no launcher primeiro.');
      await startDecider(model.path,controlSettings(role,model,options),false);
    } else {
      if(serverBusy()){if(active?.modelPath===model.path&&active.host===control.HOST){same(active);return;}throw controlConflict(active?'O servidor principal já está em execução com outro modelo ou na rede. Pare-o antes.':'O servidor principal está iniciando.');}
      if(chatBusy()||tuneAbort||engineBusy)throw controlConflict('Pare a conversa, o teste de desempenho ou a preparação do motor no launcher antes.');
      if(model.engine==='llamacpp'&&!llamaReady())throw controlConflict('Instale ou selecione o llama.cpp no launcher primeiro.');
      // A conta de memória leva alguns segundos (llama-fit-params): só para quem mandou opções.
      const account=changed&&model.engine==='llamacpp'?await controlCheck(role,model,options).catch(()=>null):null;
      await startServer(model.path,changed?controlSettings(role,model,options):null,{host:control.HOST,parallel:Number(configuration.parallel)||1,openBrowser:false,persist:false});
      if(account&&active&&!active.resources)active.resources=account.memory;
    }
  } catch(error) {
    if(error instanceof control.ControlError)throw error;
    if(error?.code==='insufficient_resources')throw new control.ControlError(409,error.code,error.message);
    throw new control.ControlError(500,'start_failed',String(error?.message||error));
  } finally {send('control-changed',null);}
}
async function controlStop(role: string) {
  const child=role==='reviewer'?reviewerProcess:role==='decider'?deciderProcess:server;
  const pending=role==='reviewer'?stopReviewer():role==='decider'?stopDecider():stopServer();
  await Promise.all([waitExit(child),Promise.race([pending,new Promise<void>(resolve=>setTimeout(resolve,15000))])]);
  send('control-changed',null);
}
ipcMain.handle('web-set',(e,value)=>{validateSender(e);if(!value||typeof value!=='object')throw Error('Valor inválido.');configuration.web=webTools.normalizeWebConfig({...webConfig(),...value});save();return webState();});
ipcMain.handle('web-key-save',(e,key)=>{validateSender(e);if(!webKeys)throw Error('Cofre indisponível.');webKeys.save(key);return webState();});
ipcMain.handle('web-key-remove',e=>{validateSender(e);if(webKeys)webKeys.remove();return webState();});
ipcMain.handle('browser-set',(e,value)=>{validateSender(e);if(!value||typeof value!=='object')throw Error('Valor inválido.');configuration.browser=browserCore.normalizeBrowserConfig({...browserConfig(),...value});save();if(!configuration.browser.enabled)modelBrowser?.stop();return browserState();});
ipcMain.handle('browser-open',async e=>{validateSender(e);if(!browserConfig().enabled)throw Error('Ligue o navegador do modelo primeiro.');await modelBrowser.open();return browserState();});
// Pastas do modelo: só o launcher escolhe as pastas (diálogo do sistema); a página de conversa vê apenas os apelidos.
function saveFolders(next: any) {configuration.folders=foldersCore.normalizeFoldersConfig(next);save();return foldersState();}
ipcMain.handle('folders-set',(e,value)=>{validateSender(e);if(!value||typeof value!=='object')throw Error('Valor inválido.');const {list,...rest}=value;return saveFolders({...foldersConfig(),...rest});});
ipcMain.handle('folders-add',async e=>{validateSender(e);const c=foldersConfig();if(c.list.length>=foldersCore.MAX_FOLDERS)throw Error('Limite de '+foldersCore.MAX_FOLDERS+' pastas.');
  const result=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory'],title:'Pasta que o modelo pode usar'});if(result.canceled)return foldersState();
  const dir=result.filePaths[0];const installRoot=app.isPackaged?path.dirname(process.execPath):null;
  if(installRoot&&core.isWithin(installRoot,dir))throw Error('Escolha uma pasta fora da instalação do aplicativo.');
  if(core.isWithin(app.getPath('userData'),dir)||core.isWithin(dir,app.getPath('userData')))throw Error('Essa pasta contém os dados internos do launcher (chaves e configurações). Escolha outra.');
  if(path.parse(dir).root===path.resolve(dir))throw Error('Escolha uma pasta, não a unidade inteira.');
  // Motores e o Strata rodam código dessas pastas (um .pth no .venv, por exemplo): gravar nelas viraria execução.
  const runs=[enginesRoot(),configuration.engineDir,...strataDirs(),strataRunsDir(),configuration.vllmDir,configuration.basaltDir,configuration.ninferDir].filter((d: any)=>typeof d==='string'&&d);
  if(runs.some((d: string)=>core.isWithin(d,dir)||core.isWithin(dir,d)))throw Error('Essa pasta tem programas que o launcher executa (motores). Escolha outra.');
  return saveFolders({...c,list:[...c.list,{path:dir,write:false}]});});
ipcMain.handle('folders-remove',(e,index)=>{validateSender(e);const c=foldersConfig();if(!Number.isInteger(index)||!c.list[index])throw Error('Pasta inválida.');return saveFolders({...c,list:c.list.filter((_: any,i: number)=>i!==index)});});
ipcMain.handle('folders-write',(e,index,write)=>{validateSender(e);const c=foldersConfig();if(!Number.isInteger(index)||!c.list[index])throw Error('Pasta inválida.');return saveFolders({...c,list:c.list.map((f: any,i: number)=>i===index?{...f,write:write===true}:f)});});
ipcMain.handle('folders-open',async(e,index)=>{validateSender(e);const f=foldersConfig().list[index];if(!f)throw Error('Pasta inválida.');const err=await shell.openPath(f.path);if(err)throw Error(err);return foldersState();});
ipcMain.handle('browser-clear',async e=>{validateSender(e);await modelBrowser.clearData();return browserState();});
ipcMain.handle('web-test',async e=>{validateSender(e);const c=webConfig();const results=await webTools.search('llama.cpp',{config:c,braveKey:webKeys?webKeys.get():null});return {count:results.length,first:results[0]?{title:results[0].title,url:results[0].url}:null};});
ipcMain.handle('set-control-api',async(e,enabled)=>{validateSender(e);if(typeof enabled!=='boolean')throw Error('Valor inválido.');configuration.controlApi=enabled;save();await refreshControlApi();return state();});
ipcMain.handle('copy-control-token',e=>{validateSender(e);const token=control.ensureToken(controlTokenPath());if(!token.token)throw Error(token.error||'Token indisponível.');clipboard.writeText(token.token);return token.source;});
ipcMain.handle('rotate-control-token',e=>{validateSender(e);const current=control.resolveToken(controlTokenPath());if(current.source==='env')throw Error(`O token vem da variável ${current.envVar}; troque o valor dela e reabra o launcher.`);control.rotateToken(controlTokenPath());return state();});

// Monitor de conexões e recursos. Só encerra processos que o próprio launcher iniciou, um por vez, com confirmação.
const slotHistory=new Map<string,{task: number; decoded: number; at: number}>();
let cpuTimes: any=null;
const linuxConnSeen=new Map<string,number>();
function launcherServers() {
  const list: {role: string; label: string; pid: number|null; host: string; port: number; key: string|null; slots: boolean}[]=[];
  const keyFor=(scope: string)=>scope==='Local'?null:network.ensureKey(apiKeyPath());
  if(active&&server)list.push({role:'chat',label:`Principal · ${active.engineLabel||active.engine}`,pid:server.pid||null,host:active.host,port:active.port,key:keyFor(active.scope),slots:active.engine==='llamacpp'&&!active.containerName});
  if(reviewerActive&&reviewerProcess)list.push({role:'reviewer',label:'Revisor',pid:reviewerProcess.pid||null,host:reviewerActive.host,port:reviewerActive.port,key:keyFor(reviewerActive.scope),slots:reviewerActive.engine!=='strata'});
  if(deciderActive&&deciderProcess)list.push({role:'decider',label:'Decisor',pid:deciderProcess.pid||null,host:deciderActive.host,port:deciderActive.port,key:keyFor(deciderActive.scope),slots:true});
  // Funções de nuvem: sem processo, sem /slots e sem a chave do launcher (o Monitor não consulta o repasse).
  for(const role of ORIGIN_ROLES){const a=activeOf(role);if(apiOrigins[role]&&a)list.push({role,label:`${ORIGIN_LABELS[role]} · ${a.origin==='cli'?'CLI':'API'} ${a.sourceLabel}`,pid:null,host:a.host,port:a.port,key:null,slots:false});}
  return list;
}
ipcMain.handle('monitor-snapshot',async e=>{
  validateSender(e);
  const servers=launcherServers(),at=Date.now();
  const ports=servers.map(s=>s.port);
  let sample: any=null,note: string|null=null;
  if(process.platform==='win32'){const out=await monitor.runScript(monitor.monitorScript(ports));sample=out?monitor.parseMonitor(out):null;if(!sample)note='Não foi possível ler os contadores do Windows.';}
  if(!sample){const basic=monitor.basicSample(cpuTimes);cpuTimes=basic.cpuTimes;sample=basic.sample;
    if(process.platform==='linux'){
      try{const extra=await monitorLinux.linuxSample(ports,{seen:linuxConnSeen});sample={...sample,adapters:extra.adapters,processes:extra.processes,connections:extra.connections};
        note=[extra.adapters.length?null:'Nenhuma placa de vídeo lida: instale a nvtop 3.1 ou mais nova, ou use o driver amdgpu ou o nvidia-smi.',extra.connections.length?'No Linux, o início de cada conexão é a primeira leitura em que ela apareceu.':null].filter(Boolean).join(' ');}
      catch{note='Não foi possível ler o /proc; o monitor mostra só RAM e CPU.';}
    } else if(process.platform!=='win32')note='Neste sistema o monitor mostra só RAM e CPU; VRAM e conexões TCP são lidas no Windows e no Linux.';}
  const owned=new Map(servers.filter(s=>s.pid).map(s=>[s.pid,s]));
  const slots: any[]=[],slotErrors: any[]=[];
  await Promise.all(servers.filter(s=>s.slots).map(async s=>{const r=await monitor.fetchSlots(s.host,s.port,s.key);if(r.slots)slots.push(...monitor.summarizeSlots(r.slots,slotHistory,s.role,at));else slotErrors.push({role:s.role,error:r.error});}));
  const byPort=new Map(servers.map(s=>[s.port,s]));
  const connections=sample.connections.map((c: any)=>({...c,role:byPort.get(c.localPort)?.role||null,label:byPort.get(c.localPort)?.label||`porta ${c.localPort}`}));
  const processes=sample.processes.map((p: any)=>({...p,role:(owned.get(p.pid) as any)?.role||null,label:(owned.get(p.pid) as any)?.label||'Externo ao launcher'}));
  return {at:new Date(at).toISOString(),platform:process.platform,note,fragmentation:fragmentation.state(),ram:sample.ram,cpu:sample.cpu,adapters:sample.adapters,processes,connections,slots,slotErrors,
    servers:servers.map(({key,...rest})=>rest),conjunto:conjunto?{endpoint:conjuntoActive.endpoint,jobs:conjunto.jobs()}:null,
    origins:ORIGIN_ROLES.filter(role=>apiOrigins[role]&&activeOf(role)).map(role=>({role,label:ORIGIN_LABELS[role],provider:activeOf(role).sourceLabel,model:activeOf(role).sourceModel,jobs:apiOrigins[role].jobs(),lastUsage:originUsage[role]})),proxied:sockets.list(),control:controlServer?{address:`http://${control.HOST}:${control.PORT}`}:null};
});
// Memória fragmentada (Linux): o índice é lido sem root; reorganizar pede a senha pela janela do sistema.
ipcMain.handle('memory-fragmentation',e=>{validateSender(e);const now=fragmentation.state();return {...now,warning:anythingRunning()?'':fragmentation.warning(now)};});
let memoryCommand: string|null=null;
ipcMain.handle('memory-reorganize',async(e,mode)=>{
  validateSender(e);
  if(anythingRunning()||tuneAbort||engineBusy||updateBusy)throw Error('Pare os modelos em execução antes de reorganizar a memória.');
  const external=fragmentation.externalEngine();if(external)throw Error(`Feche antes o motor aberto fora do launcher: ${external}.`);
  // Na fila dos inícios: nenhum modelo começa a carregar no meio da reorganização.
  const result=await starts.run('memory',()=>fragmentation.reorganize(mode));
  memoryCommand=result.command||null;
  if(result.action==='done')log(`\n[launcher] Memória reorganizada: de ${Math.round(result.before.index*100)}% para ${Math.round((result.after.index??0)*100)}% em blocos grandes.\n`);
  return result;
});
ipcMain.handle('copy-memory-command',e=>{validateSender(e);if(!memoryCommand)return false;clipboard.writeText(memoryCommand);return true;});
ipcMain.handle('monitor-drop-connection',(e,id)=>{validateSender(e);if(!Number.isSafeInteger(id))throw Error('Conexão inválida.');if(!sockets.drop(id))throw Error('A conexão já foi encerrada.');return true;});
ipcMain.handle('monitor-erase-slot',async(e,role,id)=>{
  validateSender(e);const target=launcherServers().find(s=>s.role===role&&s.slots);
  if(!target)throw Error('Servidor não encontrado ou sem /slots.');
  return monitor.eraseSlot(target.host,target.port,target.key,Number(id));
});
ipcMain.handle('monitor-kill',async(e,pid)=>{
  validateSender(e);
  const target=launcherServers().find(s=>s.pid===pid);
  if(!target)throw Error('Só é possível encerrar um llama-server iniciado por este launcher.');
  const answer=await dialog.showMessageBox(win,{type:'warning',buttons:['Encerrar este processo','Cancelar'],defaultId:1,cancelId:1,title:'Encerrar processo',
    message:`Encerrar ${target.label} (PID ${pid})?`,detail:'Todas as conexões e pedidos deste servidor serão interrompidos. Outros llama-server não são afetados.'});
  if(answer.response!==0)return false;
  await controlStop(target.role);
  return true;
});

// Modo conjunto: servidor sem modelo que passa cada pedido pelo Decisor, Principal e Revisor já iniciados.
function conjuntoState() {
  const saved=configuration?.conjunto||{};
  return {running:!!conjunto,endpoint:conjuntoActive?.endpoint||null,scope:conjuntoActive?.scope||null,port:conjuntoActive?.port||null,mode:conjunto?conjunto.mode():null,
    useDecider:conjuntoActive?conjuntoActive.useDecider:saved.useDecider!==false,useReviewer:conjuntoActive?conjuntoActive.useReviewer:saved.useReviewer!==false,counts:{...conjuntoCounts}};
}
function stopConjunto(reason: string) {
  if(!conjunto)return;
  conjunto.close();conjunto=null;conjuntoActive=null;endApiChat(reason,'conjunto');send('conjunto-stopped',reason);
}
ipcMain.handle('conjunto-start',async(e,opts)=>{
  validateSender(e);
  if(relay)throw Error('Desligue o revezamento primeiro: ele descarrega um modelo para carregar o outro.');
  if(conjunto||conjuntoStarting)throw Error(conjunto?'O conjunto já está ligado.':'O conjunto já está sendo ligado.');
  const useDecider=!!opts?.useDecider,useReviewer=!!opts?.useReviewer;
  const check=()=>{
    if(!active)throw Error('Inicie o Principal primeiro.');
    if(useReviewer&&!reviewerActive)throw Error('Inicie o Revisor primeiro.');
    if(useDecider&&!deciderActive)throw Error('Inicie o Decisor primeiro.');
  };
  check();
  if(!useDecider&&!useReviewer)throw Error('Escolha o Revisor, o Decisor ou os dois.');
  conjuntoStarting=true;
  let created: any=null;
  try{
    const host=active.host,scope=active.scope;
    const principal={host,port:active.port,model:active.modelId,limit:active.parallel||1};
    const target=(a: any)=>({host:a.host,port:a.port,model:a.modelId,limit:1});
    // Revisor local responde sem sorteio (temperatura 0). Por API ou CLI não vai: há modelos de nuvem que recusam o campo.
    const reviewer=useReviewer?{...target(reviewerActive),...(reviewerActive.origin?{}:{temperature:0})}:undefined,decider=useDecider?target(deciderActive):undefined;
    const port=await freePort(host,conjuntoMod.PORTS.first,conjuntoMod.PORTS.last);
    const mode=useDecider&&useReviewer?'trio':useReviewer?'revisor':'juiz';
    created=conjuntoMod.createConjunto({key:network.ensureKey(apiKeyPath()),principal,reviewer,decider,useDecider,useReviewer,
      onEvent:(ev: any)=>{
        // Contagens antes do aviso ao renderer, que relê o estado em 'pronto'.
        if(ev.stage==='pronto'&&ev.info){if(ev.info.conferido)conjuntoCounts.conferido++;else conjuntoCounts.direto++;if(ev.info.refeito)conjuntoCounts.refeito++;}
        for(const line of conjuntoMod.eventLogLines(ev,mode))log(`${line}\n`);
        send('conjunto-stage',ev);
        const stageLine=apiStageLine(ev);if(stageLine)send('chat-output',{stream:'stderr',text:`${stageLine}\n`});
      }});
    await created.listen(port,host);
    check();
    configuration.conjunto={useDecider,useReviewer};save();
    sockets.watch(created.server,'conjunto');
    conjuntoCounts={direto:0,conferido:0,refeito:0};
    conjunto=created;conjuntoActive={port,host,scope,endpoint:`http://${host}:${port}/v1`,useDecider,useReviewer};
    created=null;
    return state();
  }catch(err){try{created?.close();}catch{}throw err;}
  finally{conjuntoStarting=false;}
});
ipcMain.handle('conjunto-stop',e=>{validateSender(e);if(conjunto){conjunto.close();conjunto=null;conjuntoActive=null;endApiChat('O conjunto foi desligado.','conjunto');}return state();});
ipcMain.handle('conjunto-copy-endpoint',e=>{validateSender(e);if(!conjuntoActive)throw Error('Ligue o conjunto primeiro.');clipboard.writeText(conjuntoActive.endpoint);return conjuntoActive.endpoint;});
ipcMain.handle('monitor-cancel-conjunto',(e,id)=>{validateSender(e);if(!conjunto)throw Error('O conjunto está desligado.');if(!conjunto.cancel(Number(id)))throw Error('O pedido já terminou.');return true;});

// ---- Revezamento: Principal e Revisor na mesma conversa (relay.ts) ----
function relayState() {const s=relay?.share;return {running:!!relay,...(relay?relay.core.status():{}),network:s?{host:s.host,scope:s.scope,port:s.proxy.port,url:`http://${s.host}:${s.proxy.port}/`}:null};}
// O acesso pela rede é à parte: desligá-lo derruba quem entrou por ele e mantém a conversa deste computador.
function stopRelayShare() {if(!relay?.share)return;const old=relay.share;relay.share=null;old.proxy.close();}
function stopRelay() {if(!relay)return;stopRelayShare();const old=relay;relay=null;old.core.close();old.server.close();old.server.closeAllConnections?.();send('control-changed',null);}
// O Revisor pode entrar sem descarregar o Principal só quando a conta mostra folga e ele fica inteiro na placa
// (ou onde o usuário mandou). Sem medição (Strata, vLLM) ou com parte na CPU, é um de cada vez.
async function relayKeeps(role: string,spec: any): Promise<boolean> {
  if(role==='chat')return isRemote(originConfig('chat'));
  const model=selectedModel(spec.modelPath);if(model.engine==='strata')return false;
  const opts=review.validateOptions(spec.options),dir=roleEngineDir('reviewer');
  if(opts.device&&opts.fit==='on')return false;
  const measured=await planner.snapshot([],dir);
  // Com a placa cheia, a conta exata do llama-fit-params leva mais de 40 s. O arquivo já não caber na VRAM livre basta para saber.
  const cards=measured.devices.filter((d: any)=>opts.device?d.name===opts.device:d.kind==='dedicated');
  if(cards.length&&cards.every((d: any)=>d.kind==='dedicated'&&d.free!==null&&(model.size||0)/1048576>d.free))return false;
  const plan=await planner.reviewer(model,opts,savedProfile(model,dir),measured,undefined,dir);
  if(plan.result.level!=='ok')return false;
  if(opts.device)return true;
  const kind=measured.devices.find((d: any)=>d.name===plan.device)?.kind;
  return kind==='dedicated'&&plan.fit!=='on'&&!plan.cpuMoe;
}
handleWithModels('relay-start',async(_e,input: any)=>{
  if(relay||relayStarting)throw Error('O revezamento já está ligado.');
  if(conjunto||conjuntoStarting)throw Error('Desligue o modo conjunto primeiro: ele precisa dos modelos ligados ao mesmo tempo.');
  const role={main:'chat',reviewer:'reviewer'} as Record<string,OriginRole>;
  const remote=(r: string)=>isRemote(activeOf(role[r]))||(!activeOf(role[r])&&isRemote(originConfig(role[r])));
  const main={modelPath:String(input?.main?.modelPath||''),host:String(input?.main?.host||'127.0.0.1'),parallel:Number(input?.main?.parallel)||1,keepHost:!!input?.main?.keepHost};
  const reviewer={modelPath:String(input?.reviewer?.modelPath||''),options:input?.reviewer?.options||{}};
  if(!active&&!remote('main')){if(!main.modelPath)throw Error('Escolha o modelo do Principal.');requireGenerative(selectedModel(main.modelPath));}
  if(active&&!isRemote(active))main.modelPath=active.modelPath;
  if(!reviewerActive&&!remote('reviewer')){if(!reviewer.modelPath)throw Error('Escolha o modelo do Revisor no card dele.');review.requireModel(selectedModel(reviewer.modelPath));review.validateOptions(reviewer.options);}
  if(reviewerActive&&!isRemote(reviewerActive))reviewer.modelPath=reviewerActive.modelPath;
  for(const r of ['main','reviewer'])if(remote(r)&&!activeOf(role[r]))throw Error(`Inicie o ${relayMod.LABELS[r]} por API ou CLI antes de abrir o revezamento.`);
  const names=new Map<string,string>();
  const nameOf=(file: string)=>{if(!names.has(file)){let name='Modelo local';try{name=selectedModel(file).name;}catch{}names.set(file,name);}return names.get(file)!;};
  const info=(r: string)=>{
    const on=activeOf(role[r]),spec: any=r==='main'?main:reviewer;
    if(on?.origin)return {name:on.name||on.sourceModel||'Modelo por API',context:Number(on.context)||null,tools:false};
    const file=on?.modelPath||spec.modelPath;let context=Number(on?.context)||0,tools=true;
    try{const model=selectedModel(file);tools=engines.engineInfo(model.engine).tools!==false;
      if(!context)context=model.engine==='strata'?Number(savedProfile(model).strataContext)||model.context||0:Number(r==='main'?savedProfile(model).context:spec.options.context)||0;}catch{}
    return {name:nameOf(file),context:context||null,tools};
  };
  // O estado é lido a cada segundo pela página: a descrição de cada modelo só é refeita quando ele muda.
  const cached: any={},cheap=(r: string)=>{const on=activeOf(role[r]),mark=on||'off';if(cached[r]?.mark!==mark)cached[r]={mark,value:info(r)};return cached[r].value;};
  relayStarting=true;let core: any=null;
  try{
    core=relayMod.createRelay({
      info:cheap,remote,
      target:(r: string)=>{const on=activeOf(role[r]);return on?{host:on.host,port:on.port,key:on.scope==='Local'&&!on.origin?null:network.ensureKey(apiKeyPath())}:null;},
      start:(r: string)=>r==='main'?startServer(main.modelPath,null,{host:main.host,parallel:main.parallel,keepHost:main.keepHost,openBrowser:false,persist:false}):startReviewer(reviewer.modelPath,reviewer.options),
      stop:(r: string)=>controlStop(role[r]),cancel:(r: string)=>starts.cancel(role[r]),
      why:(r: string)=>roleStatus.of(role[r],false,false).text,
      keeps:(r: string)=>relayKeeps(role[r],r==='main'?main:reviewer),
      onChange:()=>send('control-changed',null)});
    const port=await freePort('127.0.0.1',relayMod.PORTS.first,relayMod.PORTS.last),token=crypto.randomBytes(24).toString('hex');
    const chatPage={model:null,engine:'launcher',web:webApi,browser:modelBrowser,folders:modelFolders,tools:true,monitor:false,relay:true};
    const created=await network.createProxy('127.0.0.1',0,null,port,token,{chatPage,relay:core});
    sockets.watch(created,'proxy');
    relay={core,server:created,chatPage,share:null,url:`http://127.0.0.1:${port}/?token=${token}`};core=null;
  }catch(error){core?.close();throw error;}finally{relayStarting=false;}
  // Ninguém carregado: a página abre já acompanhando a carga do Principal.
  if(!active&&!reviewerActive)relay.core.switchTo('main');
  return openRelay();
});
async function openRelay() {
  if(!relay)throw Error('O revezamento está desligado.');
  let browserOpened=false;
  if(network.hasBrowser())try{await shell.openExternal(relay.url);browserOpened=true;}catch{}
  return {...state(),relayOpened:browserOpened,relayRemote:browserOpened?null:network.remoteBrowserHelp(relay.url)};
}
ipcMain.handle('relay-open',e=>{validateSender(e);return openRelay();});
ipcMain.handle('relay-stop',e=>{validateSender(e);stopRelay();return state();});
// Conversa do revezamento pela rede: nunca liga sozinha, porque quem entra pode trocar o modelo carregado neste computador.
let relaySharing=false;
ipcMain.handle('relay-share',async(e,host)=>{
  validateSender(e);
  if(!relay)throw Error('Abra a conversa em revezamento primeiro.');
  if(relay.share||relaySharing)throw Error('O acesso pela rede já está ligado.');
  const access=network.accessOptions().find((item: any)=>item.host===host);
  if(!access||network.scopeOf(access.host)==='Local')throw Error('Escolha um endereço da rede local ou do Tailscale.');
  const mine=relay;relaySharing=true;
  try{
    const port=await freePort(access.host,relayMod.SHARE_PORTS.first,relayMod.SHARE_PORTS.last);
    const proxy=await sharing.createShareProxy(access.host,0,network.ensureKey(apiKeyPath()),port,{chatPage:mine.chatPage,relay:mine.core});
    if(relay!==mine){proxy.close();throw Error('O revezamento foi desligado.');}
    sockets.watch(proxy.server,'share');
    mine.share={proxy,host:access.host,scope:network.scopeOf(access.host)};
  }finally{relaySharing=false;}
  return state();
});
ipcMain.handle('relay-unshare',e=>{validateSender(e);stopRelayShare();return state();});
ipcMain.handle('relay-copy-link',e=>{validateSender(e);if(!relay?.share)throw Error('Libere o acesso pela rede primeiro.');clipboard.writeText(relay.share.proxy.link());return true;});
ipcMain.handle('relay-revoke',e=>{validateSender(e);if(!relay?.share)throw Error('Libere o acesso pela rede primeiro.');relay.share.proxy.revoke();return true;});

ipcMain.handle('open-in-voz',async(e,key)=>{
  validateSender(e);
  const voz=audio.findVoz();
  if(!voz)throw Error(audio.vozNotFoundMessage());
  const model=audioState().models.find((m: any)=>m.key===key);
  if(!model)throw Error('Modelo de voz não encontrado. Atualize a lista.');
  const args=audio.vozLaunchArgs(model);
  await new Promise<void>((resolve,reject)=>{const child=spawn(voz,args,{detached:true,stdio:'ignore',windowsHide:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});
  return {engine:model.engine,label:model.label};
});
