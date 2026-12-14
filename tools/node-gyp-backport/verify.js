'use strict';

// Standalone offline fixture. Never patch the installed package.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { Readable } = require('node:stream');
const { createRequire } = require('node:module');
const { test } = require('node:test');

function checkPath(file) {
  let current = path.parse(file).root;
  for (const part of file.slice(current.length).split(path.sep)) {
    current = path.join(current, part);
    assert.ok(!fs.lstatSync(current).isSymbolicLink(), 'symlink: ' + current);
  }
}

function checkPackage(dir, name, version) {
  const manifest = path.join(dir, 'package.json');
  checkPath(manifest);
  assert.ok(fs.lstatSync(manifest).isFile());
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
  return pkg;
}

// Hash sorted paths, entry types and file contents before loading any package.
function copyTree(source, dest, hash, relative = '') {
  const stat = fs.lstatSync(source);
  assert.ok(!stat.isSymbolicLink(), 'symlink: ' + source);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { mode: 0o700 });
    hash.update(JSON.stringify(['dir', relative]));
    for (const name of fs.readdirSync(source).sort()) {
      if (!relative && (name === '.bin' || name === 'tar')) continue;
      copyTree(path.join(source, name), path.join(dest, name), hash, path.join(relative, name));
    }
    return;
  }
  assert.ok(stat.isFile(), source);
  const bytes = fs.readFileSync(source);
  hash.update(JSON.stringify([relative, createHash('sha256').update(bytes).digest('hex')]));
  fs.writeFileSync(dest, bytes, { flag: 'wx', mode: 0o600 });
}

async function verify(t, launcher) {
  assert.equal(process.platform, 'linux');
  assert.equal(process.version, 'v22.12.0');
  const input = path.resolve(launcher);
  // Accept npm's standard launcher layout without dereferencing the launcher.
  const cli = path.basename(input) === 'npm'
    ? path.resolve(path.dirname(input), '../lib/node_modules/npm/bin/npm-cli.js')
    : input;
  if (cli !== input) {
    checkPath(path.dirname(input));
    assert.equal(fs.readlinkSync(input), '../lib/node_modules/npm/bin/npm-cli.js');
  }
  const npm = path.dirname(path.dirname(cli));
  assert.equal(cli, path.join(npm, 'bin/npm-cli.js'));
  checkPath(cli);
  assert.ok(fs.lstatSync(cli).isFile());
  checkPackage(npm, 'npm', '11.21.3');
  const source = path.join(npm, 'node_modules');
  checkPackage(path.join(source, 'node-gyp'), 'node-gyp', '12.4.0');
  const projectTar = path.resolve(__dirname, '../../node_modules/tar');
  checkPackage(projectTar, 'tar', '8.1.8');
  const adapter = path.join(__dirname, 'extract-stream.js');
  checkPath(adapter);
  assert.ok(fs.lstatSync(adapter).isFile());
  assert.equal((__dirname + path.sep).startsWith(source + path.sep), false);

  const root = fs.mkdtempSync(path.join(__dirname, '.fixture-'));
  const owner = fs.lstatSync(root, { bigint: true });
  assert.ok(owner.isDirectory());
  const previous = process.env.TMPDIR;
  t.after(() => {
    if (previous === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previous;
    checkPath(root);
    const current = fs.lstatSync(root, { bigint: true });
    assert.ok(current.isDirectory() && current.dev === owner.dev && current.ino === owner.ino &&
      current.birthtimeNs === owner.birthtimeNs, 'fixture replaced');
    fs.rmSync(root, { recursive: true });
  });
  process.env.TMPDIR = root;
  assert.equal(require('node:os').tmpdir(), root);
  const modules = path.join(root, 'node_modules');
  const hash = createHash('sha256');
  copyTree(source, modules, hash);
  copyTree(projectTar, path.join(modules, 'tar'), hash, 'tar');
  // Local baseline documented in tools/README.md, not a publisher signature.
  assert.equal(hash.digest('hex'), 'd2ed6bc5fa762458cdd648bcd1b279ceb5c1b9ae15d772c071e125e9b767f1b5', 'unexpected dependency tree');
  const lib = path.join(modules, 'node-gyp', 'lib');
  const file = path.join(lib, 'install.js');
  const local = createRequire(file);
  const pkg = checkPackage(path.dirname(lib), 'node-gyp', '12.4.0');
  assert.equal(local.resolve('tar/package.json'), path.join(modules, 'tar/package.json'));
  assert.ok(local.resolve('tar').startsWith(path.join(modules, 'tar') + path.sep));
  const original = fs.readFileSync(file, 'utf8');
  assert.equal(createHash('sha256').update(original).digest('hex'),
    'f0a0017fec48692a8eb8922b6eaff8d12f4a4eb1af4e42f23efa3e8797dff2c3');
  for (const name of Object.keys(pkg.dependencies)) {
    if (name !== 'tar') assert.ok(local.resolve(name).startsWith(modules + path.sep), name);
  }
  const stage = '              tar.extract({\n                strip: 1,';
  assert.equal(original.split(stage).length, 2);
  const tar = local('tar');
  fs.copyFileSync(adapter, path.join(lib, 'extract-stream.js'), fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(file, original.replace(stage,
    "              source => require('./extract-stream')(source, {\n                strip: 1,"));

  fs.mkdirSync(path.join(root, 'headers'));
  fs.writeFileSync(path.join(root, 'headers/node.h'), 'header');
  fs.writeFileSync(path.join(root, 'headers/skip.txt'), 'skip');
  const archive = path.join(root, 'headers.tar.gz');
  await tar.create({ cwd: root, file: archive, gzip: true }, ['headers']);
  const bytes = Buffer.concat([fs.readFileSync(archive), Buffer.alloc(1024 * 1024)]);
  const digest = createHash('sha256').update(bytes).digest('hex');
  let mode;
  let filename;
  let rollbacks = 0;
  // Replace only transport before loading install.js. Keep ShaSum and rollback.
  local('./download').download = async (_, url) => {
    if (url.endsWith('SHASUMS256.txt')) {
      return { status: 200, text: async () => (mode === 'bad' ? '0'.repeat(64) : digest) + '  ' + filename };
    }
    filename = path.basename(url);
    async function* response() {
      for (let i = 0; i < bytes.length; i += 16384) yield bytes.subarray(i, i + 16384);
      if (mode === 'broken') throw new Error('interrupted');
    }
    return { status: 200, body: Readable.from(response()) };
  };
  const install = local('./install');
  const run = scenario => {
    mode = scenario;
    return install({
      opts: {}, devDir: path.join(root, mode), package: pkg,
      commands: { remove: async () => { rollbacks++; } },
    }, ['22.12.0']);
  };
  await run('ok');
  assert.equal(fs.readFileSync(path.join(root, 'ok/22.12.0/node.h'), 'utf8'), 'header');
  assert.ok(!fs.existsSync(path.join(root, 'ok/22.12.0/skip.txt')));
  await assert.rejects(run('bad'), /local checksum .* not match remote/);
  assert.equal(rollbacks, 1);
  await assert.rejects(run('broken'), /interrupted/);
  assert.equal(rollbacks, 2);
}

if (require.main === module) {
  test('node-gyp 12.4.0 download pipeline with tar 8', t => verify(t, process.argv[2]));
}
module.exports = verify;
