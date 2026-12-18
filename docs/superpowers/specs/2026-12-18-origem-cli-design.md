# Origens por função, etapa 2: Principal, Revisor e Decisor por CLI

Status: desenho revisado (revisão de quem constrói feita), aguardando aprovação do usuário. Etapa 1 (API) publicada na v0.30.0/v0.30.1
(`docs/superpowers/specs/2026-12-17-origens-por-funcao-design.md`). Este documento só trata do que muda para a CLI;
o que não é citado aqui segue o desenho da etapa 1.

## Intenção e porquê

O usuário quer usar as **assinaturas que já paga** (Claude, ChatGPT/Codex, Antigravity, provedores do OpenCode) nas
três funções do launcher, pelas CLIs instaladas na máquina, em vez de pagar a API por token. Os clientes continuam
no mesmo endereço e no mesmo nome de modelo, como na etapa 1. A opção **CLI (em breve)** já existe, desativada, no
seletor *Origem* dos três cartões; esta etapa a liga.

Decisões do usuário (conversa de 18/12/2026):
- Usar as assinaturas pagas por CLI nas três funções.
- **Principal por CLI só para conversa (escolha A)**: pedido com ferramentas recebe recusa clara; para o OpenCode
  usar o Principal com ferramentas, a origem é **API** (etapa 1). A opção B (imitar ferramentas pelo texto) foi
  descartada.
- Aprovou a proposta de comportamento: programa + modelo no cartão; repasse na porta da função; isolamento como o
  do DepTriagem; Decisor no formato do Jev; texto aos poucos quando a CLI permitir; 2 pedidos por função com fila;
  CLI no Monitor.
- **Remover o cartão *Modelos de nuvem*** (ponte do `opencode run` na 8180): "ficou complexa de uso e meio sem
  função". A origem CLI com o programa OpenCode faz o mesmo na porta da função.

## Objetivos

1. O seletor *Origem* passa a ter **Local / API / CLI**, nos três cartões.
2. Com **CLI**, o cartão mostra:
   - **Programa**: Claude Code (`claude`), Codex (`codex`), OpenCode (`opencode`) ou Antigravity (`agy`). Programa
     não encontrado na máquina aparece na lista como "(não encontrado)" e não pode ser ligado.
   - **Modelo**: campo livre + **Buscar modelos** (lista vinda do próprio programa). Vazio = modelo padrão do
     programa. No OpenCode o modelo é `provedor/modelo` e é obrigatório.
   - Uma linha explicando: "Usa o login da sua assinatura nesse programa. Sem ferramentas: só texto." No Principal,
     acrescenta: "Para o OpenCode com ferramentas, use a origem API."
   - Os campos de modelo local e os de API ficam ocultos (como a etapa 1 faz com os locais).
3. **Ligar** abre um **repasse** no mesmo host e na mesma faixa de portas da função, com o mesmo nome de modelo
   exposto (`modelo-local`, `modelo-revisor`, `decisor`) e as mesmas regras de acesso da etapa 1 (chave do launcher
   fora do Local, recusa de pedido de navegador, `GET /health`, `GET /v1/models`).
4. **Cada pedido = uma execução do programa**, sem ferramentas, sem MCP, sem histórico salvo, numa pasta temporária
   criada para o pedido e apagada no fim. A conversa (`messages`) vira um texto só, como a ponte de nuvem já faz
   (`promptFromMessages` em `src/cloud_bridge.ts`). O texto vai por **stdin** (Claude, Codex, agy) ou por **arquivo
   anexado** (OpenCode), nunca como argumento da linha de comando.
5. **Principal e Revisor** atendem `POST /v1/chat/completions`:
   - Pedido com `tools` não vazio, ou `tool_choice` diferente de `none`, → **400** com o texto fixo
     "A origem CLI não executa ferramentas. Para o OpenCode com ferramentas, use a origem API ou Local."
     Mensagens antigas com `role: tool` ou `tool_calls` no histórico entram no texto como estão (não recusam).
   - `stream:true` → resposta SSE no formato da OpenAI. O texto sai aos poucos quando o programa entrega partes;
     quando não entrega, sai num pedaço só no fim, seguido de `[DONE]`.
   - `stream` ausente/falso → uma `chat.completion` com o texto inteiro.
   - `usage` só quando o programa informa tokens; nunca inventado.
   - Parâmetros de amostragem (`temperature`, `max_tokens` etc.) são ignorados: as CLIs não os aceitam.
