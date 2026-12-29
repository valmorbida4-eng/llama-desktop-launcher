'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const network=require('../build/app/network.js');
const page=require('../build/app/chat_page.js');

function listen(server){return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server.address().port)));}
function get(port,path,headers={}){return new Promise((resolve,reject)=>{http.get({hostname:'127.0.0.1',port,path,headers:{host:`127.0.0.1:${port}`,...headers}},res=>{let body='';res.on('data',d=>body+=d);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));}).on('error',reject);});}

test('a página de conversa é um documento único, com o script liberado só pelo nonce e o modelo escapado',()=>{
  const html=page.chatPage('abc123',{model:'Ornith</script><b>',engine:'Strata'});
  assert.match(html,/<script nonce="abc123">/);
  assert.ok(!html.includes('Ornith</script>'),'o nome do modelo não pode fechar o script');
  assert.ok(html.includes('Ornith\\u003c/script\\u003e'));
  const script=html.match(/<script nonce="abc123">([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(script),'o JavaScript da página precisa ser válido');
  const csp=page.chatPageHeaders('abc123')['content-security-policy'];
  assert.match(csp,/default-src 'none'/);assert.match(csp,/connect-src 'self'/);assert.match(csp,/frame-src 'self'/);
  assert.match(html,/id="monitor-frame"/,'o monitor abre dentro da página');
  assert.match(html,/id="attach"/);assert.match(html,/data-regen/,'Gerar de novo');assert.match(html,/data-edit/,'Editar');assert.match(html,/id="cancel-edit"/);assert.match(html,/id="web-toggle"/,'botão Web');assert.match(html,/_chat\/web\/search/);assert.match(html,/web_search/);assert.match(html,/open_page/);assert.match(html,/id="file" type="file" multiple/,'anexos de arquivos');assert.match(html,/image_url/,'imagens vão como image_url');assert.match(csp,/script-src 'nonce-abc123'/);assert.match(csp,/worker-src 'self'/);assert.match(html,/\/_chat\/pdf\.min\.mjs/,'PDF lido pelo pdf.js');
});

test('rotas: a raiz é a conversa, /monitor é a página do motor e o resto segue para a API',()=>{
  assert.equal(network.chatRoute('GET','/'),'chat');
  assert.equal(network.chatRoute('GET','/index.html'),'chat');
  assert.equal(network.chatRoute('GET','/monitor'),'monitor');
  assert.equal(network.chatRoute('GET','/v1/models'),null);
  assert.equal(network.chatRoute('POST','/'),null);
  assert.equal(network.chatRoute('GET','/web/app.js'),null);
  assert.equal(network.chatRoute('GET','/_chat/pdf.min.mjs'),'asset');
  assert.equal(network.chatRoute('GET','/_chat/pdf.worker.min.mjs?v=1'),'asset');
  assert.equal(network.chatRoute('GET','/_chat/../network.js'),null,'só a lista fechada de arquivos');
  assert.equal(network.chatRoute('GET','/_chat/constructor'),null);
});

test('proxy local sem chave (Strata em 127.0.0.1): serve a conversa, leva /monitor à raiz do motor e repassa a API',async()=>{
  const seen=[];
  const upstream=http.createServer((req,res)=>{seen.push({url:req.url,auth:req.headers.authorization,origin:req.headers.origin});
    if(req.url==='/'){res.end('MONITOR');return;}
    res.setHeader('content-type','application/json');res.end(JSON.stringify({data:[{id:'ornith'}]}));});
  const upPort=await listen(upstream);
  const token='t'.repeat(48);
  const probe=http.createServer();const port=await listen(probe);probe.close();
  const proxy=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'ornith',engine:'Strata'}});
  try{
    assert.equal((await get(port,'/')).status,403,'sem o token de sessão não entra');
    const first=await get(port,`/?token=${token}`);
    assert.equal(first.status,200);assert.match(first.body,/Anexe textos, código/);
    assert.match(first.headers['set-cookie'][0],/llama_token=/);
    assert.match(first.headers['content-security-policy'],/nonce-/);
    const cookie=`llama_token=${token}`;
    const monitor=await get(port,'/monitor',{cookie});
    assert.equal(monitor.body,'MONITOR');assert.equal(seen.at(-1).url,'/');
    assert.equal((await get(port,'/_chat/pdf.min.mjs')).status,403,'o leitor de PDF também exige o token');
    const before=seen.length;const pdf=await get(port,'/_chat/pdf.worker.min.mjs',{cookie});
    assert.equal(pdf.status,200);assert.match(pdf.headers['content-type'],/javascript/);assert.ok(pdf.body.length>100000);
    assert.equal(seen.length,before,'o pdf.js vem do launcher, não do motor');
    const models=await get(port,'/v1/models',{cookie,origin:`http://127.0.0.1:${port}`,authorization:`Bearer ${token}`});
    assert.equal(models.status,200);
    assert.equal(seen.at(-1).auth,undefined,'sem chave, o token do navegador não chega ao motor');
    assert.equal(seen.at(-1).origin,`http://127.0.0.1:${upPort}`,'a origem vira a do próprio motor');
  }finally{proxy.close();upstream.close();}
});

