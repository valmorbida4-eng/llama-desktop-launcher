'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const reviewer = require('../build/app/reviewer');
const decider = require('../build/app/decider');

const model = { path: 'C:\\models\\gemma.gguf', engine: 'llamacpp', decision: null };

test('o revisor sobe inteiro no dispositivo, em loopback e sem ajuste automático', () => {
  const args = reviewer.serverArgs(model, { device: 'Vulkan1', context: '8192' }, 8081, { flash: 'off', batch: '512' }).join(' ');
  for (const part of ['-c 8192', '-fit off', '-dev Vulkan1', '-ngl 999', '-b 512', '-fa off', '--parallel 1', '--alias modelo-revisor', '--host 127.0.0.1', '--port 8081']) assert.ok(args.includes(part), part);
  assert.ok(!args.includes('0.0.0.0'));
  assert.ok(reviewer.memoryArgs({ device: 'cpu' }).join(' ').includes('-dev none -ngl 0'));
});

test('no Vulkan o microbatch fica em até 128 para o driver não reiniciar', () => {
  const ubatch = (device, value) => { const a = reviewer.memoryArgs({ device }, value ? { ubatch: value } : {}); const at = a.indexOf('-ub'); return at < 0 ? null : a[at + 1]; };
  assert.equal(ubatch('Vulkan0'), '128');
  assert.equal(ubatch('Vulkan1', '512'), '128');
  assert.equal(ubatch('Vulkan1', '64'), '64');
  assert.equal(ubatch('CUDA0', '512'), '512');
  assert.equal(ubatch('cpu'), null);
});

test('do perfil só entram ajustes que não mudam onde o modelo roda', () => {
  const args = reviewer.memoryArgs({ device: 'Vulkan1' }, { device: 'Vulkan0', gpuLayers: '4', context: '65536', extraArgs: '--host 0.0.0.0', threads: '6' }).join(' ');
  assert.ok(!/Vulkan0|65536|0\.0\.0\.0|-ngl 4\b/.test(args));
  assert.ok(args.includes('-t 6'));
});

test('o revisor recusa modelos de decisão, outros motores e opções inválidas', () => {
  assert.throws(() => reviewer.serverArgs({ ...model, decision: 'kev' }, {}, 8081), /gere texto/);
  assert.throws(() => reviewer.serverArgs({ ...model, engine: 'vllm' }, {}, 8081), /GGUF/);
  assert.throws(() => reviewer.validateOptions({ context: 512 }), /Contexto/);
  assert.throws(() => reviewer.validateOptions({ device: 'cpu --host x' }), /Dispositivo/);
  assert.deepEqual(reviewer.validateOptions({}), { device: '', context: '8192', host: '127.0.0.1', fit: 'off', cpuMoe: '', moeCacheMib: '', extraArgs: '' });
  assert.throws(() => reviewer.validateOptions({ fit: 'talvez' }), /Ajuste/);
  assert.throws(() => reviewer.validateOptions({ cpuMoe: '-1' }), /especialistas/);
  assert.throws(() => reviewer.validateOptions({ device: 'cpu', cpuMoe: '10' }), /GPU/);
});

test('com -fit ligado o revisor deixa o llama.cpp dividir e aceita opções MoE', () => {
  const off = reviewer.memoryArgs({});
  assert.deepEqual(off.slice(0, 4), ['-c', '8192', '-fit', 'off']);
  assert.ok(off.includes('-ngl'));
  const on = reviewer.memoryArgs({ fit: 'on', cpuMoe: '20', moeCacheMib: '6800' });
  assert.deepEqual(on.slice(0, 4), ['-c', '8192', '-fit', 'on']);
  assert.ok(!on.includes('-ngl'));
  assert.equal(on[on.indexOf('-ncmoe') + 1], '20');
  assert.equal(on[on.indexOf('--moe-cache-mib') + 1], '6800');
});

test('o revisor de rede exige arquivo de chave e usa o IP escolhido', () => {
  const opts = { host: '100.64.0.5' };
  assert.throws(() => reviewer.serverArgs(model, opts, 8081), /obrigatória/);
  const args = reviewer.serverArgs(model, opts, 8081, {}, 'key.txt');
  assert.equal(args[args.indexOf('--host') + 1], opts.host);
  assert.equal(args[args.indexOf('--api-key-file') + 1], 'key.txt');
  assert.ok(!reviewer.serverArgs(model, {}, 8081, {}, 'key.txt').includes('--api-key-file'));
  assert.throws(() => reviewer.serverArgs(model, { host: '0.0.0.0' }, 8081, {}, 'key.txt'), /Endereço/);
});

test('revisor e decisor têm faixas de porta separadas', () => {
  assert.deepEqual(reviewer.PORTS, { first: 8081, last: 8089 });
  assert.ok(reviewer.PORTS.last < decider.PORTS.first);
});

test('a estimativa do decisor usa a memória dos argumentos do servidor', () => {
  for (const device of ['', 'cpu', 'Vulkan1']) {
    const server = decider.serverArgs({ path: 'd.gguf' }, { device }, 8090).join(' ');
    const memory = decider.memoryArgs({ device });
    assert.ok(server.includes(memory.slice(0, 6).join(' ')));
    assert.ok(server.endsWith(memory.slice(6).join(' ')));
  }
});

test('zero em especialistas e cache MoE do revisor vale como desligado', () => {
  const o = reviewer.validateOptions({ device: 'cpu', cpuMoe: '0', moeCacheMib: '0' });
  assert.equal(o.cpuMoe, '');assert.equal(o.moeCacheMib, '');
});

test('os valores escolhidos pelo launcher chegam ao servidor do revisor', () => {
  const cached = reviewer.serverArgs(model, { device: 'CUDA0', fit: 'off', cpuMoe: '999', moeCacheMib: '8960' }, 8081).join(' ');
  assert.ok(cached.includes('-fit off -dev CUDA0 -ngl 999 -ncmoe 999 --moe-cache-mib 8960'), cached);
  assert.ok(reviewer.serverArgs(model, { device: 'CUDA0', fit: 'on', fitTarget: 6176 }, 8081).join(' ').includes('-fit on -fitt 6176 -dev CUDA0'));
  assert.ok(!reviewer.memoryArgs({ fit: 'off', fitTarget: 6176 }).includes('-fitt'));
  assert.ok(!('fitTarget' in reviewer.validateOptions({ fitTarget: 6176 })), 'a margem é do launcher, não do pedido');
});

test('o início usa a escolha do launcher e grava só o pedido do usuário', () => {
  const read = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', f), 'utf8');
  const main = read('main.ts'), start = main.slice(main.indexOf('async function launchReviewer('), main.indexOf('function stopReviewer('));
  assert.match(start, /review\.serverArgs\(model,\{\.\.\.opts,\.\.\.placed\}/);
  assert.match(start, /configuration\.reviewer=\{modelPath:model\.path,\.\.\.opts\}/);
  assert.match(start, /requested:\{fit:opts\.fit,cpuMoe:opts\.cpuMoe,moeCacheMib:opts\.moeCacheMib,extraArgs:opts\.extraArgs\}/);
  assert.match(read('renderer.ts'), /src=r\.active\?\.requested\|\|r\.active\|\|cfg/, 'os campos da tela mostram o pedido');
});
