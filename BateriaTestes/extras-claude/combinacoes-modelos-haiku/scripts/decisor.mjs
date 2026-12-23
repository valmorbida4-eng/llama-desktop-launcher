// Bateria de testes para modelos de decisão (API /v1/systemone do llama.cpp: Julia-1, d1-Omni, Kev-4B...).
// Uso: HOST=... PORT=8090 API_KEY=... node decisor.mjs
import fs from 'node:fs';
import os from 'node:os';

const HOST = process.env.HOST || '127.0.0.1', PORT = process.env.PORT || 8090;
const auth = process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {};

const setores = { manutencao: 'falha ou defeito em máquina, motor, esteira ou equipamento', ti: 'computador, sistema, rede, senha ou impressora', financeiro: 'pagamento, boleto, nota fiscal ou cobrança', rh: 'férias, salário, ponto, contratação ou benefícios' };
const CASES = [
  { id: 'triagem_manut', state: 'O motor da esteira 3 do armazém está fazendo barulho alto e parou duas vezes hoje.', q: 'Qual setor deve atender este chamado?', criteria: setores, expect: 'manutencao' },
  { id: 'triagem_ti', state: 'Não consigo entrar no sistema ERP, aparece senha expirada.', q: 'Qual setor deve atender este chamado?', criteria: setores, expect: 'ti' },
  { id: 'triagem_fin', state: 'O fornecedor reclamou que o boleto da nota 4512 venceu e não foi pago.', q: 'Qual setor deve atender este chamado?', criteria: setores, expect: 'financeiro' },
  { id: 'triagem_rh', state: 'Quero saber quantos dias de férias ainda tenho para tirar este ano.', q: 'Qual setor deve atender este chamado?', criteria: setores, expect: 'rh' },
  { id: 'sentimento_neg', state: 'Péssimo atendimento, esperei 3 horas na balança e ninguém me deu satisfação.', q: 'Qual é o sentimento do cliente?', criteria: { positivo: 'cliente satisfeito ou elogiando', neutro: 'apenas informação, sem emoção', negativo: 'cliente insatisfeito ou reclamando' }, expect: 'negativo' },
  { id: 'sentimento_pos', state: 'Muito obrigado pela agilidade na descarga hoje, equipe nota 10!', q: 'Qual é o sentimento do cliente?', criteria: { positivo: 'cliente satisfeito ou elogiando', neutro: 'apenas informação, sem emoção', negativo: 'cliente insatisfeito ou reclamando' }, expect: 'positivo' },
  { id: 'urgencia_alta', state: 'Vazamento de amônia na câmara fria, cheiro forte no corredor.', q: 'Qual a prioridade deste alerta?', criteria: { alta: 'risco à segurança das pessoas ou parada total', media: 'problema que afeta a produção mas sem risco imediato', baixa: 'pode esperar a rotina normal' }, expect: 'alta' },
  { id: 'urgencia_baixa', state: 'A lâmpada do banheiro do escritório administrativo queimou.', q: 'Qual a prioridade deste alerta?', criteria: { alta: 'risco à segurança das pessoas ou parada total', media: 'problema que afeta a produção mas sem risco imediato', baixa: 'pode esperar a rotina normal' }, expect: 'baixa' },
  { id: 'roteamento_codigo', state: 'Escreva uma função em Python que calcule a média móvel de uma lista.', q: 'Que tipo de pedido é este?', criteria: { codigo: 'pede para escrever ou corrigir código de programação', conversa: 'pergunta geral, explicação ou bate-papo', dados: 'pede consulta ou análise de dados de produção' }, expect: 'codigo' },
  { id: 'roteamento_dados', state: 'Quanto de soja recebemos no silo 4 na última semana?', q: 'Que tipo de pedido é este?', criteria: { codigo: 'pede para escrever ou corrigir código de programação', conversa: 'pergunta geral, explicação ou bate-papo', dados: 'pede consulta ou análise de dados de produção' }, expect: 'dados' },
  { id: 'simnao_sim', state: 'Temperatura do silo 2: 48 °C. Limite de alarme: 40 °C.', q: 'A temperatura está acima do limite de alarme?', expect: true },
  { id: 'simnao_nao', state: 'Temperatura do silo 2: 31 °C. Limite de alarme: 40 °C.', q: 'A temperatura está acima do limite de alarme?', expect: false },
];

