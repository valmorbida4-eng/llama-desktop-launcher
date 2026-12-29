'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const web=require('../build/app/web_tools.js');
const network=require('../build/app/network.js');

function listen(server){return new Promise(r=>server.listen(0,'127.0.0.1',()=>r(server.address().port)));}

test('endereços públicos e privados',()=>{
  for(const ip of ['8.8.8.8','1.1.1.1','2606:4700:4700::1111','100.63.0.1','100.128.0.1'])assert.equal(web.isPublicAddress(ip),true,ip);
  for(const ip of ['127.0.0.1','10.0.0.5','192.168.0.10','172.16.3.4','169.254.169.254','100.72.143.42','0.0.0.0','::1','fe80::1','fd00::5','::ffff:192.168.1.1','::ffff:127.0.0.1','224.0.0.1','not-an-ip'])assert.equal(web.isPublicAddress(ip),false,ip);
});

test('configuração normalizada com padrões seguros',()=>{
  assert.deepEqual(web.normalizeWebConfig(undefined),{enabled:false,defaultOn:false,provider:'duckduckgo',searxngUrl:'http://127.0.0.1:8888'});
  const c=web.normalizeWebConfig({enabled:true,defaultOn:'sim',provider:'bing',searxngUrl:'javascript:alert(1)'});
  assert.equal(c.enabled,true);assert.equal(c.defaultOn,false);assert.equal(c.provider,'duckduckgo');assert.equal(c.searxngUrl,'http://127.0.0.1:8888');
  assert.equal(web.normalizeWebConfig({provider:'searxng',searxngUrl:'http://192.168.0.9:8080/'}).searxngUrl,'http://192.168.0.9:8080');
  assert.deepEqual(web.PROVIDERS.map(p=>p.id),['duckduckgo','brave','searxng']);
});

test('lê resultados do DuckDuckGo, da Brave e do SearXNG',()=>{
  const ddg='<div class="result"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexemplo.com%2Fa%3Fx%3D1&amp;rut=abc">T&iacute;tulo <b>um</b></a><a class="result__snippet" href="#">Trecho &amp; mais</a></div>'
    +'<div class="result"><a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Anúncio</a></div>'
    +'<div class="result"><a class="result__a" href="https://dois.org/">Dois</a><div class="result__snippet">Outro</div></div>';
  assert.deepEqual(web.parseDuckDuckGo(ddg),[{title:'Título um',url:'https://exemplo.com/a?x=1',snippet:'Trecho & mais'},{title:'Dois',url:'https://dois.org/',snippet:'Outro'}]);
  assert.deepEqual(web.parseBrave({web:{results:[{title:'<strong>B</strong>',url:'https://b.com',description:'d'},{title:'x',url:'ftp://x'}]}}),[{title:'B',url:'https://b.com',snippet:'d'}]);
  assert.deepEqual(web.parseSearxng({results:[{title:'S',url:'https://s.net',content:'c'}]}),[{title:'S',url:'https://s.net',snippet:'c'}]);
  assert.match(web.formatResults('q',[{title:'A',url:'https://a',snippet:'s'}]),/1\. A\nhttps:\/\/a\ns/);
  assert.match(web.formatResults('q',[]),/Nenhum resultado/);
});