test('com chave, o proxy local continua exigindo destino LAN ou Tailscale; sem chave, só 127.0.0.1',async()=>{
  await assert.rejects(async()=>network.createProxy('127.0.0.1',1,'k'.repeat(40),0,'t'),/Destino remoto inválido/);
  await assert.rejects(async()=>network.createProxy('8.8.8.8',1,null,0,'t'),/Destino remoto inválido/);
});

test('página de conversa tem o navegador do modelo',()=>{
  const page=require('../build/app/chat_page.js');
  const html=page.chatPage('abc123',{model:'m',engine:'Strata'});
  for(const s of ['id="browser-toggle"','id="browser-mode"','/_chat/browser/act','/_chat/browser/config','browser_open','browser_read','browser_click','browser_type','browser_scroll','browser_back','Permitir','Recusar','Você parou o navegador do modelo.','WEB_ROUNDS=6','BROWSER_ROUNDS=15',"tool:'reset'",'conversa:','modo:','.replace(/[\\[\\]]/g,']) assert.ok(html.includes(s),s);
  assert.doesNotThrow(()=>new Function(html.match(/<script nonce="abc123">([\s\S]*)<\/script>/)[1]),'o script da página é JavaScript válido');
});

test('Parar vale desde a mensagem do usuário: o recomeço vai no início da geração, não na primeira ferramenta',()=>{
  const html=require('../build/app/chat_page.js').chatPage('n',{model:null,engine:'Strata'});
  assert.ok(html.includes("tool:'reset'"),'recomeço no início da geração');
  assert.ok(!html.includes('browserFirst'),'a primeira ferramenta não desfaz Parar');
  assert.ok(html.includes('aprovacao.aviso')||html.includes('j.aprovacao.aviso'),'mostra aviso de aprovação vencida');
});

test('menu superior mostra o que o modelo faz',()=>{
  const html=require('../build/app/chat_page.js').chatPage('n',{model:null,engine:'Strata'});
  for(const s of ['id="caps"','aria-label="O que o modelo faz"',"'Texto'","'Visão'","'Áudio'","'Ferramentas'","'Raciocínio'","'Gera imagens'",'/props','mil tokens','function showCaps'])assert.ok(html.includes(s),s);
  const script=html.match(/<script nonce="n">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(script));
});

test('página de conversa tem as pastas do modelo',()=>{
  const html=require('../build/app/chat_page.js').chatPage('n',{model:null,engine:'Strata'});
  for(const s of ['id="folders-toggle"','/_chat/folders/act','/_chat/folders/config','folder_list','file_read','file_search','folder_create','file_write','function foldersPrompt','function showMode','useFolders','from_line'])assert.ok(html.includes(s),s);
  assert.ok(html.includes('aria-label="Modo de aprovação nesta conversa"'),'o seletor de modo vale para navegador e pastas');
  const script=html.match(/<script nonce="n">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(script));
});

test('revisão: modo inicial é o mais restritivo entre navegador e pastas, e a aprovação mostra a prévia',()=>{
  const html=require('../build/app/chat_page.js').chatPage('n',{model:null,engine:'Strata'});
  assert.ok(html.includes("function initialMode(){const modes=[];"),'modo inicial calcula entre os recursos liberados');
  assert.ok(html.includes("modes.every(m=>m==='automatico')"),'Automático só quando todos estão em Automático');
  assert.ok(html.includes('approvalPreview'),'cartão de aprovação mostra o começo do conteúdo');
});

