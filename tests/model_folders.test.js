'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const core=require('../build/app/model_folders_core.js');
const {createModelFolders}=require('../build/app/model_folders.js');

test('config das pastas',()=>{
  assert.deepEqual(core.normalizeFoldersConfig(null),{enabled:false,defaultOn:false,network:false,mode:'aprovar',list:[],work:null});
  const c=core.normalizeFoldersConfig({enabled:true,mode:'automatico',list:[{path:'C:\\Docs',write:true},{path:'c:\\docs',write:false},{path:'relativo'},{path:''},{path:'D:\\Fotos',write:'sim'}]});
  assert.equal(c.enabled,true);assert.equal(c.mode,'automatico');
  assert.deepEqual(c.list,[{path:'C:\\Docs',write:true},{path:'D:\\Fotos',write:false}]);
});

test('apelidos sem caminho completo',()=>{
  const a=core.aliasesOf([{path:'C:\\Users\\x\\Docs',write:true},{path:'D:\\Trabalho\\Docs',write:false},{path:'E:\\',write:false}]);
  assert.deepEqual(a.map(x=>x.alias),['Docs','Docs (2)','E']);
});

test('caminho do modelo: só dentro da pasta',()=>{
  assert.deepEqual(core.splitModelPath('Docs/a/b.txt'),{alias:'Docs',rest:['a','b.txt']});
  assert.deepEqual(core.splitModelPath('/Docs\\a\\.\\b.txt'),{alias:'Docs',rest:['a','b.txt']});
  assert.deepEqual(core.splitModelPath('Docs'),{alias:'Docs',rest:[]});
  for(const bad of ['C:\\Windows','c:/x','\\\\servidor\\x','Docs/../..','Docs/a/../../x','Docs/con.txt','Docs/a:b','Docs/fim.','Docs/NUL','Docs/x\u0000y'])assert.throws(()=>core.splitModelPath(bad),/fora|inválido|não é permitido/,bad);
});

test('binário e textos de gravação',()=>{
  assert.equal(core.looksBinary(Buffer.from([65,0,66])),true);
  assert.equal(core.looksBinary(Buffer.from('olá','utf8')),false);
  assert.equal(core.describeWrite('Docs/a.md',120,false),'criar o arquivo Docs/a.md (120 caracteres)');
  assert.equal(core.describeWrite('Docs/a.md',5,true),'substituir o arquivo Docs/a.md (5 caracteres; a versão atual vai para a Lixeira)');
});

function setup(write=true,mode='aprovar'){
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'pastas-'));
  const root=path.join(base,'Docs');const outside=path.join(base,'Segredo');
  fs.mkdirSync(path.join(root,'sub'),{recursive:true});fs.mkdirSync(outside);
  fs.writeFileSync(path.join(root,'a.txt'),'linha um\nlinha dois com Llama\nlinha três\n');
  fs.writeFileSync(path.join(root,'sub','b.md'),'# B\nnada aqui\n');
  fs.writeFileSync(path.join(root,'img.bin'),Buffer.from([1,2,0,3]));
  fs.writeFileSync(path.join(outside,'senha.txt'),'segredo');
  fs.symlinkSync(outside,path.join(root,'atalho'),'junction');
  const trashed=[];
  const cfg={enabled:true,defaultOn:false,network:false,mode,list:[{path:root,write}]};
  const f=createModelFolders(()=>cfg,{trash:async p=>{trashed.push(fs.readFileSync(p,'utf8'));fs.rmSync(p);}});
  const act=(tool,args,extra={})=>f.act({tool,args,conversa:'c1',max:6000,...extra},'local').then(r=>({ok:true,...r}),e=>({ok:false,status:e.status,error:e.message,aprovacao:e.aprovacao}));
  return {base,root,outside,act,trashed,f,cfg};
}

