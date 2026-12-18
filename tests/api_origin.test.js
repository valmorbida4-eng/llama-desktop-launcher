'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApiOrigin, originLogLine } = require('../build/app/api_origin');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listen(server) { return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))); }

// Provedor falso: grava cada pedido e responde conforme o modelo pedido.
async function fakeProvider(t, extra = {}) {
  const seen = [];
  const state = { closed: 0 };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      let body = {};
      try { body = JSON.parse(raw); } catch {}
      seen.push({ url: req.url, headers: req.headers, body });
      res.on('close', () => { if (!res.writableFinished) state.closed++; });
      const m = body.model;
      if (m === 'redireciona') { res.writeHead(302, { location: `http://127.0.0.1:${extra.otherPort}/roubo` }); res.end(); return; }
      if (m === 'recusa') { res.writeHead(401, { 'content-type': 'text/plain' }); res.end('sua chave sk-or-SEGREDO'); return; }
      if (m === 'limite') { res.writeHead(429); res.end('x'); return; }
      if (m === 'muda') { return; }
      if (m === 'json-erro') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'SEGREDO' } })); return; }
      if (m === 'json-erro-bonito') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'SEGREDO' } }, null, 2)); return; }
      if (req.url === '/decisions') {
        const answers = {};
        for (const k of Object.keys(body.questions || {})) answers[k] = { type: 'choice', choice: 'check', probabilities: { check: 0.8, direct: 0.2 } };
        if (m === 'falta') delete answers[Object.keys(answers)[0]];
        if (m === 'nega') answers[Object.keys(answers)[0]] = { type: 'refusal' };
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ answers }));
        return;
      }
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        if (m === 'partido') {
          const l = 'data: {"choices":[{"delta":{"content":"inteiro"}}],"usage":{"prompt_tokens":4,"completion_tokens":6}}';
          res.write('data: {"choices":[{"delta":{"content":"x"}}]}\r\n\r\n' + l.slice(0, 40));
          setTimeout(() => { res.write(l.slice(40) + '\r\n\r\n'); res.end('data: [DONE]\r\n\r\n'); }, 30);
          return;
        }
        if (m === 'erro-meio') {
          res.write('data: {"choices":[{"delta":{"content":"a"}}]}\n\n');
          setTimeout(() => { res.write('data: {"error":{"message":"SEGREDO"}}\n\n'); res.write('data: [DONE]\n\n'); }, 30);
          return;
        }
        if (m === 'lento') {
          res.write('data: {"choices":[{"delta":{"content":"a"}}]}\n\n');
          const iv = setInterval(() => res.write('data: {"choices":[{"delta":{"content":"."}}]}\n\n'), 20);
          res.on('close', () => clearInterval(iv));
          return;
        }
        res.write('data: {"choices":[{"delta":{"content":"um"}}]}\n\n');
        res.write('data: {"choices":[{"delta":{"content":" dois"}}],"usage":{"prompt_tokens":7,"completion_tokens":3}}\n\n');
        res.end('data: [DONE]\n\n');
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'x', choices: [{ message: { role: 'assistant', content: 'oi' } }], usage: { prompt_tokens: 5, completion_tokens: 2 } }));
    });
  });
  const port = await listen(server);
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  return { port, seen, state };
}

async function setup(t, opts = {}, providerExtra = {}) {
  const prov = await fakeProvider(t, providerExtra);
  const events = [];
  const origin = createApiOrigin({
    role: 'chat', exposedModel: 'modelo-local', provider: { id: 'teste', label: 'Teste', baseUrl: `http://127.0.0.1:${prov.port}` },
    model: 'real/modelo', providerKey: 'P', launcherKey: null, onEvent: (e) => events.push(e), ...opts,
  });
  const port = await origin.listen(0, '127.0.0.1');
  t.after(() => origin.close());
  return { origin, port, prov, events, url: `http://127.0.0.1:${port}` };
}
const chat = (url, body, headers = {}, init = {}) => fetch(`${url}/v1/chat/completions`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ messages: [{ role: 'user', content: 'oi' }], ...body }), ...init,
});

test('health e lista de modelos expõem só o nome da função', async (t) => {
  const s = await setup(t);
  assert.deepEqual(await (await fetch(`${s.url}/health`)).json(), { status: 'ok' });
  const models = await (await fetch(`${s.url}/v1/models`)).json();
  assert.deepEqual(models, { object: 'list', data: [{ id: 'modelo-local', object: 'model', owned_by: 'teste' }] });
  const nf = await fetch(`${s.url}/outra`);
  assert.equal(nf.status, 404);
  assert.equal((await nf.json()).error.message, 'Rota inexistente. Use /v1/models ou /v1/chat/completions.');
});