// Mesmos 12 casos em inglês (LANG_TESTS=en), para modelos só em inglês (Laya, Kev-4B, lev).
const dept = { maintenance: 'machine, motor, conveyor or equipment failure', it: 'computer, system, network, password or printer', finance: 'payment, payment slip, invoice or billing', hr: 'vacation, salary, timesheet, hiring or benefits' };
const sent = { positive: 'customer satisfied or praising', neutral: 'just information, no emotion', negative: 'customer unhappy or complaining' };
const prio = { high: 'risk to people safety or total stop', medium: 'affects production but no immediate risk', low: 'can wait for the normal routine' };
const kind = { code: 'asks to write or fix programming code', chat: 'general question, explanation or small talk', data: 'asks for a query or analysis of production data' };
const CASES_EN = [
  { id: 'triagem_manut', state: 'The motor of conveyor 3 in the warehouse is making a loud noise and stopped twice today.', q: 'Which department should handle this ticket?', criteria: dept, expect: 'maintenance' },
  { id: 'triagem_ti', state: 'I cannot log into the ERP system, it says my password expired.', q: 'Which department should handle this ticket?', criteria: dept, expect: 'it' },
  { id: 'triagem_fin', state: 'The supplier complained that the payment slip for invoice 4512 is overdue and was not paid.', q: 'Which department should handle this ticket?', criteria: dept, expect: 'finance' },
  { id: 'triagem_rh', state: 'I want to know how many vacation days I still have left this year.', q: 'Which department should handle this ticket?', criteria: dept, expect: 'hr' },
  { id: 'sentimento_neg', state: 'Terrible service, I waited 3 hours at the truck scale and nobody gave me any explanation.', q: 'What is the customer sentiment?', criteria: sent, expect: 'negative' },
  { id: 'sentimento_pos', state: 'Thank you so much for the fast unloading today, great team!', q: 'What is the customer sentiment?', criteria: sent, expect: 'positive' },
  { id: 'urgencia_alta', state: 'Ammonia leak in the cold room, strong smell in the corridor.', q: 'What is the priority of this alert?', criteria: prio, expect: 'high' },
  { id: 'urgencia_baixa', state: 'The light bulb in the administrative office bathroom burned out.', q: 'What is the priority of this alert?', criteria: prio, expect: 'low' },
  { id: 'roteamento_codigo', state: 'Write a Python function that computes the moving average of a list.', q: 'What kind of request is this?', criteria: kind, expect: 'code' },
  { id: 'roteamento_dados', state: 'How much soybean did we receive in silo 4 last week?', q: 'What kind of request is this?', criteria: kind, expect: 'data' },
  { id: 'simnao_sim', state: 'Silo 2 temperature: 48 °C. Alarm limit: 40 °C.', q: 'Is the temperature above the alarm limit?', expect: true },
  { id: 'simnao_nao', state: 'Silo 2 temperature: 31 °C. Alarm limit: 40 °C.', q: 'Is the temperature above the alarm limit?', expect: false },
];
const TESTS = process.env.LANG_TESTS === 'en' ? CASES_EN : CASES;

async function ask(c) {
  const q = c.criteria ? { type: 'choice', instructions: c.q, criteria: c.criteria } : { type: 'noul', instructions: c.q };
  const t0 = Date.now();
  const r = await fetch(`http://${HOST}:${PORT}/v1/systemone`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ state: c.state, questions: { t: q } }), signal: AbortSignal.timeout(60000) });
  const j = await r.json();
  if (!r.ok) throw Error(j?.error?.message || r.status);
  return { a: j.answers.t, ms: Date.now() - t0 };
}

const out = { date: new Date().toISOString(), cases: {} };
let ok = 0;
for (const c of TESTS) {
  try {
    const { a, ms } = await ask(c);
    const got = a.type === 'noul' ? a.noul >= 0.5 : a.choice;
    const pass = got === c.expect;
    const conf = a.type === 'noul' ? (got ? a.noul : 1 - a.noul) : (a.confidence ?? a.probabilities?.[a.choice]);
    ok += pass;
    out.cases[c.id] = { pass, expect: c.expect, got, conf, ms, raw: a };
    console.log(`  ${pass ? 'OK  ' : 'FAIL'} ${c.id.padEnd(18)} ${String(got).padEnd(11)} ${(conf * 100).toFixed(0).padStart(3)}%  ${ms} ms`);
  } catch (e) { out.cases[c.id] = { pass: false, err: String(e) }; console.log(`  ERR  ${c.id} ${e}`); }
}
const ms = Object.values(out.cases).map(x => x.ms).filter(Boolean).sort((a, b) => a - b);
out.score = ok; out.total = TESTS.length; out.median_ms = ms[Math.floor(ms.length / 2)];
console.log(`  -> ${ok}/${TESTS.length}, mediana ${out.median_ms} ms`);
fs.writeFileSync(`decisor-results${process.env.RESULT_SUFFIX || ""}.json`, JSON.stringify(out, null, 2));
