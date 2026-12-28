'use strict';
// Revisor: um segundo llama-server generativo, local por padrão, para revisar o que o principal escreveu.
// Por padrão roda inteiro no dispositivo escolhido (sem -fit): ou cabe, ou o launcher não inicia. Com fit 'on'
// o llama.cpp divide o modelo entre GPU e CPU; -ncmoe e o cache de especialistas servem a modelos MoE grandes.
const params=require('./params');
const network=require('./network');

const ALIAS='modelo-revisor';
// 8081 é o padrão do campo "Revisor local" do DepTriagem.
const PORTS=Object.freeze({first:8081,last:8089});
const HOST='127.0.0.1';
const DEFAULTS=Object.freeze({device:'',context:'8192',host:HOST,fit:'off',cpuMoe:'',moeCacheMib:''});
// O driver da AMD reinicia quando um lote passa de 2 s na placa. Com o modelo inteiro no Vulkan, 128 passou
// nos testes da RX 6600 e da integrada; 512 derruba modelos densos.
const VULKAN_UBATCH=128;
const DEVICE=/^(?:|cpu|[A-Za-z][A-Za-z0-9_-]{0,62}\d)$/;
// Do perfil do modelo vale só o que não muda onde ele roda nem quanto contexto usa.
const PROFILE_FLAGS=Object.freeze({batch:'-b',ubatch:'-ub',cacheK:'-ctk',cacheV:'-ctv',flash:'-fa',threads:'-t'});

function validateOptions(options: any={}) {
  const device=String(options.device??DEFAULTS.device).trim();
  if(!DEVICE.test(device))throw Error('Dispositivo do revisor inválido.');
  const context=Number(options.context??DEFAULTS.context);
  if(!Number.isInteger(context)||context<1024||context>131072)throw Error('Contexto do revisor deve ficar entre 1024 e 131072 tokens.');
  const host=String(options.host??DEFAULTS.host);
  if(network.scopeOf(host)===null)throw Error('Endereço de rede do revisor inválido.');
  const fit=String(options.fit??DEFAULTS.fit);
  if(fit!=='on'&&fit!=='off')throw Error('Ajuste automático do revisor inválido.');
  const count=(value: unknown,label: string,max: number)=>{const text=String(value??'').trim();if(text==='')return '';const n=Number(text);if(!Number.isInteger(n)||n<0||n>max)throw Error(`${label} do revisor inválido.`);return n===0?'':String(n);};
  const cpuMoe=count(options.cpuMoe,'Camadas de especialistas na CPU',4096),moeCacheMib=count(options.moeCacheMib,'Cache de especialistas',1048576);
  if((cpuMoe||moeCacheMib)&&device==='cpu')throw Error('Especialistas na CPU e cache MoE só fazem sentido com o revisor numa GPU.');
  return {device,context:String(context),host,fit,cpuMoe,moeCacheMib};
}
function requireModel(model: any) {
  if(model?.decision||(model?.engine||'llamacpp')!=='llamacpp')throw Error('Escolha um modelo GGUF que gere texto para o revisor.');
}
// Argumentos comuns ao servidor e à estimativa de memória.
function memoryArgs(options: any,profile: any={}) {
  const o=validateOptions(options);
  const a=['-c',o.context,'-fit',o.fit];
  // Margem calculada pelo launcher quando há outro modelo na placa; o pedido do usuário não tem esse campo.
  if(o.fit==='on'&&Number.isInteger(options?.fitTarget)&&options.fitTarget>0)a.push('-fitt',String(options.fitTarget));
  if(o.device==='cpu')a.push('-dev','none','-ngl','0');
  else {if(o.device)a.push('-dev',o.device);if(o.fit==='off')a.push('-ngl','999');}
  if(o.cpuMoe)a.push('-ncmoe',o.cpuMoe);
  if(o.moeCacheMib)a.push('--moe-cache-mib',o.moeCacheMib);
  for(const [key,flag] of Object.entries(PROFILE_FLAGS)) {
    let value=String(profile?.[key]??'').trim();
    if(key==='ubatch'&&/^vulkan/i.test(o.device))value=String(Math.min(Number(value)||VULKAN_UBATCH,VULKAN_UBATCH));
    if(value&&value!=='auto')a.push(flag,value);
  }
  return a;
}
// Os mesmos argumentos com o plano que o llama-fit-params achou no lugar do ajuste automático, só para estimar.
function plannedArgs(options: any,profile: any,plan: any) {
  const a=memoryArgs({...options,fit:'off'},profile);
  a[a.indexOf('-c')+1]=String(plan.ctx);a[a.indexOf('-ngl')+1]=plan.ngl==='all'?'999':plan.ngl;
  return [...a,...(plan.ts?['-ts',plan.ts]:[]),...(plan.ot?['-ot',plan.ot]:[])];
}
function serverArgs(model: any,options: any,port: number,profile: any={},keyPath: string | null=null) {
  requireModel(model);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Porta do revisor inválida.');
  // O esforço fica fora de memoryArgs: o llama-fit-params não conhece essas opções.
  const {host}=validateOptions(options);
  if(host!==HOST&&!keyPath)throw Error('Chave de API obrigatória na rede.');
  return ['-m',model.path,...memoryArgs(options,profile),...params.effortArgs(profile),'--parallel','1','--alias',ALIAS,'--host',host,'--port',String(port),...(host!==HOST?['--api-key-file',keyPath]:[])];
}

module.exports={ALIAS,PORTS,HOST,DEFAULTS,VULKAN_UBATCH,validateOptions,requireModel,memoryArgs,plannedArgs,serverArgs};
