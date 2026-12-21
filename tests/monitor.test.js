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

// ---- Vigia do revisor e do decisor (sem GPU: só a lógica) ----
const GUARD = { ...monitor.GUARD_DEFAULTS, minRamFreeMb: 1536, minGpuSharedFreeMb: 1024, reviewerTimeoutSec: 600, deciderTimeoutSec: 120, unresponsiveSec: 45, cooldownSec: 10 };
const both = (extra = {}) => [
  { role: 'decider', integrated: true, slots: [], ...extra.decider },
  { role: 'reviewer', integrated: true, slots: [], ...extra.reviewer },
];
const sample = (over = {}) => ({ at: 100000, ramFreeMb: 8000, gpuSharedFreeMb: 6000, driverResets: 0, roles: both(), ...over });

test('vigia: com tudo normal não para nada', () => {
  const { stops } = monitor.guardCheck(sample(), monitor.guardMemory(), GUARD);
  assert.deepEqual(stops, []);
});

test('vigia: com pouca RAM para primeiro o revisor e, depois da pausa, o decisor', () => {
  let memory = monitor.guardMemory();
  let r = monitor.guardCheck(sample({ ramFreeMb: 1000 }), memory, GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['reviewer', 'ram']]);
  assert.match(r.stops[0].reason, /RAM livre em 1,0 GB, abaixo do limite de 1,5 GB/);
  memory = r.memory;
  // Ainda dentro da pausa: espera a memória do revisor voltar.
  r = monitor.guardCheck(sample({ at: 105000, ramFreeMb: 1000, roles: [both()[0]] }), memory, GUARD);
  assert.deepEqual(r.stops, []);
  r = monitor.guardCheck(sample({ at: 111000, ramFreeMb: 1000, roles: [both()[0]] }), r.memory, GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['decider', 'ram']]);
  // Sem revisor, a RAM baixa para o decisor mesmo fora da GPU integrada.
  r = monitor.guardCheck(sample({ ramFreeMb: 500, roles: [{ role: 'decider', integrated: false }] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops.map(s => s.role), ['decider']);
});

test('vigia: pouca memória compartilhada só para quem está na GPU integrada', () => {
  const roles = [{ role: 'reviewer', integrated: false }, { role: 'decider', integrated: true, slots: [] }];
  const r = monitor.guardCheck(sample({ gpuSharedFreeMb: 700, roles }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['decider', 'gpu']]);
  const none = monitor.guardCheck(sample({ gpuSharedFreeMb: 700, roles: [{ role: 'reviewer', integrated: false }] }), monitor.guardMemory(), GUARD);
  assert.deepEqual(none.stops, []);
  // Sem leitura (fora do Windows ou contador indisponível): não decide nada pela memória da placa.
  assert.deepEqual(monitor.guardCheck(sample({ gpuSharedFreeMb: null, ramFreeMb: null }), monitor.guardMemory(), GUARD).stops, []);
});

