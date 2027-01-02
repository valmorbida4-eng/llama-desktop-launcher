'use strict';
// Revezamento: Principal e Revisor na mesma conversa, um de cada vez quando os dois não cabem juntos na placa.
// Aqui fica só a troca (quem está na vez, descarregar, carregar, interromper); quem inicia e para os motores é o main.ts.
// A página de conversa do launcher fala com um endereço fixo e o proxy leva cada pedido a quem está na vez.
type Role='main'|'reviewer';
type Deps={
  target: (role: Role)=>any;               // {host,port,key,model,probe,tools} quando o modelo responde; null quando não
  info: (role: Role)=>{name: string; context: number|null; tools: boolean};
  start: (role: Role)=>Promise<any>;
  stop: (role: Role)=>Promise<any>;         // resolve depois que o processo saiu
  cancel: (role: Role)=>any;                // interrompe um início em andamento
  keeps: (role: Role)=>Promise<boolean>;    // true: dá para carregar este papel sem descarregar o outro
  remote: (role: Role)=>boolean;            // modelo por API ou CLI: não ocupa a placa e o revezamento não o liga nem desliga
  why?: (role: Role)=>string;               // motivo da última parada não pedida (vigia, falha), para a conversa explicar
  onChange?: ()=>void;
};
// 8300–8419 são dos proxies locais de cada motor: uma faixa própria mantém as conversas salvas no navegador.
const PORTS=Object.freeze({first:8420,last:8459});
// Pela rede: dentro da faixa que a regra de firewall do compartilhamento aceita (8181–8280), no fim dela para a porta se repetir.
const SHARE_PORTS=Object.freeze({first:8240,last:8280});
const ROLES: Role[]=['main','reviewer'];
const LABELS: Record<Role,string>={main:'Principal',reviewer:'Revisor'};
const other=(role: Role): Role=>role==='main'?'reviewer':'main';

function createRelay(deps: Deps) {
  let current: Role=deps.target('main')||!deps.target('reviewer')?'main':'reviewer';
  let switching: {role: Role; since: number; cancelled: boolean; abort: ()=>void}|null=null,error='',inflight=0,closed=false;
  const changed=()=>{try{deps.onChange?.();}catch{}};
  function status() {
    const roles: any={};
    for(const role of ROLES)roles[role]={...deps.info(role),ready:!!deps.target(role),why:deps.target(role)?'':String(deps.why?.(role)||'')};
    return {current,switching:switching?{role:switching.role,seconds:Math.round((Date.now()-switching.since)/1000)}:null,error,roles};
  }
  // Começa já na chamada: quem chama lê o andamento em status(). A promessa nunca rejeita; o motivo fica em error.
  function switchTo(role: Role): Promise<void> {
    if(!ROLES.includes(role))throw Error('Função inválida.');
    if(closed)throw Error('O revezamento foi desligado.');
    if(switching)throw Error('Aguarde a troca em andamento.');
    if(inflight)throw Error('O modelo ainda está respondendo. Espere ou pare a resposta antes de trocar.');
    error='';
    if(deps.target(role)){current=role;changed();return Promise.resolve();}
    if(deps.remote(role)){error=`O ${LABELS[role]} é por API ou CLI: inicie-o no launcher.`;return Promise.resolve();}
    const job=switching={role,since:Date.now(),cancelled:false,abort:()=>{}},rest=other(role);
    // A conta de memória pode demorar: interromper não espera por ela.
    const aborted=new Promise<never>((_,no)=>{job.abort=()=>no(Error('Troca interrompida.'));});aborted.catch(()=>{});
    const check=()=>{if(job.cancelled)throw Error('Troca interrompida.');};
    changed();
    return (async()=>{
      try{
        if(deps.target(rest)&&!deps.remote(rest)){
          const keep=await Promise.race([deps.keeps(role).catch(()=>false),aborted]);
          check();
          if(!keep)await deps.stop(rest);
          check();
        }
        await deps.start(role);
        check();
        current=role;
      }catch(e: any){
        error=job.cancelled?'Troca interrompida.':`O ${LABELS[role]} não carregou: ${String(e?.message||e)}`;
        if(deps.target(rest))current=rest;else if(deps.target(role))current=role;
      }finally{switching=null;changed();}
    })();
  }
  function cancel(): boolean {
    if(!switching)return false;
    switching.cancelled=true;switching.abort();deps.cancel(switching.role);return true;
  }
  return {status,switchTo,cancel,
    // Durante a troca ninguém responde: o modelo que sai pode ainda estar no ar por instantes.
    target:()=>switching?null:deps.target(current),
    track(delta: number){inflight=Math.max(0,inflight+delta);},
    close(){closed=true;cancel();}};
}
module.exports={createRelay,PORTS,SHARE_PORTS,LABELS};
