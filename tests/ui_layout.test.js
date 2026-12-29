'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('chave de acesso fica num painel próprio, com o aviso junto dos botões', () => {
  const html = read('src/index.html');
  const panel = html.match(/<div id="network-controls"[^]*?<div id="key-value"/);
  assert.ok(panel, 'painel da chave não encontrado');
  assert.match(panel[0], /class="key-panel"/);
  for (const id of ['show-key', 'copy-key', 'rotate-key']) assert.ok(panel[0].includes(`id="${id}"`), `falta ${id} no painel`);
  assert.ok(panel[0].includes('Compartilhe a chave apenas com pessoas autorizadas'), 'o aviso deve ficar dentro do painel');
  assert.match(read('src/style.css'), /\.key-panel\{/);
});

test('Iniciar servidor vem primeiro, logo abaixo dos campos', () => {
  const html = read('src/index.html');
  const row = html.match(/<div class="run-actions">([^]*?)<\/div>/);
  assert.ok(row, 'faixa de ações do principal não encontrada');
  const order = [...row[1].matchAll(/id="([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual(order, ['start-server', 'launch', 'stop', 'save']);
});

test('Mostrar chave vira Esconder chave e informa o estado', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /function showKey\(text: string\)/);
  assert.ok(src.includes("'Esconder chave':'Mostrar chave'"));
  assert.ok(src.includes("setAttribute('aria-expanded',String(!!text))"));
});

test('atributo hidden esconde qualquer elemento, inclusive avisos com display próprio', () => {
  assert.match(read('src/style.css'), /\[hidden\]\{display:none!important\}/);
});

test('títulos traduzidos mantêm a seta da descrição', () => {
  const src = read('src/renderer.ts');
  assert.ok(src.includes("el.querySelectorAll(':scope>.desc-toggle')"), 'o texto traduzido não pode apagar a seta da descrição');
});

test('Parar tudo some quando não há combinação nem nada rodando', () => {
  assert.ok(read('src/renderer.ts').includes('stop.hidden=!comboState.list.length&&!active'));
});

test('vídeos de ajuda ao lado de Primeiros passos e no rodapé', () => {
  const html = read('src/index.html');
  const chips = html.match(/<div class="hardware-chips">[^]*?<\/div>/);
  assert.ok(chips, 'faixa de Primeiros passos não encontrada');
  assert.ok(chips[0].indexOf('id="open-videos"') > chips[0].indexOf('id="open-onboarding"'), 'Vídeos de ajuda deve vir logo depois de Primeiros passos');
  const footer = html.match(/<footer>[^]*?<\/footer>/);
  assert.ok(footer && footer[0].includes('id="videos-link"'), 'falta o link Vídeos no rodapé');
});

test('janela de vídeos tem player e manuais para quando não há internet', () => {
  const html = read('src/index.html');
  const dlg = html.match(/<dialog id="videos-dialog"[^]*?<\/dialog>/);
  assert.ok(dlg, 'falta a janela de vídeos');
  for (const id of ['videos-list', 'videos-player', 'videos-offline', 'videos-open-browser']) assert.ok(dlg[0].includes(`id="${id}"`), `falta ${id}`);
  for (const doc of ['MANUAL', 'INTEGRATION', 'DIAGNOSTICS']) assert.ok(dlg[0].includes(`data-doc="${doc}"`), `falta o manual ${doc}`);
});

test('textos dos vídeos nos dois idiomas', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /openVideos:'Vídeos de ajuda'/);
  assert.match(src, /openVideos:'Help videos'/);
  assert.match(src, /async function openHelpVideos\(\)/);
  assert.match(src, /videosNewer:/);
});

