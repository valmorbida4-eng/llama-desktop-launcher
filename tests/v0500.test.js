'use strict';
// v0.50.0: várias pastas do Strata, Revisor no Strata, avisos, API de controle com opções, motores nomeados e contêiner.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const load = name => require(`../build/app/${name}`);
const strataRun = load('strata_run'), engines = load('engines'), combos = load('combinations'), review = load('reviewer'), hints = load('run_hints');
const control = load('control_api'), launch = load('strata_launch'), memory = load('host_memory'), roleEngines = load('role_engines'), params = load('params'), headless = load('headless');
const { createPlanner } = load('admission');
const temp = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v0500-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };

test('strata_run: ajustes entram na cópia e o original não muda', () => {
  const cfg = { exe: 'bin/engine', args: ['--model', 'm.gguf', '--kv=f16', '--max-context', '4096'], env: { STRATA_A: '1' } };
  const before = JSON.stringify(cfg), out = strataRun.build(cfg, { source: '/s', engine: '/s', distribution: 'PolyStrata', settings: { strataContext: '8192', strataKv: 'q8_0', strataReserve: '256', strataEnv: 'STRATA_POLY_MIRROR=0' } });
  assert.deepEqual(out.args, ['--model', 'm.gguf', '--kv=q8_0', '--max-context', '8192', '--vram-reserve-mib', '256']);
  assert.deepEqual(out.env, { STRATA_A: '1', STRATA_POLY_MIRROR: '0' });
  assert.equal(JSON.stringify(cfg), before);
  assert.throws(() => strataRun.build(cfg, { source: '/s', engine: '/s', distribution: 'Strata', settings: { strataWindow: '6' } }), /não usa --window/);
  assert.throws(() => strataRun.parseEnv('PATH=/x'), /não é permitida/);
  assert.throws(() => strataRun.parseEnv('STRATA_API_KEY=x'), /não é permitida/);
});
test('strata_run: exe do tipo component: não é tratado como caminho', () => {
  const out = strataRun.build({ exe: 'component:strata-engine', args: [] }, { source: path.resolve('/a'), engine: path.resolve('/b'), settings: {}, distribution: 'PolyStrata', exists: () => false });
  assert.equal(out.exe, 'component:strata-engine');
});
test('strata_run: versão pelo nome da pasta e rótulos únicos', () => {
  assert.equal(strataRun.describe('/x/PolyStrata-0.2.20-poly.15/terminal', 'PolyStrata'), 'PolyStrata poly.15');
  const labels = strataRun.label([{ dir: '/a/poly.15/terminal', distribution: 'PolyStrata' }, { dir: '/b/poly.15/terminal', distribution: 'PolyStrata' }]).map(x => x.label);
  assert.equal(new Set(labels).size, 2);
});