test('pedido de navegador é recusado no Local, mesmo sem chave', async (t) => {
  const s = await setup(t);
  for (const headers of [{ origin: 'https://site.example' }, { 'sec-fetch-site': 'cross-site' }]) {
    const res = await fetch(`${s.url}/v1/models`, { headers });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error.message, 'Pedido de navegador recusado.');
  }
  assert.equal(s.prov.seen.length, 0);
});

test('chave do launcher: exigida quando definida, ignorada quando nula', async (t) => {
  const s = await setup(t, { launcherKey: 'L' });
  const sem = await fetch(`${s.url}/v1/models`);
  assert.equal(sem.status, 401);
  assert.equal((await sem.json()).error.type, 'authentication_error');
  assert.equal((await fetch(`${s.url}/v1/models`, { headers: { authorization: 'Bearer errada' } })).status, 401);
  assert.equal((await fetch(`${s.url}/v1/models`, { headers: { authorization: 'Bearer L' } })).status, 200);
  const local = await setup(t);
  assert.equal((await fetch(`${local.url}/v1/models`, { headers: { authorization: 'Bearer qualquer' } })).status, 200);
});

test('chat sem stream troca o modelo e mantém o restante do corpo', async (t) => {
  const s = await setup(t);
  const res = await chat(s.url, { model: 'modelo-local', temperature: 0.2, tools: [{ type: 'function', function: { name: 'f' } }] });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).choices[0].message.content, 'oi');
  const got = s.prov.seen[0];
  assert.equal(got.url, '/chat/completions');
  assert.equal(got.headers.authorization, 'Bearer P');
  assert.equal(got.body.model, 'real/modelo');
  assert.equal(got.body.temperature, 0.2);
  assert.deepEqual(got.body.tools, [{ type: 'function', function: { name: 'f' } }]);
  assert.deepEqual(s.events.map((e) => e.kind), ['inicio', 'fim']);
  assert.deepEqual(s.events[1].tokens, { prompt: 5, completion: 2 });
  assert.deepEqual(s.origin.jobs(), []);
});

test('mensagens ausentes ou JSON inválido são recusados antes do provedor', async (t) => {
  const s = await setup(t);
  const a = await fetch(`${s.url}/v1/chat/completions`, { method: 'POST', body: JSON.stringify({ messages: [] }) });
  assert.equal(a.status, 400);
  assert.equal((await a.json()).error.message, 'messages precisa ser uma lista não vazia.');
  const b = await fetch(`${s.url}/v1/chat/completions`, { method: 'POST', body: '{' });
  assert.equal(b.status, 400);
  assert.equal((await b.json()).error.message, 'JSON inválido.');
  assert.equal(s.prov.seen.length, 0);
});

test('chat com stream repassa os chunks em ordem e registra o uso', async (t) => {
  const s = await setup(t);
  const res = await chat(s.url, { stream: true });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const text = await res.text();
  assert.ok(text.indexOf('"um"') < text.indexOf('" dois"'));
  assert.ok(text.trimEnd().endsWith('data: [DONE]'));
  await sleep(20);
  const fim = s.events.find((e) => e.kind === 'fim');
  assert.deepEqual(fim.tokens, { prompt: 7, completion: 3 });
});

test('provedor 401: cliente só recebe o texto fixo, sem o corpo', async (t) => {
  const s = await setup(t, { model: 'recusa' });
  const res = await chat(s.url, {});
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(text).error.message, 'A Teste recusou a chave.');
  assert.ok(!text.includes('SEGREDO'));
  const err = s.events.find((e) => e.kind === 'erro');
  assert.equal(err.message, 'A Teste recusou a chave.');
  assert.ok(!JSON.stringify(s.events).includes('SEGREDO'));
});

test('provedor 429 vira 429 com o texto de limite', async (t) => {
  const s = await setup(t, { model: 'limite' });
  const res = await chat(s.url, {});
  assert.equal(res.status, 429);
  const j = await res.json();
  assert.equal(j.error.type, 'rate_limit_exceeded');
  assert.equal(j.error.message, 'A Teste recusou o pedido por limite de uso ou saldo.');
});

