# v0.43 — vídeos de ajuda e cartões recolhíveis: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Janela de vídeos de ajuda lida de uma release do GitHub (por versão, com manuais quando sem internet) e cartões recolhíveis em Configurações e Modelos, com o áudio no fim e sempre recolhido.

**Architecture:** Um módulo puro `src/help_videos.ts` valida e organiza o `videos.json`; o processo principal busca a lista e a entrega por IPC; o renderer mostra um `<dialog>` com `<video>`. O recolher reaproveita `makeCollapsible` (`src/renderer.ts`), ganhando a opção `alwaysClosed` e a função `expandCard`.

**Tech Stack:** Electron 45, TypeScript, `node --test`, build por `node scripts/build.js`.

**Spec:** `docs/superpowers/specs/2026-12-20-v043-recolher-videos-design.md`

## Global Constraints

- Release dos vídeos: tag `videos-ajuda`, pré-lançamento, não "latest". Lista: `https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/videos.json`.
- Nome de arquivo de vídeo: `/^[A-Za-z0-9._-]+\.mp4$/`. URL do vídeo = `https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/<arquivo>`, montada pelo app.
- CSP: acrescentar `media-src https://github.com https://objects.githubusercontent.com https://release-assets.githubusercontent.com`; nenhum `connect-src` novo.
- Sem internet ou lista inválida: mensagem e botões dos manuais (`data-doc` MANUAL, INTEGRATION, DIAGNOSTICS) no idioma do app.
- Textos em pt-BR e en (`TEXTS` em `src/renderer.ts`). Sem Title Case nos textos novos.
- Estado dos cartões: `localStorage`, chave `launcher.collapse.<id>`. Áudio (`audio-card`) não grava estado aberto.
- Versão final `0.43.0` em `package.json` e `package-lock.json` (`npm run version:check`).
- `chat_page.ts` não é tocado.

## Review Focus

1. Lista com JSON quebrado, campos faltando, versão sem SemVer ou arquivo com `../` → entrada descartada, nunca URL fora da release. (Task 1, testes `descarta entradas inválidas` e `nome de arquivo inseguro`.)
2. Mesmo `id` em várias versões → mostra a maior que não passe da instalada; se todas forem mais novas, a mais nova com aviso. (Task 1, `escolhe por versão`.)
3. Atalho para um cartão recolhido (Primeiros passos → Escolher pasta) → o cartão abre antes de rolar. (Task 4, `atalhos abrem o cartão`.)
4. Identificadores repetidos quebram o recolher (`folders-card` duplicado hoje) → ids únicos em todas as `section.card`. (Task 4, `ids únicos`.)
5. Rede lenta → a leitura da lista tem prazo (10 s) e limite (256 KB); a janela mostra os manuais em vez de ficar carregando. (Task 2, `prazo e limite`.)

---

### Task 1: Módulo dos vídeos de ajuda

**Files:**
- Create: `src/help_videos.ts`
- Test: `tests/help_videos.test.js`

**Interfaces:**
- Produces:
  - `export const VIDEOS_BASE='https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/'`
  - `export const VIDEOS_LIST_URL=VIDEOS_BASE+'videos.json'`
  - `export type HelpVideo={id:string; title:string; duration:number; version:string; url:string; newer:boolean}`
  - `export function helpVideoUrl(file:unknown): string|null` — `null` se o nome não casar com a regra.
  - `export function parseHelpVideos(text:string, lang:'pt-BR'|'en', appVersion:string): HelpVideo[]` — lança `Error('Lista de vídeos inválida.')` se o JSON não tiver `videos` como array; descarta entradas inválidas; título no idioma, senão `pt-BR`; arquivo no idioma, senão `pt-BR`; escolha por `id` conforme a regra de versão; ordem: versão decrescente, depois a ordem do arquivo; `newer = versão > appVersion`.

