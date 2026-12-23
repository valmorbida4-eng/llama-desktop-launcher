// Bateria de código complexo: Torre de Hanói com 5 torres e 8 discos (validada por simulação) e página HTML de busca
// de preços (salva para validação no navegador). Também mede revisores e decisores nesses dois pedidos.
// Uso:
//   gerar:   CHAT=haiku | CHAT=http://127.0.0.1:8080@modelo-local   ROTULO=jan  node complexo.mjs gerar
//   revisar: REV=haiku | REV=http://127.0.0.1:8081@modelo-revisor   ROTULO=coder node complexo.mjs revisar
//   decidir: DEC=http://127.0.0.1:8090 | DEC=haiku  ROTULO=d3  node complexo.mjs decidir
// Saídas em ./complexo/ (código, HTML e complexo-results.json).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const DIR = path.resolve(process.env.DIR || 'complexo'); fs.mkdirSync(DIR, { recursive: true });
const RES = path.join(DIR, 'complexo-results.json');
const res = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, 'utf8')) : { gerar: {}, revisar: {}, decidir: {} };
const salvar = () => fs.writeFileSync(RES, JSON.stringify(res, null, 2));
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const H = { 'Content-Type': 'application/json', ...(process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {}) };
const TENTATIVAS = +(process.env.TENTATIVAS || 2);
const ROTULO = process.env.ROTULO || 'sem-rotulo';

const CLAUDE_BIN = process.env.CLAUDE_BIN || (process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe') : 'claude');
function haiku(sys, user) {
  return new Promise((resolve, reject) => {
    const t = Date.now();
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|USE_LOCAL_OAUTH|USE_STAGING_OAUTH)/i.test(k)));
    const args = ['-p', '--model', 'haiku', '--effort', process.env.HAIKU_EFFORT || 'medium', '--setting-sources', '', '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands', '--system-prompt', sys, '--output-format', 'json'];
    const p = spawn(CLAUDE_BIN, args, { cwd: os.tmpdir(), env }); let out = '';
    p.stdout.on('data', (d) => (out += d)); const to = setTimeout(() => p.kill(), 600000);
    p.on('close', () => { clearTimeout(to); try { const j = JSON.parse(out); if (j.is_error || j.terminal_reason === 'api_error') return reject(Error(String(j.result).slice(0, 200)));
      resolve({ text: j.result || '', toks: j.usage?.output_tokens || 0, ms: Date.now() - t, custo_usd: j.total_cost_usd, modelo: Object.keys(j.modelUsage || {})[0] }); } catch { reject(Error('sem JSON: ' + out.slice(0, 200))); } });
    p.stdin.end(user);
  });
}
async function llm(alvo, sys, user, max) {
  if (alvo === 'haiku') return haiku(sys, user);
  const [base, model] = alvo.split('@'); const t = Date.now();
  const r = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: H, signal: AbortSignal.timeout(1800000),
    body: JSON.stringify({ model, max_tokens: max, temperature: 0.2, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }) });
  const j = await r.json(); if (!r.ok) throw Error(j?.error?.message || r.status);
  return { text: (j.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, ''), toks: j.usage?.completion_tokens || 0, ms: Date.now() - t };
}

const HANOI = 'Escreva em Python a função hanoi(n_discos=8, n_torres=5) que resolve a Torre de Hanói generalizada com n_torres torres e n_discos discos, ' +
  'levando todos os discos da torre 0 para a torre n_torres-1, sem nunca colocar um disco maior sobre um menor, com o menor número de movimentos possível ' +
  '(algoritmo de Frame-Stewart). Devolva a lista de movimentos como tuplas (origem, destino), com as torres numeradas de 0 a n_torres-1.';
const PAGINA = 'Crie uma página HTML única (HTML, CSS e JavaScript no mesmo arquivo, sem bibliotecas externas) de busca de preços de produtos. Requisitos: ' +
  'pelo menos 10 produtos com nome e preço em reais; um campo de texto com id="busca" que filtra os produtos pelo nome enquanto o usuário digita, sem diferenciar maiúsculas; ' +
  'um campo numérico com id="preco-max" que esconde os produtos mais caros que o valor; um select com id="ordenar" com as opções de valor "asc" e "desc" que ordena por preço; ' +
  'cada produto num elemento com a classe "produto", com o nome num elemento de classe "nome" e o preço num elemento de classe "preco" no formato R$ 1.234,56; ' +
  'e a mensagem "Nenhum produto encontrado" quando nenhum produto atender aos filtros.';
const SYS_COD = 'Você é um programador experiente. Responda só com um bloco de código, sem explicações.';
const extrair = (t, lang) => (t.match(new RegExp('```(?:' + lang + ')?\\s*\\n([\\s\\S]*?)```', 'i')) || [, t])[1].trim();

