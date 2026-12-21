'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const monitor = require('../build/app/monitor');

const MIB = 1024 ** 2;

test('o script só aceita portas inteiras', () => {
  const script = monitor.monitorScript([8080, '8081', 'x;Stop-Computer', -1, 1.5, 70000]);
  assert.match(script, /\$ports=@\(8080,8081\)/);
  assert.doesNotMatch(script, /Stop-Computer/);
});

test('lê VRAM dedicada e compartilhada, processos e conexões', () => {
  const raw = JSON.stringify({
    totalKiB: 32 * 1024 * 1024, freeKiB: 20 * 1024 * 1024, cpu: 37,
    adapters: [{ luid: '00000000000ABCDE', name: 'AMD Radeon RX 6600', total: 8 * 1024 * MIB }, { luid: 'FFFF', name: 'Antiga', total: 1 }],
    adapterUsage: [
      { name: 'luid_0x00000000_0x000ABCDE_phys_0', dedicated: 2048 * MIB, shared: 100 * MIB },
      { name: 'luid_0x00000000_0x000ABCDE_phys_1', dedicated: 1024 * MIB, shared: 0 },
    ],
    processes: { id: 4242, name: 'llama-server', workingSet: 512 * MIB, cpu: 12.5, started: '2026-12-05T10:00:00Z', path: 'C:\\llama\\llama-server.exe' },
    processUsage: [{ name: 'pid_4242_luid_0x00000000_0x000ABCDE_phys_0', dedicated: 3000 * MIB, shared: 50 * MIB }],
    connections: { pid: 4242, localPort: 8080, remoteAddress: '127.0.0.1', remotePort: 51000, since: '2026-12-05T10:01:00Z' },
  });
  const m = monitor.parseMonitor(raw);
  assert.deepEqual(m.ram, { total: 32768, used: 12288 });
  assert.equal(m.cpu, 37);
  assert.equal(m.adapters.length, 1);
  assert.equal(m.adapters[0].dedicated, 3072);
  assert.equal(m.adapters[0].shared, 100);
  assert.equal(m.processes[0].pid, 4242);
  assert.equal(m.processes[0].gpu, 3000);
  assert.equal(m.processes[0].gpuShared, 50);
  assert.equal(m.connections[0].remotePort, 51000);
  assert.equal(monitor.parseMonitor('não é json'), null);
});

test('tokens/s vem da diferença entre duas leituras da mesma tarefa', () => {
  const history = new Map();
  const slot = (decoded, task = 7, busy = true) => [{ id: 0, id_task: task, is_processing: busy, n_ctx: 8192, next_token: [{ n_decoded: decoded }] }];
  assert.equal(monitor.summarizeSlots(slot(10), history, 'chat', 1000)[0].speed, null);
  const second = monitor.summarizeSlots(slot(40), history, 'chat', 3000)[0];
  assert.equal(second.speed, 15);
  assert.equal(second.busy, true);
  assert.equal(monitor.summarizeSlots(slot(5, 8), history, 'chat', 4000)[0].speed, null, 'outra tarefa reinicia a medição');
  const idle = monitor.summarizeSlots(slot(0, -1, false), history, 'chat', 5000)[0];
  assert.equal(idle.busy, false);
  assert.equal(history.size, 0);
});

test('o registro de sockets lista e derruba só a conexão pedida', async () => {
  const tracker = monitor.createSocketTracker();
  const server = http.createServer(() => {});
  tracker.watch(server, 'control');
  tracker.watch(server, 'control');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const a = net.connect(port, '127.0.0.1'), b = net.connect(port, '127.0.0.1');
  await Promise.all([a, b].map(s => new Promise(r => s.once('connect', r))));
  while (tracker.size() < 2) await new Promise(r => setTimeout(r, 10));
  const list = tracker.list();
  assert.equal(list.length, 2);
  assert.equal(list[0].kind, 'control');
  const closed = new Promise(r => a.once('close', r));
  assert.equal(tracker.drop(list.find(c => c.remotePort === a.localPort).id), true);
  await closed;
  assert.equal(b.destroyed, false);
  assert.equal(tracker.drop(9999), false);
  b.destroy();
  await new Promise(r => server.close(r));
});