test('ids únicos nos cartões', () => {
  const ids = [...read('src/index.html').matchAll(/<section[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dup, [], `ids repetidos: ${dup.join(', ')}`);
});

test('Configurações recolhíveis, com Abrir tudo e Recolher tudo', () => {
  const html = read('src/index.html'), src = read('src/renderer.ts');
  const loop = (src.match(/for\(const id of \[([^\]]*)\]\)makeCollapsible\(id,\{plain:true\}\)/) || ['', ''])[1];
  for (const id of ['engine-card', 'other-engines', 'folders-card', 'profile-card', 'profiles-io-card', 'update-card', 'diagnostics-card', 'control-api-card', 'firewall-rules-card', 'web-card', 'browser-card', 'model-folders-card']) {
    assert.ok(html.includes(`id="${id}"`), `falta o cartão ${id}`);
    assert.ok(loop.includes(`'${id}'`), `${id} não é recolhível`);
  }
  assert.ok(html.includes('id="settings-expand-all"') && html.includes('id="settings-collapse-all"'), 'faltam Abrir tudo e Recolher tudo');
  assert.match(src, /alwaysClosed\?: boolean/);
  assert.match(src, /function expandCard\(id: string\)/);
});

test('atalhos abrem o cartão antes de rolar até ele', () => {
  const lines = read('src/renderer.ts').split('\n').filter(l => l.includes('.scrollIntoView('));
  assert.ok(lines.length > 0);
  for (const l of lines) assert.ok(l.includes('expandCard('), `atalho sem expandCard: ${l.trim().slice(0, 120)}`);
});

test('áudio é o último cartão de Modelos, depois de Prompt pronto', () => {
  const html = read('src/index.html');
  const view = html.slice(html.indexOf('id="models-view"'), html.indexOf('id="monitor-view"'));
  const ids = [...view.matchAll(/<section[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.at(-1), 'audio-card');
  assert.ok(ids.indexOf('prompt-card') === ids.length - 2, `ordem: ${ids.join(', ')}`);
  for (const id of ['guidance-card', 'hf-card', 'decision-card', 'engine-models', 'prompt-card']) assert.ok(ids.includes(id), `falta ${id}`);
});

test('Modelos recolhível e áudio sempre abre recolhido', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /makeCollapsible\('audio-card',\{alwaysClosed:true\}\)/);
  assert.match(src, /makeCollapsible\('guidance-card',\{plain:true,defaultOpen:true\}\)/);
  for (const id of ['hf-card', 'decision-card', 'engine-models', 'prompt-card']) assert.ok(src.includes(`makeCollapsible('${id}',{plain:true})`), `${id} não é recolhível`);
});

test('Modelos encontrados recolhível com contagem', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /local-models-details/);
  assert.match(src, /localFound\(snapshot\.models\.length\)/);
  assert.match(src, /launcher\.collapse\.local-models/);
});

test('janela de vídeos vem antes do script do renderer (ele a usa na carga)', () => {
  const html = read('src/index.html');
  assert.ok(html.indexOf('<dialog id="videos-dialog"') < html.indexOf('<script src="renderer.js">'), 'videos-dialog depois do script: o renderer não o encontra na carga');
});

test('ação no cabeçalho de cartão recolhido abre o cartão para mostrar a mensagem', () => {
  const src = read('src/renderer.ts');
  assert.match(src, /if\(opts\.plain\)head\.querySelectorAll/);
});

test('Prompt pronto aberto não põe o corpo ao lado do título', () => {
  const css = read('src/style.css');
  assert.match(css, /\.prompt-card\.collapsible\{display:block\}/);
  assert.match(read('src/renderer.ts'), /card\.classList\.add\('collapsible'\)/);
});

test('estilos de filho direto valem dentro do corpo recolhível', () => {
  const css = read('src/style.css');
  assert.match(css, /\.card>p,\.card>\.collapse-body>p\{margin:9px 0 14px\}/);
  assert.match(css, /#update-card small\.update-note|#update-card \.collapse-body>small/);
  assert.match(css, /#model-folders-card \.check\{margin:8px 0\}/);
});

test('janela de vídeos cabe na tela com o player aberto', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'style.css'), 'utf8');
  const list = css.match(/#videos-list\{([^}]*)\}/);
  assert.ok(list && /max-height:\s*(\d+)vh/.test(list[1]) && /overflow(-y)?:\s*auto/.test(list[1]), 'a lista precisa rolar sozinha');
  const player = css.match(/#videos-player\{[^}]*max-height:\s*(\d+)vh/);
  const listVh = Number(list[1].match(/max-height:\s*(\d+)vh/)[1]);
  assert.ok(player && Number(player[1]) + listVh <= 72, 'lista e player juntos deixam espaço para título e botões');
});

test('todo cartão de Configurações recolhe e o 01B não ganha margem no cabeçalho', () => {
  const html = read('src/index.html'), src = read('src/renderer.ts'), css = read('src/style.css');
  const start = html.indexOf('id="settings-view"');
  const view = html.slice(start, html.indexOf('<section id="llama-view"') > start ? html.indexOf('<section id="llama-view"') : html.indexOf('<dialog', start));
  const loop = (src.match(/for\(const id of \[([^\]]*)\]\)makeCollapsible\(id,\{plain:true\}\)/) || ['', ''])[1];
  const ids = [...view.matchAll(/<section[^>]*class="card[^"]*"[^>]*>/g)].map(m => (m[0].match(/id="([^"]+)"/) || [])[1]).filter(Boolean);
  assert.ok(ids.includes('video-settings'), `cartões vistos: ${ids.join(',')}`);
  for (const id of ids) assert.ok(loop.includes(`'${id}'`), `${id} não é recolhível`);
  assert.doesNotMatch(css, /#other-engines \.section-head\{margin-top/);
});

test('botão da janela de vídeos diz que baixa o vídeo', () => {
  const html = read('src/index.html'), src = read('src/renderer.ts');
  assert.match(html, /data-t="videosOpenBrowser">Baixar vídeo</);
  assert.match(src, /videosOpenBrowser:'Baixar vídeo'/);
  assert.match(src, /videosOpenBrowser:'Download video'/);
  for (const f of ['docs/MANUAL-pt-BR.md', 'docs/MANUAL-en.md']) {
    const line = read(f).split('\n').find(l => l.includes('Vídeos de ajuda'));
    assert.ok(line && line.includes('Baixar vídeo') && !line.includes('Abrir no navegador'), `${f} ainda cita Abrir no navegador nos vídeos`);
  }
});

test('Monitor recolhível, com Abrir tudo e Recolher tudo', () => {
  const html = read('src/index.html'), src = read('src/renderer.ts');
  const start = html.indexOf('id="monitor-view"'), view = html.slice(start, html.indexOf('id="onboarding-view"'));
  const cards = [...view.matchAll(/<section[^>]*class="card[^"]*"[^>]*>/g)].map(m => (m[0].match(/id="([^"]+)"/) || [])[1]);
  assert.equal(cards.length, 6);
  assert.ok(cards.every(Boolean), 'todo cartão do Monitor precisa de id');
  const loop = (src.match(/for\(const id of \[([^\]]*)\]\)makeCollapsible\(id,\{plain:true,defaultOpen:true\}\)/) || ['', ''])[1];
  for (const id of cards) assert.ok(loop.includes(`'${id}'`), `${id} não é recolhível`);
  assert.ok(view.includes('id="monitor-expand-all"') && view.includes('id="monitor-collapse-all"'));
  assert.match(src, /\$\('monitor-expand-all'\)\.onclick=\(\)=>setAllCards\('monitor-view',true\)/);
  assert.match(src, /\$\('monitor-collapse-all'\)\.onclick=\(\)=>setAllCards\('monitor-view',false\)/);
});

