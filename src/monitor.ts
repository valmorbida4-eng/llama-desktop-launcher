'use strict';
// Monitor de conexões e recursos. Lê, numa só chamada ao PowerShell, a memória das placas (dedicada e
// compartilhada), a RAM, a CPU, os processos llama-server e as conexões TCP aos servidores do launcher.
// Os slots vêm do /slots de cada llama-server. Só os processos iniciados pelo launcher podem ser encerrados.
const http=require('node:http');
const os=require('node:os');
const {execFile}=require('node:child_process');
const params=require('./params');

const MIB=1024**2;
const MAX_IDS=64;

interface Conn {pid: number; localPort: number; remoteAddress: string; remotePort: number; since: string|null}
interface Proc {pid: number; name: string; workingSet: number; cpuSeconds: number; started: string|null; path: string; gpu: number|null; gpuShared: number|null}
interface Adapter {luid: string; name: string; total: number; dedicated: number; shared: number}

const intList=(values: unknown[])=>values.map(Number).filter(v=>Number.isSafeInteger(v)&&v>0&&v<65536*65536).slice(0,MAX_IDS);

// Só inteiros entram no script. As classes CIM têm o mesmo nome em qualquer idioma do Windows.
function monitorScript(ports: number[]) {
  const list=intList(ports).filter(p=>p<65536).join(',');
  return [
    "$ErrorActionPreference='SilentlyContinue'",
    "$d=@(Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\DirectX' | ForEach-Object { $p=Get-ItemProperty $_.PSPath; if($p.AdapterLuid){ [pscustomobject]@{luid=('{0:X16}' -f [int64]$p.AdapterLuid);name=$p.Description;total=[double]$p.DedicatedVideoMemory} } })",
    "$u=@(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory | ForEach-Object { [pscustomobject]@{name=$_.Name;dedicated=[double]$_.DedicatedUsage;shared=[double]$_.SharedUsage} })",
    "$pr=@(Get-Process -Name 'llama-server' | ForEach-Object { [pscustomobject]@{id=$_.Id;name=$_.ProcessName;workingSet=[double]$_.WorkingSet64;cpu=[double]$_.CPU;started=$(if($_.StartTime){$_.StartTime.ToString('o')}else{$null});path=$_.Path} })",
    "$g=@(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory | Where-Object { $_.Name -match '^pid_(\\d+)_' -and ($pr.id -contains [int]$Matches[1]) } | ForEach-Object { [pscustomobject]@{name=$_.Name;dedicated=[double]$_.DedicatedUsage;shared=[double]$_.SharedUsage} })",
    `$ports=@(${list})`,
    "$c=@();if($ports.Count){$c=@(Get-NetTCPConnection -State Established | Where-Object { $ports -contains $_.LocalPort } | ForEach-Object { [pscustomobject]@{pid=$_.OwningProcess;localPort=$_.LocalPort;remoteAddress=$_.RemoteAddress;remotePort=$_.RemotePort;since=$(if($_.CreationTime){$_.CreationTime.ToString('o')}else{$null})} })}",
    "$os=Get-CimInstance Win32_OperatingSystem",
    "$cpu=(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average",
    "[pscustomobject]@{totalKiB=$os.TotalVisibleMemorySize;freeKiB=$os.FreePhysicalMemory;cpu=$cpu;adapters=$d;adapterUsage=$u;processes=$pr;processUsage=$g;connections=$c} | ConvertTo-Json -Compress -Depth 4",
  ].join(';');
}

const list=(v: any)=>Array.isArray(v)?v:v?[v]:[];
const luidOf=(name: string)=>{const m=/luid_0x([0-9a-f]{8})_0x([0-9a-f]{8})/i.exec(String(name));return m?(m[1]+m[2]).toUpperCase():null;};

