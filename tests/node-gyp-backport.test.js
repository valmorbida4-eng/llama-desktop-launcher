'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('offline verifier rejects linked sources and unapproved packages', {
  skip: process.platform !== 'linux' || process.version !== 'v22.12.0',
}, async t => {
  const root = fs.mkdtempSync(path.join(__dirname, '.verify-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const dir = path.join(root, 'tools/node-gyp-backport');
  const cli = path.join(root, 'npm/bin/npm-cli.js');
  const lib = path.join(root, 'npm/node_modules/node-gyp/lib');
  const target = path.join(root, 'sentinel');
  for (const folder of [dir, path.dirname(cli), lib, path.join(root, 'node_modules/tar')]) {
    fs.mkdirSync(folder, { recursive: true });
  }
  const scripts = ['extract-stream.js', 'verify.js'];
  for (const name of scripts) {
    fs.copyFileSync(path.join(__dirname, '../tools/node-gyp-backport', name), path.join(dir, name));
  }
  fs.writeFileSync(cli, '');
  fs.writeFileSync(target, 'intact');
  function manifest(folder, name, version) {
    fs.writeFileSync(path.join(root, folder, 'package.json'), JSON.stringify({ name, version }));
  }
  const verify = require(path.join(dir, 'verify.js'));
  async function reject(reason) {
    const previous = process.env.TMPDIR;
    const hooks = [];
    try {
      await assert.rejects(verify({ after: fn => hooks.push(fn) }, cli), reason);
    } finally {
      for (const cleanup of hooks) cleanup();
    }
    assert.equal(process.env.TMPDIR, previous);
    assert.equal(fs.readFileSync(target, 'utf8'), 'intact');
    assert.deepEqual(fs.readdirSync(dir).sort(), scripts);
  }
  manifest('npm', 'npm', '11.21.2');
  await reject(/11\.21\.3/);
  manifest('npm', 'npm', '11.21.3');
  manifest('npm/node_modules/node-gyp', 'node-gyp', '12.4.0');
  manifest('node_modules/tar', 'tar', '8.1.8');
  await reject(/unexpected dependency tree/);
  for (const [link, destination] of [
    [path.join(lib, 'install.js'), target],
    [path.join(lib, 'extract-stream.js'), target],
    [path.join(root, 'node_modules/tar/dist'), root],
    [path.join(root, 'npm/node_modules/other'), root],
  ]) {
    fs.symlinkSync(destination, link);
    await reject(/symlink:/);
    assert.equal(fs.readlinkSync(link), destination);
    fs.unlinkSync(link);
  }

  // Replace the private root between validation failure and the cleanup hook.
  let cleanup;
  await assert.rejects(verify({ after: fn => { cleanup = fn; } }, cli), /unexpected dependency tree/);
  const fixture = process.env.TMPDIR;
  assert.equal(path.dirname(fixture), dir);
  fs.renameSync(fixture, path.join(root, 'original'));
  fs.mkdirSync(fixture);
  fs.writeFileSync(path.join(fixture, 'keep'), 'replacement');
  assert.throws(cleanup, /fixture replaced/);
  assert.equal(fs.readFileSync(path.join(fixture, 'keep'), 'utf8'), 'replacement');
});
