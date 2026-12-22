// Teste de extração: romaneio em PNG, em "foto" JPG degradada e em PDF (texto via pdftotext). Tiel no PolyStrata com o leitor de imagem.
const fs = require('fs'), path = require('path'), { spawn, execSync } = require('child_process');
const PS = 'C:\\PolyStrata-0.2.20-poly.16', PORT = '8350', D = __dirname;
const VGPU = process.env.VGPU === '1', VTOK = process.env.VTOK || '1024', CTX = process.env.CTX || '32768';
// MOTOR=llama roda no llama.cpp (llama-server + mmproj); MODELO=gemma-e4b | qwen4
const MOTOR = process.env.MOTOR || 'poly', MODELO = process.env.MODELO || 'tiel';
const LLAMA = 'C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe';
const LMOD = {
  'gemma-e4b': { nome: 'Gemma 4 E4B Q4_K_M', args: ['-m', 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-E4B-it-Q4_K_M.gguf', '--mmproj', 'C:\\Modelos-GGUF\\Gemma4\\mmproj-F16.gguf', '-fit', 'on', '-fitt', '128', '-fa', 'on'] },
  'qwen4': { nome: 'Qwen4 35B-A3B UD-IQ4_XS', args: ['-m', 'C:\\Modelos-GGUF\\Qwen4-35B-A3B\\Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf', '--mmproj', 'C:\\Modelos-GGUF\\Qwen4-35B-A3B\\mmproj-F16.gguf', '-fit', 'on', '-fitt', '256', '-fa', 'on'] },
};
const IMGMAX = process.env.IMGMAX; // --image-max-tokens no llama.cpp (só modelos de resolução dinâmica)
const ROT = MOTOR === 'llama' ? `llama.cpp b13023 · ${LMOD[MODELO].nome} · mmproj F16 ${process.env.MMPROJ_CPU ? 'CPU' : 'GPU'}${IMGMAX ? ' · image-max-tokens ' + IMGMAX : ''} · sem raciocínio`
  : `vision ${VGPU ? 'GPU' : 'CPU'} · max_tokens ${VTOK}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const verdade = { numero: '48217', unidade: 'palotina ii', data: '14/03/2026', hora: '07:42', placa: 'QTR-4F82', produto: 'soja', safra: '2025/2026',
  peso_bruto_kg: 41380, tara_kg: 15120, peso_liquido_kg: 26260, umidade_pct: 15.8, impureza_pct: 1.4, avariados_pct: 3.2,
  desconto_umidade_kg: 551, desconto_impureza_kg: 105, peso_liquido_final_kg: 25604, sacas: 426.73, silo: 'S-07' };
const NOTA = { numero: '71554', data_emissao: '09/02/2026', placa_cavalo: 'AXB-2J47', placa_carreta: 'MKT-9C13', motorista: 'ferreira', produto: 'milho', remetente: 'santa clara', destinatario: 'paranagu',
  peso_kg: 37450, valor_mercadoria: 48312.5, frete_por_tonelada: 142, valor_frete: 5317.9, pedagio: 386.4, peso_chegada_kg: 37180, quebra_kg: 270, recebido_por: 'marcos', lacre: '88213' };
const PEDIDO_NOTA = `Extraia os dados deste conhecimento de transporte (pode estar gasto, manchado ou mal escaneado) e responda SOMENTE com um JSON com as chaves:
numero, data_emissao, placa_cavalo, placa_carreta, motorista, produto, remetente, destinatario, peso_kg, valor_mercadoria, frete_por_tonelada, valor_frete, pedagio,
peso_chegada_kg (anotado à mão), quebra_kg (anotado à mão), recebido_por, lacre, quebra_acima_da_tolerancia (true/false, tolerância de 0,25% do peso).
Números como número JSON (ponto decimal, sem separador de milhar). Se um campo estiver ilegível, use null: NÃO invente valores.`;
const PEDIDO = `Extraia os dados deste romaneio de recebimento de grãos e responda SOMENTE com um JSON com as chaves:
numero, unidade, data, hora, placa, produto, safra, peso_bruto_kg, tara_kg, peso_liquido_kg, umidade_pct, impureza_pct, avariados_pct,
desconto_umidade_kg, desconto_impureza_kg, peso_liquido_final_kg, sacas, silo, confere (true se peso líquido menos os descontos dá o peso líquido final e as sacas batem com peso final / 60).
Números como número JSON (ponto decimal, sem separador de milhar).`;
const num = v => typeof v === 'number' ? v : parseFloat(String(v).replace(/\./g, '').replace(',', '.'));
function nota(j, V = verdade) {
  const r = {}; let ok = 0, nulos = 0;
  for (const [k, v] of Object.entries(V)) {
    if (j && (j[k] === null || j[k] === undefined || j[k] === '')) { r[k] = 'ilegível (null)'; nulos++; continue; }
    let g = j?.[k], bom; const iso = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(g)); if (iso) g = `${iso[3]}/${iso[2]}/${iso[1]}`; // data ISO também vale
    if (typeof v === 'number') bom = Math.abs(num(g) - v) < 0.011; else bom = String(g ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.\s]/g, '').includes(v.toLowerCase().replace(/[.\s]/g, ''));
    r[k] = bom ? 'ok' : `ERRO(${g})`; if (bom) ok++;
  }
  return { campos_ok: ok, nulos, errados: Object.keys(V).length - ok - nulos, de: Object.keys(V).length, confere: j?.confere ?? j?.quebra_acima_da_tolerancia, detalhe: r };
}
function cfg() {
  const f = path.join(D, 'tiel-visao.json'), e = PS.replace(/\\/g, '/');
  fs.writeFileSync(f, JSON.stringify({ exe: e + '/engine/strata-poly.exe', args: ['--model', 'C:/Modelos-GGUF/Tiel/Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf', '--max-context', CTX, '--vram-pool', '--vram-reserve-mib', '256'],
    cwd: e + '/engine', tokenizer: e + '/packs/tiel/tokenizer', model_name: 'modelo-local', arch: 'qwen35moe', lib_dirs: [e + '/engine'], parallel: 1, log: path.join(D, 'tiel-visao.engine.log').replace(/\\/g, '/'),
    vision: { exe: e + '/engine/strata-vision.exe', mmproj: 'C:/Modelos-GGUF/Tiel/mmproj-BF16.gguf', model: 'C:/Modelos-GGUF/Tiel/Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf', gpu: VGPU, max_tokens: Number(VTOK), ...(VGPU ? {} : { threads: 8 }) } }, null, 1));
  return f;
}
async function perguntar(conteudo) {
  const t0 = Date.now();
  const r = await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'modelo-local', max_tokens: 3000, temperature: 0, messages: [{ role: 'user', content: conteudo }], ...(MOTOR === 'llama' ? { chat_template_kwargs: { enable_thinking: false } } : {}) }), signal: AbortSignal.timeout(900000) });
  const j = await r.json(); const s = (Date.now() - t0) / 1000;
  const txt = j.choices?.[0]?.message?.content || ''; let dados = null;
  try { dados = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { }
  return { segundos: +s.toFixed(1), status: r.status, erro: j.error?.message, uso: j.usage, dados, resposta: txt.slice(0, 1500) };
}
(async () => {
  const p = MOTOR === 'llama'
    ? spawn(LLAMA, [...LMOD[MODELO].args, '-c', CTX, '--host', '127.0.0.1', '--port', PORT, '--parallel', '1', '--jinja', ...(process.env.MMPROJ_CPU ? ['--no-mmproj-offload'] : []), ...(IMGMAX ? ['--image-max-tokens', IMGMAX] : [])], { stdio: ['ignore', 'ignore', 'pipe'] })
    : spawn(PS + '\\.venv\\Scripts\\python.exe', [PS + '\\src\\simplexai-labs-PolyStrata-081a925\\terminal\\serve\\server.py', '--engine', 'strata', '--config', cfg(), '--host', '127.0.0.1', '--port', PORT, '--no-api-key', '--tokenizer', PS + '\\packs\\tiel\\tokenizer'],
    { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, STRATA_WDDM_MARGIN_MIB: '256' } });
  const err = []; p.stderr.on('data', d => { err.push(String(d)); if (err.length > 300) err.shift(); });
  let ok = false; for (let i = 0; i < 600 && !ok; i++) { try { ok = (await fetch(`http://127.0.0.1:${PORT}/v1/models`)).ok; } catch { } if (!ok) await sleep(1000); }
  if (!ok) { console.log('não subiu', err.join('').slice(-1500)); execSync(`taskkill /PID ${p.pid} /T /F`); return; }
  const img = f => ({ type: 'image_url', image_url: { url: `data:image/${f.endsWith('.png') ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(D, f)).toString('base64') } });
  const casos = process.env.DOC === 'nota' ? (process.env.AMPLIADA ? ['nota-transporte-1-surrada-ampliada.png', 'nota-transporte-2-muito-ruim-ampliada.png', 'nota-transporte-3-xerox-ampliada.png'] : ['nota-transporte.png', 'nota-transporte-1-surrada.jpg', 'nota-transporte-2-muito-ruim.jpg', 'nota-transporte-3-xerox.jpg']).map(f => [f, [img(f), { type: 'text', text: PEDIDO_NOTA }], NOTA]) : [
    ['PDF como texto (pdftotext)', [{ type: 'text', text: PEDIDO + '\n\nConteúdo do PDF:\n' + fs.readFileSync(path.join(D, 'romaneio.txt'), 'utf8') }]],
    ['Imagem PNG nítida', [img('romaneio.png'), { type: 'text', text: PEDIDO }]],
    ['Foto JPG degradada (inclinada, amarelada, JPEG 30%)', [img('romaneio-foto.jpg'), { type: 'text', text: PEDIDO }]],
  ];
  const out = [];
  for (const [nome, c, V] of casos) {
    const r = await perguntar(c); const n = nota(r.dados, V);
    console.log(`\n== ${nome}: ${n.campos_ok}/${n.de} campos certos, ${n.nulos} ilegíveis, ${n.errados} errados · conferência=${n.confere} · ${r.segundos} s · ${r.status} ${r.erro || ''}`);
    console.log(Object.entries(n.detalhe).filter(([, v]) => v !== 'ok').map(([k, v]) => `${k}: ${v}`).join(' | ') || 'todos certos');
    out.push({ quando: new Date().toISOString(), modelo: MOTOR === 'llama' ? MODELO : 'tiel', config: ROT, caso: nome, ...n, segundos: r.segundos, uso: r.uso, erro: r.erro, resposta: r.resposta });
  }
  fs.appendFileSync(path.join(D, 'resultados-visao.jsonl'), out.map(o => JSON.stringify(o)).join('\n') + '\n');
  console.log('\n--- log do servidor (visão):'); console.log(err.join('').split('\n').filter(l => /vision|picture|image|READY|reader|mmproj|clip|n_tokens|offload/i.test(l)).slice(-12).join('\n'));
  execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: 'ignore' });
})();
