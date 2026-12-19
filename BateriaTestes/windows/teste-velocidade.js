'use strict';
// Sobe o llama-server com os argumentos dados, faz 1 pedido de ~300 tokens, mostra a velocidade, a VRAM e as linhas de carga, e encerra.
// Uso: node teste-velocidade.js <rotulo> <args do llama-server...>
const fs = require('node:fs'), path = require('node:path'), { spawn, execFileSync } = require('node:child_process');
const engine = 'C:\\Modelos-GGUF\\llama-b13023', port = 8350;
const [label, ...args] = process.argv.slice(2);
const log = path.join(__dirname, 'resultados-rtx3060', 'velocidade-' + label + '.log');
const fd = fs.openSync(log, 'w');
const vram = () => execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const child = spawn(path.join(engine, 'llama-server.exe'), [...args, '--host', '127.0.0.1', '--port', String(port), '--parallel', '1'], { cwd: engine, stdio: ['ignore', fd, fd], windowsHide: true });
  let ok = false;
  for (let i = 0; i < 120; i++) { await sleep(1000); try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) { ok = true; break; } } catch { } if (child.exitCode !== null) break; }
  if (ok) {
    const v = vram(); const res = [], tgs = [];
    for (let i = 0; i < 2; i++) {
      const j = await (await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Explique em detalhes, em uns 300 tokens, como funciona um motor de indução trifásico.' }], max_tokens: 300, temperature: 0.3 }) })).json();
      res.push(`${j.timings.predicted_n} tok a ${j.timings.predicted_per_second.toFixed(1)} tok/s (prompt ${j.timings.prompt_per_second.toFixed(0)} tok/s)`);
      tgs.push(j.timings.predicted_per_second);
    }
    console.log(`${label}: VRAM ${v} MiB · ${res.join(' | ')}`);
    fs.appendFileSync(path.join(__dirname, 'resultados-rtx3060', 'velocidade.jsonl'), JSON.stringify({ label, vram: Number(v), tg: Math.max(...tgs), args }) + '\n');
  } else { console.log(`${label}: não subiu`); fs.appendFileSync(path.join(__dirname, 'resultados-rtx3060', 'velocidade.jsonl'), JSON.stringify({ label, tg: 0, args }) + '\n'); }
  child.kill(); await sleep(3000); fs.closeSync(fd);
  const lines = fs.readFileSync(log, 'utf8').split(/\r?\n/).filter(l => /offload|fit|layers|buffer size|CUDA0|free/i.test(l)).slice(0, 25);
  console.log(lines.join('\n'));
})();
