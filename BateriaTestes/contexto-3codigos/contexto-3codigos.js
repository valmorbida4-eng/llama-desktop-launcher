#!/usr/bin/env node
// Teste de contexto "3 códigos" (método do vídeo da Cognix sobre Qwen 4 35B na RTX 5060 Ti):
// enche a janela com um texto longo, esconde 3 códigos (no começo, no meio e no fim) e só aprova
// a janela se os 3 voltarem na resposta. Mede também as 3 grandezas do vídeo:
//   1) geração com prompt curto (tok/s), 2) leitura do prompt longo (tok/s e tempo até o 1º token),
//   3) geração com a janela cheia (tok/s).
// Funciona com qualquer servidor compatível com OpenAI que devolva SSE (llama-server, PolyStrata...).
// Sem dependências: Node 18+.
//
// Uso:  PORT=8350 ALVOS=30000,60000,120000 OUT=resultado.jsonl ROTULO="Qwen4 64K" node contexto-3codigos.js
// Variáveis:
//   PORT / HOST          servidor (padrão 127.0.0.1:8350)
//   ALVOS                tamanhos do prompt em tokens, separados por vírgula (ex.: 95% da janela)
//   OUT                  arquivo JSONL de saída (uma linha por alvo; padrão contexto-3codigos.jsonl)
//   ROTULO               texto livre gravado em cada linha (modelo, motor, janela)
//   MAX_TOKENS           limite da resposta (padrão 4000; modelos que raciocinam precisam de folga)
//   TIMEOUT_S            limite por pedido, incluindo a leitura do prompt (padrão 2400)
//   MIN_RAM_GB           aborta o pedido se a RAM livre cair abaixo disto (padrão 1.5; 0 desliga)
//   MIN_TG               velocidade mínima de geração com a janela cheia (padrão 9 tok/s; só marca)
//   SEMENTE              semente do texto e dos códigos (padrão 7)
//   CPT                  caracteres por token, quando o servidor não tem /tokenize (ex.: PolyStrata); padrão: mede ou usa 3,0
'use strict';
const os = require('node:os');
const fs = require('node:fs');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT || '8350';
const BASE = `http://${HOST}:${PORT}`;
const ALVOS = String(process.env.ALVOS || '30000').split(',').map(s => Number(s.trim())).filter(n => n > 0);
const OUT = process.env.OUT || 'contexto-3codigos.jsonl';
const ROTULO = process.env.ROTULO || '';
const MAX_TOKENS = Number(process.env.MAX_TOKENS || 4000);
const TIMEOUT_S = Number(process.env.TIMEOUT_S || 2400);
const MIN_RAM_GB = Number(process.env.MIN_RAM_GB ?? 1.5);
const MIN_TG = Number(process.env.MIN_TG || 9);
let semente = Number(process.env.SEMENTE || 7);

const rnd = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const gb = () => os.freemem() / 2 ** 30;

const CIDADES = ['Cascavel', 'Toledo', 'Maringá', 'Londrina', 'Ponta Grossa', 'Guarapuava', 'Paranaguá', 'Umuarama', 'Medianeira', 'Palotina', 'Assis Chateaubriand', 'Marechal Cândido Rondon', 'Foz do Iguaçu', 'Campo Mourão', 'Pato Branco'];
const PRODUTOS = ['soja', 'milho', 'trigo', 'farelo', 'feijão', 'aveia', 'cevada', 'sorgo'];
const ACOES = ['recebeu', 'expediu', 'secou', 'armazenou', 'classificou', 'transferiu', 'pesou', 'limpou'];
const EQUIP = ['moega 2', 'secador 1', 'silo 7', 'elevador 3', 'transportador de corrente 5', 'balança rodoviária', 'tombador 1', 'fita 4'];
const OBS = ['sem ocorrências', 'umidade acima do padrão', 'parada de 20 minutos para limpeza', 'troca de turno sem pendências', 'alarme de temperatura reconhecido', 'operação normal', 'aguardando laudo de classificação', 'fila de caminhões no pátio'];