- [ ] **Step 1: Testes que falham** em `tests/help_videos.test.js` (carregam `build/app/help_videos.js`):
  - `monta a URL só para nomes seguros`: `helpVideoUrl('a-b_1.0.mp4')===VIDEOS_BASE+'a-b_1.0.mp4'`; `null` para `'../x.mp4'`, `'x.mov'`, `'a/b.mp4'`, `''`, `42`.
  - `descarta entradas inválidas`: sem `id`, sem `files`, `duration` negativa ou não numérica, `version` `'1.2'` → fora; JSON `'{'` e `'{"videos":3}'` → lança `'Lista de vídeos inválida.'`.
  - `usa o idioma e cai para pt-BR`: entrada com `title:{'pt-BR':'A','en':'B'}` e só `files['pt-BR']` em `en` → `title==='B'`, URL do arquivo pt-BR.
  - `escolhe por versão`: `id:'x'` em 0.42.0, 0.43.0 e 0.44.0 com app `0.43.0` → uma entrada, `version==='0.43.0'`, `newer===false`; `id:'y'` só em 0.44.0 → aparece com `newer===true`; ordem final `['y','x']`.
- [ ] **Step 2:** `node scripts/build.js && node --test tests/help_videos.test.js` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `src/help_videos.ts` (comparação SemVer só `MAJOR.MINOR.PATCH`; reaproveitar `/^\d+\.\d+\.\d+$/`).
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit `feat: lista de vídeos de ajuda por versão`.

### Task 2: Busca no processo principal, IPC e CSP

**Files:**
- Modify: `src/main.ts`, `src/preload.ts`, `src/electron-api.d.ts`, `src/index.html` (CSP)
- Test: `tests/help_videos.test.js` (acrescentar)

**Interfaces:**
- Consumes: `parseHelpVideos`, `VIDEOS_LIST_URL`, `helpVideoUrl` (Task 1).
- Produces:
  - `export async function fetchHelpVideos(lang, appVersion, read:(url:string,limit:number,timeoutMs:number)=>Promise<string>): Promise<{ok:true;videos:HelpVideo[]}|{ok:false;error:string}>` em `src/help_videos.ts` — limite 262144, prazo 10000 ms; qualquer erro vira `{ok:false,error:'Não foi possível carregar a lista de vídeos.'}`.
  - IPC `help-videos` (lang) → resultado acima; IPC `open-help-video` (url) → abre no navegador só se `url.startsWith(VIDEOS_BASE)` e o resto casar com a regra do nome.
  - Preload: `helpVideos:(lang)=>invoke('help-videos',lang)`, `openHelpVideo:(url)=>invoke('open-help-video',url)`; tipos em `electron-api.d.ts`.
- Leitura: usar `engine.request` (segue redirecionamentos) com acumulação e limite, como `readText` de `src/updater.ts`, mais o prazo.

- [ ] **Step 1: Testes que falham:**
  - `prazo e limite`: `fetchHelpVideos('pt-BR','0.43.0',read)` com `read` que rejeita → `{ok:false,error:'Não foi possível carregar a lista de vídeos.'}`; com `read` que devolve lista válida → `ok:true`; confere que `read` recebe `(VIDEOS_LIST_URL,262144,10000)`.
  - `CSP libera só o GitHub para vídeo`: `src/index.html` contém `media-src https://github.com https://objects.githubusercontent.com https://release-assets.githubusercontent.com` e não contém `connect-src`.
  - `IPC dos vídeos`: `src/main.ts` tem `ipcMain.handle('help-videos'` e `ipcMain.handle('open-help-video'`; `open-help-video` usa `VIDEOS_BASE`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: vídeos de ajuda lidos da release do GitHub`.

### Task 3: Janela de vídeos, botão e link do rodapé

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`
- Test: `tests/ui_layout.test.js` (acrescentar)

