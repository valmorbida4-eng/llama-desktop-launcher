'use strict';
// Página de conversa servida pelo launcher para motores sem página própria de chat (o PolyStrata só tem o monitor).
// Fica na raiz do proxy local (127.0.0.1) e do proxy de compartilhamento (LAN/Tailscale); conversa com o /v1 da
// mesma origem, então a chave nunca chega ao navegador. O monitor do motor fica em /monitor.
// Sem CDN nem fontes externas: tudo inline, liberado por nonce na CSP.

const MONITOR_PATH='/monitor';

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
}

function chatPageHeaders(nonce: string): Record<string,string> {
  return {
    'content-type':'text/html; charset=utf-8',
    'cache-control':'no-store',
    'referrer-policy':'no-referrer',
    'x-content-type-options':'nosniff',
    'content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}' 'self'; worker-src 'self'; style-src 'nonce-${nonce}'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  };
}

function chatPage(nonce: string,options: {model?: string|null; engine?: string; monitor?: boolean}={}): string {
  const config=jsonForScript({model:options.model||null,engine:options.engine||'Strata',monitor:options.monitor!==false?MONITOR_PATH:null});
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>Conversa · modelo local</title>
<link rel="icon" href="data:,">
<style nonce="${nonce}">
:root{
  --bg:#12181b;--panel:#182024;--raise:#1e282d;--line:#2a363c;--text:#e4ebed;--muted:#93a2a8;
  --accent:#8fdcbc;--accent-ink:#0f2a20;--danger:#f08a8a;--danger-ink:#3a1414;--code:#0d1215;
  --radius:12px;--focus:0 0 0 3px rgba(143,220,188,.45);
  font-family:"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"Noto Sans",Roboto,sans-serif;
  font-size:15px;line-height:1.55;color:var(--text);background:var(--bg);
}
@media (prefers-color-scheme:light){:root{
  --bg:#f3f6f5;--panel:#ffffff;--raise:#eef3f1;--line:#d6dfdc;--text:#1a2326;--muted:#5d6c70;
  --accent:#1f7a5a;--accent-ink:#ffffff;--danger:#b3261e;--danger-ink:#ffffff;--code:#f1f4f3;--focus:0 0 0 3px rgba(31,122,90,.35);
}}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:grid;grid-template-columns:260px 1fr;height:100dvh;overflow:hidden}
button,textarea,input,select{font:inherit;color:inherit}
button{cursor:pointer;border:1px solid var(--line);background:var(--raise);border-radius:9px;padding:.45rem .8rem}
button:hover{border-color:var(--muted)}
button:focus-visible,textarea:focus-visible,input:focus-visible,a:focus-visible,summary:focus-visible{outline:none;box-shadow:var(--focus)}
button.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);font-weight:600}
button.stop{background:var(--danger);color:var(--danger-ink);border-color:var(--danger);font-weight:600}
button:disabled{opacity:.5;cursor:not-allowed}
a{color:var(--accent)}
/* barra lateral: conversas salvas neste navegador */
aside{background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
aside .top{padding:1rem;display:flex;gap:.5rem}
aside .top button{flex:1}
#conversations{list-style:none;margin:0;padding:0 .5rem 1rem;overflow:auto;flex:1}
#conversations li{display:flex;align-items:center;border-radius:9px}
#conversations li button.open{flex:1;text-align:left;border:0;background:none;padding:.5rem .6rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}
#conversations li.current{background:var(--raise)}
#conversations li.current button.open{color:var(--text)}
#conversations li button.remove{border:0;background:none;color:var(--muted);padding:.3rem .5rem;visibility:hidden}
#conversations li:hover button.remove,#conversations li.current button.remove,#conversations li button.remove:focus-visible{visibility:visible}
aside .foot{padding:.8rem 1rem;border-top:1px solid var(--line);color:var(--muted);font-size:.8rem}
/* área principal */
main{display:flex;flex-direction:column;min-width:0;min-height:0}
header{display:flex;align-items:center;gap:.75rem;padding:.7rem 1.25rem;border-bottom:1px solid var(--line);background:var(--panel)}
#menu{display:none}
.model{display:flex;align-items:center;gap:.55rem;min-width:0;flex:1}
.model strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.dot{width:9px;height:9px;border-radius:50%;background:var(--muted);flex:none}
.dot.ok{background:var(--accent)}.dot.busy{background:#e9c46a}.dot.err{background:var(--danger)}
#status{color:var(--muted);font-size:.85rem;white-space:nowrap}
header nav{display:flex;gap:.5rem}
#log{flex:1;overflow:auto;padding:1.5rem 1.25rem 2rem}
#monitor-frame{flex:1;width:100%;border:0;background:var(--bg)}
body.monitor #log,body.monitor #composer{display:none}
#monitor[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);font-weight:600}
.column{max-width:780px;margin:0 auto}
.empty{color:var(--muted);text-align:center;margin-top:18vh}
.empty h1{font-size:1.35rem;color:var(--text);margin:0 0 .4rem;font-weight:600}
.msg{margin:0 0 1.4rem}
.msg.user{display:flex;justify-content:flex-end}
.msg.user .body{background:var(--raise);border:1px solid var(--line);border-radius:var(--radius) var(--radius) 4px var(--radius);padding:.65rem .9rem;max-width:85%;white-space:pre-wrap;overflow-wrap:anywhere}
.msg.bot .body{overflow-wrap:anywhere}
.msg.bot .body>:first-child{margin-top:0}.msg.bot .body>:last-child{margin-bottom:0}
.body p{margin:.55rem 0}.body ul,.body ol{padding-left:1.4rem;margin:.55rem 0}
.body h2,.body h3,.body h4{margin:1rem 0 .4rem;line-height:1.3}
.body code{font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:.88em;background:var(--code);border:1px solid var(--line);border-radius:5px;padding:.05rem .3rem}
.body pre{position:relative;background:var(--code);border:1px solid var(--line);border-radius:10px;padding:.8rem .9rem;overflow:auto}
.body pre code{border:0;background:none;padding:0;font-size:.85rem;line-height:1.5}
.body pre button{font-family:"Segoe UI",system-ui,sans-serif;position:absolute;top:.4rem;right:.4rem;font-size:.75rem;padding:.2rem .5rem}
.body table{border-collapse:collapse;margin:.6rem 0;display:block;overflow:auto}
.body th,.body td{border:1px solid var(--line);padding:.3rem .6rem;text-align:left}
details.think{border-left:3px solid var(--line);padding:.1rem 0 .1rem .8rem;margin:0 0 .7rem;color:var(--muted)}
details.think summary{cursor:pointer;font-size:.85rem}
details.think div{white-space:pre-wrap;font-size:.88rem;margin-top:.4rem}
/* o que mais importa aqui: a velocidade de cada resposta, ao vivo enquanto chega */
.meta{display:flex;flex-wrap:wrap;gap:.9rem;align-items:baseline;margin-top:.55rem;color:var(--muted);font-size:.8rem}
.meta .speed{font-variant-numeric:tabular-nums;color:var(--text);font-weight:600;font-size:.95rem}
.meta .speed small{font-weight:400;color:var(--muted);font-size:.78rem;margin-left:.2rem}
.meta button{font-size:.75rem;padding:.15rem .5rem;border-color:transparent;background:none;color:var(--muted)}
.meta button:hover{border-color:var(--line);color:var(--text)}
.error{color:var(--danger);border:1px solid var(--danger);border-radius:10px;padding:.6rem .8rem}
.caret::after{content:"▍";animation:blink 1s steps(2) infinite;color:var(--accent)}
@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.caret::after{animation:none}}
/* compositor */
form{border-top:1px solid var(--line);background:var(--panel);padding:.9rem 1.25rem 1.1rem}
form .column{display:flex;gap:.6rem;align-items:flex-end}
textarea{flex:1;resize:none;min-height:46px;max-height:40vh;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);padding:.7rem .85rem;line-height:1.45}
.attach{flex:none}
#files{display:flex;flex-wrap:wrap;gap:.4rem;max-width:780px;margin:0 auto .55rem}
#files:empty{display:none}
.chip{display:inline-flex;align-items:center;gap:.45rem;border:1px solid var(--line);border-radius:8px;background:var(--raise);padding:.2rem .25rem .2rem .5rem;font-size:.8rem;max-width:280px}
.chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip img{width:28px;height:28px;object-fit:cover;border-radius:4px;flex:none}
.chip button{border:0;background:none;padding:.1rem .35rem;color:var(--muted)}
.msg.user .stack{display:flex;flex-direction:column;align-items:flex-end;gap:.4rem;max-width:85%}
.msg.user .stack .body{max-width:100%}
.attached{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:flex-end;align-items:center}
.attached img{max-width:240px;max-height:180px;border-radius:10px;border:1px solid var(--line)}
body.dragging main{outline:2px dashed var(--accent);outline-offset:-6px}
form .hint{max-width:780px;margin:.45rem auto 0;color:var(--muted);font-size:.75rem}
/* ajustes */
dialog{border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--text);padding:1.2rem 1.3rem;width:min(520px,92vw)}
dialog::backdrop{background:rgba(0,0,0,.5)}
dialog h2{margin:0 0 .9rem;font-size:1.05rem}
dialog label{display:block;margin:.8rem 0 .3rem;font-size:.9rem}
dialog textarea,dialog input[type=number]{width:100%;border:1px solid var(--line);border-radius:9px;background:var(--bg);padding:.5rem .6rem}
dialog .row{display:flex;gap:1rem}dialog .row>div{flex:1}
dialog .check{display:flex;gap:.5rem;align-items:center;margin-top:1rem}
dialog .actions{display:flex;justify-content:flex-end;gap:.5rem;margin-top:1.2rem}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (max-width:760px){
  body{grid-template-columns:1fr}
  aside{position:fixed;inset:0 auto 0 0;width:min(280px,85vw);z-index:5;transform:translateX(-100%);transition:transform .2s}
  body.menu-open aside{transform:none;box-shadow:0 0 0 100vmax rgba(0,0,0,.45)}
  #menu{display:inline-flex}
  #status{display:none}
  header{padding:.6rem .8rem}
  #log{padding:1rem .8rem 1.5rem}
  form{padding:.7rem .8rem .9rem}
}
@media (prefers-reduced-motion:reduce){aside{transition:none}}
</style>
</head>
<body>
<aside id="sidebar" aria-label="Conversas">
  <div class="top"><button id="new" type="button">Nova conversa</button></div>
  <ul id="conversations"></ul>
  <div class="foot">As conversas ficam salvas só neste navegador.</div>