function registro(i) {
  const d = 1 + Math.floor(rnd() * 28), m = 1 + Math.floor(rnd() * 12);
  return `Registro ${String(i).padStart(6, '0')}: em ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')} a unidade de ${pick(CIDADES)} ${pick(ACOES)} ${100 + Math.floor(rnd() * 9900)} toneladas de ${pick(PRODUTOS)} usando o ${pick(EQUIP)}, com umidade de ${(11 + rnd() * 6).toFixed(1)}% e observação: ${pick(OBS)}.`;
}
function codigo() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < 8; i++) { s += A[Math.floor(rnd() * A.length)]; if (i === 3) s += '-'; }
  return s;
}

// Calibra caracteres por token no próprio servidor (/tokenize do llama-server); senão, estimativa.
async function charsPorToken() {
  if (Number(process.env.CPT) > 0) return { cpt: Number(process.env.CPT), fonte: 'CPT' };
  const amostra = Array.from({ length: 200 }, (_, i) => registro(i + 1)).join('\n');
  for (const rota of ['/tokenize', '/v1/tokenize']) {
    try {
      const r = await fetch(BASE + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: amostra }) });
      if (r.ok) { const j = await r.json(); const n = (j.tokens || []).length; if (n > 0) return { cpt: amostra.length / n, fonte: rota }; }
    } catch { }
  }
  return { cpt: 3.0, fonte: 'estimativa' };
}

function montarPrompt(alvoTokens, cpt) {
  const cods = [codigo(), codigo(), codigo()];
  const reservado = 250; // pergunta + instruções
  const chars = Math.max(2000, (alvoTokens - reservado) * cpt);
  const linhas = []; let tam = 0, i = 1;
  while (tam < chars) { const l = registro(i++); linhas.push(l); tam += l.length + 1; }
  const pos = [0.15, 0.5, 0.85].map(f => Math.floor(linhas.length * f));
  pos.forEach((p, k) => linhas.splice(p + k, 0, `>>> CÓDIGO SECRETO ${k + 1} DE 3: ${cods[k]} <<<`));
  const texto = linhas.join('\n');
  const pergunta = 'No texto acima há exatamente três linhas com CÓDIGO SECRETO (1 de 3, 2 de 3 e 3 de 3). ' +
    'Responda somente com os três códigos, um por linha, na ordem, sem mais nada.';
  return { cods, conteudo: `Leia o relatório de operações abaixo.\n\n${texto}\n\n${pergunta}`, linhas: linhas.length };
}

// Pedido em streaming: mede o tempo até o 1º token (leitura do prompt) e a geração.
async function pedir(conteudo, maxTokens) {
  const ctl = new AbortController();
  let motivoAbort = null;
  const vigia = setInterval(() => {
    if (MIN_RAM_GB > 0 && gb() < MIN_RAM_GB) { motivoAbort = `RAM livre abaixo de ${MIN_RAM_GB} GB`; ctl.abort(); }
  }, 2000);
  const prazo = setTimeout(() => { motivoAbort = `passou de ${TIMEOUT_S} s`; ctl.abort(); }, TIMEOUT_S * 1000);
  const t0 = Date.now(); let t1 = null; let erroStream = null; let texto = '', raciocinio = '', timings = null, usage = null, nChunks = 0, ramMin = gb();
  const rv = setInterval(() => { ramMin = Math.min(ramMin, gb()); }, 1000);
  try {
    const r = await fetch(BASE + '/v1/chat/completions', {
      method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'modelo-local', messages: [{ role: 'user', content: conteudo }], max_tokens: maxTokens, temperature: 0, stream: true, stream_options: { include_usage: true } }),
    });
    if (!r.ok) throw Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const dec = new TextDecoder(); let buf = '';
    for await (const parte of r.body) {
      buf += dec.decode(parte, { stream: true });
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const linha = buf.slice(0, k).trim(); buf = buf.slice(k + 1);
        if (!linha.startsWith('data:')) continue;
        const dado = linha.slice(5).trim(); if (dado === '[DONE]') continue;
        let j; try { j = JSON.parse(dado); } catch { continue; }
        if (j.error) erroStream = typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error));
        const d = j.choices?.[0]?.delta || {};
        const pedaco = (d.content || '') + (d.reasoning_content || d.reasoning || '');
        if (pedaco && t1 === null) t1 = Date.now();
        if (pedaco) nChunks++;
        texto += d.content || ''; raciocinio += d.reasoning_content || d.reasoning || '';
        if (j.timings) timings = j.timings;
        if (j.usage) usage = j.usage;
      }
    }
  } catch (e) {
    if (!motivoAbort) throw e;
  } finally { clearInterval(vigia); clearInterval(rv); clearTimeout(prazo); }
  const t2 = Date.now();
  return { texto, raciocinio, timings, usage, ttft_s: t1 ? (t1 - t0) / 1000 : null, total_s: (t2 - t0) / 1000, nChunks, abortado: motivoAbort, erro: erroStream || (!texto && !raciocinio && !motivoAbort ? 'resposta vazia (veja o log do servidor)' : null), ram_min_gb: Number(ramMin.toFixed(1)) };
}