test('JSON com error e HTTP 200 sem stream vira 502 com texto fixo', async (t) => {
  const s = await setup(t, { model: 'json-erro' });
  const res = await chat(s.url, {});
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.ok(!text.includes('SEGREDO'));
});

test('redirecionamento do provedor não leva a chave a outro host', async (t) => {
  const other = await fakeProvider(t);
  const s = await setup(t, { model: 'redireciona' }, { otherPort: other.port });
  const res = await chat(s.url, {});
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.message, 'Não foi possível falar com a Teste.');
  assert.equal(other.seen.length, 0);
});

test('erro SSE no meio do stream vira texto fixo, sem [DONE]', async (t) => {
  const s = await setup(t, { model: 'erro-meio' });
  const res = await chat(s.url, { stream: true });
  const text = await res.text();
  assert.ok(text.includes('"content":"a"'));
  assert.ok(text.includes('"message":"A Teste falhou (HTTP 200)."'));
  assert.ok(!text.includes('SEGREDO'));
  assert.ok(!text.includes('[DONE]'));
  await sleep(50);
  assert.deepEqual(s.origin.jobs(), []);
  assert.equal(s.events.filter((e) => e.kind === 'erro').length, 1);
  assert.ok(!JSON.stringify(s.events).includes('SEGREDO'));
});

test('cliente que fecha a conexão aborta o pedido ao provedor', async (t) => {
  const s = await setup(t, { model: 'lento' });
  const ctrl = new AbortController();
  const res = await chat(s.url, { stream: true }, {}, { signal: ctrl.signal });
  const reader = res.body.getReader();
  await reader.read();
  assert.equal(s.origin.jobs().length, 1);
  ctrl.abort();
  for (let i = 0; i < 50 && (s.prov.state.closed === 0 || s.origin.jobs().length); i++) await sleep(20);
  assert.equal(s.prov.state.closed, 1);
  assert.deepEqual(s.origin.jobs(), []);
  const err = s.events.find((e) => e.kind === 'erro');
  assert.equal(err.message, 'Pedido cancelado.');
});

test('prazo esgotado responde 504 com o texto fixo', async (t) => {
  const s = await setup(t, { model: 'muda', timeoutMs: 200 });
  const res = await chat(s.url, {});
  assert.equal(res.status, 504);
  assert.equal((await res.json()).error.message, 'Tempo esgotado: a Teste demorou mais de 10 minutos.');
  assert.deepEqual(s.origin.jobs(), []);
});

test('corpo acima de 4 MiB responde 413', async (t) => {
  const s = await setup(t);
  const res = await chat(s.url, { pad: 'x'.repeat(4 * 1024 * 1024 + 10) });
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error.message, 'Pedido grande demais.');
  assert.equal(s.prov.seen.length, 0);
});

test('cancel(id) encerra um pedido em andamento', async (t) => {
  const s = await setup(t, { model: 'muda' });
  const pending = chat(s.url, {});
  for (let i = 0; i < 50 && !s.origin.jobs().length; i++) await sleep(10);
  const [job] = s.origin.jobs();
  assert.equal(job.route, 'chat');
  assert.equal(job.model, 'modelo-local');
  assert.equal(s.origin.cancel(job.id), true);
  const res = await pending;
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.message, 'Pedido cancelado.');
  assert.deepEqual(s.origin.jobs(), []);
  assert.equal(s.origin.cancel(job.id), false);
});

test('originLogLine nos três formatos', () => {
  assert.equal(originLogLine({ id: 3, kind: 'inicio', route: 'chat' }), '[nuvem] pedido 3: início');
  assert.equal(originLogLine({ id: 3, kind: 'fim', route: 'chat', ms: 1200, tokens: { prompt: 120, completion: 45 } }), '[nuvem] pedido 3: fim em 1,2 s · 120+45 tokens');
  assert.equal(originLogLine({ id: 3, kind: 'fim', route: 'chat', ms: 1200 }), '[nuvem] pedido 3: fim em 1,2 s');
  assert.equal(originLogLine({ id: 3, kind: 'erro', route: 'chat', message: 'A Teste recusou a chave.' }), '[nuvem] pedido 3: erro: A Teste recusou a chave.');
});

test('stream:true com JSON de erro (HTTP 200, não SSE) vira 502 com texto fixo', async (t) => {
  const s = await setup(t, { model: 'json-erro-bonito' });
  const res = await chat(s.url, { stream: true });
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.ok(!text.includes('SEGREDO'));
  assert.ok(!JSON.stringify(s.events).includes('SEGREDO'));
  assert.ok(s.events.some((e) => e.kind === 'erro'));
});

