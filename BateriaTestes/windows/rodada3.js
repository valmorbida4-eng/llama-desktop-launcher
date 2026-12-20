'use strict';
// Rodada 3 (2026-12-19): contexto 16K/24K em 4 modelos, Gemma 26B com 10.000 tokens nos 3 cortes e Jan-Nano completo.
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const here = __dirname, exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Llama Desktop Launcher', 'Llama Desktop Launcher.exe');
const log = m => console.log(`[${new Date().toTimeString().slice(0, 8)}] ${m}`);
const V2 = 'bateria-v2\\bateria-v2.js', MIN_TG = 9;
function bateria(slug, nome, extra = {}) {
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', SO: slug, ...extra };
  for (const k of ['BATERIA', 'SAIDA', 'NIVEL', 'ONLY', 'CTX_LONGO', 'MAX_TOKENS', 'CONTEXTO']) if (!(k in extra)) delete env[k];
  log(`>>> ${nome}: ${slug}`);
  spawnSync(exe, [path.join(here, 'rodar-windows.js')], { stdio: 'inherit', env, cwd: here });
}
const tgMed = f => { try { const t = JSON.parse(fs.readFileSync(f, 'utf8')).results.map(r => r.tg).filter(Boolean).sort((a, b) => a - b); return t.length ? t[t.length >> 1] : null; } catch { return null; } };

log('##### 1. Contexto 16K e 24K (servidor com 28K)');
for (const slug of ['gemma-4-E4B-it-Q4_K_M-12K', 'Qwen3-Coder-30B-A3B-Instruct-Q4_K_M-12K', 'Qwen4-35B-A3B-UD-IQ4_XS-16K-mtp-perfil', 'gemma-4-26B-A4B-qat-q4_0-12K'])
  bateria(slug, 'contexto 16k+24k', { BATERIA: V2, SAIDA: 'resultados-v2-ctx', NIVEL: 'longa', CTX_LONGO: '16k,24k', ONLY: 'x-contexto-16k,x-contexto-24k', CONTEXTO: '28672' });

log('##### 2. Gemma 26B: os 3 testes cortados, com 10.000 tokens');
bateria('gemma-4-26B-A4B-qat-q4_0-12K', 'v2 longa 10k', { BATERIA: V2, SAIDA: 'resultados-v2-longa-10k', NIVEL: 'longa', ONLY: 'l-logica-grade,l-instr-restricoes,l-codigo-expr', MAX_TOKENS: '10000', CONTEXTO: '16384' });

log('##### 3. Jan-Nano');
const arq = 'C:\\Modelos-GGUF\\Jan-Nano\\Qwen3-MOE-2x4B-8B-Jan-Nano-Instruct-II.Q4_K_M.gguf', bytes = 4126490208;
for (;;) { let s = 0; try { s = fs.statSync(arq).size; } catch { } if (s >= bytes) break; log(`esperando download ${(s / 1e9).toFixed(2)}/${(bytes / 1e9).toFixed(2)} GB`); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000); }
const jan = 'Jan-Nano-2x4B-Q4_K_M-12K';
bateria(jan, 'v1');
const tg = tgMed(path.join(here, 'resultados-rtx3060', jan + '.json'));
if (tg !== null && tg < MIN_TG) {
  fs.appendFileSync(path.join(here, 'resultados-rtx3060', 'baixa-velocidade.jsonl'), JSON.stringify({ slug: jan, tg, minimo: MIN_TG, onde: 'bateria v1', quando: new Date().toISOString() }) + '\n');
  log(`BAIXA VELOCIDADE: ${jan} a ${tg} tok/s; pulando a v2`);
} else {
  bateria(jan, 'v2 curta', { BATERIA: V2, SAIDA: 'resultados-v2-curta', NIVEL: 'curta' });
  bateria(jan, 'v2 longa', { BATERIA: V2, SAIDA: 'resultados-v2-longa', NIVEL: 'longa' });
}
log('##### FIM');
