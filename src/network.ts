'use strict';
const os=require('node:os');
const fs=require('node:fs');
const crypto=require('node:crypto');
const http=require('node:http');
const net=require('node:net');

function scopeOf(address) {
  if(address==='127.0.0.1') return 'Local';
  if(net.isIP(address)!==4) return null;
  const [a,b]=address.split('.').map(Number);
  if(a===100&&b>=64&&b<=127) return 'Tailscale';
  if(a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168)) return 'LAN';
  return null;
}
function accessOptions() {
  const list=[{name:'Somente este computador (127.0.0.1)',host:'127.0.0.1',scope:'Local'}];
  const seen=new Set(['127.0.0.1']);
  for(const [nic,addresses] of Object.entries(os.networkInterfaces()) as [string, import('node:os').NetworkInterfaceInfo[] | undefined][]) for(const info of addresses||[]) {
    if(info.internal||seen.has(info.address)) continue;
    const scope=scopeOf(info.address);if(!scope)continue;seen.add(info.address);
    list.push({name:`${scope==='LAN'?'Rede interna':'Tailscale'} — ${nic} (${info.address})`,host:info.address,scope});
  }
  return list;
}
// Primeiro endereço pedido que existe nesta máquina agora. missing: o preferido, quando ele está fora do ar.
function pickHost(options: {host: string}[],wanted: any[]): {host: string; missing: string} {
  const list=wanted.filter(host=>typeof host==='string'&&host) as string[];
  const host=list.find(item=>options.some(option=>option.host===item))||'127.0.0.1';
  return {host,missing:list.length&&list[0]!==host?list[0]:''};
}
function validateParallel(value) {const n=Number(value);if(!Number.isInteger(n)||n<1||n>8)throw Error('Sessões simultâneas: escolha de 1 a 8.');return n;}
function ensureKey(file) {
  if(fs.existsSync(file)){const key=fs.readFileSync(file,'utf8').trim();if(!/^[A-Za-z0-9_-]{32,128}$/.test(key))throw Error('Chave de API inválida. Gere uma nova chave.');return key;}
  return rotateKey(file);
}
function rotateKey(file) {const key=crypto.randomBytes(32).toString('base64url');fs.mkdirSync(require('node:path').dirname(file),{recursive:true});fs.writeFileSync(file,key+'\n',{mode:0o600});return key;}
function allowLocalRequest(request,port,sessionToken=null) {
  const host=request.headers.host;
  if(host!==`127.0.0.1:${port}`)return false;
  if(request.headers.origin&&request.headers.origin!==`http://127.0.0.1:${port}`)return false;
  if(request.headers['sec-fetch-site']==='cross-site')return false;
  if(sessionToken){
    let tokenQuery=null;
    try{tokenQuery=new URL(request.url||'/',`http://127.0.0.1:${port}`).searchParams.get('token');}catch{}
    const cookieHeader=request.headers.cookie||'';
    const hasCookie=cookieHeader.split(';').some(c=>c.trim()===`llama_token=${sessionToken}`);
    const authHeader=request.headers.authorization||'';
    const hasAuth=authHeader===`Bearer ${sessionToken}`;
    if(tokenQuery!==sessionToken&&!hasCookie&&!hasAuth) return false;
  }
  return true;
}
function upstreamRequestDetails(request,localPort,authority,key) {
  const url=new URL(request.url||'/',`http://127.0.0.1:${localPort}`);
  url.searchParams.delete('token');
  const headers={...request.headers,host:authority};
  // Com chave, o proxy a injeta; sem chave (servidor só em 127.0.0.1), não repassa o token de sessão do navegador.
  if(key)headers.authorization=`Bearer ${key}`;else delete headers.authorization;
  // O proxy já conferiu a origem (allowLocalRequest/trusted): para o motor, o pedido vem da própria página dele.
  if(headers.origin)headers.origin=`http://${authority}`;
  delete headers.connection;
  delete headers.referer;
  if(typeof headers.cookie==='string') {
    const cookies=headers.cookie.split(';').map(cookie=>cookie.trim()).filter(cookie=>cookie&&!cookie.startsWith('llama_token='));
    if(cookies.length) headers.cookie=cookies.join('; ');
    else delete headers.cookie;
  }
  return {path:url.pathname+url.search,headers};
}
// chatPage: o motor não tem página de conversa (Strata); a raiz mostra a do launcher e o monitor do motor vai para /monitor.
function createProxy(targetHost,targetPort,key,localPort,sessionToken=null,options: {chatPage?: {model?: string|null; engine?: string; web?: any; browser?: any; folders?: any; [k: string]: any}|null; mcp?: any; relay?: any}={}) {
  const scope=scopeOf(targetHost);
  if(key?!['LAN','Tailscale'].includes(scope):scope!=='Local')throw Error('Destino remoto inválido.');
  const authority=`${targetHost}:${targetPort}`;
  // Revezamento: o destino muda com a vez; sem ninguém carregado, só as rotas da página respondem.
  const relay=options.relay||null;
  const proxy=http.createServer((req,res)=>{
    const to=relay?relay.target():{host:targetHost,port:targetPort,key};
    if(!allowLocalRequest(req,localPort,sessionToken)){
      res.writeHead(403,{'content-type':'text/plain; charset=utf-8'});
      res.end('Acesso negado: chave ou token de sessão local ausente ou inválido.');
      return;
    }
    let setCookieHeader=null;
    if(sessionToken){
      try{
        if(new URL(req.url||'/',`http://127.0.0.1:${localPort}`).searchParams.get('token')===sessionToken){
          setCookieHeader=`llama_token=${sessionToken}; Path=/; HttpOnly; SameSite=Strict`;
        }
      }catch{}
    }
    let path,headers;
    try{
      ({path,headers}=upstreamRequestDetails(req,localPort,relay&&to?`${to.host}:${to.port}`:authority,to?to.key:null));
    }catch{
      res.writeHead(400,{'content-type':'text/plain; charset=utf-8','connection':'close'});
      res.end('Pedido inválido.');
      return;
    }
    if(options.mcp&&handleLauncherMcp(req,res,path,options.mcp,'local',`http://127.0.0.1:${localPort}/_launcher/mcp`,{host:targetHost,port:targetPort,headers}))return;
    if(relay){
      if(handleRelay(req,res,path,relay))return;
      if(modelAdminGuard(req.method,path)){jsonReply(res,403,{error:{type:'permission_error',message:MODEL_ADMIN}});return;}
    }
    if(options.chatPage){
      if(!relay&&req.method==='GET'&&String(path).split('?')[0]==='/_chat/model'){handleChatModel(res,options.chatPage,{host:targetHost,port:targetPort,headers});return;}
      const web=chatWebRoute(req.method,path);
      if(web){handleChatWeb(req,res,web,options.chatPage.web);return;}
      const browserRoute=chatBrowserRoute(req.method,path);
      if(browserRoute){handleChatBrowser(req,res,browserRoute,options.chatPage.browser,'local');return;}
      const foldersRoute=chatFoldersRoute(req.method,path);
      if(foldersRoute){handleChatFolders(req,res,foldersRoute,options.chatPage.folders,'local');return;}
      const guard=chatEngineGuard(req.method,path);
      if(guard){handleChatEngineGuard(res,guard);return;}
      const page=chatRoute(req.method,path);
      if(page==='chat'){sendChatPage(res,options.chatPage,setCookieHeader);return;}
      if(page==='asset'){sendChatAsset(res,path,req.method);return;}
      if(page==='monitor')path=options.chatPage.monitorPath||'/';
    }
    if(!to){req.resume();jsonReply(res,409,{error:{message:'Nenhum modelo carregado no revezamento. Escolha quem fica na vez.'}});return;}
    if(relay&&req.method==='POST'){relay.track(1);res.once('close',()=>relay.track(-1));}
    const upstream=http.request({hostname:to.host,port:to.port,method:req.method,path,headers},incoming=>{
      const outgoing={...incoming.headers};delete outgoing['access-control-allow-origin'];delete outgoing['access-control-allow-credentials'];
      if(setCookieHeader) outgoing['set-cookie']=setCookieHeader;
      res.writeHead(incoming.statusCode||502,outgoing);incoming.pipe(res);
    });
    upstream.on('error',()=>{if(relay&&!res.headersSent){jsonReply(res,502,{error:{message:'O modelo parou de responder.'}});return;}if(!res.headersSent)res.writeHead(502);res.end();});req.on('aborted',()=>upstream.destroy());if(relay)res.on('close',()=>upstream.destroy());req.pipe(upstream);
  });
  proxy.on('upgrade',(req,client,head)=>{
    if(relay||!allowLocalRequest(req,localPort,sessionToken)){client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
    let path,headers;
    try{
      ({path,headers}=upstreamRequestDetails(req,localPort,authority,key));
    }catch{
      client.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      return;
    }
    const upstream=net.connect(targetPort,targetHost,()=>{
      upstream.write(`${req.method} ${path} HTTP/1.1\r\n`);
      for(const [name,value] of Object.entries(headers))if(!['host','authorization','connection'].includes(name))upstream.write(`${name}: ${value}\r\n`);
      upstream.write(`Host: ${authority}\r\n${key?`Authorization: Bearer ${key}\r\n`:''}Connection: Upgrade\r\n\r\n`);
      if(head.length)upstream.write(head);client.pipe(upstream).pipe(client);
    });
    upstream.on('error',()=>client.destroy());client.on('error',()=>upstream.destroy());
  });
  proxy.on('clientError',(_e,socket)=>socket.destroy());
  return new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(localPort,'127.0.0.1',()=>resolve(proxy));});
}
// Rota da página de conversa: 'chat' na raiz, 'monitor' para a página do motor, null para o resto (API, arquivos).
// Arquivos que a página de conversa carrega do próprio launcher (lista fechada: nada de caminho vindo do pedido).
const CHAT_ASSETS: Record<string,string>={'/_chat/pdf.min.mjs':'pdf.min.mjs','/_chat/pdf.worker.min.mjs':'pdf.worker.min.mjs'};
function sendChatAsset(res,path,method='GET') {
  const name=CHAT_ASSETS[String(path||'').split('?')[0]];
  let body=null;
  try{if(name)body=fs.readFileSync(require('node:path').join(__dirname,'vendor','pdfjs',name));}catch{}
  if(!body){res.writeHead(404,{'content-type':'text/plain; charset=utf-8'});res.end('Arquivo não encontrado.');return;}
  res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','content-length':String(body.length),'cache-control':'private, max-age=86400','x-content-type-options':'nosniff'});
  res.end(method==='HEAD'?undefined:body);
}
function chatRoute(method,path) {
  if(method!=='GET'&&method!=='HEAD')return null;
  const pathname=String(path||'/').split('?')[0];
  if(pathname==='/'||pathname==='/index.html')return 'chat';
  if(pathname==='/monitor'||pathname==='/monitor/')return 'monitor';
  if(Object.prototype.hasOwnProperty.call(CHAT_ASSETS,pathname))return 'asset';
  return null;
}
// Pesquisa na web da página de conversa: o launcher busca e lê páginas pelo modelo (web_tools.ts).
// config é GET; search e read são POST com JSON (de outra origem o navegador exige preflight, que o proxy não atende).
const CHAT_WEB: Record<string,string>={'/_chat/web/config':'config','/_chat/web/search':'search','/_chat/web/read':'read'};
function chatWebRoute(method,path) {
  const route=CHAT_WEB[String(path||'').split('?')[0]];
  if(!route)return null;
  if(route==='config'?method!=='GET':method!=='POST')return null;
  return route;
}
function jsonReply(res,status,body) {
  if(res.headersSent)return;
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(body));
}
// Lê um corpo JSON de até maxBytes (4 KB por padrão); responde 415/413/400 sozinho e entrega o objeto e um sinal que cancela se o cliente sair.
function readJsonBody(req,res,done: (input: any,signal: AbortSignal)=>void,maxBytes=4096) {
  if(!String(req.headers['content-type']||'').startsWith('application/json')){jsonReply(res,415,{error:'Envie JSON.'});return;}
  // Junta os pedaços em bytes e decodifica uma vez: um caractere acentuado pode vir partido entre dois pedaços.
  const chunks: Buffer[]=[];let size=0,tooLarge=false;
  const abort=new AbortController();
  res.on('close',()=>{if(!res.writableFinished)abort.abort();});
  req.on('data',chunk=>{if(tooLarge)return;chunks.push(chunk);size+=chunk.length;if(size>maxBytes){tooLarge=true;jsonReply(res,413,{error:'Pedido grande demais.'});}});
  req.on('end',()=>{
    if(tooLarge)return;
    let input;try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{jsonReply(res,400,{error:'JSON inválido.'});return;}
    done(input&&typeof input==='object'?input:{},abort.signal);
  });
}
function handleChatWeb(req,res,route,web) {
  if(route==='config'){jsonReply(res,200,web?web.config():{enabled:false,defaultOn:false});return;}
  if(!web||!web.config().enabled){jsonReply(res,403,{error:'A pesquisa na web está desligada em Configurações do launcher.'});return;}
  readJsonBody(req,res,async(input,signal)=>{
    try{
      const out=route==='search'?await web.search(input.q,signal):await web.read(input.url,signal,input.max);
      jsonReply(res,200,out);
    }catch(e){jsonReply(res,502,{error:e&&e.message?String(e.message).slice(0,300):'Falha na pesquisa.'});}
  });
}
// Navegador do modelo. A origem vem da instância do proxy: 'local' (127.0.0.1, aberto pelo launcher) ou 'rede' (link).
const CHAT_BROWSER: Record<string,[string,string]>={'/_chat/browser/config':['GET','config'],'/_chat/browser/act':['POST','act']};
function chatBrowserRoute(method,path) {
  const route=CHAT_BROWSER[String(path||'').split('?')[0]];
  return route&&route[0]===method?route[1]:null;
}
function handleChatBrowser(req,res,route,browser,origem: 'local'|'rede') {
  const config=browser?browser.config(origem):{enabled:false,defaultOn:false,mode:'aprovar',allowed:false};
  if(route==='config'){jsonReply(res,200,config);return;}
  if(!config.enabled){jsonReply(res,403,{error:'O navegador do modelo está desligado em Configurações do launcher.'});return;}
  if(!config.allowed){jsonReply(res,403,{error:'O navegador do modelo não está liberado para a página aberta pela rede. Ligue essa opção em Configurações do launcher.'});return;}
  readJsonBody(req,res,async(input,signal)=>{
    const act={tool:String(input.tool||''),args:input.args&&typeof input.args==='object'?input.args:{},max:input.max,conversa:String(input.conversa||'').slice(0,80),reset:input.reset===true,aprovado:typeof input.aprovado==='string'?input.aprovado:undefined,modo:input.modo==='automatico'||input.modo==='aprovar'?input.modo:undefined};
    try{jsonReply(res,200,await browser.act(act,origem,signal));}
    catch(e){
      const message=e&&e.message?String(e.message).slice(0,300):'Falha no navegador do modelo.';
      if(e&&e.status===428){jsonReply(res,428,{error:message,aprovacao:e.aprovacao});return;}
      jsonReply(res,e&&(e.status===403||e.status===409)?e.status:502,{error:message});
    }
  });
}
// O monitor do Strata tem um seletor que troca o modelo dentro do motor: aberto pelo launcher, o launcher e a página
// continuariam com o modelo antigo (nome, contexto, perfil). A lista vem vazia (o seletor some) e a troca é recusada.
const ENGINE_SWITCH=new Set(['/api/models/load','/api/models/unload']);
function chatEngineGuard(method,path) {
  const p=String(path||'').split('?')[0].replace(/\/+$/,'');
  if(method==='GET'&&p==='/api/models')return 'hide';
  if(method==='POST'&&ENGINE_SWITCH.has(p))return 'block';
  return null;
}
function handleChatEngineGuard(res,guard) {
  if(guard==='hide'){jsonReply(res,200,{models:[],current:null});return;}
  jsonReply(res,403,{error:{type:'permission_error',message:'Pela página aberta no launcher o modelo não é trocado aqui. Troque o modelo no launcher.'}});
}
// Interface do llama.cpp aberta pelo launcher: apagar, baixar, carregar e descarregar modelos ficam com o launcher
// (no modo de um modelo só o llama-server já recusa; isto protege se uma versão futura mudar).
const MODEL_ADMIN='Pela interface aberta no launcher os modelos não são apagados, baixados nem trocados. Use o launcher.';
function modelAdminGuard(method,path): boolean {
  const p=String(path||'').split('?')[0].replace(/\/+$/,'');
  if(method==='DELETE')return p==='/models';
  if(method==='POST')return p==='/models'||p==='/models/load'||p==='/models/unload';
  return false;
}
// Acrescenta o servidor MCP do launcher às configurações que o llama-server manda à interface (/props).
// mcpServers é uma string JSON; uma entrada antiga do launcher é trocada pela atual.
function injectMcpServer(props: any,url: string): any {
  const out={...(props||{})};
  const key=out.webui_settings?'webui_settings':out.ui_settings?'ui_settings':'webui_settings';
  const settings={...(out[key]||{})};
  let list: any[]=[];
  try{const v=settings.mcpServers;const parsed=typeof v==='string'?JSON.parse(v):v;if(Array.isArray(parsed))list=parsed;}catch{}
  list=list.filter(s=>!(s&&s.id==='launcher'));
  list.push({id:'launcher',name:'Launcher',displayName:'Launcher',url,enabled:true,useProxy:false});
  settings.mcpServers=JSON.stringify(list);out[key]=settings;
  return out;
}
// Rotas do launcher na frente da interface do llama.cpp. Devolve true quando respondeu.
function handleLauncherMcp(req,res,path,mcp,origem: 'local'|'rede',mcpUrl: string,upstream: {host: string; port: number; headers: any}): boolean {
  const p=String(path||'').split('?')[0];
  if(p==='/_launcher/mcp'){mcp.handle(req,res,origem);return true;}
  if(modelAdminGuard(req.method,path)){jsonReply(res,403,{error:{type:'permission_error',message:MODEL_ADMIN}});return true;}
  if(req.method!=='GET'||p!=='/props'||!mcp.hasTools(origem))return false;
  const r=http.request({hostname:upstream.host,port:upstream.port,method:'GET',path,headers:{...upstream.headers,'accept-encoding':'identity'}},incoming=>{
    const chunks: Buffer[]=[];let size=0;
    incoming.on('data',c=>{chunks.push(c);size+=c.length;});
    incoming.on('end',()=>{
      const body=Buffer.concat(chunks);
      const headers: any={...incoming.headers};delete headers['access-control-allow-origin'];delete headers['access-control-allow-credentials'];
      let out: string|null=null;
      if(incoming.statusCode===200&&String(headers['content-encoding']||'identity')==='identity'&&size<=2*1024*1024){
        try{out=JSON.stringify(injectMcpServer(JSON.parse(body.toString('utf8')),mcpUrl));}catch{}
      }
      if(out===null){res.writeHead(incoming.statusCode||502,headers);res.end(body);return;}
      delete headers['content-length'];headers['content-type']='application/json; charset=utf-8';headers['cache-control']='no-store';
      res.writeHead(200,headers);res.end(out);
    });
    incoming.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
  });
  r.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});r.end();
  return true;
}
// Porta do proxy local por motor: uma faixa fixa faz a interface abrir sempre na mesma origem, e o navegador
// mantém as conversas e as configurações dela (guardadas por origem) entre um início e outro.
function localProxyRange(info: any): [number,number] {
  if(info&&info.id==='llamacpp')return [8300,8339];
  if(info&&info.id==='strata')return [8340,8379];
  return [8380,8419];
}
// Cabeçalho da página: o modelo que o motor está rodando (pode ter sido trocado fora do launcher).
// Nomes equivalentes ("Qwen4 35B A3B" e "Qwen4-35B-A3B IQ4_XS (RX 6600)") contam como o mesmo modelo.
function modelHeader(rodando: string|null,iniciado: string): string {
  const n=(v: any)=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const a=n(rodando),b=n(iniciado);
  if(!a||!b||a.includes(b)||b.includes(a))return iniciado||rodando||'';
  return rodando+' · iniciado como '+iniciado;
}
// GET /_chat/model: pergunta ao motor (Strata: /api/models/current; OpenAI: /v1/models) e responde {rodando, iniciado}.
function handleChatModel(res,chatPage,upstream: {host: string; port: number; headers: any}) {
  const iniciado=String(chatPage.model||'');
  const strata=chatPage.modelProbe==='strata';
  const done=(rodando: string|null)=>jsonReply(res,200,{rodando,iniciado});
  const r=http.request({hostname:upstream.host,port:upstream.port,method:'GET',path:strata?'/api/models/current':'/v1/models',headers:{...upstream.headers,'accept-encoding':'identity'},timeout:5000},incoming=>{
    const chunks: Buffer[]=[];let size=0;
    incoming.on('data',c=>{size+=c.length;if(size<=256*1024)chunks.push(c);});
    incoming.on('end',()=>{
      try{
        if(incoming.statusCode!==200)throw Error();
        const j=JSON.parse(Buffer.concat(chunks).toString('utf8'));
        // O Strata publica o identificador (o model_name iniciado pelo launcher) e um nome de exibição que pode ser outro,
        // até errado (vem de dentro do GGUF): com o mesmo identificador, é o mesmo modelo.
        if(strata&&iniciado&&((j.model&&j.model.id)||j.name)===iniciado){done(iniciado);return;}
        const name=strata?(j.model&&(j.model.display_name||j.model.id))||j.name:j.data&&j.data[0]&&j.data[0].id;
        done(typeof name==='string'&&name.trim()?name.trim().slice(0,120):null);
      }catch{done(null);}
    });
    incoming.on('error',()=>done(null));
  });
  r.on('timeout',()=>r.destroy());r.on('error',()=>done(null));r.end();
}
// Pastas do modelo: listar, ler, buscar, criar pasta e gravar arquivo dentro das pastas escolhidas em Configurações.
const CHAT_FOLDERS: Record<string,[string,string]>={'/_chat/folders/config':['GET','config'],'/_chat/folders/act':['POST','act']};
function chatFoldersRoute(method,path) {
  const route=CHAT_FOLDERS[String(path||'').split('?')[0]];
  return route&&route[0]===method?route[1]:null;
}
function handleChatFolders(req,res,route,folders,origem: 'local'|'rede') {
  const config=folders?folders.config(origem):{enabled:false,defaultOn:false,mode:'aprovar',allowed:false,folders:[]};
  if(route==='config'){jsonReply(res,200,config.allowed?config:{...config,folders:[]});return;}
  if(!config.enabled){jsonReply(res,403,{error:'As pastas do modelo estão desligadas em Configurações do launcher.'});return;}
  if(!config.allowed){jsonReply(res,403,{error:origem==='rede'?'As pastas do modelo não estão liberadas para a página aberta pela rede. Ligue essa opção em Configurações do launcher.':'Nenhuma pasta foi escolhida em Configurações do launcher.'});return;}
  readJsonBody(req,res,async (input,signal)=>{
    const act={tool:String(input.tool||''),args:input.args&&typeof input.args==='object'?input.args:{},max:input.max,conversa:String(input.conversa||'').slice(0,80),aprovado:typeof input.aprovado==='string'?input.aprovado:undefined,modo:input.modo==='automatico'||input.modo==='aprovar'?input.modo:undefined};
    try{jsonReply(res,200,await folders.act(act,origem,signal));}
    catch(e){
      const message=e&&e.message?String(e.message).slice(0,400):'Falha nas pastas do modelo.';
      if(e&&e.status===428){jsonReply(res,428,{error:message,aprovacao:e.aprovacao});return;}
      jsonReply(res,e&&e.status===403?403:400,{error:message});
    }
  },3*1024*1024);
}
// Revezamento: GET mostra quem está na vez; POST troca (responde na hora; a página acompanha pelo GET) ou interrompe.
function handleRelay(req,res,path,relay): boolean {
  const p=String(path||'').split('?')[0];
  if(p==='/_chat/relay'&&req.method==='GET'){jsonReply(res,200,relay.status());return true;}
  if(req.method!=='POST'||(p!=='/_chat/relay/switch'&&p!=='/_chat/relay/cancel'))return false;
  readJsonBody(req,res,input=>{
    try{if(p==='/_chat/relay/switch')relay.switchTo(input.role);else relay.cancel();jsonReply(res,202,relay.status());}
    catch(e){jsonReply(res,409,{error:String(e.message)});}
  });
  return true;
}
function sendChatPage(res,options,setCookie=null) {
  const page=require('./chat_page');
  const nonce=crypto.randomBytes(16).toString('base64');
  const headers=page.chatPageHeaders(nonce);
  if(setCookie)headers['set-cookie']=setCookie;
  res.writeHead(200,headers);res.end(page.chatPage(nonce,{model:options?.model||null,engine:options?.engine||'Strata',tools:options?.tools!==false,monitorLabel:options?.monitorLabel||null,monitor:options?.monitor,relay:!!options?.relay}));
}
// Sem navegador na máquina (VPS, Colab, VM sem interface): o que mostrar para abrir a interface de outro computador.
// A interface sempre escuta em 127.0.0.1 (com a chave, por um proxy local com token na URL), então o túnel
// encaminha a mesma porta do computador do usuário para a máquina remota.
function remoteBrowserHelp(browserUrl: string,keyPath: string|null=null) {
  const url=new URL(browserUrl);
  const port=url.port||'80';
  const tunnel=`ssh -N -L ${port}:127.0.0.1:${port} usuario@servidor`;
  return {url:browserUrl,port,tunnel,keyPath};
}
// Linux sem DISPLAY/WAYLAND_DISPLAY ou sem xdg-open e sem navegador conhecido no PATH: não adianta pedir ao sistema.
const BROWSERS=['xdg-open','firefox','chromium','chromium-browser','google-chrome','google-chrome-stable','microsoft-edge','brave-browser'];
function hasBrowser(env: Record<string,string|undefined>=process.env,platform: string=process.platform,exists: (f: string)=>boolean=f=>require('node:fs').existsSync(f)) {
  if(platform!=='linux')return true;
  if(env.BROWSER)return true;
  if(!env.DISPLAY&&!env.WAYLAND_DISPLAY)return false;
  // Com xdg-open, o sistema escolhe o navegador padrão (inclusive Flatpak); se falhar, o launcher mostra a URL.
  const dirs=String(env.PATH||'').split(':').filter(Boolean);
  const found=(name: string)=>dirs.some(d=>exists(require('node:path').join(d,name)));
  return BROWSERS.some(found);
}
module.exports={localProxyRange,modelHeader,handleRelay,MODEL_ADMIN,handleChatModel,modelAdminGuard,injectMcpServer,handleLauncherMcp,readJsonBody,jsonReply,remoteBrowserHelp,hasBrowser,scopeOf,accessOptions,pickHost,validateParallel,ensureKey,rotateKey,allowLocalRequest,upstreamRequestDetails,createProxy,chatRoute,chatWebRoute,handleChatWeb,chatBrowserRoute,handleChatBrowser,chatFoldersRoute,handleChatFolders,chatEngineGuard,handleChatEngineGuard,sendChatPage,sendChatAsset};
