'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../build/app/conjunto');

test('constantes', () => {
  assert.equal(c.MODEL_ID, 'conjunto');
  assert.deepEqual(c.PORTS, { first: 8200, last: 8209 });
  assert.equal(c.DECIDE_THRESHOLD, 0.5);
  assert.equal(c.JUDGE_THRESHOLD, 0.8);
});
test('parseReview', () => {
  assert.deepEqual(c.parseReview('APROVADO'), { approved: true, parsed: true, problems: '' });
  assert.deepEqual(c.parseReview('\n  problemas: data errada\n- falta X'), { approved: false, parsed: true, problems: 'data errada\n- falta X' });
  assert.equal(c.parseReview('Tudo certo.').approved, true);
  assert.equal(c.parseReview('Tudo certo.').parsed, false);
});
test('conversationState corta pelo começo e aceita partes', () => {
  const msgs = [{ role: 'user', content: 'a'.repeat(5000) }, { role: 'assistant', content: 'b' }, { role: 'user', content: [{ type: 'text', text: 'última' }] }];
  const s = c.conversationState(msgs, 100);
  assert.ok(s.length <= 100); assert.match(s, /Usuário: última$/);
});
test('conversationState descarta as linhas mais antigas inteiras', () => {
  const msgs = [{ role: 'user', content: 'primeira' }, { role: 'assistant', content: 'segunda' }, { role: 'system', content: 'terceira' }, { role: 'x', content: 'ignorada' }];
  assert.equal(c.conversationState(msgs), 'Usuário: primeira\nAssistente: segunda\nSistema: terceira');
  assert.equal(c.conversationState(msgs, 40), 'Assistente: segunda\nSistema: terceira');
});
test('decideBody e judgeBody', () => {
  const d = c.decideBody('x');
  assert.equal(d.state, 'x');
  assert.equal(d.questions.conferir.type, 'choice');
  assert.equal(d.questions.conferir.instructions, "How should the answer to the user's last request be handled?");
  assert.deepEqual(d.questions.conferir.criteria, {
    direct: 'greeting, thanks, small talk, a simple translation, or a trivial question with one obvious well-known answer',
    check: 'math or calculations, code, health or medicine, law, money or finance, or specific facts, numbers, dates or lists where a wrong answer is likely or costly',
  });
  assert.deepEqual(c.judgeBody('p', 'r').state, { pedido: 'p', resposta: 'r' });
  const q = c.judgeBody('p', 'r').questions.aprovada;
  assert.equal(q.type, 'choice');
  assert.equal(q.instructions, 'Check the assistant answer against the user request.');
  assert.deepEqual(q.criteria, {
    approved: 'the answer is correct and complete: no wrong calculation, no factual error, no bug, nothing made up, nothing asked left out',
    rejected: 'the answer has a wrong calculation or number, a factual error, buggy code, made-up information, or misses part of the request',
  });
});
test('conversationState com rótulos em inglês', () => {
  const msgs = [{ role: 'system', content: 'a' }, { role: 'user', content: 'b' }, { role: 'assistant', content: 'c' }, { role: 'tool', content: 'd' }];
  assert.equal(c.conversationState(msgs, 6000, 'en'), 'System: a\nUser: b\nAssistant: c\nTool: d');
  assert.equal(c.conversationState(msgs), 'Sistema: a\nUsuário: b\nAssistente: c\nFerramenta: d');
});
test('reviewMessages', () => {
  const r = c.reviewMessages([{ role: 'user', content: 'oi' }], 'rasc');
  assert.equal(r.length, 2); assert.equal(r[0].role, 'system');
  assert.equal(r[1].content, 'Pedido:\nUsuário: oi\n\nResposta a conferir:\nrasc');
});
test('redoMessages leva rascunho e nota', () => {
  const r = c.redoMessages([{ role: 'user', content: 'oi' }], 'rasc', 'nota X');
  assert.equal(r.length, 3); assert.equal(r[1].content, 'rasc'); assert.match(r[2].content, /nota X/);
});

// --- Servidor do conjunto: funções falsas em 127.0.0.1:0 ---
const http = require('node:http');
const KEY = 'k'.repeat(32);
const USER = [{ role: 'user', content: 'quanto é 2+2?' }];

