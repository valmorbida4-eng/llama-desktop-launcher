'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cli = require('../build/app/cli_programs');

const ids = ['claude', 'codex', 'opencode', 'agy'];
const help = id => fs.readFileSync(path.join(__dirname, 'fixtures', 'cli', `${id}-ajuda.txt`), 'utf8');

test('PROGRAMS tem os quatro rótulos fixos', () => {
  assert.deepEqual(cli.PROGRAMS.map(p => p.label), ['Claude Code', 'Codex', 'OpenCode', 'Antigravity']);
  assert.deepEqual([...cli.PROGRAM_IDS], ids);
  assert.deepEqual(cli.PROGRAMS.map(p => p.loginCommand), ['claude auth login', 'codex login', 'opencode auth login', 'agy login']);
  assert.equal(cli.programById('codex').label, 'Codex');
});

test('programById recusa desconhecido', () => {
  assert.throws(() => cli.programById('gemini'), /Programa desconhecido: gemini\./);
});

test('resolveProgram ignora PATH relativo e "."', () => {
  const only = f => f === './opencode' || f === 'opencode';
  assert.equal(cli.resolveProgram('opencode', { PATH: '.::bin:./x' }, 'linux', only), null);
  assert.equal(cli.resolveProgram('opencode', { PATH: '.;;bin' }, 'win32', () => false), null);
});

test('resolveProgram acha o opencode.exe que o .cmd do npm chama', () => {
  const want = path.win32.join('C://npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe');
  assert.deepEqual(cli.resolveProgram('opencode', { PATH: 'C://x;C://npm' }, 'win32', f => f === want), { command: want, prefixArgs: [] });
  assert.equal(cli.resolveProgram('opencode', { PATH: '' }, 'win32', () => false), null);
});

test('resolveProgram do opencode no Linux: PATH e ~/.opencode/bin', () => {
  assert.equal(cli.resolveProgram('opencode', { PATH: '/a:/b' }, 'linux', f => f === '/b/opencode').command, '/b/opencode');
  assert.equal(cli.resolveProgram('opencode', { PATH: '/a', HOME: '/h' }, 'linux', f => f === '/h/.opencode/bin/opencode').command, '/h/.opencode/bin/opencode');
});

