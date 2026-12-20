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
  assert.equal(hv.helpVideoUrl('a-b_1.0.mp4'),hv.VIDEOS_BASE+'a-b_1.0.mp4');
  for(const bad of ['../x.mp4','x.mov','a/b.mp4','','..mp4x',42,null]) assert.equal(hv.helpVideoUrl(bad),null,String(bad));
  assert.equal(hv.VIDEOS_LIST_URL,'https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/videos.json');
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
  assert.equal(v.url,hv.VIDEOS_BASE+'a.mp4');
  const [w]=hv.parseHelpVideos(list([entry({title:{'pt-BR':'A'}})]),'en','0.43.0');
  assert.equal(w.title,'A');
  assert.equal(w.url,hv.VIDEOS_BASE+'a-en.mp4');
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
  assert.match(open[0],/helpVideoUrl|VIDEOS_BASE/);
  const preload=read('src/preload.ts');
  assert.match(preload,/helpVideos:/);
  assert.match(preload,/openHelpVideo:/);
});
