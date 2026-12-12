# Assistente de primeira instalação — design

Data: 2026-12-12 · Status: rascunho para aprovação

## Intenção

Quem instala o launcher pela primeira vez não sabe por onde começar: que motor
escolher, onde pôr os modelos, qual GGUF cabe no PC, como iniciar e para que
serve cada recurso (Decisor, Revisor, API de controle, acesso pela rede,
Monitor, Áudio). Hoje a resposta está espalhada em três manuais longos
(`docs/MANUAL`, `INTEGRATION`, `DIAGNOSTICS`, ~25 mil tokens em pt-BR).

O objetivo é levar a pessoa do zero ao primeiro modelo rodando sem ler manual, e
depois responder dúvidas livres sobre modelos e recursos dentro do próprio app.

## Escopo das dúvidas (definido pelo usuário)

Do básico em diante: o que fazer primeiro, como iniciar o uso, baixar e
configurar modelos, e os recursos do launcher.

## Metas

- Primeira abertura: um roteiro guiado leva até o primeiro modelo rodando, sem
  depender de download extra além do motor e do modelo que a pessoa escolher.
- Depois disso: um assistente de conversa responde perguntas livres usando os
  manuais e o estado real do PC.
- Funciona sem GPU (CPU), em Windows e Linux.

## Não metas

- Não executa ações sozinho (baixar, iniciar servidor, mexer em firewall). Ele
  explica e aponta o botão; a ação continua com o usuário.
- Não responde IA em geral nem assuntos fora do launcher: diz que não sabe.
- Não treina nem ajusta modelo (fine-tuning).

## Anti-metas (seria fracasso mesmo funcionando)

- Inventar botões, opções ou valores que o launcher não tem.
- Baixar qualquer coisa sem mostrar nome, origem e tamanho e pedir confirmação.
- Disputar memória com o modelo principal a ponto de derrubá-lo.
- Deixar a pessoa sem ajuda nenhuma se o download do assistente falhar.

## Restrições encontradas no código

- O assistente precisa de um `llama-server`, que só existe depois que um motor é
  instalado. Por isso o roteiro guiado não pode depender dele.
- Já existe um modo de primeira execução: `configuration.firstRun` abre a tela
  de Configurações com o botão "Concluir e ir para Llama →" (`src/main.ts`,
  `src/index.html`). O roteiro guiado substitui/estende essa entrada.
- O chat atual da tela Llama é uma sessão do `llama-cli` no terminal
  (`openConversation`, `src/cli.ts`), presa ao modelo principal. O assistente
  não deve reaproveitá-lo: precisa de um papel próprio, como o Decisor e o
  Revisor, que já sobem um segundo `llama-server` em outra porta.
- Os manuais inteiros não cabem por pergunta num modelo pequeno na CPU (minutos
  de processamento de prompt). É preciso recuperar só os trechos relevantes.

## Abordagens consideradas

| | Como | A favor | Contra |
|---|---|---|---|
| A | Só o modelo assistente, baixado na primeira abertura | Tudo por conversa | Sem ajuda antes de ~0,5–1 GB de download; se falhar, nada |
| B | Só roteiro guiado + busca nos manuais | Funciona na hora, não erra | Não responde perguntas livres |
| **C (escolhida)** | Roteiro guiado na primeira abertura; ao final, oferece o assistente de conversa | Básico sem dependência; perguntas livres depois | Duas peças para construir |

O usuário escolheu a C.

## Parte 1 — Roteiro guiado (sem modelo)

Tela "Primeiros passos", aberta quando `firstRun` é verdadeiro e reaberta por um
botão "Primeiros passos" na tela Llama. Passos, cada um com estado
(feito / pendente) calculado do estado real do launcher:

1. **Motor** — explica Vulkan, CUDA e CPU em uma linha cada, recomenda um com
   base no hardware detectado (`core.detectHardware`) e usa o mesmo botão de
   instalação já existente.
2. **Pasta de modelos** — mostra a pasta padrão e o botão "Alterar".
3. **Primeiro modelo** — mostra as sugestões que já existem na tela Modelos
   (`guidance`), com tamanho e se cabe na memória; o download continua no
   navegador. O passo fica "feito" quando um GGUF aparece na pasta.
4. **Iniciar** — seleciona o modelo e leva ao botão Iniciar da tela Llama.
5. **Assistente (opcional)** — oferece o assistente de conversa (Parte 2).

Cada passo tem "Saiba mais", que abre a seção correspondente do manual.
O roteiro não baixa nada sozinho.

## Parte 2 — Assistente de conversa

- **Papel novo "assistente"**, ao lado de Decisor e Revisor: um `llama-server`
  próprio, sempre na CPU (`-ngl 0`), contexto pequeno (4–8 K), porta própria em
  127.0.0.1, sem chave exposta para fora.
- **Modelo:** pequeno, instrução, bom em português, GGUF Q4 (faixa 0,6–1,7 B,
  ~0,4–1,1 GB). Escolha final pelo teste na VM (ver Testes). Baixado só com
  confirmação (nome, origem Hugging Face, tamanho) para uma pasta do launcher.
- **Conhecimento:** os manuais pt-BR/en são divididos por seção (títulos `##`/
  `###`) no build e embutidos no app como um índice. A cada pergunta, uma busca
  por palavras (BM25 simples, sem modelo de embeddings) escolhe os 3–5 trechos
  mais relevantes.
