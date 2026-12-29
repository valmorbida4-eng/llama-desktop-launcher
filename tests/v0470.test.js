'use strict';
// v0.47.0: sessões por combinação, limite do raciocínio, argumentos extras do Revisor e rascunho DFlash.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const combos = require('../build/app/combinations');
const params = require('../build/app/params');
const reviewer = require('../build/app/reviewer');
const engineBuild = require('../build/app/engine_build');
const benchmark = require('../build/app/benchmark');
const { createPlanner } = require('../build/app/admission');

const MIB = 1048576;
const strata = (distribution, parallel) => ({ path: 'C:/s/strata-x.json', engine: 'strata', distribution, parallel });
const llama = { path: 'C:/m/a.gguf', engine: 'llamacpp', sizeBytes: 5 };
const save = (models, mainPath, parallel) => combos.capture({ mainPath, settings: {}, parallel }, models, {}, {}, 'cuda', 'b1', 'x', '');
const plan = (combo, models) => combos.planApply(combo, { models, families: ['cuda'], currentFamily: 'cuda', existingProfile: () => null });

test('sessões: gravadas, exportadas, importadas e aplicadas com a combinação', () => {
  const saved = save([llama], llama.path, 3);
  assert.equal(saved.main.parallel, 3);
  const [back] = combos.fromFile(combos.toFile([saved])).combos;
  assert.equal(back.main.parallel, 3);
  assert.equal(plan(back, [llama]).steps[0].parallel, 3);
});
test('sessões: combinação antiga, sem o campo, não muda o número global', () => {
  const old = combos.normalize({ name: 'x', main: { model: { file: 'a.gguf', engine: 'llamacpp' }, settings: {} } });
  assert.ok(!('parallel' in old.main));
  assert.ok(!('parallel' in plan(old, [llama]).steps[0]));
});
test('sessões: fora de 1 a 8 a combinação é recusada', () => {
  for (const parallel of [0, 9, 1.5, 'x']) assert.throws(() => combos.normalize({ name: 'x', main: { model: { file: 'a.gguf' }, settings: {}, parallel } }), /1 a 8/);
});
test('sessões: no PolyStrata vale o JSON; no Strata, o número da combinação', () => {
  const poly = strata('PolyStrata', 4), plain = strata('Strata', 1);
  assert.ok(!('parallel' in save([poly], poly.path, 2).main));
  const combo = save([plain], plain.path, 2);
  assert.equal(combo.main.parallel, 2);
  assert.ok(!('parallel' in plan(combo, [poly]).steps[0]), 'aplicada numa máquina com PolyStrata');
});

const field = (key, c = {}) => params.schemaFor({ engine: 'llamacpp', settings: {}, ...c }).fields.find((f) => f.key === key);
test('limite do raciocínio: vazio não passa nada; com valor, vale no servidor e na CLI, não no fit', () => {
  assert.ok(!params.llamaArgs({}).includes('--reasoning-budget'));
  for (const mode of ['server', 'cli']) assert.match(params.llamaArgs({ reasoningBudget: '4096' }, mode).join(' '), /--reasoning-budget 4096/);
  assert.ok(params.llamaArgs({ reasoningBudget: '0' }).join(' ').endsWith('--reasoning-budget 0'));
  assert.ok(!params.llamaArgs({ reasoningBudget: '4096' }, 'fit').includes('--reasoning-budget'));
});
test('limite do raciocínio: o valor dos argumentos extras vale mais, sem repetir', () => {
  const args = params.llamaArgs({ reasoningBudget: '4096', effort: 'low', extraArgs: '--reasoning-budget 100' });
  assert.equal(args.filter((a) => a === '--reasoning-budget').length, 1);
  assert.match(args.join(' '), /--reasoning-effort low.*--reasoning-budget 100/);
});
test('limite do raciocínio: motor sem a opção esconde o campo e recusa o valor salvo', () => {
  assert.equal(field('reasoningBudget', { reasoningBudget: false }).applicable, false);
  assert.equal(field('reasoningBudget', { reasoningBudget: true }).applicable, true);
  assert.throws(() => params.validateReasoning({ reasoningBudget: '10' }, { engine: 'llamacpp', reasoningBudget: false }), /limite de raciocínio/);
  assert.throws(() => params.validateReasoning({ reasoningBudget: '-1' }, { engine: 'llamacpp' }), /inválido/);
});