const cfg = { args: ['--model', 'C:\\pasta\\nano.gguf', '--max-context', '40960'], env: { STRATA_POLY_MIRROR: '0', STRATA_DIR: 'C:\\pasta' } };
const here = { path: 'C:/a/strata-nano.json', engine: 'strata', distribution: 'PolyStrata', strataVersion: 'PolyStrata poly.18', gguf: 'nano.gguf' };
const there = { path: '/opt/strata-meu.json', engine: 'strata', distribution: 'PolyStrata', strataVersion: 'PolyStrata poly.18', gguf: 'NANO.gguf' };
const ctx = models => ({ models, families: ['vulkan'], currentFamily: 'vulkan', existingProfile: () => null });
test('combinação do PolyStrata abre em outra máquina pelo GGUF, sem levar caminhos', () => {
  const combo = combos.capture({ mainPath: here.path, settings: {}, reviewer: { modelPath: here.path, options: { ...review.DEFAULTS } } }, [here], {}, {}, 'strata', '', 'nano', '');
  combo.main.strata = combos.strataBlock(cfg, here); combo.reviewer.strata = combos.strataBlock(cfg, here);
  const text = combos.toFile([combo]); assert.ok(!/pasta/.test(text));
  const { combos: [back], errors } = combos.fromFile(text); assert.deepEqual(errors, []);
  assert.equal(back.main.strata.settings.strataContext, '40960');
  const plan = combos.planApply(back, ctx([there]));
  assert.deepEqual(plan.steps.map(s => s.modelPath), [there.path, there.path]);
});
test('combinação avisa quando falta o motor de outro projeto e leva a página dele', () => {
  const combo = combos.normalize({ name: 'b', main: { model: { file: 'a.gguf', engine: 'llamacpp' }, settings: {}, family: 'vulkan', engineName: 'PrismML', engineUrl: 'https://github.com/PrismML/x' } });
  const [back] = combos.fromFile(combos.toFile([combo])).combos, models = [{ path: '/a.gguf', engine: 'llamacpp' }];
  assert.match(combos.planApply(back, ctx(models)).warnings.join(), /PrismML \(https:\/\/github\.com\/PrismML\/x\)/);
  assert.doesNotMatch(combos.planApply(back, { ...ctx(models), engineNames: ['prismml'] }).warnings.join(), /PrismML/);
});
test('nome do motor: valida e descarta o que veio estragado', () => {
  assert.deepEqual(roleEngines.engineName(' A ', ''), { name: 'A', url: '' });
  assert.equal(roleEngines.engineName('', ''), null);
  for (const url of ['http://x.com', 'javascript:alert(1)', 'https://u:p@x.com']) assert.throws(() => roleEngines.engineName('A', url), /https/);
  assert.deepEqual(roleEngines.normalizeNames([{ dir: '/a', name: 'A' }, { dir: '/b' }, null, { name: 'x' }]), [{ dir: '/a', name: 'A', url: '' }]);
});

test('revisor: aceita Strata, contexto acima de 131072 e recusa os outros motores', () => {
  review.requireModel({ engine: 'strata' });
  for (const engine of ['vllm', 'basalt', 'ninfer']) assert.throws(() => review.requireModel({ engine }), /revisor/);
  assert.throws(() => review.requireModel(null)); assert.throws(() => review.requireModel({ decision: true }));
  assert.equal(review.validateOptions({ context: '262144' }).context, '262144');
  assert.throws(() => review.validateOptions({ context: '2097152' }), /1048576/);
  assert.throws(() => review.serverArgs({ engine: 'strata' }, { ...review.DEFAULTS }, 8081, {}, null), /comando próprio/);
  const opts = { ...review.DEFAULTS, context: '16384' };
  assert.deepEqual(review.strataSettings(opts, { strataReserve: '256' }, { distribution: 'PolyStrata' }, {}), { strataReserve: '256', strataContext: '16384' });
  assert.deepEqual(review.strataSettings(opts, {}, { distribution: 'Strata' }, { args: [] }), {});
});

const cuda = { available: 60000, devices: [{ name: 'CUDA0', description: 'x', total: 6000, budget: 5800, free: 5800, kind: 'dedicated' }], processes: [], usage: [] };
async function planned(second, device = 'CUDA0') {
  const calls = [];
  const run = async (file, args) => { calls.push(args); if (/llama-fit-params/.test(file) && !args.includes('--fit-print') && !args.includes('-fitp')) return { stdout: args.includes('--no-op-offload') ? second : '-c 8192 -ngl 0\n', stderr: '' }; return { stdout: 'CPU 100 10 10\n', stderr: '' }; };
  const planner = createPlanner({ run, engineDir: () => '/m', devices: async () => [], running: () => [] });
  const measured = { ...cuda, devices: cuda.devices.map(d => ({ ...d, name: device })) };
  const r = await planner.reviewer({ path: '/x.gguf', name: 'x', engine: 'llamacpp' }, { ...review.DEFAULTS, device, fit: 'on' }, {}, measured);
  return { r, again: calls.some(a => a.includes('--no-op-offload')) };
}
test('revisor com -ngl 0: sugere --no-op-offload só no CUDA e só quando cabem camadas', async () => {
  assert.match((await planned('-c 8192 -ngl 49\n')).r.choice, /caberiam 49/);
  assert.doesNotMatch((await planned('-c 8192 -ngl 0\n')).r.choice || '', /caberiam/);
  assert.equal((await planned('-c 8192 -ngl 49\n', 'Vulkan0')).again, false);
});

