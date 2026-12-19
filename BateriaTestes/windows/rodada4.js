'use strict';
// Rodada 4 (2026-12-19): regra "modelo que pensa demais" — repete os 3 testes da Gemma 26B que estouraram
// o limite, com o raciocínio reduzido (--reasoning-budget 2048) e o limite da longa (300 s).
const path = require('node:path'), { spawnSync } = require('node:child_process');
const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Llama Desktop Launcher', 'Llama Desktop Launcher.exe');
const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', SO: 'gemma-4-26B-A4B-qat-q4_0-12K', BATERIA: 'bateria-v2\\bateria-v2.js', SAIDA: 'resultados-v2-longa-raciocinio', NIVEL: 'longa',
  ONLY: 'l-logica-grade,l-instr-restricoes,l-codigo-expr', EXTRA_ARGS: '--reasoning-budget 2048' };
for (const k of ['CTX_LONGO', 'MAX_TOKENS', 'CONTEXTO', 'TIMEOUT_S']) delete env[k];
console.log(`[${new Date().toTimeString().slice(0, 8)}] >>> Gemma 26B, raciocínio reduzido`);
spawnSync(exe, [path.join(__dirname, 'rodar-windows.js')], { stdio: 'inherit', env, cwd: __dirname });
console.log(`[${new Date().toTimeString().slice(0, 8)}] >>> Gemma 26B, contexto 24K com raciocínio reduzido`);
spawnSync(exe, [path.join(__dirname, 'rodar-windows.js')], { stdio: 'inherit', cwd: __dirname,
  env: { ...env, SAIDA: 'resultados-v2-ctx-raciocinio', ONLY: 'x-contexto-24k', CTX_LONGO: '16k,24k', CONTEXTO: '28672' } });
console.log(`[${new Date().toTimeString().slice(0, 8)}] >>> Jan-Nano e LFM2.5, contexto 16K e 24K`);
spawnSync(exe, [path.join(__dirname, 'rodar-windows.js')], { stdio: 'inherit', cwd: __dirname,
  env: { ...env, SO: 'Jan-Nano-2x4B-Q4_K_M-12K,LFM2.5-8B-A1B-Q4_K_M-12K', SAIDA: 'resultados-v2-ctx', ONLY: 'x-contexto-16k,x-contexto-24k', CTX_LONGO: '16k,24k', CONTEXTO: '28672', EXTRA_ARGS: '' } });
console.log('##### FIM');
