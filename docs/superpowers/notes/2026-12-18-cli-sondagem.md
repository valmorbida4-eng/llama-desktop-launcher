# Sondagem das CLIs para a origem CLI (etapa 0)

Feita em 18/12/2026 nesta máquina (Windows 11), sem as variáveis de chave de API no ambiente, cada pedido numa pasta
temporária. Amostras reais (já sem dados de conta) em `tests/fixtures/cli/<programa>-<caso>.txt`, no formato
`=== stdout ===` / `=== stderr ===` / `=== code: N ===` (e `=== arquivo X ===` quando o programa grava a resposta
em arquivo). **Esta nota é a fonte dos valores por programa das Tarefas 3 e 4 do plano.**

| Programa | Versão | Rótulo | Login |
|---|---|---|---|
| `claude` | 2.1.327 | Claude Code | `claude auth login` |
| `codex` | 0.169.0 | Codex | `codex login` |
| `opencode` | 2.6.4 | OpenCode | `opencode auth login` |
| `agy` | 1.5.32 | Antigravity | `agy login` |

## Onde fica o executável

| Programa | Windows | Linux/macOS |
|---|---|---|
| claude | `<pasta do npm no PATH>\node_modules\@anthropic-ai\claude-code\bin\claude.exe` (o `claude.cmd` do npm só chama esse .exe); instalador nativo: `%USERPROFILE%\.local\bin\claude.exe` | `claude` no PATH; `~/.local/bin/claude` |
| codex | `node.exe` (o do PATH, ou o da pasta do npm) + `<pasta do npm>\node_modules\@openai\codex\bin\codex.js` | `codex` no PATH (script com `#!/usr/bin/env node`) |
| opencode | `<pasta do npm>\node_modules\@opencode\cli\bin\opencode.exe` (lógica atual de `resolveOpencode`) | `opencode` no PATH; `~/.opencode/bin/opencode` |
| agy | `%LOCALAPPDATA%\agy\bin\agy.exe` (está no PATH) | `agy` no PATH; `~/.local/bin/agy` |

## Argumentos fixados

Texto do pedido sempre por **stdin** (em UTF-8). O modelo vem num argumento só, depois de `--model`, e só quando
não está vazio.

- **Claude Code**:
  `--print --safe-mode --tools "" --strict-mcp-config --mcp-config {"mcpServers":{}} --setting-sources "" --permission-mode dontAsk --no-session-persistence`
  - Sem stream: `--output-format json`.
  - Com stream: `--output-format stream-json --verbose --include-partial-messages`.
  - Decisor: `--output-format json --json-schema <esquema JSON inline>`.
- **Codex**:
  `exec --ignore-user-config --ignore-rules --sandbox read-only -c approval_policy="never" -c web_search="disabled" --ephemeral --skip-git-repo-check`,
  depois `--disable <f>` para cada um de: `shell_tool`, `unified_exec`, `shell_snapshot`, `multi_agent`,
  `multi_agent_v2`, `plugins`, `hooks`, `skill_search`, `skill_mcp_dependency_install` e
  `standalone_web_search`; por fim `--json -o out.txt -`.
  - Decisor: mais `--output-schema schema.json`, com o arquivo gravado na pasta do pedido.
  - Os 10 `--disable` são aceitos pela 0.169.
- **OpenCode**: `run --standalone --archived --format json --model <provedor/modelo>`.
  - Ambiente:
    - `OPENCODE_PERMISSION={"*":"deny"}`;
    - `OPENCODE_DISABLE_PROJECT_CONFIG=1`, `OPENCODE_DISABLE_CLAUDE_CODE=1`, `OPENCODE_DISABLE_EXTERNAL_SKILLS=1` e `OPENCODE_DISABLE_DEFAULT_PLUGINS=1`;
    - `OPENCODE_CONFIG_CONTENT={"permission":{"*":"deny"},"mcp":{},"plugin":[]}`.
  - **Credenciais do usuário mantidas**: não mexer em `XDG_*`.
  - Decisor: o OpenCode não tem esquema de saída; vale a instrução no texto mais a validação. Lê-se o primeiro
    objeto JSON do texto.