function parseMonitor(text: string) {
  let data: any;try{data=JSON.parse(text);}catch{return null;}
  if(!data||typeof data!=='object')return null;
  const usage=new Map<string,{dedicated: number; shared: number}>();
  for(const item of list(data.adapterUsage)){
    const id=luidOf(item.name);if(!id)continue;
    const prev=usage.get(id)||{dedicated:0,shared:0};
    usage.set(id,{dedicated:prev.dedicated+Number(item.dedicated||0)/MIB,shared:prev.shared+Number(item.shared||0)/MIB});
  }
  const adapters: Adapter[]=list(data.adapters).filter((a: any)=>usage.has(String(a.luid)))
    .map((a: any)=>({luid:String(a.luid),name:String(a.name||''),total:Number(a.total||0)/MIB,...usage.get(String(a.luid)) as any}));
  const perPid=new Map<number,{gpu: number; gpuShared: number}>();
  for(const item of list(data.processUsage)){
    const pid=Number(/^pid_(\d+)_/.exec(String(item.name))?.[1]);if(!pid)continue;
    const prev=perPid.get(pid)||{gpu:0,gpuShared:0};
    perPid.set(pid,{gpu:prev.gpu+Number(item.dedicated||0)/MIB,gpuShared:prev.gpuShared+Number(item.shared||0)/MIB});
  }
  const processes: Proc[]=list(data.processes).map((p: any)=>({pid:Number(p.id),name:String(p.name||''),workingSet:Number(p.workingSet||0)/MIB,
    cpuSeconds:Number(p.cpu||0),started:p.started?String(p.started):null,path:String(p.path||''),...(perPid.get(Number(p.id))||{gpu:null,gpuShared:null})}));
  const connections: Conn[]=list(data.connections).map((c: any)=>({pid:Number(c.pid),localPort:Number(c.localPort),
    remoteAddress:String(c.remoteAddress||''),remotePort:Number(c.remotePort),since:c.since?String(c.since):null}));
  const total=Number(data.totalKiB)/1024,free=Number(data.freeKiB)/1024;
  return {ram:total>0?{total,used:Math.max(0,total-free)}:null,cpu:Number.isFinite(Number(data.cpu))&&data.cpu!==null?Number(data.cpu):null,
    adapters,processes,connections};
}

// Fora do Windows: só RAM e CPU pelo Node; sem conexões nem VRAM.
function basicSample(previousCpu: any=null) {
  const cpus=os.cpus().map((c: any)=>c.times);
  const sum=(t: any)=>t.user+t.nice+t.sys+t.idle+t.irq;
  const now={total:cpus.reduce((a: number,t: any)=>a+sum(t),0),idle:cpus.reduce((a: number,t: any)=>a+t.idle,0)};
  const cpu=previousCpu&&now.total>previousCpu.total?Math.round(100*(1-(now.idle-previousCpu.idle)/(now.total-previousCpu.total))):null;
  return {sample:{ram:{total:os.totalmem()/MIB,used:(os.totalmem()-os.freemem())/MIB},cpu,adapters:[],processes:[],connections:[]},cpuTimes:now};
}

// /slots do llama-server. A velocidade é a diferença de tokens gerados entre duas leituras do mesmo pedido.
function summarizeSlots(slots: any,previous: Map<string,{task: number; decoded: number; at: number}>,role: string,at: number) {
  return list(slots).map((s: any)=>{
    const id=Number(s.id),task=Number(s.id_task??s.task_id??-1),busy=s.is_processing===true||s.state===1;
    const decoded=Number(s.next_token?.[0]?.n_decoded??s.n_decoded??0);
    const key=`${role}:${id}`,prev=previous.get(key);
    let speed: number|null=null;
    if(busy&&prev&&prev.task===task&&at>prev.at&&decoded>=prev.decoded)speed=(decoded-prev.decoded)/((at-prev.at)/1000);
    if(busy)previous.set(key,{task,decoded,at});else previous.delete(key);
    return {role,id,busy,task:task>=0?task:null,decoded,context:Number(s.n_ctx||0)||null,speed:speed===null?null:Math.round(speed*10)/10};
  });
}

