'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../build/app/api_providers');

const IDS = ['openrouter', 'openai', 'gemini', 'anthropic', 'opencode', 'fireworks', 'groq', 'zenmux'];

test('tabela de provedores', () => {
  assert.deepEqual(api.PROVIDERS.map(p => p.id), IDS);
  for (const p of api.PROVIDERS) assert.ok(p.baseUrl.startsWith('https://'), p.id);
  assert.throws(() => api.providerById('xyz'), /Provedor desconhecido: xyz/);
  assert.equal(api.providerById('groq').envVar, 'GROQ_API_KEY');
  assert.equal(api.DECISION_PROVIDER, 'openrouter');
});

test('erros fixos nunca carregam o corpo do provedor', () => {
  assert.equal(api.providerFailure('OpenRouter', 401, ''), 'A OpenRouter recusou a chave.');
  assert.equal(api.providerFailure('OpenRouter', 403, ''), 'A OpenRouter recusou a chave.');
  const limit = 'A Groq recusou o pedido por limite de uso ou saldo.';
  assert.equal(api.providerFailure('Groq', 429, ''), limit);
  assert.equal(api.providerFailure('Groq', 402, ''), limit);
  assert.equal(api.providerFailure('Groq', 400, '{"error":{"message":"Insufficient credits"}}'), limit);
  const msg = api.providerFailure('OpenAI', 500, 'sk-segredo');
  assert.equal(msg, 'A OpenAI falhou (HTTP 500).');
  assert.ok(!msg.includes('sk-segredo'));
  assert.equal(api.networkFailure('Gemini'), 'Não foi possível falar com a Gemini.');
  assert.equal(api.missingKeyMessage(api.providerById('groq')), 'Cadastre a chave da Groq ou defina GROQ_API_KEY.');
});

test('normalizeOrigin', () => {
  assert.deepEqual(api.normalizeOrigin(undefined, 'chat'), {origin: 'local', provider: 'openrouter', model: '', program: 'claude', cliModel: '', host: ''});
  assert.equal(api.normalizeOrigin({origin: 'cli'}, 'chat').origin, 'cli');
  assert.equal(api.normalizeOrigin({origin: 'api', provider: 'openai', model: 'gpt-x'}, 'decider').provider, 'openrouter');
  assert.equal(api.normalizeOrigin({origin: 'api', provider: 'openai', model: 'gpt-x'}, 'chat').provider, 'openai');
  assert.equal(api.normalizeOrigin({origin: 'api', provider: 'nada', model: 'm'}, 'chat').provider, 'openrouter');
  assert.equal(api.normalizeOrigin({origin: 'api', provider: 'openai', model: 'a b!'}, 'chat').model, '');
  assert.equal(api.normalizeOrigin({origin: 'api', provider: 'openai', model: 'openai/gpt-x:free'}, 'chat').model, 'openai/gpt-x:free');
});

function fake(status, body, calls) {
  return async (url, init) => {
    calls.push({url, init});
    return {ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body)};
  };
}

test('listModels', async () => {
  let calls = [];
  await assert.rejects(api.listModels({provider: api.providerById('openai'), key: null, fetchFn: fake(200, {}, calls)}),
    /Cadastre a chave da OpenAI ou defina OPENAI_API_KEY\./);
  assert.equal(calls.length, 0);

  const body = {data: [{id: 'b', context_length: 8192}, {id: 'a'}, {id: 'inválido!'}]};
  const or = api.providerById('openrouter');
  await api.listModels({provider: or, key: null, fetchFn: fake(200, body, calls)});
  assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/models');
  assert.equal(calls[0].init.headers.authorization, undefined);

  calls = [];
  await api.listModels({provider: or, key: null, decisions: true, fetchFn: fake(200, body, calls)});
  assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/models?output_modalities=decisions');

  calls = [];
  const list = await api.listModels({provider: api.providerById('openai'), key: 'k', fetchFn: fake(200, body, calls)});
  assert.equal(calls[0].init.headers.authorization, 'Bearer k');
  assert.equal(calls[0].init.redirect, 'error');
  assert.deepEqual(list, [{id: 'a'}, {id: 'b', context: 8192}]);

  await assert.rejects(api.listModels({provider: api.providerById('openai'), key: 'k', fetchFn: fake(401, {error: 'sk-x'}, [])}),
    err => err.message === 'A OpenAI recusou a chave.');
  await assert.rejects(api.listModels({provider: api.providerById('openai'), key: 'k', fetchFn: async () => { throw new Error('sk-x'); }}),
    err => err.message === 'Não foi possível falar com a OpenAI.');
});

test('normalizeOrigin cli: programa desconhecido vira claude; modelo "-x" ou "a b" vira vazio', () => {
  assert.equal(api.normalizeOrigin({origin: 'cli', program: 'nada'}, 'chat').program, 'claude');
  assert.equal(api.normalizeOrigin({origin: 'cli', program: 'codex', cliModel: 'gpt-5'}, 'chat').program, 'codex');
  assert.equal(api.normalizeOrigin({origin: 'cli', program: 'codex', cliModel: 'gpt-5'}, 'chat').cliModel, 'gpt-5');
  assert.equal(api.normalizeOrigin({origin: 'cli', cliModel: '-x'}, 'chat').cliModel, '');
  assert.equal(api.normalizeOrigin({origin: 'cli', cliModel: 'a b'}, 'chat').cliModel, '');
});