test('lê /slots e limpa um slot com a chave', async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push([req.method, req.url, req.headers.authorization]);
    if (req.url === '/slots') { res.end(JSON.stringify([{ id: 0, is_processing: false }])); return; }
    res.end('{"id_slot":0}');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  assert.deepEqual((await monitor.fetchSlots('127.0.0.1', port, 'k')).slots, [{ id: 0, is_processing: false }]);
  assert.equal((await monitor.eraseSlot('127.0.0.1', port, 'k', 0)).ok, true);
  await assert.rejects(monitor.eraseSlot('127.0.0.1', port, null, -1));
  assert.deepEqual(seen, [['GET', '/slots', 'Bearer k'], ['POST', '/slots/0?action=erase', 'Bearer k']]);
  await new Promise(r => server.close(r));
});

// ---- Vigia dos modelos locais (sem GPU: leituras simuladas e só a lógica) ----
const GUARD = { ...monitor.GUARD_DEFAULTS, stopMain: true };
const I = 'integrated', D = 'dedicated', C = 'cpu';
const both = (extra = {}) => [
  { role: 'decider', place: I, slots: [], ...extra.decider },
  { role: 'reviewer', place: I, slots: [], ...extra.reviewer },
];
const sample = (over = {}) => ({ at: 100000, ramFreeMb: 8000, commitFreeMb: 20000, gpuSharedFreeMb: 6000, dedicated: [], driverResets: 0, roles: both(), ...over });
const rtx = (over = {}) => ({ name: 'NVIDIA GeForce RTX 3060 Laptop GPU', source: 'nvidia-smi', vramTotalMb: 6144, vramFreeMb: 2000, tempC: 65, throttle: [], ...over });
const roles = s => s.stops.map(x => [x.role, x.kind]);

test('vigia: com tudo normal não para nem avisa', () => {
  const r = monitor.guardCheck(sample({ dedicated: [rtx()] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops, []);
  assert.deepEqual(r.warnings, []);
});

test('vigia: com pouca RAM para o revisor, depois o decisor e, só então, o principal', () => {
  const all = [{ role: 'chat', place: D }, { role: 'decider', place: C }, { role: 'reviewer', place: I, slots: [] }];
  let r = monitor.guardCheck(sample({ ramFreeMb: 1000, roles: all }), monitor.guardMemory(), GUARD);
  assert.deepEqual(roles(r), [['reviewer', 'ram']]);
  assert.match(r.stops[0].reason, /RAM livre está em 1,0 GB, abaixo do limite de 1,5 GB/);
  // Dentro da pausa: espera a memória do revisor voltar.
  r = monitor.guardCheck(sample({ at: 105000, ramFreeMb: 1000, roles: all.slice(0, 2) }), r.memory, GUARD);
  assert.deepEqual(r.stops, []);
  r = monitor.guardCheck(sample({ at: 111000, ramFreeMb: 1000, roles: all.slice(0, 2) }), r.memory, GUARD);
  assert.deepEqual(roles(r), [['decider', 'ram']]);
  r = monitor.guardCheck(sample({ at: 122000, ramFreeMb: 1000, roles: all.slice(0, 1) }), r.memory, GUARD);
  assert.deepEqual(roles(r), [['chat', 'ram']]);
});

test('vigia: com "parar o principal" desligado só avisa quando sobra o principal', () => {
  const r = monitor.guardCheck(sample({ ramFreeMb: 1000, roles: [{ role: 'chat', place: D }] }), monitor.guardMemory(), { ...GUARD, stopMain: false });
  assert.deepEqual(r.stops, []);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0].text, /RAM livre.*parar o principal está desligado/);
});

