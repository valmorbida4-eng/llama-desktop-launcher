'use strict';
// Registro dos motores de inferência. O llama.cpp continua em engine.ts (download dos
// binários oficiais); aqui ficam a descrição de cada motor, a detecção de vLLM e
// Strata/PolyStrata, a busca dos modelos que cada um aceita e o comando de servidor.
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {apiModelId,isWithin,walkModels}=require('./core');
const params=require('./params');
const modelInfo=require('./model_info');
const strataRun=require('./strata_run');

// Versão do vLLM testada com o launcher (pip no Linux, imagem Docker no Windows).
const VLLM_VERSION='0.34.0';
const VLLM_IMAGE=`vllm/vllm-openai:v${VLLM_VERSION}`;
const VLLM_CONTAINER_PREFIX='llama-desktop-vllm-';
const ENGINE_IDS=['llamacpp','vllm','strata','basalt','ninfer'];
const links={
  vllm:'https://docs.vllm.ai/en/latest/getting_started/installation/',
  vllmRocm:'https://docs.vllm.ai/en/latest/getting_started/installation/gpu.html',
  docker:'https://docs.docker.com/desktop/features/gpu/',
  strata:'https://github.com/Niko1221/Strata',
  polystrata:'https://github.com/simplexai-labs/PolyStrata',
  basalt:'https://github.com/jesdga95/basalt',
  // O fork do igorls é o que tem --max-concurrency, --api-key-file e --desktop-reserve, usados no serverCommand.
  ninfer:'https://github.com/igorls/ninfer'
};

// Basalt e NInfer: motores para GPU NVIDIA Blackwell (sm_120). O launcher não baixa nem compila: usa a pasta escolhida.
const BLACKWELL_REASON='Basalt e NInfer rodam no Windows e no Linux x64, com GPU NVIDIA Blackwell (RTX 50 ou RTX PRO 6000) e driver R580 ou mais novo.';
const exeName=(name: string,platform: string)=>platform==='win32'?`${name}.exe`:name;
function detectBasalt(dir: string,platform=process.platform) {
  if(!dir) return null;
  const exe=path.join(dir,'bin',exeName('basalt',platform));
  return fs.existsSync(exe)?{dir,exe}:null;
}
function detectNinfer(dir: string,platform=process.platform) {
  if(!dir) return null;
  const name=exeName('ninfer-serve',platform);
  const places=[['build','apps'],['build','rtx5090-release','apps'],['build-win','apps','Release'],['build','apps','Release'],['bin'],[]];
  const exe=places.map(p=>path.join(dir,...p,name)).find(f=>fs.existsSync(f));
  return exe?{dir,exe}:null;
}
function vllmMode(platform=process.platform) {return platform==='linux'?'venv':platform==='win32'?'docker':null;}
function engineCatalog(platform=process.platform) {
  const strataSupported=platform==='win32'||platform==='linux';
  return [
    {id:'llamacpp',label:'llama.cpp',formats:'GGUF',supported:true,mode:'binary',browserPath:'/',alwaysProxy:true,mcp:true,features:{chat:true,cli:true,bench:true,tuning:true}},
    {id:'vllm',label:'vLLM',formats:'pasta Hugging Face (safetensors, AWQ, GPTQ)',supported:!!vllmMode(platform),mode:vllmMode(platform),browserPath:'/',chatPage:true,tools:false,monitorPath:'/docs',monitorLabel:'API do vLLM',modelProbe:'openai',features:{chat:false,cli:false,bench:false,tuning:false},
      unsupportedReason:'O vLLM roda no Linux (ambiente Python do launcher) e no Windows (Docker Desktop). No macOS ele não é oferecido.'},
    {id:'strata',label:'Strata / PolyStrata',formats:'configurações strata-*.json da pasta instalada',supported:strataSupported,mode:'folder',browserPath:'/',chatPage:true,modelProbe:'strata',features:{chat:false,cli:false,bench:false,tuning:false},
      unsupportedReason:'Strata e PolyStrata são oferecidos no Windows e no Linux.'},
    {id:'basalt',label:'Basalt',formats:'arquivos .basalt das pastas de modelos',supported:strataSupported,mode:'folder',browserPath:'/',chatPage:true,tools:true,modelProbe:'openai',features:{chat:false,cli:false,bench:false,tuning:false},
      unsupportedReason:BLACKWELL_REASON},
    {id:'ninfer',label:'NInfer',formats:'arquivos .ninfer das pastas de modelos',supported:strataSupported,mode:'folder',browserPath:'/',chatPage:true,tools:false,modelProbe:'openai',features:{chat:false,cli:false,bench:false,tuning:false},
      unsupportedReason:BLACKWELL_REASON}
  ];
}
function engineInfo(id,platform=process.platform) {
  const info=engineCatalog(platform).find(item=>item.id===id);
  if(!info) throw Error('Motor desconhecido.');
  return info;
}

