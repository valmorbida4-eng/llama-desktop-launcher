'use strict';
// Varredura das pastas de modelos e leitura dos cabeçalhos. No launcher roda num worker, para a janela não travar com
// disco lento ou muitos modelos. O que já foi lido fica num arquivo e só é relido se o tamanho ou a data mudarem.
const fs=require('node:fs');
const path=require('node:path');
const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const core=require('./core');
const modelInfo=require('./model_info');

interface ScanOptions {roots: string[]; hf: boolean; cacheFile?: string; version?: string}
type Entry=[string,{stamp: string; info: any}];
function readCache(file: string|undefined,version: string|undefined): Entry[] {
  if(!file)return [];
  try{const data=JSON.parse(fs.readFileSync(file,'utf8'));return data.version===version&&Array.isArray(data.entries)?data.entries.filter((e: any)=>Array.isArray(e)&&typeof e[0]==='string'&&typeof e[1]?.stamp==='string'&&!!e[1].info&&typeof e[1].info==='object'):[];}catch{return [];}
}
// Grava por troca de nome: um launcher fechado no meio não deixa o arquivo pela metade. Sem permissão, só não guarda.
function writeCache(file: string,version: string|undefined,entries: Entry[]) {
  const temp=`${file}.${process.pid}.tmp`;
  try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(temp,JSON.stringify({version,entries}));fs.renameSync(temp,file);}catch{try{fs.rmSync(temp,{force:true});}catch{}}
}
function scan(options: ScanOptions) {
  const saved=readCache(options.cacheFile,options.version);modelInfo.prime(saved);
  const found=core.walkModels(options.roots,{hf:options.hf});
  const gguf=found.gguf.map((m: any)=>{const model={...m,engine:'llamacpp'},info=modelInfo.modelInfo(model),ok=info&&!info.error;return {...model,architecture:ok?info.architecture||'':'',decision:ok?info.decision||null:null};});
  const entries: Entry[]=modelInfo.entries(gguf.map((m: any)=>m.path));
  // Erro de leitura pode ser passageiro (arquivo ainda sendo copiado): não vai para o disco. Modelo de um disco
  // desligado continua guardado, até um limite.
  if(options.cacheFile){
    const now=new Map(entries),keep=new Map(saved.filter(([file])=>!now.has(file)).slice(-2000));
    for(const [file,value] of entries)if(!value.info.error)keep.set(file,value);
    const next=[...keep];if(JSON.stringify(next)!==JSON.stringify(saved))writeCache(options.cacheFile,options.version,next);
  }
  return {found:{...found,gguf},entries};
}
module.exports={scan};
if(!isMainThread&&workerData?.modelScan)parentPort.postMessage(scan(workerData.modelScan));
