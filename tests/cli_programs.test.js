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

// ---- Tarefa 4: leitura da saída, erros e lista de modelos ----
function sample(name) {
  const t = fs.readFileSync(path.join(__dirname, 'fixtures', 'cli', `${name}.txt`), 'utf8').replace(/\r\n/g, '\n');
  const m = t.match(/^=== stdout ===\n([\s\S]*?)\n?=== stderr ===\n([\s\S]*?)\n?=== code: (\d+) ===\n?([\s\S]*)$/);
  if (!m) return { stdout: t, stderr: '', code: 0, file: undefined }; // amostra só com stdout (lista de modelos)
  const f = m[4].match(/^=== arquivo [^=]+ ===\n([\s\S]*)$/);
  return { stdout: m[1] ? m[1] + '\n' : '', stderr: m[2], code: Number(m[3]), file: f ? f[1].replace(/\n$/, '') : undefined };
}
function read(id, name, chunk = 0) {
  const s = sample(name), parts = [], r = cli.createReader(id, t => parts.push(t));
  if (chunk) for (let i = 0; i < s.stdout.length; i += chunk) r.push(s.stdout.slice(i, i + chunk)); else r.push(s.stdout);
  return { s, parts, result: r.end(s.file) };
}
const clean = t => String(t).trim().replace(/[\s.!]+$/, '').toLowerCase();

for (const id of ids) test(`reader de ${id} lê a amostra texto`, () => {
  const { result } = read(id, `${id}-texto`);
  assert.equal(clean(result.text), 'ok');
  assert.equal(result.error, undefined);
});
for (const [id, name] of [['claude', 'claude-stream'], ['agy', 'agy-texto'], ['opencode', 'opencode-stream']]) test(`reader de ${id} com stream chama onText em partes`, () => {
  const { parts, result } = read(id, name, 37);
  assert.ok(parts.length >= 1);
  assert.equal(parts.join(''), result.text);
});
test('reader do codex nunca chama onText e lê o stream', () => {
  const { parts, result } = read('codex', 'codex-stream');
  assert.equal(parts.length, 0);
  assert.match(result.text, /^um, dois/);
  assert.deepEqual(result.usage, { prompt: 12716, completion: 54 });
});
for (const id of ['claude', 'codex', 'agy']) test(`reader de ${id} lê o JSON do esquema`, () => {
  assert.ok(read(id, `${id}-esquema`).result.json.q1);
});
test('reader do opencode nunca preenche json', () => assert.equal(read('opencode', 'opencode-texto').result.json, undefined));
test('usage só existe quando o programa informa', () => {
  assert.deepEqual(read('claude', 'claude-texto').result.usage, { prompt: 2 + 1950 + 649, completion: 4 });
  assert.deepEqual(read('opencode', 'opencode-stream').result.usage, { prompt: 540, completion: 82 });
  assert.deepEqual(read('agy', 'agy-texto').result.usage, { prompt: 25663, completion: 362 });
  assert.equal(read('codex', 'codex-texto').result.usage, undefined);
});
test('reader do codex sem arquivo usa a última agent_message; arquivo que não é objeto não vira json', () => {
  const r = cli.createReader('codex', () => {});
  r.push('{"type":"item.completed","item":{"type":"agent_message","text":"a"}}\n{"type":"item.completed","item":{"type":"agent_message","text":"b"}}');
  assert.equal(r.end().text, 'b');
  const q = cli.createReader('codex', () => {});
  assert.equal(q.end('[1]\n').json, undefined);
  assert.equal(q.end('ok\n').text, 'ok');
});
test('createEventReader do OpenCode: eventos soltos, pedaços partidos e erro', () => {
  const parts = [], r = cli.createReader('opencode', t => parts.push(t));
  const l1 = JSON.stringify({ type: 'text', part: { text: 'olá ' } }), l2 = JSON.stringify({ type: 'text', part: { text: 'mundo' } });
  const l3 = JSON.stringify({ type: 'step_finish', part: { tokens: { input: 3, output: 4, reasoning: 1 } } });
  r.push('lixo\n' + l1.slice(0, 10)); r.push(l1.slice(10) + '\n' + l2 + '\n'); r.push(l3);
  const res = r.end();
  assert.deepEqual(parts, ['olá ', 'mundo']);
  assert.equal(res.text, 'olá mundo');
  assert.deepEqual(res.usage, { prompt: 3, completion: 5 });
  const e = cli.createReader('opencode', () => {});
  e.push(JSON.stringify({ type: 'error', error: { type: 'x.y', status: 500, message: 'boom' } }) + '\n');
  assert.match(e.end().error, /x\.y/);
});
test('reader do claude marca erro com is_error', () => {
  const { result } = read('claude', 'claude-sem-login');
  assert.match(result.error, /Not logged in/);
});