// vLLM no Linux: ambiente Python próprio do launcher (ou um já existente com bin/vllm).
function vllmExecutable(dir) {return path.join(dir,'bin','vllm');}
function vllmVenvReady(dir) {return !!dir && fs.existsSync(vllmExecutable(dir));}
function vllmInstallSteps(dir,python='python3') {
  const pip=path.join(dir,'bin','python');
  // -I: sem ele, o python -m importa primeiro um venv.py ou pip.py que esteja na pasta atual.
  return [
    {label:'Criando ambiente Python',file:python,args:['-I','-m','venv',dir]},
    {label:'Atualizando pip',file:pip,args:['-I','-m','pip','install','--upgrade','pip']},
    {label:`Instalando vLLM ${VLLM_VERSION}`,file:pip,args:['-I','-m','pip','install',`vllm==${VLLM_VERSION}`]}
  ];
}

function runStreaming(file,args,{cwd,env,onLog,spawnProcess=spawn}: any={}): Promise<void> {
  return new Promise<void>((resolve,reject)=>{
    let tail='';
    const child=spawnProcess(file,args,{cwd,env:env?{...process.env,...env}:process.env,windowsHide:true,stdio:['ignore','pipe','pipe']});
    const take=chunk=>{const text=String(chunk);tail=(tail+text).slice(-800);onLog?.(text);};
    child.stdout?.on('data',take);child.stderr?.on('data',take);
    child.once('error',reject);
    child.once('exit',code=>code===0?resolve():reject(Error(`${path.basename(file)} falhou (${code}): ${tail.slice(-500)}`)));
  });
}
async function installVllm(dir,{python='python3',onLog,onStep,spawnProcess}: any={}) {
  if(fs.existsSync(dir)) throw Error('Já existe uma pasta nesse destino.');
  const steps=vllmInstallSteps(dir,python);
  try {
    for(let i=0;i<steps.length;i++) {
      onStep?.(Math.round(i/steps.length*100),steps[i].label);
      await runStreaming(steps[i].file,steps[i].args,{onLog,spawnProcess});
    }
  } catch(error) {
    await fs.promises.rm(dir,{recursive:true,force:true}).catch(()=>{});
    if(error.code==='ENOENT') throw Error('Python 3 não encontrado. Instale python3 e python3-venv (Python 3.10 a 3.13) e tente de novo.');
    throw error;
  }
  if(!vllmVenvReady(dir)) throw Error('A instalação terminou sem o comando vllm.');
  onStep?.(100,'vLLM pronto');
  return {path:dir,version:VLLM_VERSION};
}

// vLLM no Windows: Docker Desktop com GPU pelo WSL2.
function probe(file,args,{spawnProcess=spawn,timeoutMs=15000}: any={}): Promise<boolean> {
  return new Promise<boolean>(resolve=>{
    let child;
    try {child=spawnProcess(file,args,{windowsHide:true,stdio:'ignore'});} catch {resolve(false);return;}
    const timer=setTimeout(()=>{try{child.kill();}catch{}resolve(false);},timeoutMs);
    child.once('error',()=>{clearTimeout(timer);resolve(false);});
    child.once('exit',code=>{clearTimeout(timer);resolve(code===0);});
  });
}
async function dockerStatus(options: any={}) {
  const daemon=await probe('docker',['version','--format','{{.Server.Version}}'],options);
  const image=daemon&&await probe('docker',['image','inspect',VLLM_IMAGE],options);
  return {daemon,image,checked:true};
}
function pullVllmImage(onLog,options: any={}) {return runStreaming('docker',['pull',VLLM_IMAGE],{...options,onLog});}