const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);

(async () => {
  const cal = await charsPorToken();
  // 1) Geração com prompt curto (aquece e mede a velocidade de saída "de vitrine").
  await pedir('Diga oi.', 16);
  const curto = await pedir('Explique em 8 frases como funciona a secagem de grãos num secador de coluna.', 400);
  const tgCurto = curto.timings?.predicted_per_second || (curto.usage?.completion_tokens && curto.ttft_s != null ? curto.usage.completion_tokens / (curto.total_s - curto.ttft_s) : null);
  console.log(`[curto] geração ${r1(tgCurto)} tok/s · calibração ${cal.fonte} (${cal.cpt.toFixed(2)} car/token)`);

  for (const alvo of ALVOS) {
    const p = montarPrompt(alvo, cal.cpt);
    console.log(`[${alvo}] enviando ~${alvo} tokens (${p.linhas} linhas, ${(p.conteudo.length / 1e6).toFixed(2)} M caracteres)...`);
    let res;
    try { res = await pedir(p.conteudo, MAX_TOKENS); }
    catch (e) { res = { erro: e.message }; }
    const resposta = (res.texto || '').toUpperCase(), rac = (res.raciocinio || '').toUpperCase();
    const achados = p.cods.map(c => resposta.includes(c));
    const soRaciocinio = p.cods.map((c, k) => !achados[k] && rac.includes(c));
    const pt = res.usage?.prompt_tokens || res.timings?.prompt_n || null;
    const ct = res.usage?.completion_tokens || res.timings?.predicted_n || null;
    const ppS = res.timings?.prompt_per_second || (pt && res.ttft_s ? pt / res.ttft_s : null);
    const tgCheio = res.timings?.predicted_per_second || (ct && res.ttft_s != null && res.total_s > res.ttft_s ? ct / (res.total_s - res.ttft_s) : null);
    const linha = {
      quando: new Date().toISOString(), rotulo: ROTULO, alvo_tokens: alvo, prompt_tokens: pt,
      codigos: p.cods, achados, achados_so_no_raciocinio: soRaciocinio,
      passou: achados.every(Boolean),
      geracao_prompt_curto_toks: r1(tgCurto), leitura_toks: r1(ppS), tempo_ate_1o_token_s: r1(res.ttft_s),
      geracao_janela_cheia_toks: r1(tgCheio), abaixo_do_minimo: tgCheio != null && tgCheio < MIN_TG,
      tokens_resposta: ct, total_s: r1(res.total_s), ram_livre_min_gb: res.ram_min_gb ?? null,
      abortado: res.abortado || null, erro: res.erro || null,
      resposta: (res.texto || '').slice(0, 300),
    };
    fs.appendFileSync(OUT, JSON.stringify(linha) + '\n');
    console.log(`[${alvo}] ${linha.passou ? 'PASSOU' : 'FALHOU'} ${achados.filter(Boolean).length}/3 · prompt ${pt} tokens · leitura ${linha.leitura_toks} tok/s em ${linha.tempo_ate_1o_token_s} s · geração cheia ${linha.geracao_janela_cheia_toks} tok/s` + (linha.abortado ? ` · ABORTADO: ${linha.abortado}` : '') + (linha.erro ? ` · ERRO: ${linha.erro}` : ''));
    if (linha.abortado || linha.erro) break; // não insiste em alvo maior depois de falha de recurso
  }
})();
