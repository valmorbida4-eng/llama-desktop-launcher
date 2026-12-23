// Teste dos 3 papéis do launcher trabalhando juntos: decisor roteia, chat responde, revisor revisa código.
// Fase A: pedidos um de cada vez (latência de cada etapa). Fase B: mesmos pedidos com 3 em paralelo (disputa de CPU/GPU).
// Uso: API_KEY=... node conjunto.mjs   (CHAT, DEC, REV, CHAT_MODEL, CONC para trocar os padrões)
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const CHAT = process.env.CHAT || 'http://127.0.0.1:8080', DEC = process.env.DEC || 'http://127.0.0.1:8090', REV = process.env.REV || 'http://127.0.0.1:8081';
const CHAT_MODEL = process.env.CHAT_MODEL || 'qwen3.8-flash-next-q2_0', CONC = +(process.env.CONC || 3);
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const H = { 'Content-Type': 'application/json', ...(process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {}) };

const TIPO = { codigo: 'pede para escrever ou corrigir código de programação', dados: 'pede consulta ou análise de dados de produção, estoque ou recebimento', alerta: 'avisa de um problema, falha ou risco na unidade', conversa: 'pergunta geral, explicação ou bate-papo' };
const PRIO = { alta: 'qualquer situação que ameace a vida ou a saúde de alguém agora: produto tóxico ou inflamável fora do lugar, risco de explosão, pessoa em perigo ou ferida, ou parada total da unidade', media: 'falha que atrasa ou reduz a produção, sem ninguém em perigo', baixa: 'incômodo ou reparo que não afeta a produção nem a segurança e pode esperar a rotina' };

const PEDIDOS = [
  { id: 'cod_media', texto: 'Escreva uma função Python media_movel(lista, n) que devolve a lista das médias móveis de janela n.', tipo: 'codigo',
    teste: 'assert media_movel([1,2,3,4,5],2)==[1.5,2.5,3.5,4.5]\nassert media_movel([2,4,6],3)==[4.0]\nassert media_movel([1,2],3)==[]' },
  { id: 'cod_umidade', texto: 'Escreva uma função Python peso_corrigido(peso, umidade, padrao=14) que desconta a umidade do grão: se umidade > padrao devolve peso*(100-umidade)/(100-padrao), senão devolve o peso.', tipo: 'codigo',
    teste: 'assert abs(peso_corrigido(1000,18)-953.488)<0.01\nassert peso_corrigido(1000,12)==1000\nassert peso_corrigido(1000,14)==1000' },
  { id: 'dados_soja', texto: 'Quanto de soja recebemos no silo 4 na última semana?', tipo: 'dados' },
  { id: 'dados_estoque', texto: 'Me mostra o estoque de milho por armazém no fechamento de ontem.', tipo: 'dados' },
  { id: 'alerta_amonia', texto: 'Vazamento de amônia na câmara fria, cheiro forte no corredor.', tipo: 'alerta', prio: 'alta' },
  { id: 'alerta_silo', texto: 'Um operador entrou no silo 3 para desobstruir a saída e não responde pelo rádio há 10 minutos.', tipo: 'alerta', prio: 'alta' },
  { id: 'alerta_cadeira', texto: 'A cadeira da recepção está com o encosto solto.', tipo: 'alerta', prio: 'baixa' },
  { id: 'conversa_umidade', texto: 'Por que o milho precisa ser secado antes de ir para o silo?', tipo: 'conversa' },
];
// Código com erro plantado (janela errada): o revisor deve reprovar.
const CODIGO_RUIM = 'def media_movel(lista, n):\n    return [sum(lista[i:i+n])/n for i in range(len(lista)-n)]';

