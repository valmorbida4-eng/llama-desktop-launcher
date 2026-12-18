'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createCliOrigin, promptFromMessages, chatRefusal, decisionRequest, toJevAnswers } = require('../build/app/cli_origin');
const { CliFailure } = require('../build/app/cli_run');

const TOOLS = 'A origem CLI não executa ferramentas. Para o OpenCode com ferramentas, use a origem API ou Local.';
const IMAGES = 'A origem CLI só lê texto. Para imagens, use Local (modelo com visão) ou API.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function post(port, path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer k' } }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => resolve({ status: res.statusCode, text }));
    });
    req.on('error', reject);
    req.end(data);
  });
}

async function origin(t, run, role = 'chat', extra = {}) {
  const o = createCliOrigin({ role, exposedModel: 'cli-x', program: 'claude', resolved: { command: 'x', prefixArgs: [] }, model: 'sonnet', launcherKey: 'k', run, ...extra });
  const port = await o.listen(0, '127.0.0.1');
  t.after(() => o.close());
  return { o, port };
}
const msgs = [{ role: 'user', content: 'oi' }];

test('promptFromMessages: mensagens viram um prompt com papéis; uma pergunta simples passa como está', () => {
  assert.equal(promptFromMessages([{ role: 'user', content: 'oi' }]), 'oi');
  const p = promptFromMessages([{ role: 'system', content: 'seja breve' }, { role: 'user', content: [{ type: 'text', text: 'oi' }] }, { role: 'assistant', content: 'olá' }, { role: 'user', content: 'e aí?' }]);
  assert.match(p, /### Sistema\nseja breve/);
  assert.match(p, /### Usuário\noi/);
  assert.match(p, /### Assistente\n$/);
  assert.throws(() => promptFromMessages([]), /não vazia/);
  assert.throws(() => promptFromMessages([{ role: 'hacker', content: 'x' }]), /inválido/);
});

test('ferramentas recusam com o texto fixo; tool_choice "none" passa', async (t) => {
  const { port } = await origin(t, async () => ({ text: 'ok' }));
  const a = await post(port, '/v1/chat/completions', { messages: msgs, tools: [{ type: 'function' }] });
  assert.equal(a.status, 400);
  assert.equal(JSON.parse(a.text).error.message, TOOLS);
  assert.equal((await post(port, '/v1/chat/completions', { messages: msgs, tool_choice: 'auto' })).status, 400);
  assert.equal((await post(port, '/v1/chat/completions', { messages: msgs, tool_choice: 'none', tools: [] })).status, 200);
  assert.equal(chatRefusal({ messages: msgs, tool_choice: null }), null);
});

test('histórico com role tool não recusa', async (t) => {
  const { port } = await origin(t, async () => ({ text: 'ok' }));
  const r = await post(port, '/v1/chat/completions', { messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: '', tool_calls: [{ id: '1' }] }, { role: 'tool', content: 'r' }] });
  assert.equal(r.status, 200);
});

test('imagem em content → 400 com o texto fixo', async (t) => {
  const { port } = await origin(t, async () => ({ text: 'ok' }));
  const r = await post(port, '/v1/chat/completions', { messages: [{ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'image_url', image_url: { url: 'x' } }] }] });
  assert.equal(r.status, 400);
  assert.equal(JSON.parse(r.text).error.message, IMAGES);
});

test('sem stream devolve chat.completion com o texto e sem usage quando o programa não informou', async (t) => {
  let seen;
  const { port } = await origin(t, async (o) => { seen = o; return { text: 'olá' }; });
  const r = await post(port, '/v1/chat/completions', { messages: msgs });
  const body = JSON.parse(r.text);
  assert.equal(body.object, 'chat.completion');
  assert.equal(body.model, 'cli-x');
  assert.equal(body.choices[0].message.content, 'olá');
  assert.equal('usage' in body, false);
  assert.equal(seen.program, 'claude');
  assert.equal(seen.model, 'sonnet');
  assert.equal(seen.stream, false);
  assert.equal(seen.prompt, 'oi');
  const u = await (await origin(t, async () => ({ text: 'a', usage: { prompt: 3, completion: 4 } }))).port;
  const b2 = JSON.parse((await post(u, '/v1/chat/completions', { messages: msgs })).text);
  assert.deepEqual(b2.usage, { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 });
});

