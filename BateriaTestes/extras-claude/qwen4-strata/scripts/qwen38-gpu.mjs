// Sobe o Qwen3.8 (Strata) como chat pela API de controle, mede 3 pedidos e para. Uso: node qwen38-gpu.mjs <rotulo>
import fs from 'node:fs';
const A = process.env.APPDATA + '\\llama-desktop-launcher\\';
const TOK = fs.readFileSync(A + 'control-api-token.txt', 'utf8').trim();
const KEY = fs.readFileSync(A + 'server-api-key.txt', 'utf8').trim();
const LOG = process.env.LOCALAPPDATA + '\\Strata\\launch\\benchmark-qwen38-q2.engine.log';
const C = 'http://127.0.0.1:8787/v1/control';
const ctl = (p, b) => fetch(C + p, { method: b ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }).then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) }));
const rot = process.argv[2] || 'teste';
const ini = fs.statSync(LOG).size;
const t0 = Date.now();
const s = await ctl('/start', { role: 'chat', model_id: 'm_cfdea742761644ca' });
console.log(rot, 'start', s.ok, Math.round((Date.now() - t0) / 1000) + 's', s.ok ? '' : JSON.stringify(s.j));
const st = (await ctl('/state')).j.servers.chat;
const PEDIDOS = [
  'Explique em 5 frases o que é um trocador de calor a placas.',
  'Escreva uma função Python que recebe uma lista de números e devolve a média e o desvio padrão, sem bibliotecas.',
  'Liste 6 cuidados de segurança ao entrar em um silo de grãos.',
];
const res = [];
if (st) for (const p of PEDIDOS) {
  const t = Date.now();
  const r = await fetch(`http://127.0.0.1:${st.port}/v1/chat/completions`, { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: st.api_model, messages: [{ role: 'user', content: p }], max_tokens: 300, temperature: 0 }) }).then((x) => x.json());
  const n = r.usage?.completion_tokens || 0, ms = Date.now() - t;
  res.push({ tokens: n, s: +(ms / 1000).toFixed(1), tok_s: +(n / (ms / 1000)).toFixed(1) });
}
const novo = fs.readFileSync(LOG, 'utf8').slice(ini);
const linhas = novo.split('\n').filter((l) => /expert cache \d+ slots|GiB is free|VRAM free with everything|without the draft|generated in/.test(l));
await ctl('/stop', { role: 'chat' });
const out = { rotulo: rot, pedidos: res, log: linhas.map((l) => l.trim().slice(0, 220)) };
fs.writeFileSync(`qwen38-gpu-${rot}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
