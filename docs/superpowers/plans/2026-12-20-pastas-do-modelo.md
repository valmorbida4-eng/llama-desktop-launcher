# Pastas do modelo — plano

> Execução inline (superpowers:executing-plans). Desenho: docs/superpowers/specs/2026-12-20-pastas-do-modelo-design.md

## Tarefas
1. `src/model_folders_core.ts` (puro): `normalizeFoldersConfig`, `aliasesOf(list)`, `splitModelPath`, `isUnsafeName`, `looksBinary(buf)`, `formatListing`, `describeWrite`. Teste `tests/model_folders_core.test.js`.
2. `src/model_folders.ts`: `createModelFolders(getConfig,{trash})` → `{config(origem), act(input,origem)}`; resolve com `fs.realpath` dentro da raiz; ferramentas; aprovações com `model_browser_core.createApprovals` (chave = caminho + sha256 do conteúdo). Teste em pasta temporária, inclusive junção para fora e substituição indo para a "lixeira" injetada.
3. Rotas `/_chat/folders/config` (GET) e `/_chat/folders/act` (POST) em `network.ts` e `share_proxy.ts` (origem local/rede), 403/428 como o navegador. Teste `tests/model_folders_routes.test.js`.
4. Configurações: `main.ts` (config, `folders-set`, `folders-add` com diálogo, `folders-remove`), preload, d.ts, cartão 11 em `index.html`, `renderer.ts`, CSS. Teste de ids/textos.
5. Página de conversa: botão Pastas, `FOLDER_TOOLS`, `foldersPrompt`, `runFolderTool` (aprovação reaproveita `askApproval`), seletor de modo compartilhado. Teste de textos e JS válido.
6. Teste no app com o Qwen4: listar, ler, buscar, gravar (Permitir e Recusar), substituir (Lixeira), caminho para fora recusado.

## Review Focus
- Caminho com `..`, absoluto, UNC, `C:`, junção/atalho para fora: sempre recusado.
- Pasta "Só leitura": gravar e criar recusados mesmo no Automático.
- Arquivo grande ou binário: recusa clara, sem travar.
- Aprovação reaproveitada para outro conteúdo ou outra conversa: pede de novo.
- Página pela rede sem a opção ligada: 403; com ela, nunca vê caminho completo.
