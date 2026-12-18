'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createOriginServer, originLogLine } = require('../build/app/origin_server');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 2000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('until: tempo esgotado'); await sleep(5); } };

// Executor falso: o chat só termina quando liberado de fora ou quando o sinal aborta.
function fakeExecutor() {
  const calls = [], waiters = [], aborted = [];
  const executor = {
    async chat(job, _req, res, body) {
      calls.push(body.tag);
      await new Promise((resolve) => {
        const done = () => { job.end(); if (!res.writableEnded && !res.destroyed) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: body.tag })); } resolve(); };
        waiters.push({ tag: body.tag, done });
        if (body.teimoso) return;
        job.signal.addEventListener('abort', () => { aborted.push(body.tag); job.failure(); resolve(); }, { once: true });
      });
    },
  };
  const release = (tag) => waiters.find((w) => w.tag === tag).done();
  return { executor, calls, aborted, release };
}

async function start(t, extra = {}) {
  const fx = fakeExecutor();
  const events = [];
  const origin = createOriginServer({ role: 'chat', exposedModel: 'm', ownedBy: 'meu-dono', launcherKey: null,
    timeoutText: 'Tempo esgotado: teste.', failureText: 'Falha de teste.', executor: fx.executor, onEvent: (e) => events.push(e), ...extra });
  const port = await origin.listen(0, '127.0.0.1');
  t.after(() => origin.close());
  return { origin, port, events, ...fx };
}

// Pedido POST que devolve uma promessa com {status, body}; `req` permite fechar a conexão.
function post(port, tag, path = '/v1/chat/completions', payload) {
  let req;
  const p = new Promise((resolve, reject) => {
    req = http.request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => { let body = null; try { body = JSON.parse(raw); } catch {} resolve({ status: res.statusCode, body }); });
    });
    req.on('error', reject);
    req.end(JSON.stringify(payload || { tag, messages: [{ role: 'user', content: 'oi' }] }));
  });
  p.req = req;
  return p;
}

test('fila: com limit 2, o terceiro pedido fica queued e começa quando um termina', async (t) => {
  const s = await start(t, { limit: 2 });
  const a = post(s.port, 'a'), b = post(s.port, 'b');
  await until(() => s.calls.length === 2);
  const c = post(s.port, 'c');
  await until(() => s.origin.jobs().length === 3);
  const states = s.origin.jobs().map((j) => j.state);
  assert.deepEqual(states.sort(), ['queued', 'running', 'running']);
  assert.deepEqual(s.calls, ['a', 'b']);
  s.release('a');
  await until(() => s.calls.length === 3);
  assert.deepEqual(s.calls, ['a', 'b', 'c']);
  s.release('b'); s.release('c');
  const rs = await Promise.all([a, b, c]);
  assert.deepEqual(rs.map((r) => r.status), [200, 200, 200]);
});

test('fila cheia: limit 1 e maxQueue 1, o terceiro pedido recebe 429 com o texto fixo', async (t) => {
  const s = await start(t, { limit: 1, maxQueue: 1 });
  post(s.port, 'a'); await until(() => s.calls.length === 1);
  post(s.port, 'b'); await until(() => s.origin.jobs().length === 2);
  const r = await post(s.port, 'c');
  assert.equal(r.status, 429);
  assert.equal(r.body.error.message, 'Fila cheia: espere os pedidos em andamento terminarem.');
  assert.equal(r.body.error.type, 'rate_limit_exceeded');
  assert.equal(s.origin.jobs().length, 2);
  assert.deepEqual(s.calls, ['a']);
});

test('prazo conta a fila: timeoutMs 50 e limit 1, o pedido na fila recebe 504 com timeoutText e o executor não é chamado para ele', async (t) => {
  const s = await start(t, { limit: 1, timeoutMs: 50 });
  post(s.port, 'a', '/v1/chat/completions', { tag: 'a', teimoso: true, messages: [{ role: 'user', content: 'oi' }] }).catch(() => {});
  await until(() => s.calls.length === 1);
  const r = await post(s.port, 'b');
  assert.equal(r.status, 504);
  assert.equal(r.body.error.message, 'Tempo esgotado: teste.');
  assert.ok(!s.calls.includes('b'));
});