6. **Decisor** atende só `POST /v1/systemone` (mesmo corpo `{state, questions}` do Decisor local e da etapa 1) e
   responde `{answers}` no mesmo formato, para o Modo conjunto, a tela de teste do Decisor e o DepTriagem não
   perceberem diferença:
   - Tipos aceitos: `choice` (com `criteria`) e `noul` (sim/não). Outro tipo → 400
     "A origem CLI do Decisor só responde perguntas de escolha ou de sim/não."
   - O launcher monta um pedido ao programa com o `state`, cada pergunta e as opções, e exige **resposta JSON com
     esquema** (os quatro programas aceitam um esquema de saída). Resposta pedida por pergunta: `choice` → a opção
     escolhida e uma confiança de 0 a 1; `noul` → a probabilidade de "sim" de 0 a 1.
   - Conversão para o formato do Jev: `choice` → `{type:'choice', choice, confidence, probabilities}`, com
     `probabilities[choice]=confidence` e o resto dividido por igual entre as outras opções; `noul` →
     `{type:'noul', noul}`.
   - Opção fora da lista, pergunta faltando ou JSON inválido → 502 "O modelo de decisão não respondeu a todas as
     perguntas." (o mesmo texto da etapa 1).
   - `/v1/chat/completions` no repasse do Decisor → 404, como na etapa 1.
7. **Fila**: no máximo **2 execuções ao mesmo tempo por função**; até 32 pedidos esperando; acima disso, 429
   "Fila cheia: espere os pedidos em andamento terminarem." Prazo de **10 minutos** por pedido (contando a fila);
   estourou → 504. O cliente fechar a conexão, o *Parar* da função ou o cancelamento no Monitor **matam a árvore de
   processos** do programa (`killTree` de `src/cloud_bridge.ts`).
8. **Erros do programa** nunca são repassados crus (podem ecoar caminhos, contas ou tokens). O cliente recebe um
   texto fixo por caso:
   - não instalado: "O <Programa> não foi encontrado nesta máquina.";
   - sem login / sessão expirada: "Entre na sua conta no <Programa> (rode `<comando de login>` num terminal).";
   - limite da assinatura: 429 "O <Programa> atingiu o limite da sua assinatura. Tente mais tarde.";
   - outros: 502 "O <Programa> falhou ao responder (código N)."
   O log da função (o mesmo da etapa 1, `[nuvem] pedido N: …`) registra só início, fim, tempo, tokens quando houver
   e o texto fixo do erro.
9. **Sem cobrança por token escondida**: o processo do programa roda **sem** `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`,
   `CODEX_API_KEY` e `GEMINI_API_KEY`/`GOOGLE_API_KEY` no ambiente, para usar o login da assinatura e não a API.
   (O DepTriagem faz o contrário: com chave, usa a API. Aqui o objetivo é a assinatura.) O OpenCode usa as próprias
   credenciais (`opencode auth`), que podem ser de assinatura ou de API: é escolha do usuário no `provedor/modelo`.
10. **Monitor**: a tabela *Funções de nuvem* mostra também as funções por CLI (função, *Programa · modelo*,
    cliente, tempo, cancelar), na mesma tabela da etapa 1.
11. **Combinações** guardam `{origin:'cli', program, model}` (nunca credencial), ao lado de `origin:'api'`.
    Programa desconhecido → recusa a combinação com mensagem clara; programa não instalado não impede aplicar (o
    erro aparece ao ligar). *Iniciar tudo* liga a função por CLI como liga a de API.
12. **Terminal integrado** e **Modo conjunto** funcionam com o Principal/Revisor/Decisor por CLI sem mudança de
    protocolo (o terminal usa o `createApiChat` contra o repasse, como já faz com a API).
