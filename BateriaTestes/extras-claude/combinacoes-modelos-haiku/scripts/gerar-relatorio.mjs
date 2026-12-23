// Gera o relatório (HTML) a partir dos JSON de resultado. Depois: msedge --headless --print-to-pdf.
// Uso: node gerar-relatorio.mjs <pasta-dos-resultados> <saida.html>
import fs from 'node:fs';
import path from 'node:path';

const [dir, saida] = process.argv.slice(2);
const ler = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const combos = ler('combos-results.json').combos, haiku = ler('combos-haiku-results.json'), cx = ler('complexo/complexo-results.json');
const paginas = fs.existsSync(path.join(dir, 'complexo/paginas-check.json')) ? ler('complexo/paginas-check.json') : {};
const maquina = ler('maquina.json');
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const s = (ms) => (ms == null ? '–' : (ms / 1000).toFixed(1).replace('.', ',') + ' s');
const tab = (cab, linhas) => `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const NOME = { jan: 'Jan-Nano', coder: 'Qwen2.5-Coder 7B', qwen38: 'Qwen3.8 (Strata)', lev: 'lev', d3: 'd3-nano', kev4: 'Kev-4B', haiku: '<b>Haiku</b>' };
const nomeCombo = (c) => [`chat ${NOME[c.chat]}`, c.decider ? `decisor ${NOME[c.decider]}` : 'chat classifica', c.reviewer ? `revisor ${NOME[c.reviewer]}` : null].filter(Boolean).join(' · ');
const linhaCombo = (id, r) => r.falha ? [esc(id), nomeCombo(r.combo), `<i>não rodou: ${esc(r.falha.split(' 409 ').pop().split(' 500 ').pop().slice(0, 90))}</i>`, '', '', '', '', '', '']
  : [esc(id), nomeCombo(r.combo), `${r.tipo_ok}/${r.n}`, `${r.prio_ok}/${r.n_alertas} (${r.prio_regra_ok}/${r.n_alertas})`, `${r.codigo_ok}/${r.n_codigo}`, r.revisor_ok == null ? '–' : `${r.revisor_ok}/4`, s(r.pedido_ms), s(r.dec_ms), `${r.paralelo3_s} s`];
const CAB = ['ID', 'Combinação', 'Tipo', 'Prioridade (com regra)', 'Código', 'Revisor', 'Por pedido', 'Decisor', '3 juntos'];

// Bateria complexa
const linhasGer = Object.entries(cx.gerar).map(([rot, ts]) => {
  const h = ts.filter((t) => t.hanoi.ok).length;
  const pg = ts.map((t) => paginas[t.pagina.arquivo]?.nota || (t.pagina.arquivo ? 'não verificada' : 'sem HTML')).join(' · ');
  const det = ts.map((t) => t.hanoi.ok ? '23 mov. ✓' : esc((t.hanoi.erro || `${t.hanoi.n} mov. (${t.hanoi.valido})`).split('\n').filter(Boolean).pop().slice(0, 70))).join(' · ');
  return [NOME[rot] || rot, `${h}/${ts.length}`, det, pg, s(ts.reduce((a, t) => a + (t.hanoi.ms || 0), 0) / ts.length), s(ts.reduce((a, t) => a + (t.pagina.ms || 0), 0) / ts.length)];
});
const linhasRev = Object.entries(cx.revisar).map(([rot, vs]) => [NOME[rot] || rot, `${vs.filter((v) => v.acertou).length}/${vs.length}`, vs.map((v) => `${esc(v.arquivo.replace('.py', ''))}: ${v.codigo_certo ? 'certo' : 'errado'} → ${v.veredito}`).join('<br>'), s(vs.reduce((a, v) => a + (v.ms || 0), 0) / vs.length)]);
const linhasDec = Object.entries(cx.decidir).map(([rot, vs]) => [NOME[rot.replace('-nano', '')] || rot, vs.map((v) => `${v.id}: ${v.tipo}${v.ok ? ' ✓' : ' ✗'}`).join(' · '), s(vs.reduce((a, v) => a + v.ms, 0) / vs.length)]);

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Combinações de modelos locais e Haiku</title>
<style>
@page { size: A4 landscape; margin: 14mm 12mm; }
body { font-family: "Segoe UI", Arial, sans-serif; font-size: 10.5pt; color: #1d2330; line-height: 1.4; }
h1 { font-size: 20pt; margin: 0 0 4px; color: #12325b; } h2 { font-size: 14pt; color: #12325b; border-bottom: 2px solid #c9d6ea; padding-bottom: 3px; margin-top: 22px; page-break-after: avoid; }
h3 { font-size: 11.5pt; margin: 14px 0 4px; } .sub { color: #5a6475; margin-bottom: 14px; }
table { border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 9pt; page-break-inside: auto; } tr { page-break-inside: avoid; }
th { background: #12325b; color: #fff; text-align: left; padding: 4px 6px; font-weight: 600; } td { border-bottom: 1px solid #dde3ec; padding: 4px 6px; vertical-align: top; }
tbody tr:nth-child(even) td { background: #f5f7fb; } .destaque { background: #eaf5ea; border-left: 4px solid #2f7d32; padding: 8px 12px; margin: 10px 0; }
.alerta { background: #fff5e6; border-left: 4px solid #c77700; padding: 8px 12px; margin: 10px 0; } ul { margin: 4px 0 8px 18px; padding: 0; } li { margin: 2px 0; }
code { font-family: Consolas, monospace; font-size: 9pt; background: #eef1f6; padding: 0 3px; } .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; }
</style></head><body>
<h1>Combinações de modelos locais e Claude Haiku no Llama Desktop Launcher</h1>
<div class="sub">Testes de 02 a 04/12/2026 · decisores, combinações de 2 e 3 modelos, Haiku em cada papel e bateria de código complexo</div>

<h2>1. Máquina e software do teste</h2>
<div class="grid"><div>${tab(['Item', 'Valor'], maquina.hardware.map(([k, v]) => [k, esc(v)]))}</div><div>${tab(['Item', 'Valor'], maquina.software.map(([k, v]) => [k, esc(v)]))}</div></div>
<p>Papéis: <b>chat</b> na GPU (RTX 3060 6 GB); <b>decisor</b> e <b>revisor</b> na CPU, como o launcher roda por padrão. O Haiku foi chamado pelo CLI do Claude Code
(<code>claude -p --model haiku --effort medium</code>, sem ferramentas, MCP nem configurações do usuário); o tempo dele inclui ~3 s de partida do CLI por chamada.</p>

<h2>2. Como foi medido</h2>
<ul>
<li><b>Fluxo completo</b> por pedido: o decisor classifica o tipo (código, dados, alerta, conversa) e a prioridade; o chat responde; se for código, ele é <b>executado com testes em Python</b>; o revisor dá APROVADO/REPROVADO.</li>
<li>14 pedidos: 4 de código (média móvel, desconto de umidade, total por silo, data ISO), 2 de dados, 6 alertas (amônia, cloro, operador preso no silo, faísca com poeira = alta; secador = média; cadeira = baixa) e 2 de conversa.</li>
<li><b>Regra fixa</b> de prioridade: palavras como gás, vazamento, amônia, cloro, fogo, faísca, explosão, preso, ferido, "não responde" forçam "alta". A coluna mostra o acerto do modelo sozinho e, entre parênteses, com a regra.</li>
<li><b>Revisor</b>: 4 códigos conhecidos (2 certos, 2 com erro sutil: limite da janela e fórmula invertida).</li>
<li><b>3 juntos</b>: três pedidos completos ao mesmo tempo (2 alertas e 1 código), para medir a disputa de CPU e GPU.</li>
</ul>

<h2>3. Combinações de 2 e 3 modelos locais</h2>
${tab(CAB, Object.entries(combos).map(([id, r]) => linhaCombo(id, r)))}
<ul>
<li>Jan-Nano foi o único chat que acertou os 4 códigos em todas as combinações; o Coder errou a média móvel sempre, o Qwen3.8 errou a data.</li>
<li>Sem a regra, todo decisor errou algum alerta de vida (lev: faísca → baixa; d3-nano: cloro → baixa e operador preso → média). Com a regra, 6/6 em todas.</li>
<li>O lev fica ~13 s com o chat carregado (o d3-nano ~5 s): dobra o tempo do pedido sem ganho depois da regra.</li>
<li>Qwen3.8 (Strata) ocupa quase toda a RAM: com ele no ar o decisor nem carregou.</li>
</ul>

<h2>4. Haiku (esforço medium) em cada papel das 4 melhores combinações</h2>
<p>Bases: <b>A</b> = Jan-Nano + d3-nano · <b>B</b> = Jan-Nano classificando sozinho + revisor Coder (melhores de 2 modelos) · <b>C</b> = Jan-Nano + lev + revisor Coder · <b>D</b> = Coder + lev + revisor Jan-Nano (melhores de 3 modelos). Em cada linha, um papel foi trocado pelo Haiku.</p>
${tab(CAB, Object.entries(haiku.combos).map(([id, r]) => linhaCombo(id, r)))}
<ul>
<li><b>Haiku como decisor</b>: 6/6 nas prioridades sem precisar da regra e 14/14 nos tipos, em ~4,5 s (o d3-nano faz 4/6 em ~5 s; o lev 5/6 em ~13 s). É o melhor decisor testado.</li>
<li><b>Haiku como chat</b>: acertou 15 dos 16 códigos (errou uma vez a média móvel) e responde em ~4–5 s, mas o pedido inteiro fica mais lento que com o Jan-Nano local, porque cada chamada paga a partida do CLI e a rede.</li>
<li><b>Haiku como revisor</b>: pelo texto do motivo ele achou os dois erros em todas as vezes, mas a primeira linha (APROVADO/REPROVADO) às vezes contradiz o motivo, e ele reprova o código certo da média móvel por não validar <code>n = 0</code>. Pelo veredito estrito ficou entre 1/4 e 3/4.</li>
</ul>

<h2>5. Bateria de código complexo</h2>
<p><b>Torre de Hanói com 5 torres e 8 discos</b>: o código é executado e cada movimento é simulado (legalidade, estado final) e o total comparado ao ótimo de Frame–Stewart (23). Também se testa 3 discos/3 torres (7) e 6 discos/4 torres (17).
<b>Página de busca de preços</b>: aberta num navegador e verificada automaticamente em 7 requisitos (campos com os ids pedidos, ≥10 produtos, preço no formato R$, busca sem diferenciar maiúsculas, preço máximo, ordenação crescente/decrescente e a mensagem "Nenhum produto encontrado"). Duas tentativas por modelo.</p>
<div class="destaque"><b>Resultado:</b> só o Haiku resolveu a Torre de Hanói com 5 torres e 8 discos no ótimo (23 movimentos) e fez a página cumprindo os 7 requisitos, nas duas tentativas. O Jan-Nano entregou um algoritmo que coloca disco maior sobre menor (69 movimentos) e uma página que funciona mas com o preço no formato errado (R$ 249.99). O Coder errou a Hanói (erro de sintaxe e recursão infinita) e as páginas (uma esconde todos os produtos, outra tem só 1 produto). Os três decisores (d3-nano, lev e Haiku) roteiam os dois pedidos para código.</div>
<h3>Geração (chat)</h3>
${tab(['Modelo', 'Hanói ótimo', 'Detalhe Hanói', 'Página (requisitos)', 'Tempo Hanói', 'Tempo página'], linhasGer)}
<h3>Revisores julgando os códigos de Hanói gerados</h3>
${tab(['Revisor', 'Acertos', 'Vereditos', 'Tempo médio'], linhasRev)}
<h3>Decisores roteando os dois pedidos complexos</h3>
${tab(['Decisor', 'Classificação', 'Tempo médio'], linhasDec)}

<h2>6. Conclusão e recomendação</h2>
<div class="destaque"><b>Uso local, sem nuvem:</b> Jan-Nano (chat, GPU) + d3-nano (decisor, CPU) + regra fixa de prioridade + testes executáveis para código.
Acerta tudo o que importa no fluxo do dia a dia, ~7 s por pedido, 21 s para três ao mesmo tempo, com folga de memória. É a configuração aplicada no launcher.</div>
<div class="destaque"><b>Com nuvem disponível:</b> trocar o decisor pelo Haiku (6/6 de prioridade sem regra, ~4,5 s) e usar o Haiku como chat nas tarefas difíceis de código, onde os modelos locais falham (ver a Torre de Hanói). Manter a regra fixa mesmo assim, por ser barata e não depender de rede.</div>
<div class="alerta"><b>Revisor:</b> nos códigos complexos (Hanói), Coder e Haiku julgaram certo os 6 casos; o Jan-Nano reprova tudo, inclusive o código certo. Nos erros sutis (limite de janela), o Coder deixa passar e o Haiku acha o erro no motivo, mas às vezes escreve o veredito contrário. A barreira de código continua sendo os testes executáveis; o revisor serve como segunda opinião.</div>
<ul>
<li>Evitar o Qwen3.8 (Strata) no dia a dia: 5–6 tok/s e quase toda a RAM.</li>
<li>O perfil de chat do Qwen2.5-Coder no launcher usa o dispositivo <code>Vulkan1</code>, que não existe no motor CUDA: não inicia como chat até o perfil ser corrigido.</li>
<li>A API de controle do launcher sobe os serviços só em 127.0.0.1; para acesso remoto, iniciar pela interface.</li>
</ul>
<p>Custo equivalente informado pelo CLI para todas as chamadas ao Haiku nas combinações: US$ ${Object.values(haiku.combos).reduce((a, r) => a + (r.haiku_custo_usd_equivalente || 0), 0).toFixed(2).replace(".", ",")} (${Object.values(haiku.combos).reduce((a, r) => a + (r.haiku_chamadas || 0), 0)} chamadas; a conta usada é de assinatura, então é só referência).</p>
<p class="sub">Scripts e resultados brutos (JSON) na pasta <code>BateriaTestes/combinacoes</code> do repositório.</p>
</body></html>`;
fs.writeFileSync(saida, html);
console.log('html gerado', saida, html.length);