function fakeRole(t, handler) {
  const reqs = [];
  const server = http.createServer((req, res) => {
    let raw = ''; req.setEncoding('utf8');
    req.on('data', (c) => { raw += c; });
    req.on('end', () => { const r = { url: req.url, headers: req.headers, body: raw ? JSON.parse(raw) : null, res }; reqs.push(r); handler(r.body, res, r); });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    t.after(() => { server.closeAllConnections(); server.close(); });
    resolve({ host: '127.0.0.1', port: server.address().port, reqs });
  }));
}
const json = (res, status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const completion = (content, extra = {}) => ({ id: 'chatcmpl-p', object: 'chat.completion', created: 1, model: 'principal-x', choices: [{ index: 0, message: { role: 'assistant', content, ...extra }, finish_reason: 'stop' }] });
const decider = (p) => (body, res) => {
  const name = Object.keys(body.questions)[0];
  const [yes, no] = name === 'conferir' ? ['check', 'direct'] : ['approved', 'rejected'];
  json(res, 200, { answers: { [name]: { type: 'choice', choice: p >= 0.5 ? yes : no, probabilities: { [yes]: p, [no]: 1 - p }, confidence: 1 } } });
};
const principalTexts = (...texts) => { let n = 0; return (_b, res) => json(res, 200, completion(texts[Math.min(n++, texts.length - 1)])); };
const target = (r, model) => ({ host: r.host, port: r.port, limit: 1, ...(model ? { model } : {}) });

async function start(t, opts) {
  const cj = c.createConjunto({ key: KEY, ...opts });
  const port = await cj.listen(0, '127.0.0.1');
  t.after(() => cj.close());
  return { cj, base: `http://127.0.0.1:${port}` };
}
const post = (base, body, headers = {}, signal) => fetch(`${base}/v1/chat/completions`, { method: 'POST', signal, headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json', ...headers }, body: JSON.stringify({ model: 'conjunto', messages: USER, ...body }) });

test('trio: decisor diz não → resposta direta, revisor não é chamado', async (t) => {
  const dec = await fakeRole(t, decider(0.2));
  const pri = await fakeRole(t, principalTexts('4'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const events = [];
  const { cj, base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(dec), useDecider: true, useReviewer: true, onEvent: (e) => events.push(e) });
  assert.equal(cj.mode(), 'trio');
  const res = await post(base, { temperature: 0.3 });
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.choices[0].message.content, '4');
  assert.deepEqual(j.x_conjunto, { conferir: false, confianca: 0.2, conferido: false, refeito: false });
  assert.equal(rev.reqs.length, 0);
  assert.equal(dec.reqs[0].url, '/v1/systemone');
  assert.equal(dec.reqs[0].body.questions.conferir.type, 'choice');
  assert.match(dec.reqs[0].body.state, /^User: /);
  assert.equal(pri.reqs[0].body.model, 'modelo-p');
  assert.equal(pri.reqs[0].body.temperature, 0.3);
  assert.equal(pri.reqs[0].body.stream, false);
  for (const r of [...dec.reqs, ...pri.reqs]) assert.equal(r.headers.authorization, `Bearer ${KEY}`);
  assert.deepEqual(events.map((e) => e.stage), ['decisor', 'decisor', 'principal', 'pronto']);
  assert.deepEqual(events.at(-1).info, j.x_conjunto);
  assert.deepEqual(cj.jobs(), []);
});

test('trio: decisor diz sim, revisor aprova', async (t) => {
  const dec = await fakeRole(t, decider(0.9));
  const pri = await fakeRole(t, principalTexts('rascunho'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev, 'alias-do-revisor'), decider: target(dec), useDecider: true, useReviewer: true });
  const j = await (await post(base)).json();
  assert.equal(j.choices[0].message.content, 'rascunho');
  assert.deepEqual(j.x_conjunto, { conferir: true, confianca: 0.9, conferido: true, refeito: false });
  assert.equal(pri.reqs.length, 1);
  assert.equal(rev.reqs[0].body.model, 'alias-do-revisor');
  assert.equal('temperature' in rev.reqs[0].body, false, 'sem temperatura definida, o Revisor recebe o pedido como antes');
  assert.match(rev.reqs[0].body.messages[1].content, /rascunho/);
});

test('revisor local recebe temperatura 0', async (t) => {
  const pri = await fakeRole(t, principalTexts('rascunho'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: { ...target(rev), temperature: 0 }, useDecider: false, useReviewer: true });
  await (await post(base, { temperature: 0.7 })).json();
  assert.equal(rev.reqs[0].body.temperature, 0);
  assert.equal(pri.reqs[0].body.temperature, 0.7);
});

test('revisor reprova → refaz uma vez', async (t) => {
  const pri = await fakeRole(t, principalTexts('rascunho', 'refeito'));
  const rev = await fakeRole(t, principalTexts('PROBLEMAS: X está errado'));
  const events = [];
  const { cj, base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true, onEvent: (e) => events.push(e) });
  assert.equal(cj.mode(), 'revisor');
  const j = await (await post(base)).json();
  assert.equal(pri.reqs.length, 2);
  const second = pri.reqs[1].body.messages;
  assert.equal(second.length, USER.length + 2);
  assert.deepEqual(second.slice(0, USER.length), USER);
  assert.match(second.at(-1).content, /X está errado/);
  assert.equal(j.choices[0].message.content, 'refeito');
  assert.deepEqual(j.x_conjunto, { conferir: true, confianca: null, conferido: true, refeito: true });
  assert.equal(rev.reqs.length, 1);
  assert.deepEqual(events.map((e) => e.stage), ['principal', 'revisor', 'refazendo', 'pronto']);
});

test('juiz reprova abaixo de 0,8 e refaz', async (t) => {
  let noul = 0.79;
  const dec = await fakeRole(t, (b, res) => decider(noul)(b, res));
  const pri = await fakeRole(t, (b, res) => json(res, 200, completion(b.messages.length > USER.length ? 'refeito' : 'rascunho')));
  const { cj, base } = await start(t, { principal: target(pri, 'modelo-p'), decider: target(dec), useDecider: true, useReviewer: false });
  assert.equal(cj.mode(), 'juiz');
  let j = await (await post(base)).json();
  assert.equal(dec.reqs[0].body.questions.aprovada.type, 'choice');
  assert.deepEqual(dec.reqs[0].body.state, { pedido: 'Usuário: quanto é 2+2?', resposta: 'rascunho' });
  assert.match(pri.reqs[1].body.messages.at(-1).content, new RegExp(c.JUDGE_NOTE.slice(0, 30)));
  assert.equal(j.choices[0].message.content, 'refeito');
  assert.deepEqual(j.x_conjunto, { conferir: true, confianca: 0.79, conferido: true, refeito: true });
  noul = 0.8;
  j = await (await post(base)).json();
  assert.equal(j.choices[0].message.content, 'rascunho');
  assert.deepEqual(j.x_conjunto, { conferir: true, confianca: 0.8, conferido: true, refeito: false });
});

test('tool_calls passam sem conferência', async (t) => {
  const calls = [{ id: 'c1', type: 'function', function: { name: 'ler', arguments: '{"f":"a"}' } }];
  const pri = await fakeRole(t, (_b, res) => json(res, 200, completion(null, { tool_calls: calls })));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true });
  const j = await (await post(base, { tools: [{ type: 'function', function: { name: 'ler' } }] })).json();
  assert.deepEqual(j.choices[0].message.tool_calls, calls);
  assert.equal(j.x_conjunto.conferido, false);
  assert.equal(rev.reqs.length, 0);
  assert.equal(pri.reqs[0].body.tools[0].function.name, 'ler');
});

