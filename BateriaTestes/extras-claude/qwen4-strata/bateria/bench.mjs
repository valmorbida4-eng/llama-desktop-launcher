// Bateria de testes para modelos locais.
// Modo GGUF: sobe cada .gguf no llama-server do Llama Desktop Launcher.
// Modo externo (EXTERNAL_LABEL=nome PORT=18180 MODEL_NAME=...): testa um servidor OpenAI já rodando (ex.: Strata).
// Em outra máquina: LLAMA_SERVER=<caminho do llama-server> MODELS_DIR=<pasta dos .gguf> PYTHON=<python>.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';

const EXT = process.env.EXTERNAL_LABEL;
const ENGINE = process.env.LLAMA_SERVER || path.join(process.env.APPDATA || '', 'llama-desktop-launcher', 'engines', process.env.ENGINE_ID || '1795484005536', 'llama-server.exe');
const MODELS_DIR = EXT ? null : (process.env.MODELS_DIR || (() => { throw new Error('Defina MODELS_DIR com a pasta dos .gguf'); })());
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const PORT = Number(process.env.PORT || 18999);
const HOST = process.env.HOST || '127.0.0.1';
const only = process.argv.slice(2);
const models = EXT ? [EXT] : fs.readdirSync(MODELS_DIR).filter(f => f.endsWith('.gguf'))
  .filter(f => !only.length || only.some(o => f.toLowerCase().includes(o.toLowerCase())));

