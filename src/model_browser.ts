'use strict';
// Navegador do modelo: uma janela do launcher, visível, que o modelo da página de conversa controla por ferramentas
// (abrir, ler, clicar, digitar, rolar, voltar). O site roda num perfil separado ('navegador-modelo', sem persistência),
// com todo o tráfego passando pelo proxy de filtragem (só internet pública). Uma ação de cada vez; o botão Parar da
// janela interrompe na hora. No modo Aprovar, ações finais (envio de formulário, comprar, excluir...) pedem aprovação.
const path = require('node:path');
const {BrowserWindow,WebContentsView,session,app,ipcMain}=require('electron');
const core = require('./model_browser_core');
const page = require('./model_browser_page');
const {createFilterProxy,BLOCKED} = require('./filter_proxy');
const webTools = require('./web_tools');

const PARTITION='navegador-modelo';
const WORLD=1009;
const BAR_HEIGHT=44;
const SETTLE_MAX_MS=8000,SETTLE_QUIET_MS=600,SCRIPT_TIMEOUT_MS=5000;
const TOOLS=new Set(['browser_open','browser_read','browser_click','browser_type','browser_scroll','browser_back']);

const fail=(message: string,status?: number,extra: any={})=>Object.assign(Error(message),status?{status}:{},extra);
const sleep=(ms: number)=>new Promise(r=>setTimeout(r,ms));
const shortUrl=(u: string)=>{try{const x=new URL(u);return (x.host+x.pathname+x.search).replace(/\/$/,'').slice(0,90);}catch{return String(u).slice(0,90);}};
const clampMax=(m: any)=>Math.max(1000,Math.min(12000,Math.floor(Number(m)||12000)));
const quoteShort=(s: string,n=40)=>{const t=String(s).replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1)+'…':t;};
const KIND_LABEL: Record<string,string>={link:'link',botao:'botão',campo:'campo',senha:'campo de senha',arquivo:'campo de arquivo',caixa:'caixa',opcao:'opção',lista:'lista',texto:'texto editável'};