test('stream conferido entrega só o final', async (t) => {
  const pri = await fakeRole(t, principalTexts('rascunho', 'refeito'));
  const rev = await fakeRole(t, principalTexts('PROBLEMAS: falta X'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true });
  const res = await post(base, { stream: true, stream_options: { include_usage: true } });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const text = await res.text();
  assert.equal(pri.reqs[0].body.stream, false);
  assert.equal('stream_options' in pri.reqs[0].body, false);
  assert.match(text, /refeito/);
  assert.doesNotMatch(text, /rascunho/);
  assert.ok(text.endsWith('data: [DONE]\n\n'));
  const chunks = text.split('\n\n').filter((s) => s.startsWith('data: {')).map((s) => JSON.parse(s.slice(6)));
  assert.equal(chunks[0].object, 'chat.completion.chunk');
  assert.equal(chunks[0].choices[0].delta.content, 'refeito');
  assert.equal(chunks.at(-1).choices[0].finish_reason, 'stop');
  assert.equal(chunks.at(-1).x_conjunto.refeito, true);
});

test('stream direto é repassado', async (t) => {
  const dec = await fakeRole(t, decider(0.1));
  const sse = 'data: {"choices":[{"delta":{"content":"um"}}]}\n\ndata: {"choices":[{"delta":{"content":"dois"}}]}\n\ndata: [DONE]\n\n';
  const pri = await fakeRole(t, (_b, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(sse.slice(0, 40)); setTimeout(() => res.end(sse.slice(40)), 20); });
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const events = [];
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(dec), useDecider: true, useReviewer: true, onEvent: (e) => events.push(e) });
  const res = await post(base, { stream: true });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  assert.equal(await res.text(), sse);
  assert.equal(pri.reqs[0].body.stream, true);
  assert.equal(pri.reqs[0].body.model, 'modelo-p');
  assert.equal(rev.reqs.length, 0);
  assert.deepEqual(events.at(-1), { id: events[0].id, stage: 'pronto', info: { conferir: false, confianca: 0.1, conferido: false, refeito: false } });
});

