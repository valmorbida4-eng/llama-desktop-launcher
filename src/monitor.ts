'use strict';
// Monitor de conexões e recursos. Lê, numa só chamada ao PowerShell, a memória das placas (dedicada e
// compartilhada), a RAM, a CPU, os processos llama-server e as conexões TCP aos servidores do launcher.
// Os slots vêm do /slots de cada llama-server. Só os processos iniciados pelo launcher podem ser encerrados.
const http=require('node:http');
const os=require('node:os');
const hostMemory=require('./host_memory');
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
  return {sample:{ram:{total:hostMemory.total()/MIB,used:(hostMemory.total()-hostMemory.available())/MIB},cpu,adapters:[],processes:[],connections:[]},cpuTimes:now};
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

// ---- Vigia dos modelos locais (principal, revisor e decisor) ----
// Uma GPU integrada também desenha a tela: se ela travar no cálculo, o PC inteiro congela e nada mais roda, nem o
// launcher. Uma dedicada sem VRAM, quente demais ou com o driver reiniciando derruba o que está nela, e sem RAM ou sem
// memória comprometida o Windows começa a negar memória a qualquer programa. Por isso o vigia age antes: com um recurso
// no limite, para primeiro o revisor, depois o decisor e, só se continuar crítico, o principal. Na GPU integrada também
// para o revisor e o decisor quando o driver de vídeo reinicia (evento 4101), quando um pedido passa do tempo limite ou
// quando o servidor para de responder; fora dela, esses casos só geram aviso.
type GuardRole='chat'|'reviewer'|'decider';
type GuardPlace='integrated'|'dedicated'|'cpu';
const AUX_ORDER: GuardRole[]=['reviewer','decider'];
const GUARD_LABELS: Record<GuardRole,string>={chat:'Principal',reviewer:'Revisor',decider:'Decisor'};
// Limite 0 desliga aquela checagem.
const GUARD_DEFAULTS=Object.freeze({intervalSec:5,countersEverySec:15,minRamFreeMb:1536,minCommitFreeMb:2048,minGpuSharedFreeMb:1024,
  minVramFreeMb:256,maxGpuTempC:90,warnGpuTempC:85,chatTimeoutSec:1800,reviewerTimeoutSec:600,deciderTimeoutSec:120,
  unresponsiveSec:45,cooldownSec:10,warnEverySec:300});
type GuardNumbers=typeof GUARD_DEFAULTS;
const GUARD_LIMITS: Record<keyof GuardNumbers,[number,number]>={intervalSec:[2,60],countersEverySec:[5,300],minRamFreeMb:[0,262144],
  minCommitFreeMb:[0,262144],minGpuSharedFreeMb:[0,262144],minVramFreeMb:[0,262144],maxGpuTempC:[0,120],warnGpuTempC:[0,120],
  chatTimeoutSec:[0,86400],reviewerTimeoutSec:[0,86400],deciderTimeoutSec:[0,86400],unresponsiveSec:[10,3600],cooldownSec:[0,600],warnEverySec:[10,86400]};
const GUARD_TEXT: Partial<Record<keyof GuardNumbers,string>>={minRamFreeMb:'RAM livre mínima',minCommitFreeMb:'Memória comprometida livre mínima',
  minGpuSharedFreeMb:'Memória compartilhada livre mínima',minVramFreeMb:'VRAM livre mínima',maxGpuTempC:'Temperatura máxima da GPU',
  warnGpuTempC:'Temperatura de aviso da GPU',chatTimeoutSec:'Tempo limite do pedido no principal',reviewerTimeoutSec:'Tempo limite do pedido no revisor',
  deciderTimeoutSec:'Tempo limite do pedido no decisor'};