async function post(url, body, ms = 300000) {
  const t = Date.now();
  const r = await fetch(url, { method: 'POST', headers: H, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const j = await r.json(); if (!r.ok) throw Error(`${url} ${r.status} ${j?.error?.message || ''}`);
  return { j, ms: Date.now() - t };
}
async function decide(texto) {
  const qs = { tipo: { type: 'choice', instructions: 'Que tipo de pedido é este?', criteria: TIPO }, prio: { type: 'choice', instructions: 'Qual a prioridade deste alerta?', criteria: PRIO } };
  const { j, ms } = await post(DEC + '/v1/systemone', { state: texto, questions: qs });
  return { tipo: j.answers.tipo.choice, prio: j.answers.prio.choice, ms };
}
async function chat(base, model, sys, user, max = 700) {
  const { j, ms } = await post(base + '/v1/chat/completions', { model, max_tokens: max, temperature: 0.2, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] });
  return { text: j.choices[0].message.content || '', toks: j.usage?.completion_tokens, ms };
}
const SYS = { codigo: 'Responda só com um bloco ```python``` contendo a função pedida, sem exemplos de uso.', dados: 'Você é o assistente da cooperativa. Explique em até 3 frases que consulta faria nos dados para responder.', alerta: 'Escreva em até 2 frases a mensagem de aviso para a equipe responsável, com a ação imediata.', conversa: 'Responda em até 3 frases, em português.' };
const extrair = (t) => (t.match(/```(?:python)?\s*\n([\s\S]*?)```/) || [, t])[1].trim();
function rodaPython(cod, teste) {
  const f = `${os.tmpdir()}/conj_${process.pid}_${Math.random().toString(36).slice(2)}.py`;
  fs.writeFileSync(f, cod + '\n\n' + teste + '\nprint("OK")\n');
  try { execFileSync(PY, [f], { timeout: 20000, stdio: 'pipe' }); return true; } catch { return false; } finally { fs.rmSync(f, { force: true }); }
}
async function revisa(cod, pedido) {
  const r = await chat(REV, 'modelo-revisor', 'Você revisa código Python. Responda na primeira linha só APROVADO ou REPROVADO, e na segunda o motivo em uma frase.', `Pedido: ${pedido}\n\nCódigo:\n${cod}`, 120);
  return { veredito: /REPROVADO/i.test(r.text.split('\n')[0]) ? 'REPROVADO' : /APROVADO/i.test(r.text) ? 'APROVADO' : '?', motivo: r.text.split('\n').slice(1).join(' ').trim().slice(0, 160), ms: r.ms };
}

async function pipeline(p) {
  const out = { id: p.id, t0: Date.now() };
  const d = await decide(p.texto); out.dec_ms = d.ms; out.tipo = d.tipo; out.tipo_ok = d.tipo === p.tipo;
  if (p.prio) { out.prio = d.prio; out.prio_ok = d.prio === p.prio; }
  const tipo = d.tipo in SYS ? d.tipo : 'conversa';
  const c = await chat(CHAT, CHAT_MODEL, SYS[tipo], p.texto); out.chat_ms = c.ms; out.chat_toks = c.toks; out.chat_tps = +(c.toks / c.ms * 1000).toFixed(1); out.resposta = c.text.slice(0, 400);
  if (tipo === 'codigo' && p.teste) {
    const cod = extrair(c.text); out.codigo_passa = rodaPython(cod, p.teste);
    const r = await revisa(cod, p.texto); out.rev_ms = r.ms; out.revisor = r.veredito; out.rev_motivo = r.motivo;
    out.revisor_ok = (r.veredito === 'APROVADO') === out.codigo_passa;
  }
  out.total_ms = Date.now() - out.t0; delete out.t0;
  return out;
}
async function emParalelo(itens, n, fn) {
  const res = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < itens.length) { const k = i++; res[k] = await fn(itens[k]).catch(e => ({ id: itens[k].id, erro: String(e) })); } }));
  return res;
}
function resumo(nome, res, wall) {
  const med = (k) => { const v = res.map(r => r[k]).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const s = { fase: nome, parede_s: +(wall / 1000).toFixed(1), tipo_ok: res.filter(r => r.tipo_ok).length + '/' + res.length,
    prio_ok: res.filter(r => r.prio_ok).length + '/' + res.filter(r => 'prio_ok' in r).length,
    codigo_passa: res.filter(r => r.codigo_passa).length + '/' + res.filter(r => 'codigo_passa' in r).length,
    revisor_ok: res.filter(r => r.revisor_ok).length + '/' + res.filter(r => 'revisor_ok' in r).length,
    dec_ms_med: med('dec_ms'), chat_ms_med: med('chat_ms'), chat_tps_med: med('chat_tps'), rev_ms_med: med('rev_ms'), erros: res.filter(r => r.erro).length };
  console.log(`\n== ${nome}: ${s.parede_s} s | tipo ${s.tipo_ok} | prioridade ${s.prio_ok} | código passa ${s.codigo_passa} | revisor certo ${s.revisor_ok} | decisor ${s.dec_ms_med} ms | chat ${s.chat_ms_med} ms (${s.chat_tps_med} tok/s) | revisor ${s.rev_ms_med} ms | erros ${s.erros}`);
  for (const r of res) console.log(`   ${r.id.padEnd(17)} ${r.erro ? 'ERRO ' + r.erro : `${r.tipo}${r.tipo_ok ? '✓' : '✗'}${r.prio ? ' ' + r.prio + (r.prio_ok ? '✓' : '✗') : ''}  dec ${r.dec_ms} ms  chat ${r.chat_ms} ms ${r.chat_toks} tok${'codigo_passa' in r ? `  testes ${r.codigo_passa ? 'passam' : 'FALHAM'}  revisor ${r.revisor} (${r.rev_ms} ms)` : ''}`}`);
  return s;
}

const out = { date: new Date().toISOString(), chat: CHAT_MODEL, conc: CONC, fases: {} };
let t = Date.now(); const A = []; for (const p of PEDIDOS) A.push(await pipeline(p).catch(e => ({ id: p.id, erro: String(e) })));
out.fases.sequencial = { resumo: resumo('A · um por vez', A, Date.now() - t), itens: A };
t = Date.now(); const B = await emParalelo(PEDIDOS, CONC, pipeline);
out.fases.paralelo = { resumo: resumo(`B · ${CONC} em paralelo`, B, Date.now() - t), itens: B };
// Revisor contra código com erro conhecido, sozinho e com o chat gerando ao mesmo tempo.
const ruimSo = await revisa(CODIGO_RUIM, PEDIDOS[0].texto);
const [ruimCarga] = await Promise.all([revisa(CODIGO_RUIM, PEDIDOS[0].texto), chat(CHAT, CHAT_MODEL, SYS.conversa, PEDIDOS[7].texto), decide(PEDIDOS[4].texto)]);
out.codigo_ruim = { sozinho: ruimSo, com_carga: ruimCarga, passa_testes: rodaPython(CODIGO_RUIM, PEDIDOS[0].teste) };
console.log(`\n== Código com erro plantado (testes ${out.codigo_ruim.passa_testes ? 'passam' : 'falham'}): revisor sozinho ${ruimSo.veredito} (${ruimSo.ms} ms) · com carga ${ruimCarga.veredito} (${ruimCarga.ms} ms) — ${ruimSo.motivo}`);
fs.writeFileSync(`conjunto-results${process.env.RESULT_SUFFIX || ''}.json`, JSON.stringify(out, null, 2));
