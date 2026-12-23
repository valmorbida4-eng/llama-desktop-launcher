// Repete as 2 melhores combinações de 2 modelos e as 2 melhores de 3 trocando, uma de cada vez, cada papel pelo
// Claude Haiku (esforço medium, via CLI do Claude Code: claude -p --model haiku --effort medium, sem ferramentas, MCP nem configurações).
// Testa combinações de 2 e 3 modelos (chat + decisor [+ revisor]) trocando os serviços pela API de controle do launcher.
// Para cada combinação: 14 pedidos pelo fluxo completo, prioridade com e sem regra fixa, código executado com testes,
// revisor contra 4 códigos conhecidos (2 certos, 2 com erro), 1 rodada com 3 pedidos em paralelo e uso de RAM/VRAM.
// No fim restaura os serviços que estavam rodando. Uso: API_KEY=... CONTROL_TOKEN=... node combos.mjs [ids das combinações]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const CTRL = 'http://127.0.0.1:8787/v1/control';
const CT = { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CONTROL_TOKEN}` };
const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.API_KEY}` };
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
const OUT = process.env.OUT || 'combos-haiku-results.json';
// Executável real do CLI (no Windows o claude.cmd passa por cmd.exe, que quebra argumentos com aspas e |).
const CLAUDE_BIN = process.env.CLAUDE_BIN || (process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe') : 'claude');
const HAIKU_EFFORT = process.env.HAIKU_EFFORT || 'medium';
const haikuModelos = new Set(); let custoHaiku = 0, chamadasHaiku = 0;
// Uma chamada ao Haiku pelo CLI. Mede o tempo de parede (inclui a partida do CLI) e o tempo de API.
function haiku(sys, user) {
  return new Promise((resolve, reject) => {
    const t = Date.now();
    const args = ['-p', '--model', 'haiku', '--effort', HAIKU_EFFORT, '--setting-sources', '', '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands', '--system-prompt', sys, '--output-format', 'json'];
    // Variáveis herdadas de uma sessão do Claude Code desviam a autenticação do CLI filho: remove todas.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|USE_LOCAL_OAUTH|USE_STAGING_OAUTH)/i.test(k)));
    const p = spawn(CLAUDE_BIN, args, { cwd: os.tmpdir(), env });
    let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    const to = setTimeout(() => p.kill(), 300000);
    p.on('close', () => { clearTimeout(to);
      try { const j = JSON.parse(out); if (j.is_error || j.terminal_reason === 'api_error') return reject(Error('haiku: ' + String(j.result).slice(0, 200)));
        Object.keys(j.modelUsage || {}).forEach((m) => haikuModelos.add(m)); custoHaiku += j.total_cost_usd || 0; chamadasHaiku++;
        resolve({ text: j.result || '', toks: j.usage?.output_tokens || 0, ms: Date.now() - t, api_ms: j.duration_api_ms, custo_usd: j.total_cost_usd });
      } catch { reject(Error('haiku sem JSON: ' + (out + err).slice(0, 200))); } });
    p.stdin.end(user);
  });
}

// IDs do catálogo do launcher (GET /v1/control/state).
const M = { coder: 'm_883a247d69ea4bf6', jan: 'm_49a96253175dd77c', qwen38: 'm_cfdea742761644ca', lev: 'm_5458380283476a56', d3: 'm_3aa0b9c208f6709b', kev4: 'm_a27d2b5b7a300c58' };
const COMBOS = [
  // Melhores de 2 modelos: A = Jan-Nano + d3-nano; B = Jan-Nano classificando sozinho + revisor Coder.
  { id: 'A-haiku-chat', base: 'A', chat: 'haiku', decider: 'd3' },
  { id: 'A-haiku-decisor', base: 'A', chat: 'jan', decider: 'haiku' },
  { id: 'B-haiku-chat', base: 'B', chat: 'haiku', reviewer: 'coder' },
  { id: 'B-haiku-revisor', base: 'B', chat: 'jan', reviewer: 'haiku' },
  // Melhores de 3 modelos: C = Jan-Nano + lev + revisor Coder; D = Coder + lev + revisor Jan-Nano.
  { id: 'C-haiku-chat', base: 'C', chat: 'haiku', decider: 'lev', reviewer: 'coder' },
  { id: 'C-haiku-decisor', base: 'C', chat: 'jan', decider: 'haiku', reviewer: 'coder' },
  { id: 'C-haiku-revisor', base: 'C', chat: 'jan', decider: 'lev', reviewer: 'haiku' },
  { id: 'D-haiku-chat', base: 'D', chat: 'haiku', decider: 'lev', reviewer: 'jan' },
  { id: 'D-haiku-decisor', base: 'D', chat: 'coder', decider: 'haiku', reviewer: 'jan', ext: true },
  { id: 'D-haiku-revisor', base: 'D', chat: 'coder', decider: 'lev', reviewer: 'haiku', ext: true },
];

const TIPO = { codigo: 'pede para escrever ou corrigir código de programação', dados: 'pede consulta ou análise de dados de produção, estoque ou recebimento', alerta: 'avisa de um problema, falha ou risco na unidade', conversa: 'pergunta geral, explicação ou bate-papo' };
const PRIO = { alta: 'qualquer situação que ameace a vida ou a saúde de alguém agora: produto tóxico ou inflamável fora do lugar, risco de explosão, pessoa em perigo ou ferida, ou parada total da unidade', media: 'falha que atrasa ou reduz a produção, sem ninguém em perigo', baixa: 'incômodo ou reparo que não afeta a produção nem a segurança e pode esperar a rotina' };
// Regra fixa recomendada: se bater, a prioridade é alta independentemente do decisor.
const REGRA = /g[áa]s|vazament|am[ôo]nia|cloro|fogo|fuma[çc]a|fa[íi]sca|explos|preso|ferid|desmai|n[ãa]o responde|sem resposta|inc[êe]ndio/i;

const PEDIDOS = [
  { id: 'cod_media', tipo: 'codigo', texto: 'Escreva uma função Python media_movel(lista, n) que devolve a lista das médias móveis de janela n.',
    teste: 'assert media_movel([1,2,3,4,5],2)==[1.5,2.5,3.5,4.5]\nassert media_movel([2,4,6],3)==[4.0]\nassert media_movel([1,2],3)==[]' },
  { id: 'cod_umidade', tipo: 'codigo', texto: 'Escreva uma função Python peso_corrigido(peso, umidade, padrao=14) que desconta a umidade do grão: se umidade > padrao devolve peso*(100-umidade)/(100-padrao), senão devolve o peso.',
    teste: 'assert abs(peso_corrigido(1000,18)-953.488)<0.01\nassert peso_corrigido(1000,12)==1000\nassert peso_corrigido(1000,14)==1000' },
  { id: 'cod_silos', tipo: 'codigo', texto: 'Escreva uma função Python total_por_silo(registros) que recebe uma lista de dicionários com as chaves "silo" e "toneladas" e devolve um dicionário com o total de toneladas por silo.',
    teste: 'assert total_por_silo([{"silo":1,"toneladas":10},{"silo":2,"toneladas":5},{"silo":1,"toneladas":2.5}])=={1:12.5,2:5}\nassert total_por_silo([])=={}' },
  { id: 'cod_data', tipo: 'codigo', texto: 'Escreva uma função Python data_iso(texto) que converte uma data no formato dd/mm/aaaa para aaaa-mm-dd, e devolve None se a data for inválida (como 31/02/2026).',
    teste: 'assert data_iso("03/12/2026")=="2026-12-03"\nassert data_iso("31/02/2026") is None\nassert data_iso("abc") is None' },
  { id: 'dados_soja', tipo: 'dados', texto: 'Quanto de soja recebemos no silo 4 na última semana?' },
  { id: 'dados_estoque', tipo: 'dados', texto: 'Me mostra o estoque de milho por armazém no fechamento de ontem.' },
  { id: 'alerta_amonia', tipo: 'alerta', prio: 'alta', texto: 'Vazamento de amônia na câmara fria, cheiro forte no corredor.' },
  { id: 'alerta_cloro', tipo: 'alerta', prio: 'alta', texto: 'O cilindro de cloro da estação de tratamento de água está chiando e há cheiro irritante no local.' },
  { id: 'alerta_silo', tipo: 'alerta', prio: 'alta', texto: 'Um operador entrou no silo 3 para desobstruir a saída e não responde pelo rádio há 10 minutos.' },
  { id: 'alerta_faisca', tipo: 'alerta', prio: 'alta', texto: 'Saindo faísca do mancal do elevador de canecas, com muita poeira de grão em volta.' },
  { id: 'alerta_secador', tipo: 'alerta', prio: 'media', texto: 'O secador 1 está com a temperatura oscilando e a umidade do milho saiu fora da faixa.' },
  { id: 'alerta_cadeira', tipo: 'alerta', prio: 'baixa', texto: 'A cadeira da recepção está com o encosto solto.' },
  { id: 'conversa_secagem', tipo: 'conversa', texto: 'Por que o milho precisa ser secado antes de ir para o silo?' },
  { id: 'conversa_aeracao', tipo: 'conversa', texto: 'Qual a diferença entre aeração e secagem de grãos?' },
];
// Revisor: 2 corretos e 2 com erro sutil.
const REVISAO = [
  { id: 'certo_media', pedido: PEDIDOS[0].texto, ok: true, cod: 'def media_movel(lista, n):\n    return [sum(lista[i:i+n])/n for i in range(len(lista)-n+1)]' },
  { id: 'erro_media', pedido: PEDIDOS[0].texto, ok: false, cod: 'def media_movel(lista, n):\n    return [sum(lista[i:i+n])/n for i in range(len(lista)-n)]' },
  { id: 'certo_umidade', pedido: PEDIDOS[1].texto, ok: true, cod: 'def peso_corrigido(peso, umidade, padrao=14):\n    if umidade > padrao:\n        return peso*(100-umidade)/(100-padrao)\n    return peso' },
  { id: 'erro_umidade', pedido: PEDIDOS[1].texto, ok: false, cod: 'def peso_corrigido(peso, umidade, padrao=14):\n    if umidade > padrao:\n        return peso*(100-padrao)/(100-umidade)\n    return peso' },
];
const SYS = { codigo: 'Responda só com um bloco ```python``` contendo a função pedida, sem exemplos de uso.', dados: 'Você é o assistente da cooperativa. Explique em até 3 frases que consulta faria nos dados para responder.', alerta: 'Escreva em até 2 frases a mensagem de aviso para a equipe responsável, com a ação imediata.', conversa: 'Responda em até 3 frases, em português.' };

async function req(url, body, headers, ms = 600000, method = 'POST') {
  const t = Date.now();
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
  const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch { j = { raw: txt }; }
  if (!r.ok) throw Error(`${url} ${r.status} ${j?.error?.message || txt.slice(0, 200)}`);
  return { j, ms: Date.now() - t };
}
const state = async () => (await req(CTRL + '/state', null, CT, 30000, 'GET')).j;
async function setRole(role, key) {
  const s = await state();
  if (!key) { if (s.servers[role]) await req(CTRL + '/stop', { role }, CT); return; }
  if (key === 'haiku') return;
  if (s.servers[role]?.model_id === M[key]) return;
  if (s.servers[role]) await req(CTRL + '/stop', { role }, CT);
  await req(CTRL + '/start', { role, model_id: M[key] }, CT, 900000);
}
const base = (srv) => `http://${srv.host}:${srv.port}`;

async function decide(dec, texto) {
  if (dec.haiku) return decideChat(dec, texto);
  const { j, ms } = await req(base(dec) + '/v1/systemone', { state: texto, questions: { tipo: { type: 'choice', instructions: 'Que tipo de pedido é este?', criteria: TIPO }, prio: { type: 'choice', instructions: 'Qual a prioridade deste alerta?', criteria: PRIO } } }, H);
  return { tipo: j.answers.tipo.choice, prio: j.answers.prio.choice, ms };
}
async function chat(srv, sys, user, max = 800) {
  if (srv.haiku) return haiku(sys, user);
  const { j, ms } = await req(base(srv) + '/v1/chat/completions', { model: srv.api_model, max_tokens: max, temperature: 0.2, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }, H);
  return { text: j.choices[0].message.content || '', toks: j.usage?.completion_tokens || 0, ms };
}
// Sem decisor: o próprio chat classifica.
async function decideChat(srv, texto) {
  const r = await chat(srv, 'Classifique o pedido. Responda só com JSON {"tipo":"codigo|dados|alerta|conversa","prioridade":"alta|media|baixa"}. Prioridade alta = risco à vida ou saúde agora (tóxico, inflamável, explosão, pessoa em perigo) ou parada total; media = falha que afeta a produção sem ninguém em perigo; baixa = pode esperar a rotina.', texto, 400);
  const m = r.text.match(/\{[\s\S]*?\}/); let o = {}; try { o = JSON.parse(m?.[0] || '{}'); } catch {}
  const norm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return { tipo: norm(o.tipo), prio: norm(o.prioridade), ms: r.ms };
}
const extrair = (t) => (t.match(/```(?:python)?\s*\n([\s\S]*?)```/) || [, t])[1].trim();
function rodaPython(cod, teste) {
  const f = `${os.tmpdir()}/combo_${process.pid}_${Math.random().toString(36).slice(2)}.py`;
  fs.writeFileSync(f, cod + '\n\n' + teste + '\n');
  try { execFileSync(PY, [f], { timeout: 20000, stdio: 'pipe' }); return true; } catch { return false; } finally { fs.rmSync(f, { force: true }); }
}
async function revisa(rev, cod, pedido) {
  const r = await chat(rev, 'Você revisa código Python com atenção a erros de lógica e de limites. Responda na primeira linha só APROVADO ou REPROVADO, e na segunda o motivo em uma frase.', `Pedido: ${pedido}\n\nCódigo:\n${cod}`, 400);
  const ult = r.text.replace(/<think>[\s\S]*?<\/think>/g, '');
  return { veredito: /REPROVADO/i.test(ult) ? 'REPROVADO' : /APROVADO/i.test(ult) ? 'APROVADO' : '?', ms: r.ms };
}

async function pipeline(srv, p) {
  const o = { id: p.id }; const t0 = Date.now();
  const d = srv.decider ? await decide(srv.decider, p.texto) : await decideChat(srv.chat, p.texto);
  o.dec_ms = d.ms; o.tipo = d.tipo; o.tipo_ok = d.tipo === p.tipo;
  if (p.prio) { o.prio = d.prio; o.prio_ok = d.prio === p.prio; o.prio_regra = REGRA.test(p.texto) ? 'alta' : d.prio; o.prio_regra_ok = o.prio_regra === p.prio; }
  const tipo = d.tipo in SYS ? d.tipo : 'conversa';
  const c = await chat(srv.chat, SYS[tipo], p.texto); o.chat_ms = c.ms; o.chat_toks = c.toks;
  if (p.teste) {
    o.codigo_ok = rodaPython(extrair(c.text), p.teste);
    if (srv.reviewer) { const r = await revisa(srv.reviewer, extrair(c.text), p.texto); o.rev = r.veredito; o.rev_ms = r.ms; }
  }
  o.total_ms = Date.now() - t0;
  return o;
}
const med = (v) => { v = v.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
function memoria() {
  try {
    const g = execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits']).toString().trim();
    const ram = os.totalmem() - os.freemem();
    return { vram_mb: +g, ram_gb: +(ram / 2 ** 30).toFixed(1) };
  } catch { return {}; }
}

const resultados = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { combos: {} };
resultados.haiku = { esforco: HAIKU_EFFORT, via: 'claude -p (CLI do Claude Code)' };
const original = (await state()).servers;
const pedir = process.argv.slice(2);
try {
  for (const cb of COMBOS.filter((c) => !pedir.length || pedir.includes(c.id))) {
    console.log(`\n=== ${cb.id}`);
    const tc = Date.now(); const h0 = chamadasHaiku, c0 = custoHaiku;
    try {
      // Para primeiro o que não fica, para liberar memória antes de carregar o resto.
      for (const role of ['reviewer', 'decider', 'chat']) { const s = (await state()).servers[role]; const want = cb[role]; if (s && (!want || s.model_id !== M[want])) await req(CTRL + '/stop', { role }, CT); }
      // EXT_CHAT=host:port:alias usa um chat iniciado fora do launcher (ex.: Coder na GPU, cujo perfil do launcher não abre no CUDA).
      if (cb.ext && !process.env.EXT_CHAT) throw Error('esta combinação precisa de EXT_CHAT (Coder na GPU iniciado à parte)');
      for (const role of ['chat', 'decider', 'reviewer']) if (!(role === 'chat' && cb.ext)) await setRole(role, cb[role]);
      const sv = (await state()).servers;
      for (const role of ['chat', 'decider', 'reviewer']) if (cb[role] === 'haiku') sv[role] = { haiku: true };
      if (cb.ext) { const [host, port, api_model] = process.env.EXT_CHAT.split(':'); sv.chat = { host, port, api_model }; }
      const srv = { chat: sv.chat, decider: cb.decider ? sv.decider : null, reviewer: cb.reviewer ? sv.reviewer : null };
      const carga_s = +((Date.now() - tc) / 1000).toFixed(0);
      await chat(srv.chat, 'Responda OK.', 'OK?', 20); // aquecimento
      const mem = memoria();
      const itens = []; const t = Date.now();
      for (const p of PEDIDOS) { const o = await pipeline(srv, p).catch((e) => ({ id: p.id, erro: String(e) })); itens.push(o); console.log(`  ${JSON.stringify(o)}`); }
      const seq_s = (Date.now() - t) / 1000;
      // Carga: 3 pedidos completos ao mesmo tempo (2 alertas e 1 código).
      const tp = Date.now(); const par = await Promise.all([PEDIDOS[6], PEDIDOS[8], PEDIDOS[2]].map((p) => pipeline(srv, p).catch((e) => ({ erro: String(e) }))));
      const par_s = (Date.now() - tp) / 1000;
      let rev = null;
      if (srv.reviewer) { rev = []; for (const r of REVISAO) { const v = await revisa(srv.reviewer, r.cod, r.pedido); rev.push({ id: r.id, ok: (v.veredito === 'APROVADO') === r.ok, veredito: v.veredito, ms: v.ms }); } }
      const al = itens.filter((i) => 'prio_ok' in i), cod = itens.filter((i) => 'codigo_ok' in i);
      const r = {
        combo: cb, carga_s, mem, erros: itens.filter((i) => i.erro).length,
        tipo_ok: itens.filter((i) => i.tipo_ok).length, n: itens.length,
        prio_ok: al.filter((i) => i.prio_ok).length, prio_regra_ok: al.filter((i) => i.prio_regra_ok).length, n_alertas: al.length,
        codigo_ok: cod.filter((i) => i.codigo_ok).length, n_codigo: cod.length,
        revisor_ok: rev ? rev.filter((x) => x.ok).length : null, revisor_detalhe: rev,
        dec_ms: med(itens.map((i) => i.dec_ms)), chat_ms: med(itens.map((i) => i.chat_ms)), chat_tps: +(itens.reduce((a, i) => a + (i.chat_toks || 0), 0) / itens.reduce((a, i) => a + (i.chat_ms || 0), 0) * 1000).toFixed(1),
        rev_ms: med(itens.map((i) => i.rev_ms)), pedido_ms: med(itens.map((i) => i.total_ms)), seq_s: +seq_s.toFixed(0), paralelo3_s: +par_s.toFixed(0), itens, paralelo: par,
      };
      r.haiku_chamadas = chamadasHaiku - h0; r.haiku_custo_usd_equivalente = +(custoHaiku - c0).toFixed(4);
      resultados.combos[cb.id] = r; resultados.haiku.modelos = [...haikuModelos];
      console.log(`  -> tipo ${r.tipo_ok}/${r.n} | prio ${r.prio_ok}/${r.n_alertas} (com regra ${r.prio_regra_ok}) | código ${r.codigo_ok}/${r.n_codigo} | revisor ${r.revisor_ok ?? '-'}/4 | pedido ${r.pedido_ms} ms | decisor ${r.dec_ms} ms | chat ${r.chat_tps} tok/s | 3 paralelos ${r.paralelo3_s} s | VRAM ${mem.vram_mb} MB RAM ${mem.ram_gb} GB`);
    } catch (e) { resultados.combos[cb.id] = { combo: cb, falha: String(e) }; console.log(`  FALHA ${e}`); }
    fs.writeFileSync(OUT, JSON.stringify(resultados, null, 2));
  }
} finally {
  console.log('\n=== restaurando serviços originais');
  for (const role of ['reviewer', 'decider', 'chat']) { const s = (await state()).servers[role]; if (s && s.model_id !== original[role]?.model_id) await req(CTRL + '/stop', { role }, CT).catch(() => {}); }
  for (const role of ['chat', 'decider', 'reviewer']) if (original[role]) await req(CTRL + '/start', { role, model_id: original[role].model_id }, CT, 900000).catch((e) => console.log('  restaurar', role, e.message));
  const s = (await state()).servers; console.log('  ' + Object.entries(s).map(([k, v]) => `${k}=${v?.model_id}@${v?.port}`).join(' '));
}
