'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApiChat } = require('../build/app/api_chat');

// Servidor SSE falso: guarda os corpos recebidos e responde conforme o modo.
async function fake(handler) {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      bodies.push({ body, auth: req.headers.authorization, url: req.url });
      handler(req, res, body, bodies.length);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { bodies, endpoint: `http://127.0.0.1:${server.address().port}/v1`, close: () => { server.closeAllConnections(); return new Promise(r => server.close(r)); } };
}
const sse = (res, parts, extra) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write(': keep-alive\n\n');
  for (const p of parts) res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: p }, finish_reason: null }] })}\n\n`);
  res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], ...(extra || {}) })}\n\n`);
  res.end('data: [DONE]\n\n');
};

test('send acumula histórico', async () => {
  const s = await fake((req, res, body, n) => sse(res, [`r${n}`]));
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    await chat.send('oi', () => {});
    await chat.send('de novo', () => {});
    assert.equal(s.bodies[0].auth, 'Bearer k');
    assert.equal(s.bodies[1].url, '/v1/chat/completions');
    assert.equal(s.bodies[1].body.stream, true);
    assert.deepEqual(s.bodies[1].body.messages.map(m => [m.role, m.content]), [['user', 'oi'], ['assistant', 'r1'], ['user', 'de novo']]);
    assert.equal(chat.history().length, 4);
  } finally { await s.close(); }
});

test('lê o texto em chunks', async () => {
  const s = await fake((req, res) => sse(res, ['Olá, ', 'mundo']));
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    const seen = [];
    const out = await chat.send('x', t => seen.push(t));
    assert.deepEqual(seen, ['Olá, ', 'mundo']);
    assert.equal(out.text, 'Olá, mundo');
  } finally { await s.close(); }
});

test('info traz x_conjunto', async () => {
  const s = await fake((req, res) => sse(res, ['ok'], { x_conjunto: { conferir: true, confianca: 0.72, conferido: true, refeito: false } }));
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'conjunto' });
    const out = await chat.send('x', () => {});
    assert.equal(out.info.confianca, 0.72);
    assert.equal(out.info.conferido, true);
  } finally { await s.close(); }
});

test('stop aborta', async () => {
  const s = await fake((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'par' } }] })}\n\n`); });
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    const p = chat.send('x', () => { chat.stop(); });
    await assert.rejects(p);
    assert.equal(chat.history().length, 0);
  } finally { await s.close(); }
});

test('erro HTTP vira mensagem', async () => {
  const s = await fake((req, res) => { res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'Chave inválida.' } })); });
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    await assert.rejects(chat.send('x', () => {}), /Chave inválida\./);
    assert.equal(chat.history().length, 0);
  } finally { await s.close(); }
});

test('envia o header x-conjunto-tag estável por conversa', async () => {
  const s = await fake((req, res) => { sse(res, ['ok']); });
  try {
    const a = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    const b = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    assert.match(a.tag, /^[0-9a-f-]{36}$/);
    assert.notEqual(a.tag, b.tag);
    const seen = [];
    const origFetch = global.fetch;
    global.fetch = (u, init) => { seen.push(init.headers['x-conjunto-tag']); return origFetch(u, init); };
    try { await a.send('1', () => {}); await a.send('2', () => {}); } finally { global.fetch = origFetch; }
    assert.deepEqual(seen, [a.tag, a.tag]);
  } finally { await s.close(); }
});

test('stream que termina no meio (sem [DONE] e sem finish_reason) é recusado e não entra no histórico', async () => {
  const s = await fake((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'metade' }, finish_reason: null }] })}\n\n`); });
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    await assert.rejects(chat.send('x', () => {}), /A resposta foi interrompida antes do fim\./);
    assert.equal(chat.history().length, 0);
  } finally { await s.close(); }
});

test('finish_reason sem [DONE] conta como resposta completa', async () => {
  const s = await fake((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'fim' }, finish_reason: 'stop' }] })}\n\n`); });
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    assert.equal((await chat.send('x', () => {})).text, 'fim');
    assert.equal(chat.history().length, 2);
  } finally { await s.close(); }
});

test('evento de erro no stream vira mensagem e não entra no histórico', async () => {
  const s = await fake((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'um' } }] })}\n\n`); res.end(`data: ${JSON.stringify({ error: { message: 'Principal não respondeu: terminated', type: 'conjunto_error' } })}\n\n`); });
  try {
    const chat = createApiChat({ endpoint: s.endpoint, key: 'k', model: 'm' });
    await assert.rejects(chat.send('x', () => {}), /Principal não respondeu/);
    assert.equal(chat.history().length, 0);
  } finally { await s.close(); }
});