test('threads: avisa só quando a soma passa dos núcleos', () => {
  const log = 'offloaded 10/49 layers to GPU\nsystem_info: n_threads = 8 (n_threads_batch = 8) / 8';
  assert.equal(hints.cpuThreads(log), 8);
  assert.equal(hints.cpuThreads(log.replace('10/49', '49/49')), 0);
  assert.equal(hints.cpuThreads(log.replace('10/49', '49/49') + '\nCPU_Mapped model buffer size = 9000.00 MiB'), 8);
  const roles = n => ['Principal', 'Revisor', 'Decisor'].map(label => ({ label, threads: n }));
  assert.match(hints.threadsHint(roles(8), 8), /= 24 threads .* 8 núcleos.*exemplo, 2/);
  assert.equal(hints.threadsHint(roles(2), 8), ''); assert.equal(hints.threadsHint([{ label: 'P', threads: 99 }], 8), '');
});
test('threads: sem a divisão no registro, vale o que os ajustes dizem', () => {
  const log = 'threadpool init, n_threads = 6', gpu = [{ name: 'Vulkan0', totalMiB: 8192 }];
  assert.equal(hints.cpuThreads(log, false), 0); assert.equal(hints.cpuThreads(log, true), 6);
  const cpu = x => hints.splitsToCpu({ devices: gpu, modelBytes: 5 * 2 ** 30, ...x });
  assert.equal(cpu({}), false); assert.equal(cpu({ modelBytes: 20 * 2 ** 30 }), true); assert.equal(cpu({ cpuMoe: '10' }), true);
  assert.equal(cpu({ device: 'cpu' }), true); assert.equal(cpu({ devices: [] }), true); assert.equal(cpu({ devices: null }), false);
});
test('aquecimento: as três primeiras respostas do Strata não contam, mesmo com o registro em pedaços', () => {
  const seen = []; let warm = 0; const meter = hints.strataMeter(v => seen.push(v), () => warm++);
  const line = (n, v) => `[strata] done: ${n} tokens in 27 s (${v} tok/s) (stop, x)\n`;
  for (const [n, v] of [[72, 3.9], [4, 90], [80, 20], [90, 40]]) { const l = line(n, v); meter.feed(l.slice(0, 20)); meter.feed(l.slice(20)); }
  assert.deepEqual(seen, []); assert.equal(warm, 1); assert.equal(meter.remaining(), 0);
  meter.feed(line(100, 48.8) + line(100, 47)); assert.deepEqual(seen, [48.8, 47]);
  assert.match(hints.warmupHint(2), /aquecendo/); assert.equal(hints.warmupHint(0), '');
  assert.match(hints.mirrorHint(31 * 2 ** 30, 32 * 2 ** 30, {}), /STRATA_POLY_MIRROR=0/);
  assert.equal(hints.mirrorHint(31 * 2 ** 30, 32 * 2 ** 30, { STRATA_POLY_MIRROR: '0' }), '');
});