function fetchSlots(host: string,port: number,key: string|null,timeout=2000): Promise<any> {
  return new Promise(resolve=>{
    const req=http.get({hostname:host,port,path:'/slots',headers:key?{Authorization:`Bearer ${key}`}:{},timeout},(res: any)=>{
      let body='';res.setEncoding('utf8');res.on('data',(c: string)=>{if(body.length<1e6)body+=c;});
      res.on('end',()=>{if(res.statusCode!==200){resolve({error:res.statusCode===501?'O /slots está desligado neste servidor (--no-slots).':`/slots respondeu ${res.statusCode}.`});return;}
        try{resolve({slots:JSON.parse(body)});}catch{resolve({error:'Resposta inválida do /slots.'});}});
    });
    // noAnswer: nada voltou (servidor travado ou fora do ar); outros erros (como o /slots desligado) não contam como travado.
    req.on('timeout',()=>req.destroy(Error('timeout')));req.on('error',()=>resolve({error:'Sem resposta do /slots.',noAnswer:true}));
  });
}

// "erase" apaga o cache do slot. Com um pedido em andamento o llama-server só o executa depois que o pedido termina;
// para interromper já, derrube a conexão (quando passa por um proxy do launcher) ou encerre o processo.
function eraseSlot(host: string,port: number,key: string|null,id: number,timeout=5000): Promise<{ok: boolean; status: number; text: string}> {
  if(!Number.isSafeInteger(id)||id<0||id>255)return Promise.reject(Error('Slot inválido.'));
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:host,port,method:'POST',path:`/slots/${id}?action=erase`,headers:{'content-type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},timeout},(res: any)=>{
      let body='';res.setEncoding('utf8');res.on('data',(c: string)=>{if(body.length<1e5)body+=c;});
      res.on('end',()=>resolve({ok:res.statusCode===200,status:res.statusCode,text:body.slice(0,500)}));
    });
    req.on('timeout',()=>req.destroy(Error('Tempo esgotado.')));req.on('error',reject);req.end('{}');
  });
}

// Registro dos sockets que passam por servidores do próprio launcher (API de controle e proxies de rede).
function createSocketTracker(now: ()=>number=Date.now) {
  let next=1;const sockets=new Map<number,{socket: any; kind: string; since: number}>();
  return {
    watch(server: any,kind: string){
      if(!server||server.__monitorWatched)return;server.__monitorWatched=true;
      server.on('connection',(socket: any)=>{const id=next++;sockets.set(id,{socket,kind,since:now()});socket.once('close',()=>sockets.delete(id));});
    },
    list(){return [...sockets.entries()].map(([id,s])=>({id,kind:s.kind,remoteAddress:String(s.socket.remoteAddress||'').replace(/^::ffff:/,''),remotePort:Number(s.socket.remotePort||0),localPort:Number(s.socket.localPort||0),since:new Date(s.since).toISOString()}));},
    drop(id: number){const s=sockets.get(Number(id));if(!s)return false;s.socket.destroy();sockets.delete(Number(id));return true;},
    size(){return sockets.size;},
  };
}

// ---- Vigia do revisor e do decisor locais ----
// Uma GPU integrada também desenha a tela: se ela travar no cálculo, o PC inteiro congela e nada mais roda, nem o
// launcher. Por isso o vigia age antes: com pouca RAM livre (ou pouca memória compartilhada na integrada) para
// primeiro o revisor e, se não bastar, o decisor; e para os papéis que estão na integrada quando o Windows registra
// reinício do driver de vídeo (evento 4101), quando um pedido passa do tempo limite ou quando o servidor para de responder.
type GuardRole='reviewer'|'decider';
const GUARD_ORDER: GuardRole[]=['reviewer','decider'];
const GUARD_DEFAULTS=Object.freeze({intervalSec:5,countersEverySec:15,minRamFreeMb:1536,minGpuSharedFreeMb:1024,
  reviewerTimeoutSec:600,deciderTimeoutSec:120,unresponsiveSec:45,cooldownSec:10});
const GUARD_LIMITS: Record<keyof typeof GUARD_DEFAULTS,[number,number]>={intervalSec:[2,60],countersEverySec:[5,300],minRamFreeMb:[0,65536],
  minGpuSharedFreeMb:[0,65536],reviewerTimeoutSec:[10,86400],deciderTimeoutSec:[5,86400],unresponsiveSec:[10,3600],cooldownSec:[0,600]};
