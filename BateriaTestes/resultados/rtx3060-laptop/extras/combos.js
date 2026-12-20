// Combinações: principal sozinho, + decisor lev (CPU, 4K) e trio (+ revisora Gemma 4 E4B na CPU, 8K).
// Argumentos do decisor/revisor gerados por core.argsForModel com as configurações do launcher; motor = roleEngines do launcher.
const { spawn, execSync } = require('node:child_process'), os = require('node:os'), path = require('node:path');
const PS = 'C:\\PolyStrata-0.2.20-poly.16', PY = PS + '\\.venv\\Scripts\\python.exe', TERM = PS + '\\' + require('fs').readFileSync(PS + '\\terminal.path', 'utf8').trim().replace(/\//g, '\\');
const ENG_DEC = path.join(process.env.APPDATA, 'llama-desktop-launcher', 'engines', '1795466593899', 'llama-server.exe');
const ENG_REV = path.join(process.env.APPDATA, 'llama-desktop-launcher', 'engines', '1795483077650', 'llama-server.exe');
const poly = (cfg, tok) => [PY, [TERM + '\\serve\\server.py', '--engine', 'strata', '--config', PS + '\\' + cfg, '--host', '127.0.0.1', '--port', '8350', '--no-api-key', '--tokenizer', PS + '\\packs\\' + tok + '\\tokenizer'], { cwd: PS, env: { ...process.env, STRATA_WDDM_MARGIN_MIB: '256' } }];
const PRINC_ALL = {
  'Tiel (PolyStrata, 16K)': poly('tiel-16k.json', 'tiel'),
  'Qwen4 (llama.cpp, 16K, MTP)': ['C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe', ['-m','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf','-fit','on','-c','16384','-fitt','256','-fa','on','--spec-type','draft-mtp','-md','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\mtp-Qwen4-35B-A3B-Q8_0.gguf','--spec-draft-n-max','2','--host','127.0.0.1','--port','8350','--parallel','1'], {}],
  'Inkling 2 (PolyStrata, 16K)': poly('inkling2-6gb.json', 'inkling2'),
};
const PRINC = Object.fromEntries(Object.entries(PRINC_ALL).filter(([k]) => !process.env.SO || k.startsWith(process.env.SO)));
const DEC = [ENG_DEC, ['-m','C:\\Modelos-GGUF\\Auxiliares\\lev-Q4_K_M.gguf','-c','4096', ...(process.env.IGPU ? ['-dev','Vulkan0','-ngl','99'] : ['-dev','none','-ngl','0']),'--host','127.0.0.1','--port','8352','--parallel','1'], {}];
const REV = [ENG_REV, ['-m','C:\\Modelos-GGUF\\Gemma4\\gemma-4-E4B-it-Q4_K_M.gguf','-c','8192','-fit','off', ...(process.env.IGPU ? ['-dev','Vulkan0','-ngl','99'] : ['-dev','none','-ngl','0']),'--host','127.0.0.1','--port','8351','--parallel','1'], {}];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vram = () => execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits').toString().trim();
const start = ([exe, args, o]) => spawn(exe, args, { stdio: 'ignore', ...o });
const stop = p => { try { execSync(`taskkill /T /F /PID ${p.pid}`, { stdio: 'ignore' }); } catch {} };
async function pronto(port, s = 300) { for (let i = 0; i < s; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/v1/models`); if (r.ok) return true; } catch {} await sleep(1000); } return false; }
const chat = (port, content, max) => fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'modelo-local', messages: [{ role: 'user', content }], max_tokens: max }) }).then(r => r.json());
async function tg(port) { await chat(port, 'Diga oi.', 16); const v = []; for (const q of ['Explique em 6 frases como funciona um silo de grãos.', 'Escreva uma função Python que soma os números pares de uma lista e explique.']) { const r = await chat(port, q, 300); v.push(Number(r.timings?.predicted_per_second || 0).toFixed(1)); } return v.join(' e '); }
async function latDec() { const body = { state: 'Pedido do usuário: corrija o erro desta função Python que soma uma lista.', questions: { teste: { type: 'choice', instructions: 'Que tipo de tarefa é esta?', criteria: { codigo: 'programação ou correção de código', texto: 'redação, resumo ou tradução', conta: 'cálculo ou matemática' } } } };
  const ask = () => fetch('http://127.0.0.1:8352/v1/systemone', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
  let last = await ask(); const t = []; for (let i = 0; i < 5; i++) { const t0 = Date.now(); last = await ask(); t.push(Date.now() - t0); } t.sort((a, b) => a - b); return t[2] + ' ms (' + t[0] + '–' + t[4] + ') ' + JSON.stringify(last.answers?.teste || last).slice(0, 160); }
(async () => {
  for (const [nome, spec] of Object.entries(PRINC)) {
    for (const arranjo of (process.env.ARRANJOS || 'sozinho,+ decisor,trio').split(',')) {
      const procs = [start(spec)];
      if (!await pronto(8350)) { console.log(JSON.stringify({ principal: nome, arranjo, erro: 'principal não subiu' })); procs.forEach(stop); await sleep(5000); continue; }
      if (arranjo !== 'sozinho') { procs.push(start(DEC)); await pronto(8352); }
      if (arranjo === 'trio') { procs.push(start(REV)); await pronto(8351); }
      const l = { principal: nome, arranjo, vram_MiB: vram(), ram_livre_GB: (os.freemem() / 1073741824).toFixed(1) };
      l.principal_tok_s = await tg(8350);
      if (arranjo !== 'sozinho') l.decisor_ms = await latDec();
      if (arranjo === 'trio') l.revisor_tok_s = await tg(8351);
      l.principal_depois = await tg(8350);
      console.log(JSON.stringify(l));
      procs.reverse().forEach(stop); await sleep(8000);
    }
  }
})();
