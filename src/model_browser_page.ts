'use strict';
// Scripts que rodam dentro da página aberta no navegador do modelo (num mundo isolado: o site não os vê nem os
// altera) e o HTML da barra da janela. As funções abaixo nunca rodam no processo principal: viram texto com
// toString() e são executadas na página.

// Lê a página visível na ordem do documento e numera os elementos interativos com data-llama-ref="g<geração>-<n>".
function collect(GEN: number) {
  const d: any=document;const prefix='g'+GEN+'-';
  d.querySelectorAll('[data-llama-ref]').forEach((e: any)=>e.removeAttribute('data-llama-ref'));
  const INTER='a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=option],[contenteditable=""],[contenteditable=true],[onclick]';
  const SKIP=new Set(['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','HEAD','META','LINK','SVG','CANVAS']);
  const BLOCK=new Set(['P','DIV','LI','UL','OL','H1','H2','H3','H4','H5','H6','TR','TABLE','SECTION','ARTICLE','HEADER','FOOTER','MAIN','NAV','ASIDE','FORM','FIELDSET','BR','HR','DT','DD','BLOCKQUOTE','PRE','FIGURE','FIGCAPTION','LABEL']);
  const items: any[]=[];let buf='';let n=0;let chars=0;const LIMIT_ITEMS=4000,LIMIT_CHARS=200000;
  const flush=()=>{const t=buf.replace(/\s+/g,' ').trim();buf='';if(t){items.push({text:t});chars+=t.length;}};
  // Escondido some com tudo dentro; sem tamanho (display:contents, contêiner de 0 px com filhos posicionados) não
  // é numerado, mas o que está dentro dele ainda é lido.
  const hidden=(e: any)=>{if(getComputedStyle(e).display==='contents')return false;return typeof e.checkVisibility==='function'&&!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});};
  const sized=(e: any)=>{const r=e.getBoundingClientRect();return r.width>=1&&r.height>=1;};
  const textOf=(e: any)=>String(e.innerText||e.textContent||'').replace(/\s+/g,' ').trim();
  const labelOf=(e: any)=>{
    const aria=e.getAttribute('aria-label');if(aria)return aria;
    const by=e.getAttribute('aria-labelledby');if(by){const t=by.split(/\s+/).map((id: string)=>{const x=d.getElementById(id);return x?textOf(x):'';}).join(' ').trim();if(t)return t;}
    if(e.labels&&e.labels.length)return textOf(e.labels[0]);
    return e.getAttribute('placeholder')||textOf(e)||e.getAttribute('title')||e.getAttribute('alt')||(e.querySelector&&e.querySelector('img[alt]')?e.querySelector('img[alt]').getAttribute('alt'):'')||e.getAttribute('value')||e.getAttribute('name')||'';
  };
  const kindOf=(e: any)=>{
    const tag=e.tagName,type=String(e.getAttribute('type')||'').toLowerCase(),role=e.getAttribute('role');
    if(tag==='A'||role==='link')return 'link';
    if(tag==='SELECT')return 'lista';
    if(tag==='TEXTAREA')return 'campo';
    if(tag==='INPUT'){
      if(type==='password')return 'senha';
      if(type==='file')return 'arquivo';
      if(type==='checkbox')return 'caixa';
      if(type==='radio')return 'opcao';
      if(['button','submit','reset','image'].includes(type))return 'botao';
      return 'campo';
    }
    if(role==='checkbox'||role==='switch')return 'caixa';
    if(role==='radio'||role==='option')return 'opcao';
    if(e.isContentEditable)return 'texto';
    return 'botao';
  };
  const visit=(node: any)=>{
    if(items.length>=LIMIT_ITEMS||chars>=LIMIT_CHARS)return;
    if(node.nodeType===3){buf+=' '+node.nodeValue;return;}
    if(node.nodeType!==1&&node.nodeType!==11)return;
    if(node.nodeType===1){
      if(SKIP.has(node.tagName))return;
      if(node.tagName==='IFRAME'||node.tagName==='FRAME'){flush();items.push({text:'[quadro incorporado: o conteúdo dele não aparece aqui]'});return;}
      if(node.tagName!=='BR'&&hidden(node))return;
      if(node.matches(INTER)&&sized(node)){
        flush();n++;node.setAttribute('data-llama-ref',prefix+n);
        const kind=kindOf(node);
        const el: any={ref:n,kind,label:kind==='senha'?'':labelOf(node).slice(0,160)};
        if(kind==='link'){const href=node.getAttribute('href')||'';try{const u=new URL(href,location.href);el.href=u.origin===location.origin?u.pathname+u.search:u.href;}catch{el.href=href;}}
        if(kind==='campo')el.value=String(node.value||'').slice(0,80);
        if(kind==='lista'){const o=node.options&&node.options[node.selectedIndex];el.value=o?textOf(o):'';}
        if(kind==='caixa'||kind==='opcao')el.checked=node.checked===true||node.getAttribute('aria-checked')==='true'||node.getAttribute('aria-selected')==='true';
        items.push({el});chars+=el.label.length+20;
        if(kind!=='texto')return;
      }
      if(BLOCK.has(node.tagName))flush();
      if(node.shadowRoot)visit(node.shadowRoot);
    }
    for(const c of node.childNodes)visit(c);
    if(node.nodeType===1&&BLOCK.has(node.tagName))flush();
  };
  visit(d.body||d.documentElement);flush();
  return {title:d.title,url:location.href,items};
}

