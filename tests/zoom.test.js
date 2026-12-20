'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { STEPS, MIN, MAX, clampZoom, stepZoom, zoomKey, zoomLabel } = require('../build/app/zoom');

test('zoom fica entre 50% e 200%', () => {
  assert.equal(MIN, 0.5);
  assert.equal(MAX, 2);
  assert.equal(clampZoom(0.1), 0.5);
  assert.equal(clampZoom(5), 2);
  for (const bad of [undefined, null, 'abc', NaN, -1, 0]) assert.equal(clampZoom(bad), 1);
  assert.equal(clampZoom('1.25'), 1.25);
});

test('zoom anda pelos degraus e para nos limites', () => {
  assert.equal(stepZoom(1, 'in'), 1.1);
  assert.equal(stepZoom(1, 'out'), 0.9);
  assert.equal(stepZoom(1.2, 'in'), 1.25, 'valor entre degraus sobe para o próximo');
  assert.equal(stepZoom(1.2, 'out'), 1.1, 'valor entre degraus desce para o anterior');
  assert.equal(stepZoom(2, 'in'), 2);
  assert.equal(stepZoom(0.5, 'out'), 0.5);
  assert.equal(stepZoom(1.75, 'reset'), 1);
  for (const pct of [80, 125, 150]) assert.ok(STEPS.includes(pct / 100), `falta o degrau de ${pct}%`);
  assert.equal(zoomLabel(1.25), '125%');
});

test('atalhos Ctrl + +, Ctrl + - e Ctrl + 0', () => {
  const key = (k, extra = {}) => zoomKey({ type: 'keyDown', key: k, control: true, ...extra });
  assert.equal(key('+'), 'in');
  assert.equal(key('='), 'in', 'Ctrl + = é o + sem Shift');
  assert.equal(key('-'), 'out');
  assert.equal(key('0'), 'reset');
  assert.equal(zoomKey({ type: 'keyDown', key: '', code: 'NumpadAdd', control: true }), 'in');
  assert.equal(zoomKey({ type: 'keyDown', key: '+', meta: true }), 'in', 'Cmd no macOS');
  assert.equal(zoomKey({ type: 'keyDown', key: '+' }), null, 'sem Ctrl não mexe no zoom');
  assert.equal(key('+', { alt: true }), null);
  assert.equal(key('+', { type: 'keyUp' }), null);
  assert.equal(key('a'), null);
});

test('zoom é guardado nas configurações, reaplicado ao abrir e tem botões no cabeçalho', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const main = read('src/main.ts');
  assert.ok(main.includes('zoomFactor:zoomMod.clampZoom(configuration.zoom)'), 'a janela deve abrir com o zoom salvo');
  assert.ok(main.includes("win.webContents.on('zoom-changed'"), 'Ctrl + roda do mouse');
  assert.ok(main.includes("win.webContents.on('before-input-event'"), 'atalhos de teclado');
  assert.match(main, /configuration\.zoom=factor;save\(\)/);
  const html = read('src/index.html');
  for (const id of ['zoom-out', 'zoom-reset', 'zoom-in']) assert.ok(html.includes(`id="${id}"`), `falta ${id}`);
});
