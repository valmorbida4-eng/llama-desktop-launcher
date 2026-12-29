'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const modelInfo = require('../build/app/model_info');
const params = require('../build/app/params');
const core = require('../build/app/core');
const reviewer = require('../build/app/reviewer');

// Trechos no formato dos templates de cada família.
const TEMPLATES = {
  gptoss: '{%- if reasoning_effort is not defined %}{%- set reasoning_effort = "medium" %}{%- endif %}',
  qwen38: "{%- if enable_thinking is undefined %}{%- set resolved_reasoning_effort = reasoning_effort|default('xhigh') %}{%- if resolved_reasoning_effort not in ('xhigh', 'medium', 'low') %}{{ raise_exception('x') }}{% endif %}{% endif %}",
  gemma: '{%- set enable_thinking = enable_thinking | default(false) -%}',
  fixed: '{{ bos_token }}{{ messages[0].content }}',
  nemochonk: "{%- set effort = reasoning_effort | default('high', true) -%}{%- if effort not in ['low', 'high', 'max'] -%}{{- raise_exception('reasoning_effort must be low, high or max') -}}{%- endif -%}{%- set settings = {'reasoning_effort': effort} -%}",
  qwen4: "{%- set reasoning_effort = reasoning_effort | default(none) -%}{%- if reasoning_effort is not none and reasoning_effort not in ('xhigh', 'high', 'low', 'off') -%}{{- raise_exception('x') -}}{%- endif -%}{%- if enable_thinking is defined -%}{%- set effort = reasoning_effort if reasoning_effort is not none else 'high' -%}{%- endif -%}",
  muse: "{%- set reasoning_effort = reasoning_effort | default('xhigh', true) -%}{%- set reasoning_effort_map = {'low': 8, 'medium': 32, 'high': 256, 'xhigh': 512} -%}{%- if not (reasoning_effort is string and reasoning_effort in reasoning_effort_map) -%}{{- raise_exception('x') -}}{%- endif -%}",
  inkling: '{%- set effort_map = {"none": 0.0, "minimal": 0.1, "low": 0.2, "medium": 0.7, "high": 0.9, "xhigh": 0.99, "max": 0.99} -%}{%- set eff = reasoning_effort if reasoning_effort is defined and reasoning_effort is not none else 0.9 -%}{%- if eff is string -%}{%- set key = eff | trim -%}{%- if key not in effort_map -%}{{- raise_exception("x") -}}{%- endif -%}{%- endif -%}',
  otherList: "{%- set role = message.role -%}{%- if role not in ['low', 'max'] -%}{%- endif -%}{%- set known = reasoning_effort in levels_from_elsewhere -%}",
  nested: "{%- set budgets = {'low': {'tokens': 8}, 'max': {'tokens': 64}} -%}{%- if reasoning_effort in budgets -%}{%- endif -%}",
  textValues: "{%- set hints = {'low': 'high', 'max': 'medium'} -%}{%- if reasoning_effort in hints -%}{{ hints[reasoning_effort] }}{%- endif -%}",
};
const info = (name) => modelInfo.ggufInfo({ 'general.architecture': 'x', 'tokenizer.chat_template': TEMPLATES[name] });
const context = (name, extra = {}) => ({ engine: 'llamacpp', info: info(name), ...extra });
const field = (c) => params.schemaFor(c).fields.find((f) => f.key === 'effort');

test('cada template mostra só o esforço que aceita', () => {
  assert.deepEqual(field(context('gptoss')).options, ['low', 'medium', 'high']);
  assert.deepEqual(field(context('qwen38')).options, ['low', 'medium', 'xhigh', 'off']);
  assert.deepEqual(field(context('gemma')).options, ['off']);
  assert.equal(field(context('fixed')).applicable, false);
  assert.deepEqual(field({ engine: 'llamacpp', info: { error: 'ilegível' } }).options, ['low', 'medium', 'high', 'off']);
});