13. **Firewall** e **Endereço de acesso**: iguais à etapa 1 (a função por CLI segue o endereço escolhido no cartão,
    com chave do launcher fora do Local).
14. **Sai o cartão *Modelos de nuvem***: o cartão da tela Llama, a ponte da 8180 (o servidor de `cloud_bridge.ts`),
    os IPC `cloud-*`, a linha da ponte no Monitor e as regras de firewall dela. As partes úteis do `cloud_bridge.ts`
    (`resolveOpencode`, `promptFromMessages`, `createEventReader`, `killTree`) passam para o módulo da origem CLI.
    A chave `cloudBridge` do `settings.json` é ignorada ao ler (e não é mais gravada); configurações antigas abrem
    sem erro. O manual (pt/en) e o `docs/DESENHO-opencode.md` passam a dizer que o cartão saiu na 0.31.0 e que o
    uso equivalente é **Origem: CLI → OpenCode** na função.

## Não objetivos

- Ferramentas pela CLI (opção B). O OpenCode com ferramentas no Principal usa a origem API.
- Sessões persistentes do programa (reaproveitar o processo entre pedidos). Cada pedido é independente.
- Instalar, atualizar ou fazer login nas CLIs pelo launcher. O cartão só diz como fazer.
- Gemini CLI e outras CLIs além das quatro. O desenho deve permitir acrescentar uma CLI sem mexer no repasse.
- Ligar funções por CLI pela API de controle (`/v1/control/start`), como na etapa 1.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Gastar API por token quando o usuário escolheu a assinatura (variáveis de chave vazando para o processo).
- O programa ganhar acesso a arquivos, comandos, rede de ferramentas, MCP ou plugins da máquina por causa de um
  pedido de cliente.
- Um cliente já configurado precisar mudar endereço, nome de modelo ou chave.
- Processo do programa ficando órfão depois de cancelar, parar a função ou fechar o app.
- Texto de erro do programa chegando ao cliente ou ao log com dados da conta.

## Restrições

- Sem dependência nova de npm. Node/Electron, TypeScript, testes `node --test` (padrão do repositório).
- Windows e Linux (o PC remoto é Linux); macOS segue junto.
- Resolver o executável sem shell: PATH (ignorando pasta atual e entradas relativas), mais os caminhos conhecidos
  de instalação. No Windows, chamar o `.exe` (ou `node` + `.js` do Codex) direto, sem `.cmd`
  (`resolveOpencode` em `src/cloud_bridge.ts` já faz isso para o OpenCode).
- Limite de saída lida do programa: 4 MiB por pedido; acima → 502 com texto fixo.
- SemVer: recurso novo → **0.31.0**. Regra de release do `AGENTS.md`.

## Abordagens consideradas

| Abordagem | Como | Troca |
|---|---|---|
| **1. Repasse comum com "executor" trocável** (escolhida) | Separar do `src/api_origin.ts` a parte HTTP (rotas, chave, jobs, prazo, eventos, SSE) e plugar dois executores: o da API (fetch ao provedor, já existe) e o da CLI (um adaptador por programa). | Monitor, log, cancelamento, combinações e Modo conjunto reaproveitam o que a etapa 1 testou. Exige refatorar o `api_origin` sem mudar o comportamento da API (os testes da etapa 1 seguram). |
| 2. Generalizar a ponte de nuvem (`cloud_bridge`) | Fazer a ponte da 8180 aceitar as quatro CLIs e subir uma instância na porta da função. | A ponte não tem jobs no Monitor, nem a rota do Decisor, nem as regras de acesso da etapa 1; acabaria duplicando o `api_origin`. |
| 3. Chamar o DepTriagem | Usar o código do DepTriagem para executar as CLIs. | Descartada: o launcher funciona sem o DepTriagem, e os dois evoluem separados. O DepTriagem serve só de referência de flags. |

Escolha do desenhista (o usuário deixou o "como" comigo): **1**.

