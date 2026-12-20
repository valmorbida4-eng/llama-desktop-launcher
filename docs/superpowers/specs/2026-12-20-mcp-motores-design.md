# Ferramentas do launcher em todos os motores (v0.42.0) — desenho

## Intenção

Hoje Navegador e Pastas só existem para o Strata, porque só ele usa a página de conversa do launcher. O usuário
quer os mesmos recursos nos outros motores, sem perder a interface própria do llama.cpp, que ele usa e gosta.
Acesso à internet e às pastas só existe quando ligado em Configurações; nada muda para quem não ligar.

## O que o usuário decidiu

- **llama.cpp** (ROCm, Vulkan, CPU) continua abrindo a interface do próprio llama.cpp. Navegador, Pesquisa na
  web e Pastas chegam a ela como ferramentas MCP do launcher, só quando ligadas em Configurações.
- **vLLM** passa a usar a página de conversa do launcher. Navegador e Pastas ficam desligados, com o motivo: o
  vLLM só aceita ferramentas com um ajuste específico para cada família de modelo.
- **Strata** continua como está.
- **Pasta de trabalho:** em cada conversa da página do launcher, uma das pastas liberadas pode ser escolhida como
  pasta de trabalho. Na interface do llama.cpp, vale a pasta de trabalho padrão escolhida em Configurações.
- **Cabeçalho** da página do launcher mostra o modelo que o motor está de fato rodando. O nome do modelo deixa de
  aparecer no meio da tela no início da conversa.
- **Gerenciar modelos pela interface do llama.cpp** (apagar, baixar, carregar, descarregar) fica bloqueado.
- Sai tudo na **v0.42.0**.

## Teste do "Delete from disk" (feito em 2026-12-20)

Instância separada do llama-server (build 12359), cópia de um modelo pequeno em pasta temporária, modo de um
modelo só, como o launcher usa:
- `DELETE /models?model=...` respondeu 404, e o arquivo continuou no disco;
- pela interface, "Delete from disk" pediu confirmação e mostrou "Model downloads are only available in router
  mode", sem apagar nada.

Conclusão: no modo do launcher o item não apaga. Ele continua no menu, porque escondê-lo exigiria modificar a
página do llama.cpp. O bloqueio no launcher é uma segunda proteção, caso uma versão futura mude esse
comportamento.

## Abordagens consideradas

1. **Servidor MCP do launcher dentro da interface do llama.cpp (escolhida).** A interface do llama.cpp já aceita
   servidores MCP (configuração `mcpServers`), lista as ferramentas no menu Tools e pede aprovação a cada uso.
   O launcher só precisa falar MCP e anunciar o servidor. O mesmo servidor serve depois a outros programas
   (OpenCode etc.), o que era um próximo passo adiado.
2. **Ferramentas embutidas do llama-server (`--tools`).** Descartada: não têm acesso à internet, incluem
   executar comandos no terminal, e o launcher já recusa essas opções.
3. **Trocar a interface do llama.cpp pela página do launcher.** Descartada pelo usuário.

## Desenho

### Servidor MCP do launcher
- Rota `/_launcher/mcp` nos dois proxies (local e rede), no padrão Streamable HTTP do MCP: JSON-RPC 2.0 via POST,
  com resposta em `application/json`. Métodos `initialize`, `notifications/initialized`, `ping`, `tools/list` e
  `tools/call`. GET sem suporte a fluxo responde 405.
- As ferramentas são as mesmas da página de conversa: pesquisa e leitura da web, o navegador visível e as pastas
  (listar, ler, buscar, criar pasta, gravar). Os nomes e descrições ficam em um só lugar, usados pela página e
  pelo MCP.
- `tools/list` só traz as ferramentas ligadas para aquela origem: Navegador e Pesquisa, se ligados; Pastas, se
  ligadas. Pela rede, só o que tiver a opção de rede ligada. Nada ligado resulta em lista vazia.
- `tools/call` chama as mesmas funções de hoje (`act` das pastas, rotas do navegador e da web). Os erros voltam
  como resultado de ferramenta com `isError: true` e a mesma mensagem em português, sem caminho completo.
- **Aprovação:** a interface do llama.cpp pergunta antes de cada uso (Permitir uma vez, Recusar ou aprovar todas
  as ferramentas do servidor).
  - No modo **Aprovar** do launcher, gravações também pedem a confirmação do launcher por elicitação MCP (form),
    com o caminho, o tamanho e as primeiras 20 linhas.
  - Se o cliente não declarar suporte a elicitação, a gravação é recusada com: "Gravações pedem aprovação. Mude o
    modo para Automático em Configurações ou use a página do launcher."
  - No modo **Automático**, grava direto, como na página.
  - Isso impede que "aprovar todas" na interface do llama.cpp desligue a aprovação das gravações.