type GuardConfig=GuardNumbers&{enabled: boolean; stopMain: boolean};
// Leitura do settings.json (chave "guard"): o que faltar ou vier fora da faixa fica no padrão. Ligado por padrão.
function guardConfig(raw: any={}): GuardConfig {
  const out: any={enabled:raw?.enabled!==false,stopMain:raw?.stopMain!==false};
  for(const [key,fallback] of Object.entries(GUARD_DEFAULTS)){
    const value=Number(raw?.[key]),[min,max]=GUARD_LIMITS[key as keyof GuardNumbers];
    out[key]=raw?.[key]!==undefined&&raw?.[key]!==null&&raw?.[key]!==''&&Number.isFinite(value)&&value>=min&&value<=max?value:fallback;
  }
  return out;
}
// Gravação pela tela: valor fora da faixa é erro, para a pessoa saber que não foi salvo.
function validateGuard(value: any,current: any={}): GuardConfig {
  if(!value||typeof value!=='object')throw Error('Ajustes do vigia inválidos.');
  const base=guardConfig(current),out: any={...base};
  for(const flag of ['enabled','stopMain']){if(value[flag]===undefined)continue;if(typeof value[flag]!=='boolean')throw Error('Ajustes do vigia inválidos.');out[flag]=value[flag];}
  for(const key of Object.keys(GUARD_DEFAULTS) as (keyof GuardNumbers)[]){
    if(value[key]===undefined)continue;
    const n=Number(value[key]),[min,max]=GUARD_LIMITS[key];
    if(value[key]===''||!Number.isFinite(n)||n<min||n>max)throw Error(`${GUARD_TEXT[key]||key} deve ficar entre ${min} e ${max}.`);
    out[key]=Math.round(n);
  }
  return out;
}

// Leitura do Windows para o vigia: memória das placas (dedicada e compartilhada por adaptador), memória comprometida e
// os eventos 4101 do driver de vídeo (fonte Display) desde "sinceMs". Só um inteiro entra no script.
function guardScript(sinceMs: number) {
  const since=Number.isSafeInteger(sinceMs)&&sinceMs>0?sinceMs:Date.now();
  return [
    "$ErrorActionPreference='SilentlyContinue'",
    "$d=@(Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\DirectX' | ForEach-Object { $p=Get-ItemProperty $_.PSPath; if($p.AdapterLuid){ [pscustomobject]@{luid=('{0:X16}' -f [int64]$p.AdapterLuid);name=$p.Description;total=[double]$p.DedicatedVideoMemory} } })",
    "$u=@(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory | ForEach-Object { [pscustomobject]@{name=$_.Name;dedicated=[double]$_.DedicatedUsage;shared=[double]$_.SharedUsage} })",
    `$e=@(Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Display';Id=4101;StartTime=[DateTimeOffset]::FromUnixTimeMilliseconds(${since}).LocalDateTime} -MaxEvents 50)`,
    "$dr=@($e | ForEach-Object { if($_.Message -match '\\b(nvlddmkm|amdkmdag|amdwddmg|igdkmd\\w*|igfx\\w*)\\b'){ $Matches[1] } })",
    "$os=Get-CimInstance Win32_OperatingSystem",
    "[pscustomobject]@{totalKiB=$os.TotalVisibleMemorySize;commitTotalKiB=$os.TotalVirtualMemorySize;commitFreeKiB=$os.FreeVirtualMemory;adapters=$d;adapterUsage=$u;driverResets=$e.Count;drivers=$dr} | ConvertTo-Json -Compress -Depth 4",
  ].join(';');
}
// Integrada no Windows: pelo nome (mesma regra do --list-devices) ou pela memória dedicada pequena (a reserva da BIOS).
function integratedAdapter(a: {name: string; total: number}) {
  if(/Microsoft Basic/i.test(a.name))return false;
  return params.isIntegratedGpu('',a.name)||(a.total>0&&a.total<2048);
}
interface DedicatedGpu {name: string; source: 'windows'|'nvidia-smi'; vramTotalMb: number|null; vramFreeMb: number|null; tempC: number|null; throttle: string[]}
// O Windows dá a cada placa até metade da RAM como memória compartilhada; vale o que resta na integrada mais apertada.
function parseGuard(text: string) {
  let data: any;try{data=JSON.parse(text);}catch{return null;}
  if(!data||typeof data!=='object')return null;
  const usage=new Map<string,{dedicated: number; shared: number}>();
  for(const item of list(data.adapterUsage)){
    const id=luidOf(item.name);if(!id)continue;
    const prev=usage.get(id)||{dedicated:0,shared:0};
    usage.set(id,{dedicated:prev.dedicated+Number(item.dedicated||0)/MIB,shared:prev.shared+Number(item.shared||0)/MIB});
  }
  const totalMb=Number(data.totalKiB)/1024;
  const adapters=list(data.adapters).filter((a: any)=>usage.has(String(a.luid)))
    .map((a: any)=>({luid:String(a.luid),name:String(a.name||''),total:Number(a.total||0)/MIB,...usage.get(String(a.luid)) as {dedicated: number; shared: number}}))
    .map((a: any)=>({...a,integrated:integratedAdapter(a)}));
  const free=adapters.filter((a: any)=>a.integrated).map((a: any)=>totalMb/2-a.shared);
  const dedicated: DedicatedGpu[]=adapters.filter((a: any)=>!a.integrated&&a.total>0)
    .map((a: any)=>({name:a.name,source:'windows',vramTotalMb:a.total,vramFreeMb:Math.max(0,a.total-a.dedicated),tempC:null,throttle:[]}));
  const commitTotal=Number(data.commitTotalKiB)/1024,commitFree=Number(data.commitFreeKiB)/1024;
  return {adapters,dedicated,gpuSharedFreeMb:totalMb>0&&free.length?Math.max(0,Math.min(...free)):null,
    commitFreeMb:commitTotal>0&&Number.isFinite(commitFree)?commitFree:null,commitTotalMb:commitTotal>0?commitTotal:null,
    driverResets:Math.max(0,Math.trunc(Number(data.driverResets)||0)),drivers:[...new Set(list(data.drivers).map(String))]};
}

