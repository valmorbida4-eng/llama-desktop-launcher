'use strict';
(() => {
type DomControl = HTMLElement & HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement & HTMLDetailsElement;
const $=(id: string): DomControl => { const element=document.getElementById(id); if(!element) throw Error("Elemento não encontrado: " + id); return element as DomControl; };
let snapshot,activePath='',currentView=null,guidance=null,updateState=null;

// O cartão do firewall só existe no Windows: renumera os visíveis, na ordem, mantendo "NN · TÍTULO".
function showView(view){
  currentView=view;
  for(const name of ['llama','models','monitor','settings','onboarding'])$(`${name}-view`).hidden=name!==view;
  $('nav-llama').classList.toggle('active',view==='llama');
  $('nav-models').classList.toggle('active',view==='models');
  $('nav-settings').classList.toggle('active',view==='settings');
  $('nav-monitor').classList.toggle('active',view==='monitor');
  monitorTick();if(view==='llama')showMemoryWarning();
}
function message(text,error=false){const box=currentView==='onboarding'?$('onboarding-message'):currentView==='settings'?$('settings-message'):currentView==='monitor'?$('monitor-message'):$('message');box.textContent=text;box.classList.toggle('error',error);}
async function action(fn){try{await fn();}catch(e){message(plainError(e),true);}}
// Painel de parâmetros montado a partir do esquema do motor do modelo (params.ts no processo principal).
// Valor '' = automático. Campos que não se aplicam ficam recolhidos, com o motivo, e vão vazios ao salvar.
let schema: ParameterSchema | null=null,values: Record<string, string>={},schemaPath='',schemaSeq=0,fitRunning=false;
const toggleText={on:'ligado',off:'desligado'};
const effortText: Record<string, string>={off:'Desligado',none:'Nenhum',minimal:'Mínimo',low:'Baixo',medium:'Médio',high:'Alto',xhigh:'Muito alto',max:'Máximo'};
const defaultProfiles: Record<string, Record<string, string>>={llamacpp:{context:'4096'},vllm:{context:'4096'},strata:{},basalt:{context:'32768',basaltKv:'int8'},ninfer:{context:'32768'}};
function normalized(v: any){const out: Record<string, string>={};for(const [k,x] of Object.entries(v||{}))out[k]=x==null?'':String(x);if(out.gpuLayers==='auto')out.gpuLayers='';if(out.flash==='auto')out.flash='';return out;}
// Perfis por modelo e tipo de motor (config.engineProfiles[caminho][tipo]). Sem perfil salvo, vale o padrão do motor.
type EngineEntry={dir: string; key: string; keyLabel: string; label: string; release?: string; main: boolean; name?: string; url?: string};
function installedEngines(): EngineEntry[]{return snapshot?.llamaEngines||[];}
function engineKeyOf(dir: string){const found=installedEngines().find(e=>e.dir===dir);return found?found.key:dir&&dir===snapshot?.config?.engineDir?String(snapshot?.mainEngineKey||''):'';}
function profileKeyFor(m: any,dir: string){return (m?.engine||'llamacpp')==='llamacpp'?engineKeyOf(dir):String(m.engine);}
function keyLabel(key: string){return installedEngines().find(e=>e.key===key)?.keyLabel||({vllm:'vLLM',strata:'Strata',basalt:'Basalt',ninfer:'NInfer'} as Record<string,string>)[key]||key.toUpperCase();}
function savedProfileFor(m: any,dir: string){const key=profileKeyFor(m,dir);return key&&snapshot?.config?.engineProfiles?.[m.path]?.[key]||null;}
function defaultProfile(m: any){const engine=m?.engine||'llamacpp';return snapshot?.profileDefaults?.[engine]||defaultProfiles[engine]||{};}
function profileOrDefault(m: any,dir: string){return normalized(savedProfileFor(m,dir)||defaultProfile(m));}
function mainEngineDir(){return String(snapshot?.config?.engineDir||'');}
// Motor salvo com o modelo (Configurações › 03), se ainda estiver instalado.
function modelEngineDir(m: any){const saved=String(snapshot?.config?.modelEngines?.[m?.path]||'').toLowerCase();return saved?installedEngines().find(e=>e.dir.toLowerCase()===saved)?.dir||'':'';}
// Grava o modelo escolhido; o launcher passa para o motor salvo com ele, se houver.
async function chooseModel(path: string){const before=mainEngineDir(),s=await window.llama.selectModel(path);
  if(s.engineHeld){message(`Este modelo foi salvo com outro motor, que entra no próximo início dele. ${s.engineHeld}`,true);return;}
  if($('model').value!==path)return;
  if(s.config.engineDir!==before){await refresh(path);$('settings-engine').value=mainEngineDir();updateModelDetail();const e=installedEngines().find(x=>x.dir===mainEngineDir());message(`Motor deste modelo: ${e?.label||keyLabel(engineKeyOf(mainEngineDir()))}.`);}}
function settingsEngineDir(){const m=selectedSettingsModel();if((m?.engine||'llamacpp')!=='llamacpp')return '';return $('settings-engine').value||mainEngineDir();}
function settings(): Record<string, string> {
  const v: Record<string, string>={...values};
  for(const f of schema?.fields||[]){if(!f.applicable){v[f.key]='';continue;}const auto=document.getElementById('a-'+f.key) as HTMLInputElement|null,control=document.getElementById('p-'+f.key) as HTMLInputElement|null;if(!auto||!control)continue;v[f.key]=auto.checked?'':control.value.trim();}
  return v;
}
function applySettings(v: any){values={...values,...normalized(v)};dirty=true;if(schema)renderParams(schema);}
// Ajustes de 03 ainda não salvos: trocar de modelo ou de motor pergunta antes de descartar.
let dirty=false,editing='',picks: Record<string, string>={};
const PICKS=['model','settings-model','settings-engine','main-engine'];
function rememberPicks(){picks=Object.fromEntries(PICKS.map(id=>[id,$(id).value]));}
function restorePicks(){for(const id of PICKS)if(id in picks)$(id).value=picks[id];}
function askConfirm(text: string, ok='Confirmar'): Promise<boolean>{
  const dialog=document.getElementById('confirm-dialog') as HTMLDialogElement;$('confirm-text').textContent=text;$('confirm-ok').textContent=ok;
  const {promise,resolve}=Promise.withResolvers<boolean>();
  dialog.returnValue='';dialog.addEventListener('close',()=>resolve(dialog.returnValue==='ok'),{once:true});dialog.showModal();return promise;
}
async function discardEdits(){return !dirty||askConfirm(`Os ajustes de ${editing||'este modelo'} em Configurações › 03 ainda não foram salvos. Descartar e trocar?`,'Descartar');}
const visionText: Record<string,string>={on:'Ligada na GPU',cpu:'Ligada na CPU',off:'Desligada'};
function optionLabel(f: ParameterField,value: string){if(f.kind==='toggle')return toggleText[value]||value;if(f.key==='effort')return effortText[value]||value;if(['vision','strataVision'].includes(f.key))return visionText[value]||value;if(f.kind==='model'){const m=snapshot?.models?.find(x=>x.path===value);return m?m.name:value.split(/[\\/]/).pop();}return value;}
function autoText(f: ParameterField){if(!f.auto)return 'Automático: o motor decide.';const shown=['toggle','select'].includes(f.kind)&&f.key!=='effort'?optionLabel(f,f.auto.value):f.auto.value;return `Automático: ${shown} · ${f.auto.source}`;}
function buildControl(f: ParameterField,value: string,blank=false){
  let control: HTMLInputElement|HTMLSelectElement;
  const choices=f.kind==='toggle'?['on','off']:f.options&&['select','model'].includes(f.kind)?f.options:null;
  if(choices){const select=document.createElement('select');if(blank){const none=document.createElement('option');none.value='';none.textContent='—';select.append(none);}select.append(...choices.map(o=>{const opt=document.createElement('option');opt.value=o;opt.textContent=optionLabel(f,o);return opt;}));control=select;}
  else{const input=document.createElement('input');input.type=['int','float'].includes(f.kind)?'number':'text';if(f.min!=null)input.min=String(f.min);if(f.max!=null)input.max=String(f.max);if(f.step!=null)input.step=String(f.step);else if(f.kind==='float')input.step='any';
    if(f.options?.length){const list=document.createElement('datalist');list.id='l-'+f.key;list.append(...f.options.map(o=>{const opt=document.createElement('option');opt.value=o;return opt;}));input.setAttribute('list',list.id);document.body.append(list);}control=input;}
  control.id='p-'+f.key;
  if(value!=='')control.value=value;
  return control;
}
function renderParams(s: ParameterSchema){
  document.querySelectorAll('datalist[id^="l-"]').forEach(x=>x.remove());
  const groups=$('param-groups'),unavailable=$('param-unavailable-list');groups.replaceChildren();unavailable.replaceChildren();
  const facts=$('model-facts');facts.replaceChildren(...(s.readOnly||[]).map(r=>{const chip=document.createElement('span');const b=document.createElement('b');b.textContent=r.label;chip.append(b,` ${r.value}`);return chip;}));facts.hidden=!s.readOnly?.length;
  const byGroup=new Map<string, HTMLElement>();let missing=0;
  for(const f of s.fields){
    const value=values[f.key]??'',box=document.createElement('div');box.className='param';box.dataset.key=f.key;
    const head=document.createElement('div');head.className='param-head';const label=document.createElement('label');label.htmlFor='p-'+f.key;label.textContent=f.label;const flag=document.createElement('span');flag.textContent=f.flag;label.append(' ',flag);head.append(label);
    const note=document.createElement('small');note.className='param-note';
    if(!f.applicable){box.classList.add('disabled');const control=buildControl(f,'',true);control.value='';control.disabled=true;note.textContent=f.reason||'Não se aplica.';box.append(head,control,note);unavailable.append(box);missing++;continue;}
    const autoLabel=document.createElement('label');autoLabel.className='auto-toggle';const auto=document.createElement('input');auto.type='checkbox';auto.id='a-'+f.key;auto.checked=value==='';autoLabel.append(auto,' Auto');head.append(autoLabel);
    // Esforço não tem um padrão conhecido: em Auto fica '—', sem parecer que é a primeira opção.
    const control=buildControl(f,value,f.key==='effort');
    const sync=()=>{control.disabled=auto.checked;note.textContent=[autoText(f),f.hint,f.serverOnly?'Só no servidor.':''].filter(Boolean).map(t=>t.replace(/[.]?$/,'.')).join(' ');
      if(auto.checked&&f.auto&&!(control instanceof HTMLSelectElement))(control as HTMLInputElement).placeholder=f.auto.value;
      if(auto.checked&&control instanceof HTMLSelectElement){const match=[...control.options].find(o=>o.value===f.auto?.value);control.value=match?match.value:control.options[0]?.value||'';}};
    auto.onchange=()=>{if(!auto.checked&&f.key==='effort'&&!control.value)(control as HTMLSelectElement).selectedIndex=1;if(!auto.checked&&control instanceof HTMLInputElement&&!control.value&&f.auto&&/^[\d.]+$/.test(f.auto.value))control.value=f.auto.value;sync();paramsChanged();};
    control.addEventListener('change',()=>paramsChanged());
    sync();box.append(head,control,note);
    const absent=f.key==='device'&&s.engine==='llamacpp'?missingDevices(value,(f.options||[]).filter(o=>o!=='none')):[];
    if(absent.length){const warn=document.createElement('div');warn.className='resources tight';warn.setAttribute('role','status');const use=document.createElement('button');use.type='button';use.className='secondary small';use.textContent='Usar Automático';
      use.onclick=()=>{auto.checked=true;control.value='';sync();warn.remove();paramsChanged();};warn.append(missingDeviceText(absent)+' ',use);box.append(warn);}
    let group=byGroup.get(f.group);if(!group){const set=document.createElement('fieldset');set.className='param-group';const legend=document.createElement('legend');legend.textContent=f.group;const grid=document.createElement('div');grid.className='fields';set.append(legend,grid);groups.append(set);byGroup.set(f.group,grid);group=grid;}
    group.append(box);
  }
  $('param-unavailable').hidden=!missing;$('param-unavailable-title').textContent=`Não se aplicam a este modelo (${missing})`;
}
// Recalcula o esquema quando um valor muda (alguns campos dependem de outros, como -fitc do contexto).
let changeTimer: any=null;
function paramsChanged(){values=settings();dirty=true;clearTimeout(changeTimer);changeTimer=setTimeout(()=>loadSchema(false).catch(e=>message(e.message,true)),200);}
// Receita do fork (Avalon, tandem.cpp) para o modelo escolhido: preenche os campos; o usuário salva.
let recipe: {title: string; note: string; settings: Record<string, string>} | null=null;
async function loadRecipe(m: any){
  recipe=typeof window.llama.engineRecipe==='function'&&(m.engine||'llamacpp')==='llamacpp'?await window.llama.engineRecipe(m.path,settingsEngineDir()):null;
  if(m.path!==selectedSettingsModel()?.path)return;
  $('recipe-card').hidden=!recipe;if(recipe){$('recipe-title').textContent=recipe.title;$('recipe-note').textContent=recipe.note;}
}
async function loadSchema(withFit: boolean){
  const m=selectedSettingsModel();if(!m){schema=null;$('param-groups').replaceChildren();$('param-unavailable').hidden=true;$('model-facts').hidden=true;return;}
  const seq=++schemaSeq;const current=settings(),dir=settingsEngineDir();
  const next=await window.llama.parameterSchema(m.path,current,dir);
  loadRecipe(m).catch(()=>{});
  if(seq!==schemaSeq||m.path!==selectedSettingsModel()?.path||dir!==settingsEngineDir())return;
  const before=JSON.stringify((schema?.fields||[]).map(f=>[f.key,f.applicable,f.auto?.value,(f.options||[]).join()]));
  schema=next;values=current;
  if(before!==JSON.stringify(next.fields.map(f=>[f.key,f.applicable,f.auto?.value,(f.options||[]).join()])))renderParams(next);
  if(withFit&&next.engine==='llamacpp'&&snapshot?.engineReady)computeFit(false);
}
async function computeFit(explicit: boolean){
  const m=selectedSettingsModel();if(!m||(m.engine||'llamacpp')!=='llamacpp'||fitRunning)return;
  fitRunning=true;$('fit-values').disabled=true;if(explicit)$('tuning-message').textContent='Calculando os valores automáticos com llama-fit-params…';
  try{const dir=settingsEngineDir(),next=await window.llama.fitValues(m.path,settings(),dir);if(m.path===selectedSettingsModel()?.path&&dir===settingsEngineDir()){schema=next;renderParams(next);if(explicit)$('tuning-message').textContent=next.notice||'Valores automáticos atualizados: aparecem nos campos marcados como Auto.';}}
  catch(e){if(explicit)throw e;}
  finally{fitRunning=false;updateEngineControls();}
}

function selected(){return snapshot?.models?.find(m=>m.path===$('model').value);}
function selectedSettingsModel(){return snapshot?.models?.find(m=>m.path===$('settings-model').value)||selected();}
function engineOf(m){return snapshot?.engines?.find(e=>e.id===(m?.engine||'llamacpp'));}
function readyFor(m){return !!m&&!!engineOf(m)?.ready;}
function anyEngineReady(s){return !!s?.engines?.some(e=>e.ready);}
function updateEngineControls(){
  const s=snapshot;if(!s)return;const m=selected(),busy=s.running||s.chatRunning,llama=!m||(m.engine||'llamacpp')==='llamacpp';
  $('start-server').disabled=!readyFor(m)||busy;$('launch').disabled=s.running?!s.active:!readyFor(m)||s.chatRunning;
  $('chat-target').disabled=!!s.chatRunning;$('start-chat').disabled=chatTarget()==='conjunto'?!!s.chatRunning:s.running?!!s.chatRunning:!llama||!s.engineReady||!s.models.length||busy;$('open-cli-terminal').disabled=!llama||!s.engineReady||!s.models.length||busy;
  const sm=selectedSettingsModel(),engineId=sm?.engine||'llamacpp',tuning=!$('cancel-tune').hidden;
  const beside=!!(s.decider?.running||s.reviewer?.running);
  const hints: string[]=s.runHints||[];$('run-hints').hidden=!hints.length;$('run-hints').textContent=hints.join('\n');
  const fixed=['strata','basalt','ninfer'].includes(engineId);$('recommend').disabled=!sm||fixed;$('tune').disabled=!sm||fixed||tuning||busy||beside||!readyFor(sm);$('fit-values').disabled=!sm||engineId!=='llamacpp'||!s.engineReady||fitRunning||tuning;
  $('tune-description').textContent=beside&&!fixed?'Pare o revisor e o decisor antes do autotuning: modelos ao lado falseiam a medição e podem derrubar os dois.':engineId==='strata'?'O Strata e o PolyStrata não têm autotuning: quantização, contexto e GPU vêm da configuração do instalador deles.':fixed?`O ${engineOf(sm)?.label||engineId} não tem autotuning: ajuste contexto, cache KV e decodificação especulativa nos campos do perfil.`:engineId==='vllm'?'Sobe o vLLM várias vezes com valores diferentes e mede tokens/s. Cada tentativa recarrega o modelo: leva vários minutos.':'Mede com llama-bench e, se sobrar tempo, com um llama-server curto (especulativa, threads de prompt, cache MoE).';
  $('fit-values-card').hidden=engineId!=='llamacpp';
  if(isRemoteOrigin(s,'main')){setStartState('main');$('open-cli-terminal').disabled=true;$('start-chat').disabled=chatTarget()==='conjunto'?!!s.chatRunning:!s.running||!!s.chatRunning;}
}
function fillModelSelectors(models,preferred,keepSettings=false){for(const id of ['model','settings-model']){const select=$(id),own=id==='settings-model'&&keepSettings&&dirty?select.value:'',previous=own||preferred||$('model').value;const empty=document.createElement('option');empty.value='';empty.textContent=models.length?'Selecione um modelo':snapshot?.modelsLoading?'Lendo os modelos…':'Nenhum modelo instalado';select.replaceChildren(empty,...models.map(m=>{const o=document.createElement('option');o.value=m.path;o.textContent=m.name;return o;}));if(models.some(m=>m.path===previous))select.value=previous;else select.value='';}}
function updateModelDetail(){const m=selected();if(!m){const count=snapshot?.models?.length||0;const hint=count?`Escolha um dos ${count} modelos encontrados na lista acima.`:snapshot?.modelsLoading?'Lendo as pastas de modelos. A lista aparece quando terminar.':'Nenhum GGUF encontrado. Configure uma pasta ou veja as sugestões compatíveis.';$('model-detail').textContent=hint;$('settings-model-detail').textContent=hint;activePath='';schemaPath='';schema=null;values={};dirty=false;editing='';rememberPicks();loadSchema(false).catch(()=>{});updateEngineControls();return;}
  const engine=engineOf(m),engineText=engine?` · ${engine.label}${engine.ready?'':' (motor pendente)'}`:'';
  const note=m.engine==='strata'?` · quantização e GPU vêm da configuração do Strata${m.distribution==='PolyStrata'?`; Sessões simultâneas não se aplicam ao PolyStrata (a configuração dele usa ${m.parallel||1})`:''}`:'';
  const detail=`${m.size?`${(m.size/1024**3).toFixed(2)} GB · `:''}${m.path}${m.projector?' · projetor multimodal':''}${engineText}${note}`;$('model-detail').textContent=detail;fillEngineSelects();updateEngineControls();activePath=m.path;
  const dir=settingsEngineDir(),target=`${m.path}|${dir}`,key=profileKeyFor(m,dir),saved=!!savedProfileFor(m,dir);
  $('settings-model-detail').textContent=`${m.name} · ${key?`perfil para ${keyLabel(key)}${saved?' (salvo)':': ainda não salvo, os campos mostram o ajuste padrão deste motor'}`:'instale um motor llama.cpp para salvar o perfil'}.`;
  if(schemaPath!==target){schemaPath=target;schema=null;values=profileOrDefault(m,dir);dirty=false;editing=`${m.name}${key?` · ${keyLabel(key)}`:''}`;$('param-groups').replaceChildren();$('param-unavailable').hidden=true;$('tune-results').hidden=true;$('save-message').textContent='';loadSchema(true).catch(e=>message(e.message,true));}
  rememberPicks();}
// Motor do principal (tela Llama) e motor do perfil editado (Configurações). vLLM e Strata têm um motor só.
function engineOptionsFor(m: any){
  if((m?.engine||'llamacpp')!=='llamacpp'){const label=engineOf(m)?.label||m.engine;return [option('',label)];}
  const list=installedEngines();
  if(!list.length)return [option('','Nenhum motor llama.cpp instalado')];
  // Curto para caber ao lado do modelo: tipo, build e se há perfil salvo. O caminho fica no título.
  return list.map(e=>{const o=option(e.dir,`${e.keyLabel||e.label}${e.release?` · ${e.release}`:''}${m&&snapshot?.config?.engineProfiles?.[m.path]?.[e.key]?' · perfil salvo':m?' · ajuste padrão':''}${m&&e.dir===modelEngineDir(m)?' · motor do modelo':''}`);o.title=`${e.label} · ${e.dir}`;return o;});
}
function fillEngineSelects(){
  showMainDevice();
  const s=snapshot;if(!s)return;
  const main=$('main-engine'),m=selected(),llama=(m?.engine||'llamacpp')==='llamacpp';
  // Pasta do principal sem llama-server (apagada, antivírus): mostra o aviso e deixa escolher outro motor instalado.
  const lost=llama&&!!mainEngineDir()&&!installedEngines().some(e=>e.dir===mainEngineDir()),choices=installedEngines().length+(lost?1:0);
  main.replaceChildren(...(lost&&installedEngines().length?[option('','Motor do principal não encontrado: escolha outro')]:[]),...engineOptionsFor(m));main.value=llama&&!lost?mainEngineDir():'';
  main.disabled=!llama||choices<2||!!(s.running||s.chatRunning);
  main.title=!llama?'Este modelo roda no próprio motor.':choices<2?'Só há um motor llama.cpp instalado. Baixe outro tipo em Configurações › 01.':s.running||s.chatRunning?'Pare o servidor e a conversa antes de trocar o motor.':'';
  const sm=selectedSettingsModel(),box=$('settings-engine'),previous=box.value,smLlama=(sm?.engine||'llamacpp')==='llamacpp';
  box.replaceChildren(...engineOptionsFor(sm));
  box.value=smLlama?(installedEngines().some(e=>e.dir===previous)?previous:modelEngineDir(sm)||mainEngineDir()):'';
  box.disabled=!smLlama||installedEngines().length<2;
  box.title=!smLlama?'Este modelo roda no próprio motor.':installedEngines().length<2?'Só há um motor llama.cpp instalado. Baixe outro tipo em Configurações › 01 para ter um perfil para ele.':'';
  for(const select of [main,box])explainDisabled(select);
  // Nota da tela Llama: qual perfil vai valer ao iniciar.
  const note=$('main-profile');note.hidden=!m;if(!m)return;
  const dir=llama?mainEngineDir():'',key=profileKeyFor(m,dir),saved=savedProfileFor(m,dir);
  note.classList.toggle('default',!saved);
  $('main-profile-text').textContent=lost&&installedEngines().length?'O motor do principal não foi encontrado nesta pasta: escolha outro em Motor.':!key?'Instale um motor llama.cpp em Configurações para iniciar este modelo.':saved?`Usa o perfil salvo para ${keyLabel(key)}${profileSummary(saved)}.`:`Sem perfil salvo para ${keyLabel(key)}: usa o ajuste padrão deste motor${profileSummary(defaultProfile(m))||' (o motor decide tudo)'}.`;
}
function profileSummary(p: any){const v=normalized(p),parts=[v.context?`contexto ${v.context}`:'',v.device?`dispositivo ${v.device==='cpu'?'CPU':v.device}`:'',v.gpuLayers?`${v.gpuLayers} camadas na GPU`:'',v.ubatch?`microbatch ${v.ubatch}`:'',v.cpuMoe?`${v.cpuMoe} camadas MoE na CPU`:''].filter(Boolean);return parts.length?` · ${parts.join(' · ')}`:'';}
function bytes(value){if(value==null||!Number.isFinite(Number(value)))return '—';const n=Number(value);if(n<=0)return '0 B';const units=['B','KB','MB','GB','TB'];let x=n,unit=0;while(x>=1024&&unit<units.length-1){x/=1024;unit++;}return `${x.toFixed(unit?1:0)} ${units[unit]}`;}
function renderGuidance(data){guidance=data||null;if(!data){$('guidance-summary').textContent='Não foi possível carregar as recomendações agora.';$('suggestions').replaceChildren();return;}
  const h=data.hardware||{};$('models-memory').textContent=bytes(h.memoryBytes);$('models-cpu').textContent=`${h.logicalCores||'—'} threads`;$('disk-space').textContent=bytes(data.availableDiskBytes);$('guidance-summary').textContent=data.summary||`Sugestões com base em ${h.cpu||'este hardware'} (${h.platform||''} ${h.arch||''}).`;
  const list=$('suggestions');list.replaceChildren();for(const item of data.suggestions||[]){const card=document.createElement('article');card.className='suggestion';const title=document.createElement('strong');title.textContent=item.title||'Sugestão';const detail=document.createElement('p');detail.textContent=item.detail||'';card.append(title,detail);const actions=document.createElement('div');actions.className='suggestion-actions';if(item.buttonText&&item.kind){const hfBtn=document.createElement('button');hfBtn.type='button';hfBtn.className='secondary small';hfBtn.textContent=item.buttonText;hfBtn.onclick=()=>action(()=>window.llama.openHF(item.kind));actions.append(hfBtn);}if(item.exampleUrl){const exBtn=document.createElement('button');exBtn.type='button';exBtn.className='ghost small';exBtn.textContent=`Sugestão: ${item.exampleName||'exemplo'} ↗`;exBtn.onclick=()=>action(()=>window.llama.openModelExample(item.exampleUrl));actions.append(exBtn);}if(actions.childNodes.length)card.append(actions);list.append(card);}
  $('local-count').textContent=String(snapshot?.models?.length||0);$('engine-badge').textContent=snapshot?.engineReady?'Motor pronto':'Motor pendente';
  const local=$('local-models');local.replaceChildren();if(snapshot?.models?.length){const det=document.createElement('details');det.id='local-models-details';det.open=localStorage.getItem('launcher.collapse.local-models')==='open';det.ontoggle=()=>localStorage.setItem('launcher.collapse.local-models',det.open?'open':'closed');const title=document.createElement('summary');title.textContent=TEXTS.localFound(snapshot.models.length);det.append(title);local.append(det);for(const m of snapshot.models){const row=document.createElement('div');row.className='local-model-row';const info=document.createElement('span');info.textContent=`${m.name} · ${(m.size/1024**3).toFixed(2)} GB${m.decision?' · modelo de decisão':''}`;const choose=document.createElement('button');choose.className='secondary small';choose.textContent=m.decision?'Usar no Decisor':'Usar modelo';choose.onclick=m.decision?()=>{if(!snapshot?.decider?.running)$('decider-model').value=m.path;showView('llama');reveal('decider-card');}:()=>action(async()=>{ $('model').value=m.path;$('settings-model').value=m.path;updateModelDetail();await chooseModel(m.path);showView('llama');});row.append(info,choose);det.append(row);}}
  if(h.gpuName){const gpu=document.createElement('div');gpu.className='hardware-note';gpu.textContent=`GPU detectada: ${h.gpuName}${h.gpuMemoryBytes?` · ${bytes(h.gpuMemoryBytes)} VRAM`:''}`;list.prepend(gpu);}
  const advice=$('engine-advice');advice.replaceChildren();for(const item of data.engines||[]){const card=document.createElement('article');const title=document.createElement('strong');title.textContent=item.title;const detail=document.createElement('p');detail.textContent=item.detail;const actions=document.createElement('div');actions.className='actions';for(const link of item.links||[]){const button=document.createElement('button');button.type='button';button.className='secondary small';button.textContent=link.label;button.onclick=()=>action(()=>window.llama.openEngineLink(link.kind));actions.append(button);}card.append(title,detail,actions);advice.append(card);}
  if(data.caution){const caution=document.createElement('p');caution.className='guidance-caution';caution.textContent=data.caution;list.append(caution);}
  $('analyze-model').disabled=!snapshot?.engineReady||!snapshot?.models?.length;$('copy-guidance-prompt').disabled=!data.prompt;
}
function showUpdate(info?){
  if(info)updateState=info;const u=updateState;
  $('update-badge').textContent=snapshot?.appVersion?'v'+snapshot.appVersion:'—';
  $('update-available').hidden=!u?.available;if(u?.available)$('update-available').textContent=`v${u.version} disponível`;
  $('install-update').hidden=!u?.available||!u.asset;$('install-update').textContent=snapshot?.platform==='darwin'?'Baixar atualização':'Baixar e instalar';
  $('update-release').hidden=!u?.available;if(u?.available)$('update-release').setAttribute('href',u.url);
  $('update-notes').hidden=!u?.available||!u.notes;$('update-notes').textContent=u?.available?u.notes:'';
  $('update-status').textContent=!u?'Nenhuma verificação nesta sessão.':u.available?(u.asset?`A versão ${u.version} está disponível. Você usa a ${u.currentVersion}.`:`A versão ${u.version} está disponível, mas não há pacote para este sistema. Use as notas da versão para baixar.`):`Você já usa a versão mais recente (${u.currentVersion}).`;
}
async function updateAction(fn){const box=$('update-message');box.classList.remove('error');try{await fn();}catch(e){box.textContent=plainError(e);box.classList.add('error');}}
async function loadGuidance(){if(typeof window.llama.modelGuidance!=='function')return;try{renderGuidance(await window.llama.modelGuidance());}catch(e){$('guidance-summary').textContent=`Falha ao ler o hardware: ${e.message||e}`;}}
function showKey(text: string){$('key-value').textContent=text;$('key-value').hidden=!text;$('show-key').textContent=text?'Esconder chave':'Mostrar chave';$('show-key').setAttribute('aria-expanded',String(!!text));}
// Selo de uma função: cinza parado, amarelo carregando, verde ativo, vermelho falhou ou parado pelo vigia (motivo na dica).
function roleBadge(card: OriginCard,role: any,activeText=''){
  const b=$(`${card}-badge`),phase=role?.phase||'parado';
  const text=({ativo:activeText||'Em execução',carregando:'Carregando…',falha:'Falhou',vigia:'Parado pelo vigia',parado:'Parado'} as Record<string,string>)[phase];
  if(b.textContent!==text)b.textContent=text;b.title=role?.text||'';
  b.classList.toggle('off',phase==='parado');b.classList.toggle('loading',phase==='carregando');b.classList.toggle('error',phase==='falha'||phase==='vigia');
}
function updateNetwork(){$('network-controls').hidden=$('access-host').value==='127.0.0.1';showKey('');}
function updateReplaceNote(){const id=String($('engine-backend').value||''),family=id.replace(/-.*$/,''),root=String(snapshot?.enginesRoot||'').toLowerCase().replace(/[\\/]+$/,'');
  const old=installedEngines().filter(e=>e.key===family&&root&&e.dir.toLowerCase().startsWith(root)&&/^[\\/]/.test(e.dir.slice(root.length)));
  const note=$('engine-replace-note');note.textContent=old.length?`Se você instalar este motor, ele toma o lugar de ${old.map(e=>e.label).join(' e ')}: a pasta antiga é apagada, e os perfis salvos continuam valendo.`:'';note.hidden=!old.length;}
function updateBackendHint(){updateReplaceNote();const id=$('engine-backend').value;$('engine-backend-hint').textContent=id.startsWith('cuda-')?'Para placas NVIDIA. O download inclui as bibliotecas CUDA; é necessário um driver NVIDIA compatível.':id.startsWith('rocm-')?'Para placas AMD compatíveis com ROCm; requer driver e runtime compatíveis.':id.startsWith('sycl')?'Para GPUs Intel compatíveis com SYCL; pode exigir runtime Intel.':id==='cpu'?'Executa sem aceleração de GPU.':id==='metal'?'Aceleração Apple Metal.':'Aceleração Vulkan; requer driver compatível.';}
function fillBackends(s){const select=$('engine-backend'),previous=select.value,options=s.backendOptions||[];select.replaceChildren(...options.map(item=>{const option=document.createElement('option');option.value=item.id;option.textContent=item.label;return option;}));const desired=options.find(item=>item.id===previous)||options.find(item=>item.id===s.config.engineBackend)||options[0];select.value=desired?.id||'';select.disabled=s.running||s.chatRunning||!options.length;updateBackendHint();}
// Motores llama.cpp baixados (um por tipo) e o escolhido pelo usuário, com acesso à pasta de cada um.
function fillInstalledEngines(s: any){
  const list=$('installed-engines'),engines: EngineEntry[]=s.llamaEngines||[];$('engine-path').hidden=engines.some(e=>e.main);updateReplaceNote();
  if(!engines.length){const empty=document.createElement('small');empty.textContent='Nenhum motor instalado ainda.';list.replaceChildren(empty);return;}
  list.replaceChildren(...engines.map(e=>{const row=document.createElement('div');row.className='folder engine-row';const data=document.createElement('div');data.className='folder-data';
    if(e.main)row.classList.add('main');const title=document.createElement('strong');title.textContent=e.label+(e.main?' · principal':'');const where=document.createElement('small');where.textContent=e.dir;data.append(title,where);
    const rename=document.createElement('button');rename.type='button';rename.className='ghost small';rename.textContent='Nomear';rename.title='Para motores de outros projetos: o nome e a página vão junto na combinação exportada.';rename.onclick=()=>editEngineName(row,e);
    const open=document.createElement('button');open.type='button';open.className='ghost small';open.textContent='Abrir';open.onclick=()=>action(()=>window.llama.openEngineDir(e.dir));
    row.append(data,rename,open);return row;}));
}
function editEngineName(row: HTMLElement,e: EngineEntry){
  const next=row.nextElementSibling;if(next?.classList.contains('engine-name-form')){next.remove();return;}
  const form=document.createElement('form');form.className='engine-name-form';
  const field=(text: string,value: string,hint: string)=>{const label=document.createElement('label'),input=document.createElement('input');label.textContent=text;input.value=value;input.placeholder=hint;label.append(input);form.append(label);return input;};
  const name=field('Nome do motor',e.name||'','Ex.: PrismML'),url=field('Página do projeto',e.url||'','https://…');name.maxLength=60;url.maxLength=300;
  const done=document.createElement('button');done.className='secondary small';done.textContent='Salvar nome';form.append(done);
  form.onsubmit=ev=>{ev.preventDefault();action(async()=>{await window.llama.setEngineName(e.dir,name.value,url.value);await refresh();message(name.value.trim()?'Nome do motor salvo. Ele vai junto nas combinações feitas com este motor.':'Nome do motor removido.');});};
  row.after(form);name.focus();
}
function fillEngines(s){
  const vllm=s.engines?.find(e=>e.id==='vllm'),strata=s.engines?.find(e=>e.id==='strata'),busy=s.running||s.chatRunning;
  if(vllm){$('vllm-version').textContent=vllm.version?`· ${vllm.version}`:'';$('vllm-badge').textContent=!vllm.supported?'Indisponível':vllm.ready?'Pronto':'Pendente';
    $('vllm-hint').textContent=!vllm.supported?vllm.unsupportedReason:vllm.mode==='venv'?'Linux com GPU NVIDIA (CUDA). O launcher cria um ambiente Python próprio e instala o vLLM com pip; requer python3 e python3-venv. O pacote do pip não traz suporte a AMD ROCm: para AMD, siga a documentação do vLLM e use "Usar ambiente existente".':'Windows pelo Docker Desktop com backend WSL2 e GPU NVIDIA. O launcher baixa a imagem oficial vllm/vllm-openai (cerca de 10 GB).';
    $('vllm-detail').textContent=vllm.detail||(vllm.mode==='venv'?'Nenhum ambiente selecionado':'—');
    $('install-vllm').hidden=!vllm.supported;$('install-vllm').disabled=busy;$('install-vllm').textContent=vllm.mode==='docker'?'Baixar imagem do vLLM':'Instalar vLLM';
    $('select-vllm').hidden=vllm.mode!=='venv';$('select-vllm').disabled=busy;$('refresh-engines').hidden=vllm.mode!=='docker';}
  if(strata){$('strata-badge').textContent=!strata.supported?'Indisponível':strata.ready?'Pronto':'Pendente';$('strata-detail').textContent=strata.detail||'Nenhuma pasta selecionada';
    $('strata-hint').textContent=strata.supported?'Instale pelo instalador oficial (START-HERE.bat ou setup.sh), configure um modelo e depois escolha a pasta aqui.':strata.unsupportedReason;$('strata-detail').hidden=!!s.strataFolders?.length;
    $('strata-folders').replaceChildren(...(s.strataFolders||[]).map((f: any)=>{const row=document.createElement('div'),data=document.createElement('div'),name=document.createElement('strong'),where=document.createElement('small'),remove=document.createElement('button');
      row.className='folder';data.className='folder-data';name.textContent=f.label;where.textContent=f.dir;data.append(name,where);remove.className='ghost small';remove.textContent='Tirar da lista';remove.disabled=busy;
      remove.onclick=()=>action(async()=>{await window.llama.removeStrataDir(f.dir);await refresh();message('Pasta tirada da lista. Nada foi apagado do disco.');});row.append(data,remove);return row;}));
    $('import-strata-launch').hidden=!strata.supported||!strata.ready;$('import-strata-launch').disabled=busy;$('select-strata').hidden=!strata.supported;$('select-strata').disabled=busy;}
  for(const id of ['basalt','ninfer']){const e=s.engines?.find(x=>x.id===id);if(!e)continue;
    $(`${id}-badge`).textContent=!e.supported?'Indisponível':e.ready?'Pronto':'Pendente';$(`${id}-detail`).textContent=e.detail||'Nenhuma pasta selecionada';
    if(!e.supported)$(`${id}-hint`).textContent=e.unsupportedReason;$(`select-${id}`).hidden=!e.supported;$(`select-${id}`).disabled=busy;}
}
// Endereços separados por uso: conversa neste computador, conversa pela rede e API. A porta da API muda de papel conforme
// o motor (no llama.cpp abre a conversa dele; no Strata, o monitor), por isso o aviso.
function showAddresses(result){
  const shared=!!result.sharingEndpoint,cloud=!result.browserUrl;
  $('endpoint').hidden=!cloud;$('api-values').hidden=cloud;$('conn-chat').hidden=cloud;
  $('endpoint').textContent=`API: ${result.endpoint} · Modelo API: ${result.modelId}`;
  $('chat-local').textContent=cloud?'':new URL(result.browserUrl).origin+'/';
  $('chat-network-row').hidden=$('chat-network-hint').hidden=$('copy-shared-link').hidden=!shared;
  $('chat-network').textContent=shared?new URL(result.sharingEndpoint).origin+'/':'';
  $('copy-browser-link').hidden=shared;
  $('api-openai').textContent=result.endpoint;$('api-model').textContent=result.modelId;
  const anthropic=['llamacpp','strata'].includes(result.engine);$('api-anthropic-row').hidden=!anthropic;$('api-anthropic').textContent=anthropic?result.endpoint.replace(/\/v1$/,''):'';
  $('api-key-row').hidden=result.scope==='Local';
  const port=new URL(result.endpoint).port;
  $('api-screen-hint').hidden=cloud||result.engine==='llamacpp';$('api-screen-hint').textContent=result.engine==='strata'?`No navegador, a porta ${port} abre o monitor do motor, não a conversa. Não troque o modelo por ele: o launcher não fica sabendo.`:`A porta ${port} é só para programas. Para conversar, use os endereços acima.`;
}
function showConnection(result){$('sharing-controls').hidden=!result?.sharingEndpoint;$('sharing-endpoint').textContent=result?.sharingEndpoint?'API compartilhada: '+result.sharingEndpoint:'';$('connection').hidden=!result;const cloudRole=['reviewer','decider'].map(k=>snapshot?.[k]?.active).find(a=>(a?.origin==='api'||a?.origin==='cli')&&a.scope&&a.scope!=='Local'),fwSource=result&&result.scope!=='Local'?result:cloudRole||snapshot?.relay?.network;$('firewall-controls').hidden=snapshot?.platform!=='win32'||!fwSource;$('runtime-values').hidden=!result?.runtime||!Object.keys(result.runtime).length;if(result?.runtime){const r=result.runtime,parts=[r.context?`contexto ${r.context}`:'',r.gpuLayers?`camadas na GPU ${r.gpuLayers}`:'',r.slots?`sessões ${r.slots}`:'',r.ubatch?`microbatch ${r.ubatch}`:'',r.kvTokens?`cache KV ${r.kvTokens} tokens`:'',r.concurrency?`concorrência máxima ${r.concurrency}x`:''].filter(Boolean);$('runtime-values').textContent=parts.length?`Em uso: ${parts.join(' · ')}`:'';}
  if(result)showAddresses(result);
  if(fwSource)$('firewall-range').value=fwSource.scope==='Tailscale'?'100.64.0.0/10':fwSource.host.split('.').slice(0,3).join('.')+'.0/24';}
async function refresh(preferred?: string){snapshot=await window.llama.state();const s=snapshot;showMemoryWarning();renderAudio(s);$('app-version').textContent='· v'+s.appVersion;$('update-check').checked=s.config.updateCheck!==false;showUpdate(s.update);const old=preferred||s.config.selectedModelPath||$('model').value;
  renderOnboarding(s);renderConjunto(s);renderRelay(s);
  if(currentView===null)showView(s.config.firstRun?'onboarding':(!anyEngineReady(s)||(!s.models.length&&!s.modelsLoading)||!s.config.selectedModelPath)?'settings':'llama');
  $('memory').textContent=bytes(s.hardware.memoryBytes);$('cpu').textContent=`${s.hardware.logicalCores} threads`;$('models-memory').textContent=bytes(s.hardware.memoryBytes);$('models-cpu').textContent=`${s.hardware.logicalCores} threads`;$('local-count').textContent=String(s.models.length);
  $('firewall-rules-card').hidden=s.platform!=='win32';$('platform').textContent=({win32:'Windows',linux:'Linux',darwin:'macOS'})[s.platform]||s.platform;$('engine-status').textContent=s.engineReady?'Pronto':'Pendente';$('settings-engine-status').textContent=s.engineReady?'Motor pronto':'Motor pendente';$('engine-badge').textContent=s.engineReady?'Motor pronto':'Motor pendente';$('settings-engine-badge').textContent=s.engineReady?'Pronto':'Pendente';$('engine-path').textContent=s.config.engineDir||'Nenhuma pasta selecionada';{const llama=s.engines?.find(e=>e.id==='llamacpp');$('engine-build').textContent=llama?.build?`Motor principal: ${llama.version}`:'';$('engine-build').hidden=!llama?.build;}fillBackends(s);fillInstalledEngines(s);$('folder-0').textContent=s.config.modelDirs[0]||'Não configurado';$('folder-1').textContent=s.config.modelDirs[1]||'Não configurado';
  fillModelSelectors(s.models.filter(m=>!m.decision),old,!preferred);$('setup-hint').hidden=(anyEngineReady(s)&&(s.models.length>0||s.modelsLoading))||['api','cli'].includes(s.origins?.chat?.origin);updateModelDetail();fillEngines(s);
  $('assistant-download').hidden=!s.assistant?.model||!!s.assistant?.modelInstalled;assistantInfo=s.assistant;assistantBadge();$('stop').hidden=!s.running;$('context-test-box').hidden=!s.running||!s.active;roleBadge('main',s.roles?.chat);updateEngineControls();$('save-settings-profile').disabled=!s.models.length;$('stop-chat').hidden=!s.chatRunning;chatBadge(!!s.chatRunning,!!s.chatRunning&&!s.chatReady);if(!s.chatRunning)$('stop-chat').disabled=false;$('send-chat').disabled=!s.chatReady;
  // Um refresh no meio (outro modelo iniciando) não apaga o endereço e as sessões escolhidos e ainda não usados.
  const access=$('access-host'),savedAccess=String(s.config.accessHost),savedSessions=String(s.config.parallel||1),keepSessions=$('parallel').dataset.saved===savedSessions,keepTyped=access.dataset.saved===savedAccess;access.dataset.saved=savedAccess;$('parallel').dataset.saved=savedSessions;
  // Só vale como escolha o que a pessoa mudou: com o Tailscale fora do ar a lista mostra 127.0.0.1, sem perder o endereço gravado.
  if(!keepTyped)delete access.dataset.typed;
  const wantedHost=access.dataset.typed||s.config.accessHost;
  $('access-host').replaceChildren(...s.accessOptions.map(item=>{const o=document.createElement('option');o.value=item.host;o.textContent=item.name;return o;}));$('access-host').value=s.accessOptions.some(x=>x.host===wantedHost)?wantedHost:'127.0.0.1';if(!keepSessions)$('parallel').value=savedSessions;$('access-host').disabled=s.running;$('parallel').disabled=s.running;$('rotate-key').disabled=s.running;updateNetwork();showConnection(s.active);showVerdict('main-resources',s.active?.resources);fillReviewer(s);fillDecider(s);fillOrigins(s);fillControlApi(s);fillWeb(s);fillBrowser(s);fillFolders(s);fillGuard(s);comboStopState();
  await loadGuidance();comboPreview();
}

$('nav-llama').onclick=()=>showView('llama');$('nav-monitor').onclick=()=>showView('monitor');$('nav-models').onclick=()=>showView('models');$('nav-settings').onclick=()=>showView('settings');$('open-settings').onclick=()=>showView('settings');$('open-models').onclick=()=>showView('models');
$('finish-setup').onclick=()=>action(async()=>{await window.llama.completeSetup();await refresh();showView('llama');});
$('model').addEventListener('change',async()=>{if(!await discardEdits()){restorePicks();return;}const path=$('model').value;$('settings-model').value=path;$('settings-engine').value='';updateModelDetail();if(path)action(()=>chooseModel(path));});$('settings-model').addEventListener('change',async()=>{if(!await discardEdits()){restorePicks();return;}const path=$('settings-model').value;$('model').value=path;$('settings-engine').value='';updateModelDetail();if(path)action(()=>chooseModel(path));});
$('settings-engine').addEventListener('change',async()=>{if(!await discardEdits()){restorePicks();return;}updateModelDetail();});
$('main-engine').addEventListener('change',()=>action(async()=>{const dir=$('main-engine').value;if(!dir||dir===mainEngineDir())return;if(!await discardEdits()){restorePicks();return;}
  try{await window.llama.setMainEngine(dir);}finally{await refresh();}
  $('settings-engine').value=mainEngineDir();updateModelDetail();
  const m=selected();message(`Motor do principal: ${keyLabel(engineKeyOf(dir))}. ${m&&savedProfileFor(m,dir)?'Usa o perfil salvo deste modelo para ele.':'Este modelo ainda não tem perfil para ele: usa o ajuste padrão.'}`);}));
$('edit-profile').onclick=async()=>{const m=selected();if(m&&await discardEdits()){$('settings-model').value=m.path;$('settings-engine').value=(m.engine||'llamacpp')==='llamacpp'?mainEngineDir():'';updateModelDetail();}showView('settings');reveal('settings-model',{behavior:'smooth',block:'center'});};
$('open-engines-root').onclick=()=>action(()=>window.llama.openEngineDir());
$('refresh').onclick=()=>action(async()=>{reviewerCheck.key='';await refresh();await loadCombos();});$('refresh-settings-models').onclick=()=>action(()=>refresh());$('refresh-guidance').onclick=()=>action(async()=>{guidance=null;await loadGuidance();});
document.querySelectorAll<HTMLElement>('[data-folder]').forEach(b=>b.onclick=()=>action(async()=>{await window.llama.chooseDir('models',Number(b.dataset.folder));await refresh();await loadCombos();}));
document.querySelectorAll<HTMLElement>('[data-clear-folder]').forEach(b=>b.onclick=()=>action(async()=>{await window.llama.clearDir(Number(b.dataset.clearFolder));await refresh();await loadCombos();}));
document.querySelectorAll<HTMLElement>('[data-open-folder]').forEach(b=>b.onclick=()=>action(()=>window.llama.openModelDir(Number(b.dataset.openFolder))));
$('select-engine').onclick=()=>action(async()=>{await window.llama.chooseDir('engine');await refresh();});
$('import-strata-launch').onclick=()=>action(async()=>{const r=await window.llama.importStrataLaunch();await refresh();
  message(r.imported.length?`Importado: ${r.imported.join(', ')}. Já aparece na lista de modelos.${r.existing.length?` Mantidos os que já existiam: ${r.existing.join(', ')}.`:''}`:r.existing.length?`Nada novo: ${r.existing.join(', ')} já existe na pasta do motor.`:'Nenhuma configuração do "strata launch" encontrada neste computador.');});
$('select-strata').onclick=()=>action(async()=>{await window.llama.chooseDir('strata');await refresh();message('Pasta adicionada. As configurações strata-*.json dela aparecem na lista de modelos, com a versão ao lado do nome.');});
$('select-vllm').onclick=()=>action(async()=>{await window.llama.chooseDir('vllm');await refresh();});
$('refresh-engines').onclick=()=>action(async()=>{await window.llama.refreshEngines();await refresh();});
$('vllm-help').onclick=()=>action(()=>window.llama.openEngineLink(snapshot?.platform==='win32'?'docker':'vllm'));
for(const id of ['basalt','ninfer'] as const){const label=id==='basalt'?'Basalt':'NInfer';
  $(`select-${id}`).onclick=()=>action(async()=>{const before=snapshot?.config?.[`${id}Dir`];await window.llama.chooseDir(id);await refresh();if(snapshot?.config?.[`${id}Dir`]!==before)message(`Pasta do ${label} configurada. Os arquivos .${id} das pastas de modelos aparecem na lista.`);});
  $(`${id}-link`).onclick=()=>action(()=>window.llama.openEngineLink(id));}
$('engine-models-link').onclick=()=>{showView('models');reveal('engine-models');};$('strata-link').onclick=()=>action(()=>window.llama.openEngineLink('strata'));$('polystrata-link').onclick=()=>action(()=>window.llama.openEngineLink('polystrata'));
$('install-vllm').onclick=()=>action(async()=>{message('Preparando o vLLM. O registro do motor mostra o andamento.');$('install-vllm').disabled=true;$('engine-progress').hidden=false;try{await window.llama.installVllm();message('vLLM pronto.');await refresh();}finally{$('install-vllm').disabled=false;$('engine-progress').hidden=true;}});
// Mensagens de exportar/importar perfis ficam no cartão 04 (a do cartão 03 fica longe dos botões).
function profilesMessage(text: string,error=false){const box=$('profiles-message');box.textContent=text;box.classList.toggle('error',error);}
async function profilesAction(fn: ()=>Promise<any>){try{await fn();}catch(e: any){profilesMessage(plainError(e),true);}}
const plural=(n: number,one: string,many: string)=>n===1?`1 ${one}`:`${n} ${many}`;
// Contagem por situação, na ordem em que a linha é classificada.
function importSummary(rows: any[]){
  const count={novo:0,substitui:0,igual:0,semModelo:0,arquivo:0};
  for(const row of rows){
    if(row.problem)count.semModelo++;else if(row.same)count.igual++;else if(row.missingFiles.length)count.arquivo++;else if(row.replaces)count.substitui++;else count.novo++;
  }
  const parts=[count.novo&&plural(count.novo,'novo','novos'),count.substitui&&plural(count.substitui,'substitui o salvo','substituem o salvo'),count.igual&&plural(count.igual,'igual ao salvo','iguais aos salvos'),
    count.semModelo&&`${count.semModelo} sem o modelo aqui`,count.arquivo&&plural(count.arquivo,'com arquivo faltando','com arquivos faltando')].filter(Boolean);
  const nothing=rows.every(row=>row.problem||row.same);
  return parts.join(' · ')+(nothing?': nada para importar':'');
}
const shortName=(name: string)=>name.length>40?`${name.slice(0,40)}…`:name;
// O que muda em cada perfil que será substituído (até 4 mudanças, com o rótulo do campo quando a tela o conhece).
function replaceSummary(rows: any[]){
  const label=(key: string)=>schema?.fields?.find(f=>f.key===key)?.label||key;
  return rows.map(row=>{const changes=row.changes||[],shown=changes.slice(0,4).map(c=>`${label(c.key)} ${c.from} → ${c.to}`).join(', ');
    return `${shortName(row.file)} (${row.motor}): ${shown||'sem diferenças listadas'}${changes.length>4?` e mais ${changes.length-4}`:''}`;}).join('; ');
}
$('export-profiles').onclick=()=>profilesAction(async()=>{const file=await window.llama.profilesExport();if(file)profilesMessage(`Perfis exportados para ${file}.`);});
$('import-profiles').onclick=()=>profilesAction(async()=>{
  const read=await window.llama.profilesImportRead();if(!read)return;
  if(read.legacy){await refresh();profilesMessage(`Perfis importados: ${read.legacy.imported}. Sem modelo no local configurado: ${read.legacy.missing}. Já existentes: ${read.legacy.existing}. Linhas inválidas: ${read.legacy.invalid}.`);return;}
  const rows=read.rows||[],errors=read.errors||[],skipped=errors.length?` Ignorados: ${errors.join('; ')}.`:'';
  if(!rows.length)throw Error(`Nada para importar neste arquivo.${skipped}`);
  const body=await comboDialog('Importar perfis de ajuste',b=>{
    for(const w of read.warnings||[]){const p=document.createElement('p');p.textContent=w;b.append(p);}
    const sum=document.createElement('p');sum.className='pick-summary';sum.textContent=importSummary(rows);b.append(sum);
    for(const row of rows){
      // Desmarcadas por padrão: com problema, iguais ao salvo ou com arquivo faltando (entraria só com o nome e o servidor não subiria).
      const note=row.problem||[row.same?'igual ao perfil salvo':row.replaces?'substitui o perfil salvo':'novo',
        row.sizeDiffers?'mesmo nome, tamanho diferente: confira se é o mesmo arquivo':'',
        row.missingFiles.length?`falta nesta máquina: ${row.missingFiles.join(', ')} (se marcar, ajuste o caminho em Configurações › 03)`:'',
        row.engineMissing?`motor ${row.engineMissing} não instalado aqui: o perfil fica guardado até você instalá-lo`:''].filter(Boolean).join(' · ');
      checkRow(b,row.id,`${row.file} · ${row.motor}`,note,!row.problem&&!row.same&&!row.missingFiles.length);
      {const box=b.querySelector(`input[value="${row.id}"]`) as HTMLInputElement;if(row.problem)box.disabled=true;if(row.same)box.dataset.same='1';}
    }
    if(errors.length){const e=document.createElement('small');e.textContent='Ignorados: '+errors.join('; ');b.append(e);}},'Importar');
  if(!body)return;
  const ids=picked(body);if(!ids.length)return;
  const replacing=rows.filter(row=>ids.includes(row.id)&&row.replaces&&!row.same);
  if(replacing.length&&!await askConfirm(`Estes perfis salvos serão substituídos — ${replaceSummary(replacing)}. Continuar?`,'Substituir'))return;
  const result=await window.llama.profilesImport(ids);await refresh();
  const names=result.missingFiles.map(m=>`${m.names.join(', ')} (${m.file} · ${m.motor})`);
  profilesMessage(`Perfis importados: ${result.imported} (${result.replaced} substituídos).${names.length?` Arquivos não encontrados: ${names.join('; ')} — ajuste em Configurações › 03.`:''}${skipped}`);
});
$('engine-backend').onchange=updateBackendHint;
$('install-engine').onclick=()=>action(async()=>{message('Buscando release oficial do llama.cpp…');$('install-engine').disabled=true;$('engine-backend').disabled=true;$('download-progress').hidden=false;try{const result=await window.llama.installEngine($('engine-backend').value),done=result?.installed;await refresh();
    message(!done?'Motor instalado.':`Motor ${done.label} instalado${done.replaced?'; o anterior do mesmo tipo foi substituído e os perfis continuam valendo':''}.${done.main?'':' Ele ficou disponível: escolha-o em Motor, na tela Llama, ou no revisor e no decisor.'}${done.failed?.length?` Não foi possível apagar a pasta antiga (${done.failed.join(', ')}); apague-a pelo botão Abrir pasta dos motores.`:''}`,!!done?.failed?.length);}finally{$('install-engine').disabled=false;$('engine-backend').disabled=false;$('download-progress').hidden=true;}});
$('hf-moe').onclick=()=>action(()=>window.llama.openHF('moe'));$('hf-dense').onclick=()=>action(()=>window.llama.openHF('dense'));$('hf-full').onclick=()=>action(()=>window.llama.openHF('full'));const hfQuantized=$('hf-quantized');if(hfQuantized)hfQuantized.onclick=()=>action(()=>window.llama.openHF('quantized'));const hfAll=$('hf-all');if(hfAll)hfAll.onclick=()=>action(()=>window.llama.openHF('all'));
$('update-available').onclick=()=>{showView('settings');reveal('update-card');};
$('check-update').onclick=()=>updateAction(async()=>{$('check-update').disabled=true;$('update-message').textContent='Consultando releases…';try{showUpdate(await window.llama.checkUpdate());$('update-message').textContent='';}finally{$('check-update').disabled=false;}});
$('update-check').onchange=()=>updateAction(()=>window.llama.setUpdateCheck($('update-check').checked));
$('install-update').onclick=()=>updateAction(async()=>{
  const outcome={restarting:()=>'Atualização instalada. O launcher vai reabrir na versão nova.',installer:()=>'Instalador aberto. O launcher será fechado para concluir a atualização.',opened:()=>'Imagem de disco aberta. Arraste o Llama Desktop Launcher para Aplicativos, substitua a versão atual e abra o app novamente.',appimage:r=>`Nova AppImage salva em ${r.file}. Feche este app e abra a nova versão.`,package:r=>`O launcher não consegue instalar sozinho neste sistema. O pacote verificado ficou em ${r.file}.`,failed:r=>`${r.message} O pacote verificado ficou em ${r.file}.`,cancelled:r=>`Atualização cancelada. O pacote verificado ficou em ${r.file}.`};
  $('install-update').disabled=true;$('check-update').disabled=true;$('update-progress').hidden=false;$('update-message').textContent='Baixando e conferindo o pacote…';$('update-manual').hidden=true;$('copy-update-command').textContent='Copiar comando';
  try{const result=await window.llama.installUpdate();$('update-message').textContent=outcome[result.action](result);$('update-message').classList.toggle('error',result.action==='failed');
    $('update-manual').hidden=!result.command;$('update-command').textContent=result.command||'';}
  finally{$('install-update').disabled=false;$('check-update').disabled=false;$('update-progress').hidden=true;}
});
$('copy-update-command').onclick=()=>updateAction(async()=>{await window.llama.copyUpdateCommand();$('copy-update-command').textContent='Copiado';setTimeout(()=>{$('copy-update-command').textContent='Copiar comando';},2000);});
$('apply-recipe').onclick=()=>action(async()=>{if(!recipe)return;applySettings(recipe.settings);$('tuning-message').textContent='Receita aplicada aos campos. Confira e salve o perfil deste modelo.';});
document.querySelectorAll<HTMLElement>('[data-engine-link]').forEach(b=>b.onclick=()=>action(()=>window.llama.openEngineLink(b.dataset.engineLink as string)));
document.querySelectorAll<HTMLElement>('[data-doc]').forEach(b=>b.onclick=()=>action(()=>window.llama.openManual(b.dataset.lang as 'pt-BR'|'en',b.dataset.doc as 'MANUAL'|'INTEGRATION'|'DIAGNOSTICS')));
$('guide-integration').onclick=()=>action(()=>window.llama.openManual('pt-BR','INTEGRATION'));$('guide-diagnostics').onclick=()=>action(()=>window.llama.openManual('pt-BR','DIAGNOSTICS'));
async function firewallRulesAction(fn){const box=$('firewall-rules-message');box.classList.remove('error');for(const id of ['list-firewall-rules','remove-firewall-rules'])$(id).disabled=true;try{box.textContent=await fn();}catch(e){box.textContent=e.message||String(e);box.classList.add('error');}finally{for(const id of ['list-firewall-rules','remove-firewall-rules'])$(id).disabled=false;}}
$('list-firewall-rules').onclick=()=>firewallRulesAction(async()=>{const rules=await window.llama.listFirewallRules();return rules.length?`${rules.length} regra(s) do launcher no Windows: ${rules.map(r=>r.displayName||r.name).join(', ')}.`:'Nenhuma regra do launcher no Windows Firewall.';});
$('remove-firewall-rules').onclick=()=>firewallRulesAction(async()=>{$('firewall-rules-message').textContent='Procurando regras do launcher…';const result=await window.llama.removeFirewallRules();if(!result.removed&&!result.remaining)return 'Nenhuma regra do launcher para remover.';return result.remaining?`${result.removed} regra(s) removida(s); ${result.remaining} continuam no Windows. Tente de novo ou remova pelo wf.msc.`:`${result.removed} regra(s) do launcher removida(s).${snapshot?.active&&snapshot.active.scope!=='Local'?' Clientes de outros computadores deixam de conectar até você criar a regra de novo.':''}`;});
$('copy-diagnostics').onclick=()=>action(async()=>{const box=$('diagnostics-message');box.classList.remove('error');$('copy-diagnostics').disabled=true;try{const report=await window.llama.copyDiagnosticReport();$('diagnostics-preview').textContent=report;$('diagnostics-preview').hidden=false;box.textContent='Relatório copiado. Confira o texto abaixo antes de colar em uma issue ou mensagem.';}catch(e){box.textContent=e.message||String(e);box.classList.add('error');}finally{$('copy-diagnostics').disabled=false;}});
$('recommend').onclick=()=>action(async()=>{const m=selectedSettingsModel();if(!m)throw Error('Selecione um modelo para calcular os ajustes.');applySettings(await window.llama.recommend(m.path,values));await loadSchema(false);
  if((m.engine||'llamacpp')==='vllm'){$('tuning-message').textContent='Sugestão do vLLM aplicada aos campos (config.json e VRAM).';void askConfirm('Sugestão aplicada. Quer rodar o autotuning do vLLM agora? Ele sobe o servidor várias vezes, recarregando o modelo a cada tentativa, e leva alguns minutos.','Rodar autotuning').then(ok=>{if(ok)$('tune').click();});return;}
  $('tuning-message').textContent='Sugestão aplicada aos campos. Confira os valores e salve o perfil deste modelo.';});
$('fit-values').onclick=()=>action(()=>computeFit(true));
function tuneErrorSummary(e){const text=String(e).replace(/\s+/g,' ').trim();const prefix=(/^[^:]{0,60}falhou/.exec(text)||[''])[0];const m=/\berror[^:]{0,40}:\s*(.+?)(?=\s+[a-z]+(?:_[a-z0-9]+)+:|$)/i.exec(text);if(m&&m[1].trim())return (prefix?prefix+': ':'')+m[1].trim();return text.length>180?text.slice(0,180)+'…':text;}
function tuneRow(r){const tr=document.createElement('tr');const cells=[r.label,r.method,Number.isFinite(r.promptTps)?r.promptTps.toFixed(1):'—',Number.isFinite(r.generationTps)?r.generationTps.toFixed(1):'—',r.error?r.error:Number.isFinite(r.draftAcceptance)&&r.draftAcceptance!==null?`aceite ${Math.round(r.draftAcceptance*100)}%`:'ok'];cells.forEach((c,i)=>{const td=document.createElement('td');if(i===4&&r.error){const full=String(c);const sum=tuneErrorSummary(full);const head=document.createElement('div');head.className='tune-error';head.textContent=sum;td.append(head);if(sum!==full){const det=document.createElement('details');det.className='tune-log';const s=document.createElement('summary');s.textContent='Mensagem completa';const pre=document.createElement('pre');pre.textContent=full;det.append(s,pre);td.append(det);}}else td.textContent=String(c);if(i>=2&&i<=3)td.className='num';tr.append(td);});if(r.error)tr.className='failed';return tr;}
$('tune').onclick=()=>action(async()=>{const m=selectedSettingsModel();if(!m)throw Error('Selecione um modelo.');
  const vllm=(m.engine||'llamacpp')==='vllm',options={budgetMinutes:Number($('tune-budget').value),priority:$('tune-priority').value as TuneOptions['priority']};
  $('cancel-tune').hidden=false;updateEngineControls();$('tuning-message').textContent=vllm?'Otimizando o vLLM: cada tentativa recarrega o modelo.':'Otimizando: primeiro o teto de memória, depois o llama-bench.';
  try{const result=await window.llama.tune(m.path,settings(),{...options,engineDir:settingsEngineDir()});applySettings(result.settings);await loadSchema(false);
    $('tune-results-body').replaceChildren(...result.results.map(tuneRow));$('tune-results').hidden=false;
    const b=result.best,end=result.stopped==='budget'?' O tempo acabou antes de testar tudo.':result.stopped==='cancelled'?' Cancelado: aplicado o melhor até aqui.':'';
    $('tuning-message').textContent=`Melhor: ${b.label} · geração ${b.generationTps.toFixed(1)} tokens/s · prompt ${b.promptTps.toFixed(1)} tokens/s.${end} Confira os campos e salve o perfil.`;}
  finally{$('cancel-tune').hidden=true;updateEngineControls();}});
$('cancel-tune').onclick=()=>action(async()=>{$('tuning-message').textContent='Cancelando o teste…';await window.llama.cancelTune();});
$('save-settings-profile').onclick=()=>action(async()=>{const box=$('save-message');box.classList.remove('error');box.textContent='Salvando…';
  const m=selectedSettingsModel(),dir=settingsEngineDir();let held='';
  try{if(!m)throw Error('Selecione um modelo para salvar os ajustes.');const s=await window.llama.saveProfile(m.path,settings(),dir,true),moved=s.config.engineDir!==mainEngineDir();held=s.engineHeld||'';snapshot.config=s.config;dirty=false;fillReviewerEffort(snapshot);fillEngineSelects();updateModelDetail();if(moved)await refresh();}
  catch(error){box.textContent=error.message;box.classList.add('error');throw error;}
  const saved=installedEngines().find(e=>e.dir===dir),text=`Perfil de ${m.name} para ${keyLabel(profileKeyFor(m,dir))}${saved?.release?` · ${saved.release}`:''} salvo às ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}.${held?` O motor em uso não mudou: ${held}`:''}`;box.textContent=text;$('settings-message').textContent=text;$('message').textContent=text;});
$('access-host').onchange=()=>{$('access-host').dataset.typed=$('access-host').value;updateNetwork();};
// Endereço gravado fora do ar e nada escolhido: inicia no que está na tela sem trocar o gravado.
const savedHostMissing=()=>!$('access-host').dataset.typed&&!!snapshot?.config?.accessHost&&snapshot.config.accessHost!==$('access-host').value;
$('show-key').onclick=()=>action(async()=>{if(!$('key-value').hidden){showKey('');return;}showKey(await window.llama.getKey());});
$('copy-key').onclick=()=>action(async()=>{await window.llama.copyKey();message('Chave copiada. Evite colá-la em locais públicos.');});$('rotate-key').onclick=()=>action(async()=>{showKey(await window.llama.rotateKey());message('Nova chave criada. A anterior deixou de funcionar.');});
// Botões do painel de conexão: o resultado (copiado ou o motivo da falha) aparece no próprio bloco, junto do botão.
function connectionAction(id: string,fn: ()=>Promise<any>,done: string){
  $(id).onclick=async()=>{
    for(const box of document.querySelectorAll('#connection .copy-status')){box.textContent='';box.classList.remove('error');}
    const box=$(id).closest('.conn-block')!.querySelector('.copy-status')!;
    try{await fn();box.textContent=done;}catch(e){box.textContent='Nada foi copiado. '+plainError(e);box.classList.add('error');}
  };
}
const copySetup=(format: 'bash'|'powershell'|'config',shared: boolean)=>()=>window.llama.copyClientSetup($('client-application').value,format,shared);
  const clientHints={opencode:'Cole o comando no terminal dentro da pasta do projeto. Requer OpenCode instalado.',aider:'Cole o comando no terminal dentro da pasta do projeto. Requer Aider instalado.',pi:'Mescle a configuração em ~/.pi/agent/models.json e selecione o modelo do provider llama-local em /model.',hermes:'Mescle o bloco model no config.yaml do Hermes. Versões atuais exigem ao menos 64000 tokens por sessão para ferramentas; ajuste o servidor antes de usar.',continue:'Mescle o bloco models no config.yaml do Continue, preservando os modelos existentes.',cline:'Escolha OpenAI Compatible nas configurações do Cline e preencha os campos copiados.',codex:'Experimental: mescle em ~/.codex/config.toml e defina LLAMA_API_KEY. Requer Responses API; conexão ainda não validada com este motor.',generic:'Use os campos copiados em outro cliente OpenAI Compatible. A compatibilidade de ferramentas depende do modelo.'};
  function updateClient(){const selected=$('client-application').value,commands=['opencode','aider'].includes(selected);$('client-hint').textContent=clientHints[selected];for(const id of ['copy-opencode-bash','copy-opencode-powershell','copy-shared-bash','copy-shared-powershell'])$(id).hidden=!commands;}
  $('client-application').onchange=updateClient;updateClient();
for(const platform of ['bash','powershell'] as const){
  connectionAction('copy-opencode-'+platform,copySetup(platform,false),'Comando copiado. Execute na pasta do projeto; pela rede, a chave é pedida no terminal.');
  connectionAction('copy-shared-'+platform,copySetup(platform,true),'Comando com acesso copiado. Contém credencial: compartilhe apenas com quem poderá usar o modelo.');
  connectionAction('copy-test-'+platform,()=>window.llama.copyConnectionValue(`test-${platform}`),'Teste copiado. Cole no terminal do outro computador: se aparecer o nome do modelo, a conexão está pronta.');
}
connectionAction('copy-client-config',copySetup('config',false),'Configuração copiada. Pela rede, troque SUBSTITUA_PELA_CHAVE_DA_API pela chave de acesso.');
connectionAction('copy-shared-config',copySetup('config',true),'Configuração com credencial temporária copiada. Compartilhe apenas com pessoas autorizadas.');
connectionAction('copy-shared-link',()=>window.llama.copySharedLink(),'Link com acesso copiado. Quem tiver o link pode usar o modelo.');
connectionAction('copy-browser-link',()=>window.llama.copyBrowserLink(),'Link copiado. Ele só abre neste computador.');
connectionAction('copy-endpoint',()=>window.llama.copyEndpoint(),'Endereço OpenAI copiado.');
connectionAction('copy-anthropic',()=>window.llama.copyConnectionValue('anthropic'),'Endereço Anthropic copiado.');
connectionAction('copy-model-id',()=>window.llama.copyConnectionValue('model'),'Nome do modelo copiado.');
connectionAction('copy-api-key',()=>window.llama.copyKey(),'Chave copiada. Evite colá-la em locais públicos.');
$('revoke-shared-access').onclick=()=>action(async()=>{const box=$('sharing-controls').querySelector('.copy-status')!;box.classList.remove('error');try{await window.llama.revokeSharedAccess();box.textContent='Links e comandos anteriores revogados. Quem tem a chave de acesso ainda entra; para bloquear também, pare o servidor e use Nova chave.';}catch(e){box.textContent=plainError(e);box.classList.add('error');}});
$('create-firewall').onclick=()=>action(async()=>{$('create-firewall').disabled=true;try{await window.llama.createFirewallRule($('firewall-range').value.trim());message(snapshot?.active?.engine==='strata'?'Regras criadas. Atenção: no Strata a regra libera o python.exe do sistema nessa porta e faixa, e continua depois que o servidor para. Remova-a quando não precisar mais em Configurações > 07 · Firewall do Windows.':'Regras de firewall criadas para a API e o compartilhamento na faixa informada. Elas continuam no Windows depois que o servidor para; remova em Configurações > 07.');}finally{$('create-firewall').disabled=false;}});
async function launchServer(openBrowser: boolean){
  await action(async()=>{
    if(isRemoteOrigin(snapshot,'main')){const cli=isCliOrigin(snapshot,'main');$('start-server').disabled=true;message(cli?'Ligando o Principal por CLI…':'Ligando o Principal por API…');try{await window.llama.originStart('chat',{host:$('access-host').value});message(cli?'Principal por CLI ligado. Use o link da API para conectar seu cliente.':'Principal por API ligado. Use o link da API para conectar seu cliente.');}finally{await refresh();}return;}
    const m=selected();if(!m&&!snapshot?.active)throw Error('Escolha um modelo.');
    for(const id of ['start-server','launch','start-chat','open-cli-terminal'])$(id).disabled=true;
    const wasRunning=!!snapshot?.active;
    message(wasRunning?'Abrindo interface…':'Carregando modelo…');
    if(!wasRunning)$('log').textContent=`[launcher] Carregando modelo ${m.name} no servidor...\n`;
    try {
      const started=await window.llama.launch(m?.path||'',null,{host:$('access-host').value,parallel:Number($('parallel').value),openBrowser,keepHost:savedHostMissing()});
      if(started?.remote){
        const r=started.remote;
        message(`Não há navegador nesta máquina. Abra ${r.url} no seu computador depois de criar o túnel: ${r.tunnel} (troque usuario@servidor pelo seu acesso SSH).${r.keyPath?` A chave de API para clientes fica em ${r.keyPath}.`:''}`);
      } else message(openBrowser?'Interface aberta. O servidor permanece ativo.':'Servidor iniciado. Use o link da API para conectar seu cliente.');
    } finally {await refresh();}
  });
}
$('start-server').onclick=()=>launchServer(false);
$('launch').onclick=()=>launchServer(true);
$('stop').onclick=()=>action(async()=>{await window.llama.stop();message('Encerrando servidor…');});
// A conversa anterior só é apagada depois que a nova começa: um erro ao iniciar não pode levá-la embora.
// Enquanto o início não responde, o que chega em chat-output fica guardado e entra depois da limpeza (ou do erro).
let chatPending: string|null=null;
function chatWrite(text: string){if(chatPending!==null){chatPending+=text;return;}const box=$('chat-output');box.textContent=(box.textContent+text).slice(-100000);box.scrollTop=box.scrollHeight;}
async function startChatKeepingOutput(start: ()=>Promise<any>,intro=''){
  chatPending='';
  try{await start();}catch(e){const kept=chatPending;chatPending=null;chatWrite(kept);throw e;}
  const kept=chatPending;chatPending=null;$('chat-output').textContent='';chatWrite(intro+kept);
}
$('start-chat').onclick=()=>action(async()=>{const target=chatTarget();if(target==='conjunto'||snapshot?.running){$('chat-target').disabled=true;try{await startChatKeepingOutput(()=>window.llama.startApiChat(target));}catch(e){$('chat-target').disabled=false;throw e;}chatBadge(true);$('start-chat').disabled=true;$('stop-chat').hidden=false;$('send-chat').disabled=false;$('chat-input').focus();await refresh();return;}const m=selected();if(!m)throw Error('Escolha um modelo.');chatBadge(true,true);$('chat-target').disabled=true;$('start-chat').disabled=true;$('stop-chat').hidden=false;$('send-chat').disabled=false;$('launch').disabled=true;$('start-server').disabled=true;message('Carregando modelo…');try{await startChatKeepingOutput(()=>window.llama.startChat(m.path,null));message('');}catch(e){chatBadge(false);$('chat-target').disabled=false;$('start-chat').disabled=false;$('stop-chat').hidden=true;$('send-chat').disabled=true;$('launch').disabled=false;$('start-server').disabled=false;throw e;}await refresh();});
$('open-cli-terminal').onclick=()=>action(async()=>{const m=selected();if(!m)throw Error('Escolha um modelo.');await window.llama.openCliTerminal(m.path,null);message('CLI aberto em um terminal separado. Encerre-o nessa janela quando terminar.');});
$('chat-target').onchange=()=>updateEngineControls();
$('send-chat').onclick=()=>action(async()=>{const value=$('chat-input').value;if(!value.trim())return;await window.llama.sendChat(value);$('chat-input').value='';});$('chat-input').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();$('send-chat').click();}});$('stop-chat').onclick=()=>action(async()=>{await window.llama.stopChat();$('stop-chat').disabled=true;});
$('copy-guidance-prompt').onclick=()=>action(async()=>{const prompt=await window.llama.copyGuidancePrompt();$('prompt-text').textContent=prompt||guidance?.prompt||'';$('prompt-text').hidden=!$('prompt-text').textContent; $('guidance-message').textContent='Prompt copiado. Você pode colá-lo em qualquer conversa com um modelo.';});
$('analyze-model').onclick=()=>action(async()=>{const m=selected()||snapshot?.models?.[0];if(!m)throw Error('Instale um modelo GGUF antes de pedir a análise.');$('model').value=m.path;$('settings-model').value=m.path;updateModelDetail();await window.llama.selectModel(m.path);showView('llama');$('chat-output').textContent='Análise de hardware e ajustes sugeridos. Revise a resposta antes de alterar configurações.\n\n';$('start-chat').disabled=true;$('stop-chat').hidden=false;$('send-chat').disabled=true;$('launch').disabled=true;$('start-server').disabled=true;try{await window.llama.analyzeWithModel(m.path,null);}catch(e){$('start-chat').disabled=false;$('stop-chat').hidden=true;$('send-chat').disabled=true;$('launch').disabled=false;$('start-server').disabled=false;throw e;}});
window.llama.onProgress(p=>{for(const [bar,text] of [['progress-bar','progress-text'],['engine-progress-bar','engine-progress-text']]){$(bar).style.width=`${Math.min(100,p.percent)}%`;$(text).textContent=`${p.label}: ${p.percent}%`;}});window.llama.onEnginesChanged(()=>{refresh().catch(()=>{});});window.llama.onTuneProgress(text=>{$('tuning-message').textContent=text;});
window.llama.onUpdateAvailable(info=>showUpdate(info));window.llama.onUpdateProgress(p=>{$('update-progress-bar').style.width=`${Math.min(100,p.percent)}%`;$('update-progress-text').textContent=`${p.label}: ${p.percent}%`;/* A etapa pode chegar depois do resultado: com o progresso já fechado, não cobre a mensagem final. */if(p.message&&!$('update-progress').hidden)$('update-message').textContent=p.message;});
window.llama.onLog(line=>{const box=$('log');const current=box.textContent.startsWith('Nenhum registro ainda')?'':box.textContent;box.textContent=(current+line).slice(-30000);box.scrollTop=box.scrollHeight;});
window.llama.onStopped(code=>{$('context-test-box').hidden=true;$('context-test-result').textContent='';if(guardNotes.chat){message(guardNotes.chat,true);guardNotes.chat='';}else message(`Servidor encerrado (${code??'sem código'}).`);snapshot.active=null;showConnection(null);$('stop').hidden=true;$('launch').disabled=false;$('access-host').disabled=false;$('parallel').disabled=false;$('rotate-key').disabled=false;refresh().catch(e=>message(e.message,true));});
window.llama.onChatOutput(data=>chatWrite(data.text));
window.llama.onChatStopped(result=>{chatBadge(false);chatWrite(`\n[Conversa encerrada: ${result.code??result.signal??'sem código'}]\n`);$('stop-chat').hidden=true;$('stop-chat').disabled=false;$('send-chat').disabled=true;$('start-chat').disabled=false;$('launch').disabled=false;refresh().catch(e=>message(e.message,true));});
// Decisor: segundo llama-server para modelos de decisão (d1-Omni, Julia-1, Kev-4B…), ao lado do principal.
// Cada papel pode usar outro motor llama.cpp: a lista de dispositivos é a do motor de cada um.
type EngineDevice={name: string; description: string; totalMiB: number; freeMiB: number; integrated?: boolean};
type Role='reviewer'|'decider';
const roleDevices: Record<Role|'main',{dir: string; list: EngineDevice[] | null; loading: boolean}>={main:{dir:'',list:null,loading:false},reviewer:{dir:'',list:null,loading:false},decider:{dir:'',list:null,loading:false}};
function roleEngineDir(s: any,role: Role){return String(s?.roleEngines?.[role]?.dir||s?.config?.engineDir||'');}
// Placas do perfil que o motor não tem. Sem a lista do motor, nada a dizer (mesma regra de engine_devices.ts).
function missingDevices(wanted: any,names: string[]){
  const have=names.map(n=>n.toLowerCase());if(!have.length)return [];
  return [...new Set(String(wanted||'').split(',').map(n=>n.trim()).filter(n=>n&&!/^(none|cpu)$/i.test(n)&&!have.includes(n.toLowerCase())))];
}
function missingDeviceText(names: string[]){return `${names.length>1?'Os dispositivos':'O dispositivo'} ${names.join(', ')} do perfil não ${names.length>1?'existem':'existe'} neste motor. O modelo não inicia assim.`;}
// Aviso da tela Llama: o perfil só muda se a pessoa clicar em Usar Automático.
function showMainDevice(){
  const s=snapshot,m=selected(),box=$('main-device-warning'),llama=!!m&&(m.engine||'llamacpp')==='llamacpp';
  if(s&&llama)loadRoleDevices(s,'main');
  const names=llama?missingDevices(savedProfileFor(m,mainEngineDir())?.device,(roleDevices.main.list||[]).map(d=>d.name)):[];
  box.hidden=!names.length||isRemoteOrigin(s,'main');if(names.length)$('main-device-warning-text').textContent=missingDeviceText(names);
}
$('main-device-auto').onclick=async()=>{
  const m=selected(),dir=mainEngineDir();if(!m)return;$('main-device-auto').disabled=true;
  try{const fresh=await window.llama.state(),saved=fresh.config.engineProfiles?.[m.path]?.[profileKeyFor(m,dir)];if(!saved)return;
    snapshot.config=(await window.llama.saveProfile(m.path,{...normalized(saved),device:''},dir)).config;
    if(selectedSettingsModel()?.path===m.path&&settingsEngineDir()===dir){values={...settings(),device:''};if(schema)renderParams(schema);}
    fillEngineSelects();message('Dispositivo em Automático no perfil deste modelo.');
  }catch(e){message(e.message,true);}finally{$('main-device-auto').disabled=false;}
};
// Memória fragmentada (Linux). O aviso não bloqueia nada; a leitura é só de /proc, barata.
let memoryBusy=false;
const percentText=(v: number|null)=>v==null?'—':`${Math.round(v*100)}%`;
async function showMemoryWarning(){
  if(snapshot?.platform!=='linux')return;
  try{const f=await window.llama.memoryFragmentation();$('memory-warning').hidden=!f.warning;$('memory-warning-text').textContent=f.warning;}catch{$('memory-warning').hidden=true;}
}
const MEMORY_BUTTONS=['memory-warning-fix','monitor-memory-fix','memory-full'];
async function reorganizeMemory(mode: 'compact'|'full'){
  if(memoryBusy)return;memoryBusy=true;for(const id of MEMORY_BUTTONS)$(id).disabled=true;
  message('Aguardando a senha do sistema para reorganizar a memória…');
  try{
    const r=await window.llama.memoryReorganize(mode),still=r.action==='done'&&r.after.low;
    const text=r.action==='done'?`Memória reorganizada: de ${percentText(r.before.index)} para ${percentText(r.after.index)} em blocos grandes.`:r.message;
    const more=still&&mode==='compact';
    $('memory-result').hidden=r.action==='cancelled';$('memory-result').className=`resources ${r.action==='failed'?'no':still?'tight':'ok'}`;
    $('memory-result-text').textContent=text+(more?' Ainda está fragmentada. Limpar o cache de arquivos pode ajudar, mas a próxima carga de modelo pode demorar.':'');
    $('memory-full').hidden=!more;$('memory-copy').hidden=!r.command;
    if(more||r.command)showView('monitor');message(text,r.action==='failed');
  }catch(e){message(e.message,true);}
  finally{memoryBusy=false;for(const id of MEMORY_BUTTONS)$(id).disabled=false;showMemoryWarning();if(currentView==='monitor')monitorTick(true);}
}
$('memory-warning-fix').onclick=$('monitor-memory-fix').onclick=()=>reorganizeMemory('compact');$('memory-full').onclick=()=>reorganizeMemory('full');
$('memory-copy').onclick=async()=>{if(await window.llama.copyMemoryCommand())message('Comando copiado. Cole no terminal; ele pede a senha de administrador.');};
function loadRoleDevices(s: any,role: Role|'main'){
  const dir=role==='main'?String(s.config?.engineDir||''):roleEngineDir(s,role),entry=roleDevices[role];
  if(entry.dir!==dir){entry.dir=dir;entry.list=null;}
  if(entry.list||entry.loading||!s.engineReady)return;
  entry.loading=true;
  window.llama.deciderDevices(role).then(list=>{if(entry.dir===dir)entry.list=list||[];}).catch(()=>{if(entry.dir===dir)entry.list=[];})
    .finally(()=>{entry.loading=false;if(role==='main'){showMainDevice();return;}if(snapshot){fillDecider(snapshot);fillReviewer(snapshot);}});
}
// "Mesmo do principal" e os outros motores já baixados (cada download fica na própria pasta).
function fillRoleEngine(s: any,role: Role,running: boolean){
  const select=$(`${role}-engine`),engines=s.llamaEngines||[],main=engines.find((e: any)=>e.main);
  const others=engines.filter((e: any)=>!e.main);
  const same=option('',`Igual ao principal${main?` (${main.keyLabel||main.label})`:''}`);same.title=main?`Mesmo motor do principal: ${main.label}`:'Mesmo motor do principal';
  select.replaceChildren(same,...others.map((e: any)=>{const item=option(e.dir,e.label);item.title=e.label;return item;}));
  const info=s.roleEngines?.[role]||{};
  select.value=info.same?'':String(info.dir||'');
  select.disabled=running||!others.length;
  select.title=!others.length?'Só há um motor instalado. Para usar outro aqui (ex.: Vulkan para a GPU integrada), baixe-o em Configurações e volte o principal para o que preferir: os dois ficam disponíveis.':
    info.missing?'O motor escolhido não existe mais: usando o do principal.':'';
  explainDisabled(select);
}
// Campo desativado não mostra a dica ao passar o mouse: a etiqueta em volta dele repete o motivo.
function explainDisabled(select: HTMLElement){const label=select.closest('label');if(label)label.title=(select as HTMLSelectElement).disabled?select.title:'';}
// Origem por função: Local, API (repasse para a nuvem) ou CLI (programa da assinatura). Cartões: main (role chat), reviewer, decider.
type OriginCard='main'|'reviewer'|'decider';
const ORIGIN_ROLE: Record<OriginCard,'chat'|'reviewer'|'decider'>={main:'chat',reviewer:'reviewer',decider:'decider'};
const ORIGIN_START: Record<OriginCard,[string,string,string]>={main:['start-server','Iniciar servidor','Ligar principal'],reviewer:['start-reviewer','Iniciar revisor','Ligar revisor'],decider:['start-decider','Iniciar decisor','Ligar decisor']};
const originState=(s: any,card: OriginCard)=>s?.origins?.[ORIGIN_ROLE[card]];
const isApiOrigin=(s: any,card: OriginCard)=>originState(s,card)?.origin==='api';
const isCliOrigin=(s: any,card: OriginCard)=>originState(s,card)?.origin==='cli';
// Remoto = a função roda fora do llama.cpp: por API (nuvem) ou por CLI (programa da assinatura).
const isRemoteOrigin=(s: any,card: OriginCard)=>isApiOrigin(s,card)||isCliOrigin(s,card);
function cardMessage(card: OriginCard,text: string,error=false){if(card==='main')message(text,error);else if(card==='reviewer')reviewerMessage(text,error);else deciderMessage(text,error);}
async function originAction(card: OriginCard,fn: () => Promise<any>){try{await fn();}catch(e){cardMessage(card,plainError(e),true);try{await refresh();}catch{}}}
function keyStateText(k: any){return k?.source==='saved'?'Chave salva neste computador':k?.source==='session'?'Chave desta sessão (não foi possível cifrar no disco)':k?.source==='env'?`Chave da variável ${k.envVar}`:'Sem chave';}
function fillOrigin(s: any,card: OriginCard){
  const o=originState(s,card);if(!o)return;
  const api=o.origin==='api',cli=o.origin==='cli',remote=api||cli,kind=api?'api':cli?'cli':'local',running=!!o.running,active=card==='main'?s.active:card==='reviewer'?s.reviewer?.active:s.decider?.active;
  // Ocupado: a função roda (local ou nuvem); main recusa trocar a origem nesse caso.
  const busy=running||!!(card==='main'?s.running:card==='reviewer'?s.reviewer?.running:s.decider?.running);
  $(`${card}-card`).dataset.origin=kind;
  const sel=$(`${card}-origin`);sel.value=kind;sel.disabled=busy;
  $(`${card}-api`).hidden=!api;$(`${card}-cli`).hidden=!cli;
  {const ps=$(`${card}-program`);ps.replaceChildren(...(s.cliPrograms||[]).map((p: any)=>{const unsup=p.supported===false,op=option(p.id,unsup?`${p.label} (não suportado nesta versão)`:p.found?p.label:`${p.label} (não encontrado)`);op.disabled=unsup||!p.found;return op;}));ps.value=o.program||'claude';ps.disabled=busy;
    const cm=$(`${card}-cli-model`);if(document.activeElement!==cm)cm.value=o.cliModel||'';cm.disabled=busy;$(`${card}-cli-fetch`).disabled=busy||!cliProgramUsable(s,o.program);}
  const providers=(s.apiProviders||[]).filter((p: any)=>card!=='decider'||p.id==='openrouter'),ps=$(`${card}-provider`);
  ps.replaceChildren(...providers.map((p: any)=>option(p.id,p.label)));
  ps.value=providers.some((p: any)=>p.id===o.provider)?o.provider:(providers[0]?.id||'');ps.disabled=busy||card==='decider';
  const mi=$(`${card}-api-model`);if(document.activeElement!==mi)mi.value=o.model||'';mi.disabled=busy;
  $(`${card}-fetch-models`).disabled=busy;
  const label=providers.find((p: any)=>p.id===ps.value)?.label||'provedor',saved=o.key?.source==='saved';
  $(`${card}-key-state`).textContent=keyStateText(o.key);
  const reveal=$(`${card}-key-save`).dataset.reveal==='1'||!saved;
  $(`${card}-key-field`).hidden=!reveal;$(`${card}-key-save`).textContent=saved&&!reveal?'Trocar chave':'Salvar chave';
  $(`${card}-key-remove`).hidden=!(saved||o.key?.source==='session');
  const hostId=card==='main'?'access-host':`${card}-host`,host=active?.host||$(hostId).value||o.host||'127.0.0.1',local=host==='127.0.0.1';
  $(`${card}-api-cost`).textContent=(local?'':'Acessível pela rede com a chave do launcher. ')+`Cada pedido consome o seu saldo na ${label}.`;
  const [startId,localText,apiText]=ORIGIN_START[card];$(startId).textContent=remote?apiText:localText;
  const cloudActive=remote&&running&&active?.origin===o.origin;
  const fw=$(`${card}-firewall`),needsRule=card!=='main'&&cloudActive&&active.scope&&active.scope!=='Local'&&s.platform==='win32';
  fw.hidden=!needsRule;fw.textContent=needsRule?`Fora deste computador, crie a regra de firewall (Firewall do Windows, nesta tela) para liberar a porta ${active.port}.`:'';
  if(remote){
    const tag=cli?'CLI':'API',sum=`${tag}: ${active?.endpoint} · ${active?.sourceLabel} · ${active?.sourceModel}`;
    const localActive=!!active&&active.origin!=='api'&&active.origin!=='cli';// servidor local no ar (ex.: /v1/control/start): o preenchimento local vale
    if(card==='main'){
      if(!localActive)roleBadge('main',s.roles?.chat,`Ativo · ${tag} · ${active?.scope||'Local'}`);
      if(cloudActive)$('endpoint').textContent=sum;
      $('open-cli-terminal').disabled=true;
    }else if(!localActive){
      roleBadge(card,s.roles?.[ORIGIN_ROLE[card]],`Ativo · ${tag} · ${active?.scope||'Local'}`);
      const ep=$(`${card}-endpoint`);ep.hidden=!cloudActive;ep.textContent=cloudActive?sum:'';
    }
  }
  if(remote)setStartState(card);else if(card==='main')$('main-start-hint').textContent='';
}
// Origem API: o botão de ligar precisa de chave e de modelo; o texto ao lado diz o que falta (mesma condição que o desabilita).
function apiStartReason(card: OriginCard){
  const o=originState(snapshot,card);
  if(!['saved','session','env'].includes(o?.key?.source))return 'Cadastre a chave do provedor';
  return $(`${card}-api-model`).value.trim()?'':'Escolha um modelo';
}
// Origem CLI: o programa tem de existir nesta máquina; o OpenCode ainda precisa de um modelo.
// Programa instalado e suportado: só assim Buscar modelos e Ligar fazem sentido.
function cliProgramUsable(s: any,id: string){const p=(s?.cliPrograms||[]).find((x: any)=>x.id===id);return !!p&&p.found&&p.supported!==false;}
function cliStartReason(card: OriginCard){
  const o=originState(snapshot,card),prog=(snapshot?.cliPrograms||[]).find((p: any)=>p.id===o?.program);
  if(!prog)return 'Escolha o programa';
  if(prog.supported===false)return prog.unsupportedReason||`O ${prog.label} ainda não é suportado pela origem CLI.`;
  if(!prog.found)return `O ${prog.label} não foi encontrado nesta máquina.`;
  return prog.id==='opencode'&&!$(`${card}-cli-model`).value.trim()?'No OpenCode, escreva o modelo como provedor/modelo.':'';
}
function setStartState(card: OriginCard){
  const running=!!originState(snapshot,card)?.running||(card==='main'&&!!(snapshot?.running||snapshot?.chatRunning));
  // Principal por API: regra de sempre (modelo preenchido), sem exigir chave nem mostrar dica.
  if(card==='main'&&isApiOrigin(snapshot,card)){$('start-server').disabled=running||!$('main-api-model').value.trim();$('main-start-hint').textContent='';return;}
  const reason=running?'':isCliOrigin(snapshot,card)?cliStartReason(card):apiStartReason(card);
  $(ORIGIN_START[card][0]).disabled=running||!!reason;$(`${card}-start-hint`).textContent=reason;
}
function fillOrigins(s: any){for(const card of ['main','reviewer','decider'] as OriginCard[])fillOrigin(s,card);}
function wireOrigin(card: OriginCard){
  const role=ORIGIN_ROLE[card],apply=(v: any)=>originAction(card,async()=>{snapshot=await window.llama.originSet(role,v);fillOrigins(snapshot);await refresh();});
  $(`${card}-origin`).addEventListener('change',()=>apply({origin:$(`${card}-origin`).value}));
  $(`${card}-provider`).addEventListener('change',()=>apply({provider:$(`${card}-provider`).value}));
  for(const id of [`${card}-api-model`,`${card}-cli-model`])$(id).addEventListener('input',()=>{if(isRemoteOrigin(snapshot,card))setStartState(card);});
  $(`${card}-program`).addEventListener('change',()=>{$(`${card}-cli-models`).replaceChildren();apply({program:$(`${card}-program`).value});});
  $(`${card}-cli-model`).addEventListener('change',()=>apply({cliModel:$(`${card}-cli-model`).value.trim()}));
  $(`${card}-cli-fetch`).onclick=()=>originAction(card,async()=>{
    $(`${card}-cli-fetch`).disabled=true;cardMessage(card,'Buscando modelos…');
    try{const list=await window.llama.originCliModels(role,$(`${card}-program`).value);
      $(`${card}-cli-models`).replaceChildren(...list.map(id=>option(id,id)));
      cardMessage(card,list.length?`${list.length} modelos encontrados.`:'Nenhum modelo encontrado.');}
    finally{$(`${card}-cli-fetch`).disabled=!!originState(snapshot,card)?.running||!cliProgramUsable(snapshot,$(`${card}-program`).value);}});
  $(`${card}-api-model`).addEventListener('change',()=>apply({model:$(`${card}-api-model`).value.trim()}));
  $(`${card}-fetch-models`).onclick=()=>originAction(card,async()=>{
    $(`${card}-fetch-models`).disabled=true;cardMessage(card,'Buscando modelos…');
    try{const list=await window.llama.originModels(role,$(`${card}-provider`).value);
      $(`${card}-api-models`).replaceChildren(...list.map(m=>option(m.id,m.context?`${m.id} · contexto ${m.context}`:m.id)));
      cardMessage(card,list.length?`${list.length} modelos encontrados.`:'Nenhum modelo encontrado.');}
    finally{$(`${card}-fetch-models`).disabled=!!originState(snapshot,card)?.running;}});
  $(`${card}-key-save`).onclick=()=>originAction(card,async()=>{
    const save=$(`${card}-key-save`),input=$(`${card}-key-input`),saved=originState(snapshot,card)?.key?.source==='saved';
    if(saved&&save.dataset.reveal!=='1'){save.dataset.reveal='1';fillOrigin(snapshot,card);input.focus();return;}
    const key=input.value;
    try{snapshot=await window.llama.originKeySave(role,$(`${card}-provider`).value,key);cardMessage(card,'Chave salva.');}
    finally{input.value='';save.dataset.reveal='';}
    fillOrigins(snapshot);});
  $(`${card}-key-remove`).onclick=()=>originAction(card,async()=>{snapshot=await window.llama.originKeyRemove(role,$(`${card}-provider`).value);$(`${card}-key-save`).dataset.reveal='';cardMessage(card,'Chave removida.');fillOrigins(snapshot);});
}
// GPU integrada: também desenha a tela; se travar no cálculo, o PC inteiro congela (sem tela azul nem registro).
// Com Automático, avisa quando há uma integrada entre as placas do motor desse papel.
function showIntegratedWarning(role: Role,device: string){
  const list=roleDevices[role].list||[],box=$(`${role}-igpu`),who=role==='decider'?'o decisor':'o revisor';
  const chosen=device&&device!=='cpu'?list.find(d=>d.name===device):undefined;
  const gpu=chosen?(chosen.integrated?chosen:undefined):device?undefined:list.find(d=>d.integrated);
  box.hidden=!gpu;if(!gpu){box.textContent='';return;}
  const lead=chosen?'Atenção':'Atenção: no Automático o llama.cpp pode usar a GPU integrada';
  const batch=/^vulkan/i.test(gpu.name)?'limita o lote (-ub 128) e ':'';
  box.textContent=`${lead}. ${gpu.name} (${gpu.description}) é a GPU integrada, que também desenha a tela: se ela travar no cálculo, o PC inteiro congela. O launcher ${batch}vigia a RAM livre, a memória compartilhada da placa, os reinícios do driver de vídeo e pedidos travados, e para ${who} se algo sair do normal. Para não arriscar, escolha Só CPU${chosen?'':' ou uma placa dedicada'}.`;
}
// Motivo da última parada feita pelo vigia: a mensagem de "encerrado" que vem depois não a apaga.
const guardNotes: Record<Role|'chat',string>={reviewer:'',decider:'',chat:''};
window.llama.onGuardStop(({role,text}: {role: Role|'chat'; text: string})=>{guardNotes[role]=text;(role==='decider'?deciderMessage:role==='reviewer'?reviewerMessage:message)(text,true);});
function deciderMessage(text: string,error=false){const box=$('decider-message');box.textContent=text;box.classList.toggle('error',error);}
async function deciderAction(fn: () => Promise<any>){try{await fn();}catch(e){deciderMessage(e.message||String(e),true);}}
function option(value: string,text: string){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
// O "free" do --list-devices ignora o que os outros processos usam: aqui vai só o total.
function deviceOptions(role: Role){return [option('','Automático'),...(roleDevices[role].list||[]).map(x=>option(x.name,`${x.name} — ${x.description} (${(x.totalMiB/1024).toFixed(1)} GB no total)`)),option('cpu','Só CPU')];}
function showVerdict(id: string,result?: {level: string; text: string} | null,prefix=''){const box=$(id);box.hidden=!result;box.className=`resources${result?` ${result.level}`:''}`;box.textContent=result?prefix+result.text:'';}
function renderDeciderModels(container: HTMLElement,s: any){
  const local=(s.models||[]).filter((m: any)=>m.decision);container.replaceChildren();
  for(const item of s.decider?.models||[]){const card=document.createElement('article');card.className='suggestion';const title=document.createElement('strong');title.textContent=item.name;
    const have=local.some((m: any)=>new RegExp(item.match,'i').test(m.name));if(have){const tag=document.createElement('span');tag.className='local-tag';tag.textContent='nas suas pastas';title.append(tag);}
    const facts=document.createElement('p');facts.textContent=`${item.size} · ${item.media} · ${item.languages}`;const note=document.createElement('p');note.textContent=item.note;
    const actions=document.createElement('div');actions.className='suggestion-actions';const open=document.createElement('button');open.type='button';open.className='secondary small';open.textContent='Ver no Hugging Face ↗';open.onclick=()=>action(()=>window.llama.openEngineLink(item.id));actions.append(open);
    card.append(title,facts,note,actions);container.append(card);}
}
function fillDecider(s: any){
  const d=s.decider||{},cfg=d.config||{},running=!!d.running,models=(s.models||[]).filter((m: any)=>m.decision);
  const modelSelect=$('decider-model'),previous=modelSelect.value||cfg.modelPath||'';
  modelSelect.replaceChildren(option('',models.length?'Desligado (sem decisor)':'Nenhum modelo de decisão nas pastas'),...models.map((m: any)=>option(m.path,`${m.name} · ${(m.size/1024**3).toFixed(1)} GB`)));
  modelSelect.value='';
  if(models.some((m: any)=>m.path===(d.active?.modelPath||previous)))modelSelect.value=d.active?.modelPath||previous;
  const deviceSelect=$('decider-device'),wanted=deviceSelect.dataset.ready?deviceSelect.value:String(cfg.device||'');deviceSelect.dataset.ready='1';
  fillRoleEngine(s,'decider',running);loadRoleDevices(s,'decider');
  deviceSelect.replaceChildren(...deviceOptions('decider'));
  if(wanted&&![...deviceSelect.options].some(o=>o.value===wanted))deviceSelect.append(option(wanted,roleDevices.decider.list?.length?`${wanted} — não existe neste motor`:wanted));deviceSelect.value=d.active?.device??wanted;
  if(!$('decider-context').value||d.active)$('decider-context').value=d.active?.context||cfg.context||'4096';
  const hostSelect=$('decider-host'),host=d.active?.host||hostSelect.value||cfg.host||'127.0.0.1';
  hostSelect.replaceChildren(...(s.accessOptions||[]).map((x: any)=>option(x.host,x.name)));hostSelect.value=(s.accessOptions||[]).some((x: any)=>x.host===host)?host:'127.0.0.1';
  for(const id of ['decider-model','decider-device','decider-context','decider-host'])$(id).disabled=running;
  // O processo existe antes de o modelo carregar: até lá não há endereço (active), só "Carregando…".
  const ready=running&&!!d.active;
  $('start-decider').hidden=running;{const reason=!s.engineReady?'Instale o llama.cpp (Configurações › 01)':!models.length?'Nenhum modelo de decisão nas pastas':'';if(isRemoteOrigin(s,'decider'))setStartState('decider');else{$('start-decider').disabled=!!reason;$('decider-start-hint').textContent=reason;}}$('stop-decider').hidden=!running;$('copy-decider-endpoint').hidden=!ready;$('test-decider').disabled=!ready;
  roleBadge('decider',s.roles?.decider,ready?`Ativo · ${d.active.scope||''}`:'');
  $('decider-endpoint').hidden=!ready;$('decider-endpoint').textContent=ready?`API: ${d.active.endpoint} · ${d.active.name} · dispositivo ${d.active.device==='cpu'?'CPU':d.active.device||'automático'} · contexto ${d.active.context}`:'';
  showVerdict('decider-resources',d.active?.resources);
  const mainDevice=String(s.config?.engineProfiles?.[s.config?.selectedModelPath]?.[s.mainEngineKey]?.device||'');
  const chosen=models.find((m: any)=>m.path===modelSelect.value),small=!!chosen&&chosen.size<=(d.cpuMaxBytes||0);
  $('decider-hint').textContent=!s.engineReady?'Instale o llama.cpp em Configurações para usar o decisor.':!models.length?'Nenhum GGUF de decisão nas pastas de modelos. Baixe um dos modelos sugeridos abaixo para uma das pastas e clique em Atualizar lista.':
    small?(deviceSelect.value==='cpu'?'Modelo muito pequeno: responde rápido na CPU e deixa as GPUs para o principal e o revisor.':'Este modelo é muito pequeno: escolha Só CPU. Ele responde rápido e deixa as GPUs para o principal e o revisor.'):
    mainDevice&&mainDevice===deviceSelect.value?`O modelo principal também usa ${mainDevice}: os dois dividem a memória dessa placa. Prefira outra GPU (como a integrada) ou Só CPU.`:'Escolha uma placa que o modelo principal não usa (a GPU integrada, por exemplo) ou Só CPU, para os dois rodarem juntos sem disputar memória.';
  showIntegratedWarning('decider',running?String(d.active?.device??cfg.device??''):deviceSelect.value);
  renderDeciderModels($('decider-models'),s);renderDeciderModels($('models-decider-list'),s);
}
for(const id of ['decider-model','decider-device'])$(id).addEventListener('change',()=>{if(snapshot)fillDecider(snapshot);});
// Na mesma GPU, a ordem que funcionou nos testes (T4 e L4) é Principal, Decisor, Revisor.
function roleOrderHint(){return snapshot?.active?'':' Dica: com tudo na mesma GPU, suba na ordem Principal, Decisor, Revisor; o principal ainda não está rodando.';}
$('start-decider').onclick=()=>deciderAction(async()=>{if(isRemoteOrigin(snapshot,'decider')){const cli=isCliOrigin(snapshot,'decider');$('start-decider').disabled=true;deciderMessage(cli?'Ligando o Decisor por CLI…':'Ligando o Decisor por API…');try{await window.llama.originStart('decider',{host:$('decider-host').value});deciderMessage(cli?'Decisor por CLI ligado. Use o link da API ou teste uma decisão abaixo.':'Decisor por API ligado. Use o link da API ou teste uma decisão abaixo.');}finally{await refresh();}return;}const path=$('decider-model').value;if(!path)throw Error('Escolha um modelo de decisão.');
  $('start-decider').disabled=true;deciderMessage('Carregando o modelo de decisão…');$('decider-log').textContent='';
  try{await window.llama.startDecider(path,{device:$('decider-device').value,context:$('decider-context').value.trim(),host:$('decider-host').value});deciderMessage('Decisor pronto. Use o link da API ou teste uma decisão abaixo.'+roleOrderHint());$('decider-test-box').open=true;}
  finally{await refresh();}});
$('stop-decider').onclick=()=>deciderAction(async()=>{await window.llama.stopDecider();deciderMessage('Encerrando o decisor…');});
$('copy-decider-endpoint').onclick=()=>deciderAction(async()=>{await window.llama.copyDeciderEndpoint();deciderMessage(snapshot?.decider?.active?.scope==='Local'?'Link da API copiado.':'Link da API copiado. Na rede, envie também a chave de API (a mesma do servidor principal).');});
$('decider-guide').onclick=()=>action(()=>window.llama.openEngineLink('deciderAll'));
$('test-decider').onclick=()=>deciderAction(async()=>{$('test-decider').disabled=true;deciderMessage('Perguntando ao decisor…');
  try{const r=await window.llama.testDecider({state:$('decider-state').value,question:$('decider-question').value,options:$('decider-options').value});
    const box=$('decider-result');const head=document.createElement('strong');head.textContent=r.headline;box.replaceChildren(head,...r.rows.map(([label,p])=>{const row=document.createElement('div');row.className='decider-row';const name=document.createElement('span');name.textContent=label;const bar=document.createElement('span');const fill=document.createElement('i');fill.style.width=`${Math.max(1,Math.round(p*100))}%`;bar.append(fill);const value=document.createElement('span');value.textContent=`${(p*100).toFixed(1)}%`;row.append(name,bar,value);return row;}));box.hidden=false;
    deciderMessage(`Resposta em ${r.ms} ms.`);}
  finally{$('test-decider').disabled=!snapshot?.decider?.active;}});
window.llama.onDeciderLog(line=>{const box=$('decider-log');const current=box.textContent.startsWith('Nenhum registro ainda')?'':box.textContent;box.textContent=(current+line).slice(-30000);box.scrollTop=box.scrollHeight;});
for(const card of ['main','reviewer','decider'] as OriginCard[])wireOrigin(card);
// Revisor: segundo modelo que gera texto, com a conta de memória antes de iniciar.
let reviewerCheck: {key: string; result: {level: string; text: string} | null}={key:'',result:null},reviewerTimer: any=null,trio: any=null,trioLoading=false;
function plainError(e: any){return String(e?.message||e).replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'');}
function reviewerMessage(text: string,error=false){const box=$('reviewer-message');box.textContent=text;box.classList.toggle('error',error);}
async function reviewerAction(fn: () => Promise<any>){try{await fn();}catch(e){reviewerMessage(plainError(e),true);}}
function reviewerOptions(){return {device:$('reviewer-device').value,context:$('reviewer-context').value.trim(),host:$('reviewer-host').value||'127.0.0.1',fit:$('reviewer-fit').value||'off',cpuMoe:$('reviewer-cpumoe').value.trim(),moeCacheMib:$('reviewer-moecache').value.trim(),extraArgs:$('reviewer-extra').value.trim()};}
function deviceName(device: string,role: Role='reviewer'){const found=roleDevices[role].list?.find(x=>x.name===device);return device==='cpu'?'CPU':found?`${found.name} (${found.description})`:device||'automático';}
// No Strata/PolyStrata o revisor não depende do llama.cpp, e dispositivo, -fit e esforço não existem no card.
function reviewerIsStrata(){return (snapshot?.models||[]).find((m: any)=>m.path===$('reviewer-model').value)?.engine==='strata';}
function showReviewerFields(){const strata=reviewerIsStrata();
  for(const id of ['reviewer-engine','reviewer-device','reviewer-effort','reviewer-fit','reviewer-cpumoe','reviewer-moecache','reviewer-extra'])$(id).closest('label')!.hidden=strata;
  if(strata)$('reviewer-budget').closest('label')!.hidden=true;$('reviewer-strata-hint').hidden=!strata;}
