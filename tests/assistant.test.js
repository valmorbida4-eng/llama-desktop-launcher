'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAssistant } = require('../build/app/assistant');

const MSGS = [{ role: 'user', content: 'oi' }];

function setup(over = {}) {
  const calls = { spawn: 0, stop: 0, posts: [] };
  let t = 0;
  const deps = {
    spawnServer: async () => { calls.spawn++; return 'http://127.0.0.1:8390/v1'; },
    stopServer: async () => { calls.stop++; },
    mainEndpoint: () => null,
    admitMemory: async () => true,
    post: async function* (url, body) { calls.posts.push({ url, body }); yield 'olá'; yield '!'; },
    now: () => t,
    schedule: () => () => {},
    ...over,
  };
  return { a: createAssistant(deps), calls, advance: (ms) => { t += ms; } };
}

async function collect(it) { let s = ''; for await (const c of it) s += c; return s; }

test('com o principal ativo, posta nele e nunca sobe o pequeno', async () => {
  const { a, calls } = setup({ mainEndpoint: () => 'http://127.0.0.1:8080/v1' });
  assert.equal(await collect(a.ask(MSGS)), 'olá!');
  assert.equal(calls.posts[0].url, 'http://127.0.0.1:8080/v1/chat/completions');
  assert.equal(calls.posts[0].body.stream, true);
  assert.deepEqual(calls.posts[0].body.messages, MSGS);
  assert.equal(calls.spawn, 0);
  assert.equal(a.status().via, 'main');
});

test('sem principal e sem memória: ASSISTANT_NO_MEMORY, sem spawn', async () => {
  const { a, calls } = setup({ admitMemory: async () => false });
  await assert.rejects(collect(a.ask(MSGS)), /ASSISTANT_NO_MEMORY/);
  assert.equal(calls.spawn, 0);
});

test('sem principal e com memória: sobe o pequeno uma vez em duas perguntas', async () => {
  const { a, calls } = setup();
  await collect(a.ask(MSGS));
  await collect(a.ask(MSGS));
  assert.equal(calls.spawn, 1);
  assert.equal(calls.posts[1].url, 'http://127.0.0.1:8390/v1/chat/completions');
  assert.deepEqual(a.status(), { running: true, via: 'small' });
});

test('10 min sem perguntas: para o pequeno', async () => {
  const { a, calls, advance } = setup();
  await collect(a.ask(MSGS));
  advance(599999); await a.checkIdle();
  assert.equal(calls.stop, 0);
  advance(1); await a.checkIdle();
  assert.equal(calls.stop, 1);
  assert.equal(a.status().running, false);
});

test('yieldFor com o pequeno rodando: para antes de resolver', async () => {
  const { a, calls } = setup();
  await collect(a.ask(MSGS));
  await a.yieldFor('main');
  assert.equal(calls.stop, 1);
  assert.equal(a.status().running, false);
  await a.yieldFor('decider');
  assert.equal(calls.stop, 1);
});

test('principal cai no meio: ASSISTANT_MAIN_GONE, sem spawn', async () => {
  const { a, calls } = setup({
    mainEndpoint: () => 'http://127.0.0.1:8080/v1',
    post: async function* () { yield 'a'; throw new Error('ECONNRESET'); },
  });
  await assert.rejects(collect(a.ask(MSGS)), /ASSISTANT_MAIN_GONE/);
  assert.equal(calls.spawn, 0);
});

function deferred() { let resolve; const p = new Promise((r) => { resolve = r; }); return { p, resolve }; }

test('stop durante a subida: a pergunta em espera recebe ASSISTANT_STOPPED e não posta', async () => {
  const gate = deferred();
  const { a, calls } = setup({ spawnServer: async () => { calls.spawn++; await gate.p; return 'http://127.0.0.1:8390/v1'; } });
  const asking = collect(a.ask(MSGS));
  await new Promise((r) => setImmediate(r));
  const stopping = a.stop();
  gate.resolve();
  await assert.rejects(asking, /ASSISTANT_STOPPED/);
  await stopping;
  assert.equal(calls.posts.length, 0);
  assert.ok(calls.stop >= 1);
  assert.equal(a.status().running, false);
});

