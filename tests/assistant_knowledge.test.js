'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { splitSections, loadIndex, search } = require('../build/app/assistant_knowledge');

test('splitSections ignora ## dentro de bloco de código', () => {
  const md = '# Doc\n\n## A\ntexto a\n```\n## falso\n```\n### B\ntexto b\n';
  const s = splitSections(md, 'MANUAL', 'pt-BR');
  assert.equal(s.length, 2);
  assert.deepEqual(s.map((x) => x.title), ['A', 'B']);
  assert.equal(s[0].id, 'MANUAL-pt-BR-0');
  assert.match(s[0].text, /## falso/);
});

test('splitSections divide seção grande em partes de até 1500 caracteres', () => {
  const body = Array.from({ length: 80 }, (_, i) => `linha ${i} `.padEnd(49, 'x')).join('\n');
  const s = splitSections(`## A\n${body.slice(0, 4000)}`, 'MANUAL', 'en');
  assert.equal(s.length, 3);
  assert.equal(s[1].title, 'A (2)');
  assert.equal(s[2].title, 'A (3)');
  for (const x of s) assert.ok(x.text.length <= 1500);
});

test('splitSections não quebra com seção sem título', () => {
  const s = splitSections('## \ntexto solto\n', 'DIAGNOSTICS', 'en');
  assert.equal(s.length, 1);
  assert.equal(s[0].title, 'DIAGNOSTICS');
});

const sections = [
  { id: 'a', doc: 'MANUAL', lang: 'pt-BR', title: 'Motor Vulkan', text: 'Para instalar o motor Vulkan abra a aba Motores.' },
  { id: 'b', doc: 'MANUAL', lang: 'pt-BR', title: 'Modelos', text: 'Baixe um modelo GGUF.' },
  { id: 'c', doc: 'MANUAL', lang: 'en', title: 'Vulkan engine', text: 'To install the Vulkan engine open the Engines tab.' },
  { id: 'd', doc: 'MANUAL', lang: 'pt-BR', title: 'Configuração', text: 'Ajuste a configuração do servidor.' },
];

test('search prioriza título e filtra por idioma', () => {
  const r = search(sections, 'instalar motor Vulkan', 'pt-BR');
  assert.match(r[0].title, /Motor/);
  assert.ok(r.every((x) => x.lang === 'pt-BR'));
});

test('search sem palavra conhecida devolve lista vazia', () => {
  assert.deepEqual(search(sections, 'oi', 'pt-BR'), []);
  assert.deepEqual(search(sections, 'zzzz qqqq', 'pt-BR'), []);
});

test('search ignora acentos', () => {
  const r = search(sections, 'configuracao', 'pt-BR');
  assert.equal(r[0].id, 'd');
});

test('índice real tem os 4 documentos nos 2 idiomas', () => {
  const idx = loadIndex(path.join(__dirname, '..', 'build', 'app', 'manual-index.json'));
  for (const doc of ['MANUAL', 'INTEGRATION', 'DIAGNOSTICS', 'TUNING']) {
    for (const lang of ['pt-BR', 'en']) assert.ok(idx.some((s) => s.doc === doc && s.lang === lang), `${doc} ${lang}`);
  }
  assert.ok(idx.every((s) => s.text.length <= 1500 && s.title));
  const r = search(idx, 'como liberar acesso pela rede firewall', 'pt-BR');
  assert.ok(['MANUAL', 'INTEGRATION'].includes(r[0].doc), r[0].doc);
  const t = search(idx, 'quantas camadas ncmoe para o qwen4 na rx 6600', 'pt-BR');
  assert.equal(t[0].doc, 'TUNING');
});