function updateReviewerStart(){
  const s=snapshot;if(!s)return;if(isRemoteOrigin(s,'reviewer')){setStartState('reviewer');return;}
  const reason=!s.engineReady&&!reviewerIsStrata()?'Instale o llama.cpp (Configurações › 01)':!$('reviewer-model').value?'Escolha um modelo':reviewerCheck.result?.level==='no'?'Sem memória livre suficiente (veja o aviso acima)':'';
  $('start-reviewer').disabled=!!reason;$('reviewer-start-hint').textContent=reason;
}
// Mede de novo só quando muda o que entra na conta: modelo, dispositivo, contexto ou o que está rodando.
function scheduleReviewerCheck(){
  const s=snapshot;if(!s)return;
  if(isRemoteOrigin(s,'reviewer')){clearTimeout(reviewerTimer);reviewerCheck={key:'',result:null};showVerdict('reviewer-resources',null);return;}
  if(s.reviewer?.running){clearTimeout(reviewerTimer);reviewerCheck={key:'',result:null};showVerdict('reviewer-resources',s.reviewer.active?.resources);updateReviewerStart();return;}
  const path=$('reviewer-model').value,options=reviewerOptions();
  const key=JSON.stringify([path,options,s.engineReady,s.running,s.active?.modelPath,s.chatRunning,s.decider?.running,s.decider?.active?.modelPath,s.config?.engineDir,roleEngineDir(s,'reviewer')]);
  if(key===reviewerCheck.key){updateReviewerStart();return;}
  clearTimeout(reviewerTimer);reviewerCheck={key,result:null};updateReviewerStart();
  if(!path||!s.engineReady&&!reviewerIsStrata()){showVerdict('reviewer-resources',null);return;}
  showVerdict('reviewer-resources',{level:'checking',text:'Medindo a memória…'});
  reviewerTimer=setTimeout(async()=>{
    try{const r=await window.llama.checkReviewer(path,options);if(reviewerCheck.key!==key)return;reviewerCheck.result=r.result;
      showVerdict('reviewer-resources',r.result,r.result.level==='no'?'':`${options.device||reviewerIsStrata()?'':`${deviceName(r.device)} · `}${r.choice?`${r.choice} · `:''}`);}
    catch(e){if(reviewerCheck.key!==key)return;showVerdict('reviewer-resources',{level:'unknown',text:`Sem medição: ${plainError(e)}`});}
    updateReviewerStart();
  },400);
}
function fillReviewer(s: any){
  const r=s.reviewer||{},cfg=r.config||{},running=!!r.running,ready=running&&!!r.active;
  const models=(s.models||[]).filter((m: any)=>!m.decision&&['llamacpp','strata'].includes(m.engine||'llamacpp'));
  const modelSelect=$('reviewer-model'),wantedModel=r.active?.modelPath||(modelSelect.dataset.ready?modelSelect.value:cfg.modelPath)||'';modelSelect.dataset.ready='1';
  modelSelect.replaceChildren(option('',models.length?'Selecione um modelo':'Nenhum modelo nas pastas'),...models.map((m: any)=>option(m.path,m.engine==='strata'?m.name:`${m.name} · ${(m.size/1024**3).toFixed(1)} GB`)));
  modelSelect.value=models.some((m: any)=>m.path===wantedModel)?wantedModel:'';showReviewerFields();
  // O campo guarda o que foi pedido; com Automático, o dispositivo escolhido aparece no endereço.
  const deviceSelect=$('reviewer-device'),wanted=deviceSelect.dataset.ready?deviceSelect.value:String(cfg.device||'');deviceSelect.dataset.ready='1';
  fillRoleEngine(s,'reviewer',running);loadRoleDevices(s,'reviewer');
  deviceSelect.replaceChildren(...deviceOptions('reviewer'));
  if(wanted&&![...deviceSelect.options].some(o=>o.value===wanted))deviceSelect.append(option(wanted,roleDevices.reviewer.list?.length?`${wanted} — não existe neste motor`:wanted));deviceSelect.value=wanted;
  if(!$('reviewer-context').value||r.active)$('reviewer-context').value=r.active?.context||cfg.context||'8192';
  if(!$('reviewer-fit').dataset.ready||r.active){const src=r.active?.requested||r.active||cfg;$('reviewer-fit').value=src.fit||'off';$('reviewer-cpumoe').value=src.cpuMoe||'';$('reviewer-moecache').value=src.moeCacheMib||'';$('reviewer-extra').value=src.extraArgs||'';$('reviewer-fit').dataset.ready='1';}
  const hostSelect=$('reviewer-host'),host=r.active?.host||(hostSelect.dataset.ready?hostSelect.value:cfg.host)||'127.0.0.1';
  hostSelect.dataset.ready='1';
  hostSelect.replaceChildren(...s.accessOptions.map(item=>option(item.host,item.name)));
  hostSelect.value=s.accessOptions.some(item=>item.host===host)?host:'127.0.0.1';
  $('reviewer-network').hidden=hostSelect.value==='127.0.0.1';
  for(const id of ['reviewer-model','reviewer-device','reviewer-context','reviewer-host','reviewer-fit','reviewer-cpumoe','reviewer-moecache','reviewer-extra'])$(id).disabled=running;
  fillReviewerEffort(s);
  $('start-reviewer').hidden=running;$('check-reviewer').hidden=running;$('stop-reviewer').hidden=!running;$('copy-reviewer-endpoint').hidden=!ready;
  roleBadge('reviewer',s.roles?.reviewer,ready?`Ativo · ${r.active.scope||'Local'}`:'');
  $('reviewer-endpoint').hidden=!ready;$('reviewer-endpoint').textContent=ready?`API: ${r.active.endpoint} · Modelo API: ${r.active.modelId} · ${r.active.name}${r.active.engine==='strata'?'':` · ${deviceName(r.active.device)}`}${r.active.moeCacheMib?` · cache de especialistas ${r.active.moeCacheMib} MiB`:''} · contexto ${r.active.context}${r.active.effort?` · esforço ${effortText[r.active.effort]||r.active.effort}`:''}`:'';
  showIntegratedWarning('reviewer',running&&r.active?String(r.active.device||''):deviceSelect.value);
  scheduleReviewerCheck();fillTrio(s);
}
// O esforço e o limite do raciocínio são do perfil do modelo: o card só dá acesso ao perfil de quem é o revisor, sem trocar o principal.
let effortSeq=0;
async function fillReviewerEffort(s: any){
  const select=$('reviewer-effort'),path=$('reviewer-model').value,seq=++effortSeq;
  const key=String(s.roleEngines?.reviewer?.key||''),dir=String(s.roleEngines?.reviewer?.dir||''),profile=s.config?.engineProfiles?.[path]?.[key]||null;
  const saved=String(profile?.effort||''),running=!!s.reviewer?.running;
  let field: ParameterField|undefined,limit: ParameterField|undefined;
  if(path&&s.engineReady)try{const {fields}=await window.llama.parameterSchema(path,profile||{},dir);field=fields.find(f=>f.key==='effort');limit=fields.find(f=>f.key==='reasoningBudget');}catch{}
  if(seq!==effortSeq)return;if(reviewerIsStrata()){showReviewerFields();return;}
  const choices=field?.applicable?field.options||[]:[];
  select.replaceChildren(option('',field&&!field.applicable?'Não se aplica':'Automático'),...choices.map(x=>option(x,effortText[x]||x)));
  if(saved&&!choices.includes(saved))select.append(option(saved,`${effortText[saved]||saved} (não aceito)`));
  select.value=saved;select.disabled=running||!field||(!field.applicable&&!saved);
  select.title=(field?.applicable?field.hint:field?.reason)||'';
  // Some quando o motor não tem a opção, a não ser que haja um valor salvo para apagar.
  const budget=$('reviewer-budget'),kept=String(profile?.reasoningBudget||'');
  budget.closest('label')!.hidden=!!limit&&!limit.applicable&&!kept;
  if(document.activeElement!==budget)budget.value=kept;
  budget.disabled=running||!limit;budget.title=(limit?.applicable?limit.hint:limit?.reason)||'';
}
const saveReviewerReasoning=(name: string,read: ()=>Record<string, string>)=>()=>reviewerAction(async()=>{
  const path=$('reviewer-model').value,changed=read();if(!path)return;
  try{
    // Lê o perfil na hora: o principal pode ter salvado outros ajustes do mesmo modelo.
    const fresh=await window.llama.state(),key=String(fresh.roleEngines?.reviewer?.key||''),dir=String(fresh.roleEngines?.reviewer?.dir||'');
    const now=fresh.config.engineProfiles?.[path]?.[key],saved=await window.llama.saveProfile(path,{...normalized(now||fresh.profileDefaults?.llamacpp||defaultProfiles.llamacpp),...changed},dir);
    snapshot.config=saved.config;
    if(selectedSettingsModel()?.path===path&&engineKeyOf(settingsEngineDir())===key){values={...settings(),...changed};if(schema)renderParams(schema);}
    reviewerMessage(`${name} salvo no perfil deste modelo para ${keyLabel(key)}. Vale no próximo início dele.`);
  }finally{await fillReviewerEffort(snapshot);}
});
$('reviewer-effort').onchange=saveReviewerReasoning('Esforço',()=>({effort:$('reviewer-effort').value}));
$('reviewer-budget').onchange=saveReviewerReasoning('Limite do raciocínio',()=>({reasoningBudget:$('reviewer-budget').value.trim()}));
function fillTrio(s: any){
  $('suggest-trio').disabled=trioLoading||!s.engineReady;
  $('trio').hidden=!trio;if(!trio)return;
  const row=(role: string,text: string)=>{const line=document.createElement('div');line.className='trio-row';const b=document.createElement('b');b.textContent=role;const span=document.createElement('span');span.textContent=text;line.append(b,span);return line;};
  $('trio-lines').replaceChildren(row('Principal',trio.main.name),row('Revisor',`${trio.reviewer.name} · ${deviceName(trio.reviewer.device)}`),row('Decisor',trio.decider?`${trio.decider.name} · ${deviceName(trio.decider.device,'decider')}${trio.decider.small?' (muito pequeno: basta a CPU)':''}`:'nenhum modelo de decisão coube'));
  const light=trio.cpuDecider;$('use-trio-cpu').hidden=!light;
  if(light)$('trio-lines').append(row('Ou na CPU',`${light.name} como decisor: é muito pequeno, responde rápido e deixa as GPUs para o principal e o revisor. ${light.result.text}`));
  showVerdict('trio-resources',trio.result);
  const busy=!!(s.running||s.chatRunning||s.decider?.running||s.reviewer?.running);
  $('use-trio').disabled=busy;$('use-trio-cpu').disabled=busy;
  $('trio-note').textContent=busy?'A conta considera parados os modelos do launcher em execução. Pare-os para usar este trio.':'Usar este trio só preenche os campos; inicie o principal, o revisor e o decisor quando quiser.';
}
// Trocar o motor muda os nomes dos dispositivos (CUDA0, Vulkan1…): o campo volta para Automático.
for(const role of ['reviewer','decider'] as Role[])$(`${role}-engine`).onchange=()=>(role==='decider'?deciderAction:reviewerAction)(async()=>{
  const next=await window.llama.setRoleEngine(role,$(`${role}-engine`).value);snapshot=next;
  roleDevices[role].list=null;roleDevices[role].dir='';const device=$(`${role}-device`);if(device.value!=='cpu')device.value='';device.dataset.ready='1';
  if(role==='decider')fillDecider(next);else{reviewerCheck.key='';fillReviewer(next);}
  (role==='decider'?deciderMessage:reviewerMessage)('Motor salvo. Confira o dispositivo: os nomes mudam de um motor para outro (Só CPU continua valendo).');
});
for(const id of ['reviewer-model','reviewer-device'])$(id).onchange=()=>{showReviewerFields();scheduleReviewerCheck();if(id==='reviewer-model'&&snapshot)fillReviewerEffort(snapshot);};
$('reviewer-context').oninput=()=>scheduleReviewerCheck();
for(const id of ['reviewer-fit','reviewer-cpumoe','reviewer-moecache','reviewer-extra'])$(id).oninput=()=>scheduleReviewerCheck();
$('check-reviewer').onclick=()=>{reviewerCheck.key='';scheduleReviewerCheck();};
$('reviewer-host').onchange=()=>{$('reviewer-network').hidden=$('reviewer-host').value==='127.0.0.1';};
$('copy-reviewer-key').onclick=()=>reviewerAction(async()=>{await window.llama.copyKey();reviewerMessage('Chave copiada.');});
$('start-reviewer').onclick=()=>reviewerAction(async()=>{if(isRemoteOrigin(snapshot,'reviewer')){const cli=isCliOrigin(snapshot,'reviewer');$('start-reviewer').disabled=true;reviewerMessage(cli?'Ligando o Revisor por CLI…':'Ligando o Revisor por API…');try{await window.llama.originStart('reviewer',{host:$('reviewer-host').value||'127.0.0.1'});reviewerMessage(cli?'Revisor por CLI ligado. Use o link da API no seu cliente.':'Revisor por API ligado. Use o link da API no seu cliente.');}finally{await refresh();}return;}const path=$('reviewer-model').value;if(!path)throw Error('Escolha o modelo revisor.');
  $('start-reviewer').disabled=true;reviewerMessage('Conferindo a memória e carregando o revisor…');$('reviewer-log').textContent='';
  try{await window.llama.startReviewer(path,reviewerOptions());reviewerMessage('Revisor pronto. Use o link da API no seu cliente (no DepTriagem, campo Revisor local).'+roleOrderHint());}
  finally{reviewerCheck.key='';await refresh();}});