// nvidia-smi: VRAM, temperatura e o motivo de o relógio estar baixo. O campo se chama clocks_event_reasons nos drivers novos
// e clocks_throttle_reasons nos antigos; um nome desconhecido faz a consulta inteira falhar, então tenta os dois.
const NVIDIA_FIELDS=['clocks_event_reasons.active','clocks_throttle_reasons.active'];
const nvidiaArgs=(field: string)=>[`--query-gpu=index,name,memory.used,memory.total,temperature.gpu,${field}`,'--format=csv,noheader,nounits'];
// Só os motivos que indicam calor ou energia no limite; SW Power Cap sob carga é normal (principalmente em notebook).
const THROTTLE_BITS: [number,string][]=[[0x8,'redução pelo hardware'],[0x20,'temperatura (software)'],[0x40,'temperatura (hardware)'],[0x80,'freio de energia']];
function parseNvidiaGuard(text: string): DedicatedGpu[] {
  const num=(v: string)=>{const n=Number(String(v).trim());return /^\s*-?\d+(\.\d+)?\s*$/.test(String(v))&&Number.isFinite(n)?n:null;};
  const out: DedicatedGpu[]=[];
  for(const line of String(text||'').split(/\r?\n/)){
    const cols=line.split(',').map(c=>c.trim());
    if(cols.length<6||!/^\d+$/.test(cols[0]))continue;
    const [used,total,temp]=[num(cols[2]),num(cols[3]),num(cols[4])];
    const mask=/^0x[0-9a-f]+$/i.test(cols[5])?parseInt(cols[5].slice(-8),16):0;
    out.push({name:cols[1],source:'nvidia-smi',vramTotalMb:total,vramFreeMb:total!==null&&used!==null?Math.max(0,total-used):null,tempC:temp,
      throttle:THROTTLE_BITS.filter(([bit])=>mask&bit).map(([,label])=>label)});
  }
  return out;
}
async function readNvidia(run: (file: string,args: string[])=>Promise<string>=(file,args)=>new Promise((resolve,reject)=>
  execFile(file,args,{windowsHide:true,timeout:5000,maxBuffer:MIB},(error: any,stdout: string)=>error?reject(error):resolve(stdout)))): Promise<DedicatedGpu[]|null> {
  for(const field of NVIDIA_FIELDS){try{const gpus=parseNvidiaGuard(await run('nvidia-smi',nvidiaArgs(field)));if(gpus.length)return gpus;}catch{}}
  return null;
}
// Com o nvidia-smi, as placas NVIDIA saem dele (tem temperatura); as outras dedicadas (AMD, Intel Arc) vêm dos contadores do Windows.
function mergeDedicated(windows: DedicatedGpu[]|null|undefined,nvidia: DedicatedGpu[]|null|undefined) {
  const nv=nvidia||[];
  return [...nv,...(windows||[]).filter(g=>!(nv.length&&/nvidia/i.test(g.name)))];
}