async function probe(help) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v0470-'));
  try {
    fs.writeFileSync(path.join(dir, 'llama-server'), '');
    return await engineBuild.probeBuild(dir, { platform: 'linux', run: async (_f, args) => (args[0] === '--help' ? help : 'version: 13468 (abc)') });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
test('o --help do motor diz se há limite do raciocínio e quais tipos de rascunho', async () => {
  const now = await probe('--spec-type none,draft-simple,draft-dflash2,ngram-mod\n  comma-separated list\n--reasoning-budget N   token budget for thinking: -1 for unrestricted, 0 for immediate end, N>0 for token budget');
  assert.equal(now.reasoningBudget, true);
  assert.deepEqual(now.specTypes, ['none', 'draft-simple', 'draft-dflash2', 'ngram-mod']);
  const old = await probe('--reasoning-budget N  controls the amount of thinking allowed; currently only one of: -1 for\n unrestricted, or 0');
  assert.equal(old.reasoningBudget, false);
  assert.equal((await probe('')).reasoningBudget, undefined);
});
test('DFlash aparece só quando o motor aceita e há um GGUF para servir de rascunho', () => {
  const draftModels = [{ path: 'C:/m/dflash.gguf', name: 'dflash' }];
  const options = (specTypes, list = draftModels) => field('specType', { specTypes, draftModels: list }).options;
  assert.ok(options(['none', 'draft-dflash2']).includes('draft-dflash2'));
  assert.ok(!options(['none', 'draft-dflash']).includes('draft-dflash2'), 'PrismML b12232');
  assert.ok(!options(['none', 'draft-dflash2'], []).includes('draft-dflash2'));
  assert.throws(() => params.validateParams({ specType: 'draft-dflash2' }, { engine: 'llamacpp' }), /modelo rascunho/);
  assert.match(params.llamaArgs({ specType: 'draft-dflash2', draftModel: 'C:/m/d.gguf', draftMax: '7' }).join(' '), /--spec-type draft-dflash2 -md C:\/m\/d.gguf --spec-draft-n-max 7/);
});
test('sem tipo draft-*, o modelo rascunho não é carregado', () => {
  for (const specType of ['', 'none', 'ngram-mod']) assert.ok(!params.llamaArgs({ specType, draftModel: 'd.gguf', draftMax: '3' }).some((a) => a === '-md' || a === '--spec-draft-n-max'));
  assert.ok(params.llamaArgs({ draftModel: 'd.gguf', extraArgs: '--spec-type draft-dspark' }).includes('-md'));
});

async function tune(settings, speed) {
  const seen = [];
  const result = await benchmark.tune('/nao-usado', { path: 'm.gguf' }, { context: '8192', ...settings }, () => {}, undefined, { budgetMinutes: 5, priority: 'generation',
    info: { expertCount: 0, blockCount: 48, nextnLayers: settings.specType === 'draft-mtp' ? 1 : 0 }, devices: [{ name: 'CUDA0' }], hw: { physicalCores: 8, logicalCores: 16 },
    deps: { fit: async () => ({ ngl: '99', ctx: 8192, cpuMoe: 0 }), bench: async () => ({ promptTps: 100, generationTps: 10 }),
      server: async (s) => { seen.push(`${s.specType || 'none'}:${s.draftMax || ''}`); return { promptTps: 100, generationTps: speed(s) }; } } });
  return { result, seen };
}
test('autotuning: o DFlash escolhido entra na comparação e vai até 7 tokens (medida da L4)', async () => {
  const table = { '': 30, 3: 30.5, 5: 34, 7: 36.5 };
  const { result, seen } = await tune({ specType: 'draft-dflash2', draftModel: 'd.gguf' }, (s) => (s.specType === 'draft-dflash2' ? table[s.draftMax || ''] : 15.7));
  assert.equal(result.settings.specType, 'draft-dflash2');
  assert.equal(result.settings.draftMax, '7');
  assert.ok(seen.includes('none:'));
});
test('autotuning: os outros rascunhos só passam de 4 quando 4 vence', async () => {
  const up = await tune({ specType: 'draft-mtp' }, (s) => (s.specType === 'draft-mtp' ? 20 + Number(s.draftMax || 2) * 2 : 10));
  assert.equal(up.result.settings.draftMax, '7');
  const stay = await tune({ specType: 'draft-mtp' }, (s) => (s.specType === 'draft-mtp' ? 40 - Number(s.draftMax || 3) * 2 : 10));
  assert.equal(stay.result.settings.draftMax, '2');
  assert.ok(!stay.seen.some((x) => /:[57]$/.test(x)));
});

const gguf = { path: 'r.gguf', engine: 'llamacpp' };
test('Revisor: os extras vão inteiros para o servidor; para a memória, só o que o fit-params conta', () => {
  const options = { device: 'CUDA0', extraArgs: '--lora "C:/a b/l.gguf" --slots -ctk q8_0 --temp -1 --swa-full' };
  const server = reviewer.serverArgs(gguf, options, 8081, { cacheK: 'f16', effort: 'high', reasoningBudget: '2000' });
  assert.ok(server.includes('--slots') && server.includes('C:/a b/l.gguf'));
  assert.ok(server.lastIndexOf('q8_0') > server.indexOf('f16'), 'o extra vale sobre o perfil');
  assert.match(server.join(' '), /--reasoning-effort high --reasoning-budget 2000/);
  const memory = reviewer.memoryArgs(options);
  assert.deepEqual(memory.slice(-5), ['--lora', 'C:/a b/l.gguf', '-ctk', 'q8_0', '--swa-full']);
  assert.ok(!memory.some((a) => ['--slots', '--temp', '-1'].includes(a)));
});
test('Revisor: sem extras, os argumentos ficam como antes', () => {
  assert.deepEqual(reviewer.memoryArgs({ device: 'CUDA0', extraArgs: '' }), reviewer.memoryArgs({ device: 'CUDA0' }));
});
test('Revisor: recusa nos extras o que o launcher, o card ou o perfil controlam', () => {
  for (const extraArgs of ['--host 0.0.0.0', '--port 1', '--api-key x', '-np 4', '-c 4096', '-ngl 5', '-ub 512', '--ubatch-size=512', '--moe-cache-mib 1024', '--fit on'])
    assert.throws(() => reviewer.validateOptions({ extraArgs }), /Argumentos extras/, extraArgs);
});
test('Revisor: a estimativa soma o modelo rascunho dos extras', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v0470-'));
  try {
    const draft = path.join(dir, 'd.gguf').replace(/\\/g, '/');
    fs.writeFileSync(draft, Buffer.alloc(3 * MIB));
    const run = async () => ({ stdout: 'CUDA0 1000 100 50\nHost 10 0 5\n' });
    const seen = { total: null, available: 60000, devices: [{ name: 'CUDA0', kind: 'dedicated', total: 24000, free: 1151, budget: 1151 }] };
    const planner = createPlanner({ engineDir: () => dir, run, measure: async () => seen, nvidia: async () => [], listDevices: async () => [] });
    const level = async (extraArgs) => (await planner.reviewer({ ...gguf, size: MIB }, { device: 'CUDA0', extraArgs }, {}, seen)).result.level;
    assert.equal(await level(''), 'tight', 'pede 1150 de 1151 MiB');
    assert.equal(await level(`-md "${draft}"`), 'no', 'com os 3 MiB do rascunho não cabe');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('Revisor na combinação: o arquivo dos extras sai só com o nome e volta com o caminho desta máquina', () => {
  const combo = combos.normalize({ name: 'x', main: { model: { file: 'a.gguf' }, settings: {} }, reviewer: { model: { file: 'a.gguf' }, options: { extraArgs: '--lora C:/meu/l.gguf --slots' } } });
  const text = combos.toFile([combo]);
  assert.ok(!text.includes('C:/meu'));
  const [back] = combos.fromFile(text).combos;
  assert.equal(back.reviewer.options.extraArgs, '--lora l.gguf --slots');
  const found = plan(back, [llama, { path: 'D:/x/l.gguf' }]).steps.find((s) => s.role === 'reviewer');
  assert.equal(found.options.extraArgs, '--lora D:/x/l.gguf --slots');
  assert.deepEqual(plan(back, [llama]).missing, ['l.gguf']);
  assert.equal(combos.localizeCombo(back, () => 'E:/l.gguf').combo.reviewer.options.extraArgs, '--lora E:/l.gguf --slots');
});
