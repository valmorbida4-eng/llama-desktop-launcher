import fs = require('node:fs');
import path = require('node:path');

export function resolveVideoLocal(folder: unknown, platform: NodeJS.Platform = process.platform) {
  if (platform !== 'win32' || typeof folder !== 'string' || !path.isAbsolute(folder)) return null;
  if (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(folder)) return null;
  try {
    const root = fs.realpathSync.native(folder);
    if (!fs.statSync(root).isDirectory()) return null;
    function file(...parts: string[]) {
      const target = fs.realpathSync.native(path.join(root, ...parts));
      const relative = path.relative(root, target);
      if (!relative || path.isAbsolute(relative) || relative.split(path.sep)[0] === '..') return null;
      return fs.statSync(target).isFile() ? target : null;
    }
    const exe = file('runtime', 'electron', 'electron.exe');
    const entry = file('main.cjs');
    return exe && entry ? {root, exe, entry} : null;
  } catch {
    return null;
  }
}