**Interfaces:**
- Consumes: `window.llama.helpVideos`, `window.llama.openHelpVideo` (Task 2).
- Produces: botão `#open-videos` (logo após `#open-onboarding`), botão `#videos-link` no rodapé (classe `link-button`), `<dialog id="videos-dialog">` com `#videos-list`, `<video id="videos-player" controls preload="none">`, `#videos-open-browser`, `#videos-offline` (com os três botões `data-doc` no idioma do app) e botão Fechar.
- Textos (pt-BR / en): `openVideos` "Vídeos de ajuda" / "Help videos"; `videosTitle` igual; `videosOffline` "Os vídeos precisam de internet. Use os manuais:" / "Videos need an internet connection. Use the manuals:"; `videosNewer` (v) `Mostra a v${v}. Atualize o launcher para ter o que o vídeo mostra.` / `Shows v${v}. Update the launcher to get what the video shows.`; `videosOpenBrowser` "Abrir no navegador" / "Open in browser"; `videosEmpty` "Nenhum vídeo publicado ainda." / "No videos published yet."
- Lista agrupada por versão (cabeçalho `v0.43.0`), cada item com título e duração `m:ss`; clicar toca no player. Os botões `data-doc` novos usam o handler já existente (o `querySelectorAll('[data-doc]')` precisa rodar depois de o diálogo existir no HTML, o que já acontece por estar no `index.html`).

- [ ] **Step 1: Testes que falham** em `tests/ui_layout.test.js`:
  - `vídeos de ajuda ao lado de Primeiros passos e no rodapé`: no HTML, `id="open-videos"` vem depois de `id="open-onboarding"` na mesma `div.hardware-chips`; `id="videos-link"` dentro do `<footer>`.
  - `janela de vídeos tem player e manuais para quando não há internet`: `id="videos-dialog"` contém `id="videos-player"`, `id="videos-offline"` e os três `data-doc`.
  - `textos dos vídeos nos dois idiomas`: `renderer.ts` tem `openVideos:'Vídeos de ajuda'` e `openVideos:'Help videos'`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `async function openHelpVideos()` em `renderer.ts`.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: janela de vídeos de ajuda`.

### Task 4: Cartões recolhíveis em Configurações

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`
- Test: `tests/ui_layout.test.js`

**Interfaces:**
- Produces:
  - `makeCollapsible(cardId, opts)` ganha `opts.alwaysClosed?: boolean` (abre sempre recolhido; clicar abre só na sessão, sem gravar no `localStorage`).
  - `function expandCard(id: string): void` — abre o cartão recolhido (mesmo efeito do clique, gravando estado como o clique grava).
  - Ids novos: `engine-card` (01 · Motor), `profile-card` (03 · Perfil do modelo), `profiles-io-card` (04 · Perfis de ajuste); 11 · Pastas do modelo passa de `folders-card` para `model-folders-card`.
  - Botões `#settings-expand-all` ("Abrir tudo" / "Expand all") e `#settings-collapse-all` ("Recolher tudo" / "Collapse all") no cabeçalho da tela Configurações.
- Chamadas: `makeCollapsible` para `engine-card, other-engines, folders-card, profile-card, profiles-io-card, update-card, diagnostics-card, control-api-card, firewall-rules-card, web-card, browser-card, model-folders-card` (sem `defaultOpen`). Todo `$('X').scrollIntoView` em `renderer.ts` passa a `expandCard(<cartão que contém X>)` antes (para `engine-backend` e `settings-model`, o cartão pai: `closest('section.card')`).

- [ ] **Step 1: Testes que falham:**
  - `ids únicos nos cartões`: todos os `id="..."` de `<section` do HTML são únicos.
  - `Configurações recolhíveis`: cada id da lista acima aparece numa chamada `makeCollapsible('<id>'` em `renderer.ts`; HTML tem `settings-expand-all` e `settings-collapse-all`.
  - `atalhos abrem o cartão`: em `renderer.ts`, toda ocorrência de `.scrollIntoView(` tem `expandCard(` no mesmo comando (mesma linha lógica antes do `;`).
  - Atualizar referências ao `folders-card` do cartão 11 (renderer e testes existentes, ex. `tests/model_folders.test.js`) para `model-folders-card`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar; Abrir/Recolher tudo percorrem os cartões da tela e reaproveitam o clique de cada `collapse-toggle` quando o estado é o oposto.