const code = fn => { try { fn(); } catch (e) { return e.code; } return null; };
test('API de controle: valida as opções do início', () => {
  assert.deepEqual(control.startOptions('chat', 'llamacpp', { role: 'chat', model_id: 'm', device: 'CUDA0', context: 32768, fit: false, cpu_moe: 0, moe_cache_mib: 2560 }), { device: 'CUDA0', context: '32768', fit: 'off', cpuMoe: '', moeCacheMib: '2560' });
  assert.equal(code(() => control.startOptions('chat', 'llamacpp', { extraArgs: '--x' })), 'invalid_option');
  assert.equal(code(() => control.startOptions('chat', 'llamacpp', { constructor: 1 })), 'invalid_option');
  assert.equal(code(() => control.startOptions('chat', 'llamacpp', { device: 'CUDA0 --host 0.0.0.0' })), 'invalid_option');
  assert.equal(code(() => control.startOptions('chat', 'llamacpp', { context: '32768' })), 'invalid_option');
  assert.equal(code(() => control.startOptions('chat', 'llamacpp', { context: 0 })), 'invalid_option');
  assert.equal(code(() => control.startOptions('decider', 'llamacpp', { fit: 'on' })), 'unsupported_option');
  assert.equal(code(() => control.startOptions('chat', 'strata', { device: 'CUDA0' })), 'unsupported_option');
});
test('API de controle: check só faz a conta', async t => {
  const calls = [], token = 'T'.repeat(43), model = { path: '/m/a.gguf', name: 'a', engine: 'llamacpp', size: 1 };
  const handlers = { models: () => control.catalog([model]), servers: () => ({ chat: null, decider: null, reviewer: null }), start: async (...a) => calls.push(['start', ...a]), check: async (role, m, options) => { calls.push(['check', role, options]); return { device: 'CUDA0', memory: { level: 'ok', text: 'cabe' } }; }, stop: async () => {}, quit: () => {} };
  const server = require('node:http').createServer((q, s) => handler(q, s)); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const port = server.address().port, handler = control.createHandler({ token: () => token, port, handlers });
  const post = (route, body) => fetch(`http://127.0.0.1:${port}/v1/control/${route}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const id = control.modelId(model.path), res = await post('check', { role: 'chat', model_id: id, context: 4096 });
  assert.equal(res.status, 200); assert.equal((await res.json()).memory.level, 'ok');
  assert.deepEqual(calls, [['check', 'chat', { context: '4096' }]]);
  assert.equal((await post('start', { role: 'chat', model_id: id, fit: 'on' })).status, 200);
  assert.deepEqual(calls[1][3], { fit: 'on' });
});

test('strata launch: importa sem chave, endereço nem porta e não sobrescreve', t => {
  const from = temp(t), dir = temp(t);
  fs.writeFileSync(path.join(from, 'deepseek.json'), JSON.stringify({ exe: 'component:strata-engine', args: ['--model', 'd.gguf'], api_key: 'segredo', hf_token: 'segredo', host: '0.0.0.0', port: 9, log: 'x' }));
  fs.writeFileSync(path.join(from, 'deepseek.tune.json'), JSON.stringify({ exe: 'x', args: [] }));
  fs.writeFileSync(path.join(from, 'outro.json'), '{"a":1}');
  const go = () => launch.importAll([{ dir, distribution: 'PolyStrata' }], () => from);
  assert.deepEqual(go(), { imported: ['strata-deepseek.json'], existing: [] });
  const text = fs.readFileSync(path.join(dir, 'strata-deepseek.json'), 'utf8');
  assert.deepEqual(Object.keys(JSON.parse(text)), ['exe', 'args']); assert.ok(!text.includes('segredo'));
  assert.deepEqual(go(), { imported: [], existing: ['strata-deepseek.json'] });
  assert.equal(launch.launchDir('PolyStrata', { env: { XDG_STATE_HOME: '/st' }, platform: 'linux', home: '/h' }).replace(/\\/g, '/'), '/st/polystrata/launch');
});

const reader = files => file => { if (!(file in files)) throw Error('ENOENT'); return files[file]; };
test('memória em contêiner: vale o limite do cgroup, sem contar o cache de arquivos', () => {
  const G = 2 ** 30, v2 = '/sys/fs/cgroup';
  assert.deepEqual(memory.cgroup(reader({ '/proc/self/cgroup': '0::/\n', [`${v2}/memory.max`]: `${60 * G}\n`, [`${v2}/memory.current`]: `${50 * G}`, [`${v2}/memory.stat`]: `anon 1\ninactive_file ${30 * G}\nactive_file ${10 * G}\n` }), 'linux'), { limit: 60 * G, available: 50 * G });
  assert.equal(memory.cgroup(reader({ [`${v2}/memory.max`]: 'max\n' }), 'linux'), null);
  assert.equal(memory.cgroup(reader({ [`${v2}/memory.max`]: '1024' }), 'win32'), null);
  const v1 = '/sys/fs/cgroup/memory';
  assert.deepEqual(memory.cgroup(reader({ '/proc/self/cgroup': '5:memory:/docker/a\n', [`${v1}/docker/a/memory.limit_in_bytes`]: '9223372036854771712', [`${v1}/memory.limit_in_bytes`]: `${8 * G}`, [`${v1}/memory.usage_in_bytes`]: `${2 * G}` }), 'linux'), { limit: 8 * G, available: 6 * G });
});
test('Basalt: reserva de VRAM vira argumento', () => {
  assert.deepEqual(params.basaltArgs({ basaltVramReserve: '1024' }).slice(-2), ['--vram-reserve-mib', '1024']);
});
test('sem tela: opção própria e aviso sem imprimir o token', () => {
  assert.ok(headless.requested(['app', '--sem-tela'])); assert.ok(!headless.requested(['app', '--headless']));
  assert.match(headless.banner({ running: true, address: 'http://127.0.0.1:8787', tokenSource: 'file' }, '/t/token.txt'), /8787.*\/t\/token\.txt/);
  assert.match(headless.banner({ running: false, error: 'porta ocupada' }, ''), /não subiu.*porta ocupada/);
});
test('várias pastas do Strata: a sem .venv usa o Python de outra da mesma distribuição', t => {
  const root = temp(t), make = (name, venv, config) => {
    const dir = path.join(root, name, 'terminal'); fs.mkdirSync(path.join(dir, 'serve'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'serve', 'server.py'), ''); fs.writeFileSync(path.join(dir, 'polystrata.py'), '');
    if (venv) { fs.mkdirSync(path.join(dir, '.venv', 'bin'), { recursive: true }); fs.writeFileSync(path.join(dir, '.venv', 'bin', 'python'), ''); }
    fs.writeFileSync(path.join(dir, `strata-${config}.json`), JSON.stringify({ exe: 'e', args: ['--model', 'x.gguf'] }));
    return dir;
  };
  const a = make('poly.15', true, 'um'), b = make('poly.18', false, 'dois');
  assert.deepEqual(engines.strataInstalls([b], 'linux'), []);
  const installs = engines.strataInstalls([a, b], 'linux');
  assert.deepEqual(installs.map(x => [x.label, x.borrowed || '']), [['PolyStrata poly.15', ''], ['PolyStrata poly.18', a]]);
  assert.equal(installs[1].python, installs[0].python);
  assert.deepEqual(engines.scanStrataAll([a, b], 'linux').map(m => [m.strataVersion, m.gguf]), [['PolyStrata poly.15', 'x.gguf'], ['PolyStrata poly.18', 'x.gguf']]);
});
test('memória reservada: soma por dispositivo a partir do registro', () => {
  assert.deepEqual(hints.buffersMib('Vulkan0 model buffer size =  4517.36 MiB\nVulkan_Host model buffer size = 100.00 MiB\nVulkan0 KV buffer size =   240.00 MiB\nCPU compute buffer size = 10.00 MiB'), { Vulkan0: 4757, host: 110 });
  assert.deepEqual(hints.buffersMib(''), {});
});
test('vigia: não para o Strata que encheu a VRAM até a reserva, mas para quando falta de verdade', () => {
  const monitor = load('monitor'), run = (free, reserve, cfg = {}) => {
    const gpu = { name: 'RX', vramFreeMb: free, vramTotalMb: 8192, tempC: null, throttle: [] };
    const input = { at: 1e6, ramFreeMb: 9000, gpuSharedFreeMb: null, dedicated: [gpu], driverResets: 0, roles: [{ role: 'reviewer', place: 'dedicated', vramReserveMb: reserve }] };
    return monitor.guardCheck(input, monitor.guardMemory(), monitor.guardConfig(cfg)).stops.length;
  };
  assert.equal(run(250, 256), 0); assert.equal(run(100, 256), 1);
  assert.equal(run(250, null), 1); assert.equal(run(250, 700), 1);
  assert.equal(run(250, 256, { minVramFreeMb: 300 }), 1);
});
