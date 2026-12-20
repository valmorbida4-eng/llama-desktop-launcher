'use strict';
// Inkling 2 Mini UD-Q4_K_M no PolyStrata 0.2.20-poly.16 (motor strata-poly 0.1.66, CUDA 13), servidor já no ar na porta 8350.
// Baterias da branch testes sem modificação; limites: 180 s (v1, curta), 300 s (longa), MIN_TG 9.
const path = require('node:path'), { spawnSync } = require('node:child_process');
const R = 'C:\\Prog_Apps\\llama-desktop-launcher-testes2\\BateriaTestes';
const slug = process.env.SLUG || 'Inkling-2-Mini-UD-Q4_K_M-polystrata-16K';
const etapas = (process.env.ETAPAS || 'v1,curta,longa').split(',');
const pythonDir = path.join(process.env.APPDATA, 'uv', 'python', 'cpython-3.13.18-windows-x86_64-none'); // a correção roda o código em Python
const base = { ...process.env, PORT: '8350', MIN_TG: '9', PATH: pythonDir + ';' + process.env.PATH };
const run = (nome, script, env) => {
  console.log(`[${new Date().toTimeString().slice(0, 8)}] >>> ${nome}`);
  const r = spawnSync(process.execPath, [script], { stdio: 'inherit', env: { ...base, ...env } });
  console.log(`--- ${nome}: código ${r.status}`);
  return r.status;
};
if (etapas.includes('v1')) run('v1', path.join(R, 'bateria-testes.js'), { OUT: path.join(__dirname, 'resultados-polystrata', 'v1', slug + '.json'), TIMEOUT_S: '180' });
if (etapas.includes('curta')) run('v2 curta', path.join(R, 'v2', 'bateria-v2.js'), { NIVEL: 'curta', OUT: path.join(__dirname, 'resultados-polystrata', 'v2-curta', slug + '.json'), TIMEOUT_S: '180' });
if (etapas.includes('longa')) run('v2 longa', path.join(R, 'v2', 'bateria-v2.js'), { NIVEL: 'longa', OUT: path.join(__dirname, 'resultados-polystrata', 'v2-longa', slug + '.json'), TIMEOUT_S: '300' });
if (etapas.includes('ctx')) run('contexto 16K/24K', path.join(R, 'v2', 'bateria-v2.js'), { NIVEL: 'longa', CTX_LONGO: '16k,24k', ONLY: 'x-contexto-16k,x-contexto-24k', OUT: path.join(__dirname, 'resultados-polystrata', 'v2-ctx', slug + '.json'), TIMEOUT_S: '300' });
console.log('##### FIM');