test('vigia: reinício do driver de vídeo (4101) para todos os papéis na GPU integrada de uma vez', () => {
  const roles = [{ role: 'reviewer', integrated: true, slots: [] }, { role: 'decider', integrated: false }];
  let r = monitor.guardCheck(sample({ driverResets: 1, roles }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['reviewer', 'driver']]);
  assert.match(r.stops[0].reason, /evento 4101/);
  r = monitor.guardCheck(sample({ driverResets: 2 }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops.map(s => s.role), ['reviewer', 'decider']);
});

test('vigia: pedido acima do tempo limite na GPU integrada para o papel', () => {
  const busy = task => ({ slots: [{ id: 0, busy: true, task }] });
  let r = monitor.guardCheck(sample({ at: 0, roles: both({ decider: busy(7) }) }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops, []);
  r = monitor.guardCheck(sample({ at: 119000, roles: both({ decider: busy(7) }) }), r.memory, GUARD);
  assert.deepEqual(r.stops, []);
  // Outro pedido no mesmo slot zera a contagem.
  const other = monitor.guardCheck(sample({ at: 119000, roles: both({ decider: busy(8) }) }), r.memory, GUARD);
  assert.deepEqual(monitor.guardCheck(sample({ at: 130000, roles: both({ decider: busy(8) }) }), other.memory, GUARD).stops, []);
  r = monitor.guardCheck(sample({ at: 120000, roles: both({ decider: busy(7) }) }), r.memory, GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['decider', 'timeout']]);
  assert.match(r.stops[0].reason, /passou de 120 s/);
  // Fora da GPU integrada, pedido longo não é motivo para parar.
  let cpu = monitor.guardCheck(sample({ at: 0, roles: [{ role: 'reviewer', integrated: false, slots: [{ id: 0, busy: true, task: 1 }] }] }), monitor.guardMemory(), GUARD);
  cpu = monitor.guardCheck(sample({ at: 9e6, roles: [{ role: 'reviewer', integrated: false, slots: [{ id: 0, busy: true, task: 1 }] }] }), cpu.memory, GUARD);
  assert.deepEqual(cpu.stops, []);
});

test('vigia: servidor na GPU integrada que para de responder é parado depois do limite', () => {
  let r = monitor.guardCheck(sample({ at: 0, roles: both({ reviewer: { slots: null } }) }), monitor.guardMemory(), GUARD);
  assert.deepEqual(r.stops, []);
  r = monitor.guardCheck(sample({ at: 44000, roles: both({ reviewer: { slots: null } }) }), r.memory, GUARD);
  assert.deepEqual(r.stops, []);
  // Voltou a responder: a contagem recomeça.
  const back = monitor.guardCheck(sample({ at: 44500, roles: both() }), r.memory, GUARD);
  assert.deepEqual(monitor.guardCheck(sample({ at: 50000, roles: both({ reviewer: { slots: null } }) }), back.memory, GUARD).stops, []);
  r = monitor.guardCheck(sample({ at: 45000, roles: both({ reviewer: { slots: null } }) }), r.memory, GUARD);
  assert.deepEqual(r.stops.map(s => [s.role, s.kind]), [['reviewer', 'hang']]);
  // Sem consulta (slots ausente) não conta como travado.
  assert.deepEqual(monitor.guardCheck(sample({ at: 9e6, roles: [{ role: 'decider', integrated: true }] }), { busy: {}, silentSince: { decider: 0 }, lastStopAt: null }, GUARD).stops, []);
});

test('vigia: configuração com padrões, faixas e desligamento', () => {
  const cfg = monitor.guardConfig({ minRamFreeMb: 2048, intervalSec: 0, deciderTimeoutSec: 'x', cooldownSec: '' });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.minRamFreeMb, 2048);
  assert.equal(cfg.intervalSec, monitor.GUARD_DEFAULTS.intervalSec);
  assert.equal(cfg.deciderTimeoutSec, monitor.GUARD_DEFAULTS.deciderTimeoutSec);
  assert.equal(cfg.cooldownSec, monitor.GUARD_DEFAULTS.cooldownSec);
  assert.equal(monitor.guardConfig(undefined).minRamFreeMb, 1536);
  assert.equal(monitor.guardConfig({ enabled: false }).enabled, false);
});

test('vigia: o script do Windows só aceita um inteiro e lê o evento 4101 do driver de vídeo', () => {
  const script = monitor.guardScript(1766000000000);
  assert.match(script, /Id=4101/);
  assert.match(script, /ProviderName='Display'/);
  assert.match(script, /FromUnixTimeMilliseconds\(1766000000000\)/);
  assert.doesNotMatch(monitor.guardScript('1;Stop-Computer'), /Stop-Computer/);
});

test('vigia: memória compartilhada livre da GPU integrada e eventos do driver', () => {
  const raw = JSON.stringify({
    totalKiB: 32 * 1024 * 1024, driverResets: 1,
    adapters: [
      { luid: '00000000000AAAA1', name: 'AMD Radeon(TM) Graphics', total: 512 * MIB },
      { luid: '00000000000BBBB2', name: 'NVIDIA GeForce RTX 3060 Laptop GPU', total: 6 * 1024 * MIB },
      { luid: '00000000000CCCC3', name: 'Microsoft Basic Render Driver', total: 0 },
    ],
    adapterUsage: [
      { name: 'luid_0x00000000_0x000AAAA1_phys_0', shared: 12 * 1024 * MIB },
      { name: 'luid_0x00000000_0x000BBBB2_phys_0', shared: 15 * 1024 * MIB },
      { name: 'luid_0x00000000_0x000CCCC3_phys_0', shared: 0 },
    ],
  });
  const g = monitor.parseGuard(raw);
  assert.equal(g.driverResets, 1);
  // Metade de 32 GB (16 GB) menos os 12 GB em uso na integrada; a RTX não entra na conta.
  assert.equal(g.gpuSharedFreeMb, 4 * 1024);
  assert.deepEqual(g.adapters.map(a => [a.name, a.integrated]), [['AMD Radeon(TM) Graphics', true], ['NVIDIA GeForce RTX 3060 Laptop GPU', false], ['Microsoft Basic Render Driver', false]]);
  assert.equal(monitor.parseGuard(JSON.stringify({ totalKiB: 1024, adapters: [], adapterUsage: [] })).gpuSharedFreeMb, null);
  assert.equal(monitor.parseGuard('não é json'), null);
});

test('vigia: /slots sem resposta é diferente de /slots desligado', async () => {
  const server = http.createServer((req, res) => { res.statusCode = 501; res.end(); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const off = await monitor.fetchSlots('127.0.0.1', port, null);
  assert.ok(off.error && !off.noAnswer);
  await new Promise(r => server.close(r));
  const gone = await monitor.fetchSlots('127.0.0.1', port, null, 1000);
  assert.equal(gone.noAnswer, true);
  assert.deepEqual(monitor.slotStates([{ id: 0, is_processing: true, id_task: 5 }, { id: 1, state: 0 }]), [{ id: 0, busy: true, task: 5 }, { id: 1, busy: false, task: -1 }]);
});
