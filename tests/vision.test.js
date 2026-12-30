'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = name => require(path.join(__dirname, '..', 'build', 'app', name));
const params = load('params'), core = load('core'), review = load('reviewer'), strata = load('strata_run'), resources = load('resources');
const model = { path: '/m/a.gguf', projector: '/m/mmproj-a.gguf', size: 1 };
const has = (args, flag) => args.includes(flag);

test('llama.cpp: automático mantém o Principal com imagens e o Revisor sem', () => {
  const main = v => core.argsForModel(model, { ...core.defaults, ...(v ? { vision: v } : {}) }, 'server', 8080);
  assert.equal(main()[main().indexOf('--mmproj') + 1], model.projector); assert.ok(!has(main(), '--no-mmproj-offload'));
  assert.ok(has(main('on'), '--mmproj')); assert.ok(has(main('cpu'), '--no-mmproj-offload')); assert.ok(!has(main('off'), '--mmproj'));
  const rev = v => review.serverArgs(model, { device: 'CUDA0' }, 8081, v ? { vision: v } : {});
  assert.ok(!has(rev(), '--mmproj')); assert.ok(has(rev('on'), '--mmproj')); assert.ok(has(rev('cpu'), '--no-mmproj-offload')); assert.ok(!has(rev('off'), '--mmproj'));
});
test('llama.cpp: sem mmproj a opção não passa nada e a tela explica', () => {
  assert.deepEqual(params.visionArgs({ path: 'x', projector: null }, { vision: 'on' }), []);
  const field = projector => params.schemaFor({ engine: 'llamacpp', settings: {}, projector }).fields.find(f => f.key === 'vision');
  assert.ok(field('/m/p').applicable); assert.ok(field(undefined).applicable);
  assert.match(field(null).reason, /mmproj/);
  assert.ok(!params.llamaArgs({ vision: 'off' }, 'server').some(a => /mmproj/.test(a)));
  assert.throws(() => params.validateParams({ vision: 'talvez' }, { engine: 'llamacpp' }), /Leitura de imagens/);
});

const amd = { exe: 'e', args: ['--model', 'm.gguf', '--vram-reserve-mib', '700'], vision: { exe: 'engine/strata-vision-hip', cpu_exe: 'engine/strata-vision', mmproj: 'p.gguf', model: 't', gpu: true, elastic: true, max_tokens: 1024 } };
const run = (cfg, strataVision) => strata.build(cfg, { source: '/s', engine: '/s', settings: { strataVision }, distribution: 'PolyStrata' });
test('Strata: desligar tira o leitor da cópia e não mexe na configuração original', () => {
  const before = JSON.stringify(amd), out = run(amd, 'off');
  assert.equal(out.vision, undefined); assert.deepEqual(out.args, amd.args); assert.equal(JSON.stringify(amd), before);
  assert.ok(strata.changes({ strataVision: 'off' })); assert.ok(!strata.changes({ strataVision: '' }));
  assert.deepEqual(run({ exe: 'e', args: ['--vision', '--max-context', '8192'], vision: { gpu: true } }, 'off').args, ['--max-context', '8192']);
  assert.deepEqual(run({ exe: 'e', args: ['--engram', 'e.s', '--vision', 'v.s', '--max-context', '8192'] }, 'off').args, ['--engram', 'e.s', '--max-context', '8192']);
  assert.deepEqual(run({ exe: 'e', args: ['--model', 'm'] }, 'off').args, ['--model', 'm']);
});
test('Strata: na CPU usa o leitor de CPU da AMD, ou o mesmo programa na NVIDIA', () => {
  assert.deepEqual(run(amd, 'cpu').vision, { exe: 'engine/strata-vision', mmproj: 'p.gguf', model: 't', gpu: false, max_tokens: 1024 });
  assert.equal(run({ exe: 'e', args: [], vision: { exe: 'C:\\x\\strata-vision.exe', gpu: true } }, 'cpu').vision.gpu, false);
  assert.equal(run({ exe: 'e', args: [], vision: { exe: 'component:strata-vision', gpu: true } }, 'cpu').vision.gpu, false);
  assert.throws(() => run({ exe: 'e', args: [], vision: { exe: 'strata-vision-hip', gpu: true } }, 'cpu'), /leitor de imagens para a CPU/);
});
test('Strata: a tela só oferece o que a configuração permite', () => {
  const field = vision => params.schemaFor({ engine: 'strata', settings: {}, distribution: 'PolyStrata', info: { format: 'strata-config', args: [], vision } }).fields.find(f => f.key === 'strataVision');
  assert.ok(!field(null).applicable);
  assert.deepEqual(field({ gpu: true, cpu: true }).options, ['cpu', 'off']); assert.equal(field({ gpu: true, cpu: true }).auto.value, 'on');
  assert.deepEqual(field({ gpu: false, cpu: false }).options, ['off']); assert.equal(field({ gpu: false, cpu: false }).auto.value, 'cpu');
  assert.deepEqual(params.strataArgs({ strataVision: 'off' }, ['vision', '--vision']), []);
});

