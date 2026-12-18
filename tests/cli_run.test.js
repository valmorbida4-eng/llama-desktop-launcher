'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { CliFailure, runCli, checkIsolation, listCliModels, cleanupLeftovers, sweepOldTempDirs } = require('../build/app/cli_run');

const FAKE = path.join(__dirname, 'fixtures', 'cli', 'fake-cli.js');
const resolved = { command: process.execPath, prefixArgs: [FAKE] };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmpRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'llama-test-'));
const leftover = root => fs.readdirSync(root).filter(n => n.startsWith('llama-cli-'));
const base = (extra = {}) => ({ program: 'claude', resolved, model: '', prompt: 'oi', stream: false, signal: new AbortController().signal, ...extra });
const withEnv = (mode, more = {}) => ({ ...process.env, FAKE_MODE: mode, ...more });
// spawnFn que ignora o comando pedido e roda o fake com o ambiente indicado.
const viaFake = (env, counter) => (cmd, args, opts) => { if (counter) counter.n++; return spawn(process.execPath, [FAKE, ...args], { ...opts, env: { ...opts.env, ...env } }); };
async function until(fn, ms = 3000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(50); } return fn(); }
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const pidFile = () => path.join(tmpRoot(), 'pid');

test('devolve o texto e apaga a pasta temporária', async () => {
  const root = tmpRoot();
  const r = await runCli(base({ prompt: 'olá', tmpRoot: root }));
  assert.equal(r.text, 'olá');
  assert.deepEqual(leftover(root), []);
});

test('acentos e emoji voltam iguais', async () => {
  const r = await runCli(base({ prompt: 'ação 🚀' }));
  assert.ok(r.text.includes('ação 🚀'));
});

test('conversa de 2 MiB não trava', async () => {
  const prompt = 'a'.repeat(2 * 1024 * 1024);
  const t0 = Date.now();
  const r = await runCli(base({ prompt }));
  assert.equal(r.text.length, prompt.length);
  assert.ok(Date.now() - t0 < 10000);
});

test('código 0 sem texto vira 502 "falhou ao responder (código 0)"', async () => {
  await assert.rejects(runCli(base({ env: withEnv('vazio') })), e => e instanceof CliFailure && e.status === 502 && /falhou ao responder \(código 0\)/.test(e.message));
});

test('stderr de 10 MiB não trava e não vaza', async () => {
  const r = await runCli(base({ env: withEnv('stderr-grande') }));
  assert.equal(r.text, 'ok');
});

test('saída acima de 4 MiB vira 502 com o texto fixo e mata o processo', async () => {
  const pf = pidFile();
  await assert.rejects(runCli(base({ env: withEnv('saida-grande', { FAKE_PIDFILE: pf }) })),
    e => e instanceof CliFailure && e.status === 502 && e.message === 'A resposta do Claude Code passou de 4 MiB.');
  const pid = Number(fs.readFileSync(pf, 'utf8'));
  assert.ok(await until(() => !alive(pid)), 'processo ainda vivo');
});

test('abort mata a árvore de processos', async () => {
  const pf = pidFile(), ac = new AbortController(), root = tmpRoot();
  const p = runCli(base({ env: withEnv('dorme', { FAKE_PIDFILE: pf }), signal: ac.signal, tmpRoot: root }));
  const rejected = assert.rejects(p, e => e.name === 'AbortError');
  assert.ok(await until(() => fs.existsSync(pf), 5000), 'filho não subiu');
  ac.abort();
  await rejected;
  const pid = Number(fs.readFileSync(pf, 'utf8'));
  assert.ok(await until(() => !alive(pid)), 'neto ainda vivo');
  assert.deepEqual(leftover(root), []);
});

test('programa inexistente vira 502 "não foi encontrado"', async () => {
  const command = path.join(os.tmpdir(), 'nao-existe-' + Date.now(), 'x.exe');
  await assert.rejects(runCli(base({ resolved: { command, prefixArgs: [] } })),
    e => e instanceof CliFailure && e.status === 502 && e.message === 'O Claude Code não foi encontrado nesta máquina.');
});

test('variáveis de chave não chegam ao programa', async () => {
  const r = await runCli(base({ env: withEnv('env', { OPENAI_API_KEY: 'x', ANTHROPIC_API_KEY: 'x', GEMINI_API_KEY: 'x' }) }));
  assert.ok(r.text.includes('FAKE_MODE'));
  assert.ok(!/OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY/i.test(r.text));
});