- **Antigravity**:
  `--settings <json> --sandbox --disable-slash-commands --input-format stream-json --output-format stream-json`.
  - Settings:
    `{"agentMode":"plan","toolPermission":"strict","allowNonWorkspaceAccess":false,"historySize":0,"permissions":{"deny":["command(*)","read_file(*)","write_file(*)","read_url(*)","execute_url(*)","mcp(*)"]}}`.
  - Stdin: uma linha `{"event":"user","message":{"content":"<texto>"}}`.
  - Decisor: mais `--json-schema <esquema JSON inline>`.

Ruling (desvio do desenho): o **OpenCode também recebe o texto por stdin**, não por `--file`. O desenho exige "nunca
como argumento", e isso continua valendo. O stdin já era o caminho da ponte de nuvem e funcionou na sondagem; o
`--file` anexa o texto como arquivo, o que muda como o modelo o vê. Custo se errado: trocar o stdin por um arquivo
com `--file` e uma frase fixa no argumento.

## Flags exigidas na ajuda (conferência de isolamento)

| Programa | Comando de ajuda | Flags que precisam aparecer |
|---|---|---|
| claude | `--help` | `--print`, `--safe-mode`, `--tools`, `--strict-mcp-config`, `--mcp-config`, `--setting-sources`, `--permission-mode`, `--no-session-persistence`, `--output-format`, `--json-schema` |
| codex | `exec --help` | `--ignore-user-config`, `--ignore-rules`, `--sandbox`, `--ephemeral`, `--skip-git-repo-check`, `--disable`, `--output-schema`, `--output-last-message`, `--json` |
| opencode | `run --help` | `--standalone`, `--format`, `--archived`, `--model` |
| agy | `--help` | `--settings`, `--sandbox`, `--disable-slash-commands`, `--input-format`, `--output-format`, `--json-schema` |

Todas existem nas versões desta máquina.

## Leitura da saída

- **Claude, sem stream** (`claude-texto`, `claude-esquema`): um JSON.
  - Texto em `result`; erro com `is_error:true`.
  - Esquema em `structured_output`.
  - `usage`: prompt = `input_tokens + cache_creation_input_tokens + cache_read_input_tokens`; completion = `output_tokens`.
- **Claude, com stream** (`claude-stream`): NDJSON.
  - Partes: linhas `type:"stream_event"` com `event.type:"content_block_delta"` e `event.delta.type:"text_delta"`, texto em `event.delta.text` (11 partes num texto curto).
  - Fim: linha `type:"result"`, com o mesmo formato do JSON sem stream.
- **Codex** (`codex-texto`, `codex-stream`, `codex-esquema`):
  - Texto final no arquivo `-o`; a fonte é esse arquivo.
  - Os eventos `--json` trazem `item.completed` com `item.type:"agent_message"` e o texto **inteiro, num pedaço só** (sem partes).
  - Também `turn.completed` com `usage`: prompt = `input_tokens`; completion = `output_tokens + reasoning_output_tokens`.
  - O stderr traz cabeçalho, caminho da pasta e ID de sessão: nunca repassar.
- **OpenCode** (`opencode-texto`, `opencode-stream`): eventos do `createEventReader` atual.
  - `text` (veio num pedaço só nos testes);
  - `step_finish` com `part.tokens.{input,output,reasoning}`;
  - `error` com `error.{type,status,message}`.
- **Antigravity** (`agy-texto`, `agy-esquema`): NDJSON.
  - Partes: `event:"step_update"` com `step_update.step_type:"agent_response"` e `step_update.text_delta`.
  - Fim: `event:"result"` com `result.status` (`SUCCESS`/`ERROR`), `result.response`, `result.structured_output` (esquema), `result.usage` (`input_tokens`, `output_tokens + thinking_tokens`) e `result.error`.

Texto aos poucos, na prática: **Claude e agy sim**; **Codex e OpenCode não** (um pedaço só no fim).

## Erros: sinais e textos

