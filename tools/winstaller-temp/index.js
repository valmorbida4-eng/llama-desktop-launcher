'use strict';

// Only the directory API consumed by electron-winstaller/lib/temp-utils.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { callbackify } = require('node:util');

const owned = new Map();
const options = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 };
let tracking = false;
let listening = false;

function track(value = true) {
  tracking = value !== false;
  return module.exports;
}

async function create(prefix = 'd-') {
  if (typeof prefix !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(prefix)) {
    throw new TypeError('Invalid temporary directory prefix');
  }
  const root = await fs.promises.realpath(os.tmpdir());
  const dir = await fs.promises.mkdtemp(path.join(root, prefix));
  if (tracking) {
    owned.set(dir, { original: fs.lstatSync(dir, { bigint: true }) });
    if (!listening) {
      process.once('exit', () => {
        try { cleanupSync(); } catch (error) { console.warn(error.message); }
      });
      listening = true;
    }
  }
  return dir;
}

function sameDirectory(stat, original) {
  return stat.isDirectory() && stat.dev === original.dev && stat.ino === original.ino &&
    stat.birthtimeNs === original.birthtimeNs;
}

// Claim synchronously so concurrent cleanups cannot process the same entry.
// Only remove recursively inside a fresh private directory, including on retry.
function claim(dir, entry) {
  if (owned.get(dir) !== entry) return;
  owned.delete(dir);
  let quarantine;
  try {
    if (!entry.quarantine) {
      if (!sameDirectory(fs.lstatSync(dir, { bigint: true }), entry.original)) return;
      quarantine = fs.mkdtempSync(path.join(path.dirname(dir), '.winstaller-'));
      const target = path.join(quarantine, 'payload');
      fs.renameSync(dir, target);
      entry.quarantine = quarantine;
      dir = target;
    }
    if (sameDirectory(fs.lstatSync(dir, { bigint: true }), entry.original)) return dir;
    // No portable rename-without-replacement. Leave the unexpected object intact.
    console.warn('Unexpected temporary directory preserved at', dir);
  } catch (error) {
    if (error.code !== 'ENOENT') owned.set(dir, entry);
    if (quarantine && !entry.quarantine) fs.rmdirSync(quarantine);
    if (error.code !== 'ENOENT') throw error;
  }
}

function cleanupSync() {
  if (!tracking) return false;
  let dirs = 0;
  let failure;
  for (const [dir, entry] of [...owned]) {
    let target;
    try {
      target = claim(dir, entry);
      if (!target) continue;
      fs.rmSync(target, options);
      dirs++;
      target = undefined;
      fs.rmdirSync(entry.quarantine);
    } catch (error) {
      if (target) owned.set(target, entry);
      failure ??= error;
    }
  }
  if (failure) throw failure;
  return { files: 0, dirs };
}

async function clean() {
  if (!tracking) throw new Error('not tracking');
  let dirs = 0;
  let failure;
  for (const [dir, entry] of [...owned]) {
    let target;
    try {
      target = claim(dir, entry);
      if (!target) continue;
      await fs.promises.rm(target, options);
      dirs++;
      target = undefined;
      fs.rmdirSync(entry.quarantine);
    } catch (error) {
      if (target) owned.set(target, entry);
      failure ??= error;
    }
  }
  if (failure) throw failure;
  return { files: 0, dirs };
}

function mkdir(prefix, callback) {
  if (typeof prefix === 'function') return callbackify(create)(prefix);
  return callback ? callbackify(create)(prefix, callback) : create(prefix);
}

function cleanup(callback) {
  return callback ? callbackify(clean)(callback) : clean();
}

module.exports = { track, mkdir, cleanup, cleanupSync };