test('agy que termina e deixa um filho: devolve o texto e mata a árvore', async () => {
  const pf = pidFile();
  const r = await runCli(base({ program: 'agy', env: withEnv('agy-resultado', { FAKE_PIDFILE: pf }) }));
  assert.equal(r.text.trim(), 'ok');
  assert.ok(await until(() => fs.existsSync(pf), 3000));
  const pid = Number(fs.readFileSync(pf, 'utf8'));
  assert.ok(await until(() => !alive(pid)), 'neto ainda vivo');
});

test('agy: o líder sai com o resultado e o neto segura o stdout; devolve o texto e mata o grupo', { skip: process.platform === 'win32' && 'no Windows o taskkill /T não alcança o neto depois que o líder saiu' }, async () => {
  const pf = pidFile();
  const r = await runCli(base({ program: 'agy', env: withEnv('agy-lider-sai', { FAKE_PIDFILE: pf }) }));
  assert.equal(r.text.trim(), 'ok');
  const pid = Number(fs.readFileSync(pf, 'utf8'));
  assert.ok(await until(() => !alive(pid)), 'neto ainda vivo');
});

test('abort antes de começar rejeita sem criar pasta', async () => {
  const root = tmpRoot(), ac = new AbortController(); ac.abort();
  await assert.rejects(runCli(base({ signal: ac.signal, tmpRoot: root })), e => e.name === 'AbortError');
  assert.deepEqual(leftover(root), []);
});

test('cleanupLeftovers existe e não falha', () => { cleanupLeftovers(); });

test('checkIsolation recusa ajuda sem as flags e guarda o resultado', async () => {
  const counter = { n: 0 }, spawnFn = viaFake({ FAKE_MODE: 'ajuda-sem-flags' }, counter), statFn = () => ({ mtimeMs: 111 });
  const msg = 'Esta versão do Claude Code não permite desligar as ferramentas; atualize o programa.';
  await assert.rejects(checkIsolation('claude', resolved, { spawnFn, statFn }), e => e.message === msg);
  await assert.rejects(checkIsolation('claude', resolved, { spawnFn, statFn }), e => e.message === msg);
  assert.equal(counter.n, 1);
});

test('checkIsolation aceita a ajuda real e guarda o resultado', async () => {
  const counter = { n: 0 }, spawnFn = viaFake({ FAKE_MODE: 'ajuda-ok' }, counter), statFn = () => ({ mtimeMs: 222 });
  await checkIsolation('claude', resolved, { spawnFn, statFn });
  await checkIsolation('claude', resolved, { spawnFn, statFn });
  assert.equal(counter.n, 1);
});

test('checkIsolation: trocar só o script (prefixArgs[0]) refaz a conferência', async () => {
  const counter = { n: 0 }, spawnFn = viaFake({ FAKE_MODE: 'ajuda-sem-flags' }, counter);
  let scriptMtime = 5;
  const statFn = f => ({ mtimeMs: f === FAKE ? scriptMtime : 444 });
  await assert.rejects(checkIsolation('codex', resolved, { spawnFn, statFn }), /não permite desligar/);
  await assert.rejects(checkIsolation('codex', resolved, { spawnFn, statFn }), /não permite desligar/);
  assert.equal(counter.n, 1);
  scriptMtime = 6;
  await assert.rejects(checkIsolation('codex', resolved, { spawnFn, statFn }), /não permite desligar/);
  assert.equal(counter.n, 2);
});

test('checkIsolation: falha da própria ajuda não é guardada', async () => {
  const counter = { n: 0 }, statFn = () => ({ mtimeMs: 333 });
  const bad = viaFake({ FAKE_MODE: 'ajuda-falha' }, counter);
  await assert.rejects(checkIsolation('claude', resolved, { spawnFn: bad, statFn }), /não permite desligar as ferramentas/);
  await checkIsolation('claude', resolved, { spawnFn: viaFake({ FAKE_MODE: 'ajuda-ok' }, counter), statFn });
  assert.equal(counter.n, 2);
});

test('checkIsolation: executável inexistente vira "não encontrado"', async () => {
  const command = path.join(os.tmpdir(), 'nao-existe-' + Date.now(), 'x.exe');
  await assert.rejects(checkIsolation('codex', { command, prefixArgs: [] }), e => e.message === 'O Codex não foi encontrado nesta máquina.');
});