$('stop-reviewer').onclick=()=>reviewerAction(async()=>{await window.llama.stopReviewer();reviewerMessage('Encerrando o revisor…');});
$('copy-reviewer-endpoint').onclick=()=>reviewerAction(async()=>{await window.llama.copyReviewerEndpoint();reviewerMessage('Link da API copiado. O nome do modelo na API é '+(snapshot?.reviewer?.active?.modelId||'modelo-revisor')+'.');});
$('suggest-trio').onclick=()=>reviewerAction(async()=>{
  trio=null;trioLoading=true;fillTrio(snapshot);reviewerMessage('Calculando os trios que cabem juntos… pode levar um minuto.');
  try{trio=await window.llama.suggestTrio();reviewerMessage(trio?'':'Nenhum trio dos modelos das suas pastas cabe junto neste computador. Tente modelos ou contextos menores.',!trio);}
  finally{trioLoading=false;fillTrio(snapshot);}});
const applyTrio=(cpu: boolean)=>reviewerAction(async()=>{
  if(!trio)return;
  const t={...trio,decider:cpu?trio.cpuDecider:trio.decider};
  $('model').value=t.main.path;$('settings-model').value=t.main.path;updateModelDetail();await window.llama.selectModel(t.main.path);
  snapshot.config.selectedModelPath=t.main.path;
  const pick=(id: string,value: string)=>{const select=$(id);if(![...select.options].some(o=>o.value===value))select.append(option(value,value));select.value=value;};
  pick('reviewer-model',t.reviewer.path);pick('reviewer-device',t.reviewer.device);$('reviewer-context').value=t.reviewer.context;
  // A sugestão foi estimada com o revisor inteiro no dispositivo, sem -fit nem opções MoE.
  $('reviewer-fit').value='off';$('reviewer-cpumoe').value='';$('reviewer-moecache').value='';$('reviewer-extra').value='';
  if(t.decider){pick('decider-model',t.decider.path);pick('decider-device',t.decider.device);$('decider-context').value=t.decider.context;}
  fillDecider(snapshot);fillReviewerEffort(snapshot);
  scheduleReviewerCheck();reviewerMessage('Campos preenchidos. Inicie o principal, o revisor e o decisor.');});