test('resolveProgram do claude e do agy no Windows e no Linux', () => {
  const direct = path.win32.join('C:\\bin', 'claude.exe');
  assert.equal(cli.resolveProgram('claude', { PATH: 'C:\\bin' }, 'win32', f => f === direct).command, direct);
  const npm = path.win32.join('C:\\npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
  assert.equal(cli.resolveProgram('claude', { Path: 'C:\\npm' }, 'win32', f => f === npm).command, npm);
  const native = path.win32.join('C:\\Users\\u', '.local', 'bin', 'claude.exe');
  assert.equal(cli.resolveProgram('claude', { PATH: '', USERPROFILE: 'C:\\Users\\u' }, 'win32', f => f === native).command, native);
  const agy = path.win32.join('C:\\L', 'agy', 'bin', 'agy.exe');
  assert.equal(cli.resolveProgram('agy', { PATH: '', LOCALAPPDATA: 'C:\\L' }, 'win32', f => f === agy).command, agy);
  assert.equal(cli.resolveProgram('agy', { PATH: '/x', HOME: '/h' }, 'linux', f => f === '/h/.local/bin/agy').command, '/h/.local/bin/agy');
  assert.equal(cli.resolveProgram('claude', { PATH: '/x:/y' }, 'darwin', f => f === '/y/claude').command, '/y/claude');
  assert.equal(cli.resolveProgram('claude', { PATH: '/x' }, 'linux', () => false), null);
});

test('resolveProgram do codex no Windows devolve node + codex.js', () => {
  const js = path.win32.join('C:\\npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
  const node = path.win32.join('C:\\node', 'node.exe');
  const r = cli.resolveProgram('codex', { PATH: 'C:\\node;C:\\npm' }, 'win32', f => f === js || f === node);
  assert.deepEqual(r, { command: node, prefixArgs: [js] });
  const r2 = cli.resolveProgram('codex', { PATH: 'C:\\npm' }, 'win32', f => f === js || f === path.win32.join('C:\\npm', 'node.exe'));
  assert.deepEqual(r2, { command: path.win32.join('C:\\npm', 'node.exe'), prefixArgs: [js] });
  assert.equal(cli.resolveProgram('codex', { PATH: 'C:\\npm' }, 'win32', f => f === js), null);
  assert.deepEqual(cli.resolveProgram('codex', { PATH: '/a' }, 'linux', f => f === '/a/codex'), { command: '/a/codex', prefixArgs: [] });
});

test('programEnv remove as cinco chaves, inclusive com outra caixa no Windows', () => {
  const e = cli.programEnv('claude', { Openai_Api_Key: 'x', PATH: 'p', ANTHROPIC_API_KEY: 'a', Codex_Api_Key: 'c', GEMINI_API_KEY: 'g', google_api_key: 'k', HOME: 'h', V: undefined }, 'win32');
  assert.deepEqual(e, { PATH: 'p', HOME: 'h' });
  const l = cli.programEnv('claude', { Openai_Api_Key: 'x', OPENAI_API_KEY: 'y' }, 'linux');
  assert.deepEqual(l, { Openai_Api_Key: 'x' });
});

test('programEnv do opencode nega permissões e não mexe em XDG', () => {
  const e = cli.programEnv('opencode', { XDG_DATA_HOME: '/d', PATH: 'p' }, 'linux');
  assert.equal(JSON.parse(e.OPENCODE_PERMISSION)['*'], 'deny');
  for (const k of ['OPENCODE_DISABLE_PROJECT_CONFIG', 'OPENCODE_DISABLE_CLAUDE_CODE', 'OPENCODE_DISABLE_EXTERNAL_SKILLS', 'OPENCODE_DISABLE_DEFAULT_PLUGINS']) assert.equal(e[k], '1');
  assert.deepEqual(JSON.parse(e.OPENCODE_CONFIG_CONTENT), { permission: { '*': 'deny' }, mcp: {}, plugin: [] });
  assert.equal(e.XDG_DATA_HOME, '/d');
  assert.equal(cli.programEnv('codex', {}, 'linux').OPENCODE_PERMISSION, undefined);
});

test('invocation nunca põe o texto nos argumentos', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } } };
  for (const id of ids) for (const stream of [false, true]) for (const s of [undefined, schema]) {
    const inv = cli.invocation(id, { model: 'a/b', prompt: 'PROMPT-ÚNICO', schema: s, stream });
    const tag = `${id} stream=${stream} schema=${!!s}`;
    assert.ok(!inv.args.some(a => a.includes('PROMPT-ÚNICO')), tag);
    assert.ok(!Object.values(inv.files).some(v => v.includes('PROMPT-ÚNICO')), tag);
    assert.ok(inv.stdin.includes('PROMPT-ÚNICO'), tag);
  }
  assert.equal(cli.invocation('claude', { model: '', prompt: 'oi', stream: false }).stdin, 'oi');
  assert.equal(cli.invocation('agy', { model: '', prompt: 'a"b', stream: false }).stdin, '{"event":"user","message":{"content":"a\\"b"}}\n');
});

test('invocation põe o modelo num argumento só, logo depois de --model', () => {
  for (const id of ids) {
    const inv = cli.invocation(id, { model: 'a/b:c', prompt: 'x', stream: false });
    assert.equal(inv.args[inv.args.indexOf('--model') + 1], 'a/b:c', id);
    assert.equal(inv.args.filter(a => a === 'a/b:c').length, 1);
  }
  for (const id of ['claude', 'codex', 'agy']) assert.ok(!cli.invocation(id, { model: '', prompt: 'x', stream: false }).args.includes('--model'), id);
  assert.throws(() => cli.invocation('opencode', { model: '', prompt: 'x', stream: false }), /No OpenCode, escreva o modelo como provedor\/modelo\./);
  assert.equal(cli.invocation('codex', { model: 'm', prompt: 'x', stream: false }).args.at(-1), '-');
});