test('conta de memória: o leitor pesa na placa, na RAM ou em lugar nenhum', async t => {
  const fs = require('node:fs'), os = require('node:os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visao-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const projector = path.join(dir, 'mmproj.gguf'); fs.writeFileSync(projector, ''); fs.truncateSync(projector, 900 * resources.MIB);
  const measured = { available: 16000, devices: [{ name: 'CUDA0', kind: 'dedicated', total: 8000, free: 3000, budget: 3000 }] };
  // O modelo pede 2500 MiB de 3000 livres: só com o leitor na placa ele não cabe.
  const planner = load('admission').createPlanner({ engineDir: () => dir, run: async () => ({ stdout: 'CUDA0 2000 300 200\nCPU 10 10 10\n' }), modelInfo: () => null });
  const m = { projector, path: path.join(dir, 'x.gguf'), size: 0 }, manual = v => ({ context: '4096', gpuLayers: 'all', vision: v });
  const main = async v => (await planner.main(m, manual(v), measured)).result, reviewer = async v => (await planner.reviewer(m, { device: 'CUDA0' }, { vision: v }, measured)).result;
  assert.equal((await main('')).level, 'no'); assert.equal((await reviewer('on')).level, 'no');
  for (const r of [await main('off'), await main('cpu'), await reviewer(''), await reviewer('off'), await reviewer('cpu')]) assert.notEqual(r.level, 'no');
  measured.devices[0].free = measured.devices[0].budget = 6000;
  assert.match((await main('cpu')).text, /RAM: pede até 0,9 GB/); assert.doesNotMatch((await main('off')).text, /0,9 GB/);
});

test('--no-mmproj-offload nos extras vale como leitor na CPU e não combina com "Ligada na GPU"', () => {
  const extraArgs = '--no-mmproj-offload', count = a => a.filter(x => x === extraArgs).length;
  assert.equal(params.visionMode(model, { extraArgs }), 'cpu'); assert.equal(params.visionMode(model, { extraArgs, vision: 'off' }), 'off');
  for (const vision of ['', 'cpu']) assert.equal(count(core.argsForModel(model, { ...core.defaults, vision, extraArgs }, 'server', 8080)), 1);
  assert.throws(() => params.validateParams({ vision: 'on', extraArgs }, { engine: 'llamacpp' }), /Ligada na GPU.*--no-mmproj-offload/);
  params.validateParams({ vision: 'cpu', extraArgs }, { engine: 'llamacpp' }); params.validateParams({ extraArgs }, { engine: 'llamacpp' });
  // No Revisor valem os extras do card, não os do perfil.
  assert.equal(params.visionMode(model, { vision: 'on', extraArgs }, 'reviewer'), 'gpu');
  assert.equal(params.visionMode(model, { vision: 'on' }, 'reviewer', extraArgs), 'cpu'); assert.equal(params.visionMode(model, {}, 'reviewer', extraArgs), 'off');
  assert.equal(count(review.serverArgs(model, { device: 'CUDA0', extraArgs }, 8081, { vision: 'cpu' })), 1);
  assert.throws(() => review.serverArgs(model, { device: 'CUDA0', extraArgs }, 8081, { vision: 'on' }), /Ligada na GPU/);
  review.serverArgs({ ...model, projector: null }, { device: 'CUDA0', extraArgs }, 8081, { vision: 'on' });
  // A tela mostra onde o leitor vai ficar de verdade.
  const auto = settings => params.schemaFor({ engine: 'llamacpp', settings, projector: '/m/p' }).fields.find(f => f.key === 'vision').auto.value;
  assert.equal(auto({ extraArgs }), 'cpu'); assert.equal(auto({}), 'on');
});