// Acha o elemento numerado (também dentro de shadow DOM aberto), rola até ele e devolve o centro e a descrição.
function target(GEN: number,REF: number) {
  const d: any=document;const id='g'+GEN+'-'+REF;
  const find=(root: any): any=>{const e=root.querySelector('[data-llama-ref="'+id+'"]');if(e)return e;for(const h of root.querySelectorAll('*'))if(h.shadowRoot){const x=find(h.shadowRoot);if(x)return x;}return null;};
  const e=find(d);
  if(!e)return {missing:true};
  const tag=e.tagName.toLowerCase(),type=String(e.getAttribute('type')||'').toLowerCase();
  const blocked=tag==='input'&&type==='password'?'senha':tag==='input'&&type==='file'?'arquivo':null;
  e.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  const r=e.getBoundingClientRect();
  // O clique vai por coordenada: confere que nesse ponto está o próprio elemento (ou algo dentro dele), e não uma
  // camada da página por cima. Caixa e opção escondidas sob o próprio rótulo são clicadas pelo rótulo.
  const owns=(hit: any,el: any)=>!!hit&&(hit===el||el.contains(hit)||(hit.closest&&hit.closest('label')&&hit.closest('label').control===el));
  const hitAt=(el: any,x: number,y: number)=>{const root=el.getRootNode&&el.getRootNode().elementFromPoint?el.getRootNode():d;return root.elementFromPoint(x,y);};
  let x=r.left+r.width/2,y=r.top+r.height/2,covered=!owns(hitAt(e,x,y),e);
  if(covered&&e.labels&&e.labels.length){const lr=e.labels[0].getBoundingClientRect();const lx=lr.left+lr.width/2,ly=lr.top+lr.height/2;if(owns(hitAt(e.labels[0],lx,ly),e.labels[0])||owns(hitAt(e,lx,ly),e)){x=lx;y=ly;covered=false;}}
  const form=e.form||e.closest('form');
  let formIsSearch=false;
  if(form){
    const fields=[...form.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]),textarea')];
    formIsSearch=form.getAttribute('role')==='search'||!!form.closest('[role=search]')||!!form.querySelector('input[type=search]')||(fields.length===1&&/^(q|query|search|s|busca|pesquisa|search_query|k|keyword)$/i.test(String(fields[0].getAttribute('name')||'')));
  }
  const submits=(tag==='button'&&(type===''||type==='submit')&&!!form)||(tag==='input'&&(type==='submit'||type==='image'));
  const editable=(tag==='input'&&!['button','submit','reset','image','checkbox','radio','file','range','color'].includes(type))||tag==='textarea'||e.isContentEditable;
  const role=String(e.getAttribute('role')||'').toLowerCase();
  const searchField=type==='search'||role==='searchbox'||role==='combobox'||!!e.closest('[role=search]')||/^(q|query|search|s|busca|pesquisa|search_query|k|keyword)$/i.test(String(e.getAttribute('name')||''));
  return {x,y,covered,blocked,editable,isSelect:tag==='select',
    descriptor:{tag,type,text:String(e.innerText||e.textContent||'').replace(/\s+/g,' ').trim().slice(0,160),ariaLabel:e.getAttribute('aria-label')||'',value:tag==='input'?String(e.value||''):'',inForm:!!form,formIsSearch,submits,searchField}};
}