test('janela de vídeos: só a última abertura desenha e erro do IPC mostra os manuais', () => {
  const src = read('src/renderer.ts');
  const fn = src.slice(src.indexOf('async function openHelpVideos'), src.indexOf('\n}', src.indexOf('async function openHelpVideos')));
  assert.match(fn, /const call=\+\+helpVideosCall/);
  assert.match(fn, /if\(call!==helpVideosCall\)return/);
  assert.match(fn, /try\{r=await window\.llama\.helpVideos\(LANG\);\}catch\{r=\{ok:false,/);
});

test('revisor e decisor têm o aviso de GPU integrada e o vigia avisa a tela', () => {
  const html = read('src/index.html');
  assert.match(html, /id="reviewer-igpu"[^>]*role="alert"/);
  assert.match(html, /id="decider-igpu"[^>]*role="alert"/);
  const renderer = read('src/renderer.ts');
  assert.match(renderer, /também desenha a tela/);
  assert.match(renderer, /onGuardStop/);
  assert.match(read('src/preload.ts'), /onGuardStop:fn=>ipcRenderer\.on\('guard-stop'/);
});

test('Configurações tem o cartão do vigia com liga/desliga e limites', () => {
  const html = read('src/index.html');
  const card = html.match(/<section id="guard-card"[^]*?<\/section>/);
  assert.ok(card, 'falta o cartão do vigia');
  for (const id of ['guard-enabled', 'guard-stop-main', 'guard-min-ram', 'guard-min-commit', 'guard-min-vram', 'guard-min-shared', 'guard-max-temp', 'guard-timeout-decider', 'guard-save', 'guard-status'])
    assert.match(card[0], new RegExp(`id="${id}"`), id);
  assert.match(read('src/preload.ts'), /guardSet:value=>invoke\('guard-set',value\)/);
});
test('painel de conexão separa conversa, API e acesso temporário, com o resultado em cada bloco', () => {
  const html = read('src/index.html'), src = read('src/renderer.ts');
  const blocks = [...html.matchAll(/<section id="(conn-chat|conn-api|sharing-controls)"[^]*?<\/section>/g)];
  assert.deepEqual(blocks.map(m => m[1]), ['conn-chat', 'conn-api', 'sharing-controls']);
  for (const [text] of blocks) assert.equal(text.split('class="copy-status"').length, 2);
  for (const [text] of blocks) for (const m of text.matchAll(/id="(copy-[\w-]+)"/g)) {
    const id = m[1], name = id.replace(/-(bash|powershell)$/, '-');
    assert.ok(src.includes(`connectionAction('${id}'`) || src.includes(`connectionAction('${name}'+platform`), `${id} sem ação`);
  }
});