$('use-trio').onclick=()=>applyTrio(false);
$('use-trio-cpu').onclick=()=>applyTrio(true);
window.llama.onReviewerLog(line=>{const box=$('reviewer-log');const current=box.textContent.startsWith('Nenhum registro ainda')?'':box.textContent;box.textContent=(current+line).slice(-30000);box.scrollTop=box.scrollHeight;});
window.llama.onReviewerStopped(code=>{if(guardNotes.reviewer){reviewerMessage(guardNotes.reviewer,true);guardNotes.reviewer='';}else reviewerMessage(code==null?'Revisor encerrado.':`Revisor encerrado (${code}).`);refresh().catch(e=>message(e.message,true));});
function fillControlApi(s: any){const c=s.controlApi||{};$('control-api').checked=!!c.enabled;
  const badge=$('control-api-badge');badge.textContent=c.running?'Ativa':c.enabled?'Com erro':'Desligada';badge.classList.toggle('off',!c.enabled);badge.classList.toggle('error',!!c.enabled&&!c.running);
  const address=$('control-api-address');address.classList.toggle('error',!!c.error);
  address.textContent=c.error?c.error:c.running?`${c.address}/v1/control`:'Desligada: nenhuma porta aberta.';
  $('control-api-detail').textContent=c.tokenSource==='env'?`Token: variável ${c.envVar} deste usuário (o cliente precisa ter o mesmo valor). Para trocar, mude a variável e reabra o launcher.`:`Token: gerado pelo launcher. Copie-o e defina ${c.envVar} com esse valor no DepTriagem.`;
  $('rotate-control-token').disabled=c.tokenSource==='env';}
