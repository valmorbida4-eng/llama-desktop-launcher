'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const hv=require('../build/app/help_videos.js');

const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const entry=(over={})=>({id:'a',title:{'pt-BR':'Título','en':'Title'},duration:191,version:'0.42.0',files:{'pt-BR':'a.mp4','en':'a-en.mp4'},...over});
const list=videos=>JSON.stringify({videos});

test('monta a URL só para nomes seguros',()=>{
  assert.equal(hv.helpVideoUrl('a-b_1.0.mp4'),hv.VIDEOS_BASE+'videos-ajuda/a-b_1.0.mp4');
  assert.equal(hv.helpVideoUrl('a.mp4','videos-ajuda-0.44'),hv.VIDEOS_BASE+'videos-ajuda-0.44/a.mp4');
  for(const bad of ['v0.44.0','../x','videos-ajuda/..','',null,3]) assert.equal(hv.helpVideoUrl('a.mp4',bad),null,String(bad));
  for(const bad of ['../x.mp4','x.mov','a/b.mp4','','..mp4x',42,null]) assert.equal(hv.helpVideoUrl(bad),null,String(bad));
  assert.equal(hv.VIDEOS_LIST_URL,'https://raw.githubusercontent.com/valmorbida4-eng/llama-desktop-launcher/main/docs/help-videos.json');
});

test('descarta entradas inválidas',()=>{
  const out=hv.parseHelpVideos(list([
    entry({id:'ok'}),
    entry({id:''}),
    entry({id:'sem-arquivos',files:undefined}),
    entry({id:'neg',duration:-1}),
    entry({id:'texto',duration:'3'}),
    entry({id:'versao',version:'1.2'}),
    entry({id:'arquivo',files:{'pt-BR':'../a.mp4'}}),
    entry({id:'sem-titulo',title:{}}),
  ]),'pt-BR','0.43.0');
  assert.deepEqual(out.map(v=>v.id),['ok']);
  assert.throws(()=>hv.parseHelpVideos('{','pt-BR','0.43.0'),/Lista de vídeos inválida\./);
  assert.throws(()=>hv.parseHelpVideos('{"videos":3}','pt-BR','0.43.0'),/Lista de vídeos inválida\./);
});

test('usa o idioma e cai para pt-BR',()=>{
  const [v]=hv.parseHelpVideos(list([entry({title:{'pt-BR':'A','en':'B'},files:{'pt-BR':'a.mp4'}})]),'en','0.43.0');
  assert.equal(v.title,'B');
  assert.equal(v.url,hv.VIDEOS_BASE+'videos-ajuda/a.mp4');
  const [w]=hv.parseHelpVideos(list([entry({title:{'pt-BR':'A'}})]),'en','0.43.0');
  assert.equal(w.title,'A');
  assert.equal(w.url,hv.VIDEOS_BASE+'videos-ajuda/a-en.mp4');
});

test('escolhe por versão',()=>{
  const out=hv.parseHelpVideos(list([
    entry({id:'x',version:'0.42.0'}),entry({id:'x',version:'0.43.0'}),entry({id:'x',version:'0.44.0'}),
    entry({id:'y',version:'0.44.0'}),entry({id:'y',version:'0.45.0'}),
  ]),'pt-BR','0.43.0');
  assert.deepEqual(out.map(v=>[v.id,v.version,v.newer]),[['y','0.45.0',true],['x','0.43.0',false]]);
  const tie=hv.parseHelpVideos(list([entry({id:'p',version:'0.42.0'}),entry({id:'q',version:'0.42.0'})]),'pt-BR','0.43.0');
  assert.deepEqual(tie.map(v=>v.id),['p','q']);
});

test('prazo e limite',async()=>{
  const calls=[];
  const fail=await hv.fetchHelpVideos('pt-BR','0.43.0',async(...a)=>{calls.push(a);throw Error('offline');});
  assert.deepEqual(fail,{ok:false,error:'Não foi possível carregar a lista de vídeos.'});
  assert.deepEqual(calls[0],[hv.VIDEOS_LIST_URL,262144,10000]);
  const good=await hv.fetchHelpVideos('pt-BR','0.43.0',async()=>list([entry()]));
  assert.equal(good.ok,true);
  assert.equal(good.videos.length,1);
  const broken=await hv.fetchHelpVideos('pt-BR','0.43.0',async()=>'nada');
  assert.equal(broken.ok,false);
});

test('CSP libera só o GitHub para vídeo',()=>{
  const html=read('src/index.html');
  assert.match(html,/media-src https:\/\/github\.com https:\/\/objects\.githubusercontent\.com https:\/\/release-assets\.githubusercontent\.com/);
  assert.doesNotMatch(html,/connect-src/);
});