test('vLLM: página do launcher sem ferramentas e botão da API do vLLM',()=>{
  const html=page.chatPage('n',{engine:'vLLM',tools:false,monitorLabel:'API do vLLM'});
  const cfg=JSON.parse(html.match(/const CONFIG=(\{.*?\});\r?\n/)[1].replace(/\\u003c/g,'<'));
  assert.equal(cfg.tools,false);assert.equal(cfg.monitorLabel,'API do vLLM');
  assert.ok(html.includes('O vLLM só aceita ferramentas com um ajuste próprio para cada família de modelo.'));
  assert.match(html,/CONFIG\.tools===false/);
  assert.match(html,/CONFIG\.monitorLabel\|\|'Monitor do '\+CONFIG\.engine/);
  const padrao=JSON.parse(page.chatPage('n',{}).match(/const CONFIG=(\{.*?\});\r?\n/)[1].replace(/\\u003c/g,'<'));
  assert.equal(padrao.tools,true);
});

test('a pasta de trabalho fica salva em cada conversa',()=>{
  const html=page.chatPage('n',{});
  assert.ok(html.includes("trabalho:fdWork||''"),'conversa nova guarda a pasta escolhida');
  assert.ok(html.includes('c.trabalho=fdWork;persist();'),'trocar a pasta grava na conversa');
  assert.ok(html.includes("fdWork=c.trabalho!==undefined?c.trabalho:(fdCfg.trabalho||'');"),'abrir a conversa restaura a pasta dela');
});

