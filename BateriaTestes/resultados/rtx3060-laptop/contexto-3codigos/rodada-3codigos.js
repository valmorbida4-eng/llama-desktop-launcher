'use strict';
// Teste de contexto "3 códigos" (método do vídeo da Cognix) em cada modelo sozinho, na RTX 3060 6 GB.
// llama.cpp: o KV é reservado na carga, então sobe o servidor com cada janela e manda ~90% dela.
// PolyStrata: KV sob demanda, sobe uma vez com --max-context grande e manda alvos crescentes.
// Para de aumentar a janela de um modelo quando falha nos códigos, aborta ou gera < 9 tok/s com a janela cheia.
// Uso: MODELOS=gemma-e4b,qwen4 node rodada-3codigos.js   (sem MODELOS = todos)
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const SCRIPT = 'C:\\Prog_Apps\\llama-desktop-launcher-testes2\\BateriaTestes\\contexto-3codigos\\contexto-3codigos.js';
const OUTDIR = path.join(__dirname, 'resultados-3codigos');
const LLAMA = 'C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe';
const PS = 'C:\\PolyStrata-0.2.20-poly.16';
const PS_PY = PS + '\\.venv\\Scripts\\python.exe';
const PS_SERVER = PS + '\\src\\simplexai-labs-PolyStrata-081a925\\terminal\\serve\\server.py';
const PORT = '8350';
fs.mkdirSync(OUTDIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hora = () => new Date().toTimeString().slice(0, 8);
const log = (...a) => console.log(`[${hora()}]`, ...a);
const vram = () => { try { return execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits').toString().trim(); } catch { return '?'; } };

const qwen4 = ['-m', 'C:\\Modelos-GGUF\\Qwen4-35B-A3B\\Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf', '-fit', 'on', '-fitt', '256', '-fa', 'on',
  '--spec-type', 'draft-mtp', '-md', 'C:\\Modelos-GGUF\\Qwen4-35B-A3B\\mtp-Qwen4-35B-A3B-Q8_0.gguf', '--spec-draft-n-max', '2'];
const MODELOS = [
  { id: 'gemma-e4b', nome: 'Gemma 4 E4B Q4_K_M (llama.cpp CUDA)', motor: 'llama', args: ['-m', 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-E4B-it-Q4_K_M.gguf', '-fit', 'on', '-fitt', '128', '-fa', 'on'], janelas: [32768, 65536, 131072] },
  { id: 'coder7b', nome: 'Qwen2.5-Coder-7B Q4_K_M (llama.cpp CUDA)', motor: 'llama', args: ['-m', 'C:\\Modelos-GGUF\\Auxiliares\\Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf', '-fit', 'on', '-fitt', '128', '-fa', 'on'], janelas: [32768] },
  { id: 'qwen4', nome: 'Qwen4 35B-A3B UD-IQ4_XS + MTP (llama.cpp CUDA, perfil salvo)', motor: 'llama', args: qwen4, janelas: [32768, 65536, 131072] },
  { id: 'tiel', nome: 'Tiel Coder 35B-A3B UD-Q3_K_XL (PolyStrata poly.16)', motor: 'poly', modelo: 'C:/Modelos-GGUF/Tiel/Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf', pack: 'tiel', arch: 'qwen35moe', maxCtx: 262144, cpt: 0, janelas: [65536, 131072, 262144] },
  { id: 'inkling', nome: 'Inkling 2 Mini UD-Q4_K_M (PolyStrata poly.16)', motor: 'poly', modelo: 'C:/Modelos-GGUF/Inkling2/Inkling-2-Mini-UD-Q4_K_M.gguf', pack: 'inkling2', arch: 'inkling2_loop', maxCtx: 262144, cpt: 0, janelas: [65536, 131072, 262144] },
];
const escolha = (process.env.MODELOS || '').split(',').filter(Boolean);
const KV = process.env.KV || ''; // ex.: q8_0 para o PolyStrata
const JANELAS = process.env.JANELAS ? process.env.JANELAS.split(',').map(Number) : null; // para teste rápido

async function pronto(seg = 600) { for (let i = 0; i < seg; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok || (await fetch(`http://127.0.0.1:${PORT}/v1/models`)).ok) return true; } catch { } await sleep(1000); } return false; }

function subir(m, janela) {
  let p;
  if (m.motor === 'llama') {
    p = spawn(LLAMA, [...m.args, '-c', String(janela), '--host', '127.0.0.1', '--port', PORT, '--parallel', '1'], { stdio: ['ignore', 'ignore', 'pipe'] });
  } else {
    const cfg = path.join(OUTDIR, `${m.id}-ctx.json`);
    fs.writeFileSync(cfg, JSON.stringify({ exe: PS.replace(/\\/g, '/') + '/engine/strata-poly.exe', args: ['--model', m.modelo, '--max-context', String(m.maxCtx), '--vram-pool', '--vram-reserve-mib', '256', ...(m.extra || [])],
      cwd: PS.replace(/\\/g, '/') + '/engine', tokenizer: `${PS.replace(/\\/g, '/')}/packs/${m.pack}/tokenizer`, model_name: 'modelo-local', arch: m.arch, lib_dirs: [PS.replace(/\\/g, '/') + '/engine'], parallel: 1, log: path.join(OUTDIR, `${m.id}.engine.log`).replace(/\\/g, '/') }, null, 1));
    p = spawn(PS_PY, [PS_SERVER, '--engine', 'strata', '--config', cfg, '--host', '127.0.0.1', '--port', PORT, '--no-api-key', '--tokenizer', `${PS}\\packs\\${m.pack}\\tokenizer`],
      { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, STRATA_WDDM_MARGIN_MIB: '256' } });
  }
  const err = []; p.stderr.on('data', d => { err.push(String(d)); if (err.length > 400) err.shift(); });
  p.fimLog = () => err.join('').slice(-600);
  return p;
}
function matar(p) { try { execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: 'ignore' }); } catch { } }