// Estado dos slots para o vigia: quem está ocupado e com qual pedido.
function slotStates(slots: any) {
  return list(slots).map((s: any)=>({id:Number(s.id),busy:s.is_processing===true||s.state===1,task:Number(s.id_task??s.task_id??-1)}));
}

interface GuardInput {at: number; ramFreeMb: number|null; commitFreeMb?: number|null; gpuSharedFreeMb: number|null; dedicated?: DedicatedGpu[];
  driverResets: number; drivers?: string[];
  roles: {role: GuardRole; place: GuardPlace; vramReserveMb?: number|null; slots?: {id: number; busy: boolean; task: number}[]|null}[]}
interface GuardMemory {busy: Record<string,{task: number; since: number}>; silentSince: Partial<Record<GuardRole,number>>; lastStopAt: number|null;
  warnedAt: Record<string,number>; responses: Partial<Record<GuardRole,{lastMs: number; maxMs: number; count: number}>>}
interface GuardStop {role: GuardRole; kind: 'driver'|'timeout'|'hang'|'ram'|'commit'|'vram'|'temp'|'gpu'; reason: string}
interface GuardWarning {key: string; role: GuardRole|null; text: string}
function guardMemory(): GuardMemory {return {busy:{},silentSince:{},lastStopAt:null,warnedAt:{},responses:{}};}
const gbText=(mb: number)=>`${(Math.max(0,mb)/1024).toFixed(1).replace('.',',')} GB`;
const secText=(ms: number)=>ms<10000?`${(ms/1000).toFixed(1).replace('.',',')} s`:`${Math.round(ms/1000)} s`;