</aside>
<main>
  <header>
    <button id="menu" type="button" aria-controls="sidebar" aria-expanded="false">Conversas</button>
    <div class="model"><span class="dot" id="dot" aria-hidden="true"></span><strong id="model">Carregando o modelo…</strong></div>
    <span id="status" role="status" aria-live="polite"></span>
    <nav><button id="settings" type="button">Ajustes</button><button id="monitor" type="button" aria-pressed="false" hidden>Monitor</button></nav>
  </header>
  <iframe id="monitor-frame" title="Monitor do motor" hidden></iframe>
  <div id="log" tabindex="-1"><div class="column" id="messages"></div></div>
  <form id="composer">
    <div id="files" aria-live="polite"></div>
    <div class="column">
      <button id="attach" class="attach" type="button" title="Anexar textos, código ou PDF">Anexar</button>
      <input id="file" type="file" multiple hidden>
      <label class="sr" for="input">Mensagem</label>
      <textarea id="input" rows="1" placeholder="Escreva sua mensagem" autocomplete="off"></textarea>
      <button id="send" class="primary" type="submit">Enviar</button>
    </div>
    <p class="hint">Enter envia · Shift+Enter quebra a linha · arraste ou cole arquivos (textos, código, PDF) para anexar</p>
  </form>
</main>
<dialog id="options" aria-labelledby="options-title">
  <form method="dialog" id="options-form">
    <h2 id="options-title">Ajustes da conversa</h2>
    <label for="system">Instruções do sistema</label>
    <textarea id="system" rows="4" placeholder="Opcional. Ex.: responda em português, de forma direta."></textarea>
    <div class="row">
      <div><label for="temperature">Temperatura</label><input id="temperature" type="number" min="0" max="2" step="0.05"></div>
      <div><label for="max-tokens">Máximo de tokens na resposta</label><input id="max-tokens" type="number" min="16" max="131072" step="16"></div>
    </div>
    <label class="check"><input id="show-thinking" type="checkbox"> Mostrar o raciocínio do modelo</label>
    <div class="actions"><button value="cancel" type="submit">Cancelar</button><button id="options-save" class="primary" value="save" type="submit">Salvar ajustes</button></div>
  </form>
