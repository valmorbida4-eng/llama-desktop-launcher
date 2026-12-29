'use strict';
// RAM que este processo pode usar. Em contêiner ou VPS com cgroup, /proc/meminfo mostra a máquina hospedeira inteira:
// vale o menor entre ela e o limite do cgroup (v2 ou v1).
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

type Reader=(file: string)=>string;
const readFile: Reader=file=>fs.readFileSync(file,'utf8');
// v1 escreve um número perto de 2^63 quando não há limite.
const UNLIMITED=2**60;
function number(read: Reader,file: string): number|null {
  try{const text=read(file).trim(),n=Number(text);return /^\d+$/.test(text)&&n<UNLIMITED?n:null;}catch{return null;}
}
function groupDirs(read: Reader): {v2: string[]; v1: string[]} {
  let v2='/',v1='/';
  try{for(const line of read('/proc/self/cgroup').split('\n')){const [,names,...rest]=line.split(':'),dir=rest.join(':');if(!dir)continue;if(names==='')v2=dir;else if(names.split(',').includes('memory'))v1=dir;}}catch{}
  // O limite pode estar em qualquer grupo acima; dentro do contêiner a raiz montada já é a dele.
  const up=(root: string,dir: string)=>{const out: string[]=[];let at=path.posix.join('/',dir);for(;;){out.push(at==='/'?root:path.posix.join(root,at));if(at==='/')break;at=path.posix.dirname(at);}return out;};
  return {v2:up('/sys/fs/cgroup',v2),v1:up('/sys/fs/cgroup/memory',v1)};
}
// Cache de arquivos é recuperável: não conta como memória ocupada (o modelo em mmap fica nele).
function cacheOf(read: Reader,file: string,names: string[]): number {
  try{let sum=0;for(const line of read(file).split('\n')){const [name,value]=line.split(' ');if(names.includes(name))sum+=Number(value)||0;}return sum;}catch{return 0;}
}
function cgroup(read: Reader=readFile,platform: string=process.platform): {limit: number; available: number}|null {
  if(platform!=='linux')return null;
  const dirs=groupDirs(read);let best: {limit: number; available: number}|null=null;
  const consider=(limit: number|null,used: number|null,cache: number)=>{if(!limit)return;
    const available=Math.max(0,limit-Math.max(0,(used||0)-cache));
    best=best?{limit:Math.min(best.limit,limit),available:Math.min(best.available,available)}:{limit,available};};
  for(const dir of dirs.v2)consider(number(read,`${dir}/memory.max`),number(read,`${dir}/memory.current`),cacheOf(read,`${dir}/memory.stat`,['inactive_file','active_file']));
  for(const dir of dirs.v1)consider(number(read,`${dir}/memory.limit_in_bytes`),number(read,`${dir}/memory.usage_in_bytes`),cacheOf(read,`${dir}/memory.stat`,['total_inactive_file','total_active_file']));
  return best;
}
const total=()=>Math.min(os.totalmem(),cgroup()?.limit??Infinity);
const available=()=>Math.min(os.freemem(),cgroup()?.available??Infinity);
module.exports={cgroup,total,available};