test('listar, ler em partes, buscar',async()=>{
  const {act,base}=setup();
  let r=await act('folder_list',{});assert.ok(r.ok);assert.match(r.text,/Docs \(leitura e gravação\)/);assert.ok(!r.text.includes(base),'sem caminho completo');
  r=await act('folder_list',{path:'Docs'});assert.match(r.text,/sub\//);assert.match(r.text,/a\.txt/);assert.equal(r.step,'Listou Docs');
  r=await act('file_read',{path:'Docs/a.txt',from_line:2});assert.ok(r.ok,r.error);assert.match(r.text,/2: linha dois com Llama/);assert.ok(!r.text.includes('linha um'));
  r=await act('file_read',{path:'Docs/img.bin'});assert.equal(r.ok,false);assert.match(r.error,/não é texto/);
  r=await act('file_search',{query:'llama'});assert.ok(r.ok);assert.match(r.text,/Docs\/a\.txt:2: linha dois com Llama/);
  r=await act('file_search',{path:'Docs',query:'b.md'});assert.match(r.text,/Docs\/sub\/b\.md/);
});

test('junção para fora e caminhos ruins são recusados',async()=>{
  const {act}=setup();
  for(const p of ['Docs/atalho/senha.txt','Docs/../Segredo/senha.txt','Outra/x.txt'])assert.equal((await act('file_read',{path:p})).ok,false,p);
  const r=await act('folder_list',{path:'Docs/atalho'});assert.equal(r.ok,false);assert.match(r.error,/fora/);
  const w=await act('file_write',{path:'Docs/atalho/novo.txt',content:'x'},{modo:'automatico'});assert.equal(w.ok,false);
});

test('gravar: aprovação presa ao conteúdo, substituir manda para a lixeira',async()=>{
  const {act,root,trashed}=setup();
  let r=await act('file_write',{path:'Docs/novo/c.txt',content:'oi'});
  assert.equal(r.status,428);assert.equal(r.aprovacao.descricao,'criar o arquivo Docs/novo/c.txt (2 caracteres)');
  const id=r.aprovacao.id;
  r=await act('file_write',{path:'Docs/novo/c.txt',content:'outro'},{aprovado:id});assert.equal(r.status,428,'outro conteúdo pede de novo');
  r=await act('file_write',{path:'Docs/novo/c.txt',content:'oi'},{aprovado:id,conversa:'c2'});assert.equal(r.status,428,'outra conversa pede de novo');
  r=await act('file_write',{path:'Docs/novo/c.txt',content:'oi'},{aprovado:id});assert.ok(r.ok,r.error);assert.equal(fs.readFileSync(path.join(root,'novo','c.txt'),'utf8'),'oi');
  r=await act('file_write',{path:'Docs/a.txt',content:'novo'},{modo:'automatico'});assert.ok(r.ok,r.error);
  assert.deepEqual(trashed,['linha um\nlinha dois com Llama\nlinha três\n']);assert.equal(fs.readFileSync(path.join(root,'a.txt'),'utf8'),'novo');
  assert.match(r.step,/Substituiu Docs\/a\.txt/);
  r=await act('folder_create',{path:'Docs/nova/pasta'});assert.ok(r.ok,r.error);assert.ok(fs.statSync(path.join(root,'nova','pasta')).isDirectory());
});

test('pasta só leitura, desligado e rede',async()=>{
  const {act,f,cfg}=setup(false,'automatico');
  assert.match((await act('file_write',{path:'Docs/x.txt',content:'x'})).error,/só leitura/);
  assert.match((await act('folder_create',{path:'Docs/y'})).error,/só leitura/);
  assert.equal(f.config('rede').allowed,false);
  assert.equal((await f.act({tool:'folder_list',args:{},conversa:'c'},'rede').catch(e=>e)).status,403);
  cfg.enabled=false;assert.equal((await act('folder_list',{})).status,403);
});

test('limites: arquivo grande e conteúdo grande',async()=>{
  const {act,root}=setup(true,'automatico');
  fs.writeFileSync(path.join(root,'grande.txt'),Buffer.alloc(6*1024*1024,97));
  assert.match((await act('file_read',{path:'Docs/grande.txt'})).error,/grande/);
  assert.match((await act('file_write',{path:'Docs/g.txt',content:'x'.repeat(1024*1024+1)})).error,/grande/);
});

test('Configurações tem a seção Pastas do modelo',()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','src','index.html'),'utf8');
  for(const id of ['model-folders-card','folders-badge','folders-enabled','folders-default','folders-mode','folders-network','folders-list','folders-add','folders-message'])assert.match(html,new RegExp('id="'+id+'"'),id);
  assert.match(html,/11 · PASTAS DO MODELO/);
  const r=fs.readFileSync(path.join(__dirname,'..','src','renderer.ts'),'utf8');
  for(const s of ['fillFolders(s)','foldersSet({mode:','foldersAdd()','foldersRemove(','foldersWrite('])assert.ok(r.includes(s),s);
  const m=fs.readFileSync(path.join(__dirname,'..','src','main.ts'),'utf8');
  for(const s of ["ipcMain.handle('folders-set'","ipcMain.handle('folders-add'","ipcMain.handle('folders-remove'","ipcMain.handle('folders-write'",'folders:modelFolders','folders:foldersState()'])assert.ok(m.includes(s),s);
  const p=fs.readFileSync(path.join(__dirname,'..','src','preload.ts'),'utf8');
  for(const s of ['foldersSet:','foldersAdd:','foldersRemove:','foldersWrite:'])assert.ok(p.includes(s),s);
});

test('revisão: erro do sistema não mostra o caminho completo',async()=>{
  const {act,base}=setup(true,'automatico');
  for(const [tool,args] of [['file_write',{path:'Docs/a.txt/x.md',content:'x'}],['folder_create',{path:'Docs/a.txt/sub'}]]){
    const r=await act(tool,args);assert.equal(r.ok,false,tool);
    assert.ok(!r.error.includes(base)&&!/[A-Za-z]:\\/.test(r.error),'sem caminho: '+r.error);
    assert.match(r.error,/Docs\/a\.txt/);
  }
});

