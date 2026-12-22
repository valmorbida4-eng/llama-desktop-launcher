// Etapa 1: cada OCR (llama.cpp) transcreve as 9 imagens. Uso: node ocr-transcrever.js chandra|paddle|lighton
const fs = require('fs'), path = require('path'), { spawn, execSync } = require('child_process');
const B = 'C:/Modelos-GGUF/OCR/', id = process.argv[2], PORT = 8351, sleep = ms => new Promise(r => setTimeout(r, ms));
const PY = fs.existsSync(path.join(__dirname, 'chandra-prompts.txt')) ? fs.readFileSync(path.join(__dirname, 'chandra-prompts.txt'), 'utf8') : '';
const M = { chandra: ['Chandra2/chandra-ocr-2.Q4_K_M.gguf', 'Chandra2/chandra-ocr-2.mmproj-f16.gguf', PY], paddle: ['PaddleOCR-VL/PaddleOCR-VL-1.8-GGUF.gguf', 'PaddleOCR-VL/PaddleOCR-VL-1.8-GGUF-mmproj.gguf', 'OCR:'], lighton: ['LightOnOCR3/LightOnOCR-3-4B.Q4_K_M.gguf', 'LightOnOCR3/LightOnOCR-3-4B.mmproj-bf16.gguf', ''] }[id];
const F = ['romaneio.png', 'romaneio-foto.jpg', 'nota-transporte.png', 'nota-transporte-1-surrada.jpg', 'nota-transporte-2-muito-ruim.jpg', 'nota-transporte-3-xerox.jpg', 'nota-transporte-1-surrada-ampliada.png', 'nota-transporte-2-muito-ruim-ampliada.png', 'nota-transporte-3-xerox-ampliada.png'];
(async () => {
  const err = []; const p = spawn('C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe', ['-m', B + M[0], '--mmproj', B + M[1], '-ngl', '99', '-c', '12288', '--parallel', '1', '--jinja', '--host', '127.0.0.1', '--port', String(PORT)], { stdio: ['ignore', 'ignore', 'pipe'] });
  let morto = false; p.on('exit', () => morto = true); p.stderr.on('data', d => { err.push(String(d)); if (err.length > 400) err.shift(); });
  let ok = false; for (let i = 0; i < 120 && !ok && !morto; i++) { try { ok = (await fetch(`http://127.0.0.1:${PORT}/health`)).ok } catch { } if (!ok) await sleep(1000); }
  if (!ok) { console.log(id, 'NÃO SUBIU', err.join('').slice(-1500)); if (!morto) p.kill(); return; }
  const out = {};
  for (const f of F) { const t0 = Date.now();
    const c = [{ type: 'image_url', image_url: { url: `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(__dirname, f)).toString('base64') } }]; if (M[2]) c.push({ type: 'text', text: M[2] });
    const r = await (await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ max_tokens: 2500, temperature: 0, messages: [{ role: 'user', content: c }], chat_template_kwargs: { enable_thinking: false } }) })).json();
    const m = r.choices?.[0]; out[f] = { texto: m?.message?.content || '', segundos: +((Date.now() - t0) / 1000).toFixed(1), uso: r.usage, fim: m?.finish_reason, erro: r.error?.message };
    console.log(id, f, out[f].segundos + 's', r.usage?.prompt_tokens + '+' + r.usage?.completion_tokens, out[f].fim, out[f].erro || ''); }
  fs.writeFileSync(path.join(__dirname, `ocr-${id}.json`), JSON.stringify(out, null, 1));
  console.log('VRAM', execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader').toString().trim()); p.kill();
})();
