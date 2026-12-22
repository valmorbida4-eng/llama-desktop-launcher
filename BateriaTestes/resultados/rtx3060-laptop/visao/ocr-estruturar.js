// Etapa 2: o Qwen4 local (texto, sem raciocínio) monta o JSON a partir das transcrições; depois lê 2 imagens COM raciocínio, para comparar com a nuvem.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), PORT = 8351, sleep = ms => new Promise(r => setTimeout(r, ms));
const src = fs.readFileSync(path.join(__dirname, 'teste-visao.js'), 'utf8');
const { verdade, NOTA, PEDIDO_NOTA, PEDIDO, nota } = new Function(src.slice(src.indexOf('const verdade'), src.indexOf('function cfg()')) + ';return {verdade,NOTA,PEDIDO_NOTA,PEDIDO,nota}')();
const Q = 'C:/Modelos-GGUF/Qwen4-35B-A3B/';
(async () => {
  const p = spawn('C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe', ['-m', Q + 'Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf', '--mmproj', Q + 'mmproj-F16.gguf', '-fit', 'on', '-fitt', '256', '-fa', 'on', '-c', '32768', '--parallel', '1', '--jinja', '--host', '127.0.0.1', '--port', String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 180; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) break } catch { } await sleep(1000); }
  const ask = async (modelo, config, caso, content, pensar, max) => { const t0 = Date.now(), rom = caso.startsWith('romaneio');
    let r; try { r = await (await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ max_tokens: max, temperature: 0, messages: [{ role: 'user', content }], chat_template_kwargs: { enable_thinking: pensar } }), signal: AbortSignal.timeout(660000) })).json(); } catch (e) { r = { error: { message: String(e.message) } }; }
    const txt = r.choices?.[0]?.message?.content || ''; let j = null; try { j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { }
    const n = nota(j, rom ? verdade : NOTA), s = +((Date.now() - t0) / 1000).toFixed(1);
    console.log(modelo.padEnd(18), caso.padEnd(42), j ? `${n.campos_ok}/${n.de} ok, ${n.nulos} null, ${n.errados} err` : 'SEM JSON ' + (r.error?.message || r.choices?.[0]?.finish_reason), s + 's', r.usage?.completion_tokens);
    fs.appendFileSync(path.join(__dirname, 'resultados-visao.jsonl'), JSON.stringify({ quando: new Date().toISOString(), modelo, config, caso, ...n, sem_json: !j, segundos: s, uso: r.usage, erro: r.error?.message, resposta: txt.slice(0, 1500) }) + '\n'); };
  for (const id of ['chandra', 'paddle', 'lighton']) { const O = JSON.parse(fs.readFileSync(path.join(__dirname, `ocr-${id}.json`)));
    for (const [f, o] of Object.entries(O)) { const rom = f.startsWith('romaneio'), t = o.texto.replace(/ data-bbox="[^"]*"/g, '');
      await ask('ocr-' + id, `llama.cpp · OCR ${id} + Qwen4 local monta o JSON (sem raciocínio)${o.fim === 'length' ? ' · OCR em repetição' : ''}`, f, (rom ? PEDIDO : PEDIDO_NOTA) + '\n\nTranscrição do documento feita por OCR (pode ter erros ou repetições):\n' + t.slice(0, 4000), false, 1200); } }
  for (const f of ['nota-transporte-1-surrada-ampliada.png', 'nota-transporte-3-xerox-ampliada.png'])
    await ask('qwen4-raciocinio', 'llama.cpp b13023 · Qwen4 UD-IQ4_XS local · com raciocínio', f, [{ type: 'image_url', image_url: { url: `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(__dirname, f)).toString('base64') } }, { type: 'text', text: PEDIDO_NOTA }], true, 16000);
  p.kill(); console.log('FIM');
})();