// Valida a Torre de Hanói simulando os movimentos. Ótimo de Frame-Stewart para 5 torres e 8 discos = 23.
const VALIDA_HANOI = `
import sys, json, signal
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
    mov = [tuple(m) for m in hanoi(8, 5)]
    r = {"n": len(mov), "valido": valida(mov, 8, 5)}
    m3 = [tuple(m) for m in hanoi(3, 3)]; r["n_3x3"] = len(m3); r["valido_3x3"] = valida(m3, 3, 3)
    m4 = [tuple(m) for m in hanoi(6, 4)]; r["n_6x4"] = len(m4); r["valido_6x4"] = valida(m4, 6, 4)
except Exception as e:
    r = {"erro": repr(e)[:200]}
print("RESULT" + json.dumps(r))
`;
function testaHanoi(cod) {
  const f = path.join(os.tmpdir(), `hanoi_${process.pid}_${Math.random().toString(36).slice(2)}.py`);
  fs.writeFileSync(f, cod + '\n' + VALIDA_HANOI);
  try { const o = execFileSync(PY, [f], { timeout: 60000, stdio: 'pipe' }).toString(); return JSON.parse(o.split('RESULT').pop()); }
  catch (e) { return { erro: String(e.stderr || e.message).slice(-200) }; } finally { fs.rmSync(f, { force: true }); }
}
// Ótimos: 3 discos/3 torres = 7; 6 discos/4 torres = 17; 8 discos/5 torres = 23.
const hanoiOk = (r) => r.valido === 'ok' && r.n === 23 && r.valido_3x3 === 'ok' && r.n_3x3 === 7 && r.valido_6x4 === 'ok' && r.n_6x4 === 17;

const modo = process.argv[2];
if (modo === 'gerar') {
  const alvo = process.env.CHAT; res.gerar[ROTULO] = [];
  for (let i = 1; i <= TENTATIVAS; i++) {
    const h = await llm(alvo, SYS_COD, HANOI, 3000).catch((e) => ({ erro: String(e) }));
    const ch = h.erro ? null : extrair(h.text, 'python'); if (ch) fs.writeFileSync(path.join(DIR, `hanoi-${ROTULO}-${i}.py`), ch);
    const vh = ch ? testaHanoi(ch) : { erro: h.erro };
    const p = await llm(alvo, SYS_COD, PAGINA, 6000).catch((e) => ({ erro: String(e) }));
    const html = p.erro ? null : extrair(p.text, 'html'); const arq = `pagina-${ROTULO}-${i}.html`; if (html) fs.writeFileSync(path.join(DIR, arq), html);
    const o = { tentativa: i, hanoi: { ms: h.ms, toks: h.toks, ...vh, ok: hanoiOk(vh) }, pagina: { ms: p.ms, toks: p.toks, arquivo: html ? arq : null, erro: p.erro }, modelo: h.modelo };
    res.gerar[ROTULO].push(o); salvar();
    console.log(`${ROTULO} #${i}: hanoi ${o.hanoi.ok ? 'OK' : 'FALHA'} (${vh.n ?? '-'} mov., ${vh.valido ?? vh.erro ?? ''}; 3x3 ${vh.n_3x3 ?? '-'}, 6x4 ${vh.n_6x4 ?? '-'}) ${h.ms} ms ${h.toks} tok | página ${html ? arq : 'sem HTML'} ${p.ms} ms ${p.toks} tok`);
  }
} else if (modo === 'revisar') {
  // O revisor julga cada código de Hanói gerado; o gabarito é a validação por simulação.
  const alvo = process.env.REV; res.revisar[ROTULO] = [];
  const casos = Object.entries(res.gerar).flatMap(([rot, ts]) => ts.map((t) => ({ arq: `hanoi-${rot}-${t.tentativa}.py`, certo: t.hanoi.ok }))).filter((c) => fs.existsSync(path.join(DIR, c.arq)));
  for (const c of casos) {
    const cod = fs.readFileSync(path.join(DIR, c.arq), 'utf8');
    const r = await llm(alvo, 'Você revisa código Python com atenção a correção, limites e otimalidade. Responda na primeira linha só APROVADO ou REPROVADO, e na segunda o motivo em uma frase.', `Pedido: ${HANOI}\n\nCódigo:\n${cod}`, 1500).catch((e) => ({ erro: String(e), text: '' }));
    const v = /REPROVADO/i.test(r.text) ? 'REPROVADO' : /APROVADO/i.test(r.text) ? 'APROVADO' : '?';
    const o = { arquivo: c.arq, codigo_certo: c.certo, veredito: v, acertou: (v === 'APROVADO') === c.certo, ms: r.ms, erro: r.erro };
    res.revisar[ROTULO].push(o); salvar(); console.log(`${ROTULO}: ${c.arq} (${c.certo ? 'certo' : 'errado'}) -> ${v} ${o.acertou ? '✓' : '✗'} ${r.ms} ms`);
  }
} else if (modo === 'decidir') {
  const alvo = process.env.DEC; const out = [];
  for (const [id, texto] of [['hanoi', HANOI], ['pagina', PAGINA]]) {
    const t = Date.now(); let tipo;
    if (alvo === 'haiku') { const r = await haiku('Classifique o pedido. Responda só com JSON {"tipo":"codigo|dados|alerta|conversa"}.', texto); tipo = (r.text.match(/"tipo"\s*:\s*"(\w+)"/) || [])[1]; }
    else { const r = await fetch(alvo + '/v1/systemone', { method: 'POST', headers: H, body: JSON.stringify({ state: texto, questions: { t: { type: 'choice', instructions: 'Que tipo de pedido é este?', criteria: { codigo: 'pede para escrever ou corrigir código de programação', dados: 'pede consulta ou análise de dados de produção, estoque ou recebimento', alerta: 'avisa de um problema, falha ou risco na unidade', conversa: 'pergunta geral, explicação ou bate-papo' } } } }) }).then((r) => r.json()); tipo = r.answers.t.choice; }
    out.push({ id, tipo, ok: tipo === 'codigo', ms: Date.now() - t }); console.log(`${ROTULO}: ${id} -> ${tipo} ${Date.now() - t} ms`);
  }
  res.decidir[ROTULO] = out; salvar();
}