// Decide o que parar e o que avisar nesta leitura. slots: lista do /slots; null = o servidor não respondeu; ausente = não consultado.
function guardCheck(input: GuardInput,memory: GuardMemory,config: Partial<GuardConfig>=GUARD_DEFAULTS): {stops: GuardStop[]; warnings: GuardWarning[]; memory: GuardMemory} {
  const cfg={...GUARD_DEFAULTS,stopMain:true,...config} as GuardConfig,at=input.at,prev=memory||guardMemory();
  const next: GuardMemory={busy:{},silentSince:{},lastStopAt:prev.lastStopAt??null,warnedAt:{...prev.warnedAt},responses:{...prev.responses}};
  const roles=(['reviewer','decider','chat'] as GuardRole[]).map(role=>input.roles.find(r=>r.role===role)).filter(Boolean) as GuardInput['roles'];
  const aux=roles.filter(r=>AUX_ORDER.includes(r.role)),chat=roles.find(r=>r.role==='chat');
  const stops: GuardStop[]=[],warnings: GuardWarning[]=[];
  const stop=(role: GuardRole,kind: GuardStop['kind'],reason: string)=>{if(!stops.some(s=>s.role===role))stops.push({role,kind,reason});};
  const warn=(key: string,role: GuardRole|null,text: string)=>{const last=next.warnedAt[key];if(last!==undefined&&at-last<cfg.warnEverySec*1000)return;next.warnedAt[key]=at;warnings.push({key,role,text});};
  // Reinício do driver de vídeo: para o revisor e o decisor que estão em qualquer GPU (o principal fica).
  if(input.driverResets>0){
    const which=input.drivers?.length?` (${input.drivers.join(', ')})`:'';
    for(const r of aux.filter(r=>r.place!=='cpu'))stop(r.role,'driver',`o Windows registrou um reinício do driver de vídeo${which} (evento 4101) com ele numa GPU`);
    if(chat&&chat.place!=='cpu')warn('driver:chat','chat',`O Windows registrou um reinício do driver de vídeo${which} (evento 4101). O principal continua no ar; se a tela piscar de novo, pare-o.`);
  }
  // Pedidos: tempo de cada um, pedido acima do limite e servidor sem resposta.
  for(const r of roles){
    const name=GUARD_LABELS[r.role],strict=r.place==='integrated'&&r.role!=='chat';
    if(r.slots===null){
      const since=prev.silentSince[r.role]??at;next.silentSince[r.role]=since;
      if(at-since>=cfg.unresponsiveSec*1000){
        const text=`o servidor não responde há ${Math.round((at-since)/1000)} s`;
        if(strict)stop(r.role,'hang',`${text} na GPU integrada`);else warn(`hang:${r.role}`,r.role,`${name}: ${text}.`);
      }
      continue;
    }
    if(r.slots===undefined)continue;
    const limit=(r.role==='chat'?cfg.chatTimeoutSec:r.role==='reviewer'?cfg.reviewerTimeoutSec:cfg.deciderTimeoutSec)*1000;
    const seen=new Set<string>();
    for(const s of r.slots){
      const key=`${r.role}:${s.id}`,old=prev.busy[key];
      if(old&&(!s.busy||old.task!==s.task))record(r.role,at-old.since);
      if(!s.busy)continue;
      seen.add(key);
      const since=old&&old.task===s.task?old.since:at;next.busy[key]={task:s.task,since};
      if(limit>0&&at-since>=limit){
        const text=`um pedido passou de ${Math.round(limit/1000)} s`;
        if(strict)stop(r.role,'timeout',`${text} na GPU integrada`);else warn(`timeout:${r.role}:${s.task}`,r.role,`${name}: ${text} e ainda não terminou.`);
      }
    }
    for(const [key,old] of Object.entries(prev.busy))if(key.startsWith(`${r.role}:`)&&!seen.has(key)&&!r.slots.some(s=>`${r.role}:${s.id}`===key))record(r.role,at-old.since);
  }
  function record(role: GuardRole,ms: number){const p=next.responses[role]||{lastMs:0,maxMs:0,count:0};next.responses[role]={lastMs:ms,maxMs:Math.max(p.maxMs,ms),count:p.count+1};}
  // Temperatura perto do limite e relógio reduzido por calor ou energia: só aviso.
  for(const g of input.dedicated||[]){
    if(g.tempC!==null&&cfg.warnGpuTempC>0&&g.tempC>=cfg.warnGpuTempC&&!(cfg.maxGpuTempC>0&&g.tempC>=cfg.maxGpuTempC))warn(`temp:${g.name}`,null,`${g.name} a ${g.tempC} °C (o vigia para modelos a partir de ${cfg.maxGpuTempC} °C).`);
    if(g.throttle.length)warn(`throttle:${g.name}`,null,`${g.name} está com o relógio reduzido por ${g.throttle.join(', ')}.`);
  }
  // Recurso no limite: um papel por vez, com uma pausa para a memória do anterior voltar. Revisor, decisor e, por último, o principal.
  const cooled=next.lastStopAt===null||at-next.lastStopAt>=cfg.cooldownSec*1000;
  if(cooled&&!stops.length){
    const dedicated=input.dedicated||[];
    // Strata e PolyStrata enchem a VRAM de propósito até a reserva escolhida: com a reserva no limite padrão, o vigia
    // pararia um modelo saudável. Metade da reserva ainda indica falta de verdade. Limite mudado pela pessoa vale.
    const reserves=input.roles.map(r=>r.vramReserveMb).filter((n): n is number=>typeof n==='number'&&n>=0);
    const minVram=reserves.length&&cfg.minVramFreeMb===GUARD_DEFAULTS.minVramFreeMb?Math.min(cfg.minVramFreeMb,Math.floor(Math.min(...reserves)/2)):cfg.minVramFreeMb;
    const lowVram=dedicated.find(g=>g.vramFreeMb!==null&&g.vramFreeMb<minVram);
    const hot=cfg.maxGpuTempC>0?dedicated.find(g=>g.tempC!==null&&(g.tempC as number)>=cfg.maxGpuTempC):undefined;
    const conditions: {kind: GuardStop['kind']; scope: GuardPlace|'any'; reason: string}[]=[];
    if(input.ramFreeMb!==null&&input.ramFreeMb<cfg.minRamFreeMb)conditions.push({kind:'ram',scope:'any',reason:`a RAM livre está em ${gbText(input.ramFreeMb)}, abaixo do limite de ${gbText(cfg.minRamFreeMb)}`});
    if(input.commitFreeMb!=null&&input.commitFreeMb<cfg.minCommitFreeMb)conditions.push({kind:'commit',scope:'any',reason:`a memória comprometida livre está em ${gbText(input.commitFreeMb)}, abaixo do limite de ${gbText(cfg.minCommitFreeMb)}`});
    if(lowVram)conditions.push({kind:'vram',scope:'dedicated',reason:`a ${lowVram.name} está com ${Math.round(lowVram.vramFreeMb as number)} MB de VRAM livre, abaixo do limite de ${minVram} MB`});
    if(hot)conditions.push({kind:'temp',scope:'dedicated',reason:`a ${hot.name} chegou a ${hot.tempC} °C (limite de ${cfg.maxGpuTempC} °C)`});
    if(input.gpuSharedFreeMb!==null&&input.gpuSharedFreeMb<cfg.minGpuSharedFreeMb)conditions.push({kind:'gpu',scope:'integrated',reason:`a memória compartilhada da GPU integrada está com ${gbText(input.gpuSharedFreeMb)} livres, abaixo do limite de ${gbText(cfg.minGpuSharedFreeMb)}`});
    for(const c of conditions){
      const fits=(r: GuardInput['roles'][number])=>c.scope==='any'||r.place===c.scope;
      const pick=aux.find(fits)||(cfg.stopMain&&chat&&fits(chat)?chat:undefined);
      if(pick){stop(pick.role,c.kind,c.reason);break;}
      warn(`limit:${c.kind}`,null,`Limite passado: ${c.reason}. Nenhum modelo do launcher nesse recurso para parar${cfg.stopMain?'':' (parar o principal está desligado)'}.`);
    }
  }
  if(stops.length){
    next.lastStopAt=at;
    for(const s of stops){delete next.silentSince[s.role];for(const key of Object.keys(next.busy))if(key.startsWith(`${s.role}:`))delete next.busy[key];}
  }
  return {stops,warnings,memory:next};
}

