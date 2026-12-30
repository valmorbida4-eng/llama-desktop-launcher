'use strict';
// Memória RAM fragmentada no Linux: quanto da memória livre está em blocos de 2 MB ou mais (/proc/buddyinfo, sem root) e
// a reorganização, que só o root faz. O launcher nunca vê a senha: quem pede é a janela do sistema (pkexec).
const fs=require('node:fs');
const path=require('node:path');
const updater=require('./updater');

const MIB=1024**2;
const BIG_BLOCK=2*MIB;
// Provisório: veio de uma máquina só. Abaixo disto a memória livre conta como fragmentada.
const LOW=0.5;
// Com quase tudo em cache de arquivos, a parte livre é pequena e fica picada em qualquer Linux ligado há dias: não prova nada.
const FREE_SHARE=0.5;

interface Io {read(file: string): string|null; bytes(file: string): Buffer|null; exists(file: string): boolean; list(dir: string): string[];}
const realIo: Io={
  read:file=>{try{return fs.readFileSync(file,'utf8');}catch{return null;}},
  bytes:file=>{try{return fs.readFileSync(file);}catch{return null;}},
  exists:file=>{try{return fs.existsSync(file);}catch{return false;}},
  list:dir=>{try{return fs.readdirSync(dir);}catch{return [];}},
};

// AT_PAGESZ (6) do vetor auxiliar do processo: há ARM com páginas de 16 e 64 KB.
function pageSize(auxv: Buffer|null): number {
  for(let i=0;auxv&&i+16<=auxv.length;i+=16)if(auxv.readBigUInt64LE(i)===6n)return Number(auxv.readBigUInt64LE(i+8))||4096;
  return 4096;
}
// A coluna i de cada zona conta blocos de 2^i páginas.
function parseBuddyinfo(text: string|null,page=4096): {freeMiB: number; bigMiB: number; index: number}|null {
  let free=0,big=0;
  for(const line of String(text||'').split('\n')){
    const m=/^Node\s+\d+,\s+zone\s+\S+\s+(.+)$/.exec(line.trim());if(!m)continue;
    m[1].trim().split(/\s+/).map(Number).forEach((count,order)=>{
      if(!Number.isFinite(count))return;const size=count*2**order*page;free+=size;if(2**order*page>=BIG_BLOCK)big+=size;});
  }
  return free?{freeMiB:free/MIB,bigMiB:big/MIB,index:big/free}:null;
}
// Em contêiner a memória é da máquina hospedeira e o /proc/sys costuma ser só leitura.
function inContainer(io: Io): boolean {
  if(['/.dockerenv','/run/.containerenv','/run/systemd/container'].some(io.exists))return true;
  return String(io.read('/proc/self/mountinfo')||'').split('\n').some(line=>{const f=line.split(' ');return f[4]==='/proc/sys'&&f[5]?.split(',').includes('ro');});
}
interface State {supported: boolean; index: number|null; freeMiB: number; availableMiB: number|null; low: boolean; warn: boolean}
const NONE: State=Object.freeze({supported:false,index:null,freeMiB:0,availableMiB:null,low:false,warn:false});
// low: índice baixo. warn: índice baixo e boa parte da memória disponível está mesmo livre, então o índice diz algo.
function state(platform: string=process.platform,io: Io=realIo): State {
  if(platform!=='linux'||inContainer(io))return NONE;
  const parsed=parseBuddyinfo(io.read('/proc/buddyinfo'),pageSize(io.bytes('/proc/self/auxv')));if(!parsed)return NONE;
  const kb=/^MemAvailable:\s+(\d+) kB/m.exec(io.read('/proc/meminfo')||'')?.[1],availableMiB=kb?Number(kb)/1024:null;
  const low=parsed.index<LOW,warn=low&&availableMiB!==null&&parsed.freeMiB>=availableMiB*FREE_SHARE;
  return {supported:true,index:parsed.index,freeMiB:parsed.freeMiB,availableMiB,low,warn};
}
const percent=(index: number)=>`${Math.round(index*100)}%`;
function warning(s: State): string {
  return s.warn&&s.index!==null?`A memória RAM livre está fragmentada: só ${percent(s.index)} dela está em blocos grandes. O modelo pode ficar mais lento.`:'';
}