test('falhas', async (t) => {
  const bad = (_b, res) => json(res, 500, { error: { message: 'quebrou', type: 'server_error' } });
  const dec = await fakeRole(t, bad);
  const pri = await fakeRole(t, principalTexts('rascunho'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  let r = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(dec), useDecider: true, useReviewer: true });
  let j = await (await post(r.base)).json();
  assert.equal(j.x_conjunto.conferir, true);
  assert.equal(j.x_conjunto.confianca, null);
  assert.equal(j.x_conjunto.conferido, true);
  assert.equal(rev.reqs.length, 1);

  // resposta do Decisor sem probabilities.check → conferência segue com aviso
  const decNoProb = await fakeRole(t, (_b, res) => json(res, 200, { answers: { conferir: { type: 'choice', choice: 'check', probabilities: { direct: 0.3 } } } }));
  r = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(decNoProb), useDecider: true, useReviewer: true });
  j = await (await post(r.base)).json();
  assert.equal(j.x_conjunto.conferir, true);
  assert.equal(j.x_conjunto.confianca, null);
  assert.match(j.x_conjunto.aviso, /Decisor: resposta sem check para conferir/);

  const rev500 = await fakeRole(t, bad);
  r = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev500), useDecider: false, useReviewer: true });
  let res = await post(r.base);
  assert.equal(res.status, 200);
  j = await res.json();
  assert.equal(j.choices[0].message.content, 'rascunho');
  assert.match(j.x_conjunto.aviso, /Revisor/);
  assert.equal(j.x_conjunto.conferido, false);

  const pri500 = await fakeRole(t, bad);
  const events = [];
  r = await start(t, { principal: target(pri500, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true, onEvent: (e) => { events.push(e); throw Error('onEvent não pode derrubar o pedido'); } });
  res = await post(r.base);
  assert.equal(res.status, 502);
  j = await res.json();
  assert.match(j.error.message, /Principal falhou/);
  assert.doesNotMatch(j.error.message, /quebrou/);
  assert.equal(events.at(-1).stage, 'erro');
  assert.match(events.at(-1).info.message, /quebrou/);
});

test('prazo por etapa vira 502', async (t) => {
  const pri = await fakeRole(t, () => {});
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true, timeoutMs: 150 });
  const res = await post(base);
  assert.equal(res.status, 502);
  assert.match((await res.json()).error.message, /Tempo esgotado/);
});

