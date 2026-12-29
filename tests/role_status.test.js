'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRoleStatus } = require('../build/app/role_status');
const network = require('../build/app/network');
const decider = require('../build/app/decider');

test('ocupado sem estar pronto é carregando; pronto é ativo', () => {
  const s = createRoleStatus();
  assert.equal(s.of('chat', false, false).phase, 'parado');
  assert.equal(s.of('chat', true, false).phase, 'carregando');
  assert.equal(s.of('chat', true, true).phase, 'ativo');
});

test('falha no início fica até o próximo início', () => {
  const s = createRoleStatus();
  s.starting('reviewer'); s.startFailed('reviewer', 'não coube');
  assert.deepEqual(s.of('reviewer', false, false), { phase: 'falha', text: 'não coube' });
  assert.equal(s.of('chat', false, false).phase, 'parado', 'falha de uma função não pinta as outras');
  s.starting('reviewer');
  assert.equal(s.of('reviewer', true, false).phase, 'carregando');
  assert.equal(s.of('reviewer', false, false).phase, 'parado');
});

test('queda sozinha é falha; parada pedida não', () => {
  const s = createRoleStatus();
  s.starting('chat'); s.exited('chat', true, 'caiu');
  assert.equal(s.of('chat', false, false).phase, 'falha');
  s.starting('chat'); s.stopRequested('chat'); s.exited('chat', true, 'saiu');
  assert.equal(s.of('chat', false, false).phase, 'parado');
  // Uma parada antiga não esconde a queda seguinte.
  s.stopRequested('chat'); s.starting('chat'); s.exited('chat', true, 'caiu de novo');
  assert.equal(s.of('chat', false, false).text, 'caiu de novo');
});

test('corte do vigia continua vermelho depois da saída do processo', () => {
  const s = createRoleStatus();
  s.starting('decider'); s.guardStopped('decider', 'Vigia: memória'); s.stopRequested('decider'); s.exited('decider', true, 'saiu');
  assert.deepEqual(s.of('decider', false, false), { phase: 'vigia', text: 'Vigia: memória' });
  s.clear(); assert.equal(s.of('decider', false, false).phase, 'parado');
});

test('pickHost usa o endereço da tela, depois o gravado, e avisa quando o preferido está fora do ar', () => {
  const local = { host: '127.0.0.1' }, tail = { host: '100.64.0.10' }, lan = { host: '192.168.0.5' };
  assert.deepEqual(network.pickHost([local, tail], ['100.64.0.10', '127.0.0.1']), { host: '100.64.0.10', missing: '' });
  assert.deepEqual(network.pickHost([local, tail], [undefined, '100.64.0.10']), { host: '100.64.0.10', missing: '' });
  assert.deepEqual(network.pickHost([local], [undefined, '100.64.0.10']), { host: '127.0.0.1', missing: '100.64.0.10' });
  assert.deepEqual(network.pickHost([local, lan], ['100.64.0.10', '192.168.0.5']), { host: '192.168.0.5', missing: '100.64.0.10' });
  assert.deepEqual(network.pickHost([local], [undefined, '']), { host: '127.0.0.1', missing: '' });
});

test('decisor: tokenizador novo em motor antigo vira orientação', () => {
  const hint = decider.loadHint("error loading model vocabulary: metaspace prepend_scheme 'always' is not supported for BPE vocab", 'b12359');
  assert.match(hint, /mais novo/); assert.match(hint, /b12359/); assert.match(hint, /card do Decisor/);
  assert.equal(decider.loadHint('out of memory'), '');
});