function rodarTeste(m, alvos, rotulo, out) {
  return new Promise(res => {
    const env = { ...process.env, PORT, ALVOS: alvos.join(','), OUT: out, ROTULO: rotulo, MAX_TOKENS: '4000', TIMEOUT_S: '2400', MIN_RAM_GB: String(m.minRam ?? 1.0), MIN_TG: '9' };
    if (m.cpt) env.CPT = String(m.cpt);
    const c = spawn(process.execPath, [SCRIPT], { stdio: 'inherit', env });
    c.on('exit', () => res());
  });
}
const ultima = out => { try { const l = fs.readFileSync(out, 'utf8').trim().split('\n'); return JSON.parse(l[l.length - 1]); } catch { return null; } };

(async () => {
  let cptQwen = 0;
  for (const m of MODELOS) {
    if (m.motor === 'llama') m.minRam = 0; // modelo mapeado do disco: a RAM "disponível" cai perto de zero sem risco (o Windows devolve as páginas)
    if (m.motor === 'poly') m.minRam = 0.3; // o PolyStrata tem a própria proteção de RAM
    if (m.motor === 'poly' && KV) { m.extra = ['--kv', KV]; m.nome += ` · KV ${KV}`; }
    if (m.id === 'inkling') m.cpt = process.env.CPT_INKLING || '3.0';
    if (m.id === 'tiel' && process.env.CPT_TIEL) m.cpt = process.env.CPT_TIEL;
    if (m.motor === 'poly' && process.env.POLY_EXTRA) { const x = process.env.POLY_EXTRA.split(' ').filter(Boolean); m.extra = [...(m.extra || []), ...x]; m.nome += ` · ${x.join(' ')}`; }
    if (escolha.length && !escolha.includes(m.id)) continue;
    const out = path.join(OUTDIR, `${m.id}${process.env.SUFIXO || ''}.jsonl`);
    const janelas = JANELAS || m.janelas;
    log(`##### ${m.nome}`);
    if (m.motor === 'llama') {
      for (const j of janelas) {
        const p = subir(m, j);
        if (!await pronto()) { log(`${m.id} ${j}: não subiu`, p.fimLog()); fs.appendFileSync(out, JSON.stringify({ quando: new Date().toISOString(), rotulo: `${m.nome} · janela ${j}`, janela: j, erro: 'servidor não subiu', fim_log: p.fimLog() }) + '\n'); matar(p); await sleep(5000); break; }
        log(`${m.id} ${j}: no ar, VRAM ${vram()} MiB`);
        if (m.id === 'qwen4' && !cptQwen) { try { const a = Array.from({ length: 200 }, (_, i) => `Registro ${i}: a unidade de Cascavel recebeu 1234 toneladas de soja usando o silo 7, com umidade de 13.2%.`).join('\n'); const r = await (await fetch(`http://127.0.0.1:${PORT}/tokenize`, { method: 'POST', body: JSON.stringify({ content: a }) })).json(); cptQwen = a.length / r.tokens.length; } catch { } }
        await rodarTeste(m, [Math.floor(j * 0.9)], `${m.nome} · janela ${j}`, out);
        matar(p); await sleep(6000);
        const u = ultima(out);
        if (!u || !u.passou || u.abortado || u.erro || u.abaixo_do_minimo) { log(`${m.id}: para em ${j} (${u ? (u.erro || u.abortado || (u.passou ? 'geração < 9 tok/s' : 'falhou nos códigos')) : 'sem resultado'})`); break; }
      }
    } else {
      if (!m.cpt && m.pack === 'tiel' && cptQwen) m.cpt = cptQwen.toFixed(3);
      if (!m.cpt) m.cpt = m.pack === 'tiel' ? '2.7' : '2.5'; // estimativa por baixo: melhor sobrar janela do que estourar
      const p = subir(m, m.maxCtx);
      if (!await pronto()) { log(`${m.id}: não subiu`, p.fimLog()); fs.appendFileSync(out, JSON.stringify({ quando: new Date().toISOString(), rotulo: m.nome, erro: 'servidor não subiu', fim_log: p.fimLog() }) + '\n'); matar(p); await sleep(5000); continue; }
      log(`${m.id}: no ar (max-context ${m.maxCtx}), VRAM ${vram()} MiB, CPT ${m.cpt}`);
      for (const j of janelas) {
        await rodarTeste(m, [Math.floor(j * 0.9)], `${m.nome} · max-context ${m.maxCtx} · alvo ${Math.floor(j * 0.9)}`, out);
        const u = ultima(out);
        if (!u || !u.passou || u.abortado || u.erro || u.abaixo_do_minimo) { log(`${m.id}: para em ${j} (${u ? (u.erro || u.abortado || (u.passou ? 'geração < 9 tok/s' : 'falhou nos códigos')) : 'sem resultado'})`); break; }
      }
      matar(p); await sleep(8000);
    }
  }
  log('##### FIM');
})();