function events(text) { return text.split('\n\n').filter(Boolean); }

test('stream com partes manda um chunk por parte e termina com [DONE]', async (t) => {
  const { port } = await origin(t, async (o) => { o.onText('a'); o.onText('b'); return { text: 'ab', usage: { prompt: 1, completion: 2 } }; });
  const r = await post(port, '/v1/chat/completions', { messages: msgs, stream: true });
  const ev = events(r.text);
  assert.equal(ev.at(-1), 'data: [DONE]');
  const js = ev.slice(0, -1).map((e) => JSON.parse(e.slice(6)));
  assert.equal(js[0].choices[0].delta.role, 'assistant');
  assert.deepEqual(js.slice(1, -1).map((j) => j.choices[0].delta.content), ['a', 'b']);
  const last = js.at(-1);
  assert.equal(last.choices[0].finish_reason, 'stop');
  assert.deepEqual(last.usage, { prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 });
  assert.match(last.id, /^chatcmpl-cli-\d+$/);
  assert.equal(last.model, 'cli-x');
});

test('stream sem partes manda um pedaço só e [DONE]', async (t) => {
  const { port } = await origin(t, async () => ({ text: 'tudo' }));
  const r = await post(port, '/v1/chat/completions', { messages: msgs, stream: true });
  const ev = events(r.text);
  assert.equal(ev.at(-1), 'data: [DONE]');
  const js = ev.slice(0, -1).map((e) => JSON.parse(e.slice(6)));
  assert.equal(js.length, 3);
  assert.equal(js[0].choices[0].delta.role, 'assistant');
  assert.equal(js[1].choices[0].delta.content, 'tudo');
  assert.equal('usage' in js[2], false);
});

test('CliFailure 429 vira 429 rate_limit_exceeded com a mensagem do erro; depois do stream iniciado vai por SSE', async (t) => {
  const { port } = await origin(t, async () => { throw new CliFailure(429, 'limite aqui'); });
  const r = await post(port, '/v1/chat/completions', { messages: msgs });
  assert.equal(r.status, 429);
  const e = JSON.parse(r.text).error;
  assert.deepEqual([e.message, e.type], ['limite aqui', 'rate_limit_exceeded']);
  const p2 = (await origin(t, async (o) => { o.onText('x'); throw new CliFailure(502, 'caiu'); })).port;
  const s = await post(p2, '/v1/chat/completions', { messages: msgs, stream: true });
  assert.equal(s.status, 200);
  assert.match(s.text, /"message":"caiu"/);
});

test('Decisor choice: probabilities distribuem o resto; noul; schema enviado ao run', async (t) => {
  let seen;
  const q = { q1: { type: 'choice', instructions: 'escolha', criteria: { a: 'um', b: null, c: 'tres' } }, q2: { type: 'noul', instructions: 'sim?' } };
  const { port } = await origin(t, async (o) => { seen = o; return { text: '', json: { q1: { choice: 'b', confidence: 0.7 }, q2: { yes: 0.2 } } }; }, 'decider');
  const r = await post(port, '/v1/systemone', { state: { x: 1 }, questions: q });
  assert.equal(r.status, 200);
  const a = JSON.parse(r.text).answers;
  assert.equal(a.q1.type, 'choice');
  assert.equal(a.q1.choice, 'b');
  for (const [k, v] of Object.entries({ a: 0.15, b: 0.7, c: 0.15 })) assert.ok(Math.abs(a.q1.probabilities[k] - v) < 1e-9);
  assert.deepEqual(a.q2, { type: 'noul', noul: 0.2 });
  assert.deepEqual(seen.schema.required.sort(), ['q1', 'q2']);
  assert.match(seen.prompt, /"x": ?1/);
  assert.match(seen.prompt, /escolha/);
  assert.equal(seen.stream, false);
});

