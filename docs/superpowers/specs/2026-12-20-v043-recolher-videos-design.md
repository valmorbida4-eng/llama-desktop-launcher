# v0.43: vídeos de ajuda e cartões recolhíveis em Configurações e Modelos

Aprovado pelo usuário em 20/12/2026 ("sim o botão e links, sem internet manuais").

## Por quê

As telas Configurações (12 cartões) e Modelos (6 cartões) ficaram longas: achar um ajuste exige rolar muito. O usuário também quer acesso aos vídeos de ajuda dentro do app. Só existe hoje o vídeo de apresentação da v0.42; os outros serão feitos durante a v0.43 pela sessão de vídeo e devem aparecer no app sem precisar de outra versão.

## Objetivos

1. **Configurações:** todos os cartões (01, 01B, 02 a 11) recolhíveis com o mesmo controle da tela Llama (`makeCollapsible`, em `src/renderer.ts`). Começam recolhidos. Fechado, cada cartão mostra o título e o estado que já tem (o badge, quando existe). No topo da tela: **Abrir tudo** e **Recolher tudo**. O estado de cada cartão fica salvo.
2. **Modelos:** "Comece por aqui" começa aberto; Hugging Face, Decisão, Outros motores e Prompt pronto começam recolhidos. O bloco **Modelos encontrados nestas pastas** (dentro de "Comece por aqui") vira recolhível, começa recolhido e, fechado, mostra a contagem ("12 modelos nestas pastas").
3. **Áudio:** o cartão de áudio passa a ser o último da tela Modelos, depois de Prompt pronto, e **sempre abre recolhido** (não guarda o estado aberto).
4. **Atalhos:** todo botão que leva a um cartão (Primeiros passos, atualização, Outros motores, Decisor, perfil do modelo, motor) abre o cartão antes de rolar até ele.
5. **Vídeos de ajuda:** botão **Vídeos de ajuda** ao lado de **Primeiros passos** (tela Llama) e link **Vídeos** no rodapé, nos dois idiomas. Abrem uma janela com a lista: título, duração e versão do launcher que o vídeo mostra. O vídeo toca dentro do launcher; há um botão para abrir no navegador.
6. **Sem internet** (ou lista indisponível): a janela diz que os vídeos precisam de internet e oferece os manuais em PDF (Uso, Integração, Diagnóstico) no idioma do app.

## Fora do escopo

- Gravar os vídeos novos (sessão de vídeo).
- Recolher na tela Monitor.
- Guardar vídeos no instalador ou em cache local.

## Onde ficam os vídeos

- Release fixa do GitHub com a tag `videos-ajuda` no próprio repositório, marcada como pré-lançamento e **não** "latest" (o atualizador lê `/releases/latest`; o workflow de instaladores só roda em tags `v*`).
- Arquivo `videos.json` na release, lido pelo processo principal (não pelo renderer):
  `https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/videos.json`
- Formato:
  ```json
  {"videos":[{"id":"apresentacao-v042","title":{"pt-BR":"…","en":"…"},"duration":191,"version":"0.42.0",
    "files":{"pt-BR":"llama-desktop-launcher-v0.42.0-github-10mb.mp4","en":"llama-desktop-launcher-v0.42.0-sub-EN-github-10mb.mp4"}}]}
  ```
- Regras: limite de tamanho e prazo na leitura; entradas inválidas são descartadas; nomes de arquivo só com `[A-Za-z0-9._-]`, terminando em `.mp4`; o endereço de cada vídeo é montado pelo app como asset da mesma release (nunca vem pronto do JSON). Sem arquivo para o idioma do app, usa o `pt-BR`.
- Na v0.43 a lista começa com a apresentação da v0.42 (os dois mp4 já conferidos). Vídeos novos entram só atualizando a release.
- **Por versão** (pedido do usuário: "os vídeos serão atualizados no gh, por versão"): cada vídeo traz a versão do launcher que mostra. A janela agrupa os vídeos por versão, a mais nova primeiro. Vídeo de uma versão mais nova que a instalada aparece com o aviso "Mostra a vX.Y. Atualize o launcher para ter o que o vídeo mostra." Um vídeo que substitui outro do mesmo assunto usa o mesmo `id`; de cada `id` o app mostra a entrada de versão mais alta que não passe da instalada; se todas forem mais novas, mostra a mais nova com o aviso.

## Segurança

- A política de conteúdo da janela ganha `media-src` só para o GitHub e os hosts de download de assets dele (`github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`). Nada de `connect-src` novo: a lista vem por IPC.
- "Abrir no navegador" usa o endereço montado pelo app.

## Decisões minhas (para conferir)

- Estado dos cartões no `localStorage`, com a mesma chave `launcher.collapse.<id>` da tela Llama.
- O cartão 11 · Pastas do modelo troca o identificador duplicado `folders-card` por `model-folders-card` (o 02 · Pastas continua `folders-card`).
- O cartão oculto "HyperFrames Local" (`video-settings`) fica como está.
- Sem cache da lista: sem internet, aparecem os manuais.