## Como cada programa é chamado (referência)

Ponto de partida: como o DepTriagem chama as quatro CLIs (`C:\Prog_Apps\DepTriagem\desktop\src\models.ts`,
`runAgent` e vizinhos; `system.ts` para achar o executável). **Conferir cada flag na versão instalada** antes de
fixar (nesta máquina: `claude` 2.1.327, `codex` 0.169.0, `opencode` 2.6.4, `agy` 1.5.32; no PC remoto, as versões
de lá). Diferenças em relação ao DepTriagem estão marcadas.

- **Claude Code**: `claude --print --safe-mode --tools "" --strict-mcp-config --mcp-config '{"mcpServers":{}}'
  --setting-sources "" --permission-mode dontAsk --no-session-persistence --output-format json [--model M]`,
  texto por stdin; resposta em `result`, erro em `is_error`; o JSON traz `usage`. **Sem `--bare`** (o DepTriagem
  usa `--bare` com chave; aqui a chave é removida). Para texto aos poucos: `--output-format stream-json --verbose`
  (e `--include-partial-messages`, se a versão tiver). Decisor: esquema de saída pelo recurso de JSON schema da
  versão instalada; se não houver, instrução no texto + validação (ver "Deixado para quem constrói").
- **Codex**: `codex exec --ignore-user-config --ignore-rules --sandbox read-only -c approval_policy="never"
  -c web_search="disabled" --ephemeral --skip-git-repo-check --disable shell_tool --disable unified_exec
  --disable plugins --disable hooks … [--model M] [--output-schema <arquivo>] -o <arquivo> -`, texto por stdin;
  resposta lida do arquivo `-o`. Para texto aos poucos, ver se `--json` (eventos) existe na versão instalada.
- **OpenCode** 2.x: `opencode run --standalone --format json --model P/M --file pedido.txt -- "Responda ao pedido no
  arquivo anexado."`; eventos JSON por linha (`text`, `step_finish` com tokens/custo, `error`) — o leitor de eventos
  já existe (`createEventReader` em `src/cloud_bridge.ts`). Ambiente isolado e permissões negadas como no DepTriagem
  (`OPENCODE_PERMISSION {"*":"deny"}`, `OPENCODE_DISABLE_PROJECT_CONFIG`, `…_CLAUDE_CODE`, `…_EXTERNAL_SKILLS`,
  `…_DEFAULT_PLUGINS`), mas **mantendo as credenciais do usuário** do `opencode auth`. A ponte da 8180 usa um
  agente próprio sem ferramentas; dá para reaproveitar a ideia.
- **Antigravity (`agy`)**: `agy --settings <json> --sandbox --disable-slash-commands --input-format stream-json
  --output-format stream-json [--json-schema <esquema>] [--model M]`, texto como evento `{"event":"user",…}` por
  stdin; settings com `agentMode:"plan"`, `toolPermission:"strict"`, `historySize:0` e `permissions.deny` de
  comandos, leitura/escrita de arquivo, URL e MCP; resposta no último evento `result`. **Sem** forçar
  `modelProvider:"gemini"` por chave (a chave é removida).
- **Listar modelos**: Claude (handshake `stream-json`, como o DepTriagem), Codex (`app-server` JSON-RPC
  `model/list`), OpenCode (`opencode models --standalone`), agy (`agy models`). Falhou → o campo livre continua
  valendo, com aviso "Não foi possível listar os modelos do <Programa>; digite o nome.".

## Decisões do desenhista (revisão do desenho)

Marcadas como escolha minha; o usuário pode corrigir.
- **Imagens e partes não textuais** em `messages[].content` (`image_url`, áudio, arquivo): **400** com texto fixo
  "A origem CLI só lê texto. Para imagens, use Local (modelo com visão) ou API." Nada é ignorado em silêncio.
- **Isolamento falha fechado**: ao **Ligar**, o launcher confere no `--help` da versão instalada que as opções de
  isolamento do programa existem (sem ferramentas, sem MCP, sem histórico, sandbox somente leitura). Faltou alguma
  → não liga, com "Esta versão do <Programa> não permite desligar as ferramentas; atualize o programa." O resultado
  da conferência fica em memória até o programa mudar (caminho + data do executável).
