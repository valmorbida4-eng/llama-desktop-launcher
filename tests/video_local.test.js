const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {resolveVideoLocal} = require('../build/app/video_local');

function fixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'video-local-'));
  t.after(() => fs.rmSync(temp, {recursive:true, force:true}));
  const root = path.join(temp, 'app');
  const dir = path.join(root, 'runtime', 'electron');
  fs.mkdirSync(dir, {recursive:true});
  const exe = path.join(dir, 'electron.exe');
  const entry = path.join(root, 'main.cjs');
  fs.writeFileSync(exe, '');
  fs.writeFileSync(entry, '');
  return {root, exe, entry};
}
test('aceita instalação completa só no Windows e rejeita caminhos relativos', t => {
  const files = fixture(t);
  const result = resolveVideoLocal(files.root, 'win32');
  for (const key of Object.keys(files)) assert.equal(result[key], fs.realpathSync.native(files[key]));
  for (const platform of ['darwin','linux']) assert.equal(resolveVideoLocal(files.root, platform), null);
  for (const value of [null, '', '.', 'app', 42, files.exe]) assert.equal(resolveVideoLocal(value,'win32'), null);
});
for (const key of ['exe','entry']) {
  test('rejeita ausência ou diretório no lugar de ' + key, t => {
    const files = fixture(t);
    fs.unlinkSync(files[key]);
    assert.equal(resolveVideoLocal(files.root,'win32'), null);
    fs.mkdirSync(files[key]);
    assert.equal(resolveVideoLocal(files.root,'win32'), null);
  });
}
test('rejeita junção para pasta vizinha com prefixo igual', t => {
  const {root,exe} = fixture(t);
  const dir = path.dirname(exe);
  fs.renameSync(dir, root+'-externa');
  fs.symlinkSync(root+'-externa',dir,'junction');
  assert.equal(resolveVideoLocal(root,'win32'),null);
});