function createModelBrowser(getConfig: ()=>any) {
  const approvals=core.createApprovals();
  const stopState=core.createStopState();
  let ses: any=null,proxy: any=null,proxyReady: Promise<any>|null=null;
  let win: any=null,bar: any=null,site: any=null;
  let generation=0;let lastSnapshot: Map<number,{kind: string; label: string}>=new Map();let snapOwner='';
  let queue: Promise<any>=Promise.resolve();
  let current: {abort: (e: any)=>void}|null=null;
  let busy=false,stoppedFlag=false,lastBlocked='',mainFrameError: any=null,hung=false,navSeq=0;
  const cfg=()=>core.normalizeBrowserConfig(getConfig());

  ipcMain.on('navegador-modelo-parar',(e: any)=>{if(bar&&e.sender===bar.webContents)stop();});
  app.on('login',(event: any,_wc: any,_details: any,authInfo: any,callback: any)=>{
    if(proxy&&authInfo&&authInfo.isProxy&&authInfo.host==='127.0.0.1'&&Number(authInfo.port)===proxy.port){event.preventDefault();callback(proxy.user,proxy.secret);}
  });

  async function ensureSession() {
    if(ses&&proxy)return ses;
    if(!proxyReady)proxyReady=createFilterProxy({onBlock:(host: string)=>{lastBlocked=host;}});
    proxy=await proxyReady;
    ses=session.fromPartition(PARTITION);
    await ses.setProxy({proxyRules:'127.0.0.1:'+proxy.port,proxyBypassRules:'<-loopback>'});
    ses.webRequest.onBeforeRequest((details: any,cb: any)=>{
      const scheme=String(details.url).split(':')[0].toLowerCase();
      cb({cancel:!['http','https','ws','wss','data','blob'].includes(scheme)});
    });
    ses.on('will-download',(e: any)=>e.preventDefault());
    ses.setPermissionRequestHandler((_wc: any,_p: any,cb: any)=>cb(false));
    ses.setPermissionCheckHandler(()=>false);
    return ses;
  }

  function sendState() {
    if(!bar||bar.webContents.isDestroyed())return;
    bar.webContents.send('navegador-modelo-estado',{url:site&&!site.webContents.isDestroyed()?site.webContents.getURL():'',ocupado:busy,parado:stoppedFlag});
  }
  function layout() {
    if(!win||win.isDestroyed())return;
    const [w,h]=win.getContentSize();
    bar.setBounds({x:0,y:0,width:w,height:BAR_HEIGHT});
    site.setBounds({x:0,y:BAR_HEIGHT,width:w,height:Math.max(0,h-BAR_HEIGHT)});
  }
  async function ensureWindow(show: 'inactive'|'focus'='inactive') {
    await ensureSession();
    if(win&&!win.isDestroyed()){
      if(show==='focus'){win.show();win.focus();}else if(!win.isVisible())win.showInactive();
      return;
    }
    win=new BrowserWindow({width:1200,height:860,minWidth:640,minHeight:420,title:'Navegador do modelo',show:false,autoHideMenuBar:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
    bar=new WebContentsView({webPreferences:{preload:path.join(__dirname,'model_browser_bar_preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    site=new WebContentsView({webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
    win.contentView.addChildView(bar);win.contentView.addChildView(site);
    layout();win.on('resize',layout);
    bar.webContents.on('will-navigate',(e: any)=>e.preventDefault());
    bar.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    bar.webContents.on('did-finish-load',sendState);
    await bar.webContents.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(page.BAR_HTML()));
    const wc=site.webContents;
    // WebRTC só por proxy: sem UDP direto, a página não descobre os endereços da máquina nem fala com a rede local.
    wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    wc.setWindowOpenHandler(({url}: any)=>{if(/^https?:/i.test(url))wc.loadURL(url).catch(()=>{});return {action:'deny'};});
    for(const ev of ['did-start-navigation','did-navigate','did-fail-load','did-stop-loading','did-start-loading'])wc.on(ev,(...a: any[])=>{if(ev!=='did-start-navigation'||a[0]?.isMainFrame!==false)navSeq++;});
    wc.on('did-fail-load',(_e: any,code: number,description: string,url: string,isMainFrame: boolean)=>{if(isMainFrame&&code!==-3)mainFrameError={code,description,url};});
    for(const ev of ['did-navigate','did-navigate-in-page','page-title-updated'])wc.on(ev,()=>{sendState();if(win&&!win.isDestroyed())win.setTitle('Navegador do modelo — '+(wc.getTitle()||shortUrl(wc.getURL())));});
    win.on('closed',()=>{
      const c=current;win=null;bar=null;site=null;lastSnapshot=new Map();hung=false;
      if(c)c.abort(fail('A janela do navegador do modelo foi fechada. Na próxima ação ela abre de novo.'));
    });
    if(show==='focus')win.show();else win.showInactive();
  }

  const HUNG='A página parou de responder (um script dela travou) e foi fechada. Use browser_open para abrir de novo.';
  // Script da página com tempo-limite: uma página travada não pode prender a fila. Um script pedido no meio de uma
  // navegação só responde quando a página nova entra, então estourar o tempo só conta como travamento se nada
  // navegou nem carregou no período; aí o processo da página é derrubado e a próxima navegação cria outro.
  const run=(code: string)=>{
    const wc=site.webContents;
    if(hung)return Promise.reject(fail(HUNG));
    const seq=navSeq;
    return core.withTimeout(wc.executeJavaScriptInIsolatedWorld(WORLD,[{code}]),SCRIPT_TIMEOUT_MS,()=>{
      if(navSeq!==seq||wc.isLoading()||wc.isWaitingForResponse())return fail('A página ainda está carregando. Use browser_read em seguida.');
      hung=true;try{wc.forcefullyCrashRenderer();}catch{}
      return fail(HUNG);
    });
  };
  const STOPPED='O usuário interrompeu o navegador do modelo. Não tente de novo; responda com o que já tem.';
  const guard=(signal: AbortSignal)=>{if(signal.aborted)throw fail(STOPPED,409);};

  async function settle(signal: AbortSignal) {
    const wc=site.webContents;const start=Date.now();let last=-1,lastChange=Date.now();
    while(Date.now()-start<SETTLE_MAX_MS){
      if(signal.aborted)return;
      await sleep(150);
      if(!site||wc.isDestroyed())return;
      if(wc.isLoading()){lastChange=Date.now();continue;}
      let n=-2;try{n=await run(page.MUTATIONS_SCRIPT());}catch{n=-2;}
      if(n!==last){last=n;lastChange=Date.now();continue;}
      if(Date.now()-lastChange>=SETTLE_QUIET_MS)return;
    }
  }

  // A numeração é da conversa que leu a página por último: outra conversa precisa ler de novo antes de clicar.
  async function snapshot(max: any,conversa: string) {
    const wc=site.webContents;
    if(!wc.getURL()||wc.getURL()==='about:blank')return {text:'Nenhuma página aberta ainda. Use browser_open com um endereço.',truncated:false};
    const gen=++generation;
    let data: any;
    try{data=await run(page.COLLECT_SCRIPT(gen));}catch{throw fail(hung?HUNG:'Não foi possível ler a página agora (ela ainda está carregando ou mudou). Tente browser_read.');}
    lastSnapshot=new Map();snapOwner=conversa;
    for(const it of data.items||[])if(it.el)lastSnapshot.set(it.el.ref,{kind:it.el.kind,label:it.el.label});
    return core.formatSnapshot({title:data.title,url:data.url},data.items||[],clampMax(max));
  }

  function describeRef(ref: number) {
    const s=lastSnapshot.get(ref);
    return '['+ref+'] '+(s?(KIND_LABEL[s.kind]||s.kind)+(s.label?' '+quoteShort(s.label,50):''):'elemento');
  }

  async function locate(ref: number,conversa: string) {
    if(snapOwner!==conversa)throw fail('A página foi lida por outra conversa depois da sua leitura, e os números mudaram. Use browser_read antes de clicar ou digitar.');
    const t=await run(page.TARGET_SCRIPT(generation,ref));
    if(!t||t.missing)throw fail('O elemento ['+ref+'] não existe mais (a página mudou). Use browser_read para ver os números atuais.');
    await sleep(120);
    const again=await run(page.TARGET_SCRIPT(generation,ref));
    const r=again&&!again.missing?again:t;
    if(r.covered)throw fail('O elemento ['+ref+'] está coberto por outra coisa na página (um aviso, janela ou camada). Não cliquei. Feche o aviso ou use browser_read para ver a página de novo.');
    return r;
  }

  // A descrição e a chave vêm do elemento que vai receber a ação agora: a aprovação não vale se a página trocar o alvo.
  function needsApproval(input: any,mode: string,descriptor: any,ref: number,acao: (alvo: string)=>string) {
    if(mode!=='aprovar'||!core.isFinalAction(descriptor))return;
    const url=site.webContents.getURL();
    const key=url+'|'+JSON.stringify([descriptor.tag,descriptor.type,descriptor.text,descriptor.ariaLabel,descriptor.value]);
    const st=input.aprovado?approvals.check(input.aprovado,input.conversa,input.tool,ref,key):'invalida';
    if(st==='ok')return;
    let host='';try{host=new URL(url).host;}catch{}
    const p: any=approvals.request(input.conversa,input.tool,ref,acao(core.describeTarget(ref,descriptor))+(host?' em '+host:''),key);
    if(st==='expirada')p.aviso='A aprovação anterior venceu (vale 5 minutos). Aprove de novo se ainda quiser.';
    throw fail('Esta ação precisa da aprovação do usuário: '+p.descricao+'.',428,{aprovacao:p});
  }

  async function mouseClick(x: number,y: number) {
    const wc=site.webContents;const X=Math.round(x),Y=Math.round(y);
    wc.sendInputEvent({type:'mouseMove',x:X,y:Y});
    wc.sendInputEvent({type:'mouseDown',x:X,y:Y,button:'left',clickCount:1});
    wc.sendInputEvent({type:'mouseUp',x:X,y:Y,button:'left',clickCount:1});
  }

  async function perform(input: any,mode: string,signal: AbortSignal): Promise<{text: string; step: string}> {
    lastBlocked='';mainFrameError=null;
    const r=await performTool(input,mode,signal);
    if(mainFrameError&&lastBlocked)r.text='Aviso: a página tentou ir para um endereço fora da internet pública ('+lastBlocked+') e o navegador bloqueou.\n'+r.text;
    return r;
  }
  async function performTool(input: any,mode: string,signal: AbortSignal): Promise<{text: string; step: string}> {
    const wc=site.webContents;const args=input.args||{};
    switch(input.tool){
      case 'browser_open':{
        let url: URL;try{url=new URL(String(args.url||'').trim());}catch{throw fail('Endereço inválido. Use um endereço completo, como https://exemplo.com.');}
        if(url.protocol!=='http:'&&url.protocol!=='https:')throw fail('Só endereços http e https.');
        if(url.username||url.password)throw fail('Endereços com usuário e senha não são abertos.');
        const host=url.hostname.replace(/^\[|\]$/g,'');
        if((require('node:net').isIP(host)&&!webTools.isPublicAddress(host))||host==='localhost'||host.endsWith('.localhost'))throw fail(BLOCKED);
        const wasCrashed=hung||wc.isCrashed();hung=false;
        if(wasCrashed){
          // Depois de uma página travada o processo dela foi derrubado e o primeiro carregamento falha na hora
          // (ERR_FAILED): tenta uma segunda vez, já com um processo novo.
          const ok=await core.withTimeout(wc.loadURL(url.href).then(()=>true,()=>false),SETTLE_MAX_MS,()=>Error('lento')).catch(()=>true);
          if(!ok){mainFrameError=null;wc.loadURL(url.href).catch(()=>{});}
        }else wc.loadURL(url.href).catch(()=>{});
        await settle(signal);
        if(mainFrameError){
          if(lastBlocked)throw fail(BLOCKED+' (bloqueado: '+lastBlocked+')');
          throw fail('Não foi possível abrir '+shortUrl(url.href)+' ('+String(mainFrameError.description||mainFrameError.code).slice(0,60)+').');
        }
        return {text:(await snapshot(input.max,input.conversa)).text,step:'Abriu '+shortUrl(wc.getURL()||url.href)};
      }
      case 'browser_read':return {text:(await snapshot(input.max,input.conversa)).text,step:'Leu a página'};
      case 'browser_click':{
        const ref=core.parseRef(args.ref);if(ref===null)throw fail('Informe o número do elemento, como em [12].');
        const t=await locate(ref,input.conversa);
        if(t.blocked==='arquivo')throw fail('O modelo não envia arquivos. Peça ao usuário para fazer isso na janela do navegador.');
        const label=describeRef(ref);
        needsApproval(input,mode,t.descriptor,ref,alvo=>'clicar em '+alvo);
        guard(signal);
        await mouseClick(t.x,t.y);
        await settle(signal);
        return {text:(await snapshot(input.max,input.conversa)).text,step:'Clicou em '+label};
      }
      case 'browser_type':{
        const ref=core.parseRef(args.ref);if(ref===null)throw fail('Informe o número do campo, como em [13].');
        const text=typeof args.text==='string'?args.text.slice(0,2000):'';
        const t=await locate(ref,input.conversa);
        if(t.blocked==='senha')throw fail('O modelo não digita em campos de senha. Peça ao usuário para preencher na janela do navegador.');
        if(t.blocked==='arquivo')throw fail('O modelo não envia arquivos.');
        const label=describeRef(ref);
        if(t.isSelect){
          guard(signal);
          const r=await run(page.SELECT_SCRIPT(generation,ref,text));
          if(r&&r.missing)throw fail('O elemento ['+ref+'] não existe mais. Use browser_read.');
          if(!r||!r.chosen)throw fail('Nenhuma opção de '+label+' corresponde a "'+quoteShort(text)+'". Opções: '+((r&&r.options)||[]).join('; ').slice(0,600));
          await settle(signal);
          return {text:(await snapshot(input.max,input.conversa)).text,step:'Escolheu "'+quoteShort(r.chosen)+'" em '+label};
        }
        if(!t.editable)throw fail(label+' não é um campo de texto. Use browser_click.');
        const enter=args.enter===true;
        if(enter)needsApproval(input,mode,core.enterDescriptor(t.descriptor),ref,alvo=>'digitar "'+quoteShort(text)+'" em '+alvo+' e enviar');
        guard(signal);
        await mouseClick(t.x,t.y);
        await run(page.FOCUS_SCRIPT(generation,ref));
        guard(signal);
        if(text)await wc.insertText(text);
        else wc.sendInputEvent({type:'keyDown',keyCode:'Delete'});
        if(enter){guard(signal);wc.sendInputEvent({type:'keyDown',keyCode:'Return'});wc.sendInputEvent({type:'char',keyCode:'\r'});wc.sendInputEvent({type:'keyUp',keyCode:'Return'});}
        await settle(signal);
        return {text:(await snapshot(input.max,input.conversa)).text,step:'Digitou "'+quoteShort(text)+'" em '+label+(enter?' e enviou':'')};
      }
      case 'browser_scroll':{
        const down=args.direction!=='up';
        await run(page.SCROLL_SCRIPT(down));
        await settle(signal);
        return {text:(await snapshot(input.max,input.conversa)).text,step:down?'Rolou para baixo':'Rolou para cima'};
      }
      case 'browser_back':{
        const h=wc.navigationHistory;
        if(!h||!h.canGoBack())throw fail('Não há página anterior neste navegador.');
        const wasCrashed=hung||wc.isCrashed();hung=false;h.goBack();
        if(wasCrashed)await sleep(1500);
        await settle(signal);
        return {text:(await snapshot(input.max,input.conversa)).text,step:'Voltou'};
      }
    }
    throw fail('Ferramenta desconhecida.');
  }

  async function runOne(input: any,signal: AbortSignal) {
    if(stopState.isStopped(input.conversa))throw fail('O usuário interrompeu o navegador do modelo. Não tente de novo; responda com o que já tem.',409);
    if(signal.aborted)throw fail('Pedido cancelado.');
    const c=cfg();
    const mode=input.modo==='automatico'||input.modo==='aprovar'?input.modo:c.mode;
    await ensureWindow('inactive');
    const ac=new AbortController();
    const abortFromClient=()=>ac.abort();signal.addEventListener('abort',abortFromClient);
    let rejectNow: (e: any)=>void=()=>{};
    const interrupted=new Promise<never>((_r,rej)=>{rejectNow=rej;});
    current={abort:(e: any)=>{ac.abort();rejectNow(e);}};
    busy=true;stoppedFlag=false;sendState();
    try{return await Promise.race([perform(input,mode,ac.signal),interrupted]);}
    finally{current=null;busy=false;signal.removeEventListener('abort',abortFromClient);sendState();}
  }

  function act(input: any,origem: 'local'|'rede',signal: AbortSignal): Promise<{text: string; step: string}> {
    const c=cfg();
    if(!c.enabled)return Promise.reject(fail('O navegador do modelo está desligado em Configurações do launcher.',403));
    if(origem==='rede'&&!c.network)return Promise.reject(fail('O navegador do modelo não está liberado para a página aberta pela rede.',403));
    // Recomeço pedido pela página quando o usuário manda uma mensagem: Parar vale até ali.
    if(input.tool==='reset'){stopState.reset(input.conversa);return Promise.resolve({text:'',step:''});}
    if(!TOOLS.has(input.tool))return Promise.reject(fail('Ferramenta desconhecida: '+String(input.tool).slice(0,40)+'.'));
    if(input.reset)stopState.reset(input.conversa);
    if(stopState.isStopped(input.conversa))return Promise.reject(fail('O usuário interrompeu o navegador do modelo. Não tente de novo; responda com o que já tem.',409));
    const job=queue.then(()=>runOne(input,signal));
    queue=job.catch(()=>{});
    return job;
  }

  function stop() {
    stopState.stop();approvals.clear();stoppedFlag=true;
    try{site?.webContents.stop();}catch{}
    current?.abort(fail(STOPPED,409));
    sendState();
  }

  return {
    config(origem: 'local'|'rede'){const c=cfg();return {enabled:c.enabled,defaultOn:c.defaultOn,mode:c.mode,allowed:c.enabled&&(origem==='local'||c.network)};},
    act,stop,
    async open(){await ensureWindow('focus');},
    async clearData(){const s=ses||session.fromPartition(PARTITION);await s.clearStorageData();await s.clearCache();await s.clearAuthCache();},
    close(){try{if(win&&!win.isDestroyed())win.destroy();}catch{}try{proxy?.close();}catch{}proxy=null;proxyReady=null;ses=null;}
  };
}

module.exports={createModelBrowser,PARTITION};