// Strata (Niko1221/Strata) e PolyStrata (simplexai-labs/PolyStrata) compartilham o servidor
// serve/server.py e o ambiente .venv criados pelo instalador deles.
function strataPython(dir,platform=process.platform) {
  return platform==='win32'?path.join(dir,'.venv','Scripts','python.exe'):path.join(dir,'.venv','bin','python');
}
function strataKind(dir) {
  if(!dir || !fs.existsSync(path.join(dir,'serve','server.py'))) return '';
  return fs.existsSync(path.join(dir,'polystrata.py'))?'PolyStrata':'Strata';
}
function detectStrata(dir,platform=process.platform) {
  const distribution=strataKind(dir);
  if(!distribution) return null;
  const python=strataPython(dir,platform);
  if(!fs.existsSync(python)) return null;
  return {dir,python,distribution};
}
function contextFromArgs(args) {
  if(!Array.isArray(args)) return null;
  // --max-context é o que o PolyStrata grava e tem prioridade nele; as outras formas vêm do Strata original.
  for(const flags of [['--max-context'],['-c','--ctx','--ctx-size','--context']])
    for(let i=0;i<args.length-1;i++) if(flags.includes(String(args[i]))) {
      const text=String(args[i+1]).trim(),kilo=/^(\d+)k$/i.exec(text);
      const value=kilo?Number(kilo[1])*1024:Number(text);
      if(Number.isSafeInteger(value)&&value>0) return value;
    }
  return null;
}
// Todas as pastas do Strata/PolyStrata, com o rótulo da versão (ver strata_run.label).
// Uma pasta sem .venv (versão descompactada ao lado de outra já instalada) usa o Python da primeira que o tem.
function strataInstalls(dirs,platform=process.platform) {
  const list=(dirs||[]).map(dir=>({dir,found:detectStrata(dir,platform),distribution:strataKind(dir)})).filter(x=>x.distribution);
  return strataRun.label(list.map(x=>{const lender=x.found?null:list.find(y=>y.found&&y.distribution===x.distribution);
    return x.found||(lender?{dir:x.dir,python:lender.found.python,distribution:x.distribution,borrowed:lender.dir}:null);}).filter(Boolean));
}
function scanStrataAll(dirs,platform=process.platform) {return strataInstalls(dirs,platform).flatMap(i=>scanStrataConfigs(i.dir,platform,i.label,i));}
function scanStrataConfigs(dir,platform=process.platform,label='',install: any=detectStrata(dir,platform)) {
  if(!install) return [];
  const found=[];
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    if(!entry.isFile() || !/^strata-.+\.json$/i.test(entry.name) || /\.shared-settings\.json$/i.test(entry.name)) continue;
    const file=path.join(dir,entry.name);
    let config: any={};
    try {if(fs.statSync(file).size<=1024*1024) config=JSON.parse(fs.readFileSync(file,'utf8'));} catch {continue;}
    if(!config || typeof config!=='object') continue;
    const stem=entry.name.replace(/^strata-/i,'').replace(/\.json$/i,'');
    const modelName=typeof config.model_name==='string'&&config.model_name.trim()?config.model_name.trim():stem;
    found.push({path:path.resolve(file),name:`${modelName} · ${label||install.distribution}`,size:0,projector:null,engine:'strata',modelName,
      context:contextFromArgs(config.args),parallel:Number.isInteger(config.parallel)&&config.parallel>0?config.parallel:1,distribution:install.distribution,
      strataDir:dir,strataVersion:label||install.distribution,gguf:strataRun.portable(config,{distribution:'',version:''}).gguf});
  }
  return found.sort((a,b)=>a.name.localeCompare(b.name));
}

