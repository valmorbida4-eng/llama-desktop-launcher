'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { promisify } = require('node:util');
const { createHash } = require('node:crypto');
const installer = createRequire(require.resolve('electron-winstaller'));
const temp = installer('temp');

test('electron-winstaller uses the local directory API and tracks nested files', async () => {
  assert.equal(temp, require('../tools/winstaller-temp'));
  const { createTempDir } = installer('./temp-utils');
  const dir = await createTempDir('si-');
  fs.mkdirSync(path.join(dir, 'out'));
  fs.writeFileSync(path.join(dir, 'out', 'file'), 'test');
  assert.deepEqual(await promisify(temp.cleanup)(), { files: 0, dirs: 1 });
  assert.equal(fs.existsSync(dir), false);
  assert.deepEqual(temp.cleanupSync(), { files: 0, dirs: 0 });
});

test('cleanup ignores untracked and replaced directories', async t => {
  assert.equal(temp.track(false), temp);
  const other = await temp.mkdir('other-');
  t.after(() => fs.rmSync(other, { recursive: true, force: true }));
  assert.equal(temp.cleanupSync(), false);
  await assert.rejects(temp.cleanup(), /not tracking/);
  temp.track();
  for (const prefix of ['../escape', '/abs', '..\\escape', 'C:', '', { dir: other }]) {
    await assert.rejects(temp.mkdir(prefix), TypeError);
  }
  const dir = await promisify(temp.mkdir)('si-');
  fs.renameSync(dir, path.join(other, 'original'));
  fs.mkdirSync(dir);
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal((await temp.cleanup()).dirs, 0);
  assert.ok(fs.existsSync(dir) && fs.existsSync(other));
});

test('failed removal remains tracked for a synchronous retry', async t => {
  const dir = await temp.track().mkdir('si-');
  const mock = t.mock.method(fs.promises, 'rm', async (target, options) => {
    assert.notEqual(target, dir);
    assert.equal(path.basename(target), "payload");
    assert.ok(options.recursive && options.maxRetries > 0 && options.retryDelay > 0);
    throw new Error('busy');
  });
  await assert.rejects(temp.cleanup(), /busy/);
  mock.mock.restore();
  assert.deepEqual(temp.cleanupSync(), { files: 0, dirs: 1 });
  assert.equal(fs.existsSync(dir), false);
});

test('Universal CJS and electron-winstaller can read the same ASAR', async t => {
  const entry = require.resolve('@electron/universal');
  assert.equal(path.basename(path.dirname(entry)), 'cjs');
  const universal = createRequire(entry);
  const { generateAsarIntegrity } = universal('./asar-utils');
  const asar = installer('@electron/asar');
  assert.equal(universal('@electron/asar'), asar);
  const root = await temp.track().mkdir('si-');
  t.after(() => temp.cleanupSync());
  const src = path.join(root, 'src');
  const archive = path.join(root, 'app.asar');
  fs.mkdirSync(src);
  fs.writeFileSync(path.join(src, 'package.json'), '{}');
  await asar.createPackage(src, archive);
  assert.equal(asar.extractFile(archive, 'package.json').toString(), '{}');
  assert.equal(generateAsarIntegrity(archive).hash,
    createHash('sha256').update(asar.getRawHeader(archive).headerString).digest('hex'));
});

test('process exit removes tracked directories', async t => {
  const root = await temp.track().mkdir('si-');
  t.after(() => temp.cleanupSync());
  const record = path.join(root, 'created');
  require('node:child_process').execFileSync(process.execPath, ['-e', `
    require(process.argv[1]).track().mkdir('si-').then(dir => {
      require('node:fs').writeFileSync(process.argv[2], dir);
    });
  `, installer.resolve('temp'), record], { stdio: 'inherit' });
  const dir = fs.readFileSync(record, 'utf8');
  assert.ok(dir);
  assert.equal(fs.existsSync(dir), false);
});

test('concurrent cleanups leave a new occupant at the public path untouched', async t => {
  const dir = await temp.track().mkdir('si-');
  const remove = fs.promises.rm;
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const mock = t.mock.method(fs.promises, 'rm', async (target, options) => {
    assert.notEqual(target, dir);
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(path.dirname(target)).mode & 0o777, 0o700);
    }
    await gate;
    return remove(target, options);
  });
  const first = temp.cleanup();
  try {
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'keep'), 'replacement');
    assert.equal((await temp.cleanup()).dirs, 0);
    assert.equal(temp.cleanupSync().dirs, 0);
  } finally {
    release();
  }
  assert.equal((await first).dirs, 1);
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(fs.readFileSync(path.join(dir, 'keep'), 'utf8'), 'replacement');
});

for (const sync of [true, false]) {
  test('replacement between lstat and rename survives, sync=' + sync, async t => {
    const dir = await temp.track().mkdir('si-');
    const rename = fs.renameSync;
    let moved;
    t.after(() => {
      fs.rmSync(dir + '-saved', { recursive: true, force: true });
      if (moved) fs.rmSync(path.dirname(moved), { recursive: true, force: true });
    });
    t.mock.method(fs, 'renameSync', (from, to) => {
      rename(from, from + '-saved');
      fs.mkdirSync(from);
      fs.writeFileSync(path.join(from, 'keep'), 'replacement');
      rename(from, to);
      moved = to;
    });
    assert.equal((sync ? temp.cleanupSync() : await temp.cleanup()).dirs, 0);
    assert.equal(temp.cleanupSync().dirs, 0);
    assert.equal(fs.readFileSync(path.join(moved, 'keep'), 'utf8'), 'replacement');
  });
}

test('cleanup preserves a replacement link and never follows a nested link', async t => {
  const outside = await temp.track(false).mkdir('outside-');
  const dir = await temp.track().mkdir('si-');
  const nested = await temp.mkdir('si-');
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(outside, 'keep'), 'safe');
  fs.renameSync(dir, path.join(outside, 'saved'));
  fs.symlinkSync(outside, dir, 'junction');
  fs.symlinkSync(outside, path.join(nested, 'link'), 'junction');
  assert.equal((await temp.cleanup()).dirs, 1);
  assert.ok(fs.lstatSync(dir).isSymbolicLink());
  assert.equal(fs.readFileSync(path.join(outside, 'keep'), 'utf8'), 'safe');
});

test('overlapping real cleanups remove each tracked tree exactly once', async () => {
  const dirs = await Promise.all(Array.from({ length: 16 }, () => temp.track().mkdir('si-')));
  for (const dir of dirs) fs.writeFileSync(path.join(dir, 'file'), 'content');
  const counts = await Promise.all([temp.cleanup(), temp.cleanup(), temp.cleanup()]);
  assert.equal(counts.reduce((sum, count) => sum + count.dirs, 0), dirs.length);
  for (const dir of dirs) assert.equal(fs.existsSync(dir), false);
  assert.equal(temp.cleanupSync().dirs, 0);
});