test('auth e origem', async (t) => {
  const pri = await fakeRole(t, principalTexts('x'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true });
  let res = await fetch(`${base}/v1/chat/completions`, { method: 'POST', body: '{}' });
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error.type, 'authentication_error');
  res = await post(base, {}, { authorization: 'Bearer errada' });
  assert.equal(res.status, 401);
  res = await post(base, {}, { origin: 'http://x' });
  assert.equal(res.status, 403);
  res = await fetch(`${base}/v1/models`, { headers: { authorization: `Bearer ${KEY}` } });
  assert.deepEqual((await res.json()).data, [{ id: 'conjunto', object: 'model', owned_by: 'launcher' }]);
  res = await fetch(`${base}/outra`, { headers: { authorization: `Bearer ${KEY}` } });
  assert.equal(res.status, 404);
  res = await post(base, { messages: [] });
  assert.equal(res.status, 400);
  assert.equal(pri.reqs.length, 0);
});

test('fila cheia → 429', async (t) => {
  const pri = await fakeRole(t, () => {});
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const events = [];
  const { cj, base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true, onEvent: (e) => events.push(e) });
  const ctrl = new AbortController();
  const pending = [];
  for (let i = 0; i < 33; i++) pending.push(post(base, {}, {}, ctrl.signal).catch(() => {}));
  for (let i = 0; i < 50 && cj.jobs().length < 33; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(cj.jobs().length, 33);
  assert.equal(cj.jobs().filter((j) => j.stage === 'fila').length, 32);
  assert.equal(events.filter((e) => e.stage === 'fila').length, 32);
  const res = await post(base);
  assert.equal(res.status, 429);
  ctrl.abort();
  await Promise.all(pending);
});

test('cliente fecha a conexão', async (t) => {
  let closed = false;
  const pri = await fakeRole(t, (_b, res) => { const timer = setTimeout(() => json(res, 200, completion('tarde')), 2000); res.on('close', () => { clearTimeout(timer); closed = true; }); });
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const { cj, base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true });
  const ctrl = new AbortController();
  const req = post(base, {}, {}, ctrl.signal).catch((e) => e);
  // espera até o pedido chegar ao principal (máquinas lentas do CI passam de 100 ms); o principal só responde em 2 s
  for (let t1 = Date.now(); Date.now() - t1 < 1500 && !(cj.jobs().length === 1 && cj.jobs()[0].stage === 'principal');) await new Promise((r) => setTimeout(r, 10));
  assert.equal(cj.jobs().length, 1);
  assert.equal(cj.jobs()[0].stage, 'principal');
  assert.match(cj.jobs()[0].client, /^127\.0\.0\.1:\d+$/);
  ctrl.abort();
  await req;
  const t0 = Date.now();
  while (Date.now() - t0 < 1500 && (cj.jobs().length || !closed)) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(cj.jobs(), []);
  assert.equal(closed, true);
  assert.equal(rev.reqs.length, 0);
});

test('createConjunto sem nenhuma função lança', () => {
  const p = { host: '127.0.0.1', port: 1, limit: 1 };
  assert.throws(() => c.createConjunto({ key: KEY, principal: p, useDecider: false, useReviewer: false }), /precisa do Revisor, do Decisor ou dos dois/);
  assert.throws(() => c.createConjunto({ key: KEY, principal: p, useDecider: false, useReviewer: true }), /O Revisor não está iniciado/);
  assert.throws(() => c.createConjunto({ key: KEY, principal: p, useDecider: true, useReviewer: false }), /O Decisor não está iniciado/);
});

test('header x-conjunto-tag chega aos eventos como tag; sem header, tag ausente', async (t) => {
  const dec = await fakeRole(t, decider(0.2));
  const pri = await fakeRole(t, principalTexts('4'));
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const events = [];
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(dec), useDecider: true, useReviewer: true, onEvent: (e) => events.push(e) });
  assert.equal((await post(base, {}, { 'x-conjunto-tag': 'abc' })).status, 200);
  for (let i = 0; i < 50 && !events.some((e) => e.stage === 'pronto'); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(events.length > 0 && events.every((e) => e.tag === 'abc'));
  const dEvent = events.find((e) => e.stage === 'decisor' && e.info);
  assert.deepEqual(dEvent.info, { conferir: false, confianca: 0.2 });
  assert.ok(events.indexOf(dEvent) < events.findIndex((e) => e.stage === 'principal'));
  events.length = 0;
  assert.equal((await post(base, {})).status, 200);
  for (let i = 0; i < 50 && !events.some((e) => e.stage === 'pronto'); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(events.length > 0 && events.every((e) => !('tag' in e)));
});

