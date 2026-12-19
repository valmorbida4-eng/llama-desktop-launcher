'use strict';
// Variante Windows do BateriaTestes/rodar-todos.js (v0.31.3) para o PC local (Ryzen 7 6800H · 31 GB · RTX 3060 Laptop 6 GB).
// Roda com o Electron do launcher como Node, para ler os módulos de dentro do app.asar:
//   $env:ELECTRON_RUN_AS_NODE='1'; & "$env:LOCALAPPDATA\Programs\Llama Desktop Launcher\Llama Desktop Launcher.exe" .\rodar-windows.js
// Diferenças em relação ao rodar-todos.js:
// - argumentos de core.argsForModel e env de params.llamaEnv (iguais aos do launcher), motor CUDA b13023 (config.engineDir);
// - saída do servidor vai direto para arquivo (sem pipe), e a bateria roda com spawn assíncrono;
// - pico de VRAM medido por um nvidia-smi separado; python do uv posto no PATH só para a bateria.
// SO=slug1,slug2 roda só esses. DRY=1 só mostra os argumentos.
const fs = require('node:fs'), path = require('node:path'), { spawn, execFileSync } = require('node:child_process');
const A = path.join(process.resourcesPath, 'app.asar', 'build', 'app');
const core = require(path.join(A, 'core')), params = require(path.join(A, 'params'));
const launcherVersion = require(path.join(process.resourcesPath, 'app.asar', 'package.json')).version;
const data = path.join(process.env.APPDATA, 'llama-desktop-launcher');
const config = JSON.parse(fs.readFileSync(path.join(data, 'settings.json'), 'utf8'));
const port = Number(process.env.PORT || 8350);
// BATERIA escolhe o script (padrão: a bateria v1); SAIDA separa a pasta de resultados (ex.: resultados-v2-curta).
const here = __dirname, outDir = path.join(here, process.env.SAIDA || 'resultados-rtx3060');
const bateria = path.resolve(here, process.env.BATERIA || 'bateria-testes.js');
fs.mkdirSync(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const engineDir = config.engineDir;
const nodeExe = process.env.NODE_EXE || 'C:\\Program Files\\nodejs\\node.exe';
const pythonDir = process.env.PYTHON_DIR || path.join(process.env.APPDATA, 'uv', 'python', 'cpython-3.13.18-windows-x86_64-none');
const prof = file => { const p = Object.keys(config.engineProfiles).find(k => path.basename(k) === file); if (!p) throw Error('modelo sem perfil: ' + file); return { path: p, cuda: config.engineProfiles[p].cuda }; };

const RUNS = [
  { slug: 'Qwen2.5-Coder-7B-Instruct-Q4_K_M-12K-CUDA0', file: 'Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf',
    tweak: s => ({ ...s, device: 'CUDA0', context: '12288' }),
    note: 'perfil salvo tem device Vulkan1 e contexto 4096; trocado para CUDA0 e 12288 (motor CUDA e teste de contexto longo)' },
  { slug: 'Qwen2.5-Coder-7B-Instruct-Q4_K_M-12K-ngl99', file: 'Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf',
    tweak: s => ({ ...s, device: 'CUDA0', context: '12288', fit: 'off', gpuLayers: '99' }),
    note: 'otimizado: todas as 29 camadas na GPU (-fit off -ngl 99); com -fit on padrão ficavam 24/29' },
  { slug: 'Qwen4-35B-A3B-UD-IQ4_XS-16K-mtp-perfil', file: 'Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf',
    tweak: s => ({ ...s }), note: 'perfil salvo sem mudanças (16K, flash on, fitTarget 256, draft MTP 2)' },
  // Modelos novos (sem perfil no launcher): 12K como na bateria publicada, fit on com margem pequena
  // (o padrão de 1024 MiB deixou camadas fora da GPU no Coder-7B), flash on.
  { slug: 'gemma-4-E4B-it-Q4_K_M-12K', path: 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-E4B-it-Q4_K_M.gguf',
    settings: { context: '12288', device: 'CUDA0', fitTarget: '128', flash: 'on' }, note: 'sem perfil salvo; fitTarget 128' },
  { slug: 'LFM2.5-8B-A1B-Q4_K_M-12K', path: 'C:\\Modelos-GGUF\\LFM2.5\\LFM2.5-8B-A1B-Q4_K_M.gguf',
    settings: { context: '12288', device: 'CUDA0', fitTarget: '128', flash: 'on' }, note: 'sem perfil salvo; fitTarget 128' },
  { slug: 'gemma-4-26B-A4B-qat-q4_0-12K', path: 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-26B_q4_0-it.gguf',
    settings: { context: '12288', fitTarget: '256', flash: 'on' }, note: 'sem perfil salvo; fitTarget 256 (MoE com especialistas na CPU pelo fit)' },
  { slug: 'Inkling-2-Mini-UD-Q4_K_M-12K', path: 'C:\\Modelos-GGUF\\Inkling2\\Inkling-2-Mini-UD-Q4_K_M.gguf',
    settings: { context: '12288', fitTarget: '256', flash: 'on' }, note: 'sem perfil salvo; fitTarget 256, esforço padrão' },
  { slug: 'Qwen3-Coder-30B-A3B-Instruct-Q4_K_M-12K', path: 'C:\\Modelos-GGUF\\Qwen3-Coder\\Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf',
    settings: { context: '12288', fitTarget: '256', flash: 'on' }, note: 'sem perfil salvo; fitTarget 256; candidato a substituir o Qwen2.5-Coder-7B' },
];

const vram = () => { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim()); } catch { return -1; } };
const freeRamGB = () => { try { return Number(execFileSync('powershell', ['-NoProfile', '-Command', '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'], { encoding: 'utf8' }).trim().replace(',', '.')); } catch { return -1; } };
const waitExit = (child, ms) => new Promise(r => { if (child.exitCode !== null) return r(true); const t = setTimeout(() => r(false), ms); child.once('exit', () => { clearTimeout(t); r(true); }); });

