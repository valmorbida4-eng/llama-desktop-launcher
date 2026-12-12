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