// Valores do arquivo de configuração (chave "guard"); o que faltar ou vier fora da faixa fica no padrão. enabled:false desliga.
function guardConfig(raw: any={}) {
  const out: any={enabled:raw?.enabled!==false};
  for(const [key,fallback] of Object.entries(GUARD_DEFAULTS)){
    const value=Number(raw?.[key]),[min,max]=GUARD_LIMITS[key as keyof typeof GUARD_DEFAULTS];
    out[key]=raw?.[key]!==undefined&&raw?.[key]!==''&&Number.isFinite(value)&&value>=min&&value<=max?value:fallback;
  }
  return out as typeof GUARD_DEFAULTS&{enabled: boolean};
}

// Leitura leve para o vigia: memória das placas (o uso compartilhado por adaptador) e quantos eventos 4101 do driver de
// vídeo (fonte Display) o log System registrou desde "sinceMs". Só um inteiro entra no script.
function guardScript(sinceMs: number) {
  const since=Number.isSafeInteger(sinceMs)&&sinceMs>0?sinceMs:Date.now();
  return [
    "$ErrorActionPreference='SilentlyContinue'",
    "$d=@(Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\DirectX' | ForEach-Object { $p=Get-ItemProperty $_.PSPath; if($p.AdapterLuid){ [pscustomobject]@{luid=('{0:X16}' -f [int64]$p.AdapterLuid);name=$p.Description;total=[double]$p.DedicatedVideoMemory} } })",
    "$u=@(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory | ForEach-Object { [pscustomobject]@{name=$_.Name;shared=[double]$_.SharedUsage} })",
    `$e=@(Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Display';Id=4101;StartTime=[DateTimeOffset]::FromUnixTimeMilliseconds(${since}).LocalDateTime} -MaxEvents 50).Count`,
    "$t=(Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize",
    "[pscustomobject]@{totalKiB=$t;adapters=$d;adapterUsage=$u;driverResets=$e} | ConvertTo-Json -Compress -Depth 4",
  ].join(';');
}
// Integrada no Windows: pelo nome (mesma regra do --list-devices) ou pela memória dedicada pequena (a reserva da BIOS).
function integratedAdapter(a: {name: string; total: number}) {
  if(/Microsoft Basic/i.test(a.name))return false;
  return params.isIntegratedGpu('',a.name)||(a.total>0&&a.total<2048);
}
// O Windows dá a cada placa até metade da RAM como memória compartilhada; o que resta na integrada mais apertada.
function parseGuard(text: string) {
  let data: any;try{data=JSON.parse(text);}catch{return null;}
  if(!data||typeof data!=='object')return null;
  const shared=new Map<string,number>();
  for(const item of list(data.adapterUsage)){const id=luidOf(item.name);if(id)shared.set(id,(shared.get(id)||0)+Number(item.shared||0)/MIB);}
  const totalMb=Number(data.totalKiB)/1024;
  const adapters=list(data.adapters).filter((a: any)=>shared.has(String(a.luid)))
    .map((a: any)=>({luid:String(a.luid),name:String(a.name||''),total:Number(a.total||0)/MIB,shared:shared.get(String(a.luid)) as number}))
    .map((a: any)=>({...a,integrated:integratedAdapter(a)}));
  const free=adapters.filter((a: any)=>a.integrated).map((a: any)=>totalMb/2-a.shared);
  return {adapters,gpuSharedFreeMb:totalMb>0&&free.length?Math.max(0,Math.min(...free)):null,driverResets:Math.max(0,Math.trunc(Number(data.driverResets)||0))};
}

// Estado dos slots para o vigia: quem está ocupado e com qual pedido.
function slotStates(slots: any) {
  return list(slots).map((s: any)=>({id:Number(s.id),busy:s.is_processing===true||s.state===1,task:Number(s.id_task??s.task_id??-1)}));
}

interface GuardInput {at: number; ramFreeMb: number|null; gpuSharedFreeMb: number|null; driverResets: number;
  roles: {role: GuardRole; integrated: boolean; slots?: {id: number; busy: boolean; task: number}[]|null}[]}
