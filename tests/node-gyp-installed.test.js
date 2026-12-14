'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { Readable } = require('node:stream');
const { createRequire } = require('node:module');

test('installed node-gyp extracts headers, validates the full checksum, and rolls back failures', async t => {
  const req = createRequire(require.resolve('node-gyp/package.json'));
  assert.equal(req('./package.json').version, '12.4.0');
  assert.equal(req('tar/package.json').version, '8.1.8');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gyp-installed-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'headers'));
  fs.writeFileSync(path.join(dir, 'headers/node.h'), 'header');
  fs.writeFileSync(path.join(dir, 'headers/skip.txt'), 'skip');
  const archive = path.join(dir, 'headers.tar.gz');
  await req('tar').create({ cwd: dir, file: archive, gzip: true }, ['headers']);
  const bytes = Buffer.concat([fs.readFileSync(archive), Buffer.alloc(1024 * 1024)]);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const importLibrary = Buffer.from('fixture for the Windows import library');
  const importLibraryDigest = createHash('sha256').update(importLibrary).digest('hex');
  const importLibraryPath = 'win-' + process.arch + '/node.lib';
  let mode, filename, rollbacks = 0;
  const download = req('./lib/download');
  const original = download.download;
  t.after(() => { download.download = original; });
  download.download = async (_, url) => {
    if (url.endsWith('SHASUMS256.txt')) {
      const headerDigest = mode === 'bad' ? '0'.repeat(64) : digest;
      return {
        status: 200,
        text: async () => [headerDigest + '  ' + filename, importLibraryDigest + '  ' + importLibraryPath].join('\n')
      };
    }
    if (url.endsWith('/' + importLibraryPath)) {
      return { status: 200, body: Readable.from([importLibrary]) };
    }
    filename = path.basename(url);
    async function* response() {
      for (let i = 0; i < bytes.length; i += 16384) yield bytes.subarray(i, i + 16384);
      if (mode === 'broken') throw new Error('interrupted');
    }
    return { status: 200, body: Readable.from(response()) };
  };
  const install = req('./lib/install');
  const run = scenario => {
    mode = scenario;
    return install({ opts: {}, devDir: path.join(dir, mode), package: req('./package.json'), commands: { remove: async () => { rollbacks++; } } }, ['22.12.0']);
  };
  await run('ok');
  assert.equal(fs.readFileSync(path.join(dir, 'ok/22.12.0/node.h'), 'utf8'), 'header');
  assert.ok(!fs.existsSync(path.join(dir, 'ok/22.12.0/skip.txt')));
  await assert.rejects(run('bad'), /local checksum .* not match remote/);
  await assert.rejects(run('broken'), /interrupted/);
  assert.equal(rollbacks, 2);
});
