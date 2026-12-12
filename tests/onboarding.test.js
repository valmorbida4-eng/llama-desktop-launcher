'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { onboardingSteps } = require('../build/app/onboarding');

const done = (steps) => Object.fromEntries(steps.map((s) => [s.id, s.done]));

test('estado vazio: todos os passos pendentes, na ordem do roteiro', () => {
  const steps = onboardingSteps({});
  assert.deepEqual(steps.map((s) => s.id), ['engine', 'folder', 'model', 'start', 'assistant']);
  assert.ok(steps.every((s) => s.done === false));
  assert.ok(onboardingSteps({ config: { modelDirs: ['', ''] }, models: [] }).every((s) => s.done === false));
});

test('engine e folder', () => {
  const d = done(onboardingSteps({ engineReady: true, config: { modelDirs: ['', 'D:/m'] } }));
  assert.equal(d.engine, true);
  assert.equal(d.folder, true);
});

test('model: só mmproj ou .part não contam', () => {
  const mk = (p, engine = 'llamacpp') => ({ models: [{ path: p, name: p.split('/').pop(), engine }] });
  assert.equal(done(onboardingSteps(mk('C:/m/mmproj-x.gguf'))).model, false);
  assert.equal(done(onboardingSteps(mk('C:/m/MMPROJ-X.GGUF'))).model, false);
  assert.equal(done(onboardingSteps(mk('C:/m/qwen.gguf.PART'))).model, false);
  assert.equal(done(onboardingSteps(mk('C:/m/x', 'vllm'))).model, false);
  assert.equal(done(onboardingSteps(mk('C:/m/qwen.gguf'))).model, true);
});

test('start e assistant', () => {
  assert.equal(done(onboardingSteps({ active: { port: 8080 } })).start, true);
  assert.equal(done(onboardingSteps({ assistant: { modelInstalled: true } })).assistant, true);
  assert.equal(done(onboardingSteps({ assistant: { modelInstalled: false } })).assistant, false);
});
