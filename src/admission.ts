'use strict';
// Liga resources.ts ao motor: mede, estima cada papel com o llama-fit-params e sugere o trio. Não inicia nada.
const path=require('node:path');
const fs=require('node:fs');
const benchmark=require('./benchmark');
const hardware=require('./hardware');
const params=require('./params');
const core=require('./core');
const resources=require('./resources');
const decisions=require('./decider');
const review=require('./reviewer');
const engineDevices=require('./engine_devices');
const {modelInfo: readModelInfo}=require('./model_info');

// Cache de especialistas do revisor: folga na placa, menor cache oferecido e passo do arredondamento (MiB).
const MOE_CACHE=Object.freeze({margin:1024,min:1024,step:256});
// O mesmo padrão da tela para um modelo sem perfil salvo.
const NO_PROFILE=Object.freeze({context:'4096'});

function createPlanner({engineDir,run=benchmark.execute,measure=resources.measure,nvidia=hardware.detectNvidiaGpus,listDevices=benchmark.listDevices,modelInfo=readModelInfo,supportsMoeCache=async()=>false}: any) {
  const prints=new Map<string,any>(),unreadable=new Set<string>();
  const stamp=(file: string)=>{try{const s=fs.statSync(file);return `${s.size}:${s.mtimeMs}`;}catch{return '';}};
  const sizeMiB=(file: string|null)=>{if(!file)return 0;try{return fs.statSync(file).size/resources.MIB;}catch{return 0;}};

  // dir: motor do papel (revisor ou decisor podem usar outro llama.cpp); sem ele, o do principal.
  async function snapshot(pids: number[]=[],dir: string=engineDir()) {
    const [listed,cards]=await Promise.all([listDevices(dir).then((list: any)=>list||[]).catch(()=>[]),nvidia()]);
    return measure({listed,nvidia:cards,pids});
  }
  async function print(model: any,args: string[],{signal,env,dir=engineDir()}: any={}) {
    const identity=[dir,model.path,stamp(model.path)],version=identity.join('|'),key=JSON.stringify([...identity,args,env||{}]);
    if(prints.has(key))return prints.get(key);
    if(unreadable.has(version))return null;
    const file=path.join(dir,process.platform==='win32'?'llama-fit-params.exe':'llama-fit-params');
    let rows=null;
    try{
      const out=await run(file,['-m',model.path,...args,'--fit-print','on'],{timeoutMs:60000,signal,env});
      rows=resources.parsePrint(out.stdout);
    }catch(error){
      if(signal?.aborted)throw error;
      // Com um GGUF que o motor não lê, o fit-params aborta (e o Windows registra uma falha): tenta uma vez só.
      if(/failed to (?:load model|read tensor info)/i.test(String(error?.message)))unreadable.add(version);
      return null;
    }
    if(rows){prints.set(key,rows);if(prints.size>300)prints.delete(prints.keys().next().value);}
    return rows;
  }
  async function need(model: any,args: string[],measured: any,{vision='off',draft=null,signal,env,dir}: any={}) {
    const rows=await print(model,args,{signal,env,dir});
    const base={file:(model.size||0)/resources.MIB},reader=vision==='off'?0:sizeMiB(model.projector);
    // Leitor de imagens na CPU ocupa RAM; o rascunho continua junto do modelo.
    if(vision!=='cpu')return resources.needOf(rows,measured.devices,{...base,projector:reader+sizeMiB(draft)});
    const needed=resources.needOf(rows,measured.devices,{...base,projector:sizeMiB(draft)});
    return {...needed,ram:needed.ram+reader};
  }
  // Ajustes do principal sem o que o -fit decide, para repetir o plano dele no --fit-print.
  const fixedArgs=(settings: any)=>params.llamaArgs({...settings,context:'',fitCtx:'',fitTarget:'',gpuLayers:'',tensorSplit:''},'fit');

  // Principal, conversa e CLI com outro modelo do launcher já carregado.
  async function main(model: any,settings: any,measured: any,signal?: AbortSignal,mode='server') {
    if((model.engine||'llamacpp')!=='llamacpp')return {settings,result:resources.assess([resources.unknownNeed('a estimativa existe só para o llama.cpp')],measured)};
    engineDevices.check(settings.device,measured.devices);
    const vision=params.visionMode(model,settings),target=resources.adjustedTarget(settings,measured,vision==='gpu'?sizeMiB(model.projector):0);
    const effective=target===null?settings:{...settings,fitTarget:String(target)};
    let plan: string[]|null=null;
    const layers=String(settings.gpuLayers||'');
    if(params.manualPlacement(settings,mode)){const typed=mode==='server'?params.typedPlacement(settings):{cmoe:false,lazy:false} as any;const ngl=typed.ngl??(!layers||layers==='auto'||layers==='all'?'999':layers);
      plan=['-c',String(settings.context||0),'-ngl',ngl,...(settings.tensorSplit?['-ts',String(settings.tensorSplit)]:[]),...(typed.cmoe&&settings.cpuMoeAll!=='on'?['-cmoe']:[])];}
    // Colocação manual de tensores (-ncmoe/-ot): o llama-fit-params recusa; segue como se o fit não tivesse resultado.
    else if(!core.tensorPlacementSet(settings))try{
      const fit=await benchmark.fitParams(engineDir(),model,effective,{run,signal});
      plan=['-c',String(fit.ctx),'-ngl',fit.ngl==='all'?'999':fit.ngl,...(fit.ts?['-ts',fit.ts]:[]),...(fit.ot?['-ot',fit.ot]:[])];
    }catch(error){if(signal?.aborted)throw error;}
    const needed=plan
      ?await need(model,[...fixedArgs(effective),...plan,'-fit','off'],measured,{vision,signal,env:params.llamaEnv(effective)})
      :resources.unknownNeed('o llama-fit-params não calculou o ajuste deste modelo');
    return {settings:effective,result:resources.assess([needed],measured)};
  }

  async function decider(model: any,options: any,measured: any,signal?: AbortSignal,dir?: string) {
    engineDevices.check(options.device,measured.devices);
    return resources.assess([await need(model,[...decisions.memoryArgs(options),'-fit','off'],measured,{vision:'gpu',signal,dir})],measured);
  }

  // Com o -fit ligado, a conta é a do plano que ele escolheria; o --fit-print sozinho conta o modelo inteiro na placa.
  async function reviewerNeed(model: any,options: any,profile: any,measured: any,{signal,dir=engineDir()}: any) {
    const draft=review.draftFile(options),vision=params.visionMode(model,profile,'reviewer',options.extraArgs);
    if(options.fit!=='on'||options.device==='cpu'||options.cpuMoe||options.moeCacheMib)return need(model,review.memoryArgs(options,profile),measured,{draft,vision,signal,dir});
    let plan: any=null;
    try{
      const file=path.join(dir,process.platform==='win32'?'llama-fit-params.exe':'llama-fit-params');
      plan=params.parseFitOutput((await run(file,['-m',model.path,...review.memoryArgs(options,profile)],{timeoutMs:180000,signal})).stdout);
    }catch(error){if(signal?.aborted)throw error;}
    // -ngl 0: nada coube. Em CUDA, --no-op-offload tira da conta o rascunho das operações da CPU e às vezes libera
    // camadas. O ganho só foi visto uma vez, numa placa de 6 GB: aqui vira sugestão, não troca automática.
    let hint='';
    if(plan&&plan.ngl==='0'&&/^CUDA/i.test(options.device)&&!/--no-op-offload/.test(String(options.extraArgs||'')))try{
      const file=path.join(dir,process.platform==='win32'?'llama-fit-params.exe':'llama-fit-params');
      const again=params.parseFitOutput((await run(file,['-m',model.path,...review.memoryArgs(options,profile),'--no-op-offload'],{timeoutMs:180000,signal})).stdout);
      if(again&&again.ngl!=='0')hint=`nenhuma camada coube na GPU; com --no-op-offload nos argumentos extras caberiam ${again.ngl==='all'?'todas':again.ngl}: teste qual é mais rápido`;
    }catch(error){if(signal?.aborted)throw error;}
    // spilled: o plano deixa tensores na CPU (num MoE, os especialistas).
    return plan?{...await need(model,review.plannedArgs(options,profile,plan),measured,{draft,vision,signal,dir}),spilled:/=CPU/i.test(plan.ot||''),hint}
      :resources.unknownNeed('o llama-fit-params não calculou o ajuste deste modelo');
  }
  async function reviewerOptions(model: any,options: any,profile: any,measured: any,signal?: AbortSignal,dir?: string) {
    const wanted=review.validateOptions(options);
    const moeOnGpu=!!(wanted.cpuMoe||wanted.moeCacheMib);
    const choices=wanted.device?[wanted.device]:[...measured.devices.map((d: any)=>d.name),...(moeOnGpu?[]:['cpu'])];
    const estimate=async(device: string)=>{
      const kind=device==='cpu'?'cpu':measured.devices.find((d: any)=>d.name===device)?.kind;
      if(!kind)throw Error(`O motor não encontrou o dispositivo ${device}.`);
      const fitTarget=wanted.fit==='on'&&kind!=='cpu'?resources.adjustedTarget({device},measured,params.visionMode(model,profile,'reviewer',wanted.extraArgs)==='gpu'?sizeMiB(model.projector):0):null;
      const placed={device,fit:wanted.fit,cpuMoe:wanted.cpuMoe,moeCacheMib:wanted.moeCacheMib,...(fitTarget===null?{}:{fitTarget})};
      return {device,kind,placed,need:await reviewerNeed(model,{...wanted,...placed},profile,measured,{signal,dir})};
    };
    // O plano do fit leva vários segundos por placa: calcula todas ao mesmo tempo.
    if(wanted.fit==='on')return Promise.all(choices.map(estimate));
    const out: any[]=[];
    for(const device of choices)out.push(await estimate(device));
    return out;
  }
  // Modelo MoE que não cabe inteiro na placa: especialistas na CPU e um cache deles no que sobra da VRAM. Só CUDA: no
  // Vulkan da RX 6600 o cache ficou pior que deixar parte das camadas na CPU (docs/TUNING-pt-BR.md).
  async function moeCacheOption(model: any,wanted: any,profile: any,measured: any,signal?: AbortSignal,dir: string=engineDir()) {
    const card=measured.devices.filter((d: any)=>d.kind==='dedicated'&&d.free!==null&&/^CUDA/i.test(d.name)).sort((a: any,b: any)=>b.free-a.free)[0];
    if(!card||!(modelInfo(model)?.expertCount>0)||!await supportsMoeCache(dir))return null;
    const placed={device:card.name,fit:'off',cpuMoe:'999',moeCacheMib:''};
    const needed=await need(model,review.memoryArgs({...wanted,...placed},profile),measured,{draft:review.draftFile(wanted),vision:params.visionMode(model,profile,'reviewer',wanted.extraArgs),signal,dir});
    if(needed.unknown||needed.vram[card.name]===undefined)return null;
    const room=Math.min(card.free-needed.vram[card.name]-MOE_CACHE.margin,(model.size||0)/resources.MIB);
    const cache=Math.floor(room/MOE_CACHE.step)*MOE_CACHE.step;
    if(!(cache>=MOE_CACHE.min))return null;
    return {device:card.name,kind:card.kind,placed:{...placed,moeCacheMib:String(cache)},need:{...needed,vram:{...needed.vram,[card.name]:needed.vram[card.name]+cache}}};
  }
  // O modelo inteiro cabe em alguma placa dedicada? Só consulta o --fit-print, que é rápido.
  async function fitsWhole(model: any,wanted: any,profile: any,measured: any,signal?: AbortSignal,dir?: string) {
    for(const card of measured.devices)if(card.kind==='dedicated') {
      const needed=await need(model,review.memoryArgs({...wanted,device:card.name,fit:'off'},profile),measured,{draft:review.draftFile(wanted),vision:params.visionMode(model,profile,'reviewer',wanted.extraArgs),signal,dir});
      if(['ok','tight'].includes(resources.assess([needed],measured).level))return true;
    }
    return false;
  }
  // Frase da linha de memória e do registro: como o modelo será colocado.
  function placementText(chosen: any,wanted: any) {
    const p=chosen.placed;
    if(chosen.device==='cpu')return '';
    if(p.moeCacheMib&&!wanted.moeCacheMib)return `especialistas na CPU com cache de ${p.moeCacheMib} MiB na placa`;
    if(p.fit==='on'&&chosen.need.hint)return chosen.need.hint;
    if(p.fit==='on')return chosen.need.spilled?'ajuste automático, com parte do modelo na CPU':'ajuste automático';
    return p.cpuMoe||p.moeCacheMib?'':'modelo inteiro na GPU';
  }
  async function reviewer(model: any,options: any,profile: any,measured: any,signal?: AbortSignal,dir?: string) {
    const rate=(c: any)=>({...c,result:resources.assess([c.need],measured)}),wanted=review.validateOptions(options);
    const done=(chosen: any)=>({...chosen.placed,choice:placementText(chosen,wanted),result:chosen.result});
    const auto=!wanted.device&&!wanted.cpuMoe&&!wanted.moeCacheMib;
    // Com o ajuste ligado, o plano do fit lê o modelo por mais de um minuto em arquivos grandes. Se o cache fecha a
    // conta com folga e o modelo não cabe inteiro em nenhuma placa, a escolha já é o cache e o plano é dispensado.
    if(auto&&wanted.fit==='on') {
      const cached=await moeCacheOption(model,wanted,profile,measured,signal,dir),rated=cached&&rate(cached);
      if(rated?.result.level==='ok'&&!await fitsWhole(model,wanted,profile,measured,signal,dir))return done(rated);
    }
    const candidates=(await reviewerOptions(model,options,profile,measured,signal,dir)).map(rate);
    // Só o modelo inteiro numa placa dispensa o cache: na L4, com a mesma VRAM, o plano do fit com especialistas
    // na CPU fez 15 tok/s e o cache, 31. Mas, se VRAM ou RAM ficarem justas com o cache, vale o plano que já cabe.
    const placed=candidates.filter((c: any)=>c.kind==='dedicated'&&['ok','tight'].includes(c.result.level));
    if(auto&&!placed.some((c: any)=>!c.need.spilled)) {
      const cached=await moeCacheOption(model,wanted,profile,measured,signal,dir),rated=cached&&rate(cached);
      if(rated&&(rated.result.level==='ok'||!placed.length))candidates.unshift(rated);
    }
    if(!candidates.length)throw Error('Especialistas na CPU e cache MoE exigem uma GPU para o revisor, e nenhuma foi encontrada. Limpe esses campos para usar a CPU.');
    const chosen=resources.chooseDevice(candidates);
    return done(chosen);
  }

  // Considera parados os processos do launcher e só propõe principal que o -fit põe inteiro na GPU.
  async function trio({models,profiles={},deciderOrder=[],context=review.DEFAULTS.context,pids=[],architecture}: any) {
    const now=await snapshot(pids),measured=resources.withoutProcesses(now,pids);
    if(!measured||measured.available===null)throw Error('Não foi possível medir a memória livre. Pare os modelos em execução e tente de novo.');
    const mains: any[]=[],reviewers: any[]=[],deciders: any[]=[];
    for(const model of models.filter((m: any)=>(m.engine||'llamacpp')==='llamacpp'&&!m.decision)) {
      const profile=profiles[model.path]||NO_PROFILE,base={path:model.path,name:model.name,size:model.size||0,architecture:architecture(model)};
      const layers=String(profile.gpuLayers||'');
      // Distribuição manual desliga o -fit: com contexto automático o servidor usaria o contexto de treino inteiro.
      const manualAuto=params.manualPlacement(profile)&&!profile.context;
      if(!manualAuto&&(!layers||layers==='auto'||layers==='all')) {
        const typed=params.typedPlacement(profile);
        const args=[...fixedArgs(profile),'-c',String(profile.context||NO_PROFILE.context),'-ngl',typed.ngl??'999',...(typed.cmoe&&profile.cpuMoeAll!=='on'?['-cmoe']:[]),'-fit','off'];
        const needed=await need(model,args,measured,{env:params.llamaEnv(profile)});
        const margin=profile.fitTarget?Number(profile.fitTarget):resources.DEFAULT_FIT_TARGET;
        const whole=!needed.unknown&&Object.entries(needed.vram).every(([name,value])=>(value as number)<=measured.devices.find((d: any)=>d.name===name).budget-margin);
        if(whole) {
          // Contexto automático cresce até o orçamento do -fit: reserva esse teto.
          if(!profile.context)for(const name of Object.keys(needed.vram))needed.vram[name]=measured.devices.find((d: any)=>d.name===name).budget-margin;
          const vision=params.visionMode(model,profile),projector=vision==='off'?0:sizeMiB(model.projector),first=Object.keys(needed.vram)[0];
          if(first&&vision==='gpu')needed.vram[first]+=projector;else needed.ram+=projector;
          mains.push({...base,need:needed});
        }
      }
      for(const option of await reviewerOptions(model,{device:'',context,fit:'off',cpuMoe:'',moeCacheMib:''},profile,measured))if(!option.need.unknown)reviewers.push({...base,...option});
    }
    const decisionModels=models.filter((m: any)=>m.decision).sort((a: any,b: any)=>{
      const rank=(m: any)=>{const at=deciderOrder.indexOf(m.path);return at<0?deciderOrder.length:at;};
      return rank(a)-rank(b)||a.size-b.size;
    });
    // O decisor fica fora da placa do principal: CPU se for muito pequeno; senão GPU integrada, se houver, ou CPU.
    const shared=measured.devices.find((d: any)=>d.kind==='shared')?.name||'cpu';
    for(const [rank,model] of decisionModels.entries()) {
      const small=decisions.runsWellOnCpu(model),deciderDevice=small?'cpu':shared;
      const needed=await need(model,[...decisions.memoryArgs({...decisions.DEFAULTS,device:deciderDevice}),'-fit','off'],measured,{vision:'gpu'});
      if(!needed.unknown)deciders.push({path:model.path,name:model.name,device:deciderDevice,small,rank,need:needed});
    }
    const best=resources.suggestTrio({mains,reviewers,deciders,snapshot:measured});
    if(!best)return null;
    // O decisor salvo tem preferência: se não for pequeno, o muito pequeno que cabe no mesmo trio vai como opção.
    let cpuDecider: any=null;
    if(!best.decider?.small)for(const option of deciders.filter(d=>d.small)) {
      const result=resources.assess([best.main.need,best.reviewer.need,option.need],measured);
      if(result.level!=='ok'&&result.level!=='tight')continue;
      cpuDecider={path:option.path,name:option.name,device:option.device,small:true,context:decisions.DEFAULTS.context,result};
      break;
    }
    return {cpuDecider,main:{path:best.main.path,name:best.main.name},
      reviewer:{path:best.reviewer.path,name:best.reviewer.name,device:best.reviewer.device,context},
      decider:best.decider?{path:best.decider.path,name:best.decider.name,device:best.decider.device,small:best.decider.small,context:decisions.DEFAULTS.context}:null,
      result:best.result,running:pids.length>0};
  }

  // Assistente: modelo pequeno sempre na CPU, contexto 8192.
  async function assistant(model: any,measured: any,signal?: AbortSignal) {
    return resources.assess([await need(model,['-c','8192','-ngl','0','-fit','off'],measured,{signal})],measured);
  }
  return {snapshot,main,decider,reviewer,trio,assistant};
}

module.exports={createPlanner,NO_PROFILE};
