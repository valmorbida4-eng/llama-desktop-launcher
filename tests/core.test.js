'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {defaults,argsForModel,validateSettings,recommend,isWithin,scanModels}=require('../build/app/core');
const {assetFor}=require('../build/app/engine');
const network=require('../build/app/network');
const cli=require('../build/app/cli');

test('argumentos densos e MoE preservam cada ajuste',()=>{
  const m={path:'/models/a.gguf',projector:'/models/mmproj.gguf'};
  const a=argsForModel(m,{...defaults,cpuMoe:'34',threads:'6',device:'Vulkan0'},'server',8123);
  assert.deepEqual(a.slice(0,4),['-m',m.path,'-fit','on']);
  assert.ok(a.includes('-ncmoe'));assert.ok(a.includes('34'));
  assert.ok(a.includes('--mmproj'));assert.ok(a.includes('Vulkan0'));
  assert.deepEqual(a.slice(-6),['--host','127.0.0.1','--port','8123','--parallel','1']);
});
test('camadas fixas, -cmoe ou --lazy-mode desligam o -fit',()=>{
  const m={path:'/models/a.gguf'};
  const fit=a=>a[a.indexOf('-fit')+1];
  assert.equal(fit(argsForModel(m,{...defaults,gpuLayers:'999'},'server',8123)),'off');
  const cmoe=argsForModel(m,{...defaults,cpuMoeAll:'on',moeCacheMib:'6800'},'server',8123);
  assert.equal(fit(cmoe),'off');assert.ok(cmoe.includes('-cmoe'));
  const lazy=argsForModel(m,{...defaults,lazyMode:'on'},'server',8123);
  assert.equal(fit(lazy),'off');assert.ok(lazy.includes('--lazy-mode'));
  assert.equal(fit(argsForModel(m,{...defaults,extraArgs:'-cmoe --moe-cache-mib 6800'},'server',8123)),'off');
  assert.equal(fit(argsForModel(m,defaults,'server',8123)),'on');
});
test('parâmetros inválidos não chegam ao processo',()=>{
  assert.throws(()=>validateSettings({...defaults,ubatch:1024,batch:512}),/Microbatch/);
  assert.throws(()=>validateSettings({...defaults,device:'Vulkan0 --host 0.0.0.0'}),/Dispositivo/);
});
test('acesso remoto exige chave e aceita sessões configuradas',()=>{
  const m={path:'C:/models/model.gguf'};
  assert.throws(()=>argsForModel(m,defaults,'server',8080,{host:'192.168.1.3',parallel:2}),/Chave/);
  const a=argsForModel(m,defaults,'server',8080,{host:'192.168.1.3',parallel:2,keyPath:'C:/key.txt'});
  assert.deepEqual(a.slice(-8),['--host','192.168.1.3','--port','8080','--parallel','2','--api-key-file','C:/key.txt']);
});
test('rede valida sessões e protege a ponte local contra outra origem e processos não autorizados',async()=>{
  assert.equal(network.validateParallel('8'),8);
  assert.throws(()=>network.validateParallel(9),/Sessões/);
  assert.equal(network.scopeOf('100.100.1.2'),'Tailscale');
  assert.equal(network.scopeOf('8.8.8.8'),null);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567'}},4567),true);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567',origin:'https://example.org'}},4567),false);
  assert.equal(network.allowLocalRequest({headers:{host:'other.example:4567'}},4567),false);
  // Proteção da ponte local com sessionToken (Achado A-01)
  const token='secret-token-123';
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567'}},4567,token),false);
  assert.equal(network.allowLocalRequest({url:`/?token=${token}`,headers:{host:'127.0.0.1:4567'}},4567,token),true);
  assert.equal(network.allowLocalRequest({url:'/?token=wrong-token',headers:{host:'127.0.0.1:4567'}},4567,token),false);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567',cookie:`llama_token=${token}`}},4567,token),true);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567',cookie:'llama_token=wrong'}},4567,token),false);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567',authorization:`Bearer ${token}`}},4567,token),true);
  assert.equal(network.allowLocalRequest({headers:{host:'127.0.0.1:4567',authorization:'Bearer wrong'}},4567,token),false);

  // Servidor proxy rejeita cliente local sem token com 403 Forbidden
  const proxy=await network.createProxy('192.168.1.1',8080,'upstream-key',0,token);
  const proxyPort=proxy.address().port;
  try{
    const res=await new Promise((resolve,reject)=>{
      const req=require('node:http').get({hostname:'127.0.0.1',port:proxyPort,path:'/v1/models'},resolve);
      req.on('error',reject);
    });
    assert.equal(res.statusCode,403);
    res.resume();
  }finally{
    proxy.close();
  }
});
test('CLI mantém perfil do modelo com as opções aceitas pelo motor instalado',()=>{
  const model={path:'C:/models/a.gguf'};
  const args=cli.argsForConversation(model,{...defaults,context:8192,cpuMoe:'12'});
  assert.ok(args.includes('-c'));assert.ok(args.includes('8192'));
  assert.ok(args.includes('-ncmoe'));assert.ok(args.includes('12'));
  assert.equal(args.includes('--conversation'),false);
  assert.equal(args.includes('--interactive-first'),false);
  assert.equal(cli.executableName('win32'),'llama-cli.exe');
  assert.equal(cli.executableName('linux'),'llama-cli');
});
test('recomendação distingue MoE de modelo denso',()=>{
  const hw={memoryBytes:32*1024**3,logicalCores:12,physicalCores:6,gpuMemoryBytes:8*1024**3};
  const moe=recommend({path:'Qwen3-Coder-30B-A3B.gguf',size:18*1024**3},hw);
  const dense=recommend({path:'Dense-14B.gguf',size:9*1024**3},hw);
  assert.equal(moe.cpuMoe,34);assert.equal(dense.cpuMoe,'');assert.equal(moe.cacheK,'q8_0');
});
test('descoberta de GGUF ignora projetor e shards posteriores',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gguf-test-'));
  try{for(const name of ['model-00001-of-00003.gguf','model-00002-of-00003.gguf','model-00003-of-00003.gguf','mmproj-model.gguf'])fs.writeFileSync(path.join(dir,name),'x');const models=scanModels([dir]);assert.equal(models.length,1);assert.ok(models[0].projector);}
  finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('release oficial é selecionada por plataforma',()=>{
  const release={tag_name:'b11514',assets:[{name:'llama-b11514-bin-win-vulkan-x64.zip'},{name:'llama-b11514-bin-ubuntu-vulkan-x64.tar.gz'},{name:'llama-b11514-bin-macos-arm64.tar.gz'}]};
  assert.match(assetFor(release,'win32','x64').name,/win-vulkan/);
  assert.match(assetFor(release,'linux','x64').name,/ubuntu-vulkan/);
  assert.match(assetFor(release,'darwin','arm64').name,/macos/);
});
test('localizações protegidas não confundem caminhos irmãos',()=>{
  const base=path.join(os.tmpdir(),'llama-app');
  assert.equal(isWithin(base,path.join(base,'models')),true);
  assert.equal(isWithin(base,path.join(os.tmpdir(),'llama-app-backup','models')),false);
});

test('alias API permanece estável ao trocar GGUF e não altera a CLI',()=>{
  for(const modelPath of ['C:/models/qwen.gguf','/models/another.gguf']) {
    const model={path:modelPath};
    const args=argsForModel(model,defaults,'server',8080);
    assert.equal(args[args.indexOf('--alias')+1],'modelo-local');
    assert.equal(args[args.indexOf('-m')+1],modelPath);
    assert.equal(cli.argsForConversation(model,defaults).includes('--alias'),false);
  }
});
test('no Linux inclui /usr/lib64-nvidia quando tem libcuda.so.1',()=>{
  const {nvidiaLibraryPath,libcudaHint}=require('../build/app/core');
  const has=f=>f.replace(/\\/g,'/')==='/usr/lib64-nvidia/libcuda.so.1';
  assert.equal(nvidiaLibraryPath({},'linux',has),'/usr/lib64-nvidia');
  assert.equal(nvidiaLibraryPath({LD_LIBRARY_PATH:'/opt/x'},'linux',has),'/usr/lib64-nvidia:/opt/x');
  assert.equal(nvidiaLibraryPath({LD_LIBRARY_PATH:'/usr/lib64-nvidia'},'linux',has),null);
  assert.equal(nvidiaLibraryPath({},'linux',()=>false),null);
  assert.equal(nvidiaLibraryPath({},'win32',has),null);
  assert.match(libcudaHint('error while loading shared libraries: libcuda.so.1'),/LD_LIBRARY_PATH/);
  assert.equal(libcudaHint('outro erro'),'');
});
test('na CLI, lazy-mode e argumentos extras não desligam o -fit; -ngl dos extras vai para a estimativa',()=>{
  const params=require('../build/app/params');
  assert.equal(params.manualPlacement({lazyMode:'on'},'cli'),false);
  assert.equal(params.manualPlacement({extraArgs:'-cmoe'},'cli'),false);
  assert.equal(params.manualPlacement({cpuMoeAll:'on'},'cli'),true);
  assert.deepEqual(params.typedPlacement({extraArgs:'-ngl 2 --cpu-moe'}),{ngl:'2',cmoe:true,lazy:false});
  assert.deepEqual(params.typedPlacement({extraArgs:'--n-gpu-layers=all --lazy-mode'}),{ngl:'999',cmoe:false,lazy:true});
  assert.deepEqual(params.typedPlacement({}),{cmoe:false,lazy:false});
});
test('autotuning recusa -cmoe, --lazy-mode e -ngl nos extras, que o llama-bench não reproduz',async()=>{
  const benchmark=require('../build/app/benchmark');
  for(const s of [{cpuMoeAll:'on'},{lazyMode:'on'},{extraArgs:'-ngl 2'},{extraArgs:'--lazy-mode'}])
    await assert.rejects(benchmark.tune('/x',{path:'/m.gguf'},{...defaults,...s},null,null,{deps:{bench:async()=>({}),fit:async()=>null}}),/autotuning não reproduz/);
});
test('sugestão com distribuição manual mantém o contexto, inclusive com a flag entre aspas',()=>{
  const {keepContextIfManual}=require('../build/app/core');
  const s={context:'',flash:'on'};
  assert.equal(keepContextIfManual(s,{context:4096,extraArgs:'"-ngl" 2'}).context,4096);
  assert.equal(keepContextIfManual(s,{cpuMoeAll:'on'}).context,8192);
  assert.equal(keepContextIfManual(s,{context:4096}).context,'');
  assert.equal(keepContextIfManual({context:2048},{cpuMoeAll:'on'}).context,2048);
});

test('manualTensorPlacement reconhece colocação manual de tensores nos argumentos extras',()=>{
  const core=require('../build/app/core');
  for(const a of ['-ncmoe 12','--n-cpu-moe=8','--cpu-moe','-cmoe','-t 4 -ot "blk\\.1\\.ffn=CPU"','--override-tensor exps=CPU','--override-tensor=exps=CPU','--lora x.gguf -ncmoe=3'])assert.equal(core.manualTensorPlacement(a),true,a);
  for(const a of ['','-t 4 --lora ncmoe.gguf','--lora x.gguf -c 4096',undefined,'-ngl 99'])assert.equal(core.manualTensorPlacement(a),false,String(a));
});

test('tensorPlacementSet também vale para os campos Especialistas na CPU e FFN na CPU',()=>{
  const core=require('../build/app/core');
  for(const s of [{cpuMoe:'38'},{cpuMoe:12},{cpuFfn:'4'},{extraArgs:'-ot exps=CPU'},{cpuMoe:'',extraArgs:'-ncmoe 2'}])assert.equal(core.tensorPlacementSet(s),true,JSON.stringify(s));
  for(const s of [{},{cpuMoe:''},{cpuMoe:'0'},{cpuFfn:'auto'},{extraArgs:'--lora x.gguf'},null,undefined])assert.equal(core.tensorPlacementSet(s),false,JSON.stringify(s));
});