test('cancel(id) de um pedido na fila responde 502 "Pedido cancelado." e não chama o executor', async (t) => {
  const s = await start(t, { limit: 1 });
  post(s.port, 'a'); await until(() => s.calls.length === 1);
  const b = post(s.port, 'b');
  await until(() => s.origin.jobs().some((j) => j.state === 'queued'));
  const queued = s.origin.jobs().find((j) => j.state === 'queued');
  assert.equal(s.origin.cancel(queued.id), true);
  const r = await b;
  assert.equal(r.status, 502);
  assert.equal(r.body.error.message, 'Pedido cancelado.');
  assert.deepEqual(s.calls, ['a']);
});

test('cliente que fecha na fila tira o pedido da fila', async (t) => {
  const s = await start(t, { limit: 1 });
  post(s.port, 'a'); await until(() => s.calls.length === 1);
  const b = post(s.port, 'b'); b.catch(() => {});
  await until(() => s.origin.jobs().length === 2);
  b.req.destroy();
  await until(() => s.origin.jobs().length === 1);
  assert.equal(s.origin.jobs().length, 1);
  assert.deepEqual(s.calls, ['a']);
  s.release('a');
  await sleep(30);
  assert.deepEqual(s.calls, ['a']);
});

test('close() aborta o signal dos jobs em andamento', async (t) => {
  const s = await start(t);
  post(s.port, 'a').catch(() => {});
  await until(() => s.calls.length === 1);
  s.origin.close();
  await until(() => s.aborted.length === 1);
  assert.deepEqual(s.aborted, ['a']);
});

test('check do executor responde 400 antes de criar job', async (t) => {
  const s = await start(t, { executor: { check: (route, body) => (body.ruim ? { status: 400, message: 'ruim demais.' } : null), chat: async (job, _q, res) => { job.end(); res.end('{}'); } } });
  const r = await post(s.port, 'x', '/v1/chat/completions', { ruim: true });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, { error: { message: 'ruim demais.', type: 'invalid_request_error' } });
  assert.equal(s.events.filter((e) => e.kind === 'inicio').length, 0);
  assert.equal(s.origin.jobs().length, 0);
});

test('/v1/models usa ownedBy', async (t) => {
  const s = await start(t);
  const body = await new Promise((resolve) => http.get({ host: '127.0.0.1', port: s.port, path: '/v1/models' }, (res) => { let raw = ''; res.on('data', (c) => { raw += c; }); res.on('end', () => resolve(JSON.parse(raw))); }));
  assert.deepEqual(body.data, [{ id: 'm', object: 'model', owned_by: 'meu-dono' }]);
});

test('originLogLine continua exportada', () => {
  assert.equal(originLogLine({ id: 3, kind: 'inicio', route: 'chat' }), '[nuvem] pedido 3: início');
});

test('executor que rejeita: cliente recebe 500 e a vaga é liberada para o próximo da fila', async (t) => {
  const calls = [];
  const s = await start(t, { limit: 1, executor: { async chat(job, _q, res, body) {
    calls.push(body.tag);
    if (body.tag === 'ruim') throw new Error('quebrou');
    job.end(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}');
  } } });
  const ruim = post(s.port, 'ruim'), bom = post(s.port, 'bom');
  const [r1, r2] = await Promise.all([ruim, bom]);
  assert.equal(r1.status, 500);
  assert.equal(r1.body.error.message, 'Erro interno do repasse.');
  assert.equal(r2.status, 200);
  assert.deepEqual(calls, ['ruim', 'bom']);
  assert.equal(s.origin.jobs().length, 0);
  assert.ok(s.events.some((e) => e.kind === 'erro'));
});

test('executor que lança de forma síncrona: 500, vaga liberada e o próximo da fila roda', async (t) => {
  const calls = [];
  const s = await start(t, { limit: 1, executor: { chat(job, _q, res, body) {
    calls.push(body.tag);
    if (body.tag === 'ruim') throw new Error('quebrou');
    job.end(); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}');
    return Promise.resolve();
  } } });
  const [r1, r2] = await Promise.all([post(s.port, 'ruim'), post(s.port, 'bom')]);
  assert.equal(r1.status, 500);
  assert.equal(r2.status, 200);
  assert.deepEqual(calls, ['ruim', 'bom']);
  assert.equal(s.origin.jobs().length, 0);
});

test('executor sem decide: rota do Decisor responde 404 e não cria job', async (t) => {
  const s = await start(t, { role: 'decider', executor: { chat: async () => {} } });
  const r = await post(s.port, 'x', '/v1/systemone', { questions: { a: {} } });
  assert.equal(r.status, 404);
  assert.equal(s.events.length, 0);
  assert.equal(s.origin.jobs().length, 0);
});
