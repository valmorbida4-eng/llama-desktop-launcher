#!/usr/bin/env node
// Teste de leitura de documentos por imagem contra um servidor JÁ NO AR (API OpenAI, com --mmproj). Windows e Linux, Node 18+, sem dependências.
// Uso: PORT=8350 MODELO="nome do modelo" CONFIG="motor, ajustes" OUT=saida.jsonl node teste-visao-servidor.js
// Variáveis: GRUPOS (romaneio,nota,ampliada; padrão: todos), RACIOCINIO=1 (não desliga o raciocínio), MAX_TOKENS (3000), TIMEOUT_S (300), KEY.
// Documentos fictícios com valores conhecidos. Mesmo pedido e mesma correção de resultados/rtx3060-laptop/visao/teste-visao.js.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const E = process.env, PORT = E.PORT || '8350', OUT = E.OUT || 'resultados-visao.jsonl', IMG = path.join(__dirname, 'img');
const GRUPOS = (E.GRUPOS || 'romaneio,nota,ampliada').split(',');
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

function post(body) { // node:http: o fetch desiste se os cabeçalhos passam de 300 s
  return new Promise((res, rej) => { const d = Buffer.from(JSON.stringify(body)), lim = Number(E.TIMEOUT_S || 300);
    const r = http.request({ host: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': d.length, ...(E.KEY ? { authorization: 'Bearer ' + E.KEY } : {}) } },
      m => { let s = ''; m.setEncoding('utf8'); m.on('data', x => s += x); m.on('end', () => { clearTimeout(t); try { res(JSON.parse(s)); } catch { rej(Error('resposta inválida: ' + s.slice(0, 200))); } }); });
    const t = setTimeout(() => r.destroy(Error('sem resposta em ' + lim + ' s')), lim * 1000); r.on('error', e => { clearTimeout(t); rej(e); }); r.end(d); });
}
const img = f => ({ type: 'image_url', image_url: { url: `data:image/${f.endsWith('.png') ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(IMG, f)).toString('base64') } });
const casos = [];
if (GRUPOS.includes('romaneio')) casos.push(
  ['PDF como texto (pdftotext)', [{ type: 'text', text: PEDIDO + '\n\nConteúdo do PDF:\n' + fs.readFileSync(path.join(IMG, 'romaneio.txt'), 'utf8') }], verdade],
  ['romaneio.png', [img('romaneio.png'), { type: 'text', text: PEDIDO }], verdade],
  ['romaneio-foto.jpg', [img('romaneio-foto.jpg'), { type: 'text', text: PEDIDO }], verdade]);
const notas = ['1-surrada', '2-muito-ruim', '3-xerox'];
if (GRUPOS.includes('nota')) for (const f of ['nota-transporte.png', ...notas.map(n => `nota-transporte-${n}.jpg`)]) casos.push([f, [img(f), { type: 'text', text: PEDIDO_NOTA }], NOTA]);
if (GRUPOS.includes('ampliada')) for (const n of notas) { const f = `nota-transporte-${n}-ampliada.png`; casos.push([f, [img(f), { type: 'text', text: PEDIDO_NOTA }], NOTA]); }
(async () => {
  const soma = { limpos: [0, 0, 0], gastos: [0, 0, 0] };
  for (const [nome, content, V] of casos) {
    const t0 = Date.now(); let j = {}, erro = '';
    try { j = await post({ model: 'modelo-local', max_tokens: Number(E.MAX_TOKENS || 3000), temperature: 0, messages: [{ role: 'user', content }], ...(E.RACIOCINIO === '1' ? {} : { chat_template_kwargs: { enable_thinking: false } }) }); erro = j.error?.message || ''; } catch (e) { erro = e.message; }
    const txt = j.choices?.[0]?.message?.content || ''; let dados = null; try { dados = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { }
    const n = nota(dados || {}, V), seg = +((Date.now() - t0) / 1000).toFixed(1), g = soma[/-[123]-/.test(nome) ? 'gastos' : 'limpos'];
    g[0] += n.campos_ok; g[1] += n.errados; g[2] += n.de;
    console.log(`${nome}: ${n.campos_ok}/${n.de} certos, ${n.nulos} em branco, ${n.errados} errados, ${seg} s ${erro}${!dados && !erro ? 'JSON inválido' : ''}`);
    fs.appendFileSync(OUT, JSON.stringify({ quando: new Date().toISOString(), modelo: E.MODELO || '', config: E.CONFIG || '', raciocinio: E.RACIOCINIO === '1', caso: nome, ...n, ...(dados ? {} : { sem_resposta: true }), segundos: seg, tg: j.timings?.predicted_per_second, uso: j.usage, finish: j.choices?.[0]?.finish_reason, erro, resposta: txt.slice(0, 3000) }) + '\n');
  }
  for (const [k, [a, b, c]] of Object.entries(soma)) if (c) console.log(`${k}: ${a} certos e ${b} errados de ${c}`);
})();
