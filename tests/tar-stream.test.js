'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const tar = require('tar');
const extractStream = require('../tools/node-gyp-backport/extract-stream');

test('tar 8 extracts headers and drains bytes after EOF for the download checksum', async t => {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'gyp-test-'));
  t.after(() => fs.rm(cwd, { recursive: true, force: true }));
  await fs.mkdir(path.join(cwd, 'headers'));
  await fs.writeFile(path.join(cwd, 'headers', 'node.h'), 'header');
  await fs.writeFile(path.join(cwd, 'headers', 'ignored.txt'), 'ignored');
  const file = path.join(cwd, 'headers.tar');
  await tar.create({ cwd, file }, ['headers']);
  const archive = await fs.readFile(file);
  const trailer = Buffer.alloc(1024 * 1024, 42);
  const expected = createHash('sha256').update(archive).update(trailer).digest('hex');
  const hash = createHash('sha256');
  const checksum = new Transform({
    transform(chunk, encoding, callback) {
      hash.update(chunk);
      callback(null, chunk);
    },
  });
  const options = { cwd, strip: 1, filter: name => name.endsWith('.h') };
  async function* download() {
    yield archive;
    for (let offset = 0; offset < trailer.length; offset += 16384) {
      yield trailer.subarray(offset, offset + 16384);
    }
  }
  await pipeline(Readable.from(download()), checksum, source => extractStream(source, options));
  assert.equal(hash.digest('hex'), expected);
  assert.equal(await fs.readFile(path.join(cwd, 'node.h'), 'utf8'), 'header');
  await assert.rejects(fs.stat(path.join(cwd, 'ignored.txt')), { code: 'ENOENT' });
});

test('a late download error fails extraction even after tar EOF', async t => {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'gyp-test-'));
  t.after(() => fs.rm(cwd, { recursive: true, force: true }));
  const file = path.join(cwd, 'empty.tar');
  await fs.writeFile(path.join(cwd, 'node.h'), 'header');
  await tar.create({ cwd, file }, ['node.h']);
  async function* brokenDownload() {
    yield await fs.readFile(file);
    yield Buffer.alloc(128 * 1024);
    throw new Error('download interrupted');
  }
  await assert.rejects(extractStream(Readable.from(brokenDownload()), { cwd }), /download interrupted/);
});
