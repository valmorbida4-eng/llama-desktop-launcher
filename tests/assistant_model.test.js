'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { downloadVerified, modelPath, smallRequestExtra, CANDIDATES, CHOSEN } = require('../build/app/assistant_model');

const DATA = Buffer.alloc(300000, 7);
const HASH = crypto.createHash('sha256').update(DATA).digest('hex');

function serve(slow) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      if (req.url === '/redir') { res.writeHead(302, { Location: '/f' }); return res.end(); }
      res.writeHead(200, { 'Content-Length': DATA.length });
      if (!slow) return res.end(DATA);
      res.write(DATA.subarray(0, 1000));
      const t = setInterval(() => res.write(Buffer.alloc(1000, 7)), 20);
      res.on('close', () => clearInterval(t));
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }));
  });
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'am-'));

test('hash certo (seguindo redirecionamento): arquivo existe, sem .part, progresso final', async () => {
  const { srv, base } = await serve(false);
  try {
    const dest = path.join(tmp(), 'm.gguf');
    const calls = [];
    await downloadVerified(base + '/redir', dest, HASH, (d, t) => calls.push([d, t]), new AbortController().signal, fetch, false);
    assert.equal(fs.readFileSync(dest).length, DATA.length);
    assert.equal(fs.existsSync(dest + '.part'), false);
    assert.deepEqual(calls[calls.length - 1], [DATA.length, DATA.length]);
  } finally { srv.close(); }
});

test('hash errado rejeita e nada fica no disco', async () => {
  const { srv, base } = await serve(false);
  try {
    const dest = path.join(tmp(), 'm.gguf');
    await assert.rejects(downloadVerified(base + '/f', dest, 'a'.repeat(64), () => {}, new AbortController().signal, fetch, false));
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(dest + '.part'), false);
  } finally { srv.close(); }
});

test('abort no meio rejeita e apaga o .part', async () => {
  const { srv, base } = await serve(true);
  try {
    const dest = path.join(tmp(), 'm.gguf');
    const ac = new AbortController();
    await assert.rejects(downloadVerified(base + '/f', dest, HASH, (d) => { if (d > 0) ac.abort(); }, ac.signal, fetch, false));
    assert.equal(fs.existsSync(dest), false);
    assert.equal(fs.existsSync(dest + '.part'), false);
  } finally { srv.closeAllConnections?.(); srv.close(); }
});

test('erro HTTP rejeita sem deixar arquivos', async () => {
  const { srv, base } = await serve(false);
  srv.removeAllListeners('request');
  srv.on('request', (q, r) => { r.writeHead(404); r.end(); });
  try {
    const dest = path.join(tmp(), 'm.gguf');
    await assert.rejects(downloadVerified(base + '/x', dest, HASH, () => {}, new AbortController().signal, fetch, false));
    assert.equal(fs.existsSync(dest + '.part'), false);
  } finally { srv.close(); }
});

test('URL http é recusada por padrão, sem criar arquivos', async () => {
  const dest = path.join(tmp(), 'm.gguf');
  await assert.rejects(downloadVerified('http://127.0.0.1:9/x', dest, HASH, () => {}, new AbortController().signal), /https/);
  assert.equal(fs.existsSync(dest + '.part'), false);
});

test('candidatos completos, https, e CHOSEN vazio ou um deles', () => {
  assert.equal(CANDIDATES.length, 3);
  for (const c of CANDIDATES) {
    assert.match(c.url, /^https:\/\/huggingface\.co\//);
    assert.equal(c.url, `https://huggingface.co/${c.repo}/resolve/main/${c.file}`);
    assert.match(c.sha256, /^[0-9a-f]{64}$/);
    assert.ok(c.bytes > 100e6 && c.name && c.id);
  }
  assert.ok(CHOSEN === '' || CANDIDATES.some((c) => c.id === CHOSEN));
});

test('modelPath e constantes', () => {
  const chosen = CANDIDATES.find((c) => c.id === CHOSEN);
  const p = modelPath(path.join('x', 'ud'));
  assert.equal(path.dirname(p), path.join('x', 'ud', 'assistant'));
  assert.equal(path.basename(p), chosen ? chosen.file : 'assistant-model.gguf');
});

test('CHOSEN é o Qwen3 1.7B e o corpo extra desliga o raciocínio só no Qwen3', () => {
  assert.equal(CHOSEN, 'qwen3-1.7b');
  assert.deepEqual(smallRequestExtra(), { max_tokens: 300, chat_template_kwargs: { enable_thinking: false } });
  assert.deepEqual(smallRequestExtra('gemma-3-1b'), { max_tokens: 300 });
});