| Programa | Sem login | Limite da assinatura | Amostra |
|---|---|---|---|
| claude | código 1, JSON com `is_error:true` e `result` "Not logged in · Please run /login" | `api_error_status` 429, ou `result` com `usage limit`/`limit reached`/`rate limit` (texto conhecido; não reproduzido) | `claude-sem-login` |
| codex | código 1, stderr com `401 Unauthorized` (tenta 5 vezes antes, ~16 s) | stderr com `429`, `usage limit`, `rate limit` ou `quota` (não reproduzido) | `codex-sem-login` |
| opencode | código 1, evento `error` com `error.type:"provider.no-route"` ("Model unavailable": provedor sem credencial) | evento `error` com `error.status:429` ou `error.type` contendo `limit` (`provider.free-limit`, **reproduzido**) | `opencode-sem-login`, `opencode-limite` |
| agy | não reproduzido (com outro `USERPROFILE` ele ainda achou a conta); usar `sign in`, `login`, `UNAUTHENTICATED` ou `401` em `result.error`/stderr | código 3, `result.status:"ERROR"` e `result.error` "Individual quota reached…", stderr `RESOURCE_EXHAUSTED (code 429)` (**reproduzido**) | `agy-limite` |

Outra falha de provedor (OpenCode com modelo gratuito da OpenRouter): 10 eventos `retry` e depois `error`
"Provider returned error", código 1, ~90 s (`opencode-erro-provedor`). Vira o 502 genérico.

## Lista de modelos

- **Claude** (`claude-lista-modelos`):
  - argumentos de isolamento + `--input-format stream-json --output-format stream-json --verbose`;
  - stdin `{"type":"control_request","request_id":"m","request":{"subtype":"initialize"}}`;
  - a linha `type:"control_response"` traz `response.response.models[].value`.
  - **Essa linha também traz o e-mail e a organização da conta: ler só os modelos.**
- **Codex** (`codex-lista-modelos`): `app-server --stdio --disable plugins --disable hooks -c mcp_servers={}`.
  - Stdin, linhas JSON-RPC: `initialize` (id 1), `initialized` e `model/list` (id 2, `{limit:100, includeHidden:false}`).
  - **O stdin precisa ficar aberto até chegar a resposta de id 2**; fechado antes, o servidor sai sem responder.
  - Modelos em `result.data[].model`, pulando os de `hidden`.
- **OpenCode** (`opencode-lista-modelos`): `models --standalone`, um `provedor/modelo` por linha.
- **Antigravity** (`agy-lista-modelos`): `models`, uma linha `id<TAB>rótulo` por modelo.

## Achados que mudam a implementação

1. **O agy deixa processo para trás.** Cada execução pode deixar um `agy.exe --bg-updater` rodando, filho do agy
   iniciado e com a pasta do pedido como diretório atual. Isso impede apagar a pasta (EPERM) e deixa um processo
   órfão. Não há opção para desligá-lo.
   **Ruling:** no agy, quando chega o evento `result`, o launcher encerra a árvore de processos (`killTree`) enquanto
   o atualizador ainda é filho. Além disso, apagar a pasta temporária nunca pode falhar o pedido: erro ao apagar é
   ignorado e tentado de novo ao fechar o app. Custo se errado: o atualizador do agy roda menos vezes (ele também
   roda quando o usuário usa o agy na mão).
2. **O isolamento do agy não foi provado.** O `init` anuncia 60 ferramentas (navegador, `run_command`,
   `write_to_file`, `search_web`…), em modo `strict` com as negações acima, que não citam as de navegador. O teste
   "liste os arquivos usando suas ferramentas" bateu na cota da assinatura (zera em ~24 h).
   **A conferir na Tarefa 11:** se alguma ferramenta rodar, o agy fica desligado no launcher (aparece como "não
   suportado nesta versão").
3. **OpenCode:** com as negações, o pedido de ferramenta virou só texto (o modelo "fingiu" chamar `bash`; nada
   rodou; ~530 tokens de entrada, nenhuma ferramenta oferecida). Isolamento ok.
4. **Codex sem login demora ~16 s** (5 tentativas por WebSocket e 5 por HTTPS). Nada a fazer além do prazo normal.
5. **O pedido trivial custa caro em tokens no agy** (~25 mil de entrada, por causa do prompt do sistema dele).
   Isso conta na cota da assinatura; vale um aviso no manual.

## PC remoto (Linux)

Não conferido: depende do OK do usuário para perguntar à sessão do PC remoto.
