// Versão em paralelo do teste-visao-nuvem.js, sem raciocínio (reasoning.enabled=false). Uso: node nuvem-par.js <pasta isolada com opencode.json e imagens> [repetições]
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const W = process.argv[2], N = Number(process.argv[3] || 2);
const src = fs.readFileSync(path.join(__dirname, 'teste-visao.js'), 'utf8');
const { verdade, NOTA, PEDIDO_NOTA, PEDIDO, nota } = new Function(src.slice(src.indexOf('const verdade'), src.indexOf('function cfg()')) + ';return {verdade,NOTA,PEDIDO_NOTA,PEDIDO,nota}')();
const s2 = fs.readFileSync(path.join(__dirname, 'teste-visao-nuvem.js'), 'utf8'); const C = eval(s2.slice(s2.indexOf('const C = ') + 10, s2.indexOf('const exe') ).trim().replace(/;$/, ''));
const um = ([i, caso, f]) => new Promise(ok => { const rom = f[0] === 'a', t0 = Date.now(); let o = '';
  const p = spawn('bash', ['-c', `timeout 150 opencode run --standalone --archived --format json --agent leitor -m openrouter/qwen/qwen4-35b-a3b -f ${f} -- "$PEDIDO" < /dev/null 2>&1`], { cwd: W, env: { ...process.env, PEDIDO: rom ? PEDIDO : PEDIDO_NOTA } });
  p.stdout.on('data', d => o += d); p.on('close', () => { const ev = o.split('\n').map(l => { try { return JSON.parse(l) } catch { } }).filter(Boolean);
    const txt = ev.filter(e => e.type === 'text').map(e => e.part.text).join(''), fim = ev.filter(e => e.type === 'step_finish').at(-1)?.part; let j = null; try { j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { }
    const n = nota(j, rom ? verdade : NOTA), s = +((Date.now() - t0) / 1000).toFixed(1);
    console.log(`${i} ${caso.slice(0, 42).padEnd(42)} ${n.campos_ok}/${n.de} ok, ${n.nulos} null, ${n.errados} err, ${s} s, rac ${fim?.tokens?.reasoning} ${j ? '' : 'SEM JSON ' + (txt || o).slice(0, 200)}`);
    fs.appendFileSync(path.join(__dirname, 'resultados-visao.jsonl'), JSON.stringify({ quando: new Date().toISOString(), modelo: 'qwen4-nuvem', config: 'OpenRouter qwen/qwen4-35b-a3b via opencode 2.6.4 · sem raciocínio', rodada: i, caso, ...n, segundos: s, uso: fim?.tokens, custo: fim?.cost, resposta: txt.slice(0, 1500) }) + '\n'); ok(); }); });
(async () => { const q = []; for (let i = 1; i <= N; i++) for (const c of C) q.push([i, ...c]); await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) await um(q.shift()); })); })();