// Foca o campo e seleciona o conteúdo atual: o texto inserido depois substitui o que havia.
function focusSelect(GEN: number,REF: number) {
  const d: any=document;const e=d.querySelector('[data-llama-ref="g'+GEN+'-'+REF+'"]');if(!e)return false;
  e.focus();
  if(typeof e.select==='function')e.select();
  else if(e.isContentEditable){const range=d.createRange();range.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(range);}
  return true;
}

// Escolhe numa lista a opção cujo texto ou valor contém o pedido (sem diferenciar maiúsculas).
function chooseOption(GEN: number,REF: number,TEXT: string) {
  const d: any=document;const e=d.querySelector('[data-llama-ref="g'+GEN+'-'+REF+'"]');if(!e)return {missing:true};
  const want=String(TEXT).toLowerCase().trim();
  const opts=[...e.options];
  const o=opts.find((x: any)=>x.text.toLowerCase().trim()===want)||opts.find((x: any)=>x.text.toLowerCase().includes(want)||String(x.value).toLowerCase()===want);
  if(!o)return {options:opts.slice(0,30).map((x: any)=>x.text.trim())};
  e.value=o.value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));
  return {chosen:o.text.trim()};
}

// Contador de mudanças no DOM, usado para esperar a página assentar depois de uma ação.
function mutations() {
  const w: any=window;
  if(!w.__llamaMutations){w.__llamaMutations={n:0};new MutationObserver(()=>{w.__llamaMutations.n++;}).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});}
  return w.__llamaMutations.n;
}

const call=(fn: Function,...args: any[])=>'('+fn.toString()+')('+args.map(a=>JSON.stringify(a)).join(',')+')';
const COLLECT_SCRIPT=(gen: number)=>call(collect,gen);
const TARGET_SCRIPT=(gen: number,ref: number)=>call(target,gen,ref);
const FOCUS_SCRIPT=(gen: number,ref: number)=>call(focusSelect,gen,ref);
const SELECT_SCRIPT=(gen: number,ref: number,text: string)=>call(chooseOption,gen,ref,text);
const MUTATIONS_SCRIPT=()=>call(mutations);
const SCROLL_SCRIPT=(down: boolean)=>'(window.scrollBy(0,'+(down?'':'-')+'Math.round(innerHeight*0.85)),scrollY)';

function BAR_HTML(): string {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
  +'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">'
  +'<title>Navegador do modelo</title><style>'
  +':root{color-scheme:light dark;font:13px/1.3 system-ui,"Segoe UI",sans-serif}'
  +'body{margin:0;height:44px;display:flex;align-items:center;gap:10px;padding:0 10px;box-sizing:border-box;background:#1d2733;color:#e8eef5;border-bottom:1px solid #2f3d4d}'
  +'#url{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#121a23;border:1px solid #2f3d4d;border-radius:6px;padding:5px 9px;color:#c9d6e3}'
  +'#estado{white-space:nowrap;color:#9fb2c6}#estado.ativo{color:#ffd27a;font-weight:600}'
  +'#estado.ativo::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#ffb020;margin-right:6px;vertical-align:1px}'
  +'button{font:inherit;font-weight:600;border:0;border-radius:6px;padding:6px 14px;background:#c8322f;color:#fff;cursor:pointer}'
  +'button:hover{background:#a92522}button:focus-visible{outline:2px solid #ffd27a;outline-offset:2px}'
  +'</style></head><body><span id="estado">Navegador do modelo</span><div id="url" title="">sem página aberta</div>'
  +'<button id="parar" type="button" title="Interrompe o que o modelo está fazendo neste navegador">Parar</button>'
  +'<script>const u=document.getElementById("url"),s=document.getElementById("estado");'
  +'document.getElementById("parar").addEventListener("click",()=>window.navegadorModelo.parar());'
  +'window.navegadorModelo.aoMudar(e=>{u.textContent=e.url||"sem página aberta";u.title=e.url||"";'
  +'s.textContent=e.ocupado?"O modelo está usando este navegador":(e.parado?"Parado pelo usuário":"Navegador do modelo");s.className=e.ocupado?"ativo":"";});'
  +'</script></body></html>';
}

module.exports={COLLECT_SCRIPT,TARGET_SCRIPT,FOCUS_SCRIPT,SELECT_SCRIPT,MUTATIONS_SCRIPT,SCROLL_SCRIPT,BAR_HTML};