- [ ] **Step 4:** `node scripts/build.js && npm test` → só a falha local conhecida do electron-winstaller.
- [ ] **Step 5:** Commit `feat: cartões recolhíveis em Configurações`.

### Task 5: Modelos — recolher, Modelos encontrados e áudio no fim

**Files:**
- Modify: `src/index.html`, `src/renderer.ts`, `src/style.css`
- Test: `tests/ui_layout.test.js`

**Interfaces:**
- Consumes: `makeCollapsible`, `alwaysClosed`, `expandCard` (Task 4).
- Produces: ids `guidance-card` (Comece por aqui), `hf-card`, `decision-card`, `prompt-card`; `audio-card` movido para depois de `prompt-card`. `makeCollapsible('guidance-card',{defaultOpen:true})`, `hf-card`, `decision-card`, `engine-models`, `prompt-card` sem `defaultOpen`; `makeCollapsible('audio-card',{alwaysClosed:true})`. "Modelos encontrados nestas pastas" vira `<details id="local-models-details">` criado no renderer, com `<summary>` "Modelos encontrados nestas pastas (N)" / "Models found in these folders (N)", fechado por padrão, estado em `launcher.collapse.local-models`.

- [ ] **Step 1: Testes que falham:**
  - `áudio é o último cartão de Modelos`: a última `<section` dentro de `id="models-view"` é `id="audio-card"`, e `prompt-card` vem antes.
  - `áudio sempre abre recolhido`: `renderer.ts` tem `makeCollapsible('audio-card',{alwaysClosed:true})`.
  - `Modelos encontrados recolhível com contagem`: `renderer.ts` cria `local-models-details` e o texto usa a contagem de `snapshot.models.length`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `node scripts/build.js && npm test` → só a falha local conhecida.
- [ ] **Step 5:** Commit `feat: cartões recolhíveis em Modelos e áudio no fim`.

### Task 6: Documentação e versão

**Files:**
- Modify: `docs/MANUAL-pt-BR.md`, `docs/MANUAL-en.md` (e PDFs por `python scripts/build_manual_pdfs.py`, mantendo só os do manual), `README.md` (funcionalidades e histórico v0.43.0), `package.json`, `package-lock.json`.

- [ ] **Step 1:** Manual: na seção 4 (Primeiro uso) e na seção da tela Llama, parágrafo sobre **Vídeos de ajuda** (onde fica, por versão, sem internet → manuais); na seção de Configurações/Modelos, uma frase sobre os cartões recolhíveis, **Abrir tudo / Recolher tudo** e o áudio no fim.
- [ ] **Step 2:** `npm version 0.43.0 --no-git-tag-version && npm run version:check` → `SemVer valid: 0.43.0`.
- [ ] **Step 3:** `node scripts/build.js && npm test` → só a falha local conhecida.
- [ ] **Step 4:** Commit `chore: versão 0.43.0`.

## Depois do plano (fora das tasks de código)

1. Publicar a release `videos-ajuda` (pré-lançamento, `--latest=false`) com `videos.json` e os dois mp4 da v0.42 já conferidos.
2. Conferir no app (launcher de desenvolvimento): Configurações e Modelos recolhidos, Abrir/Recolher tudo, atalhos de Primeiros passos, áudio no fim, janela de vídeos tocando, e sem internet mostrando os manuais (simular com a lista inacessível).
3. Revisão final do branch, PR, CI, merge, tag `v0.43.0` e conferência dos 10 instaladores.