async function testOne(run) {
  const only = String(process.env.SO || '').split(',').filter(Boolean);
  if (only.length && !only.includes(run.slug)) return;
  if (run.path && !fs.existsSync(run.path)) { console.log(`\n=== ${run.slug}\nPULADO: arquivo não existe (${run.path})`); return; }
  const p = run.path ? { path: run.path } : prof(run.file), settings = run.path ? { ...run.settings } : run.tweak(p.cuda);
  // AJUSTE='{"fitTarget":"128"}' aplica o ajuste escolhido pela otimização (só em modelos sem perfil salvo).
  if (process.env.AJUSTE && run.path) { Object.assign(settings, JSON.parse(process.env.AJUSTE)); run = { ...run, note: run.note + ' · ajuste otimizado ' + process.env.AJUSTE }; }
  const args = core.argsForModel({ path: p.path }, settings, 'server', port, { host: '127.0.0.1', parallel: 1 });
  const env = params.llamaEnv(settings) || {};
  console.log(`\n=== ${run.slug}\nmotor: ${engineDir}\nargs: ${args.join(' ')}\nenv: ${JSON.stringify(env)}`);
  if (process.env.DRY) return;
  const used = vram();
  if (used > 800) { console.log(`PULADO: a GPU já tem ${used} MiB em uso`); return; }
  const log = path.join(outDir, run.slug + '.server.log'), vlog = path.join(outDir, run.slug + '.vram.csv');
  fs.writeFileSync(log, `motor: ${engineDir}\nargs: ${args.join(' ')}\nenv: ${JSON.stringify(env)}\n`);
  const fd = fs.openSync(log, 'a');
  const ram0 = freeRamGB();
  const child = spawn(path.join(engineDir, 'llama-server.exe'), args, { cwd: engineDir, env: { ...process.env, ...env }, stdio: ['ignore', fd, fd], windowsHide: true });
  // A bateria roda com spawn assíncrono, então o laço de eventos fica livre para medir a VRAM aqui.
  // (nvidia-smi -lms -f deixava o arquivo vazio ao ser encerrado.)
  fs.writeFileSync(vlog, '');
  const smiTimer = setInterval(() => fs.appendFileSync(vlog, vram() + '\n'), 2000);
  const smi = { kill: () => clearInterval(smiTimer), exitCode: 0, once: () => {} };
  console.log(`PID llama-server: ${child.pid}`);
  let exited = null; child.on('exit', c => { exited = `saiu com código ${c}`; });
  const t0 = Date.now(); let ready = false;
  for (let i = 0; i < 1800 && !exited; i++) { await sleep(1000); try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) { ready = true; break; } } catch { } }
  const load = Math.round((Date.now() - t0) / 1000), vramLoaded = vram(), ramLoaded = freeRamGB();
  console.log(`carga ${load}s · VRAM ${vramLoaded} MiB · RAM livre ${ram0} -> ${ramLoaded} GB ${ready ? '' : '· FALHOU ' + (exited || 'tempo esgotado')}`);
  const out = path.join(outDir, run.slug + '.json');
  if (ready) {
    const b = spawn(nodeExe, [bateria], { stdio: 'inherit', windowsHide: true,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '', PORT: String(port), OUT: out, PATH: pythonDir + ';' + process.env.PATH } });
    await new Promise(r => b.on('exit', r));
    let peak = 0; try { peak = Math.max(...fs.readFileSync(vlog, 'utf8').split(/\r?\n/).map(Number).filter(n => n > 0)); } catch { }
    try { const j = JSON.parse(fs.readFileSync(out, 'utf8')); Object.assign(j, { machine: 'Ryzen 7 6800H · 31 GB · RTX 3060 Laptop 6 GB · Windows 11', launcher: launcherVersion,
      engine: 'cuda b13023', loadSecs: load, vramLoadedMiB: vramLoaded, vramPeakMiB: peak, freeRamBeforeGB: ram0, freeRamLoadedGB: ramLoaded, parallel: 1, note: run.note, args: args.join(' ') });
      fs.writeFileSync(out, JSON.stringify(j, null, 2)); } catch (e) { console.log('sem resultado: ' + e.message); }
  } else {
    fs.writeFileSync(out, JSON.stringify({ model: run.slug, engine: 'cuda b13023', loadFailed: exited || 'tempo esgotado', args: args.join(' '),
      logTail: fs.readFileSync(log, 'utf8').split('\n').filter(l => /error|fail|unknown|unsupported|out of memory/i.test(l)).slice(-8) }, null, 2));
  }
  child.kill(); if (!(await waitExit(child, 20000))) { try { execFileSync('taskkill', ['/PID', String(child.pid), '/F']); } catch { } await waitExit(child, 5000); }
  smi.kill(); await waitExit(smi, 5000); fs.closeSync(fd);
  await sleep(3000);
  console.log(`--- ${run.slug} encerrado · VRAM ${vram()} MiB · RAM livre ${freeRamGB()} GB`);
}

(async () => { for (const r of RUNS) await testOne(r); console.log('\nFIM'); })().catch(e => { console.error('FALHA', e.stack || e); process.exitCode = 1; });