// Modelos para o vLLM: pastas Hugging Face com config.json e pesos .safetensors. A varredura é a
// mesma dos GGUF (core.walkModels); o launcher usa walkModels direto para varrer só uma vez.
function scanHfModels(roots) {return walkModels(roots,{hf:true}).hf;}
// No cache do Hugging Face (models--org--nome/snapshots/<hash>) os pesos são links relativos para
// ../../blobs. Montar só o snapshot no Docker quebraria esses links; montamos a raiz do repositório.
function dockerModelMount(modelPath,platform=process.platform) {
  // Transformação só de texto para o sistema do Docker host: usa as regras de caminho dessa plataforma,
  // não as de onde o código roda (os testes do Windows rodam no CI Linux).
  const p=platform==='win32'?path.win32:path.posix;
  const source=String(modelPath).replace(/[\\/]+$/,'')||String(modelPath);
  const snapshots=p.dirname(source),repo=p.dirname(snapshots);
  if(p.basename(snapshots)==='snapshots'&&/^models--/.test(p.basename(repo)))
    return {source:repo,target:'/model',model:`/model/snapshots/${p.basename(source)}`};
  return {source,target:'/model',model:'/model'};
}
// No Windows, .venv\Scripts\python.exe é um lançador que inicia o Python base como processo filho; é
// esse filho que abre a porta. A regra de firewall precisa do executável real, lido de pyvenv.cfg.
function venvBaseExecutable(python,platform=process.platform) {
  const venv=path.dirname(path.dirname(python));
  let config='';
  try {config=fs.readFileSync(path.join(venv,'pyvenv.cfg'),'utf8');} catch {return null;}
  const home=/^\s*home\s*=\s*(.+?)\s*$/m.exec(config)?.[1];
  if(!home) return null;
  const candidate=path.join(home,platform==='win32'?'python.exe':'python3');
  return fs.existsSync(candidate)?candidate:null;
}