test('acha a lista quando o template copia o esforço para outra variável', () => {
  assert.deepEqual(field(context('nemochonk')).options, ['low', 'high', 'max']);
  assert.throws(() => params.validateReasoning({ effort: 'medium' }, context('nemochonk')), /Esforço/);
  assert.doesNotThrow(() => params.validateReasoning({ effort: 'max' }, context('nemochonk')));
});

test('acha os níveis quando o template os guarda num dicionário', () => {
  assert.deepEqual(field(context('muse')).options, ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(field(context('inkling')).options, ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
  assert.deepEqual(field(context('textValues')).options, ['low', 'max'], 'valem as chaves, não os textos');
});

test('lista comparada direto com reasoning_effort continua valendo', () => {
  assert.deepEqual(field(context('qwen4')).options, ['low', 'high', 'xhigh', 'off']);
});

test('dicionário que não dá para ler inteiro deixa os níveis comuns', () => {
  assert.deepEqual(field(context('nested')).options, ['low', 'medium', 'high']);
});

test('lista de outra variável não vira nível de esforço', () => {
  assert.deepEqual(field(context('otherList')).options, ['low', 'medium', 'high']);
});

test('um nível que o template recusa não chega ao servidor', () => {
  assert.throws(() => params.validateParams({ effort: 'high' }, context('qwen38')), /Esforço/);
  assert.throws(() => params.validateReasoning({ effort: 'low' }, context('gemma')), /Esforço/);
  assert.doesNotThrow(() => params.validateReasoning({ effort: 'xhigh' }, context('qwen38')));
  assert.doesNotThrow(() => params.validateReasoning({}, context('fixed')));
});

test('o início não recusa, sem o modelo em mãos, um nível válido', () => {
  const args = core.argsForModel({ path: 'q.gguf' }, { effort: 'xhigh' }, 'server', 8080).join(' ');
  assert.ok(args.includes('--reasoning-effort xhigh'));
  assert.throws(() => params.effortArgs({ effort: '--host 0.0.0.0' }), /inválido/);
});

test('motor sem a opção desliga o campo; motor não medido não bloqueia', () => {
  assert.equal(field(context('gptoss', { reasoning: false })).applicable, false);
  assert.match(field(context('gptoss', { reasoning: false })).reason, /atualize/);
  assert.throws(() => params.validateReasoning({ effort: 'low' }, context('gptoss', { reasoning: false })), /Esforço/);
  assert.equal(field(context('gptoss', { reasoning: undefined })).applicable, true);
});

test('o esforço vai ao servidor, à conversa e ao revisor, nunca à estimativa', () => {
  assert.deepEqual(params.llamaArgs({ effort: 'off' }), ['--reasoning', 'off']);
  assert.deepEqual(params.llamaArgs({ effort: 'low' }, 'cli'), ['--reasoning-effort', 'low']);
  assert.deepEqual(params.llamaArgs({ effort: 'low' }, 'fit'), []);
  assert.deepEqual(params.llamaArgs({}), []);
  const server = reviewer.serverArgs({ path: 'r.gguf' }, { device: 'Vulkan1' }, 8081, { effort: 'off' }).join(' ');
  assert.ok(server.includes('--reasoning off'));
  assert.ok(!reviewer.memoryArgs({ device: 'Vulkan1' }, { effort: 'off' }).join(' ').includes('reasoning'));
});

test('a mesma opção nos argumentos extras vale mais que o campo', () => {
  for (const extraArgs of ['--reasoning-effort high', '--reasoning on', '-rea on', '--reasoning-effort=high']) {
    assert.deepEqual(params.llamaArgs({ effort: 'low', extraArgs }), params.splitExtraArgs(extraArgs), extraArgs);
  }
  assert.deepEqual(params.llamaArgs({ effort: 'low', extraArgs: '--reasoning-effort high' }, 'cli'), ['--reasoning-effort', 'low'], 'a conversa não usa os extras');
});