const lastNumber = s => { const m = s.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').match(/-?\d+(?:[.,]\d+)?/g); return m ? Number(m.at(-1).replace(',', '.')) : NaN; };
const codeBlock = s => { const m = s.match(/```[a-zA-Z]*\n([\s\S]*?)```/); return m ? m[1] : s; };

const TESTS = [
  { id: 'aritmetica', prompt: 'Uma cooperativa recebeu 3.450 kg de soja na segunda, 2.875 kg na terça e vendeu 4.100 kg na quarta. Quantos kg restaram? Responda apenas com o número final.',
    check: r => lastNumber(r) === 2225 },
  { id: 'energia', prompt: 'Um motor de 15 kW funciona 8 horas por dia durante 22 dias. Quantos kWh ele consome no total? Responda apenas com o número final.',
    check: r => lastNumber(r) === 2640 },
  { id: 'raciocinio', prompt: 'João tem o dobro da idade de Pedro. Daqui a 5 anos, a soma das idades dos dois será 40. Qual é a idade de João hoje? Raciocine brevemente e termine com "Resposta: <número>".',
    check: r => { const m = r.match(/Resposta:\s*\**\s*(\d+)/i); return m ? Number(m[1]) === 20 : lastNumber(r) === 20; } },
  { id: 'logica', prompt: 'Se todos os A são B e nenhum B é C, é possível que algum A seja C? Responda apenas "Sim" ou "Não".',
    check: r => /^\W*n[ãa]o(?![a-z])/i.test(r.normalize('NFC').trim()) },
  { id: 'conhecimento', prompt: 'Qual é a capital do estado do Paraná? Responda com uma única palavra.',
    check: r => /curitiba/i.test(r) && r.trim().split(/\s+/).length <= 3 },
  { id: 'json', prompt: 'Extraia os dados do texto e responda SOMENTE com um objeto JSON com as chaves "nome", "idade" (número) e "cidade". Texto: "Maria Souza tem 34 anos e mora em Cascavel."',
    check: r => { try { const j = JSON.parse(codeBlock(r).trim()); return /maria souza/i.test(j.nome) && j.idade === 34 && /cascavel/i.test(j.cidade); } catch { return false; } } },
  { id: 'lista', prompt: 'Liste exatamente 3 cores primárias do modelo RGB, uma por linha, em lista numerada (1., 2., 3.), sem nenhum outro texto.',
    check: r => { const l = r.trim().split('\n').filter(x => x.trim()); return l.length === 3 && l.every((x, i) => x.trim().startsWith(`${i + 1}.`)) && /vermelh|red/i.test(r) && /verde|green/i.test(r) && /azul|blue/i.test(r); } },
  { id: 'codigo_js', prompt: 'Escreva uma função JavaScript chamada `mediaMovel(arr, n)` que retorna um array com a média móvel simples de janela n (o resultado tem arr.length - n + 1 elementos; se n > arr.length retorna []). Responda apenas com o código em um bloco ```javascript.',
    check: r => { try { const ctx = {}; vm.createContext(ctx); vm.runInContext(codeBlock(r) + '\n;globalThis.__f = mediaMovel;', ctx, { timeout: 2000 });
      const f = ctx.__f; const eq = (a, b) => JSON.stringify(Array.from(a)) === JSON.stringify(b);
      return eq(f([1, 2, 3, 4, 5], 2), [1.5, 2.5, 3.5, 4.5]) && eq(f([10, 20, 30], 3), [20]) && eq(f([1, 2], 3), []); } catch { return false; } } },
  { id: 'codigo_py', prompt: 'Escreva uma função Python `agrupar_por_turno(registros)` que recebe uma lista de dicts {"hora": int 0-23, "kg": float} e retorna um dict com o total de kg por turno: "manha" (6-13), "tarde" (14-21) e "noite" (22-23 e 0-5). Todos os três turnos devem aparecer, mesmo com 0. Responda apenas com o código em um bloco ```python.',
    check: r => { const f = path.join(os.tmpdir(), `bench_${process.pid}.py`);
      fs.writeFileSync(f, codeBlock(r) + `\nr = agrupar_por_turno([{"hora":6,"kg":1.0},{"hora":13,"kg":2.0},{"hora":14,"kg":3.0},{"hora":22,"kg":4.0},{"hora":3,"kg":5.0}])\nassert r == {"manha":3.0,"tarde":3.0,"noite":9.0}, r\nassert agrupar_por_turno([]) == {"manha":0,"tarde":0,"noite":0}\nprint("OK")\n`);
      try { return execFileSync(PYTHON, ['-I', f], { timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).toString().includes('OK'); } catch { return false; } } },
  { id: 'sql', prompt: 'Escreva uma consulta SQL (SQL Server) que retorne os 5 clientes com maior soma de "valor" na tabela vendas(cliente, valor, data), considerando apenas vendas de 2026. Responda apenas com o SQL.',
    check: r => /\bTOP\s*\(?\s*5\b/i.test(r) && /SUM\s*\(\s*\[?valor/i.test(r) && /GROUP\s+BY/i.test(r) && /ORDER\s+BY[\s\S]*DESC/i.test(r) && /2026/.test(r) && !/\bJOIN\b/i.test(r) },
];

async function waitHealth(proc, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (proc && proc.exitCode !== null) return false;
    try { const r = await fetch(`http://${HOST}:${PORT}/v1/models`, { headers: auth() }); if (r.ok) return true; } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  return false;
}
const auth = () => process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {};

async function chat(prompt) {
  const t0 = Date.now();
  const r = await fetch(`http://${HOST}:${PORT}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth() },
    body: JSON.stringify({ model: process.env.MODEL_NAME, messages: [{ role: 'user', content: prompt }], temperature: 0, max_tokens: Number(process.env.MAX_TOKENS || 2048), seed: 1,
      ...(process.env.REASONING_EFFORT ? { reasoning_effort: process.env.REASONING_EFFORT, chat_template_kwargs: { reasoning_effort: process.env.REASONING_EFFORT } } : {}) }),
    signal: AbortSignal.timeout(Number(process.env.REQ_TIMEOUT_MS || 300000)) });
  const j = await r.json();
  const secs = (Date.now() - t0) / 1000;
  const content = (j.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  return { content, secs, tps: j.timings?.predicted_per_second ?? (j.usage?.completion_tokens ? j.usage.completion_tokens / secs : null), err: j.error?.message ?? j.error };
}

const results = fs.existsSync('results.json') ? JSON.parse(fs.readFileSync('results.json', 'utf8')) : {};
for (const m of models) {
  console.log(`\n=== ${m}`);
  const log = EXT ? null : fs.openSync(`server_${m}.log`, 'w');
  const proc = EXT ? null : spawn(ENGINE, ['-m', path.join(MODELS_DIR, m), '--port', String(PORT), '-c', '8192', '--host', '127.0.0.1', '-np', '1', ...(process.env.SERVER_ARGS ? process.env.SERVER_ARGS.split(' ') : [])], { stdio: ['ignore', log, log] });
  const t0 = Date.now();
  const ok = await waitHealth(proc, EXT ? 30000 : 300000);
  const load = (Date.now() - t0) / 1000;
  const res = { date: new Date().toISOString(), load_s: load, tests: {} };
  if (!ok) { console.log('  falhou ao carregar'); res.error = 'load_failed'; }
  else {
    for (const t of TESTS.filter(t => !process.env.ONLY_TESTS || process.env.ONLY_TESTS.split(',').includes(t.id))) {
      try {
        const a = await chat(t.prompt);
        const pass = !!t.check(a.content);
        res.tests[t.id] = { pass, secs: a.secs, tps: a.tps, answer: a.content.slice(0, 1500), err: a.err };
        console.log(`  ${pass ? 'OK  ' : 'FAIL'} ${t.id.padEnd(13)} ${a.secs.toFixed(1)}s ${a.tps ? a.tps.toFixed(1) + ' tok/s' : ''}`);
      } catch (e) { res.tests[t.id] = { pass: false, err: String(e) }; console.log(`  ERR  ${t.id} ${e}`); }
    }
  }
  if (proc) { proc.kill(); await new Promise(r => setTimeout(r, 3000)); }
  const v = Object.values(res.tests);
  res.score = v.filter(x => x.pass).length; res.total = ok ? v.length : TESTS.length;
  const tps = v.map(x => x.tps).filter(Boolean); res.avg_tps = tps.length ? tps.reduce((a, b) => a + b) / tps.length : null;
  console.log(`  -> ${res.score}/${res.total}, carga ${load.toFixed(0)}s, ${res.avg_tps?.toFixed(1)} tok/s`);
  results[m + (process.env.RESULT_SUFFIX || '')] = res; fs.writeFileSync('results.json', JSON.stringify(results, null, 2));
}
