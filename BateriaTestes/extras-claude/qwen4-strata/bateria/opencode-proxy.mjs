// Proxy OpenAI-compatível que repassa cada pedido para `opencode run -m <modelo>`.
// Permite rodar bench.mjs e qwen4-teste.mjs sem mudar nada contra modelos da nuvem.
// Uso: OC_MODEL=openrouter/qwen/qwen4-35b-a3b PORT=18300 node opencode-proxy.mjs
import http from 'node:http'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const EXE = path.join(process.env.APPDATA, 'npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe');
const MODEL = process.env.OC_MODEL; const PORT = +(process.env.PORT || 18300);
const CWD = path.join(os.tmpdir(), 'oc-vazio'); fs.mkdirSync(CWD, { recursive: true });

function rodar(msg) {
  return new Promise((ok, fail) => {
    const p = spawn(EXE, ['run', '-m', MODEL, '--format', 'json', '--archived', msg], { cwd: CWD, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    const tm = setTimeout(() => p.kill(), 900000);
    p.on('close', () => {
      clearTimeout(tm); let text = '', out_t = 0, reas = 0, cost = 0;
      for (const l of out.split('\n')) { let j; try { j = JSON.parse(l); } catch { continue; }
        if (j.type === 'text') text += j.part.text;
        if (j.type === 'step_finish') { out_t += j.part.tokens?.output || 0; reas += j.part.tokens?.reasoning || 0; cost += j.part.cost || 0; }
        if (j.type === 'error') err += JSON.stringify(j.error || j); }
      if (!text && err) return fail(new Error(err.slice(0, 500)));
      ok({ text, toks: out_t + reas, reas, cost });
    });
  });
}

http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url.startsWith('/v1/models')) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: MODEL }] })); }
  let body = ''; for await (const c of req) body += c;
  try {
    const b = JSON.parse(body);
    const msg = b.messages.map((m) => (m.role === 'system' ? `Instruções: ${m.content}\n\n` : m.content)).join('');
    // Com stream, manda o cabeçalho já e um comentário a cada 20 s, para o cliente não desistir esperando.
    let ka = null; if (b.stream) { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); ka = setInterval(() => res.write(': aguardando\n\n'), 20000); }
    const t0 = Date.now(); let r; try { r = await rodar(msg); } finally { clearInterval(ka); }
    const secs = (Date.now() - t0) / 1000;
    const usage = { completion_tokens: r.toks, reasoning_tokens: r.reas, cost: r.cost };
    console.log(new Date().toISOString(), MODEL, secs.toFixed(1) + 's', r.toks, 'tok', '$' + r.cost.toFixed(5));
    if (b.stream) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: r.text }, finish_reason: 'stop' }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage })}\n\ndata: [DONE]\n\n`); return res.end();
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage }));
  } catch (e) {
    console.log(new Date().toISOString(), MODEL, 'ERRO', String(e.message || e).slice(0, 300));
    if (res.headersSent) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '' }, finish_reason: 'error' }] })}\n\ndata: [DONE]\n\n`); return res.end(); }
    res.statusCode = 500; res.end(JSON.stringify({ error: { message: String(e.message || e) } })); }
}).listen(PORT, '127.0.0.1', () => console.log('proxy', MODEL, PORT));
