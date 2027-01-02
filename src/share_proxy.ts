'use strict';
const http=require('node:http'),net=require('node:net'),crypto=require('node:crypto');
const network=require('./network');
// Página de entrada da conversa pela rede: usa o token do link quando ele vem no endereço; sem ele, pede a chave de acesso.
function loginPage(nonce: string){return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acesso ao modelo local</title><style nonce="${nonce}">
:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;font:16px/1.5 "Segoe UI",system-ui,sans-serif;background:light-dark(#eef3f2,#0e151a);color:light-dark(#14211c,#e8edf0)}
main{width:100%;max-width:420px;padding:24px;border-radius:12px;border:1px solid light-dark(#c5d3ce,#2b3a41);background:light-dark(#fff,#162127)}h1{font-size:20px;margin:0 0 8px}p{margin:0 0 16px}label{display:block;font-weight:600}
input{display:block;width:100%;margin:6px 0 14px;padding:10px 12px;font:inherit;border-radius:8px;border:1px solid light-dark(#7d918a,#5f777e);background:light-dark(#fff,#0e191e);color:inherit}
button{width:100%;padding:11px;font:inherit;font-weight:600;border:0;border-radius:8px;background:light-dark(#1d6b4c,#a1e6c0);color:light-dark(#fff,#10251c);cursor:pointer}button:disabled{opacity:.6}
input:focus-visible,button:focus-visible{outline:3px solid light-dark(#2c8f68,#a1e6c0);outline-offset:2px}#status{margin:14px 0 0}#status:empty{display:none}.erro{color:light-dark(#a3202b,#ffb3b3)}[hidden]{display:none!important}
</style></head><body><main><h1>Acesso ao modelo local</h1><p id="intro">Conectando…</p><form id="login" hidden><label for="key">Chave de acesso</label><input id="key" type="password" autocomplete="off" spellcheck="false" maxlength="200" required aria-describedby="intro"><button id="enter">Entrar</button></form><p id="status" role="status"></p></main><script nonce="${nonce}">(()=>{
const $=id=>document.getElementById(id);
const say=(text,error)=>{$('status').textContent=text;$('status').className=error?'erro':'';};
const login=async body=>{const r=await fetch('/_share/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin'});return r.ok;};
const ask=()=>{$('intro').textContent='No launcher do computador que roda o modelo, clique em Copiar chave e cole aqui.';$('login').hidden=false;$('key').focus();};
$('login').addEventListener('submit',async event=>{event.preventDefault();$('enter').disabled=true;say('Entrando…');
try{if(await login({key:$('key').value.trim()})){location.replace('/');return;}say('Chave recusada. Copie de novo com o botão Copiar chave do launcher.',true);$('key').select();}catch{say('O launcher não respondeu. Confira se o servidor continua ligado.',true);}$('enter').disabled=false;});
(async()=>{const token=new URLSearchParams(location.hash.slice(1)).get('token');history.replaceState(null,'','/');if(!token){ask();return;}
try{if(await login({token})){location.replace('/');return;}say('Este link expirou ou foi revogado. Peça um novo ou entre com a chave.',true);}catch{say('O launcher não respondeu. Confira se o servidor continua ligado.',true);}ask();})();
})();</script></body></html>`;}
function createShareProxy(host,targetPort,key,port=0,options: {chatPage?: {model?: string|null; engine?: string; web?: any; browser?: any; folders?: any; [k: string]: any}|null; mcp?: any; relay?: any}={}){
  // Revezamento: o destino muda com a vez; sem ninguém carregado, só as rotas da página respondem.
  const relay=options.relay||null;
  if(!['LAN','Tailscale'].includes(network.scopeOf(host)))throw Error('Compartilhamento exige LAN ou Tailscale.');
  let token=crypto.randomBytes(32).toString('base64url');
  let actualPort=port;
  const sockets=new Set<any>();
  const valid=value=>typeof value==='string'&&/^[A-Za-z0-9_-]+$/.test(value)&&value.length===token.length&&crypto.timingSafeEqual(Buffer.from(value),Buffer.from(token));
  // A chave de acesso do launcher também entra por esta página: quem a tem já usa a API na porta do motor.
  const digest=(value: string)=>crypto.createHash('sha256').update(value).digest();
  const validKey=value=>typeof value==='string'&&!!key&&crypto.timingSafeEqual(digest(value.trim()),digest(String(key)));
  const origin=()=>`http://${host}:${actualPort}`;
  function trusted(req){return req.headers.host===`${host}:${actualPort}`&&(!req.headers.origin||req.headers.origin===origin())&&req.headers['sec-fetch-site']!=='cross-site';}
  function authorized(req){
    const bearer=(req.headers.authorization||'').replace(/^Bearer /,'');
    const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('llama_share='));
    return valid(bearer)||valid(cookie?.slice('llama_share='.length));
  }
  function deny(res,status=403){res.writeHead(status,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end('Acesso compartilhado ausente, expirado ou revogado. Copie um novo link no launcher ou abra o endereço no navegador e entre com a chave.');}
  function details(req,to={host,port:targetPort,key}){const d=network.upstreamRequestDetails(req,actualPort,`${to.host}:${to.port}`,to.key);if(d.headers.cookie){const c=d.headers.cookie.split(';').map(x=>x.trim()).filter(x=>!x.startsWith('llama_share='));if(c.length)d.headers.cookie=c.join('; ');else delete d.headers.cookie;}return d;}
  const server=http.createServer((req,res)=>{
    if(!trusted(req)){deny(res);return;}
    if(req.url==='/_share/login'&&req.method==='POST'){
      if(req.headers.origin!==origin()||!(req.headers['content-type']||'').startsWith('application/json')){deny(res);return;}
      let body='',tooLarge=false;
      req.on('data',chunk=>{if(tooLarge)return;body+=chunk;if(body.length>256){tooLarge=true;deny(res,413);}});
      req.on('end',()=>{if(tooLarge)return;let supplied;try{supplied=JSON.parse(body)||{};}catch{deny(res,400);return;}if(!valid(supplied.token)&&!validKey(supplied.key)){deny(res);return;}res.writeHead(204,{'set-cookie':`llama_share=${token}; Path=/; HttpOnly; SameSite=Strict`,'cache-control':'no-store','referrer-policy':'no-referrer'});res.end();});return;
    }
    if(!authorized(req)){
      if(req.method==='GET'&&(req.url==='/'||req.url==='/index.html')){
        const nonce=crypto.randomBytes(16).toString('base64');
        res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`});
        res.end(loginPage(nonce));return;
      }
      deny(res);return;
    }
    const to=relay?relay.target():{host,port:targetPort,key};
    let d;try{d=details(req,to||{host,port:targetPort,key:null});}catch{deny(res,400);return;}
    if(relay){
      if(network.handleRelay(req,res,d.path,relay))return;
      if(network.modelAdminGuard(req.method,d.path)){network.jsonReply(res,403,{error:{type:'permission_error',message:network.MODEL_ADMIN}});return;}
    }
    if(options.mcp&&network.handleLauncherMcp(req,res,d.path,options.mcp,'rede',origin()+'/_launcher/mcp',{host,port:targetPort,headers:d.headers}))return;
    if(options.chatPage){if(!relay&&req.method==='GET'&&String(d.path).split('?')[0]==='/_chat/model'){network.handleChatModel(res,options.chatPage,{host,port:targetPort,headers:d.headers});return;}const web=network.chatWebRoute(req.method,d.path);if(web){network.handleChatWeb(req,res,web,options.chatPage.web);return;}const browserRoute=network.chatBrowserRoute(req.method,d.path);if(browserRoute){network.handleChatBrowser(req,res,browserRoute,options.chatPage.browser,'rede');return;}const foldersRoute=network.chatFoldersRoute(req.method,d.path);if(foldersRoute){network.handleChatFolders(req,res,foldersRoute,options.chatPage.folders,'rede');return;}const guard=network.chatEngineGuard(req.method,d.path);if(guard){network.handleChatEngineGuard(res,guard);return;}const page=network.chatRoute(req.method,d.path);if(page==='chat'){network.sendChatPage(res,options.chatPage);return;}if(page==='asset'){network.sendChatAsset(res,d.path,req.method);return;}if(page==='monitor')d.path=options.chatPage.monitorPath||'/';}
    if(!to){req.resume();network.jsonReply(res,409,{error:{message:'Nenhum modelo carregado no revezamento. Escolha quem fica na vez.'}});return;}
    if(relay&&req.method==='POST'){relay.track(1);res.once('close',()=>relay.track(-1));}
    const upstream=http.request({hostname:to.host,port:to.port,method:req.method,path:d.path,headers:d.headers},incoming=>{
      const headers={...incoming.headers,'cache-control':'no-store','referrer-policy':'no-referrer'};delete headers['access-control-allow-origin'];delete headers['access-control-allow-credentials'];delete headers['set-cookie'];
      res.writeHead(incoming.statusCode||502,headers);incoming.pipe(res);
    });upstream.on('error',()=>{if(relay&&!res.headersSent){network.jsonReply(res,502,{error:{message:'O modelo parou de responder.'}});return;}if(!res.headersSent)res.writeHead(502);res.end();});req.on('aborted',()=>upstream.destroy());res.on('close',()=>upstream.destroy());req.pipe(upstream);
  });
  server.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
  server.on('upgrade',(req,client,head)=>{
    if(relay||!trusted(req)||!authorized(req)){client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
    let d;try{d=details(req);}catch{client.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');return;}
    const upstream=net.connect(targetPort,host,()=>{upstream.write(`${req.method} ${d.path} HTTP/1.1\r\n`);for(const [name,value] of Object.entries(d.headers))if(!['host','authorization','connection'].includes(name))upstream.write(`${name}: ${value}\r\n`);upstream.write(`Host: ${host}:${targetPort}\r\nAuthorization: Bearer ${key}\r\nConnection: Upgrade\r\n\r\n`);if(head.length)upstream.write(head);client.pipe(upstream).pipe(client);});client.on('close',()=>upstream.destroy());client.on('error',()=>upstream.destroy());upstream.on('error',()=>client.destroy());
  });
  server.on('clientError',(_e,socket)=>socket.destroy());
  const disconnect=()=>{for(const socket of sockets)socket.destroy();};
  return new Promise<any>((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{actualPort=server.address().port;resolve({server,port:actualPort,endpoint:origin()+'/v1',link:()=>origin()+'/#token='+token,accessKey:()=>token,revoke:()=>{token=crypto.randomBytes(32).toString('base64url');disconnect();},close:()=>{disconnect();server.close();}});});});
}
module.exports={createShareProxy};
