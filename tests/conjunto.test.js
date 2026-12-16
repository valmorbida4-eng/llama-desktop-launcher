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
  assert.equal(c.decideBody('x').questions.conferir.type, 'noul');
  assert.deepEqual(c.judgeBody('p', 'r').state, { pedido: 'p', resposta: 'r' });
  assert.equal(c.judgeBody('p', 'r').questions.aprovada.type, 'noul');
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