- **Login da assinatura**: o processo roda com o `HOME` real do usuário (é lá que ficam `~/.claude`, `~/.codex`, o
  login do `agy` e o `opencode auth`); o isolamento vem das opções do programa e da pasta de trabalho temporária, não
  de um `HOME` falso. Só as variáveis de chave de API saem do ambiente (objetivo 9).
- **Decisor: uma execução por pedido**, com todas as perguntas num único esquema JSON. No máximo 10 perguntas por
  pedido; acima → 400 "Envie no máximo 10 perguntas por pedido." (O Modo conjunto e a tela de teste mandam 1.)
- **Etapa 0 do plano**: sondar as quatro CLIs nesta máquina (flags, saída aos poucos, esquema, mensagens de erro de
  login/limite) e gravar amostras reais em `tests/fixtures/`. No PC remoto (Linux), conferir as versões instaladas
  pela sessão "Qwen4 em PC remoto", com o OK do usuário.
- **Processos ao fechar o app**: fechar o app, *Parar*, cancelar no Monitor e o cliente fechar a conexão matam a
  árvore de processos. `killTree` sai de `cloud_bridge.ts` para um módulo comum e o `before-quit` para as funções
  por CLI como já para as de API.
- ***Iniciar tudo* com programa ausente**: igual à etapa 1 — para na primeira função que falhar, com a mensagem
  "<Função> não subiu: …".
- **"Sem login" e "limite"**: detectados por código de saída e por mensagens conhecidas de cada CLI (gravadas na
  etapa 0). Um falso positivo só troca o texto de erro; nunca repete o pedido sozinho.

## Forma dos dados

- `configuration.origins[role]` (etapa 1: `{origin, provider, model, host}`) ganha `origin:'cli'` e `program`
  (`'claude'|'codex'|'opencode'|'agy'`). Com `origin:'cli'`, `model` é o modelo da CLI (vazio permitido, menos no
  OpenCode). `normalizeOrigin` aceita `'cli'`; valor desconhecido continua virando `'local'`.
- Combinação: parte da função = `{origin:'cli', program, model}`. Exportar/importar combinações leva esses campos.

## Testes esperados (mínimo)

- Repasse com executor falso: rotas, chave, recusa de navegador, `tools` → 400, `stream` com e sem partes, fila
  (2 + 32 → 429), prazo → 504, cliente fecha → processo morto, cancelamento pelo Monitor.
- Cada adaptador: argumentos montados (sem chave no ambiente, texto fora da linha de comando), leitura da saída
  real gravada de cada CLI (amostras em `tests/fixtures/`), erros mapeados para os textos fixos.
- Decisor: `choice` e `noul` convertidos; opção fora da lista e pergunta faltando → 502; tipo `score` → 400.
- Os testes da etapa 1 (API) continuam passando sem mudança (garantia da refatoração).
- Combinações com `origin:'cli'`: salvar, aplicar, exportar/importar, programa desconhecido recusado.
- Teste no app: cada uma das quatro CLIs nesta máquina como Revisor no Modo conjunto, uma como Principal no
  terminal integrado e uma como Decisor na tela de teste; no PC remoto (Linux), as que estiverem instaladas lá.

## Deixado para quem constrói

- Flags exatas por versão de cada CLI (conferir no `--help` da versão instalada) e qual delas entrega texto aos
  poucos.
- Para o Decisor, quando o programa não tiver esquema de saída: instrução no texto + validação (a resposta inválida
  vira o 502 já definido).
- Como detectar "sem login" e "limite da assinatura" em cada CLI (código de saída / mensagem), desde que o texto
  ao cliente seja o fixo.
- Nomes de arquivos e funções; a divisão exata do `api_origin` entre parte HTTP e executor.
- Textos de ajuda do cartão além dos fixados acima; atualização do manual (pt/en) e dos PDFs, como na etapa 1.
