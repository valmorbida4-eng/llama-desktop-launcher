'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const devices = require('../build/app/engine_devices');
const { createPlanner } = require('../build/app/admission');
const GIB = 1024;
const card = name => ({ name, description: 'NVIDIA', total: 6 * GIB, free: 5 * GIB, budget: 5 * GIB, kind: 'dedicated', luid: null });
const measured = names => ({ available: 16 * GIB, devices: names.map(card), processes: [], usage: [] });
const model = { path: '/m/a.gguf', name: 'a', size: 4 * 1024 ** 3, engine: 'llamacpp' };

test('placa inexistente: acusa só a que falta; none, CPU, vazio e lista indisponível passam', () => {
  const cuda = [{ name: 'CUDA0' }];
  assert.deepEqual(devices.missing('Vulkan1', cuda), ['Vulkan1']);
  assert.deepEqual(devices.missing('CUDA0,Vulkan1', cuda), ['Vulkan1']);
  assert.deepEqual(devices.missing('cuda0', cuda), [], 'o llama.cpp não diferencia maiúsculas');
  for (const value of ['', 'none', 'cpu', undefined]) assert.deepEqual(devices.missing(value, cuda), []);
  for (const list of [[], null, undefined]) assert.deepEqual(devices.missing('Vulkan1', list), []);
  assert.throws(() => devices.check('CUDA0,Vulkan1', cuda), error => /não encontrou o dispositivo Vulkan1\. Este motor tem CUDA0/.test(error.message) && error.code === 'unknown_device');
});

test('conta do Principal e do Decisor: cita a placa, sem chamar o motor e sem mudar o perfil', async () => {
  let calls = 0;
  const planner = createPlanner({ engineDir: () => '/m', run: async () => { calls++; return { stdout: '', stderr: '' }; } });
  const settings = Object.freeze({ device: 'Vulkan1', context: '4096' });
  await assert.rejects(planner.main(model, settings, measured(['CUDA0'])), /dispositivo Vulkan1/);
  await assert.rejects(planner.decider(model, { device: 'Vulkan1', context: '4096' }, measured(['CUDA0'])), /dispositivo Vulkan1/);
  assert.equal(calls, 0);
  assert.deepEqual(settings, { device: 'Vulkan1', context: '4096' });
  for (const [device, list] of [['none', ['CUDA0']], ['', ['CUDA0']], ['CUDA0', ['CUDA0']], ['Vulkan1', []]])
    assert.ok((await planner.main(model, { device, context: '4096' }, measured(list))).result, `${device || 'automático'} segue como antes`);
});

test('motor que encerra no início: a mensagem leva a linha de erro dele, sem caminhos', () => {
  const exit = Error('O motor encerrou antes de ficar pronto.');
  const log = '[launcher] Iniciando\nload_backend: loaded\nerror while handling argument "-dev": invalid device: Vulkan1\n\nusage:\nto show complete usage, run with -h\n';
  assert.equal(devices.withReason(exit, log).message, 'O motor encerrou antes de ficar pronto. O motor informou: error while handling argument "-dev": invalid device: Vulkan1');
  assert.equal(devices.errorLine("error: failed to load model 'C:\\Users\\Ana Maria\\modelos\\a b.gguf'"), "error: failed to load model 'a b.gguf'");
  const cascade = "0.00.294.836 E gguf_init_from_reader: invalid magic characters: 'lixo', expected 'GGUF'\n0.00.331.960 E common_fit_params: encountered an error\n0.00.333.432 E srv  server_run_i: exiting due to model loading error\n";
  assert.match(devices.errorLine(cascade), /^gguf_init_from_reader: invalid magic/);
  assert.match(devices.errorLine(cascade + "0.00.4 E llama_model_load: error loading model: unknown model architecture: 'x'"), /unknown model architecture/);
  assert.equal(devices.errorLine('error loading /home/ana/m/a.gguf'), 'error loading a.gguf');
  assert.equal(devices.withReason(exit, 'tudo certo\n'), exit);
  const other = Error('Tempo esgotado ao carregar o modelo.'); assert.equal(devices.withReason(other, log), other);
});