// Resumo de uma leitura para a tela (Configurações › Vigia).
function guardSummary(input: GuardInput,memory: GuardMemory) {
  const lines: string[]=[];
  const ram=[input.ramFreeMb!==null?`RAM livre ${gbText(input.ramFreeMb)}`:null,input.commitFreeMb!=null?`memória comprometida livre ${gbText(input.commitFreeMb)}`:null].filter(Boolean);
  if(ram.length)lines.push(ram.join(' · '));
  if(input.gpuSharedFreeMb!==null)lines.push(`GPU integrada: ${gbText(input.gpuSharedFreeMb)} de memória compartilhada livre`);
  for(const g of input.dedicated||[])lines.push(`${g.name}: ${[g.vramFreeMb!==null?`VRAM livre ${gbText(g.vramFreeMb)}${g.vramTotalMb?` de ${gbText(g.vramTotalMb)}`:''}`:null,g.tempC!==null?`${g.tempC} °C`:null,g.throttle.length?`relógio reduzido (${g.throttle.join(', ')})`:null].filter(Boolean).join(' · ')||'sem leitura'}`);
  const place: Record<GuardPlace,string>={integrated:'GPU integrada',dedicated:'GPU',cpu:'CPU'};
  for(const r of input.roles){
    const resp=memory.responses[r.role];
    lines.push(`${GUARD_LABELS[r.role]} (${place[r.place]}): ${r.slots===null?'sem resposta do servidor':resp?`último pedido ${secText(resp.lastMs)}, mais longo ${secText(resp.maxMs)} (${resp.count} pedidos)`:'nenhum pedido medido ainda'}`);
  }
  return lines;
}