const WEB_DETAIL: Record<string,string>={duckduckgo:'Sem chave e sem cadastro, mas o DuckDuckGo costuma recusar a busca completa vinda de programas: aí só vêm respostas rápidas (resumos da Wikipédia e sites oficiais). Para resultados completos, use a Brave Search ou o SearXNG.',brave:'Crie a chave em api-dashboard.search.brave.com: a Brave dá um crédito grátis por mês, cobra o que passar dele e pede cartão de crédito. A chave fica cifrada neste computador e só vai para a Brave.',searxng:'Seu próprio buscador, por exemplo no Docker: docker run -d -p 8888:8080 searxng/searxng. No settings.yml dele, inclua json em search.formats.'};
// Vigia: liga/desliga, limites e a última leitura. Os campos não são sobrescritos enquanto a pessoa digita.
const GUARD_FIELDS: [string,string][]=[['min-ram','minRamFreeMb'],['min-commit','minCommitFreeMb'],['min-vram','minVramFreeMb'],['min-shared','minGpuSharedFreeMb'],['max-temp','maxGpuTempC'],['warn-temp','warnGpuTempC'],['timeout-chat','chatTimeoutSec'],['timeout-reviewer','reviewerTimeoutSec'],['timeout-decider','deciderTimeoutSec']];
function guardMessage(text: string,error=false){const box=$('guard-message');box.textContent=text;box.classList.toggle('error',error);}
function showGuardStatus(status: any,enabled: boolean){$('guard-status').textContent=!enabled?'Vigia desligado: nenhuma checagem roda.':status?.lines?.length?`Última leitura ${new Date(status.at).toLocaleTimeString()}\n${status.lines.join('\n')}`:'Nenhuma leitura ainda: o vigia começa quando um modelo local fica pronto.';}
function fillGuard(s: any){const g=s.guard;if(!g)return;const c=g.config;
  $('guard-enabled').checked=c.enabled;$('guard-stop-main').checked=c.stopMain;$('guard-stop-main').disabled=!c.enabled;
  for(const [id,key] of GUARD_FIELDS){const input=$(`guard-${id}`);if(document.activeElement!==input&&!input.dataset.dirty)input.value=String(c[key]);input.disabled=!c.enabled;}
  const badge=$('guard-badge');badge.textContent=c.enabled?'Ligado':'Desligado';badge.classList.toggle('off',!c.enabled);
  showGuardStatus(g.status,c.enabled);}
async function guardAction(fn: ()=>Promise<any>,ok?: string){try{const g=await fn();snapshot.guard=g;for(const [id] of GUARD_FIELDS)delete $(`guard-${id}`).dataset.dirty;fillGuard(snapshot);guardMessage(ok||'');}catch(e){guardMessage(plainError(e),true);}}
for(const [id] of GUARD_FIELDS)$(`guard-${id}`).addEventListener('input',()=>{$(`guard-${id}`).dataset.dirty='1';});
$('guard-enabled').onchange=()=>guardAction(()=>window.llama.guardSet({enabled:$('guard-enabled').checked}),$('guard-enabled').checked?'Vigia ligado.':'Vigia desligado: nenhuma checagem roda.');
$('guard-stop-main').onchange=()=>guardAction(()=>window.llama.guardSet({stopMain:$('guard-stop-main').checked}),'Salvo.');
$('guard-save').onclick=()=>guardAction(()=>window.llama.guardSet(Object.fromEntries(GUARD_FIELDS.map(([id,key])=>[key,$(`guard-${id}`).value.trim()]))),'Limites salvos. Valem na próxima leitura.');
$('guard-reset').onclick=()=>guardAction(()=>window.llama.guardReset(),'Limites padrão restaurados.');
window.llama.onGuardStatus(status=>{if(snapshot?.guard){snapshot.guard.status=status;showGuardStatus(status,snapshot.guard.config.enabled);}});
window.llama.onGuardWarn(({role,text})=>{guardMessage(text,true);if(role==='reviewer')reviewerMessage(text,true);else if(role==='decider')deciderMessage(text,true);else if(role==='chat')message(text,true);});
function fillWeb(s: any){const w=s.web;if(!w)return;const c=w.config;
  $('web-enabled').checked=c.enabled;$('web-default').checked=c.defaultOn;$('web-default').disabled=!c.enabled;
  const sel=$('web-provider');if(sel.options.length!==w.providers.length)sel.replaceChildren(...w.providers.map((p: any)=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.label;return o;}));sel.value=c.provider;
  if(document.activeElement!==$('web-searxng-url'))$('web-searxng-url').value=c.searxngUrl;
  const brave=c.provider==='brave',searx=c.provider==='searxng';
  $('web-brave-field').hidden=!brave;$('web-key-save').hidden=!brave;$('web-key-remove').hidden=!brave||w.braveKey==='none';$('web-searxng-field').hidden=!searx;$('web-searxng-save').hidden=!searx;
  $('web-brave-key').placeholder=w.braveKey==='saved'?'Chave salva (cifrada). Digite outra para trocar.':w.braveKey==='session'?'Chave só desta sessão (sem cofre do sistema).':'Cole a chave aqui';
  $('web-provider-detail').textContent=WEB_DETAIL[c.provider]||'';
  const badge=$('web-badge');badge.textContent=c.enabled?(c.defaultOn?'Ligada por padrão':'Ligada'):'Desligada';badge.classList.toggle('off',!c.enabled);}
