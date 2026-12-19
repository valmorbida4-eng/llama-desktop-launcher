'use strict';
// Rodada 2 (2026-12-19): refaz o Coder-7B otimizado (a rodada 1 subiu as 3 execuções ao mesmo tempo, porque o
// PowerShell não espera um .exe de janela sem pipe) e, para cada modelo novo, espera o download, otimiza e roda v1, v2 curta e v2 longa.
// Tudo em sequência com spawnSync, que espera o processo terminar. Uso: node orquestrar.js
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const here = __dirname;
const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'Llama Desktop Launcher', 'Llama Desktop Launcher.exe');
const log = m => console.log(`[${new Date().toTimeString().slice(0, 8)}] ${m}`);
const sleep = ms => Bun_sleep(ms);
function Bun_sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function bateria(slug, nome, extraEnv = {}) {
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', SO: slug, ...extraEnv };
  for (const k of ['BATERIA', 'SAIDA', 'NIVEL']) if (!(k in extraEnv)) delete env[k];
  log(`>>> ${nome}: ${slug}`);
  spawnSync(exe, [path.join(here, 'rodar-windows.js')], { stdio: 'inherit', env, cwd: here });
}
// Regra do usuário (19/12/2026): abaixo de 9 tok/s o modelo não é usável. Aborta, registra como baixa velocidade e segue.
const MIN_TG = Number(process.env.MIN_TG || 9);
function registrarLento(slug, tg, onde) {
  const f = path.join(here, 'resultados-rtx3060', 'baixa-velocidade.jsonl');
  fs.appendFileSync(f, JSON.stringify({ slug, tg: Number(tg.toFixed(1)), minimo: MIN_TG, onde, quando: new Date().toISOString() }) + '\n');
  log(`BAIXA VELOCIDADE: ${slug} a ${tg.toFixed(1)} tok/s (mínimo ${MIN_TG}) em ${onde}; pulando o resto`);
}
function tgMediana(arq) {
  try { const t = JSON.parse(fs.readFileSync(arq, 'utf8')).results.map(r => r.tg).filter(Boolean).sort((a, b) => a - b); return t.length ? t[t.length >> 1] : null; } catch { return null; }
}
function tres(slug, ajuste) {
  const a = ajuste ? { AJUSTE: JSON.stringify(ajuste) } : {};
  bateria(slug, 'v1', a);
  const tg = tgMediana(path.join(here, 'resultados-rtx3060', slug + '.json'));
  if (tg !== null && tg < MIN_TG) { registrarLento(slug, tg, 'bateria v1'); return; }
  bateria(slug, 'v2 curta', { ...a, BATERIA: 'bateria-v2\\bateria-v2.js', SAIDA: 'resultados-v2-curta', NIVEL: 'curta' });
  bateria(slug, 'v2 longa', { ...a, BATERIA: 'bateria-v2\\bateria-v2.js', SAIDA: 'resultados-v2-longa', NIVEL: 'longa' });
}
function esperar(arquivo, bytes) {
  for (;;) { let s = 0; try { s = fs.statSync(arquivo).size; } catch { } if (s >= bytes) return; log(`esperando download: ${path.basename(arquivo)} ${(s / 1e9).toFixed(1)}/${(bytes / 1e9).toFixed(1)} GB`); sleep(60000); }
}
const CFGS = {
  fitt256: { args: ['-fit', 'on', '-fitt', '256'], ajuste: { fitTarget: '256' } },
  fitt128: { args: ['-fit', 'on', '-fitt', '128'], ajuste: { fitTarget: '128' } },
  'fitt128-ub1024': { args: ['-fit', 'on', '-fitt', '128', '-b', '2048', '-ub', '1024'], ajuste: { fitTarget: '128', batch: '2048', ubatch: '1024' } },
  fitt512: { args: ['-fit', 'on', '-fitt', '512'], ajuste: { fitTarget: '512' } },
};
function otimizar(rotulo, modelo) {
  const best = { tg: 0, k: 'fitt256' };
  for (const [k, c] of Object.entries(CFGS)) {
    const label = `${rotulo}-${k}`;
    spawnSync(process.execPath, [path.join(here, 'teste-velocidade.js'), label, '-m', modelo, '-c', '12288', '-fa', 'on', '-lv', '4', ...c.args], { stdio: ['ignore', 'pipe', 'pipe'], cwd: here });
    const linhas = fs.readFileSync(path.join(here, 'resultados-rtx3060', 'velocidade.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(x => x.label === label);
    const r = linhas[linhas.length - 1] || { tg: 0 };
    log(`otimização ${label}: ${r.tg ? r.tg.toFixed(1) + ' tok/s, VRAM ' + r.vram + ' MiB' : 'não subiu'}`);
    if (r.tg > best.tg * 1.03) { best.tg = r.tg; best.k = k; } // só troca se ganhar mais de 3%
  }
  log(`otimização ${rotulo}: escolhido ${best.k} (${best.tg.toFixed(1)} tok/s)`);
  return { ajuste: CFGS[best.k].ajuste, tg: best.tg };
}

const MODELOS = [
  { slug: 'gemma-4-26B-A4B-qat-q4_0-12K', rotulo: 'gemma26b', arq: 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-26B_q4_0-it.gguf', bytes: 14439363584 },
  { slug: 'Qwen3-Coder-30B-A3B-Instruct-Q4_K_M-12K', rotulo: 'coder30b', arq: 'C:\\Modelos-GGUF\\Qwen3-Coder\\Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf', bytes: 18556689568 },
  { slug: 'Inkling-2-Mini-UD-Q4_K_M-12K', rotulo: 'inkling', arq: 'C:\\Modelos-GGUF\\Inkling2\\Inkling-2-Mini-UD-Q4_K_M.gguf', bytes: 16610544608 },
];

log('##### Coder-7B otimizado (refazer) e Qwen4 v2 curta');
tres('Qwen2.5-Coder-7B-Instruct-Q4_K_M-12K-ngl99');
bateria('Qwen4-35B-A3B-UD-IQ4_XS-16K-mtp-perfil', 'v2 curta', { BATERIA: 'bateria-v2\\bateria-v2.js', SAIDA: 'resultados-v2-curta', NIVEL: 'curta' });
for (const m of MODELOS) {
  log(`##### ${m.slug}`);
  esperar(m.arq, m.bytes);
  const ajuste = otimizar(m.rotulo, m.arq);
  if (ajuste.tg < MIN_TG) { registrarLento(m.slug, ajuste.tg, 'otimização'); continue; }
  tres(m.slug, ajuste.ajuste);
}
log('##### FIM');
