'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const frag=require('../build/app/memory_fragmentation');

// Lido de um Linux parado, com quase toda a RAM em cache de arquivos.
const CACHED=`Node 0, zone      DMA      0      0      0      1      1      1      1      1      0      2      2
Node 0, zone    DMA32   2813   2087   1283    913    576    325    138     19      6      8     21
Node 0, zone   Normal   4555   3089   2645    772    316    243     64     10     24     13      7
`;
const auxv=page=>{const b=Buffer.alloc(32);b.writeBigUInt64LE(6n,0);b.writeBigUInt64LE(BigInt(page),8);return b;};
const io=({buddy=CACHED,available=14158*1024,files=[],mount='',cmd={}}={})=>({
  read:f=>f==='/proc/buddyinfo'?buddy:f==='/proc/meminfo'?`MemTotal: 16000000 kB\nMemAvailable:   ${available} kB\n`:f==='/proc/self/mountinfo'?mount:cmd[f.split('/')[2]]??null,
  bytes:()=>auxv(4096),exists:f=>files.includes(f),list:()=>[...Object.keys(cmd),'self','meminfo'],
});

test('índice: blocos de 2 MB ou mais sobre toda a memória livre, somando as zonas',()=>{
  const r=frag.parseBuddyinfo(CACHED);
  assert.equal(Math.round(r.index*100),29);assert.equal(Math.round(r.freeMiB),572);
  assert.equal(frag.parseBuddyinfo('Node 0, zone Normal 512 0 0 0 0 0 0 0 0 1 0').index,0.5);
  // Páginas de 64 KB: 2 MB já é a ordem 5.
  assert.equal(frag.parseBuddyinfo('Node 0, zone Normal 32 0 0 0 0 1',65536).index,0.5);
  assert.equal(frag.parseBuddyinfo('Node 0, zone Normal 0 0 0'),null);
  assert.equal(frag.parseBuddyinfo('lixo'),null);assert.equal(frag.parseBuddyinfo(null),null);
  assert.equal(frag.pageSize(auxv(65536)),65536);assert.equal(frag.pageSize(null),4096);assert.equal(frag.pageSize(Buffer.alloc(5)),4096);
});

test('aviso só com índice baixo e boa parte da memória disponível realmente livre',()=>{
  const cached=frag.state('linux',io());
  assert.equal(cached.low,true);assert.equal(cached.warn,false);assert.equal(frag.warning(cached),'');
  const free=frag.state('linux',io({available:900*1024}));
  assert.equal(free.warn,true);assert.match(frag.warning(free),/só 29%/);
  const good=frag.state('linux',io({buddy:'Node 0, zone Normal 100 0 0 0 0 0 0 0 0 0 900',available:1024*1024}));
  assert.equal(good.low,false);assert.equal(good.warn,false);
});

test('fora do Linux, em contêiner ou sem /proc/buddyinfo a função não existe',()=>{
  for(const platform of ['win32','darwin'])assert.equal(frag.state(platform,io()).supported,false);
  for(const file of ['/.dockerenv','/run/.containerenv','/run/systemd/container'])assert.equal(frag.state('linux',io({files:[file]})).supported,false);
  assert.equal(frag.state('linux',io({mount:'10 9 0:5 /sys /proc/sys ro,nosuid - proc proc rw'})).supported,false);
  assert.equal(frag.state('linux',io({mount:'27 50 0:32 / /proc/sys/fs/binfmt_misc ro - autofs systemd-1 rw'})).supported,true);
  assert.equal(frag.state('linux',io({buddy:null})).supported,false);
});

test('comando fixo: a tela só escolhe entre dois modos',()=>{
  const compact=frag.command('compact',f=>f==='/usr/bin/pkexec');
  assert.equal(compact.command,'/usr/bin/pkexec');assert.deepEqual(compact.args,['/bin/sh','-c','echo 1 > /proc/sys/vm/compact_memory']);
  assert.doesNotMatch(compact.args[2],/drop_caches/);
  assert.match(frag.command('full',()=>true).args[2],/^sync && echo 3 > .*drop_caches && echo 1 > .*compact_memory$/);
  for(const bad of ['','x; reboot','toString','__proto__',null,undefined,{},['compact']])assert.throws(()=>frag.command(bad,()=>true),/Opção inválida/);
});

test('resultado: feito, cancelado, sem janela de senha, tempo esgotado e sem pkexec',async()=>{
  const reads=[0.18,0.86].map(index=>({supported:true,index})),run=r=>async()=>r;
  const go=(r,extra={})=>{const queue=[...reads];return frag.reorganize('compact',{run:run(r),exists:()=>true,read:()=>queue.length>1?queue.shift():queue[0],...extra});};
  const done=await go({code:0,output:''});assert.equal(done.action,'done');assert.equal(done.before.index,0.18);assert.equal(done.after.index,0.86);assert.equal(done.command,undefined);
  assert.equal((await go({code:126,output:''})).action,'cancelled');
  const agent=await go({code:127,output:'Error executing command as another user: No authentication agent found.'});
  assert.equal(agent.action,'failed');assert.match(agent.message,/não tem a janela de senha/);assert.equal(agent.command,"sudo sh -c 'echo 1 > /proc/sys/vm/compact_memory'");
  assert.match((await go({code:null,output:'',timedOut:true})).message,/5 minutos/);
  assert.match((await go({code:2,output:'Read-only file system'})).message,/Read-only/);
  const none=await go({code:0},{exists:()=>false,run:()=>assert.fail('não devia executar')});assert.match(none.message,/pkexec/);assert.ok(none.command);
  await assert.rejects(go({code:0},{read:()=>({supported:false})}),/só no Linux/);
});

test('motor aberto fora do launcher é reconhecido pelo programa, não por um argumento',()=>{
  const find=(...argv)=>frag.externalEngine(io({cmd:{77:argv.join('\0')+'\0'}}));
  assert.match(find('/opt/x/llama-server','-m','a.gguf'),/llama-server \(PID 77\)/);
  assert.ok(find('/home/u/.venv/bin/python3.12','/opt/p/polystrata.py','serve'));
  assert.match(find('/opt/p/.venv/bin/python','serve/server.py','--engine'),/PolyStrata/);assert.equal(find('python3','/srv/site/server.py'),null);
  assert.ok(find('strata-engine'));
  assert.equal(find('nano','strata.py'),null);assert.equal(find('bash','-c','llama-server'),null);assert.equal(find('/usr/bin/llama-desktop-launcher'),null);
});
