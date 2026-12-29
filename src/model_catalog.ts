'use strict';
const path=require('node:path');
const {Worker}=require('node:worker_threads');
const modelInfo=require('./model_info');
const {scan}=require('./model_scan');

function runWorker(options: any): Promise<any> {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(path.join(__dirname,'model_scan.js'),{workerData:{modelScan:options}});worker.unref();
    worker.once('message',resolve);worker.once('error',reject);worker.once('exit',(code: number)=>reject(Error(`A leitura dos modelos parou (código ${code}).`)));
  });
}
// Lista de modelos lida em segundo plano. `current()` devolve a última lista das pastas atuais (null antes da primeira);
// `refresh(ms)` lê de novo e espera no máximo `ms`. Se a lista mudar depois do prazo, `onLate` avisa a tela.
function createModelCatalog({options,onLate,run=runWorker,direct=scan}: {options: () => any; onLate: () => void; run?: (o: any)=>Promise<any>; direct?: (o: any)=>any}) {
  let last: {key: string; found: any}|null=null,active: {key: string; since: number; done: Promise<void>}|null=null;
  const keyOf=(o: any)=>JSON.stringify([o.roots,o.hf]);
  const keep=(key: string,result: any)=>{modelInfo.prime(result.entries);last={key,found:result.found};};
  const current=()=>last&&last.key===keyOf(options())?last.found:null;
  function start(): Promise<void> {
    const o=options(),key=keyOf(o);
    if(active?.key===key)return active.done;
    // Sem worker (arquivo ausente, limite do sistema), lê aqui mesmo, como antes.
    const job={key,since:Date.now(),done:Promise.resolve().then(()=>run(o)).catch(()=>direct(o)).then((result: any)=>{if(active===job||keyOf(options())===key)keep(key,result);}).finally(()=>{if(active===job)active=null;})};
    active=job;return job.done;
  }
  async function refresh(ms=3000): Promise<boolean> {
    const before=JSON.stringify(current()),done=start().catch(()=>{});let timer: any;
    // O prazo é da leitura, não de cada pedido: com um disco preso, a tela não espera tudo de novo a cada atualização.
    const wait=Math.max(Math.min(ms,200),ms-(active?Date.now()-active.since:0));
    const inTime=await Promise.race([done.then(()=>true),new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false),wait);})]);
    clearTimeout(timer);
    if(!inTime)done.then(()=>{if(JSON.stringify(current())!==before)onLate();});
    return inTime;
  }
  // Espera a primeira lista das pastas atuais, sem prazo e sem travar a janela.
  async function ready() {while(!current())await start();}
  // Leitura na hora, para quem precisa da resposta já (modelo recém-copiado iniciado pela API, por exemplo).
  function now() {const o=options();keep(keyOf(o),direct(o));return last!.found;}
  return {current,refresh,ready,now};
}
module.exports={createModelCatalog,runWorker};
