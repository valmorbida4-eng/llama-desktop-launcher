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
// O limite real é o do modelo e o da memória; a conta antes de iniciar cuida dos dois.
const MAX_CONTEXT=1048576;
const DEFAULTS=Object.freeze({device:'',context:'8192',host:HOST,fit:'off',cpuMoe:'',moeCacheMib:'',extraArgs:''});
// O driver da AMD reinicia quando um lote passa de 2 s na placa. Com o modelo inteiro no Vulkan, 128 passou
// nos testes da RX 6600 e da integrada; 512 derruba modelos densos.
const VULKAN_UBATCH=128;
const DEVICE=/^(?:|cpu|[A-Za-z][A-Za-z0-9_-]{0,62}\d)$/;
// Do perfil do modelo vale só o que não muda onde ele roda nem quanto contexto usa.
const PROFILE_FLAGS=Object.freeze({batch:'-b',ubatch:'-ub',cacheK:'-ctk',cacheV:'-ctv',flash:'-fa',threads:'-t'});

// Nos argumentos extras, o que já tem campo no card ou vem do perfil: repetido, a conta de memória e o endereço
// mostrado deixariam de valer (e o microbatch passaria do limite do Vulkan).
const OWN_FLAGS=new Set(['-c','--ctx-size','-dev','--device','-fit','--fit','-fitt','--fit-target','-ngl','--gpu-layers','--n-gpu-layers',
  '-ncmoe','--n-cpu-moe','-cmoe','--cpu-moe','--moe-cache-mib','-ub','--ubatch-size']);
// Dos argumentos extras, os que mudam a memória e o llama-fit-params aceita. Os outros ele recusaria.
const MEMORY_FLAGS=new Set(['-b','--batch-size','-ctk','--cache-type-k','-ctv','--cache-type-v','-fa','--flash-attn','--swa-full','-nkvo','--no-kv-offload','-lm','--load-mode',
  '-ot','--override-tensor','-ncffn','--n-cpu-ffn','--no-op-offload','--no-host','-nr','--no-repack','-sm','--split-mode','-ts','--tensor-split','-mg','--main-gpu','-fitc','--fit-ctx',
  '--lora','--lora-scaled','--control-vector','--moe-cache-cpu-share']);
const DRAFT_FLAGS=['-md','--model-draft','--spec-draft-model'];
function extraTokens(text: unknown): string[] {
  const tokens=params.splitExtraArgs(String(text??''));
  for(const token of tokens){const flag=token.split('=')[0];
    if(OWN_FLAGS.has(flag))throw Error(`Argumentos extras do revisor: ${flag} já é definido no card ou no perfil do modelo.`);}
  return tokens;
}
// Uma opção e os valores dela; número negativo é valor, não opção.
function memoryTokens(tokens: string[]): string[] {
  let keep=false;
  return tokens.filter(token=>{if(/^-+[A-Za-z]/.test(token))keep=MEMORY_FLAGS.has(token.split('=')[0]);return keep;});
}
// Modelo rascunho pedido nos extras: o llama-fit-params não o conta.
function draftFile(options: any): string|null {
  const tokens=extraTokens(options?.extraArgs);
  for(let i=0;i<tokens.length;i++){const [flag,...inline]=tokens[i].split('=');if(DRAFT_FLAGS.includes(flag))return inline.length?inline.join('='):tokens[i+1]||null;}
  return null;
}

function validateOptions(options: any={}) {
  const device=String(options.device??DEFAULTS.device).trim();
  if(!DEVICE.test(device))throw Error('Dispositivo do revisor inválido.');
  const context=Number(options.context??DEFAULTS.context);
  if(!Number.isInteger(context)||context<1024||context>MAX_CONTEXT)throw Error(`Contexto do revisor deve ficar entre 1024 e ${MAX_CONTEXT} tokens.`);
  const host=String(options.host??DEFAULTS.host);
  if(network.scopeOf(host)===null)throw Error('Endereço de rede do revisor inválido.');
  const fit=String(options.fit??DEFAULTS.fit);
  if(fit!=='on'&&fit!=='off')throw Error('Ajuste automático do revisor inválido.');
  const count=(value: unknown,label: string,max: number)=>{const text=String(value??'').trim();if(text==='')return '';const n=Number(text);if(!Number.isInteger(n)||n<0||n>max)throw Error(`${label} do revisor inválido.`);return n===0?'':String(n);};
  const cpuMoe=count(options.cpuMoe,'Camadas de especialistas na CPU',4096),moeCacheMib=count(options.moeCacheMib,'Cache de especialistas',1048576);
  if((cpuMoe||moeCacheMib)&&device==='cpu')throw Error('Especialistas na CPU e cache MoE só fazem sentido com o revisor numa GPU.');
  const extraArgs=String(options.extraArgs??'').trim();extraTokens(extraArgs);
  return {device,context:String(context),host,fit,cpuMoe,moeCacheMib,extraArgs};
}
const ENGINES=['llamacpp','strata'];
function requireModel(model: any) {
  if(!model||model.decision||!ENGINES.includes(model.engine||'llamacpp'))throw Error('Escolha para o revisor um GGUF que gere texto ou uma configuração do Strata/PolyStrata.');
}
// Argumentos comuns ao servidor e à estimativa de memória. full: com todos os argumentos extras (só o servidor aceita).
function memoryArgs(options: any,profile: any={},full=false) {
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
  // Por último, para valer sobre o perfil.
  const extra=extraTokens(o.extraArgs);
  return [...a,...(full?extra:memoryTokens(extra))];
}
// Os mesmos argumentos com o plano que o llama-fit-params achou no lugar do ajuste automático, só para estimar.
function plannedArgs(options: any,profile: any,plan: any) {
  const a=memoryArgs({...options,fit:'off'},profile);
  a[a.indexOf('-c')+1]=String(plan.ctx);a[a.indexOf('-ngl')+1]=plan.ngl==='all'?'999':plan.ngl;
  return [...a,...(plan.ts?['-ts',plan.ts]:[]),...(plan.ot?['-ot',plan.ot]:[])];
}
// No Strata/PolyStrata o contexto vem do card; a reserva de VRAM, o KV e o resto, do perfil do modelo.
function strataSettings(options: any,profile: any,model: any,info: any) {
  const accepts=model.distribution==='PolyStrata'||!!require('./strata_run').valueOf(info?.args,'strataContext');
  return accepts?{...profile,strataContext:validateOptions(options).context}:{...profile};
}
function serverArgs(model: any,options: any,port: number,profile: any={},keyPath: string | null=null) {
  requireModel(model);if((model.engine||'llamacpp')!=='llamacpp')throw Error('Este motor usa o comando próprio dele.');
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Porta do revisor inválida.');
  // O esforço e o limite do raciocínio ficam fora de memoryArgs: o llama-fit-params não conhece essas opções.
  const {host,extraArgs}=validateOptions(options);
  if(host!==HOST&&!keyPath)throw Error('Chave de API obrigatória na rede.');
  if(model.projector)params.checkVision(profile,extraArgs);
  return ['-m',model.path,...params.reasoningArgs(profile,extraTokens(extraArgs)),...memoryArgs(options,profile,true),...params.visionArgs(model,profile,'reviewer',extraArgs),'--parallel','1','--alias',ALIAS,'--host',host,'--port',String(port),...(host!==HOST?['--api-key-file',keyPath]:[])];
}

module.exports={ENGINES,MAX_CONTEXT,strataSettings,ALIAS,PORTS,HOST,DEFAULTS,VULKAN_UBATCH,validateOptions,requireModel,memoryArgs,plannedArgs,serverArgs,draftFile};
