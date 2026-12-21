'use strict';
// Proxy HTTP local por onde passa todo o tráfego do navegador do modelo. Cada destino (página, imagem, script,
// websocket, redirecionamento) é resolvido aqui com o resolvedor que só entrega endereços públicos, e a conexão vai
// para o endereço já conferido: o Chromium nunca resolve o nome por conta própria (sem DNS rebinding). Escuta só em
// 127.0.0.1 e exige usuário e segredo gerados a cada execução, para outros programas da máquina não o usarem.
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const os = require('node:os');
const webTools = require('./web_tools');

const REALM='Basic realm="navegador-do-modelo"';
const BLOCKED='Endereço fora da internet pública: o navegador do modelo não abre a rede local nem este computador.';

function splitHostPort(s: string,defaultPort: number): {host: string; port: number}|null {
  const m=/^\[([^\]]+)\](?::(\d+))?$/.exec(s)||/^([^:]+)(?::(\d+))?$/.exec(s);
  if(!m)return null;
  const port=m[2]?Number(m[2]):defaultPort;
  if(!Number.isInteger(port)||port<1||port>65535)return null;
  return {host:m[1].toLowerCase(),port};
}
function blockedName(host: string): boolean {
  if(net.isIP(host))return !webTools.isPublicAddress(host);
  return host==='localhost'||host.endsWith('.localhost')||!host;
}
function resolvePublic(host: string,lookup: any,allowed: (ip: string)=>boolean): Promise<{address: string; family: number}> {
  return new Promise((resolve,reject)=>{
    if(blockedName(host))return reject(Object.assign(Error(BLOCKED),{code:'EPRIVATE'}));
    if(net.isIP(host))return allowed(host)?resolve({address:host,family:net.isIP(host)}):reject(Object.assign(Error(BLOCKED),{code:'EPRIVATE'}));
    lookup(host,{},(err: any,address: string,family: number)=>{
      if(err)return reject(err.code==='EPRIVATE'?Object.assign(Error(BLOCKED),{code:'EPRIVATE'}):err);
      if(!allowed(address))return reject(Object.assign(Error(BLOCKED),{code:'EPRIVATE'}));
      resolve({address,family});
    });
  });
}

// Endereços da própria máquina, mesmo os públicos (IPv4 público direto, IPv6 global), e o /64 IPv6 da rede local:
// um site não pode alcançar serviços deste computador nem dos aparelhos da mesma rede pelo endereço global deles.
function v6groups(ip: string): number[]|null {
  const v=ip.toLowerCase().split('%')[0];
  if(net.isIP(v)!==6||v.includes('.'))return null;
  const [a,b]=v.split('::');
  const head=a?a.split(':'):[],tail=b!==undefined&&b?b.split(':'):[];
  const fill=b!==undefined?8-head.length-tail.length:0;
  const g=[...head,...Array(Math.max(0,fill)).fill('0'),...tail].map(x=>parseInt(x||'0',16));
  return g.length===8?g:null;
}
function createLocalAddressCheck(getInterfaces: ()=>any=os.networkInterfaces): (ip: string)=>boolean {
  return (ip: string)=>{
    const target=String(ip).toLowerCase().replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/,'$1');
    const tg=v6groups(target);
    for(const list of Object.values(getInterfaces()||{}) as any[])for(const it of list||[]){
      const addr=String(it.address||'').toLowerCase().split('%')[0];
      if(addr===target)return true;
      const ag=tg&&v6groups(addr);
      if(ag&&!/^fe[89ab]/.test(addr)&&ag.slice(0,4).every((x,i)=>x===tg![i]))return true;
    }
    return false;
  };
}

// isAllowed só existe para os testes conectarem num servidor local depois de um lookup falso.
function createFilterProxy(opts: {lookup?: any; isAllowed?: (ip: string)=>boolean; onBlock?: (host: string)=>void}={}): Promise<{port: number; user: string; secret: string; close(): void}> {
  const lookup=opts.lookup||webTools.publicLookup;
  const isLocal=createLocalAddressCheck();
  const allowed=opts.isAllowed||((ip: string)=>webTools.isPublicAddress(ip)&&!isLocal(ip));
  const user='modelo';
  const secret=crypto.randomBytes(24).toString('base64url');
  const expected=Buffer.from('Basic '+Buffer.from(user+':'+secret).toString('base64'));
  const authorized=(req: any)=>{const got=Buffer.from(String(req.headers['proxy-authorization']||''));return got.length===expected.length&&crypto.timingSafeEqual(got,expected);};
  const sockets=new Set<any>();

  const server=http.createServer((req: any,res: any)=>{
    const fail=(status: number,text: string,extra: any={})=>{if(res.headersSent){res.destroy();return;}res.writeHead(status,{'content-type':'text/plain; charset=utf-8',...extra});res.end(text);};
    if(!authorized(req))return fail(407,'Proxy exige autenticação.',{'proxy-authenticate':REALM});
    let url: URL;try{url=new URL(req.url);}catch{return fail(400,'Endereço inválido.');}
    if(url.protocol!=='http:')return fail(400,'Só http passa sem túnel.');
    const target=splitHostPort(url.host,80);
    if(!target)return fail(400,'Endereço inválido.');
    resolvePublic(target.host,lookup,allowed).then(({address,family})=>{
      const headers={...req.headers};delete headers['proxy-authorization'];delete headers['proxy-connection'];
      const up=http.request({host:address,family,port:target.port,method:req.method,path:url.pathname+url.search,headers,setHost:false},(r: any)=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
      up.on('error',()=>fail(502,'O site não respondeu.'));
      req.pipe(up);
    },(e: any)=>{if(e.code==='EPRIVATE')opts.onBlock?.(target.host);fail(e.code==='EPRIVATE'?403:502,e.code==='EPRIVATE'?BLOCKED:'Não foi possível encontrar o site.');});
  });

  server.on('connect',(req: any,client: any,head: Buffer)=>{
    sockets.add(client);client.on('close',()=>sockets.delete(client));client.on('error',()=>{});
    const reply=(line: string,extra='')=>{client.end('HTTP/1.1 '+line+'\r\n'+extra+'Content-Length: 0\r\nConnection: close\r\n\r\n');};
    if(!authorized(req))return reply('407 Proxy Authentication Required','Proxy-Authenticate: '+REALM+'\r\n');
    const target=splitHostPort(String(req.url||''),443);
    if(!target)return reply('400 Bad Request');
    resolvePublic(target.host,lookup,allowed).then(({address})=>{
      const up=net.connect(target.port,address,()=>{
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if(head&&head.length)up.write(head);
        up.pipe(client);client.pipe(up);
      });
      sockets.add(up);up.on('close',()=>{sockets.delete(up);client.destroy();});
      up.on('error',()=>{if(!client.destroyed)reply('502 Bad Gateway');});
      client.on('close',()=>up.destroy());
    },(e: any)=>{if(e.code==='EPRIVATE')opts.onBlock?.(target.host);reply(e.code==='EPRIVATE'?'403 Forbidden':'502 Bad Gateway');});
  });
  // websocket sem túnel (ws:// direto pelo proxy): o Chromium usa CONNECT; qualquer outro upgrade é recusado.
  server.on('upgrade',(req: any,socket: any)=>{socket.end('HTTP/1.1 501 Not Implemented\r\nContent-Length: 0\r\n\r\n');});
  server.on('connection',(s: any)=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});

  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(0,'127.0.0.1',()=>resolve({port:server.address().port,user,secret,close(){server.close();for(const s of sockets)s.destroy();}}));
  });
}

module.exports={createFilterProxy,createLocalAddressCheck,BLOCKED};