// Motor aberto fora deste launcher. Só o nome do programa ou do script conta, não um argumento qualquer.
const ENGINE=/^(?:llama-(?:server|cli)|(?:poly)?strata(?:-engine|-server)?(?:\.py)?|basalt(?:-server)?(?:\.py)?|ninfer(?:-server)?(?:\.py)?)$/i;
function externalEngine(io: Io=realIo): string|null {
  for(const pid of io.list('/proc')){
    if(!/^\d+$/.test(pid))continue;
    const args=String(io.read(`/proc/${pid}/cmdline`)||'').split('\0').slice(0,3);
    // O segundo e o terceiro argumentos só valem quando quem roda é o Python.
    const python=/^python[\d.]*$/.test(path.posix.basename(args[0]||''));
    // O Strata e o PolyStrata rodam como "python serve/server.py".
    const found=python&&args.some(a=>/(?:^|\/)serve\/server\.py$/.test(a))?'Strata/PolyStrata':(python?args:args.slice(0,1)).map(a=>path.posix.basename(a)).find(name=>ENGINE.test(name));if(found)return `${found} (PID ${pid})`;
  }
  return null;
}

// Textos fixos: nada da tela entra no comando. compact mantém o cache de arquivos; full descarta o cache antes.
const SCRIPTS: Readonly<Record<string,string>>=Object.freeze({
  compact:'echo 1 > /proc/sys/vm/compact_memory',
  full:'sync && echo 3 > /proc/sys/vm/drop_caches && echo 1 > /proc/sys/vm/compact_memory',
});
function command(mode: unknown,exists: (file: string)=>boolean=fs.existsSync): {command: string|null; args: string[]; manual: string} {
  const script=typeof mode==='string'&&Object.hasOwn(SCRIPTS,mode)?SCRIPTS[mode]:null;if(!script)throw Error('Opção inválida.');
  return {command:['/usr/bin/pkexec','/bin/pkexec'].find(file=>exists(file))||null,args:['/bin/sh','-c',script],manual:`sudo sh -c '${script}'`};
}
// 126: a janela da senha foi fechada. 127: o sistema não autorizou; em acesso remoto costuma faltar essa janela.
function outcome(result: {code: number|null; output: string; timedOut: boolean},manual: string): {action: 'done'|'cancelled'|'failed'; message: string; command?: string} {
  if(result.code===0)return {action:'done',message:''};
  if(result.code===126)return {action:'cancelled',message:'Reorganização cancelada.'};
  const detail=String(result.output||'').trim().split(/\r?\n/).slice(-2).join(' ');
  const message=result.timedOut?'A reorganização não terminou em 5 minutos. Se a janela de senha do sistema continuar aberta, clique em Cancelar nela.'
    :result.code===127&&/authentication agent/i.test(detail)?'Esta sessão do Linux não tem a janela de senha do sistema, comum em acesso remoto. Nada foi alterado.'
    :result.code===127?`O sistema não autorizou a reorganização${detail?`: ${detail}`:''}.`
    :`A reorganização não terminou${detail?`: ${detail}`:''}.`;
  return {action:'failed',message,command:manual};
}
async function reorganize(mode: unknown,{run=updater.runInstaller,exists=fs.existsSync,read=()=>state()}: any={}) {
  const wanted=command(mode,exists),before=read();
  if(!before.supported)throw Error('A reorganização da memória existe só no Linux, fora de contêiner.');
  if(!wanted.command)return {action:'failed',message:'O pkexec não está instalado neste sistema.',command:wanted.manual,before,after:before};
  const result=outcome(await run(wanted.command,wanted.args),wanted.manual);
  return {...result,before,after:read()};
}

module.exports={LOW,pageSize,parseBuddyinfo,inContainer,state,warning,externalEngine,command,outcome,reorganize};