test('vigia: memória comprometida no limite também para os auxiliares primeiro', () => {
  const r = monitor.guardCheck(sample({ commitFreeMb: 1500, roles: [{ role: 'chat', place: D }, { role: 'decider', place: C }] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(roles(r), [['decider', 'commit']]);
  assert.match(r.stops[0].reason, /memória comprometida livre está em 1,5 GB/);
});

test('vigia: GPU dedicada sem VRAM ou quente demais para quem está nela, revisor antes do principal', () => {
  const on = [{ role: 'chat', place: D }, { role: 'reviewer', place: C }, { role: 'decider', place: D }];
  let r = monitor.guardCheck(sample({ roles: on, dedicated: [rtx({ vramFreeMb: 100 })] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(roles(r), [['decider', 'vram']], 'o revisor na CPU não libera VRAM');
  assert.match(r.stops[0].reason, /100 MB de VRAM livre, abaixo do limite de 256 MB/);
  r = monitor.guardCheck(sample({ at: 200000, roles: on.slice(0, 2), dedicated: [rtx({ tempC: 91 })] }), r.memory, GUARD);
  assert.deepEqual(roles(r), [['chat', 'temp']]);
  // Limite 0 desliga a checagem.
  const off = monitor.guardCheck(sample({ roles: on, dedicated: [rtx({ vramFreeMb: 100, tempC: 99 })] }), monitor.guardMemory(), { ...GUARD, minVramFreeMb: 0, maxGpuTempC: 0 });
  assert.deepEqual(off.stops, []);
});

test('vigia: temperatura de aviso e relógio reduzido só avisam, e não repetem a cada leitura', () => {
  let r = monitor.guardCheck(sample({ dedicated: [rtx({ tempC: 86, throttle: ['temperatura (hardware)'] })] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops, []);
  assert.deepEqual(r.warnings.map(w => w.key), ['temp:NVIDIA GeForce RTX 3060 Laptop GPU', 'throttle:NVIDIA GeForce RTX 3060 Laptop GPU']);
  assert.match(r.warnings[1].text, /relógio reduzido por temperatura \(hardware\)/);
  r = monitor.guardCheck(sample({ at: 160000, dedicated: [rtx({ tempC: 86 })] }), r.memory, GUARD);
  assert.deepEqual(r.warnings, []);
  r = monitor.guardCheck(sample({ at: 100000 + GUARD.warnEverySec * 1000, dedicated: [rtx({ tempC: 86 })] }), r.memory, GUARD);
  assert.equal(r.warnings.length, 1);
});

test('vigia: pouca memória compartilhada só para quem está na GPU integrada', () => {
  const mixed = [{ role: 'reviewer', place: D }, { role: 'decider', place: I, slots: [] }];
  const r = monitor.guardCheck(sample({ gpuSharedFreeMb: 700, roles: mixed }), monitor.guardMemory(), GUARD);
  assert.deepEqual(roles(r), [['decider', 'gpu']]);
  const none = monitor.guardCheck(sample({ gpuSharedFreeMb: 700, roles: [{ role: 'reviewer', place: D }] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(none.stops, []);
  // Sem leitura (fora do Windows ou contador indisponível): não decide nada pela memória.
  assert.deepEqual(monitor.guardCheck(sample({ gpuSharedFreeMb: null, ramFreeMb: null, commitFreeMb: null }), monitor.guardMemory(), GUARD).stops, []);
});

test('vigia: reinício do driver de vídeo (4101) para o revisor e o decisor em GPU; o principal recebe aviso', () => {
  const on = [{ role: 'chat', place: D }, { role: 'reviewer', place: I, slots: [] }, { role: 'decider', place: C }];
  const r = monitor.guardCheck(sample({ driverResets: 1, drivers: ['amdkmdag'], roles: on }), monitor.guardMemory(), GUARD);
  assert.deepEqual(roles(r), [['reviewer', 'driver']]);
  assert.match(r.stops[0].reason, /driver de vídeo \(amdkmdag\) \(evento 4101\)/);
  assert.deepEqual(r.warnings.map(w => w.role), ['chat']);
  assert.deepEqual(monitor.guardCheck(sample({ driverResets: 2 }), monitor.guardMemory(), GUARD).stops.map(s => s.role), ['reviewer', 'decider']);
});

test('vigia: pedido acima do tempo limite para o papel na GPU integrada; fora dela só avisa', () => {
  const busy = task => ({ slots: [{ id: 0, busy: true, task }] });
  let r = monitor.guardCheck(sample({ at: 0, roles: both({ decider: busy(7) }) }), monitor.guardMemory(), GUARD);
  r = monitor.guardCheck(sample({ at: 119000, roles: both({ decider: busy(7) }) }), r.memory, GUARD);
  assert.deepEqual(r.stops, []);
  // Outro pedido no mesmo slot zera a contagem.
  const other = monitor.guardCheck(sample({ at: 119000, roles: both({ decider: busy(8) }) }), r.memory, GUARD);
  assert.deepEqual(monitor.guardCheck(sample({ at: 130000, roles: both({ decider: busy(8) }) }), other.memory, GUARD).stops, []);
  r = monitor.guardCheck(sample({ at: 120000, roles: both({ decider: busy(7) }) }), r.memory, GUARD);
  assert.deepEqual(roles(r), [['decider', 'timeout']]);
  assert.match(r.stops[0].reason, /passou de 120 s/);
  const gpu = [{ role: 'reviewer', place: D, slots: [{ id: 0, busy: true, task: 1 }] }];
  let d = monitor.guardCheck(sample({ at: 0, roles: gpu }), monitor.guardMemory(), GUARD);
  d = monitor.guardCheck(sample({ at: 600000, roles: gpu }), d.memory, GUARD);
  assert.deepEqual(d.stops, []);
  assert.match(d.warnings[0].text, /Revisor: um pedido passou de 600 s/);
});

test('vigia: mede o tempo de resposta de cada pedido por papel', () => {
  const at = (ms, slots, role = 'chat') => sample({ at: ms, roles: [{ role, place: D, slots }] });
  let m = monitor.guardMemory();
  m = monitor.guardCheck(at(0, [{ id: 0, busy: true, task: 1 }]), m, GUARD).memory;
  m = monitor.guardCheck(at(5000, [{ id: 0, busy: true, task: 1 }]), m, GUARD).memory;
  m = monitor.guardCheck(at(10000, [{ id: 0, busy: true, task: 2 }]), m, GUARD).memory;
  m = monitor.guardCheck(at(12000, [{ id: 0, busy: false, task: -1 }]), m, GUARD).memory;
  assert.deepEqual(m.responses.chat, { lastMs: 2000, maxMs: 10000, count: 2 });
  const lines = monitor.guardSummary(at(12000, []), m);
  assert.ok(lines.some(l => /Principal \(GPU\): último pedido 2,0 s, mais longo 10 s \(2 pedidos\)/.test(l)), lines.join('\n'));
});

test('vigia: servidor na GPU integrada que para de responder é parado depois do limite', () => {
  let r = monitor.guardCheck(sample({ at: 0, roles: both({ reviewer: { slots: null } }) }), monitor.guardMemory(), GUARD);
  r = monitor.guardCheck(sample({ at: 44000, roles: both({ reviewer: { slots: null } }) }), r.memory, GUARD);
  assert.deepEqual(r.stops, []);
  const back = monitor.guardCheck(sample({ at: 44500, roles: both() }), r.memory, GUARD);
  assert.deepEqual(monitor.guardCheck(sample({ at: 50000, roles: both({ reviewer: { slots: null } }) }), back.memory, GUARD).stops, []);
  r = monitor.guardCheck(sample({ at: 45000, roles: both({ reviewer: { slots: null } }) }), r.memory, GUARD);
  assert.deepEqual(roles(r), [['reviewer', 'hang']]);
  // Sem consulta (slots ausente) não conta como travado.
  assert.deepEqual(monitor.guardCheck(sample({ at: 9e6, roles: [{ role: 'decider', place: I }] }), { ...monitor.guardMemory(), silentSince: { decider: 0 } }, GUARD).stops, []);
});

test('vigia: configuração com padrões, faixas, validação da tela e desligamento', () => {
  const cfg = monitor.guardConfig({ minRamFreeMb: 2048, intervalSec: 0, deciderTimeoutSec: 'x', cooldownSec: '' });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.stopMain, true);
  assert.equal(cfg.minRamFreeMb, 2048);
  assert.equal(cfg.intervalSec, monitor.GUARD_DEFAULTS.intervalSec);
  assert.equal(cfg.deciderTimeoutSec, monitor.GUARD_DEFAULTS.deciderTimeoutSec);
  assert.equal(monitor.guardConfig(undefined).minRamFreeMb, 1536);
  assert.equal(monitor.guardConfig({ enabled: false }).enabled, false);
  const saved = monitor.validateGuard({ enabled: false, minVramFreeMb: '512', maxGpuTempC: 0 }, { minRamFreeMb: 3000 });
  assert.deepEqual([saved.enabled, saved.minVramFreeMb, saved.maxGpuTempC, saved.minRamFreeMb], [false, 512, 0, 3000]);
  assert.throws(() => monitor.validateGuard({ minRamFreeMb: -1 }), /RAM livre mínima deve ficar entre 0 e 262144/);
  assert.throws(() => monitor.validateGuard({ maxGpuTempC: '' }), /Temperatura máxima/);
  assert.throws(() => monitor.validateGuard({ enabled: 'sim' }), /inválidos/);
});

test('vigia: o script do Windows só aceita um inteiro e lê o evento 4101 e a memória comprometida', () => {
  const script = monitor.guardScript(1766000000000);
  assert.match(script, /Id=4101/);
  assert.match(script, /ProviderName='Display'/);
  assert.match(script, /FromUnixTimeMilliseconds\(1766000000000\)/);
  assert.match(script, /FreeVirtualMemory/);
  assert.doesNotMatch(monitor.guardScript('1;Stop-Computer'), /Stop-Computer/);
});

test('vigia: leitura do Windows com integrada, dedicadas, memória comprometida e eventos do driver', () => {
  const raw = JSON.stringify({
    totalKiB: 32 * 1024 * 1024, commitTotalKiB: 40 * 1024 * 1024, commitFreeKiB: 10 * 1024 * 1024, driverResets: 1, drivers: ['amdkmdag', 'amdkmdag'],
    adapters: [
      { luid: '00000000000AAAA1', name: 'AMD Radeon(TM) Graphics', total: 512 * MIB },
      { luid: '00000000000BBBB2', name: 'NVIDIA GeForce RTX 3060 Laptop GPU', total: 6 * 1024 * MIB },
      { luid: '00000000000CCCC3', name: 'Microsoft Basic Render Driver', total: 0 },
      { luid: '00000000000DDDD4', name: 'AMD Radeon RX 6600', total: 8 * 1024 * MIB },
    ],
    adapterUsage: [
      { name: 'luid_0x00000000_0x000AAAA1_phys_0', dedicated: 100 * MIB, shared: 12 * 1024 * MIB },
      { name: 'luid_0x00000000_0x000BBBB2_phys_0', dedicated: 5 * 1024 * MIB, shared: 15 * 1024 * MIB },
      { name: 'luid_0x00000000_0x000CCCC3_phys_0', dedicated: 0, shared: 0 },
      { name: 'luid_0x00000000_0x000DDDD4_phys_0', dedicated: 7 * 1024 * MIB, shared: 0 },
    ],
  });
  const g = monitor.parseGuard(raw);
  assert.equal(g.driverResets, 1);
  assert.deepEqual(g.drivers, ['amdkmdag']);
  // Metade de 32 GB (16 GB) menos os 12 GB em uso na integrada; as dedicadas não entram na conta.
  assert.equal(g.gpuSharedFreeMb, 4 * 1024);
  assert.equal(g.commitFreeMb, 10 * 1024);
  assert.deepEqual(g.dedicated.map(d => [d.name, d.vramFreeMb]), [['NVIDIA GeForce RTX 3060 Laptop GPU', 1024], ['AMD Radeon RX 6600', 1024]]);
  assert.deepEqual(g.adapters.map(a => a.integrated), [true, false, false, false]);
  assert.equal(monitor.parseGuard(JSON.stringify({ totalKiB: 1024, adapters: [], adapterUsage: [] })).gpuSharedFreeMb, null);
  assert.equal(monitor.parseGuard('não é json'), null);
});

test('vigia: leitura do nvidia-smi com VRAM, temperatura e motivos de relógio reduzido', async () => {
  const out = '0, NVIDIA GeForce RTX 3060 Laptop GPU, 5200, 6144, 71, 0x0000000000000004\n1, NVIDIA RTX A2000, 1000, 12288, 88, 0x0000000000000048\n2, Tesla T4, [N/A], 15360, [N/A], [Not Supported]\nlixo\n';
  const gpus = monitor.parseNvidiaGuard(out);
  assert.deepEqual(gpus.map(g => [g.vramFreeMb, g.tempC, g.throttle]), [
    [944, 71, []],
    [11288, 88, ['redução pelo hardware', 'temperatura (hardware)']],
    [null, null, []],
  ]);
  // Drivers antigos não conhecem clocks_event_reasons: tenta o nome antigo.
  const calls = [];
  const read = await monitor.readNvidia(async (file, args) => { calls.push(args[0]); if (args[0].includes('clocks_event_reasons')) throw Error('Field not valid'); return out; });
  assert.equal(read.length, 3);
  assert.deepEqual(calls.map(c => c.split(',').at(-1)), ['clocks_event_reasons.active', 'clocks_throttle_reasons.active']);
  assert.equal(await monitor.readNvidia(async () => { throw Error('nvidia-smi não encontrado'); }), null);
  // As NVIDIA saem do nvidia-smi; a AMD dedicada continua vindo do Windows.
  const merged = monitor.mergeDedicated([{ name: 'NVIDIA GeForce RTX 3060 Laptop GPU', source: 'windows' }, { name: 'AMD Radeon RX 6600', source: 'windows' }], gpus.slice(0, 1));
  assert.deepEqual(merged.map(g => [g.name, g.source]), [['NVIDIA GeForce RTX 3060 Laptop GPU', 'nvidia-smi'], ['AMD Radeon RX 6600', 'windows']]);
  assert.equal(monitor.mergeDedicated([{ name: 'NVIDIA X', source: 'windows' }], null).length, 1);
});

function fakeGuard(over = {}) {
  const calls = { windows: 0, nvidia: 0, slots: 0, ram: 0, stops: [], warns: [], status: [], intervals: 0 };
  let cfg = over.config ?? {};
  let targets = over.targets ?? [{ role: 'reviewer', place: I, slots: true }, { role: 'decider', place: C, slots: true }];
  let t = 0;
  const guard = monitor.createGuard({
    config: () => cfg,
    targets: () => targets,
    readRam: () => { calls.ram++; return over.ram ?? 8000; },
    readWindows: async () => { calls.windows++; return over.windows ?? null; },
    readNvidia: async () => { calls.nvidia++; return over.nvidia ?? null; },
    readSlots: async () => { calls.slots++; return []; },
    onStop: (role, reason, kind) => { calls.stops.push([role, kind]); targets = targets.filter(x => x.role !== role); },
    onWarn: (role, text) => calls.warns.push([role, text]),
    onStatus: s => calls.status.push(s),
    now: () => (t += 1000),
    timers: { setInterval: () => { calls.intervals++; return 1; }, clearInterval: () => {} },
  });
  return { guard, calls, setConfig: c => { cfg = c; }, setTargets: x => { targets = x; } };
}

test('vigia desligado: nenhum relógio e nenhuma leitura', async () => {
  const { guard, calls } = fakeGuard({ config: { enabled: false } });
  assert.equal(guard.start(), false);
  assert.equal(guard.running(), false);
  assert.equal(await guard.tick(), null);
  assert.deepEqual([calls.intervals, calls.windows, calls.nvidia, calls.slots, calls.ram, calls.stops.length], [0, 0, 0, 0, 0, 0]);
});

test('vigia: liga com um modelo no ar, lê tudo, para o revisor e desliga quando a opção é desmarcada', async () => {
  const f = fakeGuard({ ram: 1000, nvidia: [rtx()], windows: { gpuSharedFreeMb: 5000, commitFreeMb: 9000, dedicated: [], driverResets: 0, drivers: [] } });
  assert.equal(f.guard.start(), true);
  assert.equal(f.calls.intervals, 1);
  const r = await f.guard.tick();
  assert.deepEqual(f.calls.stops, [['reviewer', 'ram']]);
  assert.deepEqual([f.calls.windows, f.calls.nvidia, f.calls.slots], [1, 1, 2]);
  assert.ok(f.calls.status[0].lines.some(l => /RTX 3060.*65 °C/.test(l)));
  assert.equal(r.stops.length, 1);
  f.setConfig({ enabled: false });
  assert.equal(await f.guard.tick(), null);
  assert.equal(f.guard.running(), false);
  assert.equal(f.calls.ram, 1);
  // Sem modelo no ar o relógio não começa.
  const idle = fakeGuard({ targets: [] });
  assert.equal(idle.guard.start(), false);
  assert.equal(idle.calls.intervals, 0);
});
