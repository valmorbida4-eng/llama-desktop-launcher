// Servidor MCP do launcher (Streamable HTTP, JSON-RPC 2.0): leva Pesquisa na web, Navegador e Pastas a clientes MCP,
// como a interface do llama.cpp. Usa as mesmas funções da página de conversa; só lista o que está ligado em
// Configurações para a origem do pedido ('local' ou 'rede'). Gravações no modo Aprovar pedem a confirmação do
// launcher por elicitação MCP; sem elicitação no cliente, são recusadas.
const crypto=require('node:crypto');
const {toolDefs,mcpTool}=require('./model_tools');
const network=require('./network');

const VERSIONS=['2025-11-25','2025-06-18','2025-03-26'];
const DEFAULT_VERSION='2025-06-18';
const MAX_SESSIONS=50;
const DECLINED='O usuário recusou esta ação. Não tente de novo; siga sem ela ou pergunte ao usuário.';
const NO_ELICIT='Gravações pedem aprovação. Mude o modo para Automático em Configurações ou use a página do launcher.';
const EXPIRED='A aprovação expirou.';

type Session={id: string; elicit: boolean; pending: Map<string,(action: string)=>void>; calls: Map<string,AbortController>; seq: number};

function createLauncherMcp(o: {web: any; browser: any; folders: any; version: string; approvalTimeoutMs?: number}) {
  const timeout=o.approvalTimeoutMs??5*60*1000;
  const sessions=new Map<string,Session>();
  const defs=toolDefs();

  function available(origem: 'local'|'rede') {
    const out: any[]=[];
    try{if(o.web&&o.web.config().enabled)out.push(...defs.web);}catch{}
    try{const b=o.browser&&o.browser.config(origem);if(b&&b.enabled&&b.allowed)out.push(...defs.browser);}catch{}
    try{const f=o.folders&&o.folders.config(origem);if(f&&f.enabled&&f.allowed)out.push(...defs.folders);}catch{}
    return out;
  }
  // Há alguma ferramenta para esta origem? (o proxy só anuncia o servidor à interface do llama.cpp quando há)
  function hasTools(origem: 'local'|'rede'){return available(origem).length>0;}

  function rpcError(res: any,status: number,id: any,code: number,message: string) {
    network.jsonReply(res,status,{jsonrpc:'2.0',id:id??null,error:{code,message}});
  }
  const text=(t: string,isError=false)=>({content:[{type:'text',text:String(t??'')}],isError});

  async function runTool(name: string,args: any,origem: 'local'|'rede',s: Session,signal: AbortSignal,ask: (message: string)=>Promise<string>) {
    if(!available(origem).some(d=>d.function.name===name))return text('Ferramenta indisponível: '+String(name).slice(0,60)+'.',true);
    if(name==='web_search')return text((await o.web.search(args.query??args.q,signal)).text);
    if(name==='open_page')return text((await o.web.read(args.url,signal,12000)).text);
    const target=name.startsWith('browser_')?o.browser:o.folders;
    const input: any={tool:name,args,max:12000,conversa:s.id};
    for(;;){
      try{return text((await target.act(input,origem,signal)).text);}
      catch(e: any){
        if(!(e&&e.status===428&&e.aprovacao))throw e;
        if(!s.elicit)return text(NO_ELICIT,true);
        const a=e.aprovacao;
        const message=[a.descricao,a.aviso].filter(Boolean).join('\n')+(a.previa?'\n\n'+a.previa:'');
        const action=await ask(message);
        if(action==='expired')return text(EXPIRED,true);
        if(action!=='accept')return text(DECLINED);
        input.aprovado=a.id;
      }
    }
  }

  function handle(req: any,res: any,origem: 'local'|'rede') {
    const sid=String(req.headers['mcp-session-id']||'');
    if(req.method==='DELETE'){
      if(sessions.delete(sid)){res.writeHead(204);res.end();}else rpcError(res,404,null,-32001,'Sessão MCP desconhecida. Reconecte.');
      return;
    }
    if(req.method!=='POST'){res.writeHead(405,{allow:'POST, DELETE'});res.end();return;}
    network.readJsonBody(req,res,async(msg: any,signal: AbortSignal)=>{
      if(Array.isArray(msg)){rpcError(res,400,null,-32600,'Lotes JSON-RPC não são aceitos.');return;}
      if(msg.method==='initialize'){
        const asked=msg.params&&msg.params.protocolVersion;
        const s: Session={id:crypto.randomBytes(16).toString('hex'),elicit:!!(msg.params&&msg.params.capabilities&&msg.params.capabilities.elicitation),pending:new Map(),calls:new Map(),seq:0};
        sessions.set(s.id,s);
        while(sessions.size>MAX_SESSIONS)sessions.delete(sessions.keys().next().value as string);
        res.setHeader('mcp-session-id',s.id);
        network.jsonReply(res,200,{jsonrpc:'2.0',id:msg.id??null,result:{protocolVersion:VERSIONS.includes(asked)?asked:DEFAULT_VERSION,
          capabilities:{tools:{listChanged:false}},serverInfo:{name:'llama-desktop-launcher',version:o.version}}});
        return;
      }
      const s=sessions.get(sid);
      if(!s){rpcError(res,404,msg.id,-32001,'Sessão MCP desconhecida. Reconecte.');return;}
      // Resposta do cliente a um pedido nosso (elicitação).
      if(msg.method===undefined&&msg.id!==undefined){
        const done=s.pending.get(String(msg.id));
        if(done){s.pending.delete(String(msg.id));done(msg.result&&typeof msg.result.action==='string'?msg.result.action:'cancel');}
        res.writeHead(202);res.end();return;
      }
      if(msg.id===undefined||msg.id===null){
        // O cliente desistiu de um pedido (o SDK do MCP desiste depois de ~60 s): para a ferramenta e a aprovação pendente.
        if(msg.method==='notifications/cancelled'&&msg.params&&msg.params.requestId!==undefined){const c=s.calls.get(String(msg.params.requestId));if(c)c.abort();}
        res.writeHead(202);res.end();return;
      }
      if(msg.method==='ping'){network.jsonReply(res,200,{jsonrpc:'2.0',id:msg.id,result:{}});return;}
      if(msg.method==='tools/list'){network.jsonReply(res,200,{jsonrpc:'2.0',id:msg.id,result:{tools:available(origem).map(mcpTool)}});return;}
      if(msg.method!=='tools/call'){rpcError(res,200,msg.id,-32601,'Método desconhecido: '+String(msg.method).slice(0,60)+'.');return;}
      // A resposta vira um fluxo SSE só quando precisamos perguntar algo ao cliente (elicitação).
      let sse=false;
      const ctl=new AbortController();const callKey=String(msg.id);
      const onClose=()=>ctl.abort();if(signal.aborted)ctl.abort();else signal.addEventListener('abort',onClose,{once:true});
      s.calls.set(callKey,ctl);
      const callSignal=ctl.signal;
      const send=(body: any)=>{res.write('event: message\ndata: '+JSON.stringify(body)+'\n\n');};
      const ask=(message: string)=>new Promise<string>(resolve=>{
        if(!sse){sse=true;res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','mcp-session-id':s.id});}
        const id='aprovacao-'+(++s.seq);
        if(callSignal.aborted){resolve('cancel');return;}
        const finish=(action: string)=>{clearTimeout(timer);callSignal.removeEventListener('abort',onAbort);s.pending.delete(id);resolve(action);};
        const timer=setTimeout(()=>finish('expired'),timeout);
        const onAbort=()=>finish('cancel');
        callSignal.addEventListener('abort',onAbort,{once:true});
        s.pending.set(id,finish);
        send({jsonrpc:'2.0',id,method:'elicitation/create',params:{message,requestedSchema:{type:'object',properties:{}}}});
      });
      const p=msg.params||{};
      let result: any;
      try{result=await runTool(String(p.name||''),p.arguments&&typeof p.arguments==='object'?p.arguments:{},origem,s,callSignal,ask);}
      catch(e: any){result=text(e&&e.message?String(e.message).slice(0,400):'Falha na ferramenta.',true);}
      finally{if(s.calls.get(callKey)===ctl)s.calls.delete(callKey);signal.removeEventListener('abort',onClose);}
      if(signal.aborted)return;
      // Cancelado pelo cliente: não há resultado a mandar; fecha a resposta.
      if(callSignal.aborted){if(sse)res.end();else rpcError(res,200,msg.id,-32800,'Pedido cancelado.');return;}
      if(sse){send({jsonrpc:'2.0',id:msg.id,result});res.end();}
      else network.jsonReply(res,200,{jsonrpc:'2.0',id:msg.id,result});
    },3*1024*1024);
  }

  return {handle,hasTools,sessions:()=>sessions.size};
}

module.exports={createLauncherMcp};
