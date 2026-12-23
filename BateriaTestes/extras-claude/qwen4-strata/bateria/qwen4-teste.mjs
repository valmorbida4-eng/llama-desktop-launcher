// Testes de qualidade num servidor OpenAI-compatível: raciocínio (caso do hospital) e Torre de Hanói 5x8.
// Uso: BASE=http://127.0.0.1:18181 [MODEL=...] [ROTULO=qwen4] [TENTATIVAS=2] node qwen4-teste.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const BASE = process.env.BASE || 'http://127.0.0.1:18181';
const ROTULO = process.env.ROTULO || 'qwen4';
const TENT = +(process.env.TENTATIVAS || 2);
const H = { 'Content-Type': 'application/json', ...(process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {}) };
const MODEL = process.env.MODEL || (await fetch(BASE + '/v1/models', { headers: H }).then((r) => r.json())).data[0].id;
const DIR = path.resolve('qualidade'); fs.mkdirSync(DIR, { recursive: true });

async function chat(user, max, sys) {
  const t = Date.now();
  const msgs = sys ? [{ role: 'system', content: sys }, { role: 'user', content: user }] : [{ role: 'user', content: user }];
  const r = await fetch(BASE + '/v1/chat/completions', { method: 'POST', headers: H, signal: AbortSignal.timeout(3600000),
    body: JSON.stringify({ model: MODEL, messages: msgs, max_tokens: max, temperature: 1.0, top_p: 0.95, top_k: 20, stream: true, stream_options: { include_usage: true } }) });
  if (!r.ok) throw Error((await r.text()).slice(0, 300));
  // Streaming: o fetch do Node desiste após 300 s sem cabeçalho; com stream os dados chegam aos poucos.
  let raw = '', rc = '', fim = null, toks = 0, buf = '';
  const dec = new TextDecoder();
  for await (const ch of r.body) {
    buf += dec.decode(ch, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!l.startsWith('data:') || l.includes('[DONE]')) continue;
      let j; try { j = JSON.parse(l.slice(5)); } catch { continue; }
      const c = j.choices?.[0]; if (c) { raw += c.delta?.content || ''; rc += c.delta?.reasoning_content || c.delta?.reasoning || ''; if (c.finish_reason) fim = c.finish_reason; }
      if (j.usage) toks = j.usage.completion_tokens || toks;
    }
  }
  const pens = rc || (raw.match(/<think>([\s\S]*?)<\/think>/) || [])[1] || '';
  return { text: raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), pensamento_chars: pens.length, toks, s: +((Date.now() - t) / 1000).toFixed(1), fim };
}

const HOSPITAL = fs.readFileSync(path.resolve('prompt-hospital.txt'), 'utf8');
const HANOI = 'Escreva em Python a função hanoi(n_discos=8, n_torres=5) que resolve a Torre de Hanói generalizada com n_torres torres e n_discos discos, ' +
  'levando todos os discos da torre 0 para a torre n_torres-1, sem nunca colocar um disco maior sobre um menor, com o menor número de movimentos possível ' +
  '(algoritmo de Frame-Stewart). Devolva a lista de movimentos como tuplas (origem, destino), com as torres numeradas de 0 a n_torres-1.';
const SYS_COD = 'Você é um programador experiente. Responda só com um bloco de código, sem explicações.';
const extrair = (t) => (t.match(/```(?:python|py)?\s*\n([\s\S]*?)```/i) || [, t])[1].trim();
const VALIDA = `
import json
def valida(mov, n, t):
    torres = [list(range(n, 0, -1))] + [[] for _ in range(t-1)]
    for k, m in enumerate(mov):
        o, d = m
        if not (0 <= o < t and 0 <= d < t) or o == d or not torres[o]: return f"movimento invalido {k}: {m}"
        if torres[d] and torres[d][-1] < torres[o][-1]: return f"disco maior sobre menor no movimento {k}: {m}"
        torres[d].append(torres[o].pop())
    return "ok" if torres[t-1] == list(range(n, 0, -1)) else "estado final errado"
r = {}
try:
    mov = [tuple(m) for m in hanoi(8, 5)]; r = {"n": len(mov), "valido": valida(mov, 8, 5)}
    m3 = [tuple(m) for m in hanoi(3, 3)]; r["n_3x3"] = len(m3); r["valido_3x3"] = valida(m3, 3, 3)
    m4 = [tuple(m) for m in hanoi(6, 4)]; r["n_6x4"] = len(m4); r["valido_6x4"] = valida(m4, 6, 4)
except Exception as e:
    r = {"erro": repr(e)[:200]}
print("RESULT" + json.dumps(r))
`;
function testaHanoi(cod) {
  const f = path.join(os.tmpdir(), `hanoi_${process.pid}_${Date.now()}.py`); fs.writeFileSync(f, cod + '\n' + VALIDA);
  try { return JSON.parse(execFileSync('py', [f], { timeout: 60000, stdio: 'pipe' }).toString().split('RESULT').pop()); }
  catch (e) { return { erro: String(e.stderr || e.message).slice(-200) }; } finally { fs.rmSync(f, { force: true }); }
}
const ok = (r) => r.valido === 'ok' && r.n === 23 && r.valido_3x3 === 'ok' && r.n_3x3 === 7 && r.valido_6x4 === 'ok' && r.n_6x4 === 17;

const res = { rotulo: ROTULO, modelo: MODEL, hospital: [], hanoi: [] };
for (let i = 1; i <= TENT; i++) {
  const h = await chat(HOSPITAL, 6000);
  const palavras = h.text.split(/\s+/).filter(Boolean).length;
  fs.writeFileSync(path.join(DIR, `${ROTULO}-hospital-${i}.md`), h.text);
  res.hospital.push({ tentativa: i, s: h.s, toks: h.toks, pensamento_chars: h.pensamento_chars, fim: h.fim, palavras });
  console.log('hospital', i, h.s + 's', palavras, 'palavras', h.fim);
  const c = await chat(HANOI, 12000, SYS_COD);
  const cod = extrair(c.text); fs.writeFileSync(path.join(DIR, `${ROTULO}-hanoi-${i}.py`), cod);
  const v = testaHanoi(cod);
  res.hanoi.push({ tentativa: i, s: c.s, toks: c.toks, pensamento_chars: c.pensamento_chars, fim: c.fim, ...v, ok: ok(v) });
  console.log('hanoi', i, c.s + 's', JSON.stringify(v));
}
fs.writeFileSync(path.join(DIR, `${ROTULO}-resultados.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