test('cabeçalho e barra da mensagem cabem com a pasta de trabalho visível',()=>{
  const html=page.chatPage('n',{});
  assert.match(html,/\.model\{[^}]*min-width:min\(12rem,35%\)/);
  assert.match(html,/\.tools\{[^}]*flex-wrap:wrap/);
  assert.match(html,/#folders-work\{max-width:11rem/);
  assert.match(html,/header nav\{[^}]*flex:none/);
  assert.match(html,/header nav button\{white-space:nowrap\}/);
});

test('copiar funciona por http na rede, onde o navegador não oferece navigator.clipboard',async()=>{
  const script=page.chatPage('n',{model:'m',engine:'Strata'}).match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
  const source=script.match(/async function copyText\(text\)\{[\s\S]*?return ok;\}/)[0];
  const run=async(navigator,accepts)=>{let area=null,copied=null;
    const document={activeElement:null,createElement:()=>({select(){},remove(){area=null;}}),body:{appendChild:a=>{area=a;}},execCommand:()=>{if(accepts)copied=area.value;return accepts;}};
    const ok=await new Function('navigator','document',source+';return copyText;')(navigator,document)('a\nb');
    return{ok,copied,left:area};};
  assert.deepEqual(await run({},true),{ok:true,copied:'a\nb',left:null});
  assert.deepEqual(await run({clipboard:{writeText:async()=>{throw Error('negado');}}},true),{ok:true,copied:'a\nb',left:null});
  assert.deepEqual(await run({},false),{ok:false,copied:null,left:null},'sem cópia, o botão avisa');
  let direct=null;assert.equal((await run({clipboard:{writeText:async v=>{direct=v;}}},true)).copied,null);assert.equal(direct,'a\nb');
});

test('a resposta não é mais cortada em 4096 quando o usuário não escolheu um limite',()=>{
  const script=page.chatPage('n',{model:'m',engine:'Strata'}).match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
  const pick=name=>new Function(script.match(new RegExp('function '+name+'\\(.*'))[0]+';return '+name+';')();
  const limit=pick('responseLimit'),migrate=pick('migrateLimit');
  assert.equal(limit(0,131072),undefined,'o motor usa o que sobra do contexto');
  assert.equal(limit(0,0),4096,'motor sem contexto informado');
  assert.equal(limit(8000,131072),8000);
  assert.equal(migrate({maxTokens:4096}).maxTokens,0,'o 4096 gravado era o padrão antigo');
  assert.equal(migrate({maxTokens:4096,limitChosen:true}).maxTokens,4096);
  assert.equal(migrate({maxTokens:2000}).maxTokens,2000);
  assert.deepEqual(migrate({}),{});
  const tell=new Function(script.match(/function limitPrompt\([\s\S]*?espere o usuário[^\n]*/)[0]+';return limitPrompt;')();
  assert.match(tell(8000,131072),/no máximo 8000 tokens.*400 linhas.*parte 1/);
  assert.match(script,/m\.cut&&m\.cutLimit!==0\)meta\.append\(actButton\('Continuar'/);
  assert.match(tell(undefined,131072),/contexto desta conversa tem 131072 tokens.*parte 1/);
  assert.equal(tell(undefined,0),'');
  assert.match(script,/limitPrompt\(responseLimit\(prefs\.maxTokens,maxContext\),maxContext\)/);
  assert.match(script,/max_tokens:responseLimit\(prefs\.maxTokens,maxContext\)/);
});

test('compactar e limpar contexto: o modelo recebe só o que vem depois da marca, com o resumo nas instruções',()=>{
  const html=page.chatPage('n',{model:'m',engine:'Strata'}),script=html.match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
  const part=script.slice(script.indexOf('function lastMark('),script.indexOf('function renderMark('));
  const f=new Function(part+';return {lastMark,summaryPrompt,sentMessages,compactPoint};')();
  const u=content=>({role:'user',content}),a=content=>({role:'assistant',content}),size=m=>m.content.length;
  const plain=[u('1'),a('2'),u('3'),a('4')];
  assert.deepEqual(f.sentMessages(plain),plain);assert.equal(f.summaryPrompt(plain),'');
  assert.equal(f.compactPoint(plain,1000,size),2,'a última troca fica inteira');
  assert.equal(f.compactPoint([u('1'),a('2'),u('3'),a('4'.repeat(500))],1000,size),4,'troca enorme entra no resumo');
  assert.equal(f.compactPoint(plain.slice(0,2),1000,size),2,'uma troca só: resume tudo');
  const packed=[u('1'),a('2'),{role:'mark',kind:'compact',content:'RESUMO'},u('3'),{role:'assistant',content:'',error:'x'},a('4')];
  assert.deepEqual(f.sentMessages(packed).map(m=>m.content),['3','4']);assert.match(f.summaryPrompt(packed),/RESUMO/);
  assert.equal(f.compactPoint(packed,1000,size),6,'não repete a marca no mesmo ponto');
  const cleared=[...packed,{role:'mark',kind:'clear',content:''}];
  assert.deepEqual(f.sentMessages(cleared),[]);assert.equal(f.summaryPrompt(cleared),'','limpar também esquece o resumo');
  const words=new Function(script.match(/function summaryWords.*/)[0]+';return summaryWords;')();
  assert.deepEqual([words(1000),words(8000),words(120000)],[150,1200,2500],'o resumo tem tamanho pedido');
  assert.match(script,/tokensOf\(text\)>before\*0\.7/);
  assert.match(html,/id="compact"/);assert.match(html,/id="clear-context"/);
  assert.match(script,/for\(const m of sentMessages\(c\.messages\)\)history\.push/);
  assert.match(script,/data-unmark/);
});

test('a conversa mostra a duração em minutos e o horário, com a data quando não é hoje',()=>{
  const script=page.chatPage('n',{model:'m',engine:'Strata'}).match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
  const f=new Function(script.match(/function durationText[\s\S]*?(?=function whenEl)/)[0]+';return {durationText,whenText};')();
  assert.equal(f.durationText(1328.3),'22 min 8 s');assert.equal(f.durationText(3.14),'3,1 s');
  assert.equal(f.durationText(59.97),'1 min');assert.equal(f.durationText(3725),'1 h 2 min');assert.equal(f.durationText(0),'');
  const at=new Date(2026,11,29,14,5).getTime();
  assert.equal(f.whenText(at,new Date(2026,11,29,20,0).getTime()),'14:05');
  assert.match(f.whenText(at,new Date(2026,11,30,1,0).getTime()),/^29\/12\/2026 14:05$/);
  assert.equal(f.whenText(undefined),'','conversa antiga não tem horário');
});