- **Estado do PC:** um resumo curto entra no prompt: RAM e VRAM, GPU, motor
  instalado, modelos encontrados, servidor ativo ou não, último erro do motor.
  Sem chaves, tokens ou caminhos pessoais além do necessário.
- **Prompt de sistema:** responder só sobre o launcher, em português do Brasil
  (ou no idioma da pergunta), citar a seção do manual usada, dizer "não sei"
  fora do escopo, nunca inventar botões; apontar o nome exato do botão/tela.
- **Tela:** painel "Assistente" na tela Llama (recolhível), com campo de
  pergunta, respostas em streaming e o link da seção do manual citada.
- **Memória e quem responde (decisão do usuário: o assistente cede a vez):**
  - Com o servidor principal ativo, o assistente **não sobe o modelo pequeno**:
    a mesma pergunta, com os trechos dos manuais e o resumo do PC, vai para o
    modelo principal (endpoint OpenAI local já existente). O painel indica
    "Respondendo com o modelo principal".
  - Sem o principal, o assistente sobe o modelo pequeno na CPU, só se a
    admissão de memória (a mesma dos outros papéis) disser que cabe; se não
    couber, o painel explica e não sobe.
  - Se o principal, o Decisor ou o Revisor for iniciado enquanto o modelo
    pequeno roda e a memória não der para os dois, o launcher para o
    assistente antes, sem perguntar, e avisa no painel.
  - O modelo pequeno só sobe quando a pessoa abre o painel e pergunta, e para
    após 10 minutos sem uso.

## Testes

- Unidade (node --test): divisão dos manuais em trechos, busca BM25 (perguntas
  conhecidas devem trazer a seção certa), montagem do prompt sem segredos,
  estados dos passos do roteiro.
- Linux automatizado: container Ubuntu com Xvfb rodando o launcher e o teste de
  tela (smoke).
- Linux real: VM-PROD (VirtualBox, Ubuntu 64 bits, 2 CPUs, 8 GB após ajuste,
  sem GPU). Instalar o pacote .deb, percorrer o roteiro do zero, baixar o
  assistente e fazer um conjunto fixo de ~20 perguntas de iniciante; comparar
  os candidatos de modelo em acerto e tempo de resposta.

## Decisões complementares (chamadas do Claude, após a revisão)

- **Modelo pequeno escolhido (Tarefa 8):** nenhum candidato atingiu o critério
  (≥ 16/20 e ≤ 20 s; depois ajustado para 1º token ≤ 5 s e resposta ≤ 30 s). Na
  VM-PROD (4 CPUs, 8 GB, `-t 4`): Qwen3 1,7B 14/20, 1º token máx. 28,6 s, total
  máx. 35,2 s, média 20,3 s; Gemma 3 1B 10/20; Qwen3 0,6B 1/20. O usuário aceitou
  o Qwen3 1,7B (`unsloth/Qwen3-1.7B-GGUF`, Q4_K_M) mesmo assim. Só nas chamadas
  ao modelo pequeno vão `max_tokens: 300` e, por ser Qwen3,
  `chat_template_kwargs: { enable_thinking: false }`; o principal não recebe
  esses campos. Download só por `https`.
- **Primeira execução:** o roteiro substitui a tela de Configurações como
  entrada do `firstRun`. `firstRun` vira falso ao concluir o roteiro ou ao
  clicar "Pular". Configurações continuam acessíveis, mas não são passo
  obrigatório. Quem já instalou (`firstRun` falso) não vê o roteiro, só o botão.
- **Estado dos passos:** o passo 3 só conta GGUF que pode ser iniciado (exclui
  `mmproj`, partes incompletas e downloads `.part`), reaproveitando a lista de
  modelos de `allModels()`. O passo 4 fica feito quando o servidor principal
  responde (estado `active`), não só ao clicar.
- **Download do modelo do assistente:** diferente dos outros modelos, é feito
  pelo próprio app (processo principal), com confirmação, barra de progresso e
  conferência de SHA-256. Repositório, arquivo e hash ficam fixos no código e
  mudam só em nova versão do launcher. Candidatos a comparar na VM: Qwen3 0,6B
  e 1,7B e Gemma 3 1B (instrução, Q4_K_M). Critério: acertar ≥ 16 das 20
  perguntas e responder em ≤ 20 s na VM; vence o menor que passar.
- **Idioma:** os três manuais existem em pt-BR e en. O índice traz os dois; a
  busca usa o idioma da interface. "Saiba mais" usa o `openManual` existente.
- **Resumo do PC no prompt:** no máximo as últimas 30 linhas do log do
  `llama-server` principal, só se ele falhou; caminhos com a pasta do usuário
  viram `~`; sem chaves, tokens ou endereços de rede além de 127.0.0.1.

## Fica para quem constrói

- Layout fino das telas, seguindo o estilo atual (cartões, tokens CSS).
- Formato do índice dos manuais e onde fica no build.
- Detalhes do BM25 (tokenização, acentos).
- Porta padrão do papel assistente, desde que não colida com as existentes.
- Lista das ~20 perguntas de teste (a partir do escopo acima).

## Versão

Recurso novo compatível: MINOR.
