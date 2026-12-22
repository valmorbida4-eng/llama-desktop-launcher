// Simula a conferência: aceita só o campo em que dois leitores concordam. Uso: node conferencia.js
const L = require('fs').readFileSync(__dirname + '/resultados-visao.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const P = t => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch { return null } };
const alias = { 'Imagem PNG nítida': 'romaneio.png', 'Foto JPG degradada (inclinada, amarelada, JPEG 30%)': 'romaneio-foto.jpg' };
const S = {}; const add = (k, f) => { S[k] = {}; for (const j of L.filter(f)) if (!S[k][alias[j.caso] || j.caso] || j.rodada !== 2) S[k][alias[j.caso] || j.caso] = j; };
add('qwen4', j => j.modelo === 'qwen4' && !/4096/.test(j.config)); add('nuvem', j => j.modelo === 'qwen4-nuvem' && /sem racioc/.test(j.config)); add('nuvem-rac', j => j.modelo === 'qwen4-nuvem' && /padrão/.test(j.config));
add('gemma', j => j.modelo === 'gemma-e4b' && /1120/.test(j.config)); for (const o of ['chandra', 'paddle', 'lighton']) add(o, j => j.modelo === 'ocr-' + o);
const n = v => typeof v === 'number' ? String(v) : String(v).replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const G = { limpos: ['romaneio.png', 'romaneio-foto.jpg', 'nota-transporte.png'], gastos: ['nota-transporte-1-surrada.jpg', 'nota-transporte-2-muito-ruim.jpg', 'nota-transporte-3-xerox.jpg'], ampliados: ['nota-transporte-1-surrada-ampliada.png', 'nota-transporte-2-muito-ruim-ampliada.png', 'nota-transporte-3-xerox-ampliada.png'] };
for (const k of Object.keys(S)) console.log('sozinho', k.padEnd(10), Object.entries(G).map(([g, cs]) => { const r = cs.map(c => S[k][c]).filter(Boolean); return `${g}: ${r.reduce((a, j) => a + j.campos_ok, 0)} ok/${r.reduce((a, j) => a + j.errados, 0)} err (${r.length} doc)` }).join(' | '));
for (const [a, b] of [['qwen4', 'gemma'], ['qwen4', 'chandra'], ['qwen4', 'paddle'], ['qwen4', 'lighton'], ['gemma', 'chandra'], ['gemma', 'paddle'], ['nuvem-rac', 'gemma'], ['nuvem-rac', 'chandra']]) console.log('par', (a + '+' + b).padEnd(18), Object.entries(G).map(([g, cs]) => { let ok = 0, er = [], rev = 0;
  for (const c of cs) { const x = S[a][c], y = S[b][c]; if (!x || !y) continue; const p = P(x.resposta) || {}, q = P(y.resposta) || {}; for (const k of Object.keys(x.detalhe)) { if (p[k] == null || q[k] == null || n(p[k]) !== n(q[k])) rev++; else if (x.detalhe[k] === 'ok') ok++; else er.push(k + '=' + p[k]); } }
  return `${g}: ${ok} ok, ${er.length} err${er.length ? ' [' + er.join(', ') + ']' : ''}, ${rev} rev` }).join(' | '));
