'use strict';
// Avisos sobre o que está rodando: threads somadas acima dos núcleos e motor ainda aquecendo.

// O registro do llama.cpp diz quantas threads usa e quanto do modelo ficou na CPU. Um modelo inteiro na GPU quase não
// usa a CPU: não entra na soma.
// O llama.cpp recente não escreve mais essa divisão: aí vale splitsToCpu, calculado pelos ajustes.
function cpuThreads(log: string,fallback=true): number {
  const text=String(log||''),last=(re: RegExp)=>{let found: RegExpMatchArray|null=null;for(const m of text.matchAll(re))found=m;return found;};
  const threads=Number(last(/\bn_threads\s*=\s*(\d+)/g)?.[1]||0);if(!threads)return 0;
  const layers=last(/offloaded (\d+)\/(\d+) layers to GPU/g);
  let onCpu=0;for(const m of text.matchAll(/\b(?:CPU\w*|\w+_Host)\s+model buffer size\s*=\s*([\d.]+)\s*MiB/g))onCpu+=Number(m[1])||0;
  if(!layers&&!onCpu)return fallback?threads:0;
  return layers&&Number(layers[1])<Number(layers[2])||onCpu>1024?threads:0;
}
// devices: placas que o motor lista ([] = só CPU; null = não deu para saber).
function splitsToCpu({devices,device='',cpuMoe='',moeCacheMib='',gpuLayers='',modelBytes=0}: any): boolean {
  if(device==='cpu'||devices&&!devices.length||String(gpuLayers)==='0'||Number(cpuMoe)>0||Number(moeCacheMib)>0)return true;
  const names=String(device).split(',').filter(Boolean),used=(devices||[]).filter((d: any)=>!names.length||names.includes(d.name));
  return used.length>0&&modelBytes>used.reduce((sum: number,d: any)=>sum+(d.totalMiB||0),0)*1048576*0.95;
}
// Memória que o llama.cpp reservou, por dispositivo, em MiB ("host" é a RAM). Vazio quando o registro não traz a conta.
function buffersMib(log: string): Record<string,number> {
  const out: Record<string,number>={};
  for(const m of String(log||'').matchAll(/\b(\w+)\s+(?:model|KV|RS|compute|output)\s+buffer size\s*=\s*([\d.]+)\s*MiB/g)){const name=/^CPU|_Host$/.test(m[1])?'host':m[1];out[name]=(out[name]||0)+Number(m[2]);}
  return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,Math.round(v)]));
}
function threadsHint(roles: {label: string; threads: number}[],cores: number): string {
  const busy=roles.filter(r=>r.threads>0),sum=busy.reduce((n,r)=>n+r.threads,0);
  if(busy.length<2||!(cores>0)||sum<=cores)return '';
  return `${busy.map(r=>`${r.label} ${r.threads}`).join(' + ')} = ${sum} threads de CPU para ${cores} núcleos lógicos: um modelo atrasa o outro. Reduza as Threads nos ajustes de cada um (por exemplo, ${Math.max(1,Math.floor(cores/busy.length))}).`;
}

// Strata/PolyStrata: com o disco frio, as primeiras respostas saem muito mais devagar (Mistral 5 Nano: 3,9 tok/s na
// primeira e 48,8 depois de três). Só as seguintes valem como medida.
const WARMUP=3;
function strataSpeeds(text: string): number[] {
  return [...String(text).matchAll(/\bdone: (\d+) tokens in [\d.]+ s \(([\d.]+) tok\/s\)/g)].filter(m=>Number(m[1])>=16&&Number(m[2])>0).map(m=>Number(m[2]));
}
function strataMeter(onSpeed: (tps: number)=>void,onWarm: ()=>void=()=>{}) {
  let tail='',seen=0;
  return {remaining:()=>Math.max(0,WARMUP-seen),feed(chunk: string) {
    const text=tail+chunk,cut=text.lastIndexOf('\n');if(cut<0){tail=text.slice(-2000);return;}
    tail=text.slice(cut+1).slice(-2000);
    for(const tps of strataSpeeds(text.slice(0,cut))){seen++;if(seen===WARMUP)onWarm();if(seen>WARMUP)onSpeed(tps);}
  }};
}
const warmupHint=(remaining: number)=>remaining>0?'Motor aquecendo: as primeiras respostas saem bem mais devagar enquanto o modelo vem do disco. A velocidade medida agora não entra na combinação.':'';
// PolyStrata mantém uma cópia do modelo na RAM; quando ele não cabe, desligar a cópia ajudou (RTX 2070, 32 GB: 5 → 48,5 tok/s).
function mirrorHint(modelBytes: number,ramBytes: number,env: any): string {
  if(!(modelBytes>0)||!(ramBytes>0)||modelBytes<ramBytes*0.8||env?.STRATA_POLY_MIRROR!==undefined)return '';
  return `Modelo de ${(modelBytes/1024**3).toFixed(0)} GB para ${(ramBytes/1024**3).toFixed(0)} GB de RAM: se ficar lento, teste STRATA_POLY_MIRROR=0 em Configurações › Variáveis de ambiente.`;
}
module.exports={splitsToCpu,buffersMib,WARMUP,cpuThreads,threadsHint,strataSpeeds,strataMeter,warmupHint,mirrorHint};