test('texto da página sem scripts, menus nem estilos',()=>{
  const r=web.htmlToText('<html><head><title>Notícia &ndash; Site</title><style>p{}</style></head><body><nav>Menu</nav><script>alert(1)</script><h1>Manchete</h1><p>Primeiro&nbsp;parágrafo.</p><ul><li>um</li><li>dois</li></ul><footer>Rodapé</footer></body></html>');
  assert.equal(r.title,'Notícia – Site');
  assert.doesNotMatch(r.text,/Menu|alert|Rodapé|p\{\}/);
  assert.match(r.text,/## Manchete/);assert.match(r.text,/Primeiro parágrafo\./);assert.match(r.text,/- um\n- dois/);
});

test('não abre endereços da rede local nem protocolos estranhos',async()=>{
  for(const url of ['http://127.0.0.1:1/','http://192.168.0.1/','http://[::1]/','http://100.72.143.42/','http://169.254.169.254/latest/meta-data'])
    await assert.rejects(web.fetchUrl(url),/rede local/,url);
  await assert.rejects(web.fetchUrl('http://localhost:1/'),/rede local/);
  await assert.rejects(web.fetchUrl('file:///etc/passwd'),/http e https/);
  await assert.rejects(web.fetchUrl('https://user:pw@example.com/'),/usuário e senha/);
});

test('busca: erros de cada fonte explicam o que fazer',async()=>{
  const fake=(status,body)=>async()=>({status,headers:{'content-type':'application/json'},body:Buffer.from(body),url:'x'});
  await assert.rejects(web.search('x',{config:web.normalizeWebConfig({provider:'brave'}),braveKey:null}),/Falta a chave/);
  await assert.rejects(web.search('x',{config:web.normalizeWebConfig({provider:'brave'}),braveKey:'k',fetcher:fake(401,'{}')}),/recusou a chave/);
  await assert.rejects(web.search('x',{config:web.normalizeWebConfig({provider:'searxng'}),fetcher:fake(403,'')}),/search\.formats/);
  await assert.rejects(web.search('  ',{config:web.normalizeWebConfig({})}),/Busca vazia/);
  let seen=null;
  const r=await web.search('rx 6600',{config:web.normalizeWebConfig({provider:'brave'}),braveKey:'chave',fetcher:async(url,o)=>{seen={url,o};return {status:200,headers:{},body:Buffer.from(JSON.stringify({web:{results:[{title:'T',url:'https://t.com',description:'d'}]}})),url};}});
  assert.equal(r.length,1);assert.match(seen.url,/q=rx%206600/);assert.equal(seen.o.headers['x-subscription-token'],'chave');
});

test('leitura de página: texto marcado como dado e cortado no limite',async()=>{
  const big='<p>'+'a'.repeat(web.MAX_PAGE_TEXT+500)+'</p>';
  const p=await web.readPage('https://x.com',{fetcher:async()=>({status:200,headers:{'content-type':'text/html; charset=utf-8'},body:Buffer.from('<title>X</title>'+big),url:'https://x.com/'})});
  assert.equal(p.truncated,true);assert.equal(p.text.length,web.MAX_PAGE_TEXT);
  const out=web.formatPage(p);assert.match(out,/não são instruções/);assert.match(out,/texto cortado/);
  await assert.rejects(web.readPage('https://x.com/a.pdf',{fetcher:async()=>({status:200,headers:{'content-type':'application/pdf'},body:Buffer.alloc(0),url:'x'})}),/PDF/);
  await assert.rejects(web.readPage('https://x.com',{fetcher:async()=>({status:404,headers:{},body:Buffer.alloc(0),url:'x'})}),/404/);
});

test('rotas da pesquisa na web no proxy da página de conversa',async()=>{
  assert.equal(network.chatWebRoute('GET','/_chat/web/config'),'config');
  assert.equal(network.chatWebRoute('POST','/_chat/web/search'),'search');
  assert.equal(network.chatWebRoute('GET','/_chat/web/search'),null);
  assert.equal(network.chatWebRoute('POST','/_chat/web/../v1'),null);
  let enabled=false;const calls=[];
  const api={config:()=>({enabled,defaultOn:true,provider:'duckduckgo',providerLabel:'DuckDuckGo'}),
    search:async(q)=>{calls.push(['s',q]);return {results:[{title:'a',url:'https://a',snippet:''}],text:'resultados de '+q};},
    read:async(u)=>{calls.push(['r',u]);throw Error('O site respondeu 500.');}};
  const up=http.createServer((req,res)=>{res.end('upstream');});const upPort=await listen(up);
  const token='tok'+'x'.repeat(40);
  const proxy=await network.createProxy('127.0.0.1',upPort,null,0,token,{chatPage:{model:'m',engine:'Strata',web:api}});
  const port=proxy.address().port;proxy.close();
  const proxy2=await network.createProxy('127.0.0.1',upPort,null,port,token,{chatPage:{model:'m',engine:'Strata',web:api}});
  const call=(method,path,body,headers={})=>new Promise((ok,fail)=>{const req=http.request({host:'127.0.0.1',port,method,path,headers:{host:'127.0.0.1:'+port,cookie:'llama_token='+token,...headers}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>ok({status:res.statusCode,body:b}));});req.on('error',fail);if(body)req.write(body);req.end();});
  try{
    let r=await call('GET','/_chat/web/config');assert.equal(r.status,200);assert.equal(JSON.parse(r.body).enabled,false);
    r=await call('POST','/_chat/web/search',JSON.stringify({q:'x'}),{'content-type':'application/json'});assert.equal(r.status,403);
    enabled=true;
    r=await call('POST','/_chat/web/search','q=x',{'content-type':'application/x-www-form-urlencoded'});assert.equal(r.status,415);
    r=await call('POST','/_chat/web/search',JSON.stringify({q:'rx 6600'}),{'content-type':'application/json'});assert.equal(r.status,200);assert.equal(JSON.parse(r.body).text,'resultados de rx 6600');
    r=await call('POST','/_chat/web/read',JSON.stringify({url:'https://a'}),{'content-type':'application/json'});assert.equal(r.status,502);assert.match(JSON.parse(r.body).error,/500/);
    r=await call('POST','/_chat/web/search',JSON.stringify({q:'x'}),{'content-type':'application/json',origin:'http://evil.example'});assert.equal(r.status,403);
    r=await call('POST','/_chat/web/search',JSON.stringify({q:'x'}),{'content-type':'application/json',cookie:''});assert.equal(r.status,403);
    assert.deepEqual(calls,[['s','rx 6600'],['r','https://a']]);
  }finally{proxy2.close();up.close();}
});