test('Decisor lê o JSON do texto (com cerca de código); opção fora da lista → 502', async (t) => {
  const q = { q1: { type: 'choice', instructions: 'i', criteria: { a: null, b: null } } };
  const ok = (await origin(t, async () => ({ text: 'Claro:\n```json\n{"q1":{"choice":"a","confidence":1}}\n```' }), 'decider')).port;
  const r = await post(ok, '/v1/systemone', { questions: q });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.text).answers.q1.probabilities, { a: 1, b: 0 });
  const bad = (await origin(t, async () => ({ text: '', json: { q1: { choice: 'z', confidence: 0.5 } } }), 'decider')).port;
  const b = await post(bad, '/v1/systemone', { questions: q });
  assert.equal(b.status, 502);
  assert.equal(JSON.parse(b.text).error.message, 'O modelo de decisão não respondeu a todas as perguntas.');
  const none = (await origin(t, async () => ({ text: 'sem json' }), 'decider')).port;
  assert.equal((await post(none, '/v1/systemone', { questions: q })).status, 502);
});

test('Decisor: tipo score → 400; 11 perguntas → 400; formato inválido → 400', async (t) => {
  const { port } = await origin(t, async () => ({ text: '{}' }), 'decider');
  const s = await post(port, '/v1/systemone', { questions: { q: { type: 'score', instructions: 'i' } } });
  assert.equal(s.status, 400);
  assert.equal(JSON.parse(s.text).error.message, 'A origem CLI do Decisor só responde perguntas de escolha ou de sim/não.');
  const many = {};
  for (let i = 0; i < 11; i++) many['q' + i] = { type: 'noul', instructions: 'i' };
  const m = await post(port, '/v1/systemone', { questions: many });
  assert.equal(JSON.parse(m.text).error.message, 'Envie no máximo 10 perguntas por pedido.');
  assert.equal((await post(port, '/v1/systemone', { questions: [] })).status, 400);
  assert.equal((await post(port, '/v1/chat/completions', { messages: msgs })).status, 404);
});

test('toJevAnswers e decisionRequest: casos de borda', () => {
  const q = { q: { type: 'choice', instructions: 'i', criteria: { só: null } } };
  assert.deepEqual(toJevAnswers(q, { q: { choice: 'só', confidence: 0.4 } }).q.probabilities, { só: 1 });
  assert.equal(toJevAnswers(q, { q: { choice: 'só', confidence: 1.5 } }), null);
  assert.equal(toJevAnswers(q, { q: { choice: 'só', confidence: NaN } }), null);
  assert.equal(toJevAnswers(q, {}), null);
  assert.equal(toJevAnswers({ n: { type: 'noul', instructions: 'i' } }, { n: { yes: -1 } }), null);
  const r = decisionRequest({ a: 1 }, q);
  assert.deepEqual(r.schema.properties.q.properties.choice.enum, ['só']);
});

test('fila: três pedidos simultâneos → dois running e um queued em jobs()', async (t) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const { o, port } = await origin(t, async () => { await gate; return { text: 'ok' }; });
  const reqs = [1, 2, 3].map(() => post(port, '/v1/chat/completions', { messages: msgs }));
  await sleep(150);
  const states = o.jobs().map((j) => j.state).sort();
  assert.deepEqual(states, ['queued', 'running', 'running']);
  release();
  const rs = await Promise.all(reqs);
  assert.deepEqual(rs.map((r) => r.status), [200, 200, 200]);
});

test('papel de mensagem inválido → 400 sem chamar o run', async (t) => {
  let calls = 0;
  const { port } = await origin(t, async () => { calls++; return { text: 'x' }; });
  const r = await post(port, '/v1/chat/completions', { messages: [{ role: 'hacker', content: 'x' }] });
  assert.equal(r.status, 400);
  assert.match(JSON.parse(r.text).error.message, /Papel de mensagem inválido: hacker/);
  assert.equal(calls, 0);
});

test('Decisor: choice sem criteria (ou vazio) → 400 antes de chamar o run', async (t) => {
  let calls = 0;
  const { port } = await origin(t, async () => { calls++; return { text: '{}' }; }, 'decider');
  for (const q of [{ type: 'choice', instructions: 'i' }, { type: 'choice', instructions: 'i', criteria: {} }]) {
    const r = await post(port, '/v1/systemone', { questions: { q } });
    assert.equal(r.status, 400);
    assert.equal(JSON.parse(r.text).error.message, 'A pergunta de escolha precisa de opções (criteria).');
  }
  assert.equal(calls, 0);
});
