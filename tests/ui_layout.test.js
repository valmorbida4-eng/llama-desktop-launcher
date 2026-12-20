'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('chave de acesso fica num painel próprio, com o aviso junto dos botões', () => {
  const html = read('src/index.html');
  const panel = html.match(/<div id="network-controls"[^]*?<div id="key-value"/);
  assert.ok(panel, 'painel da chave não encontrado');
  assert.match(panel[0], /class="key-panel"/);
  for (const id of ['show-key', 'copy-key', 'rotate-key']) assert.ok(panel[0].includes(`id="${id}"`), `falta ${id} no painel`);
  assert.ok(panel[0].includes('Compartilhe a chave apenas com pessoas autorizadas'), 'o aviso deve ficar dentro do painel');
  assert.match(read('src/style.css'), /\.key-panel\{/);
});

test('Iniciar servidor vem primeiro, logo abaixo dos campos', () => {
  const html = read('src/index.html');
  const row = html.match(/<div class="run-actions">([^]*?)<\/div>/);
  assert.ok(row, 'faixa de ações do principal não encontrada');
  const order = [...row[1].matchAll(/id="([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual(order, ['start-server', 'launch', 'stop', 'save']);
});

test('Mostrar chave vira Esconder chave e informa o estado', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /function showKey\(text: string\)/);
  assert.ok(src.includes("'Esconder chave':'Mostrar chave'"));
  assert.ok(src.includes("setAttribute('aria-expanded',String(!!text))"));
});

test('atributo hidden esconde qualquer elemento, inclusive avisos com display próprio', () => {
  assert.match(read('src/style.css'), /\[hidden\]\{display:none!important\}/);
});

test('títulos traduzidos mantêm a seta da descrição', () => {
  const src = read('src/renderer.ts');
  assert.ok(src.includes("el.querySelectorAll(':scope>.desc-toggle')"), 'o texto traduzido não pode apagar a seta da descrição');
});

test('Parar tudo some quando não há combinação nem nada rodando', () => {
  assert.ok(read('src/renderer.ts').includes('stop.hidden=!comboState.list.length&&!active'));
});