interface GuardTarget {vramReserveMb?: number|null; role: GuardRole; place: GuardPlace; slots: boolean; host?: string; port?: number; key?: string|null}
interface GuardDeps {
  config: ()=>any; targets: ()=>GuardTarget[];
  readRam: ()=>number|null;
  readWindows?: (sinceMs: number)=>Promise<ReturnType<typeof parseGuard>>;
  readNvidia?: ()=>Promise<DedicatedGpu[]|null>;
  readSlots: (target: GuardTarget)=>Promise<{id: number; busy: boolean; task: number}[]|null|undefined>;
  onStop: (role: GuardRole,reason: string,kind: string)=>void; onWarn: (role: GuardRole|null,text: string)=>void;
  onStatus?: (status: {at: string; lines: string[]})=>void;
  now?: ()=>number; timers?: {setInterval: (fn: ()=>void,ms: number)=>any; clearInterval: (id: any)=>void};
}
// O vigia em si: um relógio que só existe com o vigia ligado e algum modelo local no ar. Desligado, nenhuma leitura roda.
function createGuard(deps: GuardDeps) {
  const now=deps.now||Date.now,timers=deps.timers||{setInterval:(fn: ()=>void,ms: number)=>setInterval(fn,ms),clearInterval:(id: any)=>clearInterval(id)};
  let timer: any=null,period=0,busy=false,since=0,countersAt=-Infinity,memory=guardMemory();
  let counters: {gpuSharedFreeMb: number|null; commitFreeMb: number|null; dedicated: DedicatedGpu[]; driverResets: number; drivers: string[]}={gpuSharedFreeMb:null,commitFreeMb:null,dedicated:[],driverResets:0,drivers:[]};
  function stop(){if(timer!==null){timers.clearInterval(timer);timer=null;}}
  function start(){
    const cfg=guardConfig(deps.config());
    if(!cfg.enabled||!deps.targets().length){stop();return false;}
    if(timer!==null&&period===cfg.intervalSec)return true;
    stop();
    if(!since){since=now();countersAt=-Infinity;memory=guardMemory();counters={gpuSharedFreeMb:null,commitFreeMb:null,dedicated:[],driverResets:0,drivers:[]};}
    period=cfg.intervalSec;timer=timers.setInterval(()=>{tick().catch(()=>{});},cfg.intervalSec*1000);
    return true;
  }
  async function tick(){
    const cfg=guardConfig(deps.config());
    if(!cfg.enabled){stop();since=0;return null;}
    let targets=deps.targets();
    if(!targets.length){stop();since=0;return null;}
    if(busy)return null;
    busy=true;
    try{
      // Os contadores (PowerShell, nvidia-smi) custam mais: leitura mais espaçada que a da RAM e dos pedidos.
      if(now()-countersAt>=cfg.countersEverySec*1000){
        const from=since||now();countersAt=now();
        const [win,nv]=await Promise.all([deps.readWindows?deps.readWindows(from).catch(()=>null):Promise.resolve(null),deps.readNvidia?deps.readNvidia().catch(()=>null):Promise.resolve(null)]);
        counters={gpuSharedFreeMb:win?.gpuSharedFreeMb??null,commitFreeMb:win?.commitFreeMb??null,dedicated:mergeDedicated(win?.dedicated,nv),
          driverResets:win?.driverResets||0,drivers:win?.drivers||[]};
        if(win)since=countersAt;
      }
      const slots=await Promise.all(targets.map(t=>t.slots?deps.readSlots(t).catch(()=>null):Promise.resolve(undefined)));
      const alive=new Set(deps.targets().map(t=>t.role));
      const roles=targets.map((t,i)=>({role:t.role,place:t.place,vramReserveMb:t.vramReserveMb,slots:slots[i]})).filter(r=>alive.has(r.role));
      const input: GuardInput={at:now(),ramFreeMb:deps.readRam(),commitFreeMb:counters.commitFreeMb,gpuSharedFreeMb:counters.gpuSharedFreeMb,
        dedicated:counters.dedicated,driverResets:counters.driverResets,drivers:counters.drivers,roles};
      const result=guardCheck(input,memory,cfg);
      memory=result.memory;counters.driverResets=0;counters.drivers=[];
      deps.onStatus?.({at:new Date(input.at).toISOString(),lines:guardSummary(input,memory)});
      for(const w of result.warnings)deps.onWarn(w.role,w.text);
      for(const s of result.stops)deps.onStop(s.role,s.reason,s.kind);
      return result;
    }finally{busy=false;}
  }
  return {start,stop,tick,running:()=>timer!==null};
}

function runScript(script: string,timeout=20000): Promise<string|null> {
  return new Promise(resolve=>{
    execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout,maxBuffer:4*MIB},(error: any,stdout: string)=>resolve(error?null:stdout));
  });
}

module.exports={monitorScript,parseMonitor,basicSample,summarizeSlots,fetchSlots,eraseSlot,createSocketTracker,runScript,
  GUARD_DEFAULTS,GUARD_LIMITS,guardConfig,validateGuard,guardScript,parseGuard,nvidiaArgs,parseNvidiaGuard,readNvidia,mergeDedicated,slotStates,guardMemory,guardCheck,guardSummary,createGuard};