test('pergunta nova durante o stop espera o stop e sobe outro servidor', async () => {
  const gate = deferred();
  const { a, calls } = setup({ stopServer: async () => { calls.stop++; await gate.p; } });
  await collect(a.ask(MSGS));
  const stopping = a.stop();
  const asking = collect(a.ask(MSGS));
  await new Promise((r) => setImmediate(r));
  assert.equal(calls.spawn, 1);
  gate.resolve();
  await stopping;
  assert.equal(await asking, 'olá!');
  assert.equal(calls.spawn, 2);
  assert.equal(calls.stop, 1);
  assert.equal(a.status().running, true);
});

test('duas perguntas ao mesmo tempo: a segunda recebe ASSISTANT_BUSY', async () => {
  const gate = deferred();
  const { a } = setup({ post: async function* () { await gate.p; yield 'x'; } });
  const first = collect(a.ask(MSGS));
  await new Promise((r) => setImmediate(r));
  await assert.rejects(collect(a.ask(MSGS)), /ASSISTANT_BUSY/);
  gate.resolve();
  assert.equal(await first, 'x');
  assert.equal(await collect(a.ask(MSGS)), 'x');
});

test('avisa quando cede memória ou para por ociosidade', async () => {
  const events = [];
  const { a, advance } = setup({ onStopped: (info) => events.push(info) });
  await collect(a.ask(MSGS));
  await a.yieldFor('reviewer');
  await collect(a.ask(MSGS));
  advance(600000); await a.checkIdle();
  await collect(a.ask(MSGS));
  await a.stop();
  assert.deepEqual(events, [{ reason: 'yield', role: 'reviewer' }, { reason: 'idle', role: null }]);
});

test('smallExtra vai só na chamada ao pequeno, nunca ao principal', async () => {
  const extra = () => ({ max_tokens: 300, chat_template_kwargs: { enable_thinking: false } });
  const small = setup({ smallExtra: extra });
  await collect(small.a.ask(MSGS));
  assert.equal(small.calls.posts[0].body.max_tokens, 300);
  assert.deepEqual(small.calls.posts[0].body.chat_template_kwargs, { enable_thinking: false });
  assert.equal(small.calls.posts[0].body.stream, true);
  const main = setup({ smallExtra: extra, mainEndpoint: () => 'http://127.0.0.1:8080/v1' });
  await collect(main.a.ask(MSGS));
  assert.equal(main.calls.posts[0].body.max_tokens, undefined);
  assert.equal(main.calls.posts[0].body.chat_template_kwargs, undefined);
});

// Dublê de post que respeita o signal: fica parado até ser abortado e então falha como o fetch.
function abortablePost(urls) {
  return async function* (url, body, signal) {
    urls.push(url);
    yield 'a';
    await new Promise((_, reject) => {
      if (!signal) return; // sem signal fica preso para sempre (o bug)
      signal.addEventListener('abort', () => reject(new Error('terminated')), { once: true });
    });
  };
}

test('Parar interrompe resposta do principal e libera nova pergunta', async () => {
  const urls = [];
  const { a } = setup({ mainEndpoint: () => 'http://127.0.0.1:8080/v1', post: abortablePost(urls) });
  const first = collect(a.ask(MSGS));
  await new Promise((r) => setImmediate(r));
  await a.stop();
  await assert.rejects(first, /ASSISTANT_STOPPED/);
  const second = collect(a.ask(MSGS));
  await new Promise((r) => setImmediate(r));
  await a.stop();
  await assert.rejects(second, /ASSISTANT_STOPPED/);
  assert.equal(urls.length, 2);
});

test('Parar durante resposta do pequeno lança ASSISTANT_STOPPED, não o erro cru', async () => {
  const urls = [];
  const { a } = setup({ post: abortablePost(urls) });
  const first = collect(a.ask(MSGS));
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  await a.stop();
  await assert.rejects(first, /ASSISTANT_STOPPED/);
});