async function webAction(fn: ()=>Promise<any>,ok?: string){const box=$('web-message');box.classList.remove('error');box.textContent='';try{const w=await fn();if(w&&w.config){snapshot.web=w;fillWeb(snapshot);}if(ok)box.textContent=ok;}catch(e){box.textContent=String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');box.classList.add('error');}}
$('web-enabled').onchange=()=>webAction(()=>window.llama.webSet({enabled:$('web-enabled').checked}),$('web-enabled').checked?'Pesquisa liberada. Na página de conversa, use o botão Web.':'Pesquisa desligada: a página de conversa não acessa a internet.');
$('web-default').onchange=()=>webAction(()=>window.llama.webSet({defaultOn:$('web-default').checked}));
$('web-provider').onchange=()=>webAction(()=>window.llama.webSet({provider:$('web-provider').value}));
$('web-searxng-save').onclick=()=>webAction(()=>window.llama.webSet({searxngUrl:$('web-searxng-url').value}),'Endereço salvo.');
const BROWSER_MODE_DETAIL: Record<string,string>={aprovar:'Antes de enviar um formulário ou clicar em botões como comprar, pagar, enviar, excluir ou publicar, a conversa pede sua aprovação. A detecção é pelo texto do botão: alguns casos podem passar sem pedido.',automatico:'O modelo age sem pedir aprovação. Use o botão Parar da janela se precisar interromper.'};
function fillBrowser(s: any){const b=s.browser;if(!b)return;const c=b.config;
  $('browser-enabled').checked=c.enabled;$('browser-default').checked=c.defaultOn;$('browser-network').checked=c.network;$('browser-mode').value=c.mode;
  for(const id of ['browser-default','browser-network','browser-mode','browser-open'])$(id).disabled=!c.enabled;
  $('browser-mode-detail').textContent=BROWSER_MODE_DETAIL[c.mode]||'';
  const badge=$('browser-badge');badge.textContent=c.enabled?(c.defaultOn?'Ligado por padrão':'Ligado'):'Desligado';badge.classList.toggle('off',!c.enabled);}
async function browserAction(fn: ()=>Promise<any>,ok?: string){const box=$('browser-message');box.classList.remove('error');box.textContent='';try{const b=await fn();if(b&&b.config){snapshot.browser=b;fillBrowser(snapshot);}if(ok)box.textContent=ok;}catch(e){box.textContent=String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');box.classList.add('error');}}
$('browser-enabled').onchange=()=>browserAction(()=>window.llama.browserSet({enabled:$('browser-enabled').checked}),$('browser-enabled').checked?'Navegador liberado. Na página de conversa, use o botão Navegador.':'Navegador desligado: o modelo não abre mais sites.');
$('browser-default').onchange=()=>browserAction(()=>window.llama.browserSet({defaultOn:$('browser-default').checked}));
$('browser-mode').onchange=()=>browserAction(()=>window.llama.browserSet({mode:$('browser-mode').value}));
$('browser-network').onchange=()=>browserAction(()=>window.llama.browserSet({network:$('browser-network').checked}),$('browser-network').checked?'A página aberta pela rede também pode usar o navegador.':'Só a página aberta neste computador usa o navegador.');
$('browser-open').onclick=()=>browserAction(()=>window.llama.browserOpen());
const FOLDERS_MODE_DETAIL: Record<string,string>={aprovar:'Antes de criar ou substituir um arquivo, a conversa pede sua aprovação mostrando o caminho e o tamanho. Listar, ler, buscar e criar pastas não pedem.',automatico:'O modelo grava sem pedir aprovação nas pastas com gravação. Substituir sempre manda a versão anterior para a Lixeira.'};
function fillFolders(s: any){const f=s.folders;if(!f)return;const c=f.config;
  $('folders-enabled').checked=c.enabled;$('folders-default').checked=c.defaultOn;$('folders-network').checked=c.network;$('folders-mode').value=c.mode;
  for(const id of ['folders-default','folders-network','folders-mode'])$(id).disabled=!c.enabled;
  // Pasta de trabalho padrão: usada pela interface do llama.cpp (MCP) e como escolha inicial na página de conversa.
  const work=$('folders-work') as HTMLSelectElement;work.replaceChildren(new Option('Nenhuma',''),...c.list.map((it: any)=>new Option(it.path,it.path)));
  work.value=c.work||'';work.disabled=!c.enabled||!c.list.length;
  $('folders-mode-detail').textContent=FOLDERS_MODE_DETAIL[c.mode]||'';
  const list=$('folders-list');list.replaceChildren();
  if(!c.list.length){const li=document.createElement('li');li.className='empty';li.textContent='Nenhuma pasta escolhida.';list.append(li);}
  c.list.forEach((item: any,i: number)=>{const li=document.createElement('li');
    const p=document.createElement('span');p.className='folder-path';p.textContent=item.path;p.title=item.path;
    const sel=document.createElement('select');sel.setAttribute('aria-label','Acesso a '+item.path);
    for(const [v,t] of [['ler','Só leitura'],['gravar','Leitura e gravação']]){const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o);}
    sel.value=item.write?'gravar':'ler';sel.onchange=()=>foldersAction(()=>window.llama.foldersWrite(i,sel.value==='gravar'),sel.value==='gravar'?'O modelo pode gravar nessa pasta.':'Pasta só leitura.');
    const open=document.createElement('button');open.className='ghost small';open.type='button';open.textContent='Abrir';open.onclick=()=>foldersAction(()=>window.llama.foldersOpen(i));
    const rm=document.createElement('button');rm.className='ghost small';rm.type='button';rm.textContent='Remover';rm.setAttribute('aria-label','Remover '+item.path);rm.onclick=()=>foldersAction(()=>window.llama.foldersRemove(i),'Pasta removida da lista (nada foi apagado do disco).');
    li.append(p,sel,open,rm);list.append(li);});
  const badge=$('folders-badge');badge.textContent=c.enabled?(c.list.length?c.list.length+(c.list.length===1?' pasta':' pastas')+(c.defaultOn?' · por padrão':''):'Sem pastas'):'Desligado';badge.classList.toggle('off',!c.enabled||!c.list.length);}
async function foldersAction(fn: ()=>Promise<any>,ok?: string){const box=$('folders-message');box.classList.remove('error');box.textContent='';try{const b=await fn();if(b&&b.config){snapshot.folders=b;fillFolders(snapshot);}if(ok)box.textContent=ok;}catch(e){box.textContent=String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');box.classList.add('error');}}
$('folders-enabled').onchange=()=>foldersAction(()=>window.llama.foldersSet({enabled:$('folders-enabled').checked}),$('folders-enabled').checked?'Pastas liberadas. Na página de conversa, use o botão Pastas.':'Pastas desligadas: o modelo não acessa mais arquivos.');
$('folders-default').onchange=()=>foldersAction(()=>window.llama.foldersSet({defaultOn:$('folders-default').checked}));
$('folders-mode').onchange=()=>foldersAction(()=>window.llama.foldersSet({mode:$('folders-mode').value}));
$('folders-work').onchange=()=>foldersAction(()=>window.llama.foldersSet({work:$('folders-work').value||null}),$('folders-work').value?'Pasta de trabalho padrão escolhida.':'Sem pasta de trabalho padrão.');
$('folders-network').onchange=()=>foldersAction(()=>window.llama.foldersSet({network:$('folders-network').checked}),$('folders-network').checked?'A página aberta pela rede também pode usar as pastas.':'Só a página aberta neste computador usa as pastas.');
$('folders-add').onclick=()=>foldersAction(()=>window.llama.foldersAdd(),'Pasta adicionada como só leitura. Mude para Leitura e gravação se quiser que o modelo grave nela.');
$('browser-clear').onclick=()=>browserAction(()=>window.llama.browserClear(),'Dados do navegador do modelo apagados (cookies, cache e logins).');
$('web-key-save').onclick=()=>webAction(async()=>{const w=await window.llama.webKeySave($('web-brave-key').value);$('web-brave-key').value='';return w;},'Chave salva.');
$('web-key-remove').onclick=()=>webAction(()=>window.llama.webKeyRemove(),'Chave removida.');
$('web-test').onclick=()=>webAction(async()=>{$('web-test').disabled=true;$('web-message').textContent='Buscando…';try{const r=await window.llama.webTest();if(!r.count)throw Error('A busca respondeu, mas sem resultados.');$('web-message').textContent='Busca funcionando: '+r.count+' resultados. Primeiro: '+r.first.title;}finally{$('web-test').disabled=false;}});
async function controlAction(fn){const box=$('control-api-message');box.classList.remove('error');box.textContent='';try{await fn();}catch(e){box.textContent=e.message||String(e);box.classList.add('error');}}
$('control-api').onchange=()=>controlAction(async()=>{try{fillControlApi((snapshot=await window.llama.setControlApi($('control-api').checked)));}finally{await refresh();}});
$('copy-control-token').onclick=()=>controlAction(async()=>{const source=await window.llama.copyControlToken();$('control-api-message').textContent=source==='env'?'Token copiado (o mesmo da variável de ambiente).':'Token copiado. Defina-o na variável DEPTRIAGEM_LAUNCHER_TOKEN do DepTriagem; não o compartilhe.';});
$('rotate-control-token').onclick=()=>controlAction(async()=>{await window.llama.rotateControlToken();await refresh();$('control-api-message').textContent='Novo token gerado; o anterior deixou de valer. Atualize DEPTRIAGEM_LAUNCHER_TOKEN no DepTriagem.';});
window.llama.onControlChanged(()=>{refresh().catch(e=>message(e.message,true));});
window.llama.onDeciderStopped(code=>{if(guardNotes.decider){deciderMessage(guardNotes.decider,true);guardNotes.decider='';}else deciderMessage(`Decisor encerrado (${code??'sem código'}).`);$('decider-result').hidden=true;refresh().catch(e=>message(e.message,true));});
// Cada card mostra só o título (a função); a descrição abre pela seta ao lado do título.
function setupDescriptions(){
  for(const title of Array.from(document.querySelectorAll<HTMLElement>('.card h2, .tune-head h3'))){
    const card=title.closest('.card');if(!card||title.querySelector('.desc-toggle'))continue;
    if(title.tagName==='H2'&&card.querySelector('h2')!==title)continue;
    const holder=title.parentElement;
    const candidates=[...(title.tagName==='H2'?Array.from(card.children):[]),...(holder&&holder!==card?Array.from(holder.children):[])];
    const desc=candidates.find(el=>el.tagName==='P'&&!el.id) as HTMLElement|undefined;if(!desc)continue;
    const button=document.createElement('button');button.type='button';button.className='desc-toggle';
    const show=(open: boolean)=>{desc.hidden=!open;button.textContent=open?'▾':'▸';button.setAttribute('aria-expanded',String(open));const label=open?'Esconder descrição':'Mostrar descrição';button.setAttribute('aria-label',label);button.title=label;};
    button.onclick=()=>show(desc.hidden!==false);show(false);title.append(button);
  }
}
// Tema: Sistema (segue o Windows) → Claro → Escuro; a escolha fica salva neste computador.
const THEMES=[['system','◐ Sistema'],['light','☀ Claro'],['dark','☾ Escuro']];
function applyTheme(theme: string){
  const index=Math.max(0,THEMES.findIndex(([id])=>id===theme)),[id,label]=THEMES[index];
  if(id==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=id;
  document.querySelector('meta[name=color-scheme]')?.setAttribute('content',id==='system'?'light dark':id);const button=$('theme-toggle');button.textContent=label;button.title=`Tema: ${label.slice(2)}. Clique para trocar.`;
  try{localStorage.setItem('theme',id);}catch{}
  return id;
}
let theme='system';try{theme=localStorage.getItem('theme')||'system';}catch{}
theme=applyTheme(theme);
$('theme-toggle').onclick=()=>{theme=applyTheme(THEMES[(THEMES.findIndex(([id])=>id===theme)+1)%THEMES.length][0]);};
setupDescriptions();
// Zoom da interface (50% a 200%): os botões do cabeçalho e os atalhos passam pelo processo principal, que guarda o valor.
function showZoom(factor: number){const pct=Math.round(factor*100);$('zoom-reset').textContent=`${pct}%`;$('zoom-reset').setAttribute('aria-label',`Zoom ${pct}%. Clique para voltar a 100%`);$('zoom-out').disabled=factor<=0.5;$('zoom-in').disabled=factor>=2;}
for(const [id,direction] of [['zoom-out','out'],['zoom-reset','reset'],['zoom-in','in']] as const)$(id).onclick=()=>{window.llama.zoomStep(direction).then(showZoom).catch(e=>message(e.message,true));};
window.llama.onZoomChanged(showZoom);window.llama.zoomGet().then(showZoom).catch(()=>{});
refresh().catch(e=>message(e.message,true));

// Tela Monitor: lê o processo principal a cada 3 s só enquanto está aberta.
let monitorTimer: any=null,monitorBusy=false;
const mb=(v)=>v==null?'—':v>=1024?`${(v/1024).toFixed(1).replace('.',',')} GB`:`${Math.round(v)} MB`;
const when=(iso)=>{if(!iso)return '—';const d=new Date(iso);const s=Math.max(0,Math.round((Date.now()-d.getTime())/1000));const ago=s<60?`${s} s`:s<3600?`${Math.floor(s/60)} min`:`${Math.floor(s/3600)} h ${Math.floor(s%3600/60)} min`;return `${d.toLocaleTimeString()} (há ${ago})`;};
function cell(row,text){const td=document.createElement('td');td.textContent=text;row.appendChild(td);return td;}
function button(td,label,cls,fn){const b=document.createElement('button');b.className=`${cls} small`;b.textContent=label;b.onclick=()=>action(fn);td.appendChild(b);}
function tile(title,value,detail,ratio){const box=document.createElement('div');const t=document.createElement('small');t.textContent=title;const v=document.createElement('b');v.textContent=value;box.append(t,v);if(detail){const d=document.createElement('small');d.textContent=detail;box.appendChild(d);}if(ratio!=null){const m=document.createElement('div');m.className='meter';const i=document.createElement('i');i.style.width=`${Math.min(100,Math.max(0,ratio*100)).toFixed(0)}%`;m.appendChild(i);box.appendChild(m);}return box;}
function emptyRow(body,cols,text){const r=document.createElement('tr');const td=cell(r,text);td.colSpan=cols;td.style.textAlign='left';body.appendChild(r);}
function renderMonitor(m){
  $('monitor-time').textContent=`Lido às ${new Date(m.at).toLocaleTimeString()}`;$('monitor-note').textContent=m.note||'';
  const res=$('monitor-resources'),frag=m.fragmentation;res.replaceChildren();
  $('monitor-memory').hidden=!frag?.supported;if(frag?.supported)$('monitor-memory-text').textContent=`Memória livre em blocos grandes: ${percentText(frag.index)} de ${mb(frag.freeMiB)} livres.${frag.low&&!frag.warn?' Quase tudo está em cache de arquivos; este número diz pouco agora.':frag.warn?' Está fragmentada.':''}`;
  if(m.ram)res.appendChild(tile('RAM',`${mb(m.ram.used)} de ${mb(m.ram.total)}`,null,m.ram.used/m.ram.total));
  if(m.cpu!=null)res.appendChild(tile('CPU',`${Math.round(m.cpu)}%`,null,m.cpu/100));
  for(const a of m.adapters){const parts=[a.total>0?`de ${mb(a.total)}`:null,a.shared!=null?`compartilhada em uso ${mb(a.shared)}`:null,a.util!=null?`uso ${Math.round(a.util)}%`:null].filter(Boolean);res.appendChild(tile(a.name,a.dedicated!=null?`${mb(a.dedicated)} dedicada`:a.util!=null?`${Math.round(a.util)}% em uso`:'—',parts.join(' · ')||null,a.total>0&&a.dedicated!=null?a.dedicated/a.total:a.util!=null?a.util/100:null));}
  const pb=$('monitor-processes');pb.replaceChildren();
  for(const p of m.processes){const r=document.createElement('tr');cell(r,String(p.pid));cell(r,p.label);cell(r,mb(p.workingSet));cell(r,mb(p.gpu));cell(r,mb(p.gpuShared));cell(r,when(p.started));const td=cell(r,'');if(p.role)button(td,'Encerrar processo','danger',async()=>{if(await window.llama.monitorKill(p.pid)){message(`PID ${p.pid} encerrado.`);monitorTick(true);}});else td.textContent='não gerenciado';pb.appendChild(r);}
  if(!m.processes.length)emptyRow(pb,7,m.platform==='win32'||m.platform==='linux'?'Nenhum llama-server em execução.':'Lista de processos disponível no Windows e no Linux.');
  const sb=$('monitor-slots');sb.replaceChildren();
  const label=(role)=>m.servers.find(s=>s.role===role)?.label||role;
  for(const s of m.slots){const r=document.createElement('tr');cell(r,label(s.role));cell(r,String(s.id));cell(r,s.busy?'Ocupado':'Livre');cell(r,s.task==null?'—':String(s.task));cell(r,s.busy?String(s.decoded):'—');cell(r,s.speed==null?'—':String(s.speed).replace('.',','));cell(r,s.context?String(s.context):'—');const td=cell(r,'');button(td,'Limpar slot','ghost',async()=>{const x=await window.llama.monitorEraseSlot(s.role,s.id);message(x.ok?`Slot ${s.id} limpo.`:`O llama-server respondeu ${x.status}: ${x.text}`,!x.ok);});sb.appendChild(r);}
  for(const e of m.slotErrors)emptyRow(sb,8,`${label(e.role)}: ${e.error}`);
  if(!m.slots.length&&!m.slotErrors.length)emptyRow(sb,8,'Nenhum servidor do launcher com /slots em execução.');
  const cb=$('monitor-connections');cb.replaceChildren();
  const kinds={control:'API de controle',proxy:'Proxy de rede',share:'Acesso compartilhado',origin:'Função de nuvem'};
  for(const c of m.proxied){const r=document.createElement('tr');cell(r,`${kinds[c.kind]||c.kind} · porta ${c.localPort}`);cell(r,`${c.remoteAddress}:${c.remotePort}`);cell(r,when(c.since));const td=cell(r,'');button(td,'Derrubar conexão','danger',async()=>{if(!confirm(`Derrubar a conexão de ${c.remoteAddress}:${c.remotePort}? O pedido em andamento será interrompido.`))return;await window.llama.monitorDropConnection(c.id);message('Conexão derrubada.');monitorTick(true);});cb.appendChild(r);}
  for(const c of m.connections){const r=document.createElement('tr');cell(r,`${c.label} · porta ${c.localPort}`);cell(r,`${c.remoteAddress}:${c.remotePort}`);cell(r,when(c.since));cell(r,'direta');cb.appendChild(r);}
  if(!m.proxied.length&&!m.connections.length)emptyRow(cb,4,'Nenhuma conexão ativa.');
  const ob=$('monitor-origins');ob.replaceChildren();
  for(const o of m.origins||[])for(const j of o.jobs||[]){const r=document.createElement('tr');cell(r,`${o.label} · ${o.provider}`);cell(r,j.model||o.model);cell(r,j.client);cell(r,j.route==='decisions'?'Decisões':'Conversa');cell(r,when(j.since));const td=cell(r,'');button(td,'Cancelar pedido','danger',async()=>{if(!confirm(`Cancelar o pedido ${j.id} (${j.model||o.model}) de ${j.client}?`))return;await window.llama.monitorCancelOrigin(o.role,j.id);message('Pedido cancelado.');monitorTick(true);});ob.appendChild(r);}
  if(!ob.children.length)emptyRow(ob,6,(m.origins||[]).length?'Nenhum pedido em andamento.':'Nenhuma função de nuvem ligada.');
  for(const o of m.origins||[])if(o.lastUsage){const r=document.createElement('tr');cell(r,`${o.label} · ${o.provider}`);const td=cell(r,`Último pedido: ${o.lastUsage.prompt}+${o.lastUsage.completion} tokens`);td.colSpan=5;td.style.textAlign='left';ob.appendChild(r);}
  const jb=$('monitor-conjunto');jb.replaceChildren();$('monitor-conjunto-info').textContent=m.conjunto?m.conjunto.endpoint:'Conjunto desligado';
  for(const j of m.conjunto?.jobs||[]){const r=document.createElement('tr');cell(r,String(j.id));cell(r,j.client);cell(r,j.stage);cell(r,when(j.since));const td=cell(r,'');button(td,'Cancelar pedido','danger',async()=>{if(!confirm(`Cancelar o pedido ${j.id} de ${j.client}?`))return;await window.llama.monitorCancelConjunto(j.id);message('Pedido cancelado.');monitorTick(true);});jb.appendChild(r);}
  if(!(m.conjunto?.jobs||[]).length)emptyRow(jb,5,m.conjunto?'Nenhum pedido em andamento.':'Ligue o modo conjunto na tela Llama.');
}
async function monitorTick(force=false){
  clearTimeout(monitorTimer);monitorTimer=null;
  if(currentView!=='monitor')return;
  if(!monitorBusy){monitorBusy=true;try{renderMonitor(await window.llama.monitorSnapshot());}catch(e){message(e.message||String(e),true);}finally{monitorBusy=false;}}
  if(currentView==='monitor'&&$('monitor-auto').checked)monitorTimer=setTimeout(()=>monitorTick(),3000);
}
$('monitor-refresh').onclick=()=>monitorTick(true);$('monitor-auto').onchange=()=>monitorTick(true);
// ---- Revezamento: Principal e Revisor na mesma conversa, um de cada vez ----
let relayShown: any=null;
function relayMessage(text: string,error=false){const box=$('relay-message');box.textContent=text;box.classList.toggle('error',error);}
function renderRelay(st: any){const r=st?.relay;if(!r)return;relayShown=st;renderRelayNetwork(st);
  const badge=$('relay-badge');badge.textContent=r.running?'Ligado':'Desligado';badge.classList.toggle('off',!r.running);
  $('relay-start').hidden=r.running;$('relay-open').hidden=$('relay-stop').hidden=!r.running;
  const LABEL: Record<string,string>={main:'Principal',reviewer:'Revisor'};
  const reviewerName=(st.models||[]).find((m: any)=>m.path===$('reviewer-model').value)?.name;
  $('relay-roles').textContent=r.running?(r.switching?`Carregando o ${LABEL[r.switching.role]}: ${r.roles[r.switching.role].name}`:`Na vez: ${LABEL[r.current]}, ${r.roles[r.current].name}${r.roles[r.current].ready?'':' (descarregado)'}`)
    :`Principal: ${st.active?.sourceModel||selected()?.name||'escolha acima'}. Revisor: ${st.reviewer?.active?.name||reviewerName||'escolha no card dele'}.`;
}
// Acesso pela rede: só aparece com o revezamento ligado e nunca liga sozinho.
function renderRelayNetwork(st: any){const r=st.relay,net=r.network,select=$('relay-host'),hosts=(st.accessOptions||[]).filter((x: any)=>x.host!=='127.0.0.1');
  $('relay-net').hidden=!r.running;$('relay-net-on').hidden=!net;$('relay-net-off').hidden=!!net||!hosts.length;$('relay-net-none').hidden=!!net||!!hosts.length;
  const chosen=select.value;select.replaceChildren(...hosts.map((x: any)=>{const o=document.createElement('option');o.value=x.host;o.textContent=x.name;return o;}));
  if(hosts.some((x: any)=>x.host===chosen))select.value=chosen;
  $('relay-net-url').textContent=net?net.url:'';$('relay-net-firewall').hidden=!net||st.platform!=='win32';
  $('relay-net-firewall').textContent=net?`Se não abrir no outro aparelho, crie a regra em Firewall do Windows, nesta tela, para liberar a porta ${net.port}.`:'';
}
const relayAction=(fn: ()=>Promise<any>)=>async()=>{relayMessage('');try{await fn();}catch(e){relayMessage(plainError(e),true);}finally{refresh().catch(()=>{});}};
function relayOpened(result: any){const r=result?.relayRemote;relayMessage(r?`Não há navegador nesta máquina. Abra ${r.url} no seu computador depois de criar o túnel: ${r.tunnel} (troque usuario@servidor pelo seu acesso SSH).`:'Conversa aberta no navegador.');}
// Sem isto, a linha só citaria os modelos escolhidos na próxima atualização da tela.
for(const id of ['model','reviewer-model'])$(id).addEventListener('change',()=>setTimeout(()=>renderRelay(relayShown)));
$('relay-start').onclick=relayAction(async()=>{$('relay-start').disabled=true;try{relayOpened(await window.llama.relayStart({main:{modelPath:selected()?.path||'',host:$('access-host').value,parallel:Number($('parallel').value),keepHost:savedHostMissing()},reviewer:{modelPath:$('reviewer-model').value,options:reviewerOptions()}}));}finally{$('relay-start').disabled=false;}});
$('relay-open').onclick=relayAction(async()=>relayOpened(await window.llama.relayOpen()));
$('relay-share').onclick=relayAction(async()=>{await window.llama.relayShare($('relay-host').value);relayMessage('Acesso pela rede liberado. Copie o link ou abra o endereço no outro aparelho e cole a chave.');});
$('relay-unshare').onclick=relayAction(async()=>{await window.llama.relayUnshare();relayMessage('Acesso pela rede encerrado. A conversa neste computador continua.');});
$('relay-copy-link').onclick=relayAction(async()=>{await window.llama.relayCopyLink();relayMessage('Link copiado. Quem abrir entra sem pedir a chave: envie só a quem você confia.');});
$('relay-copy-key').onclick=relayAction(async()=>{await window.llama.copyKey();relayMessage('Chave copiada. Evite colá-la em locais públicos.');});
$('relay-revoke').onclick=relayAction(async()=>{await window.llama.relayRevoke();relayMessage('Links anteriores revogados. Quem tem a chave de acesso ainda entra; para bloquear também, encerre o acesso pela rede.');});
$('relay-stop').onclick=relayAction(async()=>{await window.llama.relayStop();relayMessage('Revezamento desligado. Modelo que estiver carregado continua no ar.');});
// ---- Modo conjunto ----
function conjuntoMessage(text: string,error=false){const box=$('conjunto-message');box.textContent=text;box.classList.toggle('error',error);}
function renderConjunto(st: any){const c=st?.conjunto;if(!c)return;
  const phaseText: Record<string,string>={ativo:'rodando',carregando:'carregando…',falha:'falhou',vigia:'parado pelo vigia',parado:'parado'};
  $('conjunto-roles').replaceChildren('Funções: ',...[['Principal','chat'],['Revisor','reviewer'],['Decisor','decider']].flatMap(([name,role],i)=>{
    const r=st.roles?.[role],phase=r?.phase||'parado',item=document.createElement('span');
    item.textContent=`${name} ${phaseText[phase]}`;item.title=r?.text||'';item.className=phase==='carregando'?'role-loading':phase==='falha'||phase==='vigia'?'role-failed':'';
    return i?[' · ',item]:[item];}));
  const dec=$('conjunto-decider') as HTMLInputElement,rev=$('conjunto-reviewer') as HTMLInputElement;
  if(c.running||!dec.dataset.init){dec.checked=!!c.useDecider;rev.checked=!!c.useReviewer;dec.dataset.init='1';}
  dec.disabled=rev.disabled=c.running;
  const b=$('conjunto-badge');const t=c.running?'Ligado':'Desligado';if(b.textContent!==t)b.textContent=t;b.classList.toggle('off',!c.running);
  const none=!dec.checked&&!rev.checked,start=$('conjunto-start');
  start.hidden=c.running;start.disabled=none;start.title=none?'Marque o Decisor, o Revisor ou os dois.':'';
  $('conjunto-stop').hidden=!c.running;$('conjunto-copy-endpoint').hidden=!c.running;$('conjunto-connect').hidden=!c.running;
  $('conjunto-endpoint').hidden=!c.running;$('conjunto-endpoint').textContent=c.endpoint?`API: ${c.endpoint} · modelo "conjunto"`:'';
  // A regra é criada no cartão Firewall do Windows desta tela (só no Windows); o botão inclui a porta do conjunto ligado.
  const fw=$('conjunto-firewall'),needsRule=!!c.running&&!!c.scope&&c.scope!=='Local'&&st.platform==='win32';
  fw.hidden=!needsRule;fw.textContent=needsRule?`Fora deste computador, crie a regra de firewall (Firewall do Windows, nesta tela) para liberar a porta ${c.port}.`:'';
  const n=c.counts||{};$('conjunto-counts').textContent=`Últimos pedidos: conferido ${n.conferido||0} · direto ${n.direto||0} · refeito ${n.refeito||0}`;
  if(none&&!c.running)conjuntoMessage('Marque o Decisor, o Revisor ou os dois.',true);
  else if($('conjunto-message').textContent==='Marque o Decisor, o Revisor ou os dois.')conjuntoMessage('');
}
const conjuntoAction=(fn: ()=>Promise<any>)=>async()=>{try{await fn();}catch(e){conjuntoMessage(plainError(e),true);}};
const conjuntoRefresh=async()=>renderConjunto(await window.llama.state());
for(const id of ['conjunto-decider','conjunto-reviewer'])$(id).onchange=()=>conjuntoRefresh().catch(()=>{});
$('conjunto-start').onclick=conjuntoAction(async()=>{try{renderConjunto(await window.llama.conjuntoStart({useDecider:($('conjunto-decider') as HTMLInputElement).checked,useReviewer:($('conjunto-reviewer') as HTMLInputElement).checked}));conjuntoMessage('Conjunto ligado. No cliente, use o link da API, o modelo "conjunto" e a chave do launcher.');}finally{await conjuntoRefresh().catch(()=>{});}});
$('conjunto-stop').onclick=conjuntoAction(async()=>{renderConjunto(await window.llama.conjuntoStop());conjuntoMessage('Conjunto desligado; pedidos em andamento foram cancelados.');});
$('conjunto-copy-endpoint').onclick=conjuntoAction(async()=>{await window.llama.conjuntoCopyEndpoint();conjuntoMessage('Link da API copiado.');});
$('conjunto-copy-key').onclick=conjuntoAction(async()=>{await window.llama.copyKey();conjuntoMessage('Chave copiada.');});
for(const [id,fmt] of [['config','config'],['bash','bash'],['powershell','powershell']] as const)$('conjunto-copy-'+id).onclick=conjuntoAction(async()=>{await window.llama.copyConjuntoSetup(($('conjunto-client') as HTMLSelectElement).value,fmt);conjuntoMessage('Copiado.');});
function updateConjuntoClient(){const cmd=['opencode','aider'].includes(($('conjunto-client') as HTMLSelectElement).value);$('conjunto-copy-bash').hidden=!cmd;$('conjunto-copy-powershell').hidden=!cmd;}
$('conjunto-client').onchange=updateConjuntoClient;updateConjuntoClient();
// Contagens do cartão: um refresh por pedido concluído ou com erro.
window.llama.onConjuntoStage(ev=>{if(ev.stage==='pronto'||ev.stage==='erro')conjuntoRefresh().catch(()=>{});});
window.llama.onConjuntoStopped(reason=>{conjuntoMessage(reason||'Conjunto desligado.',true);conjuntoRefresh().catch(()=>{});});


// Cartão Áudio (tela Modelos): modelos de voz abrem no app Voz com o motor certo.
function renderAudio(st){
  const a=st?.audio;if(!a)return;
  $('video-settings').hidden=a.platform!=='win32';
  const folder=st.config.hyperFramesDir;
  $('video-folder').textContent=folder ? (a.videoReady ? folder : videoText.invalid+' '+folder) : videoText.empty;
  abrirVideo.hidden=$('video-info').hidden=a.platform!=='win32'||!a.videoReady;
  const list=$('audio-list');list.replaceChildren();
  $('audio-badge').textContent=a.voz?'Voz instalado':'Voz não encontrado';
  for(const m of a.models){
    const row=document.createElement('div');row.className='audio-row';
    const info=document.createElement('div');const title=document.createElement('strong');title.textContent=m.label;const detail=document.createElement('small');
    detail.textContent=`${m.name}${m.size?` · ${(m.size/1024**3).toFixed(1).replace('.',',')} GB`:''} · ${m.source==='gguf'?m.path:'cache do Hugging Face'}`;info.append(title,detail);
    const b=document.createElement('button');b.className='secondary small';b.textContent='Abrir no Voz';b.disabled=!a.voz;if(!a.voz)b.title='Instale o app Voz (botão "Baixar o Voz no GitHub").';
    b.onclick=async()=>{const box=$('audio-message');try{const r=await window.llama.openInVoz(m.key);box.textContent=`Voz aberto com ${r.label}.`;box.classList.remove('error');}catch(e){box.textContent=e.message||String(e);box.classList.add('error');}};
    row.append(info,b);list.appendChild(row);
  }
  if(!a.models.length){const p=document.createElement('p');p.textContent='Nenhum modelo de voz encontrado nas pastas de modelos nem no cache do Hugging Face.';list.appendChild(p);}
  $('audio-download').hidden=a.voz;
  if(!a.voz){$('audio-message').textContent=a.vozMissing||'App Voz não encontrado.';}
}
// Cartões recolhíveis. Parados: Revisor, Decisor e Assistente começam recolhidos; o Principal começa aberto.
// Rodando: começam abertos, mas podem ser recolhidos; recolhidos mostram uma linha com o modelo em execução.
// A escolha de cada estado (parado/rodando) fica no localStorage.
// plain: o badge do cartão não indica algo rodando (Configurações, Modelos). alwaysClosed: abre sempre recolhido e não grava o estado.
function makeCollapsible(cardId: string,opts: {defaultOpen?: boolean; summary?: ()=>string; alwaysSummary?: boolean; plain?: boolean; alwaysClosed?: boolean}={}){
  const card=$(cardId),head=card.querySelector('.section-head') as HTMLElement,h2=head.querySelector('h2,h3') as HTMLElement,badge=head.querySelector('.badge') as HTMLElement;
  card.classList.add('collapsible');
  const body=document.createElement('div');body.className='collapse-body';body.id=`${cardId}-body`;
  for(const node of [...card.children])if(node!==head)body.appendChild(node);
  const summary=document.createElement('p');summary.className='collapse-summary';summary.hidden=true;
  card.append(summary,body);
  const btn=document.createElement('button');btn.type='button';btn.className='collapse-toggle';btn.setAttribute('aria-controls',body.id);
  const chevron=document.createElement('span');chevron.className='chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent='▸';
  const text=document.createElement('span');const descToggle=h2.querySelector('.desc-toggle');text.textContent=[...h2.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim();btn.append(chevron,text);h2.replaceChildren(btn);if(descToggle)h2.append(descToggle);
  const key=`launcher.collapse.${cardId}`;
  let sessionOpen=false;
  const running=()=>{if(opts.plain||opts.alwaysClosed)return false;const t=(badge?.textContent||'').trim();return !!t&&!/^(Parado|Falhou|Desligad[oa]|—)/.test(t);};
  const stateKey=()=>running()?`${key}.running`:key;
  const apply=()=>{const on=running(),saved=opts.alwaysClosed?null:localStorage.getItem(stateKey());const open=opts.alwaysClosed?sessionOpen:saved?saved==='open':on||!!opts.defaultOpen;
    card.classList.toggle('collapsed',!open);btn.setAttribute('aria-expanded',String(open));btn.title=open?'Recolher':'Abrir';
    const line=(on||opts.alwaysSummary)&&!open&&opts.summary?opts.summary():'';summary.textContent=line;summary.hidden=!line;};
  btn.onclick=()=>{const willOpen=btn.getAttribute('aria-expanded')!=='true';if(opts.alwaysClosed)sessionOpen=willOpen;else localStorage.setItem(stateKey(),willOpen?'open':'closed');apply();};
  // Em Configurações e Modelos, um botão do cabeçalho (Exportar perfis, Copiar relatório…) abre o cartão para a mensagem aparecer.
  if(opts.plain)head.querySelectorAll<HTMLElement>('button:not(.collapse-toggle),a').forEach(el=>el.addEventListener('click',()=>{if(card.classList.contains('collapsed'))btn.click();}));
  if(badge&&!opts.plain&&!opts.alwaysClosed)new MutationObserver(apply).observe(badge,{childList:true,characterData:true,subtree:true});
  apply();
}
function chatTarget(){return ($('chat-target') as HTMLSelectElement).value as 'principal'|'conjunto';}
function chatBadge(on: boolean,loading=false){const b=$('chat-badge');const t=loading?'Carregando…':on?'Em conversa':'Desligada';b.classList.toggle('loading',loading);if(b.textContent!==t)b.textContent=t;b.classList.toggle('off',!on);}
const pickedText=(id: string)=>{const sel=$(id) as unknown as HTMLSelectElement;return sel.selectedOptions?.[0]?.textContent?.trim()||'';};
// Primeiros passos e assistente. Textos em pt-BR ou en pelo idioma do sistema.
const LANG: 'pt-BR'|'en'=/^pt/i.test(navigator.language||'')?'pt-BR':'en';
const TEXTS={
  'pt-BR':{openOnboarding:'Primeiros passos',localFound:(n)=>`Modelos encontrados nestas pastas (${n})`,expandAll:'Abrir tudo',collapseAll:'Recolher tudo',openVideos:'Vídeos de ajuda',videosLink:'Vídeos de ajuda',modelTestsLink:'Testes de modelos ↗',videosLoading:'Carregando a lista de vídeos…',videosEmpty:'Nenhum vídeo publicado ainda.',videosOffline:'Os vídeos precisam de internet. Use os manuais:',videosOpenBrowser:'Baixar vídeo',videosNewer:(v)=>`Mostra a v${v}. Atualize o launcher para ter o que o vídeo mostra.`,docUse:'Uso',docIntegration:'Integração',docDiagnostics:'Diagnóstico',close:'Fechar',onbEyebrow:'PRIMEIROS PASSOS',onbTitle:'Do zero ao primeiro modelo.',onbIntro:'Siga os passos na ordem. Cada botão leva à tela onde a ação é feita.',skip:'Pular',finish:'Concluir',
    assistantEyebrow:'AJUDA · MANUAIS',assistantTitle:'Assistente',assistantIntro:'Pergunte sobre o launcher. O assistente só explica; ele não baixa, inicia nem altera nada.',assistantLabel:'Sua pergunta',ask:'Perguntar',stop:'Parar',viaMain:'Respondendo com o modelo principal',
    dlgTitle:'Baixar o modelo do assistente?',dlgName:'Nome',dlgOrigin:'Origem',dlgSize:'Tamanho',cancel:'Cancelar',download:'Baixar',
    count:(d,t)=>`${d} de ${t} concluídos`,done:'Concluído',pending:'Pendente',learnMore:'Saiba mais',
    steps:{engine:['Instale o motor','Baixe o llama.cpp para o seu computador em Configurações.','Abrir motor'],folder:['Escolha a pasta de modelos','Indique onde ficam (ou ficarão) os arquivos GGUF.','Escolher pasta'],model:['Baixe um modelo','Veja sugestões que cabem no seu hardware e baixe um GGUF.','Ver modelos'],start:['Inicie o modelo','Na tela Llama, escolha o modelo e clique em iniciar.','Ir para Llama'],assistant:['Ative o assistente','Um modelo pequeno, na CPU, que responde dúvidas sobre o launcher.','Baixar assistente']},
    unavailable:'O assistente ainda não está disponível nesta versão.',downloading:(d,t)=>`Baixando… ${gb(d)} de ${gb(t)}`,downloadStart:'Baixando o modelo do assistente…',downloaded:'Modelo do assistente instalado.',
    answering:'Respondendo…',idle:'—',running:'Ativo',stopped:'Interrompido.',asstRunning:'Rodando',asstParked:'Modelo baixado · parado',asstMissing:'Modelo não baixado',asstViaMain:'Modelo não baixado · usa o principal',
    errors:{ASSISTANT_NO_MEMORY:'Memória insuficiente para o assistente agora. Pare outro modelo ou pergunte com o servidor principal ativo.',ASSISTANT_MAIN_GONE:'O servidor principal parou durante a resposta. Inicie-o de novo ou pergunte com ele parado.',ASSISTANT_STOPPED:'Resposta interrompida.',ASSISTANT_BUSY:'Já há uma pergunta em andamento. Aguarde ou clique em Parar.',ASSISTANT_NO_MODEL:'Para responder, o assistente precisa do modelo principal ligado ou do modelo próprio dele. Inicie o modelo principal ou clique em "Baixar modelo do assistente".'},
    yielded:'O assistente parou para liberar memória para outro modelo.',idleStop:'O assistente parou após 10 minutos sem uso.'},
  en:{openOnboarding:'Getting started',localFound:(n)=>`Models found in these folders (${n})`,expandAll:'Expand all',collapseAll:'Collapse all',openVideos:'Help videos',videosLink:'Help videos',modelTestsLink:'Model tests ↗',videosLoading:'Loading the video list…',videosEmpty:'No videos published yet.',videosOffline:'Videos need an internet connection. Use the manuals:',videosOpenBrowser:'Download video',videosNewer:(v)=>`Shows v${v}. Update the launcher to get what the video shows.`,docUse:'Usage',docIntegration:'Integration',docDiagnostics:'Diagnostics',close:'Close',onbEyebrow:'GETTING STARTED',onbTitle:'From zero to your first model.',onbIntro:'Follow the steps in order. Each button takes you to the screen where it is done.',skip:'Skip',finish:'Finish',
    assistantEyebrow:'HELP · MANUALS',assistantTitle:'Assistant',assistantIntro:'Ask about the launcher. The assistant only explains; it never downloads, starts or changes anything.',assistantLabel:'Your question',ask:'Ask',stop:'Stop',viaMain:'Answering with the main model',
    dlgTitle:'Download the assistant model?',dlgName:'Name',dlgOrigin:'Source',dlgSize:'Size',cancel:'Cancel',download:'Download',
    count:(d,t)=>`${d} of ${t} done`,done:'Done',pending:'Pending',learnMore:'Learn more',
    steps:{engine:['Install the engine','Download llama.cpp for your computer in Settings.','Open engine'],folder:['Choose the models folder','Tell where your GGUF files are (or will be).','Choose folder'],model:['Download a model','See suggestions that fit your hardware and download a GGUF.','See models'],start:['Start the model','On the Llama screen, pick the model and click start.','Go to Llama'],assistant:['Enable the assistant','A small CPU model that answers questions about the launcher.','Download assistant']},
    unavailable:'The assistant is not available in this version yet.',downloading:(d,t)=>`Downloading… ${gb(d)} of ${gb(t)}`,downloadStart:'Downloading the assistant model…',downloaded:'Assistant model installed.',
    answering:'Answering…',idle:'—',running:'Active',stopped:'Stopped.',asstRunning:'Running',asstParked:'Model downloaded · stopped',asstMissing:'Model not downloaded',asstViaMain:'Model not downloaded · uses the main model',
    errors:{ASSISTANT_NO_MEMORY:'Not enough memory for the assistant right now. Stop another model or ask while the main server is running.',ASSISTANT_MAIN_GONE:'The main server stopped during the answer. Start it again or ask with it stopped.',ASSISTANT_STOPPED:'Answer stopped.',ASSISTANT_BUSY:'A question is already in progress. Wait or click Stop.',ASSISTANT_NO_MODEL:'To answer, the assistant needs the main model running or its own small model. Start the main model or click "Download the assistant model".'},
    yielded:'The assistant stopped to free memory for another model.',idleStop:'The assistant stopped after 10 minutes without use.'}
}[LANG];
function gb(n){return `${(Number(n||0)/1e9).toFixed(2)} GB`;}
const STEP_DOC={engine:'MANUAL',folder:'MANUAL',model:'MANUAL',start:'MANUAL',assistant:'MANUAL'} as const;
// Mantém a seta da descrição (.desc-toggle) que setupDescriptions já pôs no título.
document.querySelectorAll<HTMLElement>('[data-t]').forEach(el=>{const v=TEXTS[el.dataset.t as string];if(typeof v!=='string')return;const keep=Array.from(el.querySelectorAll(':scope>.desc-toggle'));el.textContent=v;el.append(...keep);});
document.documentElement.lang=LANG;
function assistantError(e){const raw=String(e?.message||e);const code=Object.keys(TEXTS.errors).find(k=>raw.includes(k));return code?TEXTS.errors[code]:raw.replace(/^Error invoking remote method '[^']+': (Error: )?/,'');}
function goStep(id){
  if(id==='engine'){showView('settings');reveal('engine-backend',{behavior:'smooth',block:'center'});}
  else if(id==='folder'){showView('settings');reveal('folders-card');}
  else if(id==='model')showView('models');
  else if(id==='start'){showView('llama');reveal('start-server',{behavior:'smooth',block:'center'});}
  else action(downloadAssistant);
}
function assistantAvailable(s){return !!s?.assistant?.model;}
function renderOnboarding(s){
  const steps=Array.isArray(s?.onboarding)?s.onboarding:[];const list=$('onboarding-steps');list.replaceChildren();
  steps.forEach((step,i)=>{
    const [title,text,button]=TEXTS.steps[step.id]||[step.id,'',''];
    const li=document.createElement('li');li.className='onboarding-step'+(step.done?' done':'');
    const mark=document.createElement('span');mark.className='mark';mark.textContent=step.done?'✓':String(i+1);mark.setAttribute('aria-hidden','true');
    const body=document.createElement('div');const h=document.createElement('h2');h.textContent=title;
    const state=document.createElement('span');state.className='visually-hidden';state.textContent=` (${step.done?TEXTS.done:TEXTS.pending})`;h.append(state);
    const p=document.createElement('p');p.textContent=step.id==='assistant'&&!step.done&&!assistantAvailable(s)?`${text} ${TEXTS.unavailable}`:text;body.append(h,p);
    const actions=document.createElement('div');actions.className='actions';
    const status=document.createElement('span');status.className='badge';status.textContent=step.done?TEXTS.done:TEXTS.pending;
    const go=document.createElement('button');go.type='button';go.className=step.done?'secondary small':'primary small';go.textContent=button;go.onclick=()=>goStep(step.id);
    if(step.id==='assistant'&&(step.done||!assistantAvailable(s)))go.disabled=true;
    const more=document.createElement('button');more.type='button';more.className='link-button';more.textContent=TEXTS.learnMore;more.onclick=()=>action(()=>window.llama.openManual(LANG,STEP_DOC[step.id]));
    actions.append(status,go,more);li.append(mark,body,actions);list.append(li);
  });
  $('onboarding-count').textContent=TEXTS.count(steps.filter(x=>x.done).length,steps.length);
}
let assistantDownloading=false;
// A barra aparece no cartão Assistente e em Primeiros passos; o botão fica desligado durante o download.
function showAssistantProgress(on: boolean){
  for(const w of document.querySelectorAll<HTMLElement>('.assistant-progress-wrap')){w.hidden=!on;if(on){w.querySelector('progress')?.removeAttribute('value');const t=w.querySelector<HTMLElement>('.assistant-progress-text');if(t)t.textContent=TEXTS.downloadStart;}}
  $('assistant-download').disabled=on;
}
async function downloadAssistant(fromCard=false){
  const note=(text: string,error=false)=>fromCard?assistantNote(text,error):message(text,error);
  if(assistantDownloading)return;
  const st=await window.llama.state();const chosen=st?.assistant?.model;
  if(!chosen){note(TEXTS.unavailable,true);return;}
  const dialog=document.getElementById('assistant-dialog') as HTMLDialogElement;
  $('assistant-dlg-name').textContent=chosen.file||chosen.id;$('assistant-dlg-origin').textContent=chosen.repo?`huggingface.co/${chosen.repo}`:'huggingface.co';$('assistant-dlg-size').textContent=gb(chosen.bytes);
  dialog.returnValue='';const ok=await new Promise<boolean>(resolve=>{dialog.addEventListener('close',()=>{const v=dialog.returnValue==='ok';dialog.returnValue='';resolve(v);},{once:true});dialog.showModal();});
  if(!ok)return;
  assistantDownloading=true;showAssistantProgress(true);if(fromCard)note('');
  try{await window.llama.assistantDownload(chosen.id);note(TEXTS.downloaded);}
  catch(e){note(assistantError(e),true);}
  finally{assistantDownloading=false;showAssistantProgress(false);await refresh();}
}
window.llama.onAssistantDownloadProgress(({done,total})=>{for(const w of document.querySelectorAll<HTMLElement>('.assistant-progress-wrap')){const bar=w.querySelector('progress');if(bar&&total>0){bar.max=total;bar.value=done;}const t=w.querySelector<HTMLElement>('.assistant-progress-text');if(t)t.textContent=TEXTS.downloading(done,total);}});
async function closeOnboarding(){await window.llama.completeSetup();await refresh();showView('llama');}
$('onboarding-skip').onclick=()=>action(closeOnboarding);$('onboarding-finish').onclick=()=>action(closeOnboarding);
// Vídeos de ajuda: lista do repositório agrupada por versão; sem internet, os manuais.
function fmtDuration(s: number){return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
let helpVideoUrlNow='',helpVideosCall=0;
async function openHelpVideos(){
  const call=++helpVideosCall;
  const dlg=$('videos-dialog') as unknown as HTMLDialogElement,list=$('videos-list'),player=$('videos-player') as unknown as HTMLVideoElement,off=$('videos-offline'),status=$('videos-status'),openB=$('videos-open-browser');
  list.replaceChildren();off.hidden=true;player.hidden=true;player.pause();player.removeAttribute('src');player.load();openB.hidden=true;helpVideoUrlNow='';status.textContent=TEXTS.videosLoading;
  if(!dlg.open)dlg.showModal();
  let r: Awaited<ReturnType<typeof window.llama.helpVideos>>;
  try{r=await window.llama.helpVideos(LANG);}catch{r={ok:false,error:''};}
  if(call!==helpVideosCall)return;
  status.textContent='';
  if(!r.ok){off.hidden=false;return;}
  if(!r.videos.length){status.textContent=TEXTS.videosEmpty;return;}
  let version='',group: HTMLElement|null=null;
  for(const v of r.videos){
    if(v.version!==version||!group){version=v.version;const h=document.createElement('h2');h.textContent=`v${v.version}`;group=document.createElement('ul');list.append(h,group);}
    const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.className='link-button';b.textContent=`${v.title} · ${fmtDuration(v.duration)}`;
    b.onclick=()=>{list.querySelectorAll('button[aria-current]').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current','true');off.hidden=true;player.src=v.url;player.hidden=false;helpVideoUrlNow=v.url;openB.hidden=false;void player.play().catch(()=>{});};
    li.append(b);
    if(v.newer){const note=document.createElement('small');note.textContent=TEXTS.videosNewer(v.version);li.append(note);}
    group.append(li);
  }
}
($('videos-player') as unknown as HTMLVideoElement).onerror=()=>{if(($('videos-player') as unknown as HTMLVideoElement).getAttribute('src'))$('videos-offline').hidden=false;};
($('videos-dialog') as unknown as HTMLDialogElement).addEventListener('close',()=>{const p=$('videos-player') as unknown as HTMLVideoElement;p.pause();p.removeAttribute('src');p.load();});
document.querySelectorAll<HTMLElement>('#videos-offline [data-doc]').forEach(b=>b.dataset.lang=LANG);
$('open-videos').onclick=()=>action(openHelpVideos);
$('videos-link').onclick=()=>action(openHelpVideos);
$('videos-open-browser').onclick=()=>action(()=>window.llama.openHelpVideo(helpVideoUrlNow));
// Teste de contexto cheio do principal em execução.
$('context-test-run').onclick=()=>action(async()=>{const out=$('context-test-result'),btn=$('context-test-run') as unknown as HTMLButtonElement;
  btn.disabled=true;out.classList.remove('error');out.textContent='Testando… com contextos grandes leva vários minutos.';
  try{const r=await window.llama.contextTest(Number(($('context-test-fill') as unknown as HTMLSelectElement).value));
    const nums=`${r.promptTokens.toLocaleString('pt-BR')} tokens · leitura ${Math.round(r.promptTps).toLocaleString('pt-BR')} tok/s · primeiro token em ${(r.firstTokenMs/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})} s · geração ${r.genTps.toLocaleString('pt-BR',{maximumFractionDigits:1})} tok/s`;
    const got=r.found.filter(Boolean).length;
    out.textContent=r.pass?`Passou: os 3 códigos voltaram. ${nums}.`:`Falhou: voltaram ${got} de 3 códigos${r.onlyInReasoning?' (os 3 apareceram só no raciocínio)':''}. ${nums}.`;
    out.classList.toggle('error',!r.pass);
  }catch(e){out.textContent=String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');out.classList.add('error');}
  finally{btn.disabled=false;}});
$('open-onboarding').onclick=()=>action(async()=>{await refresh();showView('onboarding');});
// Painel do assistente: resposta em streaming numa região aria-live="polite".
let assistantBusy=false,assistantGotChunk=false;
// Selo do cartão: baixado/parado, rodando ou não baixado; durante a resposta mostra "Respondendo…".
let assistantInfo: any=null;
function assistantBadge(){const b=$('assistant-badge');let text: string,on=false;
  if(assistantBusy){text=TEXTS.answering;on=true;}
  else if(assistantInfo?.running){text=TEXTS.asstRunning;on=true;}
  else if(assistantInfo?.modelInstalled)text=TEXTS.asstParked;
  else text=snapshot?.running?TEXTS.asstViaMain:TEXTS.asstMissing;
  b.textContent=text;b.classList.toggle('off',!on);}
function refreshAssistantBadge(){window.llama.assistantStatus().then(st=>{assistantInfo=st;assistantBadge();}).catch(()=>{});}
function setAssistantBusy(busy){assistantBusy=busy;$('assistant-stop').hidden=!busy;$('assistant-ask').disabled=busy;assistantBadge();if(!busy)refreshAssistantBadge();$('assistant-answer').setAttribute('aria-busy',String(busy));if(!busy)$('assistant-via').hidden=true;}
function assistantNote(text,error=false){const box=$('assistant-message');box.textContent=text;box.classList.toggle('error',error);}
window.llama.onAssistantChunk(text=>{if(!assistantBusy)return;$('assistant-answer').append(document.createTextNode(String(text)));
  if(!assistantGotChunk){assistantGotChunk=true;window.llama.assistantStatus().then(st=>{if(assistantBusy)$('assistant-via').hidden=st.via!=='main';}).catch(()=>{});}});
window.llama.onAssistantDone(()=>setAssistantBusy(false));
window.llama.onAssistantStopped(info=>{refreshAssistantBadge();if(info?.reason==='yield')assistantNote(TEXTS.yielded);else if(info?.reason==='idle')assistantNote(TEXTS.idleStop);});
$('assistant-form').addEventListener('submit',ev=>{ev.preventDefault();
  const question=String($('assistant-question').value||'').trim();if(!question||assistantBusy)return;
  $('assistant-answer').replaceChildren();assistantNote('');assistantGotChunk=false;setAssistantBusy(true);
  window.llama.assistantAsk(question,LANG).then(()=>setAssistantBusy(false)).catch(e=>{const busyErr=String(e?.message||e).includes('ASSISTANT_BUSY');if(!busyErr)setAssistantBusy(false);assistantNote(assistantError(e),!String(e?.message||e).includes('ASSISTANT_STOPPED'));});
});
$('assistant-download').onclick=()=>action(()=>downloadAssistant(true));
$('assistant-stop').onclick=()=>window.llama.assistantStop().then(()=>{setAssistantBusy(false);assistantNote(TEXTS.stopped);}).catch(e=>assistantNote(assistantError(e),true));
makeCollapsible('combos',{defaultOpen:true,alwaysSummary:true,summary:()=>{const n=pickedText('combo-select');return n?`Selecionada: ${n}`:'Nenhuma combinação salva.';}});
const runText=(card: OriginCard)=>$(`${card}-badge`).classList.contains('loading')?'Carregando':'Em execução';
makeCollapsible('main-card',{defaultOpen:true,summary:()=>`${runText('main')}: ${pickedText('model')} · ${pickedText('main-engine').split(' · ').slice(0,2).join(' · ')}`});
makeCollapsible('reviewer-card',{summary:()=>`${runText('reviewer')}: ${pickedText('reviewer-model')}`});
makeCollapsible('decider-card',{summary:()=>`${runText('decider')}: ${pickedText('decider-model')}`});
makeCollapsible('relay-card',{summary:()=>'Revezamento ligado: '+$('relay-roles').textContent});
makeCollapsible('conjunto-card',{summary:()=>{const d=($('conjunto-decider') as HTMLInputElement).checked,r=($('conjunto-reviewer') as HTMLInputElement).checked;return `Em execução: conjunto · ${[d&&'Decisor','Principal',r&&'Revisor'].filter(Boolean).join(' + ')}`;}});
makeCollapsible('assistant-card');
// Abre o cartão que contém o elemento (se estiver recolhido) e rola até o elemento.
function expandCard(id: string){const el=document.getElementById(id);const card=el?.closest('section.card');if(card?.classList.contains('collapsed'))(card.querySelector('.collapse-toggle') as HTMLElement|null)?.click();}
function reveal(id: string,opts: ScrollIntoViewOptions={behavior:'smooth'}){expandCard(id);document.getElementById(id)?.scrollIntoView(opts);}
for(const id of ['engine-card','other-engines','folders-card','profile-card','profiles-io-card','update-card','diagnostics-card','control-api-card','firewall-rules-card','web-card','browser-card','model-folders-card','guard-card','video-settings'])makeCollapsible(id,{plain:true});
function setAllCards(view: string,open: boolean){document.querySelectorAll<HTMLElement>(`#${view} section.card:not([hidden]) .collapse-toggle`).forEach(b=>{if((b.getAttribute('aria-expanded')==='true')!==open)b.click();});}
makeCollapsible('guidance-card',{plain:true,defaultOpen:true});
makeCollapsible('hf-card',{plain:true});makeCollapsible('decision-card',{plain:true});makeCollapsible('engine-models',{plain:true});makeCollapsible('prompt-card',{plain:true});
makeCollapsible('audio-card',{alwaysClosed:true});
$('settings-expand-all').onclick=()=>setAllCards('settings-view',true);
$('settings-collapse-all').onclick=()=>setAllCards('settings-view',false);
for(const id of ['monitor-resources-card','monitor-processes-card','monitor-slots-card','monitor-connections-card','monitor-origins-card','monitor-conjunto-card'])makeCollapsible(id,{plain:true,defaultOpen:true});
$('monitor-expand-all').onclick=()=>setAllCards('monitor-view',true);
$('monitor-collapse-all').onclick=()=>setAllCards('monitor-view',false);
makeCollapsible('chat-card',{summary:()=>`Em conversa: ${pickedText('model')}`});
window.llama.state().then(renderAudio).catch(()=>{});
const openAppLink=(kind,box)=>async()=>{try{await window.llama.openEngineLink(kind);}catch(e){const m=$(box);m.textContent=e.message||String(e);m.classList.add('error');}};
$('audio-download').onclick=openAppLink('voz','audio-message');
const videoText=navigator.language.toLowerCase().startsWith('en') ? {
  choose:'Choose folder',empty:'Select the HyperFrames Local installation folder.',
  invalid:'Invalid installation. Check main.cjs and runtime/electron/electron.exe.',
  failed:'Could not save the folder.',open:'Open HyperFrames Local',
  info:'HyperFrames Local is a video editor for combining narration and subtitles on this computer.',
  opening:'Opening the local editor…',error:'Could not open HyperFrames Local. Check the folder in Settings.'
} : {
  choose:'Escolher pasta',empty:'Selecione a pasta de instalação do HyperFrames Local.',
  invalid:'Instalação inválida. Verifique main.cjs e runtime/electron/electron.exe.',
  failed:'Não foi possível salvar a pasta.',open:'Abrir HyperFrames Local',
  info:'HyperFrames Local é um editor de vídeo para combinar narração e legendas neste computador.',
  opening:'Abrindo o editor local…',error:'Não foi possível abrir o HyperFrames Local. Confira a pasta em Configurações.'
};
$('video-info').textContent=videoText.info;
const chooseVideo=$('video-choose');
chooseVideo.textContent=videoText.choose;
chooseVideo.onclick=async()=>{
  const status=$('video-status');
  status.textContent='';
  chooseVideo.disabled=true;
  try{
    if(await window.llama.escolherVideoLocal())renderAudio(snapshot=await window.llama.state());
  }catch(error){
    status.textContent=String(error).includes('VIDEO_INVALID')?videoText.invalid:videoText.failed;
  }finally{chooseVideo.disabled=false;}
};
const abrirVideo=document.createElement('button');
abrirVideo.hidden=true;
abrirVideo.className='secondary small';
abrirVideo.type='button';
abrirVideo.textContent=videoText.open;
abrirVideo.onclick=async()=>{
  const mensagem=$('audio-message');
  abrirVideo.disabled=true;
  try{
    await window.llama.abrirVideoLocal();
    mensagem.classList.remove('error');
    mensagem.textContent=videoText.opening;
  }catch(erro){
    if(String(erro).includes('VIDEO_UNAVAILABLE'))abrirVideo.hidden=$('video-info').hidden=true;
    mensagem.classList.add('error');
    mensagem.textContent=videoText.error;
  }finally{abrirVideo.disabled=false;}
};
$('audio-download').after(abrirVideo);
$('download-deptriagem').onclick=openAppLink('deptriagem','control-api-message');

// ---- Combinações: Principal, Decisor e Revisor de uma vez (regras no processo principal) ----
let comboState: {list: any[]; status: Record<string, any>}={list:[],status:{}};
const gbText=(bytes: number)=>bytes?`${(bytes/2**30).toFixed(1).replace('.',',')} GB`:'';
function comboMessage(text: string,error=false){const box=$('combo-status');box.textContent=text;box.classList.toggle('error',error);}
async function comboAction(fn: ()=>Promise<any>){try{await fn();}catch(e: any){comboMessage(plainError(e),true);}}
function comboDialog(title: string,build: (body: HTMLElement)=>void,ok='Confirmar'): Promise<HTMLElement|null>{
  const dialog=document.getElementById('combo-dialog') as HTMLDialogElement,body=$('combo-dialog-body'),okButton=$('combo-dialog-ok');
  $('combo-dialog-title').textContent=title;okButton.textContent=ok;body.replaceChildren();build(body);
  // Listas de marcar: "Marcar todas"/"Desmarcar todas" a partir de 4 linhas e OK só com algo marcado.
  const boxes=()=>[...body.querySelectorAll<HTMLInputElement>('input[type=checkbox][name=combo-pick]')];
  const markable=boxes().filter(b=>!b.disabled);
  if(markable.length>=4&&markable.some(b=>!b.dataset.same)){
    const bar=document.createElement('div');bar.className='pick-tools';
    for(const [text,value] of [['Marcar todas',true],['Desmarcar todas',false]] as [string,boolean][]){
      const b=document.createElement('button');b.type='button';b.className='link-button';b.textContent=text;
      b.onclick=()=>{for(const box of boxes())if(!box.disabled&&!(value&&box.dataset.same))box.checked=value;sync();};bar.append(b);
    }
    body.insertBefore(bar,markable[0].closest('label'));
  }
  const sync=()=>{const all=boxes();okButton.disabled=all.length>0&&!all.some(b=>b.checked);};
  body.onchange=sync;sync();
  const {promise,resolve}=Promise.withResolvers<HTMLElement|null>();
  dialog.returnValue='';dialog.addEventListener('close',()=>resolve(dialog.returnValue==='ok'?body:null),{once:true});dialog.showModal();return promise;
}
function checkRow(body: HTMLElement,value: string,text: string,detail='',checked=true,type='checkbox',group='combo-pick'){
  const label=document.createElement('label');label.className='pick-row';const box=document.createElement('input');box.type=type;box.name=group;box.value=value;box.checked=checked;
  const span=document.createElement('span');span.textContent=text;label.append(box,span);
  if(detail){const small=document.createElement('small');small.textContent=' '+detail;span.append(small);}body.append(label);return label;
}
const picked=(body: HTMLElement)=>[...body.querySelectorAll<HTMLInputElement>('input[name=combo-pick]:checked')].map(i=>i.value);
function field(body: HTMLElement,id: string,label: string,type='text',value=''){
  const l=document.createElement('label');l.className='stack';l.textContent=label;const i=document.createElement('input');i.id=id;i.type=type;i.value=value;if(type==='number'){i.min='0';i.step='0.1';}l.append(i);body.append(l);return i;
}
// Sessões do Principal da combinação: o número gravado ou, no PolyStrata, o do JSON do modelo nesta máquina.
function comboSessions(main: any){
  const file=main?.model?.file?.toLowerCase(),local=main?.model?.engine==='strata'&&file?snapshot?.models?.find((m: any)=>m.distribution==='PolyStrata'&&m.path.toLowerCase().split(/[\\/]/).pop()===file):null;
  const n=local?local.parallel||1:main?.parallel;
  return n?` · ${n} ${n===1?'sessão':'sessões'}${local?' (do JSON do PolyStrata)':''}`:'';
}
// Parar tudo vale para o que está ligado, qualquer que seja a combinação escolhida.
// Com algum papel ligado (ou a combinação subindo), Parar tudo fica vermelho e Iniciar tudo perde o destaque.
let comboStarting=false;
function comboStopState(){const s=snapshot,stop=document.getElementById('combo-stop') as HTMLButtonElement|null,start=document.getElementById('combo-start');
  const running=!!(s?.running||s?.reviewer?.running||s?.decider?.running),active=running||comboStarting;
  // Tudo parou (vigia, queda ou botão): a mensagem de execução deixa de valer.
  const note=document.getElementById('combo-status');if(!active&&note?.textContent?.startsWith('Combinação em execução.'))note.textContent='';
  // Sem combinação salva e nada rodando, "Parar tudo" não tem o que fazer: some em vez de ficar sozinho e desligado.
  if(stop){stop.disabled=!running;stop.hidden=!comboState.list.length&&!active;stop.classList.toggle('danger',active);stop.classList.toggle('secondary',!active);}
  if(start){start.classList.toggle('primary',!active);start.classList.toggle('secondary',active);}}
function comboSelected(){return comboState.list.find(c=>c.name===($('combo-select')).value);}
function missingText(name: string){const st=comboState.status[name];return st&&!st.ok?`faltam: ${st.missing.join(', ')}`:'';}
function comboSummary(){const card=$('combos'),line=card.querySelector('.collapse-summary') as HTMLElement|null;if(!line||!card.classList.contains('collapsed'))return;const n=pickedText('combo-select');line.textContent=n?`Selecionada: ${n}`:'Nenhuma combinação salva.';line.hidden=false;}
function cliProgramLabel(id: string){return snapshot?.cliPrograms?.find((p: any)=>p.id===id)?.label||id;}
function apiProviderLabel(id: string){return snapshot?.apiProviders?.find((p: any)=>p.id===id)?.label||id;}
function renderCombos(){queueMicrotask(comboSummary);comboStopState();
  const select=$('combo-select'),previous=select.value;select.replaceChildren();
  if(!comboState.list.length){const o=document.createElement('option');o.value='';o.textContent='Nenhuma combinação salva';select.append(o);}
  for(const c of comboState.list){const o=document.createElement('option');o.value=c.name;const miss=missingText(c.name);o.textContent=c.name+(miss?` · ${miss}`:'');select.append(o);}
  if(comboState.list.some(c=>c.name===previous))select.value=previous;
  const empty=!comboState.list.length;$('combo-empty').hidden=!empty;$('combo-pick').hidden=empty;for(const id of ['combo-apply','combo-start'])$(id).hidden=empty;
  for(const id of ['combo-measure','combo-export','combo-delete'])$(id).hidden=empty;
  const c=comboSelected(),ok=!!c&&comboState.status[c.name]?.ok;
  for(const id of ['combo-apply','combo-start'])($(id)).disabled=!ok;
  for(const id of ['combo-measure','combo-export','combo-delete'])($(id)).disabled=!c;
  if(empty){comboPreview();return;}
  $('combo-info').hidden=!c;if(!c)return;
  $('combo-note').textContent=c.note||'';
  const role=(label: string,part: any)=>part?`${label}: ${part.origin==='api'?`API · ${apiProviderLabel(part.provider)} · ${part.model}`:part.origin==='cli'?`CLI · ${cliProgramLabel(part.program)} · ${part.model||'modelo padrão'}`:part.model.file}`:'';
  $('combo-roles').textContent=[role('Principal',c.main)+comboSessions(c.main),role('Decisor',c.decider),role('Revisor',c.reviewer)].filter(Boolean).join(' · ');
  const m=c.machine||{};
  $('combo-machine').textContent='Máquina de origem: '+[m.gpu&&`${m.gpu}${m.vramBytes?` (${gbText(m.vramBytes)})`:''}`,m.cpu&&`${m.cpu}${m.physicalCores?` · ${m.physicalCores}/${m.logicalCores} núcleos`:''}`,
    m.ramBytes&&`${gbText(m.ramBytes)} de RAM`,[m.platform,m.arch].filter(Boolean).join(' '),[m.family,m.build].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  const last=(c.measurements||[]).slice(-3).reverse().map((x: any)=>`${x.generationTps?`${x.generationTps} tok/s de geração`:''}${x.promptTps?` · ${x.promptTps} de prompt`:''}${x.context?` · ${x.context} ctx`:''} (${x.source}, ${String(x.at).slice(0,10)})`);
  $('combo-measures').textContent=last.length?'Medições: '+last.join(' | '):'Sem medições ainda.';
  const u=c.usage;$('combo-usage').textContent=u?`Nesta máquina: aplicada ${u.applied}×, iniciada ${u.started}×${u.lastUsedAt?`, último uso em ${String(u.lastUsedAt).slice(0,10)}`:''}.`:'Ainda não usada nesta máquina.';
  const st=comboState.status[c.name];if(st&&!st.ok)comboMessage(`Faltam nesta máquina: ${st.missing.join(', ')}.${st.sources?.length?` Origem: ${st.sources.join(' ')}`:''}`,true);
}
// Sem combinação salva: mostra o que seria salvo agora (papéis escolhidos nos cartões e esta máquina).
function comboPreview(){if(comboState.list.length)return;
  const file=(id: string)=>($(id) as unknown as HTMLSelectElement).value?pickedText(id):'';
  // Papel remoto (API/CLI) mostra o mesmo texto da lista de combinações; os demais, o arquivo escolhido no cartão.
  const roles=[['Principal','model','main'],['Decisor','decider-model','decider'],['Revisor','reviewer-model','reviewer']].map(([l,id,card])=>{
    const o=originState(snapshot,card as OriginCard);
    if(o?.origin==='api')return `${l}: API · ${apiProviderLabel(o.provider)} · ${o.model}`;
    if(o?.origin==='cli')return `${l}: CLI · ${cliProgramLabel(o.program)} · ${o.cliModel||'modelo padrão'}`;
    const f=file(id);return f?`${l}: ${f}`:'';}).filter(Boolean);
  const h=snapshot?.hardware||{},g=guidance?.hardware||{};
  $('combo-note').textContent='Configuração atual (ainda não salva):';
  $('combo-roles').textContent=roles.length?roles.join(' · '):'Nenhum modelo escolhido nos cartões abaixo.';
  $('combo-machine').textContent='Esta máquina: '+[g.gpuName&&`${g.gpuName}${g.gpuMemoryBytes?` (${gbText(g.gpuMemoryBytes)})`:''}`,h.cpu&&`${h.cpu}${h.physicalCores?` · ${h.physicalCores}/${h.logicalCores} núcleos`:''}`,
    h.memoryBytes&&`${gbText(h.memoryBytes)} de RAM`,[h.platform,h.arch].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  $('combo-measures').textContent='Medições e uso passam a ser registrados depois de salvar.';$('combo-usage').textContent='';
  $('combo-info').hidden=false;}
for(const id of ['model','decider-model','reviewer-model']){$(id).addEventListener('change',comboPreview);new MutationObserver(comboPreview).observe($(id),{childList:true});}
async function loadCombos(){comboState=await window.llama.combinationsList();renderCombos();}
$('combo-select').addEventListener('change',comboSummary);
// Depois de aplicar, os cartões mostram o que foi gravado (papel fora da combinação fica vazio), não o que estava na tela.
function resetRoleCards(combo?: any){
  if(combo?.main?.parallel)delete $('parallel').dataset.saved;
  for(const id of ['decider-model','reviewer-model','decider-device','reviewer-device','reviewer-fit','reviewer-host'])delete $(id).dataset.ready;
  $('decider-model').value='';$('decider-context').value='';$('reviewer-context').value='';
}
function currentRoles(){
  // Principal de API: sem modelo local nem perfil; Decisor e Revisor locais continuam valendo.
  const mainOrigin=originState(snapshot,'main'),mainApi=mainOrigin?.origin==='api',mainRemote=mainApi||mainOrigin?.origin==='cli';
  if(mainApi&&!mainOrigin.model)throw Error('Escolha o modelo da API.');
  if(mainOrigin?.origin==='cli'&&mainOrigin.program==='opencode'&&!mainOrigin.cliModel)throw Error('No OpenCode, escreva o modelo como provedor/modelo.');
  for(const [card,nome] of [['reviewer','do Revisor'],['decider','do Decisor']] as [OriginCard,string][]){const o=originState(snapshot,card);if(o?.origin==='api'&&!o.model)throw Error(`Escolha o modelo da API ${nome}.`);if(o?.origin==='cli'&&o.program==='opencode'&&!o.cliModel)throw Error(`No OpenCode, escreva o modelo como provedor/modelo ${nome}.`);}
  let current: any;
  if(mainRemote)current={mainPath:'',settings:{}};
  else{
    const m=selected();if(!m)throw Error('Escolha o modelo Principal primeiro.');
    const dir=($('main-engine')).value;
    const settings={...(snapshot?.profileDefaults?.[m.engine||'llamacpp']||{}),...(savedProfileFor(m,dir)||{})};
    current={mainPath:m.path,settings};
  }
  const d=($('decider-model')).value;if(d)current.decider={modelPath:d,options:{device:$('decider-device').value,context:$('decider-context').value.trim(),host:$('decider-host').value}};
  const r=($('reviewer-model')).value;if(r)current.reviewer={modelPath:r,options:reviewerOptions()};
  if(!mainRemote)current.parallel=Number($('parallel').value);
  return current;
}
// Plano antes de aplicar: avisos, modelos com o mesmo nome e perfis que seriam substituídos.
async function comboPrepare(name: string){
  let plan=await window.llama.combinationsPlan(name);const choices: Record<string, string>={};
  for(const amb of plan.ambiguous){
    const body=await comboDialog(`Qual arquivo usar (${({main:'Principal',decider:'Decisor',reviewer:'Revisor'} as any)[amb.role]})?`,b=>amb.candidates.forEach((p,i)=>checkRow(b,p,p,'',i===0,'radio')),'Usar este');
    if(!body)return null;choices[amb.role]=picked(body)[0];
  }
  if(plan.ambiguous.length)plan=await window.llama.combinationsPlan(name,choices);
  if(!plan.ok)throw Error(`Faltam nesta máquina: ${plan.missing.join(', ')}.`);
  let overwrite=false;
  if(plan.conflicts.length){if(!await askConfirm(`O perfil de ${plan.conflicts.join(', ')} será substituído pelo da combinação. Continuar?`,'Substituir'))return null;overwrite=true;}
  return {choices,overwrite,warnings:plan.warnings};
}
$('combo-select').onchange=()=>{comboMessage('');renderCombos();};
$('combo-apply').onclick=()=>comboAction(async()=>{const c=comboSelected();if(!c)return;const p=await comboPrepare(c.name);if(!p)return;
  await window.llama.combinationsApply(c.name,p.choices,p.overwrite);resetRoleCards(c);await refresh();await loadCombos();
  comboMessage(['Combinação aplicada. Confira os cartões e use Iniciar tudo ou inicie cada papel.',...p.warnings].join(' '));});
$('combo-start').onclick=()=>comboAction(async()=>{const c=comboSelected();if(!c)return;const p=await comboPrepare(c.name);if(!p)return;
  ($('combo-start')).disabled=true;comboMessage('Subindo Principal, depois Decisor, depois Revisor…');
  comboStarting=true;comboStopState();
  // Acompanha a subida: assim que um papel liga, Parar tudo fica disponível.
  const watch=setInterval(()=>{window.llama.state().then(st=>{snapshot=st;comboStopState();}).catch(()=>{});},1500);
  // O endereço escolhido no cartão do Principal vale aqui também; as sessões, só se a combinação não tiver as dela.
  try{const st=await window.llama.combinationsStart(c.name,p.choices,p.overwrite,{host:$('access-host').dataset.typed||undefined,parallel:Number($('parallel').value)||undefined});comboMessage(['Combinação em execução.',st?.comboNote,...p.warnings].filter(Boolean).join(' '));}
  finally{clearInterval(watch);comboStarting=false;resetRoleCards(c);await refresh();await loadCombos();}});
$('combo-stop').onclick=()=>comboAction(async()=>{
  ($('combo-stop')).disabled=true;comboMessage('Parando Revisor, Decisor e Principal…');
  try{await window.llama.combinationsStop();comboMessage('Funções paradas.');}
  finally{await refresh();await loadCombos();}});
$('combo-save').onclick=()=>comboAction(async()=>{const current=currentRoles();
  const body=await comboDialog('Salvar a configuração atual',b=>{field(b,'combo-name','Nome','text','').required=true;field(b,'combo-note-input','Nota (máquina, contexto, tok/s…)','text','');
    const hint=document.createElement('small');hint.textContent='Guarda o Principal com o perfil atual e, se escolhidos, o Decisor e o Revisor. Entram também os recursos desta máquina e o último autotuning do Principal.';b.append(hint);},'Salvar');
  if(!body)return;const name=(body.querySelector('#combo-name') as HTMLInputElement).value.trim(),note=(body.querySelector('#combo-note-input') as HTMLInputElement).value.trim();
  if(!name)throw Error('Dê um nome à combinação.');
  const exists=comboState.list.some(x=>x.name===name);
  if(exists&&!await askConfirm(`Já existe "${name}". Substituir? As medições e o uso são mantidos.`,'Substituir'))return;
  comboState=await window.llama.combinationsSave(name,note,current,exists);($('combo-select')).value=name;renderCombos();comboMessage(`Combinação "${name}" salva.`);});
$('combo-measure').onclick=()=>comboAction(async()=>{const c=comboSelected();if(!c)return;
  const body=await comboDialog(`Anotar medição em "${c.name}"`,b=>{const f=document.createElement('div');f.className='fields';b.append(f);
    field(f,'m-gen','Geração (tok/s)','number');field(f,'m-prompt','Prompt (tok/s)','number');field(f,'m-ctx','Contexto','number');field(b,'m-note','Nota','text');},'Anotar');
  if(!body)return;const num=(id: string)=>{const v=Number((body.querySelector('#'+id) as HTMLInputElement).value);return v>0?v:undefined;};
  comboState=await window.llama.combinationsMeasure(c.name,{source:'manual',generationTps:num('m-gen'),promptTps:num('m-prompt'),context:num('m-ctx'),note:(body.querySelector('#m-note') as HTMLInputElement).value});
  renderCombos();comboMessage('Medição anotada.');});
$('combo-export').onclick=()=>comboAction(async()=>{
  // Marcada só a combinação escolhida na lista; sem seleção, todas.
  const current=comboSelected()?.name;
  const body=await comboDialog('Exportar combinações',b=>comboState.list.forEach(c=>checkRow(b,c.name,c.name,c.note||'',!current||c.name===current)),'Exportar');
  if(!body)return;const names=picked(body);if(!names.length)throw Error('Marque ao menos uma combinação.');
  const r=await window.llama.combinationsExport(names);if(r)comboMessage(`${r.exported} combinação(ões) exportada(s) para ${r.file}. O arquivo não leva caminhos, chaves nem endereços de rede.${r.errors.length?` Não exportada(s): ${r.errors.join(' · ')}`:''}`);});
$('combo-import').onclick=()=>comboAction(async()=>{const read=await window.llama.combinationsImportRead();if(!read)return;
  if(!read.combos.length)throw Error(read.errors.length?`Nada para importar: ${read.errors.join(' ')}`:'O arquivo não tem combinações.');
  // Nome que já existe aqui: a escolha (copiar ou substituir) fica na própria linha; Cancelar desiste de tudo.
  const onConflict=new Map<string, HTMLSelectElement>();
  const body=await comboDialog('Importar combinações',b=>{read.combos.forEach(c=>{const st=read.status[c.name],exists=read.existing.includes(c.name);
    const row=checkRow(b,c.name,c.name,[st?.ok?'modelos encontrados aqui':`faltam: ${st?.missing.join(', ')}`,exists?'já existe aqui':''].filter(Boolean).join(' · '));
    if(exists){const sel=document.createElement('select');sel.className='pick-choice';sel.setAttribute('aria-label',`Se "${c.name}" já existe`);
      sel.append(option('copy','Salvar como cópia'),option('replace','Substituir'));row.querySelector('span')!.append(sel);onConflict.set(c.name,sel);}});
    if(read.errors.length){const e=document.createElement('small');e.textContent='Ignoradas: '+read.errors.join(' ');b.append(e);}},'Importar');
  if(!body)return;const names=picked(body);const chosen=read.combos.filter(c=>names.includes(c.name));if(!chosen.length)return;
  const decisions: Record<string, 'replace'|'copy'>={};
  for(const c of chosen)if(read.existing.includes(c.name))decisions[c.name]=onConflict.get(c.name)?.value==='replace'?'replace':'copy';
  const result=await window.llama.combinationsImport(chosen,decisions);comboState=result;renderCombos();
  const notFound=(result.missing||[]).map(m=>`${m.files.join(', ')} (combinação ${m.name})`);
  comboMessage(`${result.imported} combinação(ões) importada(s).${notFound.length?` Arquivos não encontrados aqui: ${notFound.join('; ')} — ajuste depois de aplicar, em Configurações › 03.`:''}`);});
$('combo-delete').onclick=()=>comboAction(async()=>{const c=comboSelected();if(!c)return;
  if(!await askConfirm(`Excluir a combinação "${c.name}"? Os perfis dos modelos não são alterados.`,'Excluir'))return;
  comboState=await window.llama.combinationsDelete(c.name);renderCombos();comboMessage('Combinação excluída.');});
void loadCombos().catch(()=>{});
})();