test('stream com linha partida em duas escritas e CRLF chega inteiro, com uso', async (t) => {
  const s = await setup(t, { model: 'partido' });
  const res = await chat(s.url, { stream: true });
  const text = await res.text();
  assert.ok(text.includes('"inteiro"'));
  assert.ok(text.trimEnd().endsWith('data: [DONE]'));
  await sleep(20);
  assert.deepEqual(s.events.find((e) => e.kind === 'fim').tokens, { prompt: 4, completion: 6 });
});

// ---- Decisor ----
const Q = { conferir: { prompt: 'x' }, outra: { prompt: 'y' } };
const decide = (url, body, headers = {}) => fetch(`${url}/v1/systemone`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const decSetup = (t, opts = {}) => setup(t, { role: 'decider', exposedModel: 'decisor', ...opts });

test('Decisor repassa {model,state,questions} a /decisions e devolve as respostas', async (t) => {
  const s = await decSetup(t);
  const res = await decide(s.url, { state: { a: 1 }, questions: Q });
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.deepEqual(j.answers.conferir, { type: 'choice', choice: 'check', probabilities: { check: 0.8, direct: 0.2 } });
  assert.equal(s.prov.seen[0].url, '/decisions');
  assert.equal(s.prov.seen[0].headers.authorization, 'Bearer P');
  assert.deepEqual(s.prov.seen[0].body, { model: 'real/modelo', state: { a: 1 }, questions: Q });
  await sleep(20);
  assert.ok(s.events.every((e) => e.route === 'decisions'));
  assert.ok(s.events.some((e) => e.kind === 'fim'));
});

test('Decisor: pergunta faltando ou recusa vira 502 com texto fixo', async (t) => {
  for (const model of ['falta', 'nega']) {
    const s = await decSetup(t, { model });
    const res = await decide(s.url, { state: {}, questions: Q });
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error.message, 'O modelo de decisão não respondeu a todas as perguntas.');
  }
});

test('Decisor: pergunta chamada __proto__ sem resposta própria não conta como respondida', async (t) => {
  const s = await decSetup(t);
  const res = await decide(s.url, { state: {}, questions: JSON.parse('{"__proto__":{"prompt":"x"}}') });
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.message, 'O modelo de decisão não respondeu a todas as perguntas.');
});

test('Decisor: questions vazio ou ausente é 400, sem chamar o provedor', async (t) => {
  const s = await decSetup(t);
  for (const questions of [{}, undefined, [], 'x']) {
    const res = await decide(s.url, { state: {}, questions });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.message, 'questions precisa ser um objeto com ao menos uma pergunta.');
  }
  assert.equal(s.prov.seen.length, 0);
});

test('Decisor: erro do provedor segue as regras do chat e job usa route decisions', async (t) => {
  const s = await decSetup(t, { model: 'recusa' });
  const res = await decide(s.url, { state: {}, questions: Q });
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(text).error.message, 'A Teste recusou a chave.');
  assert.ok(!text.includes('SEGREDO'));
  const m = await decSetup(t, { model: 'muda' });
  const pending = decide(m.url, { state: {}, questions: Q });
  for (let i = 0; i < 50 && !m.origin.jobs().length; i++) await sleep(10);
  const [job] = m.origin.jobs();
  assert.equal(job.route, 'decisions');
  assert.equal(job.stream, false);
  m.origin.cancel(job.id);
  assert.equal((await pending).status, 502);
});

test('Decisor: chat e rotas desconhecidas dão 404; /v1/systemone fora do Decisor dá 404', async (t) => {
  const s = await decSetup(t);
  const c = await chat(s.url, {});
  assert.equal(c.status, 404);
  assert.equal((await c.json()).error.message, 'O Decisor de nuvem só atende /v1/systemone.');
  const o = await fetch(`${s.url}/outra`);
  assert.equal(o.status, 404);
  assert.equal((await o.json()).error.message, 'Rota inexistente. Use /v1/models ou /v1/systemone.');
  const n = await setup(t);
  const r = await decide(n.url, { state: {}, questions: Q });
  assert.equal(r.status, 404);
  assert.equal((await r.json()).error.message, 'Rota inexistente. Use /v1/models ou /v1/chat/completions.');
});