interface GuardMemory {busy: Record<string,{task: number; since: number}>; silentSince: Partial<Record<GuardRole,number>>; lastStopAt: number|null}
interface GuardStop {role: GuardRole; kind: 'driver'|'timeout'|'hang'|'ram'|'gpu'; reason: string}
function guardMemory(): GuardMemory {return {busy:{},silentSince:{},lastStopAt:null};}
const gbText=(mb: number)=>`${(Math.max(0,mb)/1024).toFixed(1).replace('.',',')} GB`;

// Decide o que parar nesta leitura. slots: lista lida do /slots; null = o servidor não respondeu; ausente = não consultado.
function guardCheck(input: GuardInput,memory: GuardMemory,config: any=GUARD_DEFAULTS): {stops: GuardStop[]; memory: GuardMemory} {
  const cfg={...GUARD_DEFAULTS,...config},at=input.at;
  const next: GuardMemory={busy:{},silentSince:{},lastStopAt:memory?.lastStopAt??null};
  const roles=GUARD_ORDER.map(role=>input.roles.find(r=>r.role===role)).filter(Boolean) as GuardInput['roles'];
  const stops: GuardStop[]=[];
  const stop=(role: GuardRole,kind: GuardStop['kind'],reason: string)=>{if(!stops.some(s=>s.role===role))stops.push({role,kind,reason});};
  if(input.driverResets>0)for(const r of roles.filter(r=>r.integrated))
    stop(r.role,'driver','o Windows registrou um reinício do driver de vídeo (evento 4101) com ele na GPU integrada');
  for(const r of roles.filter(r=>r.integrated)){
    if(r.slots===null){
      const since=memory?.silentSince?.[r.role]??at;next.silentSince[r.role]=since;
      if(at-since>=cfg.unresponsiveSec*1000)stop(r.role,'hang',`o servidor na GPU integrada não responde há ${Math.round((at-since)/1000)} s`);
      continue;
    }
    const limit=(r.role==='reviewer'?cfg.reviewerTimeoutSec:cfg.deciderTimeoutSec)*1000;
    for(const s of r.slots||[]){
      if(!s.busy)continue;
      const key=`${r.role}:${s.id}`,prev=memory?.busy?.[key];
      const since=prev&&prev.task===s.task?prev.since:at;next.busy[key]={task:s.task,since};
      if(at-since>=limit)stop(r.role,'timeout',`um pedido passou de ${Math.round(limit/1000)} s na GPU integrada`);
    }
  }
  // Falta de memória: um papel por vez, com uma pausa para a memória do anterior voltar.
  const cooled=next.lastStopAt===null||at-next.lastStopAt>=cfg.cooldownSec*1000;
  if(cooled&&!stops.length){
    const ramLow=input.ramFreeMb!==null&&input.ramFreeMb<cfg.minRamFreeMb;
    const gpuLow=input.gpuSharedFreeMb!==null&&input.gpuSharedFreeMb<cfg.minGpuSharedFreeMb;
    const pick=ramLow?roles[0]:gpuLow?roles.find(r=>r.integrated):undefined;
    if(pick&&ramLow)stop(pick.role,'ram',`RAM livre em ${gbText(input.ramFreeMb as number)}, abaixo do limite de ${gbText(cfg.minRamFreeMb)}`);
    else if(pick)stop(pick.role,'gpu',`memória compartilhada da GPU integrada com ${gbText(input.gpuSharedFreeMb as number)} livres, abaixo do limite de ${gbText(cfg.minGpuSharedFreeMb)}`);
  }
  if(stops.length){
    next.lastStopAt=at;
    for(const s of stops){delete next.silentSince[s.role];for(const key of Object.keys(next.busy))if(key.startsWith(`${s.role}:`))delete next.busy[key];}
  }
  return {stops,memory:next};
}

function runScript(script: string,timeout=20000): Promise<string|null> {
  return new Promise(resolve=>{
    execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout,maxBuffer:4*MIB},(error: any,stdout: string)=>resolve(error?null:stdout));
  });
}

module.exports={monitorScript,parseMonitor,basicSample,summarizeSlots,fetchSlots,eraseSlot,createSocketTracker,runScript,
  GUARD_DEFAULTS,guardConfig,guardScript,parseGuard,slotStates,guardMemory,guardCheck};