const LOGIN = id => `Entre na sua conta no ${cli.programById(id).label} (rode \`${cli.programById(id).loginCommand}\` num terminal).`;
for (const id of ['claude', 'codex', 'opencode']) test(`classifyFailure da amostra ${id}-sem-login dá o texto de login`, () => {
  const { s, result } = read(id, `${id}-sem-login`);
  const f = cli.classifyFailure(id, s.code, s.stderr, result);
  assert.deepEqual(f, { status: 502, message: LOGIN(id) });
});
for (const id of ['opencode', 'agy']) test(`classifyFailure da amostra ${id}-limite dá 429`, () => {
  const { s, result } = read(id, `${id}-limite`);
  assert.deepEqual(cli.classifyFailure(id, s.code, s.stderr, result), { status: 429, message: `O ${cli.programById(id).label} atingiu o limite da sua assinatura. Tente mais tarde.` });
});
test('classifyFailure genérico e com código nulo', () => {
  assert.deepEqual(cli.classifyFailure('codex', 7, 'xx', { text: '' }), { status: 502, message: 'O Codex falhou ao responder (código 7).' });
  assert.equal(cli.classifyFailure('agy', null, '', { text: '' }).message, 'O Antigravity falhou ao responder (código ?).');
  assert.equal(cli.classifyFailure('opencode', 1, '', read('opencode', 'opencode-erro-provedor').result).status, 502);
});
test('classifyFailure nunca devolve texto do stderr', () => {
  for (const id of ids) {
    const f = cli.classifyFailure(id, 1, 'conta x@y.com token sk-abc', { text: '' });
    assert.ok(!f.message.includes('@') && !f.message.includes('sk-'), id);
  }
});

test('modelListCall: argumentos, stdin e done', () => {
  const c = cli.modelListCall('claude');
  assert.ok(c.args.includes('--safe-mode') && c.args.includes('--input-format'));
  assert.equal(JSON.parse(c.stdin).request.subtype, 'initialize');
  assert.equal(c.done('{"type":"system"}\n'), false);
  assert.equal(c.done('{"type":"system"}\n{"type":"control_response"}\n'), true);
  const x = cli.modelListCall('codex');
  assert.deepEqual(x.args.slice(0, 3), ['app-server', '--stdio', '--disable']);
  const lines = x.stdin.trim().split('\n').map(l => JSON.parse(l));
  assert.deepEqual(lines.map(l => l.method), ['initialize', 'initialized', 'model/list']);
  assert.deepEqual(lines[2].params, { limit: 100, includeHidden: false });
  assert.equal(x.done('{"id":1,"result":{}}\n'), false);
  assert.equal(x.done('{"id":1,"result":{}}\n{"id":2,"result":{"data":[]}}\n'), true);
  assert.deepEqual(cli.modelListCall('opencode'), { args: ['models', '--standalone'], stdin: '' });
  assert.deepEqual(cli.modelListCall('agy'), { args: ['models'], stdin: '' });
});
for (const id of ids) test(`parseModelList da amostra ${id}-lista-modelos`, () => {
  const names = cli.parseModelList(id, sample(`${id}-lista-modelos`).stdout);
  assert.ok(names.length >= 1, id);
  assert.ok(names.every(n => !n.startsWith('-')));
  assert.equal(new Set(names).size, names.length);
});
test('parseModelList filtra, deduplica e limita', () => {
  assert.deepEqual(cli.parseModelList('opencode', 'a/b\na/b\n-x\nruim nome\n\nc/d\n'), ['a/b', 'c/d']);
  assert.deepEqual(cli.parseModelList('agy', 'm1\tM um\n--bad\tx\nm1\tdup\n'), ['m1']);
  const many = Array.from({ length: 2500 }, (_, i) => `p/m${i}`).join('\n');
  assert.equal(cli.parseModelList('opencode', many).length, 2000);
  const codex = '{"id":2,"result":{"data":[{"model":"a"},{"model":"h","hidden":true},{"model":"b"}]}}\n';
  assert.deepEqual(cli.parseModelList('codex', codex), ['a', 'b']);
  assert.deepEqual(cli.parseModelList('claude', 'nada'), []);
});

test('supported: só o Antigravity fica de fora e tem texto fixo de recusa', () => {
  assert.deepEqual(cli.PROGRAMS.map(p => p.supported), [true, true, true, false]);
  assert.equal(cli.unsupportedReason('claude'), null);
  assert.equal(cli.unsupportedReason('agy'), 'O Antigravity ainda não é suportado pela origem CLI: não foi possível confirmar que as ferramentas ficam desligadas.');
});

test('programEnv também remove token, endereço base e nuvem do Claude/OpenAI', () => {
  const names = ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'OPENAI_BASE_URL'];
  const lin = cli.programEnv('claude', { ...Object.fromEntries(names.map(n => [n, '1'])), KEEP: 'k' }, 'linux');
  assert.deepEqual(Object.keys(lin), ['KEEP']);
  const win = cli.programEnv('claude', { Anthropic_Base_Url: 'u', claude_code_use_vertex: '1', Openai_Base_Url: 'o', KEEP: 'k' }, 'win32');
  assert.deepEqual(Object.keys(win), ['KEEP']);
});