test('listCliModels: lê a saída do programa que termina sozinho', async () => {
  const r = await listCliModels('opencode', resolved, { spawnFn: viaFake({ FAKE_MODE: 'fixture', FAKE_FIXTURE: 'opencode-lista-modelos.txt' }) });
  assert.ok(r.includes('anthropic/claude-haiku-4-5'));
});

test('listCliModels: com done, responde e encerra o programa que fica vivo', async () => {
  const t0 = Date.now();
  const r = await listCliModels('claude', resolved, { spawnFn: viaFake({ FAKE_MODE: 'fixture', FAKE_FIXTURE: 'claude-lista-modelos.txt', FAKE_STAY: '1' }) });
  assert.ok(r.length > 0);
  assert.ok(Date.now() - t0 < 10000);
});

test('listCliModels: prazo, lista vazia e programa ausente viram o texto fixo', async () => {
  const msg = 'Não foi possível listar os modelos do OpenCode; digite o nome.';
  const pf = pidFile();
  await assert.rejects(listCliModels('opencode', resolved, { timeoutMs: 400, spawnFn: viaFake({ FAKE_MODE: 'dorme', FAKE_PIDFILE: pf }) }), e => e.message === msg);
  await assert.rejects(listCliModels('opencode', resolved, { spawnFn: viaFake({ FAKE_MODE: 'vazio' }) }), e => e.message === msg);
  const command = path.join(os.tmpdir(), 'nao-existe-' + Date.now(), 'x.exe');
  await assert.rejects(listCliModels('opencode', { command, prefixArgs: [] }), e => e.message === msg);
});

test('erro do programa com código 0 vira falha, não resposta', async () => {
  const env = { FAKE_MODE: 'fixture', FAKE_FIXTURE: 'claude-erro-codigo0.txt' };
  await assert.rejects(runCli(base({ spawnFn: viaFake(env) })), e => e instanceof CliFailure && e.status === 429 && !e.message.includes('Usage limit reached'));
});

test('OpenCode: apaga a sessão pelo id dos eventos depois do pedido', async () => {
  const calls = [];
  const spawnFn = (cmd, args, opts) => {
    calls.push({ cmd, args, cwd: opts.cwd });
    return spawn(process.execPath, [FAKE, ...args], { ...opts, env: { ...opts.env, FAKE_MODE: 'fixture', FAKE_FIXTURE: 'opencode-sessao.txt' } });
  };
  const r = await runCli(base({ program: 'opencode', model: 'p/m', spawnFn }));
  assert.equal(r.text, 'ola');
  assert.ok(await until(() => calls.length === 2));
  assert.deepEqual(calls[1].args.slice(-3), ['session', 'delete', 'ses_abc123']);
  assert.equal(calls[1].cwd, os.tmpdir());
});

test('OpenCode: apaga a sessão também quando o pedido falha', async () => {
  const calls = [];
  const spawnFn = (cmd, args, opts) => {
    calls.push(args);
    return spawn(process.execPath, [FAKE, ...args], { ...opts, env: { ...opts.env, FAKE_MODE: 'fixture', FAKE_FIXTURE: 'opencode-sessao-vazia.txt' } });
  };
  await assert.rejects(runCli(base({ program: 'opencode', model: 'p/m', spawnFn })), CliFailure);
  assert.ok(await until(() => calls.length === 2));
  assert.equal(calls[1][calls[1].length - 1], 'ses_abc123');
});

test('sweepOldTempDirs apaga só llama-cli-* com mais de 1 h', () => {
  const root = tmpRoot(), now = Date.now();
  const mk = (n, ageMs) => { const d = path.join(root, n); fs.mkdirSync(d); const t = (now - ageMs) / 1000; fs.utimesSync(d, t, t); return d; };
  const velha = mk('llama-cli-velha', 2 * 3600000), nova = mk('llama-cli-nova', 60000), outra = mk('outra-velha', 2 * 3600000);
  sweepOldTempDirs(root, 3600000, now);
  assert.equal(fs.existsSync(velha), false);
  assert.equal(fs.existsSync(nova), true);
  assert.equal(fs.existsSync(outra), true);
  assert.doesNotThrow(() => sweepOldTempDirs(path.join(root, 'nao-existe')));
});
