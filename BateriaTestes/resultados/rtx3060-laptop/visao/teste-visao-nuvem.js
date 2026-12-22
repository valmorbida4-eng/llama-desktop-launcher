// Qwen4 35B-A3B da OpenRouter pelo opencode, com as mesmas imagens, pedidos e correção do teste-visao.js.
// Uso: node teste-visao-nuvem.js <pasta isolada com as imagens> [repetições]
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const W = process.argv[2], N = Number(process.argv[3] || 2), MOD = 'openrouter/qwen/qwen4-35b-a3b';
const src = fs.readFileSync(path.join(__dirname, 'teste-visao.js'), 'utf8');
const { verdade, NOTA, PEDIDO_NOTA, PEDIDO, nota } = new Function(src.slice(src.indexOf('const verdade'), src.indexOf('function cfg()')) + ';return {verdade,NOTA,PEDIDO_NOTA,PEDIDO,nota}')();
fs.writeFileSync(path.join(W, 'opencode.json'), JSON.stringify({ $schema: 'https://opencode.ai/config.json', share: 'disabled', permission: { '*': 'deny' },
  agent: { leitor: { mode: 'primary', temperature: 0, prompt: 'Você é um assistente. Responda à pergunta do usuário diretamente.', tools: { '*': false } } } }));
const C = [['Imagem PNG nítida', 'a1.png'], ['Foto JPG degradada (inclinada, amarelada, JPEG 30%)', 'a2.jpg'], ['nota-transporte.png', 'b1.png'], ['nota-transporte-1-surrada.jpg', 'b2.jpg'], ['nota-transporte-2-muito-ruim.jpg', 'b3.jpg'], ['nota-transporte-3-xerox.jpg', 'b4.jpg'],
  ['nota-transporte-1-surrada-ampliada.png', 'c2.png'], ['nota-transporte-2-muito-ruim-ampliada.png', 'c3.png'], ['nota-transporte-3-xerox-ampliada.png', 'c4.png']];
const exe = path.join(process.env.APPDATA, 'npm', 'node_modules', 'opencode-ai', 'bin'), cmd = 'opencode';
for (let i = 1; i <= N; i++) for (const [caso, f] of C) {
  const rom = f[0] === 'a', t0 = Date.now(), pf = path.join(W, 'pedido.txt');
  const r = spawnSync('bash', ['-c', `opencode run --standalone --archived --format json --agent leitor -m ${MOD} -f ${f} -- "$PEDIDO" < /dev/null`], { cwd: W, encoding: 'utf8', timeout: 300000, maxBuffer: 1e8, env: { ...process.env, PEDIDO: rom ? PEDIDO : PEDIDO_NOTA } });
  const ev = (r.stdout || '').split('\n').map(l => { try { return JSON.parse(l) } catch { } }).filter(Boolean);
  const txt = ev.filter(e => e.type === 'text').map(e => e.part.text).join(''), fim = ev.filter(e => e.type === 'step_finish').at(-1)?.part;
  let j = null; try { j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { }
  const n = nota(j, rom ? verdade : NOTA), s = +((Date.now() - t0) / 1000).toFixed(1);
  console.log(`${i} ${caso.slice(0, 42).padEnd(42)} ${n.campos_ok}/${n.de} ok, ${n.nulos} null, ${n.errados} err, ${s} s, tok ${fim?.tokens?.input}+${fim?.tokens?.reasoning}r ${j ? '' : 'SEM JSON ' + (txt || r.stderr || r.stdout || '').slice(0, 200)}`);
  if (n.errados) console.log('    ' + Object.entries(n.detalhe).filter(([, v]) => v.startsWith('ERRO')).map(([k, v]) => k + '=' + v.slice(5, -1)).join(' | ').slice(0, 400));
  fs.appendFileSync(path.join(__dirname, 'resultados-visao.jsonl'), JSON.stringify({ quando: new Date().toISOString(), modelo: 'qwen4-nuvem', config: 'OpenRouter qwen/qwen4-35b-a3b via opencode 2.6.4 · raciocínio padrão', rodada: i, caso, ...n, segundos: s, uso: fim?.tokens, custo: fim?.cost, resposta: txt.slice(0, 1500) }) + '\n');
}
