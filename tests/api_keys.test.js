'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createKeyStore } = require('../build/app/api_keys');

const cipher = (available = true) => ({
  isEncryptionAvailable: () => available,
  encryptString: s => Buffer.from('X' + [...s].reverse().join('')),
  decryptString: b => [...b.toString().slice(1)].reverse().join(''),
});

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chaves-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'chaves.json');
}

test('salva cifrada, sem texto claro, e um novo store resolve', t => {
  const file = setup(t);
  const s = createKeyStore({ file, cipher: cipher() });
  assert.equal(s.save('funcoes', 'groq', 'gsk_123'), 'saved');
  assert.ok(fs.existsSync(file));
  assert.ok(!fs.readFileSync(file, 'utf8').includes('gsk_123'));
  const s2 = createKeyStore({ file, cipher: cipher() });
  assert.deepEqual(s2.resolve('funcoes', 'groq'), { key: 'gsk_123', source: 'saved' });
});

test('áreas separadas', t => {
  const file = setup(t);
  const s = createKeyStore({ file, cipher: cipher() });
  s.save('funcoes', 'openrouter', 'k1');
  assert.equal(s.resolve('decisor', 'openrouter'), null);
});

test('provedor inválido por área', t => {
  const s = createKeyStore({ file: setup(t), cipher: cipher() });
  assert.throws(() => s.save('decisor', 'groq', 'k'), /O Decisor por API usa só a OpenRouter\./);
  assert.throws(() => s.save('funcoes', 'x', 'k'), /Provedor desconhecido/);
});

test('chave inválida', t => {
  const s = createKeyStore({ file: setup(t), cipher: cipher() });
  for (const k of ['', '   ', 'a\nb', 'a\rb', 'a'.repeat(501), 5, null]) {
    assert.throws(() => s.save('funcoes', 'groq', k), /^Error: Chave inválida\.$/);
  }
  assert.equal(s.save('funcoes', 'groq', 'a'.repeat(500)), 'saved');
});

test('ambiente e prioridade da salva', t => {
  const file = setup(t);
  const s = createKeyStore({ file, cipher: cipher(), env: { GROQ_API_KEY: 'env-key' } });
  assert.deepEqual(s.resolve('funcoes', 'groq'), { key: 'env-key', source: 'env' });
  assert.deepEqual(s.status('funcoes', 'groq'), { source: 'env', envVar: 'GROQ_API_KEY' });
  s.save('funcoes', 'groq', 'salva');
  assert.deepEqual(s.resolve('funcoes', 'groq'), { key: 'salva', source: 'saved' });
  assert.equal(s.status('funcoes', 'groq').source, 'saved');
  s.remove('funcoes', 'groq');
  assert.deepEqual(s.resolve('funcoes', 'groq'), { key: 'env-key', source: 'env' });
});

test('sem nada: null e none', t => {
  const s = createKeyStore({ file: setup(t), cipher: cipher(), env: {} });
  assert.equal(s.resolve('funcoes', 'groq'), null);
  assert.deepEqual(s.status('funcoes', 'groq'), { source: 'none', envVar: 'GROQ_API_KEY' });
});

test('sem cofre: só na sessão', t => {
  const file = setup(t);
  const s = createKeyStore({ file, cipher: cipher(false), env: {} });
  assert.equal(s.save('funcoes', 'groq', 'sess'), 'session');
  assert.ok(!fs.existsSync(file));
  assert.deepEqual(s.resolve('funcoes', 'groq'), { key: 'sess', source: 'session' });
  assert.equal(s.status('funcoes', 'groq').source, 'session');
  const s2 = createKeyStore({ file, cipher: cipher(false), env: {} });
  assert.equal(s2.resolve('funcoes', 'groq'), null);
  s.remove('funcoes', 'groq');
  assert.equal(s.resolve('funcoes', 'groq'), null);
});

test('arquivo corrompido abre vazio', t => {
  const file = setup(t);
  fs.writeFileSync(file, 'isto não é json');
  const s = createKeyStore({ file, cipher: cipher(), env: {} });
  assert.equal(s.resolve('funcoes', 'groq'), null);
  assert.equal(s.save('funcoes', 'groq', 'k'), 'saved');
});

test('erro de decifragem não vaza e é tratado como ausente', t => {
  const file = setup(t);
  createKeyStore({ file, cipher: cipher() }).save('funcoes', 'groq', 'segredo');
  const bad = { ...cipher(), decryptString: () => { throw new Error('segredo'); } };
  const s = createKeyStore({ file, cipher: bad, env: {} });
  assert.equal(s.resolve('funcoes', 'groq'), null);
});