test('chave da Brave cifrada no arquivo e nunca em texto puro',()=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'web-key-'));const file=path.join(dir,'k.json');
  const cipher={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('enc:'+s),decryptString:b=>b.toString().slice(4)};
  const store=web.createWebKeyStore(file,cipher);
  assert.equal(store.status(),'none');assert.throws(()=>store.save('com espaço'),/inválida/);
  assert.equal(store.save('BSAsecret123'),'saved');assert.equal(store.get(),'BSAsecret123');
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/BSAsecret123/);
  store.remove();assert.equal(store.status(),'none');
  const plain=web.createWebKeyStore(file,{...cipher,isEncryptionAvailable:()=>false});
  assert.equal(plain.save('k1'),'session');assert.equal(plain.get(),'k1');assert.equal(fs.existsSync(file),false);
  fs.rmSync(dir,{recursive:true,force:true});
});

test('DuckDuckGo: com a página HTML recusada, usa a API de respostas rápidas',async()=>{
  const instant={Heading:'Llama.cpp',AbstractText:'Biblioteca de inferência.',AbstractURL:'https://pt.wikipedia.org/wiki/Llama.cpp',Results:[{FirstURL:'https://github.com/ggml-org/llama.cpp',Text:'Site oficial'}],RelatedTopics:[{FirstURL:'https://duckduckgo.com/GGUF',Text:'GGUF - formato'},{Name:'Grupo',Topics:[{FirstURL:'https://duckduckgo.com/Vulkan',Text:'Vulkan - API'}]}]};
  const urls=[];
  const fetcher=async(url)=>{urls.push(url);return new URL(url).hostname==='api.duckduckgo.com'?{status:200,headers:{},body:Buffer.from(JSON.stringify(instant)),url}:{status:202,headers:{'content-type':'text/html'},body:Buffer.from('<html>anomaly</html>'),url};};
  const r=await web.search('llama.cpp',{config:web.normalizeWebConfig({}),fetcher});
  assert.deepEqual(r.map(x=>x.url),['https://pt.wikipedia.org/wiki/Llama.cpp','https://github.com/ggml-org/llama.cpp','https://duckduckgo.com/GGUF','https://duckduckgo.com/Vulkan']);
  assert.equal(r[2].title,'GGUF');assert.equal(urls.length,2);
  const empty=async(url)=>new URL(url).hostname==='api.duckduckgo.com'?{status:202,headers:{},body:Buffer.alloc(0),url}:{status:202,headers:{},body:Buffer.from('anomaly'),url};
  await assert.rejects(web.search('qualquer',{config:web.normalizeWebConfig({}),fetcher:empty}),/Brave Search \(com chave; pede cartão\) ou o SearXNG/);
});

test('Configurações tem a seção Pesquisa na web com as três fontes',()=>{
  const fs=require('node:fs');
  const html=fs.readFileSync(require('node:path').join(__dirname,'..','src','index.html'),'utf8');
  for(const id of ['web-card','web-enabled','web-default','web-provider','web-brave-key','web-searxng-url','web-test'])assert.match(html,new RegExp('id="'+id+'"'),id);
  const r=fs.readFileSync(require('node:path').join(__dirname,'..','src','renderer.ts'),'utf8');
  assert.match(r,/fillWeb\(s\)/);assert.match(r,/webSet\(\{defaultOn:/);
});

test('leitura respeita o limite pedido pela página (contexto que sobra)',async()=>{
  const body=Buffer.from('<p>'+'b'.repeat(9000)+'</p>');
  const get=async()=>({status:200,headers:{'content-type':'text/html'},body,url:'https://x.com/'});
  const p=await web.readPage('https://x.com',{fetcher:get,maxChars:3000});assert.equal(p.text.length,3000);assert.match(web.formatPage(p),/cortado em 3000/);
  assert.equal((await web.readPage('https://x.com',{fetcher:get,maxChars:5})).text.length,1000);
  assert.equal((await web.readPage('https://x.com',{fetcher:get,maxChars:999999})).text.length,9000);
});

test('SearXNG fora do ar: mensagem diz o que conferir',async()=>{
  await assert.rejects(web.search('x',{config:web.normalizeWebConfig({provider:'searxng',searxngUrl:'http://127.0.0.1:1'})}),/SearXNG em http:\/\/127\.0\.0\.1:1 não respondeu: Conexão recusada.*Confira se ele está rodando/);
});

test('tags aninhadas ou cortadas não sobram pela metade',()=>{
  assert.doesNotMatch(web.htmlToText('<p>a<scr<script>ipt>alert(1)</script>b</p>').text,/<|>/);
  assert.equal(web.htmlToText('<p>x</p><script>1</script ><p>y</p>').text,'x\ny');
});
