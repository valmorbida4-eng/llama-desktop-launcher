'use strict';
// Situação de cada função (Principal, Revisor, Decisor) para os selos da tela: parado, carregando, ativo, falha ou vigia.
// Falha = o início deu erro ou o motor caiu sozinho. Vigia = parado pelo vigia. As duas ficam até o próximo início ou parada.
type Phase='parado'|'carregando'|'ativo'|'falha'|'vigia';
type Failure={kind: 'falha'|'vigia'; text: string};

function createRoleStatus(){
  const failures=new Map<string,Failure>(),stopping=new Set<string>();
  return {
    // Um início novo esquece a falha anterior.
    starting(role: string){failures.delete(role);stopping.delete(role);},
    startFailed(role: string,text: string){failures.set(role,{kind:'falha',text});},
    guardStopped(role: string,text: string){failures.set(role,{kind:'vigia',text});},
    // Parada pedida (botão, API de controle, vigia): a saída do processo que vem depois não é falha.
    stopRequested(role: string){stopping.add(role);},
    exited(role: string,wasReady: boolean,text: string){
      const asked=stopping.delete(role);
      if(wasReady&&!asked)failures.set(role,{kind:'falha',text});
    },
    clear(role?: string){if(role)failures.delete(role);else failures.clear();},
    of(role: string,busy: boolean,ready: boolean): {phase: Phase; text: string}{
      if(busy)return {phase:ready?'ativo':'carregando',text:''};
      const failure=failures.get(role);
      return failure?{phase:failure.kind,text:failure.text}:{phase:'parado',text:''};
    },
  };
}

module.exports={createRoleStatus};