### Anúncio do MCP na interface do llama.cpp
- O proxy intercepta `GET /props` do llama.cpp e acrescenta o servidor do launcher em
  `webui_settings.mcpServers`, com a URL da própria origem (`<origem>/_launcher/mcp`). Isso só acontece quando
  alguma ferramenta estiver ligada para aquela origem.
- O builder confere, na interface real, se uma configuração do mesmo campo salva no navegador sobrepõe a do
  servidor. Se sobrepuser, a interface do llama.cpp ganha um aviso no Monitor do launcher explicando como
  adicionar o servidor à mão.
- **Autenticação:** no local, o cookie de sessão já vale (mesma origem). Pela rede, o builder confere se o cliente
  MCP da interface envia a chave. Se não enviar, o proxy de rede emite um cookie HttpOnly de sessão depois da
  primeira requisição autenticada, válido só para `/_launcher/mcp`.

### Launcher sempre no meio no llama.cpp
- Hoje, com acesso só neste computador e sem chave, a interface do llama.cpp fala direto com o llama-server. Na
  v0.42.0, o proxy local fica sempre na frente do llama.cpp, como já fica no Strata, e o link da interface aponta
  para ele.
- O proxy recusa com 403 e mensagem em português: `DELETE /models`, `POST /models`, `POST /models/load` e
  `POST /models/unload`.

### vLLM com a página do launcher
- `chatPage` ligado para o vLLM. O botão do motor no cabeçalho abre a documentação da API do vLLM (`/docs`), com
  o nome "API do vLLM".
- A página recebe do launcher que o motor não aceita ferramentas. Os botões Navegador e Pastas aparecem
  desligados, com o motivo no título.

### Cabeçalho com o modelo real
- A página pergunta ao motor qual modelo está rodando: `/v1/models` no llama.cpp e no vLLM, e
  `/api/models/current` no Strata, buscado pelo proxy, já que a lista fica vazia para a página. Ela atualiza ao
  abrir e a cada nova conversa.
- O nome mostrado é o do motor. Se divergir do que o launcher iniciou, mostra os dois ("Ornith 1.5 · iniciado
  como Qwen4").
- O nome do modelo some do meio da tela na conversa vazia.

### Pasta de trabalho
- **Página do launcher:** o botão Pastas ganha a escolha "Pasta de trabalho" entre as pastas liberadas, por
  conversa e salva junto com ela.
- **Interface do llama.cpp:** o card 11 de Configurações ganha "Pasta de trabalho padrão", usada pelo MCP.
- **Caminhos:** com pasta de trabalho escolhida, um caminho que não começa por um apelido conhecido é lido
  dentro dela. Um caminho que começa por um apelido continua indo para aquela pasta. Se uma subpasta tiver o
  mesmo nome de um apelido, o apelido vence. O texto das ferramentas explica isso ao modelo.
- Listar a raiz ("") com pasta de trabalho mostra o conteúdo dela, seguido da lista de apelidos.
- As regras de só leitura, Lixeira, bloqueios e limites não mudam.

## Fora do escopo
- MCP para OpenCode e outros programas: o servidor fica pronto, mas a configuração e o link para esses programas
  ficam para outra versão.
- Ferramentas no vLLM, que exigem um ajuste por família de modelo.
- Esconder itens do menu da interface do llama.cpp.

## Antiobjetivos
- Ferramentas aparecendo sem o usuário ter ligado em Configurações.
- Gravação sem a aprovação do launcher no modo Aprovar.
- Qualquer caminho de sistema completo visível ao modelo.
- Mudar o comportamento do Strata além do cabeçalho.

## Testes
- Unitários:
  - JSON-RPC do MCP: initialize, lista conforme as configurações e a origem, call, erros, elicitação e recusa
    sem elicitação;
  - injeção em `/props`;
  - bloqueio de gerenciamento de modelos;
  - vLLM sem ferramentas;
  - caminhos com pasta de trabalho;
  - modelo real no cabeçalho.
- No app:
  - llama.cpp no ROCm com Navegador e Pastas pela interface do llama.cpp, incluindo gravação no modo Aprovar;
  - Strata (cabeçalho e pasta de trabalho);
  - vLLM, se der para iniciar nesta máquina; se não der, isso será informado.