test('Revisor fora do formato: entrega sem refazer, com aviso e sem conferido', async (t) => {
  const pri = await fakeRole(t, principalTexts('rascunho'));
  const rev = await fakeRole(t, principalTexts('Parece tudo certo para mim.'));
  const events = [];
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), useDecider: false, useReviewer: true, onEvent: (e) => events.push(e) });
  const j = await (await post(base)).json();
  assert.equal(j.choices[0].message.content, 'rascunho');
  assert.equal(pri.reqs.length, 1);
  assert.deepEqual(j.x_conjunto, { conferir: true, confianca: null, conferido: false, refeito: false, aviso: 'O Revisor respondeu fora do formato; a resposta saiu sem conferência.' });
  assert.deepEqual(events.at(-1).info, j.x_conjunto);
});

test('stream direto que falha no meio termina com evento de erro', async (t) => {
  const dec = await fakeRole(t, decider(0.1));
  const pri = await fakeRole(t, (_b, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: {"choices":[{"delta":{"content":"um"}}]}\n\n'); setTimeout(() => res.socket.destroy(), 20); });
  const rev = await fakeRole(t, principalTexts('APROVADO'));
  const events = [];
  const { base } = await start(t, { principal: target(pri, 'modelo-p'), reviewer: target(rev), decider: target(dec), useDecider: true, useReviewer: true, onEvent: (e) => events.push(e) });
  const res = await post(base, { stream: true });
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(text.startsWith('data: {"choices":[{"delta":{"content":"um"}}]}\n\n'));
  assert.doesNotMatch(text, /\[DONE\]/);
  const last = JSON.parse(text.trim().split('\n\n').at(-1).slice(6));
  assert.equal(last.error.type, 'conjunto_error');
  assert.match(last.error.message, /Principal/);
  assert.equal(events.at(-1).stage, 'erro');
});

test('eventLogLines: uma linha por pedido concluído, mais aviso e erro', () => {
  const L = c.eventLogLines;
  assert.deepEqual(L({ id: 3, stage: 'pronto', info: { conferir: false, confianca: 0.1, conferido: false, refeito: false } }, 'trio'), ['[conjunto] pedido 3: direto (10%)']);
  assert.deepEqual(L({ id: 4, stage: 'pronto', info: { conferir: true, confianca: 0.99, conferido: true, refeito: false } }, 'trio'), ['[conjunto] pedido 4: decisor conferir (99%) · revisor aprovado · refeito não']);
  assert.deepEqual(L({ id: 5, stage: 'pronto', info: { conferir: true, confianca: null, conferido: true, refeito: true } }, 'revisor'), ['[conjunto] pedido 5: revisor reprovado · refeito sim']);
  assert.deepEqual(L({ id: 6, stage: 'pronto', info: { conferir: true, confianca: 0.79, conferido: true, refeito: true } }, 'juiz'), ['[conjunto] pedido 6: juiz reprovado (79%) · refeito sim']);
  assert.deepEqual(L({ id: 7, stage: 'pronto', info: { conferir: true, confianca: null, conferido: false, refeito: false, aviso: 'Decisor: x. Conferindo por segurança. · O Revisor respondeu fora do formato; a resposta saiu sem conferência.' } }, 'trio'), [
    '[conjunto] pedido 7: decisor sem resposta, conferir · revisor sem conferência · refeito não',
    '[conjunto] pedido 7: aviso: Decisor: x. Conferindo por segurança. · O Revisor respondeu fora do formato; a resposta saiu sem conferência.',
  ]);
  assert.deepEqual(L({ id: 8, stage: 'erro', info: { message: 'Tempo esgotado: Principal.' } }, 'trio'), ['[conjunto] pedido 8: erro: Tempo esgotado: Principal.']);
  assert.deepEqual(L({ id: 9, stage: 'principal' }, 'trio'), []);
});