test('invocation: argumentos por programa e stream', () => {
  const c = cli.invocation('claude', { model: '', prompt: 'x', stream: false }).args;
  assert.deepEqual(c.slice(c.indexOf('--tools'), c.indexOf('--tools') + 2), ['--tools', '']);
  assert.equal(c[c.indexOf('--mcp-config') + 1], '{"mcpServers":{}}');
  assert.equal(c[c.indexOf('--setting-sources') + 1], '');
  assert.deepEqual(c.slice(-2), ['--output-format', 'json']);
  const s = cli.invocation('claude', { model: '', prompt: 'x', stream: true }).args;
  assert.deepEqual(s.slice(-4), ['--output-format', 'stream-json', '--verbose', '--include-partial-messages']);
  const o = cli.invocation('opencode', { model: 'p/m', prompt: 'x', stream: true });
  assert.deepEqual(o.args, ['run', '--standalone', '--archived', '--format', 'json', '--model', 'p/m']);
  assert.deepEqual(o.files, {});
  const a = cli.invocation('agy', { model: '', prompt: 'x', stream: false }).args;
  assert.equal(JSON.parse(a[a.indexOf('--settings') + 1]).toolPermission, 'strict');
  assert.ok(a.includes('--sandbox') && a.includes('--disable-slash-commands'));
  const x = cli.invocation('codex', { model: '', prompt: 'x', stream: true });
  assert.equal(x.args.filter(v => v === '--disable').length, 10);
  assert.deepEqual(x.args.slice(-4), ['--json', '-o', 'out.txt', '-']);
  assert.equal(x.outFile, 'out.txt');
  assert.ok(x.args.includes('approval_policy="never"'));
});

test('invocation com schema grava o esquema em arquivo (codex) ou passa como argumento JSON (claude/agy)', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } } };
  const c = cli.invocation('claude', { model: '', prompt: 'x', schema, stream: true });
  assert.equal(c.args[c.args.indexOf('--json-schema') + 1], JSON.stringify(schema));
  assert.deepEqual(c.args.slice(c.args.indexOf('--output-format'), c.args.indexOf('--output-format') + 2), ['--output-format', 'json']);
  assert.ok(!c.args.includes('--include-partial-messages'));
  const a = cli.invocation('agy', { model: '', prompt: 'x', schema, stream: false });
  assert.equal(a.args[a.args.indexOf('--json-schema') + 1], JSON.stringify(schema));
  const x = cli.invocation('codex', { model: 'm', prompt: 'x', schema, stream: false });
  assert.deepEqual(x.files, { 'schema.json': JSON.stringify(schema) });
  assert.equal(x.args[x.args.indexOf('--output-schema') + 1], 'schema.json');
  assert.equal(x.args.at(-1), '-');
  assert.deepEqual(cli.invocation('codex', { model: '', prompt: 'x', stream: false }).files, {});
  assert.equal(cli.invocation('claude', { model: '', prompt: 'x', stream: false }).outFile, undefined);
});

test('requiredFlags: comando de ajuda por programa', () => {
  assert.deepEqual(cli.requiredFlags('claude').helpArgs, ['--help']);
  assert.deepEqual(cli.requiredFlags('codex').helpArgs, ['exec', '--help']);
  assert.deepEqual(cli.requiredFlags('opencode').helpArgs, ['run', '--help']);
  assert.deepEqual(cli.requiredFlags('agy').helpArgs, ['--help']);
});

test('missingIsolation acusa as flags ausentes', () => {
  const h = help('claude').replace(/--strict-mcp-config/g, '');
  assert.ok(cli.missingIsolation('claude', h).includes('--strict-mcp-config'));
  assert.deepEqual(cli.missingIsolation('claude', h), ['--strict-mcp-config']);
  for (const id of ids) assert.deepEqual(cli.missingIsolation(id, help(id)), [], id);
});
