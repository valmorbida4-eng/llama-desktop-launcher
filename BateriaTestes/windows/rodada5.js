'use strict';
// Rodada 5 (2026-12-19): Gemma 26B no contexto 24K com --reasoning-budget 1024 (o teste limita a resposta em 2000 tokens,
// então o orçamento de 2048 da rodada 4 não tinha efeito).
const path = require('node:path'), { spawnSync } = require('node:child_process');
const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Llama Desktop Launcher', 'Llama Desktop Launcher.exe');
const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', SO: 'gemma-4-26B-A4B-qat-q4_0-12K', BATERIA: 'bateria-v2\\bateria-v2.js',
  SAIDA: 'resultados-v2-ctx-raciocinio1024', NIVEL: 'longa', ONLY: 'x-contexto-24k', CTX_LONGO: '16k,24k', CONTEXTO: '28672', EXTRA_ARGS: '--reasoning-budget 1024' };
for (const k of ['MAX_TOKENS', 'TIMEOUT_S']) delete env[k];
console.log(`[${new Date().toTimeString().slice(0, 8)}] >>> Gemma 26B, contexto 24K, raciocínio 1024`);
spawnSync(exe, [path.join(__dirname, 'rodar-windows.js')], { stdio: 'inherit', env, cwd: __dirname });
console.log('##### FIM');
