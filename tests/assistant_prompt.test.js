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

test('summarize: log com \\n final continua com 30 linhas e linhas cortadas em 300', () => {
  const log = Array.from({ length: 100 }, (_, i) => `linha ${i + 1}`).join('\n') + '\n';
  assert.equal(summarize({}, HOME, log).lastError.split('\n').length, 30);
  const longo = summarize({}, HOME, 'x'.repeat(1000)).lastError;
  assert.equal(longo.length, 300);
});

test('anonymize troca host de URL externa e mantém 127.0.0.1/localhost', () => {
  const out = anonymize('baixou https://huggingface.co/org/m.gguf e http://127.0.0.1:8080/v1 e http://localhost:1/x', HOME);
  assert.ok(!out.includes('huggingface.co'));
  assert.ok(out.includes('[host removido]/org/m.gguf'));
  assert.ok(out.includes('http://127.0.0.1:8080/v1') && out.includes('http://localhost:1/x'));
});

test('anonymize: home C:\\Users\\Ana não casa C:\\Users\\Anabela', () => {
  assert.equal(anonymize('C:\\Users\\Anabela\\x e C:\\Users\\Ana\\y', 'C:\\Users\\Ana'), 'C:\\Users\\Anabela\\x e ~\\y');
});

test('anonymize mascara tokens hf_, ghp_, github_pat_, api_key=, token= e IPv6 externo', () => {
  const out = anonymize('hf_AbCdEf123456 ghp_XyZ987654 github_pat_11AA_bb22 api_key=seg1 apikey: seg2 token=seg3 [2001:db8::1]:8080 fe80::1ff:fe23:4567:890a e ::1', HOME);
  for (const s of ['hf_AbCdEf', 'ghp_XyZ', 'github_pat_11', 'seg1', 'seg2', 'seg3', '2001:db8', 'fe80::']) assert.ok(!out.includes(s), `${s} vazou: ${out}`);
  assert.ok(out.includes('::1'));
});

test('summarize anonimiza antes de cortar a linha em 300', () => {
  const line = 'x'.repeat(290) + ' C:\\Users\\Célio Silva\\Models\\segredo.gguf';
  const pc = summarize({ hardware: {} }, HOME, line);
  assert.ok(pc.lastError.includes('~\\Models'), pc.lastError);
  assert.ok(!pc.lastError.includes('Célio'));
});
