'use strict';
// Um início de cada vez. A checagem de memória leva segundos e o modelo só ocupa a memória quando termina
// de carregar: dois inícios juntos enxergariam a mesma memória livre e caberiam os dois "no papel".

// Deixa de esperar quando o sinal é abortado; a promessa original termina sozinha.
function untilAborted<T>(promise: Promise<T>,signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve,reject)=>{
    const abort=()=>reject(signal.reason);
    if(signal.aborted){promise.catch(()=>{});abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}

function createStarts(changed: () => void=()=>{}) {
  const pending=new Map<string,{controller: AbortController; settled: Promise<void>}>();
  let queue: Promise<void>=Promise.resolve();

  // O papel fica pendente já na chamada, antes de qualquer await; a vez na fila vale até a tarefa terminar.
  async function run<T>(role: string,task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if(pending.has(role))throw Error('Este serviço já está iniciando.');
    const controller=new AbortController(),{signal}=controller,previous=queue;
    let settle: () => void=()=>{};
    const settled=new Promise<void>(resolve=>{settle=resolve;});
    queue=previous.then(()=>settled);
    pending.set(role,{controller,settled});changed();
    try {
      await untilAborted(previous,signal);
      signal.throwIfAborted();
      return await task(signal);
    } catch(error) {
      if(signal.aborted)throw Error('Início cancelado.');
      throw error;
    } finally {pending.delete(role);settle();changed();}
  }
  function cancel(role: string): Promise<void> {
    const start=pending.get(role);
    start?.controller.abort();
    return start?.settled||Promise.resolve();
  }
  return {run,cancel,has:(role: string)=>pending.has(role),any:()=>pending.size>0,
    cancelAll:()=>{for(const start of pending.values())start.controller.abort();}};
}

// Motor que recebeu a ordem de parar e ainda não saiu: o próximo início espera a saída em vez de tomá-lo por modelo pronto.
function createClosing(hasExited: (child: any) => boolean,waitExit: (child: any,ms?: number) => Promise<void>) {
  const children=new Map<string,any>(),stops=new Map<string,number>();
  return {
    stop(role: string,child: any){stops.set(role,(stops.get(role)||0)+1);if(child)children.set(role,child);},
    // current: o processo que a função ainda tem. Parar de novo durante a espera cancela o início.
    async wait(role: string,current: () => any) {
      const child=children.get(role),count=stops.get(role);
      if(!child||child!==current()){children.delete(role);return;}
      await waitExit(child);
      if(stops.get(role)!==count)throw Error('Início cancelado.');
      if(!hasExited(child))throw Error('O modelo anterior ainda está encerrando. Aguarde alguns segundos e inicie de novo.');
      children.delete(role);
    },
  };
}

module.exports={createStarts,createClosing,untilAborted};