// Comando de servidor dos motores além do llama.cpp. A chave de API vai por variável de
// ambiente, nunca pela linha de comando, para não aparecer na lista de processos.
function serverCommand(model,settings,{host,port,parallel=1,key=null,keyFile=null,platform=process.platform,vllmDir='',strataDir='',strataDirs=null,runsDir='',basaltDir='',ninferDir='',containerName=''}: any) {
  if(!host || !Number.isInteger(port) || port<1 || port>65535) throw Error('Endereço do servidor inválido.');
  if(host!=='127.0.0.1' && !key) throw Error('Chave de API obrigatória na rede.');
  // Contexto vazio = automático (o vLLM usa o max_position_embeddings do modelo; o Strata, a configuração dele).
  const contextText=String(settings?.context??'').trim(),context=Number(contextText);
  if(contextText!=='' && (!Number.isSafeInteger(context) || context<1)) throw Error('Contexto inválido.');
  if(!Number.isInteger(parallel) || parallel<1 || parallel>8) throw Error('Sessões simultâneas inválidas.');
  if(model.engine==='vllm') {
    const mode=vllmMode(platform);
    params.validateParams(settings||{},{engine:'vllm'});
    const shared=['--served-model-name',apiModelId,...(contextText===''?[]:['--max-model-len',String(context)]),'--max-num-seqs',String(parallel),...params.vllmArgs(settings)];
    if(mode==='venv') {
      if(!vllmVenvReady(vllmDir)) throw Error('Instale o vLLM ou escolha um ambiente que contenha bin/vllm.');
      return {file:vllmExecutable(vllmDir),args:['serve',model.path,'--host',host,'--port',String(port),...shared],env:key?{VLLM_API_KEY:key}:{},cwd:vllmDir,parallel};
    }
    if(mode==='docker') {
      if(!/^[a-z0-9][a-z0-9_.-]{0,62}$/.test(containerName)) throw Error('Nome de contêiner inválido.');
      const mount=dockerModelMount(model.path,platform);
      if(model.symlinkedWeights&&mount.model==='/model') throw Error('Os pesos deste modelo são links simbólicos para fora da pasta e não ficam visíveis no contêiner. Use uma pasta com os arquivos reais ou o layout do cache do Hugging Face (models--org--nome/snapshots/<hash>).');
      if(/,/.test(mount.source)) throw Error('O caminho do modelo não pode conter vírgulas para uso no Docker.');
      const args=['run','--rm','--name',containerName,'--gpus','all','--ipc=host','-p',`${host}:${port}:8000`,
        '--mount',`type=bind,source=${mount.source},target=${mount.target},readonly`,'-e','HF_HUB_OFFLINE=1'];
      if(key) args.push('-e','VLLM_API_KEY');
      args.push(VLLM_IMAGE,mount.model,...shared);
      return {file:'docker',args,env:key?{VLLM_API_KEY:key}:{},cwd:undefined,containerName,parallel};
    }
    throw Error(engineInfo('vllm',platform).unsupportedReason);
  }
  if(model.engine==='basalt'||model.engine==='ninfer') {
    const basalt=model.engine==='basalt';
    const install=basalt?detectBasalt(basaltDir,platform):detectNinfer(ninferDir,platform);
    if(!install) throw Error(basalt?'Escolha a pasta do Basalt (com bin/basalt) em Configurações.':'Escolha a pasta do NInfer (com o ninfer-serve compilado) em Configurações.');
    // A chave vai por arquivo (--api-key-file): não aparece na lista de processos.
    if(key&&!keyFile) throw Error('Falta o arquivo da chave de API.');
    params.validateParams(settings||{},{engine:model.engine});
    const contextArgs=contextText===''?[]:['--max-context',String(context)],keyArgs=key?['--api-key-file',keyFile]:[];
    // Basalt: --health-loading 503 faz o /health só responder 200 com o modelo carregado.
    const args=basalt
      ?['serve',model.path,'--alias',apiModelId,'--host',host,'--port',String(port),'--health-loading','503','--max-running',String(parallel),...contextArgs,...params.basaltArgs(settings),...keyArgs]
      :[model.path,'--host',host,'--port',String(port),'--model-id',apiModelId,'--max-concurrency',String(parallel),...contextArgs,...params.ninferArgs(settings),...keyArgs];
    return {file:install.exe,args,env:{},cwd:install.dir,parallel,firewallProgram:install.exe};
  }
  if(model.engine==='strata') {
    const installs=strataInstalls(strataDirs||[strataDir],platform),home=installs.filter(i=>isWithin(i.dir,model.path)).sort((a,b)=>b.dir.length-a.dir.length)[0];
    if(!installs.length) throw Error('Escolha a pasta de uma instalação do Strata ou do PolyStrata (com serve/server.py e .venv).');
    if(!home) throw Error('A configuração precisa estar na pasta do Strata.');
    const wanted=String(settings?.strataEngine||'').trim(),install=wanted?installs.find(i=>i.label===wanted):home;
    if(!install) throw Error(`O motor ${wanted} não está nas pastas deste computador. Adicione a pasta em Configurações › 01B ou deixe a versão em automático.`);
    if(install.distribution!==home.distribution) throw Error('A configuração do Strata não roda no PolyStrata, nem o contrário.');
    let configFile=model.path;
    // Só o servidor do Strata aceita --parallel; o do PolyStrata usa o valor da configuração dele.
    const args=[path.join('serve','server.py'),'--engine','strata','--config',configFile,'--host',host,'--port',String(port)];
    if(install.distribution==='Strata') args.push('--parallel',String(parallel));
    // Opções extras só quando o serve/server.py instalado as declara (Strata e PolyStrata mudam rápido).
    const options=modelInfo.strataServerOptions(install.dir).options||[];
    params.validateParams(settings||{},{engine:'strata',strataOptions:options,distribution:install.distribution,info:modelInfo.strataConfig(model.path)});
    if(install.dir!==home.dir||strataRun.changes(settings)) {
      if(!runsDir) throw Error('Falta a pasta para a cópia da configuração.');
      configFile=strataRun.write(runsDir,model.path,strataRun.build(JSON.parse(fs.readFileSync(model.path,'utf8')),{source:home.dir,engine:install.dir,settings,distribution:install.distribution}));
      args[args.indexOf('--config')+1]=configFile;
    }
    args.push(...params.strataArgs(settings,options));
    return {file:install.python,args,env:key?{STRATA_API_KEY:key}:{},cwd:install.dir,parallel:install.distribution==='Strata'?parallel:null,
      firewallProgram:platform==='win32'?venvBaseExecutable(install.python,platform):install.python};
  }
  throw Error('Este motor usa o comando do llama.cpp.');
}
function stopCommand(active) {
  if(!active?.containerName) return null;
  if(!active.containerName.startsWith(VLLM_CONTAINER_PREFIX)) throw Error('Contêiner inválido.');
  return {file:'docker',args:['stop','-t','30',active.containerName]};
}

module.exports={VLLM_VERSION,VLLM_IMAGE,VLLM_CONTAINER_PREFIX,ENGINE_IDS,BLACKWELL_REASON,detectBasalt,detectNinfer,links,vllmMode,engineCatalog,engineInfo,vllmExecutable,vllmVenvReady,vllmInstallSteps,
  installVllm,runStreaming,dockerStatus,pullVllmImage,strataPython,detectStrata,contextFromArgs,scanStrataConfigs,strataInstalls,scanStrataAll,scanHfModels,dockerModelMount,venvBaseExecutable,serverCommand,stopCommand};