test('IPC dos vídeos',()=>{
  const main=read('src/main.ts');
  assert.match(main,/ipcMain\.handle\('help-videos'/);
  const open=main.match(/ipcMain\.handle\('open-help-video'[^\n]*/);
  assert.ok(open,'falta open-help-video');
  assert.match(open[0],/isHelpVideoUrl/);
  const preload=read('src/preload.ts');
  assert.match(preload,/helpVideos:/);
  assert.match(preload,/openHelpVideo:/);
});

// v0.43.1
const {EventEmitter}=require('node:events');
function fakeGet(plan){
  // plan: lista de respostas {status, location?, chunks?: Buffer[], hang?: true}
  const calls=[];
  const get=(url,opts,cb)=>{
    const req=new EventEmitter();req.destroyed=false;req.destroy=()=>{req.destroyed=true;};
    calls.push({url,req});
    const p=plan[calls.length-1];
    if(!p.hang)setImmediate(()=>{
      const res=new EventEmitter();res.statusCode=p.status;res.headers={location:p.location};res.resume=()=>{};res.destroy=()=>{res.destroyed=true;};
      cb(res);
      for(const c of p.chunks||[])res.emit('data',c);
      res.emit('end');
    });
    return req;
  };
  return {get,calls};
}

test('leitura junta os bytes antes de decodificar e limita por bytes',async()=>{
  const bytes=Buffer.from('{"t":"Combinações"}','utf8');
  const cut=bytes.indexOf(Buffer.from('ç'))+1; // parte o ç ao meio
  const {get}=fakeGet([{status:200,chunks:[bytes.subarray(0,cut),bytes.subarray(cut)]}]);
  assert.equal(await hv.readLimited('https://x/a',1000,1000,get),'{"t":"Combinações"}');
  const {get:get2}=fakeGet([{status:200,chunks:[Buffer.from('ééééé')]}]); // 10 bytes, 5 caracteres
  await assert.rejects(hv.readLimited('https://x/a',8,1000,get2),/grande demais/);
});

test('leitura segue redirecionamento https e recusa http',async()=>{
  const {get,calls}=fakeGet([{status:302,location:'https://y/b'},{status:200,chunks:[Buffer.from('ok')]}]);
  assert.equal(await hv.readLimited('https://x/a',100,1000,get),'ok');
  assert.equal(calls[1].url,'https://y/b');
  const {get:g2}=fakeGet([{status:302,location:'http://y/b'}]);
  await assert.rejects(hv.readLimited('https://x/a',100,1000,g2));
  const {get:g3}=fakeGet([{status:404}]);
  await assert.rejects(hv.readLimited('https://x/a',100,1000,g3),/HTTP 404/);
});

test('prazo cancela a requisição em andamento',async()=>{
  const {get,calls}=fakeGet([{hang:true}]);
  await assert.rejects(hv.readLimited('https://x/a',100,30,get),/Prazo/);
  assert.equal(calls[0].req.destroyed,true);
});

test('título vazio no idioma cai para o pt-BR',()=>{
  const out=hv.parseHelpVideos(list([entry({title:{'pt-BR':'Título','en':'  '}})]),'en','0.43.0');
  assert.equal(out[0].title,'Título');
});

test('versão com sufixo ainda compara',()=>{
  assert.equal(hv.compareVersions('0.44.1','0.44.0-beta.1'),1);
  assert.equal(hv.compareVersions('0.44.0','0.44.0-beta.1'),0);
  const out=hv.parseHelpVideos(list([entry({version:'0.44.1'})]),'pt-BR','0.44.0-beta.1');
  assert.equal(out[0].newer,true);
});

test('main lê a lista com readLimited (prazo cancela a requisição)',()=>{
  const main=read('src/main.ts');
  assert.match(main,/fetchHelpVideos\(.*,helpVideos\.readLimited\)/);
  assert.doesNotMatch(main,/function readHelpList/);
});

// v0.44.1: lista no repositório, vídeos em releases por versão
test('abre no navegador só endereços das releases de vídeos',()=>{
  assert.equal(hv.isHelpVideoUrl(hv.VIDEOS_BASE+'videos-ajuda-0.44/a.mp4'),true);
  for(const bad of [hv.VIDEOS_BASE+'v0.44.0/a.mp4',hv.VIDEOS_BASE+'videos-ajuda/x/a.mp4',hv.VIDEOS_BASE+'videos-ajuda/a.exe','https://example.com/a.mp4',null])
    assert.equal(hv.isHelpVideoUrl(bad),false,String(bad));
});

test('a lista publicada em docs/help-videos.json é aceita inteira',()=>{
  const text=read('docs/help-videos.json'),raw=JSON.parse(text).videos;
  for(const lang of ['pt-BR','en']){
    const out=hv.parseHelpVideos(text,lang,'99.0.0');
    assert.equal(out.length,new Set(raw.map(v=>v.id)).size);
    assert.ok(out.every(v=>hv.isHelpVideoUrl(v.url)));
  }
});
