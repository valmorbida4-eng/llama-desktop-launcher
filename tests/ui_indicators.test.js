'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('cartão Assistente mostra se o modelo está baixado, parado ou rodando', () => {
  const src = read('src/renderer.ts');
  for (const text of ['Rodando', 'Modelo baixado · parado', 'Modelo não baixado', 'Model downloaded · stopped'])
    assert.ok(src.includes(text), `falta o texto "${text}"`);
  assert.match(src, /function assistantBadge\(\)/);
  assert.match(src, /assistantInfo=s\.assistant;assistantBadge\(\)/, 'o selo deve acompanhar cada atualização de estado');
  assert.match(src, /onAssistantStopped\(info=>\{refreshAssistantBadge\(\)/, 'o selo deve mudar quando o assistente para');
});

test('Parar tudo fica vermelho com papel ligado e Iniciar tudo perde o destaque', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /stop\.classList\.toggle\('danger',active\)/);
  assert.match(src, /start\.classList\.toggle\('primary',!active\)/);
  assert.match(src, /comboStarting=true;comboStopState\(\)/);
  const main = read('src/main.ts');
  assert.match(main, /'combinations-stop',async e=>\{validateSender\(e\);comboCancel=true;/);
  assert.match(main, /if\(comboCancel\)throw Error\('Partida interrompida por Parar tudo\.'\)/);
});

test('selos: amarelo carregando, vermelho em falha ou vigia, e Iniciar tudo leva o endereço da tela', () => {
  const src = read('src/renderer.ts'), css = read('src/style.css'), main = read('src/main.ts');
  assert.match(css, /\.badge\.loading\{background:var\(--carga-fundo\)/);
  assert.match(css, /\.badge\.error\{background:var\(--falha-fundo\)/);
  for (const text of ['Carregando…', 'Falhou', 'Parado pelo vigia']) assert.ok(src.includes(`'${text}'`), text);
  for (const card of ['main', 'reviewer', 'decider']) assert.ok(src.includes(`roleBadge('${card}',s.roles?.`), card);
  assert.match(src, /combinationsStart\(c\.name,p\.choices,p\.overwrite,\{host:/);
  assert.match(main, /network\.pickHost\(network\.accessOptions\(\),\[options\?\.host,/);
  assert.match(main, /if\(!options\.keepHost\)configuration\.accessHost=access\.host/, 'endereço fora do ar não apaga o gravado');
  assert.match(main, /reviewerActive\.origin\?\{\}:\{temperature:0\}/, 'Revisor local com temperatura 0');
});
