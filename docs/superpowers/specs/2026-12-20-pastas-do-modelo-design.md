# Pastas do modelo — desenho

**Pedido:** "Se aberto por api ou navegador ter acesso de leitura e gravação em pastas selecionadas." Aprovado em 2026-12-20: só a página de conversa agora (local e pela rede); servidor MCP para clientes da `/v1` fica para outra versão.

## O que a pessoa vê
- **Configurações › 11 · Pastas do modelo**: "Adicionar pasta" (seletor do Windows), lista de pastas com "Só leitura" ou "Leitura e gravação" e Remover; ligar; começar cada conversa ligado; modo padrão (Aprovar gravações / Automático); liberar para a página aberta pela rede.
- **Página de conversa**: botão "Pastas" ao lado de Navegador. O seletor Aprovar/Automático aparece com Navegador ou Pastas ligados e vale para os dois.
- Passos aparecem na resposta ("Listou docs", "Leu docs/a.md", "Gravou docs/b.md"). No modo Aprovar, gravar pede Permitir/Recusar com o caminho, o tamanho e se substitui um arquivo.

## Regras
- O modelo vê as pastas por apelido (nome da pasta; repetidos ganham " (2)"), nunca o caminho completo do computador.
- Ferramentas: `folder_list`, `file_read` (texto, em partes por linha), `file_search` (nome e conteúdo), `folder_create`, `file_write` (cria ou substitui arquivo de texto). Não apaga nem move.
- Substituir manda a versão atual para a Lixeira antes de gravar, nos dois modos.
- Caminho sempre dentro da pasta escolhida: recusa caminho absoluto, `..` que sai, atalho/junção que aponta para fora (confere o caminho real), nomes reservados do Windows e `:` (fluxos alternativos).
- Só texto: binário (byte nulo nos primeiros 8 KB) é recusado; leitura até 5 MB por arquivo; gravação até 1 MB; busca até 5000 arquivos, 200 resultados, pula `.git` e `node_modules`.
- Gravar e criar pasta só em pasta "Leitura e gravação". Criar pasta não pede aprovação (não destrói nada).
- Aprovação: uso único, 5 minutos, presa à conversa, ao caminho e ao conteúdo exato.

## Anti-objetivos
- O modelo alcançar arquivos fora das pastas escolhidas.
- Perder um arquivo sem volta.
- Mostrar caminhos completos (nome de usuário) para a página aberta pela rede.

## Abordagens
1. **Rotas do launcher (escolhida)**: igual a web e navegador — a página chama `/_chat/folders/*`, o launcher executa. Reaproveita aprovação, origem local/rede e o padrão de testes.
2. Servidor MCP: serve também clientes da API; maior e adiado a pedido.
3. Acesso pelo navegador (File System Access API): só a página local no Chromium, sem rede; descartado.

## Decisões minhas
- Criar pasta sem aprovação; modo inicial da conversa vem do Navegador se ligado, senão das Pastas.