</dialog>
<script nonce="${nonce}">
"use strict";
const CONFIG=${config};
// o token de sessão do launcher já virou cookie: tira da barra de endereço e do histórico
if(location.search||location.hash)history.replaceState(null,'',location.pathname);
const $=id=>document.getElementById(id);
const STORE='launcher-chat-v1',PREFS='launcher-chat-prefs-v1';
let model=CONFIG.model,controller=null,vision=false,maxContext=0,pdfjs=null,pending=[],state=load(),prefs=Object.assign({system:'',temperature:0.7,maxTokens:4096,showThinking:true},readJson(PREFS));
function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null')||{};}catch{return {};}}
function load(){const s=readJson(STORE);return {list:Array.isArray(s.list)?s.list:[],current:s.current||null};}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(state));}catch{setStatus('Não foi possível salvar a conversa neste navegador.');}}
function current(){return state.list.find(c=>c.id===state.current)||null;}
function newId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function setStatus(text,kind){$('status').textContent=text||'';$('dot').className='dot'+(kind?' '+kind:'');}

// ---- markdown mínimo e seguro: tudo é escapado antes de virar HTML ----
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function inline(s){
  const codes=[];
  s=s.replace(/\`([^\`\\n]+)\`/g,(_,c)=>{codes.push(c);return '\\u0000'+(codes.length-1)+'\\u0000';});
  s=esc(s)
    .replace(/\\*\\*([^*]+)\\*\\*/g,'<strong>$1</strong>')
    .replace(/(^|[^*])\\*([^*\\s][^*]*)\\*/g,'$1<em>$2</em>')
    .replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return s.replace(/\\u0000(\\d+)\\u0000/g,(_,i)=>'<code>'+esc(codes[+i])+'</code>');
}
function markdown(src){
  const out=[],lines=src.replace(/\\r/g,'').split('\\n');let i=0,para=[];
  const flush=()=>{if(para.length){out.push('<p>'+para.map(inline).join('<br>')+'</p>');para=[];}};
  while(i<lines.length){
    const line=lines[i];
    const fence=line.match(/^\\s*\`\`\`\\s*([\\w+-]*)/);
    if(fence){flush();const body=[];i++;while(i<lines.length&&!/^\\s*\`\`\`/.test(lines[i]))body.push(lines[i++]);i++;
      out.push('<pre><button type="button" data-copy>Copiar</button><code>'+esc(body.join('\\n'))+'</code></pre>');continue;}
    const h=line.match(/^(#{1,4})\\s+(.*)/);
    if(h){flush();const n=Math.min(4,h[1].length+1);out.push('<h'+n+'>'+inline(h[2])+'</h'+n+'>');i++;continue;}
    if(/^\\s*\\|.*\\|\\s*$/.test(line)&&i+1<lines.length&&/^\\s*\\|?\\s*:?-{2,}/.test(lines[i+1])){
      flush();const cells=l=>l.trim().replace(/^\\||\\|$/g,'').split('|').map(c=>inline(c.trim()));
      let html='<table><thead><tr>'+cells(line).map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>';i+=2;
      while(i<lines.length&&/^\\s*\\|.*\\|\\s*$/.test(lines[i]))html+='<tr>'+cells(lines[i++]).map(c=>'<td>'+c+'</td>').join('')+'</tr>';
      out.push(html+'</tbody></table>');continue;}
    const li=line.match(/^\\s*([-*+]|\\d+[.)])\\s+(.*)/);
    if(li){flush();const ordered=/\\d/.test(li[1]);const items=[];
      while(i<lines.length){const m=lines[i].match(/^\\s*([-*+]|\\d+[.)])\\s+(.*)/);if(!m||/\\d/.test(m[1])!==ordered)break;items.push('<li>'+inline(m[2])+'</li>');i++;}
      out.push((ordered?'<ol>':'<ul>')+items.join('')+(ordered?'</ol>':'</ul>'));continue;}
    if(!line.trim()){flush();i++;continue;}
    para.push(line);i++;
  }
  flush();return out.join('');
}

// ---- desenho ----
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function speedText(m){
  if(!m.tokens||!m.genSecs)return null;
  return (m.tokens/m.genSecs).toFixed(1);
}
function renderMessage(m,live){
  const box=el('div','msg '+(m.role==='user'?'user':'bot'));
  if(m.role==='user'){
    if(!m.files||!m.files.length){box.append(el('div','body',m.content));return box;}
    const st=el('div','stack'),at=el('div','attached');
    for(const f of m.files){if(f.kind==='image'){const i=new Image();i.src=f.url;i.alt=f.name;at.append(i);}else at.append(chip(f));}
    st.append(at);if(m.content)st.append(el('div','body',m.content));box.append(st);return box;}
  if(m.reasoning&&prefs.showThinking){
    const d=el('details','think');d.open=!!live&&!m.content;
    d.append(el('summary',null,live&&!m.content?'Pensando…':'Raciocínio'),el('div',null,m.reasoning));box.append(d);
  }
  const body=el('div','body'+(live?' caret':''));
  if(m.error){body.append(el('div','error',m.error));}
  else body.innerHTML=markdown(m.content||'');
  box.append(body);
  if(!live&&(m.content||m.tokens)){
    const meta=el('div','meta');
    const s=speedText(m);
    if(s){const sp=el('span','speed',s);sp.append(el('small',null,'tok/s'));meta.append(sp);}
    if(m.tokens)meta.append(el('span',null,m.tokens+' tokens'));
    if(m.totalSecs)meta.append(el('span',null,m.totalSecs.toFixed(1)+' s'));
    if(m.stopped)meta.append(el('span',null,'interrompida'));
    if(m.cut)meta.append(el('span',null,'cortada pelo limite de tokens'));
    const copy=el('button',null,'Copiar resposta');copy.type='button';copy.dataset.copyMessage='';meta.append(copy);
    box.append(meta);
  }else if(live&&m.tokens){
    const meta=el('div','meta');const s=speedText(m);
    if(s){const sp=el('span','speed',s);sp.append(el('small',null,'tok/s'));meta.append(sp);}
    meta.append(el('span',null,m.tokens+' tokens'));box.append(meta);
  }
  return box;
}
function render(){
  const list=$('conversations');list.textContent='';
  for(const c of state.list){
    const li=el('li',c.id===state.current?'current':'');
    const open=el('button','open',c.title||'Conversa sem título');open.type='button';open.title=c.title||'';
    open.onclick=()=>{state.current=c.id;persist();render();closeMenu();$('input').focus();};
    const rm=el('button','remove','✕');rm.type='button';rm.setAttribute('aria-label','Excluir a conversa '+(c.title||''));
    rm.onclick=()=>{if(!confirm('Excluir esta conversa deste navegador?'))return;state.list=state.list.filter(x=>x.id!==c.id);if(state.current===c.id)state.current=state.list[0]?.id||null;persist();render();};
    li.append(open,rm);list.append(li);
  }
  const box=$('messages');box.textContent='';
  const c=current();
  if(!c||!c.messages.length){
    const e=el('div','empty');e.append(el('h1',null,'Converse com o modelo local'),el('p',null,model?'Respostas de '+model+', rodando neste computador.':'O modelo roda neste computador; nada sai da sua rede.'));
    box.append(e);
  }else for(const m of c.messages)box.append(renderMessage(m,false));
}
function scrollDown(force){const log=$('log');if(force||log.scrollHeight-log.scrollTop-log.clientHeight<120)log.scrollTop=log.scrollHeight;}

// ---- envio com streaming (SSE do /v1/chat/completions) ----
async function send(text,files){
  let c=current();
  if(!c){c={id:newId(),title:'',messages:[]};state.list.unshift(c);state.current=c.id;}
  if(!c.title)c.title=(text||files[0].name).replace(/\\s+/g,' ').slice(0,60);
  c.messages.push(files?{role:'user',content:text,files}:{role:'user',content:text});
  const answer={role:'assistant',content:'',reasoning:'',tokens:0};
  persist();render();
  let nodeRef=renderMessage(answer,true);$('messages').append(nodeRef);scrollDown(true);
  const history=[];if(prefs.system.trim())history.push({role:'system',content:prefs.system.trim()});
  for(const m of c.messages)if(!m.error)history.push({role:m.role,content:m.role==='user'?apiContent(m):m.content});
  controller=new AbortController();busy(true);
  const started=performance.now();let first=0,chunks=0,usage=null,finish=null,last=0;
  const paint=()=>{const now=performance.now();if(now-last<60)return;last=now;answer.tokens=usage?.completion_tokens||chunks;
    answer.genSecs=first?(now-first)/1000:0;const fresh=renderMessage(answer,true);nodeRef.replaceWith(fresh);nodeRef=fresh;scrollDown();};
  try{
    const response=await fetch('/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
      body:JSON.stringify({model:model||undefined,messages:history,stream:true,stream_options:{include_usage:true},temperature:Number(prefs.temperature),max_tokens:Number(prefs.maxTokens)||undefined})});
    if(!response.ok){let detail='';try{const j=await response.json();detail=j.error?.message||'';}catch{}
      throw Error(response.status===401||response.status===403?'Acesso negado pelo servidor. Abra de novo pelo link do launcher.':'O servidor respondeu '+response.status+(detail?': '+detail:'.'));}
    setStatus('Respondendo…','busy');
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      let cut;while((cut=buffer.indexOf('\\n'))>=0){
        const line=buffer.slice(0,cut).trim();buffer=buffer.slice(cut+1);
        if(!line.startsWith('data:'))continue;const data=line.slice(5).trim();if(data==='[DONE]')continue;
        let j;try{j=JSON.parse(data);}catch{continue;}
        if(j.usage)usage=j.usage;
        const ch=j.choices&&j.choices[0];if(!ch)continue;
        const d=ch.delta||{};const piece=d.content||'',think=d.reasoning_content||d.reasoning||'';
        if(piece||think){if(!first)first=performance.now();chunks++;answer.content+=piece;answer.reasoning+=think;}
        if(ch.finish_reason)finish=ch.finish_reason;
        paint();
      }
    }
  }catch(e){
    if(e.name==='AbortError')answer.stopped=true;
    else answer.error=answer.content?null:(e.message||'Falha na conexão com o servidor.');
  }finally{
    const end=performance.now();
    answer.tokens=usage?.completion_tokens||chunks;answer.genSecs=first?(end-first)/1000:0;answer.totalSecs=(end-started)/1000;
    answer.cut=finish==='length';
    c.messages.push(answer);persist();
    nodeRef.replaceWith(renderMessage(answer,false));scrollDown();
    controller=null;busy(false);
    setStatus(answer.error?'Erro na última resposta':'Pronto',answer.error?'err':'ok');
  }
}
// ---- anexos: textos e código entram na mensagem; imagens só quando o motor lê imagens ----
const MAX_TEXT=400*1024,MAX_SIDE=1536,MAX_PDF=30*1024*1024,MAX_PDF_TEXT=1000000;
// PDF: o texto é extraído aqui no navegador pelo pdf.js servido pelo launcher; a página de cada trecho vai marcada
async function pdfText(f){
  if(!pdfjs){pdfjs=await import('/_chat/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/_chat/pdf.worker.min.mjs';}
  const task=pdfjs.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,disableFontFace:true,stopAtErrors:false});
  const doc=await task.promise;
  try{const out=[];
    for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const tc=await page.getTextContent();let s='';
      for(const it of tc.items)if('str' in it)s+=it.str+(it.hasEOL?'\\n':'');
      out.push('--- página '+i+' ---\\n'+s.replace(/[ \\t]+\\n/g,'\\n').trim());page.cleanup();}
    return {text:out.join('\\n\\n'),pages:doc.numPages};
  }finally{task.destroy();}
}
// estimativa grosseira (~3,5 caracteres por token) para avisar antes de estourar o contexto do servidor
function tokensOf(s){return Math.ceil((s||'').length/3.5);}
function checkContext(){
  if(!maxContext||!pending.length)return;
  const c=current();let total=tokensOf(input.value)+pending.reduce((n,f)=>n+(f.kind==='text'?tokensOf(f.text):800),0);
  if(c)for(const m of c.messages)total+=tokensOf(typeof m.content==='string'?m.content:'')+(m.files||[]).reduce((n,f)=>n+(f.kind==='text'?tokensOf(f.text):800),0);
  if(total>maxContext*0.9)setStatus('Os anexos somam ~'+total+' tokens e o servidor aceita '+maxContext+'; a resposta pode falhar.','err');
}
const TEXT_EXT=/\\.(txt|md|markdown|rst|py|ipynb|js|mjs|cjs|ts|tsx|jsx|json|jsonl|csv|tsv|log|xml|html?|css|scss|less|ya?ml|toml|ini|cfg|conf|env|sh|bash|zsh|ps1|psm1|bat|cmd|c|h|cc|cpp|hpp|cs|java|kt|kts|go|rs|rb|php|pl|sql|lua|r|swift|dart|scala|vue|svelte|tex|srt|vtt|diff|patch|gradle|properties)$/i;
function fmtSize(n){return n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';}
function isText(f){return (f.type&&(f.type.startsWith('text/')||/json|xml|javascript|yaml|toml|csv|sql|x-sh/.test(f.type)))||TEXT_EXT.test(f.name)||!/\\.[^.]+$/.test(f.name);}
function shrink(f){return new Promise((ok,fail)=>{const r=new FileReader();r.onerror=fail;r.onload=()=>{const img=new Image();img.onerror=fail;
  img.onload=()=>{const k=Math.min(1,MAX_SIDE/Math.max(img.width,img.height));if(k===1&&f.size<1500000){ok(r.result);return;}
    const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);ok(cv.toDataURL('image/jpeg',0.88));};img.src=r.result;};r.readAsDataURL(f);});}
async function addFiles(list){
  for(const f of Array.from(list||[])){
    try{
      if(f.type.startsWith('image/')){
        if(!vision){setStatus('Este modelo não lê imagens; '+f.name+' ficou de fora.','err');continue;}
        pending.push({name:f.name,kind:'image',url:await shrink(f)});
      }else if(f.type==='application/pdf'||/\\.pdf$/i.test(f.name)){
        if(f.size>MAX_PDF){setStatus(f.name+' passa de '+fmtSize(MAX_PDF)+' e ficou de fora.','err');continue;}
        setStatus('Lendo '+f.name+'…','busy');
        const r=await pdfText(f);
        if(!r.text.replace(/--- página \\d+ ---/g,'').trim()){setStatus(f.name+' não tem texto (parece um PDF escaneado, só com imagens).','err');continue;}
        if(r.text.length>MAX_PDF_TEXT){setStatus(f.name+' tem texto demais para uma mensagem ('+r.pages+' páginas).','err');continue;}
        pending.push({name:f.name,kind:'text',text:r.text,size:f.size,pages:r.pages});setStatus('Pronto','ok');}
      else if(isText(f)){
        if(f.size>MAX_TEXT){setStatus(f.name+' passa de '+fmtSize(MAX_TEXT)+' e ficou de fora.','err');continue;}
        const text=await f.text();
        if(text.indexOf('\\u0000')>=0){setStatus(f.name+' não é um arquivo de texto.','err');continue;}
        pending.push({name:f.name,kind:'text',text,size:f.size});
      }else setStatus(f.name+' ficou de fora: anexe textos ou código'+(vision?' ou imagens':'')+'.','err');
    }catch(e){setStatus(e&&e.name==='PasswordException'?f.name+' é protegido por senha.':'Não foi possível ler '+f.name+'.','err');}
  }
  drawPending();checkContext();
}
function chip(f,onRemove){
  const c=el('span','chip');c.title=f.name;
  if(f.kind==='image'){const i=new Image();i.src=f.url;i.alt='';c.append(i);}
  c.append(el('span',null,f.name+(f.pages?' ('+f.pages+(f.pages>1?' páginas, ':' página, ')+'~'+tokensOf(f.text)+' tokens)':f.size?' ('+fmtSize(f.size)+')':'')));
  if(onRemove){const x=el('button',null,'✕');x.type='button';x.setAttribute('aria-label','Tirar '+f.name);x.onclick=onRemove;c.append(x);}
  return c;
}
function drawPending(){const box=$('files');box.textContent='';pending.forEach((f,i)=>box.append(chip(f,()=>{pending.splice(i,1);drawPending();input.focus();})));}
function apiContent(m){
  if(!m.files||!m.files.length)return m.content;
  const tick=String.fromCharCode(96);let text=m.content||'';
  for(const f of m.files)if(f.kind==='text'){let n=3;while(f.text.includes(tick.repeat(n)))n++;const fence=tick.repeat(n);
    text+=(text?'\\n\\n':'')+'Arquivo anexado: '+f.name+'\\n'+fence+'\\n'+f.text+'\\n'+fence;}
  const images=m.files.filter(f=>f.kind==='image');
  if(!images.length)return text;
  return [{type:'text',text:text||'Veja a imagem.'}].concat(images.map(f=>({type:'image_url',image_url:{url:f.url}})));
}
function busy(on){const b=$('send');b.textContent=on?'Parar':'Enviar';b.className=on?'stop':'primary';$('new').disabled=on;}

// ---- eventos ----
const input=$('input');
function grow(){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,window.innerHeight*0.4)+'px';}
input.addEventListener('input',grow);
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('composer').requestSubmit();}});
$('composer').addEventListener('submit',e=>{e.preventDefault();
  if(controller){controller.abort();return;}
  const text=input.value.trim();if(!text&&!pending.length)return;
  const files=pending.length?pending:undefined;pending=[];drawPending();input.value='';grow();send(text,files);});
$('attach').onclick=()=>$('file').click();
$('file').onchange=()=>{addFiles($('file').files);$('file').value='';};
input.addEventListener('paste',e=>{const fs=e.clipboardData&&e.clipboardData.files;if(fs&&fs.length){e.preventDefault();addFiles(fs);}});
const hasFiles=e=>!!e.dataTransfer&&Array.from(e.dataTransfer.types||[]).includes('Files');let dragDepth=0;
document.addEventListener('dragenter',e=>{if(hasFiles(e)){dragDepth++;document.body.classList.add('dragging');}});
document.addEventListener('dragleave',e=>{if(hasFiles(e)&&dragDepth&&--dragDepth===0)document.body.classList.remove('dragging');});
document.addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault();});
document.addEventListener('drop',e=>{dragDepth=0;document.body.classList.remove('dragging');if(hasFiles(e)){e.preventDefault();addFiles(e.dataTransfer.files);}});
$('new').onclick=()=>{state.current=null;persist();render();closeMenu();input.focus();};
$('messages').addEventListener('click',async e=>{
  const t=e.target;if(!(t instanceof HTMLElement))return;
  let text=null;
  if(t.hasAttribute('data-copy'))text=t.parentElement.querySelector('code').textContent;
  else if(t.hasAttribute('data-copy-message')){const body=t.closest('.msg').querySelector('.body');text=body.innerText;}
  if(text==null)return;
  try{await navigator.clipboard.writeText(text);t.textContent='Copiado';}catch{t.textContent='Copie manualmente';}
  setTimeout(()=>{t.textContent=t.hasAttribute('data-copy')?'Copiar':'Copiar resposta';},1500);
});
function closeMenu(){document.body.classList.remove('menu-open');$('menu').setAttribute('aria-expanded','false');}
$('menu').onclick=()=>{const open=document.body.classList.toggle('menu-open');$('menu').setAttribute('aria-expanded',String(open));};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
$('settings').onclick=()=>{$('system').value=prefs.system;$('temperature').value=prefs.temperature;$('max-tokens').value=prefs.maxTokens;$('show-thinking').checked=prefs.showThinking;$('options').showModal();};
$('options').addEventListener('close',()=>{if($('options').returnValue!=='save')return;
  const t=Number($('temperature').value),m=Number($('max-tokens').value);
  prefs={system:$('system').value,temperature:Number.isFinite(t)?Math.min(2,Math.max(0,t)):0.7,maxTokens:Number.isFinite(m)&&m>=16?Math.round(m):4096,showThinking:$('show-thinking').checked};
  try{localStorage.setItem(PREFS,JSON.stringify(prefs));}catch{}render();});
// o monitor abre dentro da página (a conversa continua, inclusive uma resposta em andamento) e o mesmo botão volta
if(CONFIG.monitor){const b=$('monitor'),frame=$('monitor-frame'),label='Monitor do '+CONFIG.engine;b.textContent=label;b.hidden=false;
  b.onclick=()=>{const open=!document.body.classList.contains('monitor');
    if(open&&!frame.getAttribute('src'))frame.src=CONFIG.monitor;
    document.body.classList.toggle('monitor',open);frame.hidden=!open;b.setAttribute('aria-pressed',String(open));
    b.textContent=open?'Voltar à conversa':label;if(!open)$('input').focus();};}

// ---- modelo carregado ----
async function probe(){
  try{
    const r=await fetch('/v1/models');if(!r.ok)throw Error(String(r.status));
    const j=await r.json();const id=j.data&&j.data[0]&&j.data[0].id;if(id&&!model)model=id;
    $('model').textContent=model||'Modelo local';setStatus('Pronto','ok');
    try{const h=await fetch('/health');if(h.ok){const j=await h.json();vision=!!j.images;maxContext=Number(j.max_context)||0;}}catch{}
    $('attach').title=vision?'Anexar textos, código, PDF ou imagens':'Anexar textos, código ou PDF';
  }catch{$('model').textContent=model||'Modelo local';setStatus('Servidor sem resposta. Confira se ele continua rodando no launcher.','err');}
  render();
}
render();probe();input.focus();
</script>
</body>
</html>`;
}

module.exports={chatPage,chatPageHeaders,MONITOR_PATH,jsonForScript};