test('revisão: .git, .vscode, executáveis e caracteres de direção recusados',async()=>{
  const {act}=setup(true,'automatico');
  for(const p of ['Docs/.git/config','Docs/sub/.GIT/hooks/pre-commit','Docs/.vscode/tasks.json','Docs/run.bat','Docs/x.PS1','Docs/a.js','Docs/l.url','Docs/s.hta','Docs/p.cmd'])
    assert.match((await act('file_write',{path:p,content:'x'})).error,/não é permitido/,p);
  assert.match((await act('folder_create',{path:'Docs/.git'})).error,/não é permitido/);
  assert.throws(()=>core.splitModelPath('Docs/notas\u202Etxt.bat'),/não é permitido/);
  assert.ok((await act('file_write',{path:'Docs/notas.md',content:'ok'})).ok);
});

test('revisão: pasta só leitura dentro de pasta com gravação continua só leitura',async()=>{
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'aninhada-'));const outer=path.join(base,'Projetos'),inner=path.join(outer,'cliente');
  fs.mkdirSync(inner,{recursive:true});
  const f=createModelFolders(()=>({enabled:true,mode:'automatico',list:[{path:outer,write:true},{path:inner,write:false}]}),{trash:async()=>{}});
  const r=await f.act({tool:'file_write',args:{path:'Projetos/cliente/a.md',content:'x'},conversa:'c'},'local').catch(e=>e);
  assert.match(r.message,/só leitura/);assert.ok(!fs.existsSync(path.join(inner,'a.md')));
  const c=await f.act({tool:'folder_create',args:{path:'Projetos/cliente/nova'},conversa:'c'},'local').catch(e=>e);assert.match(c.message,/só leitura/);
  assert.ok((await f.act({tool:'file_write',args:{path:'Projetos/b.md',content:'x'},conversa:'c'},'local')).text);
});

test('revisão: aprovação mostra o começo do conteúdo',async()=>{
  const {act}=setup();
  const r=await act('file_write',{path:'Docs/n.md',content:Array.from({length:30},(_,i)=>'linha '+(i+1)).join('\n')});
  assert.equal(r.status,428);assert.match(r.aprovacao.previa,/^linha 1\nlinha 2/);assert.ok(!r.aprovacao.previa.includes('linha 21'));assert.match(r.aprovacao.previa,/mais 10 linhas/);
});

test('revisão: busca para com o sinal e com o orçamento',async()=>{
  const {f}=setup(true,'automatico');
  const ac=new AbortController();ac.abort();
  const r=await f.act({tool:'file_search',args:{query:'linha'},conversa:'c'},'local',ac.signal).catch(e=>e);
  assert.equal(r.name,'AbortError');
});

test('revisão: Configurações recusa pastas do motor e do Strata',()=>{
  const m=fs.readFileSync(path.join(__dirname,'..','src','main.ts'),'utf8');
  assert.ok(m.includes('Essa pasta tem programas que o launcher executa'),'recusa pastas de motores');
});

test('pasta de trabalho: caminhos sem apelido são lidos dentro dela',async()=>{
  assert.equal(core.applyWorkFolder('notas/a.md',['Projeto','Arquivo'],'Projeto'),'Projeto/notas/a.md');
  assert.equal(core.applyWorkFolder('Arquivo/x.txt',['Projeto','Arquivo'],'Projeto'),'Arquivo/x.txt');
  assert.equal(core.applyWorkFolder('arquivo/x.txt',['Projeto','Arquivo'],'Projeto'),'arquivo/x.txt');
  assert.equal(core.applyWorkFolder('notas/a.md',['Projeto'],null),'notas/a.md');
  assert.equal(core.normalizeFoldersConfig({list:[{path:'C:\\A'}],work:'c:\\a'}).work,'C:\\A');
  assert.equal(core.normalizeFoldersConfig({list:[{path:'C:\\A'}],work:'C:\\B'}).work,null);
  const s=setup(true,'automatico');s.cfg.list.push({path:s.outside,write:false});
  let r=await s.act('file_read',{path:'a.txt'},{trabalho:'Docs'});
  assert.ok(r.ok,r.error);assert.match(r.text,/linha dois com Llama/);
  r=await s.act('folder_list',{},{trabalho:'Docs'});
  assert.ok(r.ok,r.error);assert.match(r.text,/a\.txt/);assert.match(r.text,/Outras pastas liberadas: Segredo\s*$/);
  r=await s.act('file_read',{path:'senha.txt'},{trabalho:'Sumiu'});
  assert.equal(r.ok,false);assert.equal(r.error,'A pasta de trabalho Sumiu não está mais liberada.');
  s.cfg.work=s.root;
  assert.equal(s.f.config('local').trabalho,'Docs');
  r=await s.act('file_read',{path:'sub/b.md'});
  assert.ok(r.ok,r.error);assert.match(r.text,/nada aqui/);
  r=await s.act('file_read',{path:'Segredo/senha.txt'});
  assert.ok(r.ok,r.error);assert.match(r.text,/segredo/);
});

test('pasta de trabalho na página e em Configurações',()=>{
  const html=require('../build/app/chat_page.js').chatPage('n',{});
  assert.match(html,/id="folders-work"/);
  assert.match(html,/trabalho:/);
  const index=fs.readFileSync(path.join(__dirname,'..','src','index.html'),'utf8');
  assert.match(index,/id="folders-work"/);assert.match(index,/Pasta de trabalho padrão/);
});
