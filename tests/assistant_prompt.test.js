'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { anonymize, summarize, buildMessages } = require('../build/app/assistant_prompt');

const HOME = 'C:\\Users\\Célio Silva';

test('anonymize troca a pasta do usuário por ~ (acento, espaço, barras e caixa)', () => {
  assert.equal(anonymize('C:\\Users\\Célio Silva\\Models\\a.gguf', HOME), '~\\Models\\a.gguf');
  assert.equal(anonymize('c:/users/célio silva/x', HOME), '~/x');
});

test('anonymize remove chaves e IPs que não sejam 127.0.0.1', () => {
  const out = anonymize('key sk-abc123 Bearer tok.en-1 host 192.168.0.5 e 127.0.0.1', HOME);
  assert.ok(!out.includes('sk-abc123'));
  assert.ok(!out.includes('tok.en-1'));
  assert.ok(!out.includes('192.168.0.5'));
  assert.ok(out.includes('127.0.0.1'));
});

test('summarize limita o log a 30 linhas e lastError é null sem log', () => {
  const log = Array.from({ length: 100 }, (_, i) => `linha ${i + 1}`).join('\n');
  const pc = summarize({ hardware: { memoryBytes: 16 * 1024 ** 3 }, models: [{ path: HOME + '\\m\\a.gguf', name: 'a.gguf' }], active: null }, HOME, log);
  assert.equal(pc.lastError.split('\n').length, 30);
  assert.ok(pc.lastError.endsWith('linha 100'));
  assert.equal(pc.ramGb, 16);
  assert.deepEqual(pc.models, ['a.gguf']);
  assert.equal(pc.mainRunning, false);
  assert.equal(summarize({}, HOME, null).lastError, null);
});

test('summarize limita a 20 modelos', () => {
  const models = Array.from({ length: 30 }, (_, i) => ({ name: `m${i}.gguf`, path: `/x/m${i}.gguf` }));
  assert.equal(summarize({ models }, HOME, null).models.length, 20);
});

const sections = [
  { id: 'a', doc: 'MANUAL', lang: 'pt-BR', title: 'Baixar modelo', text: 'Clique em Baixar.' },
  { id: 'b', doc: 'MANUAL', lang: 'pt-BR', title: 'Servidor', text: 'Clique em Iniciar.' },
];

test('buildMessages monta sistema e user com trechos numerados', () => {
  const pc = summarize({ models: [{ name: 'a.gguf', path: HOME + '\\a.gguf' }] }, HOME, HOME + '\\erro');
  const msgs = buildMessages('Como baixo?', sections, pc);
  assert.equal(msgs[0].role, 'system');
  const user = msgs[msgs.length - 1];
  assert.equal(user.role, 'user');
  assert.ok(user.content.includes('[1] Baixar modelo') && user.content.includes('[2] Servidor'));
  assert.ok(user.content.includes('Como baixo?'));
  assert.ok(!JSON.stringify(msgs).includes(HOME));
});

test('buildMessages sem trechos avisa no sistema', () => {
  const msgs = buildMessages('oi', [], summarize({}, HOME, null));
  assert.ok(msgs[0].content.includes('nenhum trecho do manual encontrado'));
});

test('buildMessages em inglês usa regras em inglês', () => {
  const msgs = buildMessages('hi', [], { ...summarize({}, HOME, null), lang: 'en' });
  assert.ok(msgs[0].content.includes('no manual excerpt found'));
});
