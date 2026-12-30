'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { createClosing } = require(path.join(__dirname, '..', 'build', 'app', 'starts'));
const hasExited = c => c.exitCode !== null;
const make = (ms = 1000) => createClosing(hasExited, c => new Promise(r => { if (hasExited(c)) return r(); const t = setTimeout(r, ms); c.once('exit', () => { clearTimeout(t); r(); }); }));
const child = () => Object.assign(new EventEmitter(), { exitCode: null });
const exit = c => { c.exitCode = 0; c.emit('exit', 0); };

test('iniciar logo depois de parar espera o motor anterior sair', async () => {
  const closing = make(), c = child(); let current = c, ready = false;
  closing.stop('chat', c);
  const wait = closing.wait('chat', () => current).then(() => { ready = true; });
  await new Promise(r => setImmediate(r)); assert.equal(ready, false);
  current = null; exit(c); await wait; assert.equal(ready, true);
});
test('sem parada pedida, ou com outro processo no lugar, não espera', async () => {
  const closing = make(), c = child();
  await closing.wait('chat', () => c); closing.stop('reviewer', c); await closing.wait('chat', () => c);
  closing.stop('chat', c); await closing.wait('chat', () => child());
});
test('parar de novo durante a espera cancela o início', async () => {
  const closing = make(), c = child(); closing.stop('chat', c);
  const wait = closing.wait('chat', () => c); closing.stop('chat', c); exit(c);
  await assert.rejects(wait, /Início cancelado/);
});
test('motor que não sai no prazo gera aviso, não um falso pronto', async () => {
  const closing = make(20), c = child(); closing.stop('chat', c);
  await assert.rejects(closing.wait('chat', () => c), /ainda está encerrando/);
});
