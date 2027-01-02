# Manual de uso — Llama Desktop Launcher

Versão 0.54.0 · Português (Brasil)

Este é o primeiro de três guias. O **Guia de integração** (`INTEGRATION-pt-BR`) explica como conectar OpenCode, outros clientes e seus próprios aplicativos à API. O **Guia de diagnóstico** (`DIAGNOSTICS-pt-BR`) reúne problemas comuns, mensagens do aplicativo e o relatório para suporte. Os três estão no rodapé do aplicativo e na pasta `docs/` do repositório.

## 1. O que o aplicativo faz

O Llama Desktop Launcher prepara e inicia um servidor de modelos de linguagem no seu computador e o expõe como uma API compatível com OpenAI. Ele trabalha com estes motores:

- **[llama.cpp](https://github.com/ggml-org/llama.cpp)** (versão testada `b12359`) para arquivos **GGUF**. É o motor principal: tem conversa integrada, CLI no terminal, sugestão de ajustes e benchmark.
- **[vLLM](https://github.com/vllm-project/vllm)** `0.34.0` para **pastas Hugging Face** (`config.json` e pesos `.safetensors`, incluindo AWQ e GPTQ). Roda no Linux por um ambiente Python do launcher e no Windows pelo Docker Desktop.
- **[Strata](https://github.com/Niko1221/Strata) e [PolyStrata](https://github.com/simplexai-labs/PolyStrata)** para os modelos que esses projetos instalam. Você instala com o instalador oficial deles, e o launcher só inicia o servidor.
- **Basalt e NInfer**, só em placas NVIDIA Blackwell, compilados ou baixados por você (seção 7).

Você escolhe o acesso: somente este computador, rede interna (LAN) ou Tailscale. Fora do próprio computador, a API exige uma chave, e você pode compartilhar o modelo com links e comandos que podem ser revogados.

O instalador do aplicativo **não inclui modelos nem motores**. O llama.cpp é baixado pelo próprio aplicativo; o vLLM e o Strata têm preparação própria (seções 6 e 7).

A interface tem quatro telas, acessíveis pela navegação no topo:

- **Llama:** escolher o modelo, iniciar o servidor, o revisor e o decisor, conversar e copiar as configurações dos clientes.
- **Modelos:** recomendações pelo seu hardware e links para encontrar modelos de cada motor.
- **Monitor:** memória, processos, pedidos e conexões dos modelos no ar.
- **Configurações:** motores, pastas de modelos, perfis (exportar e importar), atualizações, diagnóstico e, no Windows, as regras de firewall criadas pelo launcher.

A versão do launcher aparece no cabeçalho, ao lado de “llama.cpp no seu computador”. A versão de cada motor é independente.

## 2. Requisitos

| Sistema | Arquitetura | llama.cpp | vLLM | Strata / PolyStrata |
| --- | --- | --- | --- | --- |
| Windows 10/11 | x64 | Vulkan, NVIDIA CUDA, AMD ROCm, Intel SYCL ou CPU | Docker Desktop com WSL2 e GPU NVIDIA | Sim, pelo instalador oficial deles |
| Linux (DEB, RPM, AppImage) | x64 | Vulkan, CUDA, ROCm, SYCL ou CPU | Python 3.10–3.13 e GPU NVIDIA (CUDA) | Sim, pelo instalador oficial deles |
| Linux (DEB, RPM, AppImage) | ARM64 | Vulkan ou CPU | Não testado | Conforme o projeto |
| macOS (Apple Silicon e Intel) | ARM64 / x64 | Metal | Não oferecido | Não oferecido |

O espaço necessário depende do modelo. Reserve espaço para os pesos, para o cache e para o motor (o pacote CUDA do llama.cpp e a imagem Docker do vLLM têm vários GB). Modelos grandes podem precisar de muito mais memória do que o tamanho em disco. Sem GPU compatível, o llama.cpp cai para CPU e fica lento; o vLLM e o Strata exigem GPU. No Linux, o pacote oficial do llama.cpp é compilado no Ubuntu; outras distribuições podem precisar de bibliotecas compatíveis.

## 3. Instalar o aplicativo

Os instaladores e o arquivo de verificação `SHA256SUMS.txt` estão na [página da versão mais recente](https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/latest). O código-fonte está no [repositório do projeto](https://github.com/valmorbida4-eng/llama-desktop-launcher).

| Sistema | Arquivo na release (X.Y.Z = versão) |
| --- | --- |
| Windows x64 | `Llama.Desktop.Launcher.Setup.X.Y.Z.exe` |
| Debian, Ubuntu, Mint, Pop!_OS | `llama-desktop-launcher_X.Y.Z_amd64.deb` ou `_arm64.deb` |
| Fedora, RHEL, openSUSE | `llama-desktop-launcher-X.Y.Z.x86_64.rpm` ou `.aarch64.rpm` |
| Qualquer distribuição Linux (portátil) | `Llama.Desktop.Launcher-X.Y.Z.AppImage` ou `-arm64.AppImage` |
| macOS Apple Silicon | `Llama.Desktop.Launcher-X.Y.Z-arm64.dmg` |
| macOS Intel | `Llama.Desktop.Launcher-X.Y.Z.dmg` |

### Windows

1. Abra o instalador `.exe`.
2. Escolha a pasta de instalação. O instalador é por usuário e não precisa de `Program Files`.
3. Marque ou desmarque o atalho na área de trabalho. Atualizações e a instalação silenciosa (`/S`) mantêm a escolha anterior.
4. Abra o aplicativo pelo Menu Iniciar ou pelo atalho.

### Linux

- **DEB / RPM:** instale pelo gerenciador de pacotes da distribuição (`sudo apt install ./arquivo.deb` ou `sudo dnf install ./arquivo.rpm`).
- **AppImage:** torne o arquivo executável (`chmod +x`) e abra-o. Ele fica na pasta que você escolher.

### macOS

1. Abra o DMG e arraste o aplicativo para **Aplicativos** (ou outra pasta).
2. Abra pelo Finder. Como os pacotes ainda não são assinados nem notarizados, o macOS pode pedir autorização em **Ajustes do Sistema > Privacidade e Segurança**. Autorize só este aplicativo; não desative as proteções do sistema.

## 4. Primeiro uso

Na primeira abertura, o aplicativo vai para **Configurações** enquanto faltar um motor pronto, um modelo nas pastas ou um modelo selecionado. Quando tudo estiver pronto, as próximas aberturas vão direto para **Llama**. Você pode sair a qualquer momento com **Concluir e ir para Llama** e voltar depois.

Roteiro sugerido:

1. **Prepare um motor.** Para começar, use o llama.cpp (seção 5). vLLM e Strata são opcionais.
2. **Escolha as pastas de modelos** em **02 · Pastas** (seção 8). A primeira começa em `~/Models/GGUF`; a segunda é opcional.
3. **Obtenha um modelo.** A tela **Modelos** mostra o que cabe no seu hardware e abre a busca no Hugging Face. Baixe pelo navegador para uma das pastas e clique em **Atualizar lista**.
4. **Selecione o modelo** na tela **Llama** e clique em **Conversar aqui** (GGUF) ou **Iniciar servidor**.

A janela não tem menu nativo (Arquivo, Editar…): tudo fica nas abas **Llama**, **Modelos**, **Monitor** e **Configurações**. O botão de tema no canto superior direito alterna entre **Sistema** (segue o Windows), **Claro** e **Escuro**; a escolha fica salva neste computador. Ao lado dele, os botões **−**, **100%** e **+** mudam o zoom da interface entre 50% e 200% (também com Ctrl + +, Ctrl + -, Ctrl + 0 ou Ctrl + roda do mouse); o zoom fica salvo nas configurações e volta igual ao reabrir. Em cada card, a seta ▸ ao lado do título abre a descrição.

**Cartões recolhíveis.** Em **Configurações**, **Modelos** e **Monitor**, clique no título de um cartão para abrir ou recolher. Em Configurações todos começam recolhidos; **Abrir tudo** e **Recolher tudo**, no alto da tela, mudam todos de uma vez. Em Modelos, só **Comece por aqui** começa aberto, e a lista **Modelos encontrados nestas pastas** fica recolhida, com o número de modelos no título. O cartão de áudio fica no fim da tela, depois de **Prompt pronto**, e sempre abre recolhido. No Monitor todos começam abertos e também têm **Abrir tudo** e **Recolher tudo**. O launcher lembra o que você abriu ou recolheu (menos o áudio). Atalhos que levam a um cartão, como **Abrir motor** nos Primeiros passos, abrem o cartão antes de rolar até ele.

**Vídeos de ajuda.** O botão **Vídeos de ajuda**, ao lado de **Primeiros passos**, e o link no rodapé abrem a lista de vídeos, separada por versão do launcher, com o mais novo no alto. Clique em um vídeo para assistir na própria janela. **Baixar vídeo** salva o arquivo para assistir depois, sem internet. Os vídeos ficam no GitHub e são atualizados a cada versão sem precisar atualizar o launcher. Quando um vídeo mostra uma versão mais nova que a instalada, aparece um aviso para atualizar. Sem internet, a janela mostra os manuais (Uso, Integração e Diagnóstico), que vêm com o aplicativo.

**Testes de modelos.** O link **Testes de modelos**, no rodapé, abre no navegador o site com as notas e as velocidades dos modelos por placa. Os testes ficam em um repositório separado, [testes-modelos-locais](https://github.com/valmorbida4-eng/testes-modelos-locais).

## 5. Motor llama.cpp

Em **Configurações > 01 · Motor**, escolha uma das opções:

1. **Baixar motor oficial:** escolha o **Backend do pacote oficial** e clique no botão. O aplicativo baixa a release `b12359` do `ggml-org/llama.cpp` no GitHub para a sua plataforma e confere o SHA-256 quando a release informa o resumo. O motor fica em `engines/` na pasta de dados do aplicativo, fora da instalação.
2. **Escolher pasta existente:** use uma pasta que já contenha `llama-server` (ou `llama-server.exe`), por exemplo a pasta `b11193-vulkan` do launcher Windows anterior.

Escolha o backend pela GPU, não pela marca do processador:

- **Vulkan:** funciona com GPUs AMD, Intel e NVIDIA com driver atualizado. É a opção mais universal.
- **NVIDIA CUDA:** melhor desempenho em placas NVIDIA. O download inclui as bibliotecas CUDA; basta um driver compatível. Para uma RTX 4060 no Windows, comece por **NVIDIA CUDA 12.4**.
- **AMD ROCm / Intel SYCL:** só em x64, e podem exigir runtimes adicionais.
- **CPU:** sem aceleração. **Metal:** macOS.

O download é extraído em uma pasta temporária ao lado do destino final; se falhar, a pasta é removida e o motor anterior continua configurado. Para trocar de motor, baixe outro backend ou escolha outra pasta; pare o servidor e a conversa antes.

### Forks compatíveis: Avalon e tandem.cpp

O [Avalon](https://github.com/freriadoc/Avalon) (feito para o Qwen3.8-Flash-Next) e o [tandem.cpp](https://github.com/ewhacc/tandem.cpp) (qualquer modelo MoE que não cabe na VRAM) são forks do llama.cpp com o mesmo `llama-server`. **Nenhum dos dois publica programas prontos**, então o launcher não tem o que baixar: os links do cartão do motor levam ao código. Compile o `llama-server` e escolha a pasta em **Escolher pasta existente**.

| | Avalon | tandem.cpp |
|---|---|---|
| Para quê | Qwen3.8-Flash-Next, no GGUF próprio do Avalon (~89 GiB) | Qualquer modelo MoE maior que a VRAM |
| Sistema testado pelo autor | Linux (o autor não testou no Windows) | Linux (Ubuntu 22.04/24.04) |
| GPU | AMD RDNA3/RDNA4 com ROCm 7.x; CUDA compila, mas só foi medido numa RTX 4090 | NVIDIA com CUDA 13; AMD com ROCm (menos ajustado) |
| Memória | 16 GB de RAM ou mais | Depende do modelo; com menos RAM que o modelo, use o modo de carga automático |
| Ferramentas | git, CMake, compilador C++ e o SDK do ROCm ou do CUDA | git, CMake, compilador C++ e o SDK do CUDA ou do ROCm |

#### Dar nome a um motor de outro projeto

Em **Motores instalados**, **Nomear** guarda um nome e a página do projeto (por exemplo, o llama.cpp da PrismML para o Bonsai). O nome aparece nas listas de motor e vai junto na combinação. Quem abrir a combinação sem esse motor recebe um aviso com a página; se tiver um motor com o mesmo nome, ele é usado.

#### Compilar um fork

1. Instale git, CMake, um compilador C++ e o SDK da sua GPU (CUDA Toolkit para NVIDIA; ROCm para AMD).
2. Baixe o código: `git clone https://github.com/freriadoc/Avalon` ou `git clone https://github.com/ewhacc/tandem.cpp`.
3. Compile só o `llama-server`, seguindo o README do projeto:
   - **Avalon com AMD:** `cmake -B build -DGGML_HIP=ON -DAMDGPU_TARGETS=gfx1100 -DCMAKE_BUILD_TYPE=Release` e `cmake --build build -j --target llama-server` (troque `gfx1100` pela sua placa). O `install.sh` dele também compila e baixa o modelo de ~89 GiB; só use se quiser o modelo junto.
   - **Avalon com NVIDIA:** `cmake -B build -DGGML_CUDA=ON -DCMAKE_CUDA_ARCHITECTURES=89 -DCMAKE_BUILD_TYPE=Release` (troque `89` pela arquitetura da sua placa) e o mesmo `cmake --build`.
   - **tandem.cpp:** `bash build.sh` baixa o llama.cpp na versão certa, aplica o patch e compila.
4. No launcher, em **Configurações > 01 · Motor**, clique em **Escolher pasta existente** e escolha a pasta que contém o `llama-server` (em geral `build/bin`).
5. O cartão do motor mostra o fork e o build. Com o Qwen3.8-Flash-Next selecionado, **Perfis por modelo** oferece **Aplicar receita**: ela usa a cabeça MTP se houver um arquivo com `mtp` no nome nas pastas de modelos. Use 1 sessão simultânea.

No Windows existe uma [adaptação do Avalon feita por terceiros](https://github.com/ppkrol/Avalon_windows), também sem programas prontos. Compilar no Windows exige o Visual Studio Build Tools e o CUDA Toolkit ou o HIP SDK, e o resultado não foi testado pelo autor do Avalon.

O que o launcher faz com a pasta de um fork:

- Sem `llama-bench`, o autotuning mede pelo `llama-server`: cada medição recarrega o modelo, então reserve mais tempo.
- Opções exclusivas do fork vão em **Argumentos extras do llama-server**; variáveis como `GGML_CUDA_MOE_TAIL_SKIP=0` em **Variáveis de ambiente** (grupo Avançado).
- O launcher não baixa, não compila e não redistribui os forks, e não roda os scripts deles.

### Exportar e importar perfis de ajuste

Em **Configurações > 04 · Perfis de ajuste**, **Exportar perfis…** grava em um arquivo JSON todos os perfis salvos, de todos os modelos e de todos os motores (um mesmo modelo pode ter perfis para Vulkan, CUDA etc.). O arquivo leva o nome do modelo (nunca a pasta), os ajustes, o nome do modelo rascunho e dos arquivos citados nos argumentos extras (como um LoRA), e um resumo da máquina de origem (GPU, VRAM, RAM e o valor de Sessões). O nome sugerido fica na pasta Documentos e leva a máquina e a data, como `perfis-ajuste-PC01-2026-12-17.json`.

O que **não** vai no arquivo: caminhos desta máquina (ficam só os nomes dos arquivos), chaves de API, tokens e variáveis de ambiente com TOKEN, KEY, SECRET ou PASSWORD no nome. Para modelos Strata/PolyStrata o arquivo traz também um resumo da configuração (nome, arquitetura, sessões, executável e argumentos) **só para consulta**: o motor não vem no arquivo, e os perfis Strata só funcionam se ele estiver instalado na máquina nova (o aviso aparece na importação quando falta).

**Importar perfis…** aceita esse arquivo ou o `launcher-profiles.tsv` do launcher antigo. Para o JSON, o launcher procura cada modelo pelo nome do arquivo nas suas pastas de modelos (o tamanho só desempata quando há dois arquivos com o mesmo nome; em modelos de várias partes vale o tamanho da primeira parte) e mostra uma lista: marque o que quer importar. No topo, um resumo conta as linhas (novas, que substituem, iguais, sem o modelo aqui, com arquivo faltando) e diz quando não há nada para importar; o botão **Importar** só fica ativo com alguma linha marcada. Cada linha indica se o perfil é novo, **substitui o perfil salvo** (antes de substituir, o launcher mostra o que muda em cada perfil, como "Contexto 8192 → 16384", e pede confirmação) ou é **igual ao perfil salvo**, ou o motivo de não poder entrar (modelo não encontrado ou com mais de um arquivo de mesmo nome). A linha também avisa quando o arquivo daqui tem o mesmo nome mas outro tamanho (pode ser outra quantização ou outro download) e quando o motor do perfil (por exemplo CUDA) não está instalado aqui: nesse caso o perfil fica guardado até você instalá-lo.

Arquivos citados no perfil (rascunho, LoRA) são procurados pelo nome nas pastas de modelos e nos caminhos que os seus perfis e combinações salvos já usam (um LoRA fora das pastas de modelos é achado assim). Linhas com arquivo que falta nesta máquina, e as iguais ao perfil salvo, vêm desmarcadas: se marcar uma com arquivo faltando, ela entra só com o nome do arquivo e você ajusta o caminho em Configurações > 03 antes de iniciar o servidor.

Avisos no topo da lista: se a VRAM ou a RAM da máquina de origem for diferente da desta, confira contexto, camadas de especialistas na CPU (`-ncmoe`) e o cache de especialistas; se o valor de Sessões for diferente, lembre que perfis com várias conversas ao mesmo tempo dependem dele.

### Importar perfis do launcher anterior

Se você usava o launcher WinForms, configure primeiro a pasta dos seus GGUF. Depois, em **Configurações > 04 · Perfis de ajuste**, clique em **Importar perfis…** e escolha `launcher-profiles.tsv`. Os perfis são associados pelo caminho completo do modelo; perfis já salvos não são sobrescritos. O resultado mostra quantos foram importados, não localizados, já existentes ou inválidos.

## 6. Motor vLLM

O vLLM serve modelos em formato Hugging Face: uma pasta com `config.json` e pesos `.safetensors` (inclusive AWQ e GPTQ). Coloque essas pastas dentro das pastas de modelos; elas aparecem na lista com o sufixo `· vLLM`. Pastas do cache do Hugging Face (`models--org--nome/snapshots/<hash>`) também são reconhecidas.

### Linux

1. Instale `python3` e `python3-venv` (Python 3.10 a 3.13) e o driver NVIDIA com CUDA.
2. Em **Configurações > 01B · Outros motores**, clique em **Instalar vLLM**. O launcher cria um ambiente Python na pasta de dados e roda `pip install vllm==0.34.0` (vários GB). O andamento aparece no **Registro do motor**, na tela **Llama**.
3. Se você já tem um ambiente com o vLLM, use **Usar ambiente existente** e escolha a pasta que contém `bin/vllm`.

O pacote do pip só traz suporte a NVIDIA CUDA. Para AMD (ROCm), instale o vLLM pela [documentação oficial](https://docs.vllm.ai/en/latest/getting_started/installation/gpu.html) e aponte o ambiente pronto.

### Windows

1. Instale o [Docker Desktop](https://docs.docker.com/desktop/features/gpu/) com o backend WSL2 e suporte a GPU NVIDIA, e deixe-o aberto.
2. Em **01B · Outros motores**, clique em **Baixar imagem do vLLM**. O launcher baixa `vllm/vllm-openai:v0.34.0` (cerca de 10 GB). Use **Verificar de novo** depois de abrir o Docker Desktop.
3. Ao iniciar o servidor, o modelo é montado no contêiner **só para leitura** e sem acesso à internet (`HF_HUB_OFFLINE=1`): a pasta precisa estar completa. O contêiner é parado junto com o servidor.

### O que vale no vLLM

- O perfil do vLLM tem campos próprios: uso de memória da GPU, tipo do cache KV, paralelismo de tensor, decodificação especulativa e outros (seção 10). As **Sessões simultâneas** viram `--max-num-seqs`.
- A primeira carga pode levar vários minutos (compilação de grafos). O launcher espera até 30 minutos.
- **Abrir no navegador** abre a página de conversa do launcher, porque o vLLM não tem interface de conversa. O botão **API do vLLM** da página abre a documentação da API (`/docs`).
- No macOS o vLLM não é oferecido.

## 7. Strata e PolyStrata

Strata e PolyStrata servem famílias de modelos específicas, com quantização e uso de GPU próprios. Funcionam no Windows e no Linux.

1. Instale pelo instalador oficial do projeto ([Strata](https://github.com/Niko1221/Strata) ou [PolyStrata](https://github.com/simplexai-labs/PolyStrata)), com `START-HERE.bat` (Windows) ou `setup.sh` (Linux), e configure ao menos um modelo. O instalador deles baixa os pesos e cria a pasta `.venv`.
2. Em **01B · Outros motores**, clique em **Adicionar pasta instalada** e selecione a pasta que contém `serve/server.py` e `.venv`. Dá para adicionar várias (por exemplo, duas versões do PolyStrata); uma pasta sem `.venv` usa o Python de outra do mesmo projeto. **Tirar da lista** não apaga nada do disco.
3. Cada arquivo `strata-<modelo>.json` dessas pastas vira um item da lista, com o projeto e a versão ao lado do nome, como `· PolyStrata poly.18`.
4. Se você configurou o modelo com `strata launch`, clique em **Importar do strata launch**. O launcher copia a configuração para a primeira pasta daquele projeto, sem chave de API, endereço nem porta, e não substitui um arquivo que já exista.

O launcher não baixa nem executa o instalador desses projetos. A quantização e a GPU vêm da configuração `strata-*.json`; o launcher define o endereço, a porta e a chave de API. Contexto, reserva de VRAM, KV e outros ajustes podem ser mudados no perfil, sem alterar esse arquivo (seção 10). Opções extras do servidor (GPU, fila, descarregar após ociosidade, VRAM mínima) aparecem no perfil quando a versão instalada as aceita (seção 10). As **Sessões simultâneas** do launcher valem só para o Strata; o PolyStrata usa o valor da própria configuração.

Com o disco frio, as primeiras respostas saem bem mais devagar, porque o modelo ainda está vindo do disco. A tela avisa que o motor está aquecendo, e a velocidade guardada na combinação só conta depois da terceira resposta.

Para descobrir modelos, use o cartão **Outros motores** na tela **Modelos**. Ele tem links para as listas do Strata, do PolyStrata e do vLLM e diz se a GPU detectada atende aos requisitos de cada um.

### Basalt e NInfer

Só rodam em GPU NVIDIA Blackwell (RTX 50 ou RTX PRO 6000), no Windows e no Linux x64. O launcher não baixa nem compila esses motores.

1. **Basalt:** descompacte o pacote do [projeto](https://github.com/jesdga95/basalt) e, em **01B · Outros motores**, clique em **Escolher pasta do Basalt** e selecione a pasta que contém `bin/basalt`. Exige driver R580 ou mais novo e as bibliotecas cuBLAS do CUDA 13.
2. **NInfer:** compile o [fork igorls](https://github.com/igorls/ninfer) e clique em **Escolher pasta do NInfer**. Pode exigir driver mais novo que o R580.
3. Coloque os arquivos `.basalt` e `.ninfer` nas pastas de modelos (seção 8). Eles aparecem na lista da tela **Llama**.

O perfil começa com 32.768 tokens de contexto e traz cache KV e decodificação especulativa de cada motor. Autotuning, CLI e benchmark ficam só no llama.cpp e no vLLM. No Basalt, **Reserva de VRAM** define quanto da placa fica livre: aumente para outro modelo caber ao lado.

### Teste de contexto cheio

Com o servidor principal ligado, abra **Teste de contexto cheio** na tela **Llama**, escolha 25%, 50% ou o contexto inteiro e clique em **Testar contexto**. O launcher esconde 3 códigos num texto longo e confere se o modelo devolve os 3. Mostra também a leitura do prompt, o tempo até o primeiro token e a geração.

## 8. Pastas e modelos

O aplicativo aceita **duas pastas de modelos** em **Configurações > 02 · Pastas**. Use **Alterar** para escolher outro disco, **Abrir** para ver a pasta e **Remover** para tirar a segunda. A busca entra nas subpastas.

| Motor | O que é reconhecido como modelo | Como aparece na lista |
| --- | --- | --- |
| llama.cpp | Arquivos `.gguf`; em modelos divididos, só o primeiro shard | Nome do arquivo |
| vLLM | Pastas com `config.json` e `.safetensors` | Nome da pasta `· vLLM` |
| Strata / PolyStrata | `strata-*.json` na pasta instalada do Strata | `model_name` `· Strata` ou `· PolyStrata` |

Para GGUF:

- Na tela **Modelos**, use **Explorar todos os GGUF**, **Buscar quantizados**, **Buscar MoE** ou **Buscar densos F16** para abrir o Hugging Face no navegador. Q4_K_M é um bom ponto de partida pelo equilíbrio entre memória e qualidade. Em processadores antigos sem AVX (de antes de 2011, em geral) e sem placa de vídeo, prefira **Q4_0**: num Core i3-540, foi quase duas vezes mais rápido.
- Confira a licença, os requisitos de memória e as instruções do autor antes de baixar.
- Se o modelo usa projetor multimodal, deixe um único `mmproj*.gguf` na mesma pasta; ele é associado automaticamente.
- Em **Configurações > 03**, o grupo **Imagens** tem o campo **Leitura de imagens**, salvo no perfil de cada modelo: **Ligada na GPU**, **Ligada na CPU** (não ocupa a placa, mas cada imagem demora mais) ou **Desligada** (libera a memória do leitor). Em automático, o Principal lê imagens e o Revisor não. Em modelos com áudio, a escolha vale também para o áudio. O Decisor não usa este campo. O argumento extra `--no-mmproj-offload` equivale a **Ligada na CPU**; com **Ligada na GPU**, o launcher avisa do conflito e não inicia.
- No Strata e no PolyStrata, o campo aparece quando a configuração do modelo já tem leitor de imagens. **Desligada** e, se o motor permitir, **Ligada na CPU** valem numa cópia da configuração; o arquivo do instalador não muda. O launcher não instala o leitor. A reserva de VRAM continua a mesma: reduza-a no perfil se quiser usar essa sobra.
- Mantenha juntos todos os shards de um modelo dividido.

GGUF descreve o formato, mas não garante compatibilidade com `b12359`; alguns modelos exigem uma versão mais nova do motor. O aplicativo não aceita pastas de modelos dentro da instalação nem dentro da pasta de dados interna.

As estimativas da tela **Modelos** usam RAM, CPU, GPU/VRAM detectável e espaço livre. São pontos de partida conservadores, não garantia. Para modelos MoE, considere o tamanho total dos pesos, não só os parâmetros ativos.

## 9. Tela Llama: conversar e iniciar o servidor

1. Escolha o modelo na lista **Modelo**. A linha abaixo mostra o tamanho, o caminho e o motor.
2. Escolha o **Endereço de acesso** e as **Sessões simultâneas** (1 a 8) em **Acesso e sessões**.
3. Use um dos botões:

- **Conversar aqui** (só GGUF): abre o `llama-cli` dentro da janela. Enter envia; Shift+Enter quebra a linha. O histórico não é salvo.
- **Abrir CLI no terminal** (só GGUF): abre o `llama-cli` em um terminal separado, com o modelo e os ajustes atuais. No Linux, é preciso ter um terminal gráfico instalado.
- **Iniciar servidor:** carrega o modelo e mostra o endpoint da API, sem abrir o navegador.
- **Abrir no navegador:** inicia, se preciso, e abre a interface do motor. Com o servidor ativo, só abre a página.
- **Parar servidor:** encerra o servidor, o compartilhamento e, no vLLM do Windows, o contêiner.

O servidor principal e a conversa não rodam juntos: pare um antes de iniciar o outro. O revisor e o decisor rodam ao lado deles, e o teste de desempenho só roda com tudo parado. Fechar a aba do navegador não para o servidor; fechar o launcher para.

O **Registro do motor**, abaixo dos botões, mostra a saída do motor e as mensagens do launcher. Ele é a primeira fonte para entender uma falha (veja o Guia de diagnóstico).

### Combinações: Principal, Decisor e Revisor de uma vez

A faixa **Combinações**, no topo da tela Llama, guarda o que funcionou: o Principal com o perfil do motor e, se escolhidos, o Decisor e o Revisor.

Enquanto nenhuma combinação foi salva, a faixa aberta mostra a configuração atual: os modelos escolhidos nos cartões (Principal, Decisor e Revisor) e os recursos desta máquina (GPU e VRAM, CPU e núcleos, RAM e sistema). Medições e uso começam a ser registrados depois de salvar.

- **Salvar atual…** pede nome e nota. Junto vão os recursos desta máquina (sistema, CPU, RAM, GPU e VRAM, motor e build) e o melhor resultado do último autotuning do Principal feito nesta sessão. As **Sessões simultâneas** do Principal vão com a combinação, aparecem ao lado do modelo e seguem na exportação; no PolyStrata, o número mostrado é o do JSON dele.
- **Aplicar** preenche os cartões. Se o perfil do modelo seria substituído, o launcher pergunta antes. Papel que não está na combinação fica desligado.
- **Iniciar tudo** sobe Principal, depois Decisor, depois Revisor, e para no primeiro que falhar. O Principal usa o **Endereço de acesso** escolhido no cartão dele e as sessões gravadas na combinação (nas salvas antes da v0.47.0, as do cartão; salve de novo para gravar o número). Se o endereço gravado estiver fora do ar (Tailscale desligado, por exemplo), ele inicia só neste computador, o launcher avisa e o endereço gravado continua o mesmo. O Decisor e o Revisor usam o endereço salvo na combinação.
- **Selos das funções:** cinza, parado; amarelo, **Carregando…**; verde, pronto para usar; vermelho, **Falhou** ou **Parado pelo vigia**. Passe o mouse no selo vermelho para ver o motivo. Ele volta ao normal no próximo início ou ao usar **Parar tudo**.
- **Parar tudo**, ao lado de **Iniciar tudo**, para Revisor, Decisor e Principal (locais ou remotas, por API ou CLI). Fica sempre visível e só habilita quando alguma função está ligada.
- **Anotar medição…** registra tok/s de geração e de prompt, contexto e uma nota (até 50 por combinação).
- **Velocidade em uso:** enquanto o Principal (llama.cpp) responde, o launcher lê os tok/s que o servidor escreve no registro e guarda na memória a maior velocidade de prompt e de geração por modelo (respostas com menos de 16 tokens ficam de fora). Ao **Salvar atual…**, elas entram na combinação como medição de teste, junto com o último autotuning. Fechar o launcher antes de salvar perde esses valores.
- **Exportar…** e **Importar…** levam combinações para outra máquina num arquivo `.json` (a exportação já vem marcada com a combinação selecionada; o nome sugerido fica em Documentos, com a máquina e a data). O arquivo não leva caminhos, chaves, endereços de rede nem o uso desta máquina; ao importar, o Decisor e o Revisor voltam a 127.0.0.1 (para usá-los pela rede, escolha o endereço nos cartões e salve a combinação de novo). Se uma das marcadas for inválida, as outras são exportadas e a mensagem diz o nome e o motivo da recusada; o modelo é achado pelo nome do arquivo. Na importação, arquivos citados (rascunho, LoRA) são trocados pelo caminho desta máquina já ao salvar, e uma combinação com o mesmo nome de outra já salva tem, na própria lista, a escolha **Salvar como cópia** (padrão) ou **Substituir**. Se faltar um modelo, a combinação mostra qual e não pode ser aplicada. Feita em CUDA e aplicada em Vulkan (ou noutra família), o dispositivo é limpo e o launcher avisa; com menos VRAM ou RAM que a origem, também avisa.

### Revisor: um segundo modelo

O card **Modelo revisor** roda um segundo GGUF que gera texto, para revisar o que o principal escreveu. Por padrão, ele escuta em `127.0.0.1` sem chave. Para compartilhar, selecione um endereço de LAN ou Tailscale em **Endereço de acesso** e use **Copiar chave** para obter a chave da API do Launcher. O revisor usa a primeira porta livre entre 8081 e 8089 e responde na API compatível com OpenAI como `modelo-revisor`.

1. Escolha o modelo, o dispositivo e o contexto (8192 por padrão). Em **Automático**, o launcher prefere a placa dedicada, depois a GPU integrada e, por último, a CPU, conforme a folga de memória.
2. Leia a linha de memória. **Cabe**: há folga. **No limite**: inicia, mas pode ficar lento. **Não cabe**: o botão fica desligado e o launcher recusa o início. **Sem medição**: avisa e deixa iniciar. **Medir de novo** refaz a conta depois que você fecha outros programas.
3. Clique em **Iniciar revisor**. **Copiar link da API** copia o endereço.

O revisor roda inteiro no dispositivo escolhido, a menos que você ligue o **Ajuste automático**. Com ele ligado, a linha de memória mostra a conta da divisão entre GPU e CPU que o llama.cpp faria, e não a do modelo inteiro na placa; se o llama.cpp não calcular a divisão, aparece **Sem medição** e o início continua liberado.

Em **Automático**, um modelo MoE que não cabe inteiro na placa NVIDIA vai para ela com os especialistas na CPU e um cache deles no que sobra da VRAM, em vez de rodar só na CPU ou com o plano do ajuste automático, que nos nossos testes foi mais lento e demorou mais para abrir. Se a conta de VRAM e RAM do cache não fechar, vale o ajuste automático. O launcher só usa o cache se **Especialistas na CPU** e **Cache de especialistas** estiverem vazios e o motor aceitar `--moe-cache-mib`. A linha de memória diz qual opção foi escolhida (modelo inteiro na GPU, ajuste automático ou cache, com o tamanho), e os campos continuam como você deixou.

Do perfil do modelo ele usa só batch, microbatch, cache KV, Flash Attention, threads, esforço e limite do raciocínio. **Esforço** e **Limite do raciocínio**, no card, gravam no perfil do modelo escolhido e valem também quando ele for o principal; mude com o revisor parado. No Vulkan, o microbatch fica em até 128, porque lotes maiores com o modelo inteiro na placa podem fazer o driver da AMD reiniciar.

**Argumentos extras**, no card, vale só para o revisor e fica vazio por padrão: os argumentos extras do perfil do modelo não passam para ele. O que muda a memória (LoRA, cache KV, modelo rascunho) entra na linha de memória; do rascunho, conta o tamanho do arquivo. O launcher recusa o que já tem campo próprio, como contexto, dispositivo e microbatch, e o que ele controla, como rede, porta e chave.

O revisor também aceita modelos do **Strata e do PolyStrata**. O contexto é o do card; reserva de VRAM, KV e threads vêm do perfil do modelo. Esses motores se ajustam à VRAM livre ao carregar, então a linha de memória mostra **Sem medição**: se o principal ocupa a placa toda, aumente antes a reserva de VRAM dele. O nome na API é o do próprio modelo, e não `modelo-revisor`.

O contexto do revisor vai até 1.048.576 tokens; o limite real é o do modelo e o da memória.

Se nenhuma camada couber numa placa NVIDIA com o ajuste automático ligado, a linha de memória diz se caberiam camadas com `--no-op-offload` nos argumentos extras. É uma sugestão para testar: o launcher não troca sozinho.

Quando dois ou mais modelos usam a CPU e a soma das threads passa dos núcleos, a tela avisa e sugere um número para cada um. Numa máquina de 8 núcleos com três modelos, baixar de 8 para 4 threads levou o principal de 3,6 para 13,4 tok/s.

**Sugerir trio** procura, entre os modelos já baixados, um principal que cabe inteiro na GPU, um revisor e um decisor que cabem juntos. A busca pode levar um minuto e prefere famílias de modelo diferentes e, fora da placa dedicada, um revisor de até 6 GB, que responde mais rápido. **Usar este trio** só preenche os campos: não inicia nem para nada.

Um decisor muito pequeno (arquivo de até 256 MiB, como o Julia-1) é sugerido só na CPU, porque responde rápido nela e deixa as GPUs livres. O decisor salvo continua tendo preferência: se ele for maior, o pequeno aparece na linha **Ou na CPU**, com o botão **Usar com o decisor na CPU**. Os muito pequenos acertam menos em casos vagos: teste com as suas perguntas antes de trocar.

Com outro modelo do launcher carregado, o principal, a conversa, a CLI e o decisor também passam pela checagem. Nesse caso o principal pode iniciar com menos camadas na GPU para caber ao lado dos outros; o perfil salvo não muda. Os inícios acontecem um de cada vez: o seguinte espera o anterior terminar de carregar, e **Parar** cancela um início que está na fila. A checagem é uma foto do momento: não conta programas abertos depois, nem modelos na CLI do terminal separado.

### Revezamento: Principal e Revisor na mesma conversa

Para quem tem pouca memória na placa: o card **Principal e Revisor, um de cada vez** abre uma conversa em que os dois modelos se revezam. O Principal responde, o Revisor confere e o Principal corrige. Se os dois não couberem juntos, o launcher descarrega um para carregar o outro, e cada modelo usa a placa inteira na sua vez.

1. Escolha o modelo do Principal e, no card **Modelo revisor**, o modelo e o contexto do Revisor. Não é preciso iniciar nenhum dos dois.
2. No card do revezamento, clique em **Abrir conversa em revezamento**. A página abre no navegador e acompanha a carga do Principal.
3. Faça a pergunta. Quando a resposta terminar, clique em **Passar para o Revisor**: ele lê a conversa, lista os problemas e termina com **VEREDITO: APROVADO** ou **VEREDITO: CORRIGIR**.
4. Clique em **Corrigir com o Principal** para ele voltar e escrever a resposta final.

Acima da caixa de mensagem ficam os controles:

- **Principal** e **Revisor:** mostram quem está na vez. Clique no outro para passar a vez sem pedir revisão; as próximas mensagens vão para ele.
- **Revisão automática:** com 1, 2 ou 3 voltas, cada resposta do Principal passa sozinha pelo Revisor e volta para correção. Para antes se o Revisor aprovar, e o Principal fica na vez no fim.
- **Parar** interrompe a resposta ou a troca em andamento. Se a troca parar depois de um modelo ter saído da placa, clique em quem deve voltar.

Cada resposta mostra a função e o nome do modelo que a escreveu.

**Tempo:** cada troca recarrega o modelo e relê a conversa. Vai de segundos, em modelos pequenos, a mais de um minuto em arquivos de 20 GB ou mais; com uma volta automática são pelo menos duas trocas. Quando os dois cabem com folga na placa, ninguém é descarregado e a troca é imediata. No Strata e no PolyStrata a conta de memória não existe, então é sempre um de cada vez, a menos que você já tenha iniciado os dois.

**Cuidados:**

- A conversa precisa caber no contexto de quem vai ler. Se não couber, a página avisa antes de trocar: use **Compactar** ou aumente o contexto do Revisor.
- Um modelo que não lê imagens recebe só o nome da imagem anexada. No llama.cpp, o Revisor só lê imagens com **Leitura de imagens** ligada no perfil dele.
- Se um modelo parar no meio (pelo vigia, por falta de memória, ou por falha), a conversa mostra o motivo. Feche outros programas e clique na função para carregá-la de novo.
- O Revisor também erra. Confira a correção quando o assunto for importante.
- Ao trocar, quem estiver usando o Principal ou o Revisor por outro programa perde a conexão.
- Um modelo por **API** ou **CLI** pode entrar no revezamento: inicie-o antes. Ele não ocupa a placa.
- As conversas ficam salvas no navegador de cada aparelho (porta 8420 em diante neste computador, 8240 em diante pela rede): uma conversa aberta no celular não aparece no computador. O modo conjunto precisa estar desligado.

#### Abrir o revezamento em outro aparelho

O acesso pela rede vem desligado e precisa ser liberado a cada vez que o revezamento é ligado.

1. Com a conversa em revezamento aberta, vá ao card dela no launcher, em **Abrir em outro aparelho**.
2. Escolha o endereço: o da rede local, para aparelhos na mesma rede, ou o do Tailscale, para aparelhos da sua conta em qualquer lugar.
3. Clique em **Liberar pela rede**. O endereço aparece no card.
4. No outro aparelho, abra o endereço e cole a chave de acesso (**Copiar chave**), ou use **Copiar link com acesso**, que entra sem pedir a chave.

No Windows, se o endereço não abrir, crie a regra em **Firewall do Windows**, na mesma tela.

- **Quem entra pode trocar o modelo carregado neste computador.** Libere só para quem você confia.
- A vez é uma só para todos: se alguém troca, as outras páginas acompanham em alguns segundos. Enquanto um modelo responde, ninguém consegue trocar.
- A conexão é HTTP, sem criptografia própria. Use em rede de confiança ou pelo Tailscale, que cifra o tráfego.
- O navegador e as pastas do modelo só funcionam pela rede se você liberar isso em Configurações.
- **Revogar links** derruba quem está conectado e invalida os links; quem tem a chave ainda entra. **Encerrar acesso pela rede** fecha o endereço e mantém a conversa neste computador.

**Desligar** encerra a página, inclusive pela rede, e deixa carregado o modelo que estava na vez. **Parar tudo**, nas Combinações, encerra também o revezamento.

**Revezamento ou modo conjunto?** O revezamento é uma conversa no navegador, com um modelo de cada vez, em que você acompanha cada etapa. O modo conjunto dá um endereço para outros programas e exige os modelos carregados ao mesmo tempo.

### Modo conjunto: um endereço para as três funções

O card **Decisor, Principal e Revisor juntos** liga um quarto servidor, sem modelo, que dá a clientes como OpenCode e Aider um endereço só. Cada pedido passa pelas funções já iniciadas e volta como uma resposta única, conferida quando preciso. O modelo publicado é `conjunto`, na primeira porta livre entre 8200 e 8209. O Principal e as funções marcadas precisam estar rodando; se faltar alguma, a mensagem diz qual iniciar (a faixa **Combinações** tem **Iniciar tudo**).

As duas caixas definem a combinação (pelo menos uma marcada; ligado, ficam travadas):

- **Decisor + Principal + Revisor:** o Decisor decide se o pedido precisa de conferência (confiança de 50% ou mais). O Principal responde e o Revisor confere só quando o Decisor pediu.
- **Principal + Revisor:** o Principal responde e o Revisor confere sempre.
- **Principal + Decisor (juiz):** o Principal responde e o Decisor julga a resposta; aprova com confiança de 80% ou mais.

Se a conferência reprova, o Principal **refaz uma vez**, com a observação do Revisor (ou um aviso genérico, no caso do juiz). A versão refeita vai ao cliente sem nova conferência, e o cliente nunca recebe o rascunho reprovado. Resposta com chamadas de ferramenta (`tool_calls`, como no OpenCode) passa direto, sem conferência. Cliente com `stream: true` num pedido conferido recebe a resposta final de uma vez, em formato de stream.

Se uma etapa falha: o Decisor, a conferência segue mesmo assim; o Revisor ou o juiz, o rascunho do Principal é devolvido; o Principal (inclusive na refação), erro 502. A resposta traz o campo `x_conjunto` (`conferir`, `confianca`, `conferido`, `refeito` e, se houve falha, `aviso`), e o card conta os últimos pedidos: conferido, direto e refeito. Cancelar o pedido no Monitor, ou o cliente fechar a conexão, cancela as chamadas às funções. Com a fila cheia (32 pedidos), o conjunto responde 429.

**Rede e chave:** o conjunto escuta no endereço do Principal, o **Endereço de acesso**, e exige sempre a chave do launcher (**Copiar chave**), em qualquer escopo. Fora de Local, a regra de firewall inclui a porta do conjunto. Pedidos com cabeçalho `Origin` (de navegador) são recusados. **Copiar link da API** e a seção de conectar aplicativo (OpenCode, Aider, Genérico etc.) trazem o endereço; os comandos pedem a chave na hora e a configuração traz o marcador `SUBSTITUA_PELA_CHAVE_DA_API`, para trocar pela chave de **Copiar chave**. O Codex não aparece ali: o conjunto só atende `/v1/chat/completions`. Fora de Local, o card lembra de criar a regra no card **Firewall do Windows**. Cada pedido deixa uma linha no **Registro do motor** (e mais uma por aviso ou erro). Parar o Principal, ou o Revisor ou o Decisor em uso, desliga o conjunto com um aviso.

**Terminal integrado:** o seletor **Conversar com** escolhe **Principal** ou **Conjunto**. Com o servidor do Principal rodando, **Principal** conversa pela API; parado, usa o `llama-cli` como antes. **Conjunto** conversa pela API do modo conjunto e mostra a etapa: `[Decisor: conferir (NN%)]` ou `[Decisor: direto (NN%)]`, `[Principal respondendo]`, `[Revisor conferindo]` ou `[Juiz conferindo]` e `[refazendo]`. Com o conjunto desligado, aparece “Ligue o modo conjunto primeiro.”. O histórico fica só na memória da janela.

**Pergunta do Decisor e do juiz:** os dois recebem a pergunta em inglês, com as duas opções descritas, porque os modelos de decisão de 4B (como lev e Kev-4B) só entendem inglês. O juiz só pega erros de fato simples; para contas, código e saúde o indicado é o Revisor (Principal + Revisor ou os três).

### Origem de cada função (Local, API ou CLI)

Cada card de função (Principal, Revisor e Decisor) tem o seletor **Origem**: **Local** (o modelo roda nesta máquina, como sempre), **API** (um modelo de nuvem, cobrado pelo provedor) e **CLI** (um programa de linha de comando que você já assina: Claude Code, Codex ou OpenCode; o Antigravity aparece, mas ainda não é suportado). Os campos que só valem para o modelo local (pasta e arquivo do modelo, motor, dispositivo, contexto, perfil) ficam ocultos nas origens remotas (API ou CLI). O **Endereço de acesso** vale para as três.

**Origem API.** O card mostra **Provedor**, **Modelo** com **Buscar modelos**, o estado da chave e o aviso de que o uso é cobrado pelo provedor.

- **Provedores:** OpenRouter, OpenAI, Gemini, Anthropic, OpenCode Zen, Fireworks, Groq e ZenMux, fixos no aplicativo (nenhum endereço é digitado). Variáveis de ambiente: `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENCODE_API_KEY`, `FIREWORKS_API_KEY`, `GROQ_API_KEY` e `ZENMUX_API_KEY`.
- **Chave:** **Salvar chave** (ou **Trocar chave**) guarda a chave no arquivo `api-keys.json`, na pasta de dados do aplicativo, cifrada pelo sistema (DPAPI no Windows). Há duas áreas separadas: uma para Principal e Revisor e outra para o Decisor. **Remover** apaga a chave salva. A ordem de uso é chave salva, depois a variável de ambiente do provedor, depois erro. Sem cifragem do sistema, a chave vale só durante a sessão. O estado aparece no card: `Chave salva neste computador`, `Chave desta sessão (não foi possível cifrar no disco)`, `Chave da variável <VAR>` ou `Sem chave`. A chave nunca volta para a tela nem entra nos registros.
- **Decisor:** só o OpenRouter. O launcher lista apenas modelos com saída de decisão e atende `/v1/systemone` pela Decisions API; respostas incompletas viram erro.

**Origem CLI.** Usa o login da sua assinatura no programa escolhido: nenhuma chave de API é pedida, e as chaves de API (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CODEX_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`) e as variáveis que desviam a cobrança (`ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX`, `OPENAI_BASE_URL`) são retiradas do ambiente do programa, para que ele nunca cobre por token. O card mostra **Programa** (Claude Code, Codex, OpenCode ou Antigravity; um programa que não está instalado aparece como "(não encontrado)" e o Antigravity como "(não suportado nesta versão)", desabilitado) e **Modelo** (texto livre, com **Buscar modelos**; vazio significa o modelo padrão do programa; no OpenCode o modelo é obrigatório e vem no formato `provedor/modelo`). O card avisa: `Usa o login da sua assinatura nesse programa. Sem ferramentas: só texto.` (no Principal, mais ` Para o OpenCode com ferramentas, use a origem API.`).

- **Como roda:** cada pedido executa o programa uma vez, numa pasta temporária, com as ferramentas desligadas (sem arquivos, sem comandos e sem MCP) no Claude Code, no Codex e no OpenCode. Histórico: o Claude Code (`--no-session-persistence`) e o Codex (`--ephemeral`) não guardam nada; o OpenCode grava a sessão e o launcher a apaga ao fim de cada pedido (`opencode session delete`). Ao iniciar, o launcher confere se a versão instalada permite desligar as ferramentas; se não permitir, a função não inicia e mostra o texto de isolamento (veja o guia de diagnóstico).
- **Só texto:** pedidos com ferramentas ou imagens são recusados com texto fixo. O **Principal** por CLI serve a clientes de conversa (terminal integrado, Aider, Modo conjunto, DepTriagem); para o OpenCode com ferramentas, use o Principal por API. O **Revisor** trabalha com texto. O **Decisor** responde perguntas de escolha e de sim/não no formato do Jev, no máximo 10 por pedido.
- **Fila e prazo:** 2 pedidos ao mesmo tempo por função e 32 esperando; o prazo de 10 minutos conta a fila.
- **Texto chegando:** no Claude Code, no OpenCode e no Antigravity o texto chega em partes; o Codex entrega tudo no fim.
- **Tokens:** o Monitor mostra os tokens só quando o programa informa.
- **Antigravity:** não é suportado nesta versão: não foi possível confirmar que as ferramentas ficam desligadas, então o launcher recusa iniciar e aplicar combinações com ele. O suporte volta numa versão 0.31.x. (Quando voltar, um pedido trivial gasta cerca de 25 mil tokens de entrada da cota da assinatura.)
- **Cartão Modelos de nuvem (removido na 0.31.0):** a ponte do opencode na porta 8180 saiu. O uso equivalente é **Origem: CLI** com o programa **OpenCode** na função. Um `settings.json` antigo com a ponte abre normalmente; a configuração é ignorada. O firewall não mudou.

**Para as duas origens remotas:**

- **Clientes:** a porta e o nome do modelo não mudam (`modelo-local`, `modelo-revisor` e `decisor`). Fora do escopo Local, o repasse exige a chave do launcher (**Copiar chave**); páginas de navegador são recusadas (403) em qualquer escopo. Cada pedido tem prazo de 10 minutos, e fechar a conexão do cliente cancela o pedido.
- **Não existe nas origens remotas:** interface de navegador, CLI no terminal, perfis, teste de desempenho e as rotas `/props` e `/slots`.
- **Trocar a origem** exige a função parada. No **Monitor**, a tabela **Funções de nuvem** lista os pedidos em curso (de API e de CLI), cada um com **Cancelar pedido**; sob a tabela, **Último pedido: N+M tokens** mostra o uso do último pedido concluído, quando o provedor ou o programa informa. A ação **Firewall do Windows** também cria regras para as funções remotas fora do escopo Local (programa do launcher e porta da função).
- **Combinações** guardam a origem de cada função (provedor e modelo, ou programa e modelo; nunca a chave); combinações antigas carregam como Local.

### O que cada motor oferece

| Recurso | llama.cpp | vLLM | Strata / PolyStrata |
| --- | --- | --- | --- |
| Conversa integrada e CLI | Sim | Não | Não |
| Sugestão inicial | Sim | Sim | Não |
| Autotuning | `llama-bench` e `llama-server` curto | Opcional; recarrega o modelo a cada tentativa | Não |
| Abrir no navegador | Interface web do `llama-server`, com as ferramentas do launcher | Página de conversa do launcher, sem ferramentas | Página de conversa do launcher, com as ferramentas |
| Ajustes do perfil | Os do llama.cpp | Os do vLLM | Sessões (só Strata) e opções que o `server.py` instalado aceitar |
| Espera máxima pela carga | 5 minutos | 30 minutos | 30 minutos |
| ID do modelo na API | `modelo-local` | `modelo-local` | `model_name` da configuração |

### Página de conversa e ferramentas do modelo

Strata, PolyStrata e vLLM não têm interface própria de conversa. Para eles, **Abrir no navegador** abre a página de conversa do launcher. O llama.cpp continua com a interface dele, menos no **Revezamento**, que usa a página do launcher com qualquer motor.

Na página de conversa:

- **Cabeçalho:** mostra o modelo que o motor está rodando. Se ele foi trocado fora do launcher, aparece também com qual modelo o launcher iniciou (`<rodando> · iniciado como <iniciado>`).
- **Conversas:** ficam salvas no navegador. A página abre sempre no mesmo endereço local (porta 8300 em diante no llama.cpp, 8340 no Strata, 8380 no vLLM e 8420 no revezamento; pela rede, o revezamento usa a 8240), então as conversas continuam lá depois de reiniciar o servidor ou o launcher.
- **Anexar:** textos, código, PDF e, quando o modelo aceita, imagens.
- **Compactar** pede ao modelo um resumo da conversa. Dali em diante ele recebe o resumo e a última troca, e sobra contexto. **Limpar contexto** faz o modelo esquecer o que veio antes, sem resumo. Nos dois casos, a conversa inteira continua na tela, com uma linha no ponto da mudança; **Desfazer** devolve ao modelo o que estava acima. O resumo pode perder detalhes: confira em **Ver o resumo**.
- **Exportar** salva a conversa em Markdown. **Ajustes** guarda temperatura, limite de resposta e perfis de instrução. Com **Máximo de tokens na resposta** vazio, a resposta pode usar o que sobrar do contexto. O launcher informa o limite ao modelo e pede que ele divida em partes o que não couber numa resposta; para receber a parte seguinte, peça para continuar. Alguns modelos não seguem esse pedido: se a resposta for cortada mesmo assim, use **Continuar**, embaixo dela.
- **Monitor do Strata** (ou **API do vLLM**) abre a tela do próprio motor dentro da página, sem a lista de modelos.

#### Web, Navegador e Pastas

Os três botões abaixo da caixa de mensagem só aparecem depois de liberados em **Configurações**. Cada conversa liga ou desliga cada um.

- **Web** (**09 · Pesquisa na web**): o modelo busca e lê páginas antes de responder. A fonte pode ser DuckDuckGo (sem chave), Brave Search (com chave) ou um servidor SearXNG seu. Sem chave, o DuckDuckGo costuma dar só respostas rápidas: cotações, preços e notícias podem vir vazios. A Brave dá um crédito grátis por mês, cobra o que passar dele e pede cartão de crédito; confira os valores no site dela. Quem acessa a internet é o launcher, só em endereços públicos.
- **Navegador** (**10 · Navegador do modelo**): o modelo abre sites numa janela do launcher, lê, clica e digita enquanto você acompanha. A janela tem perfil próprio, sem suas contas, e esquece tudo ao fechar o launcher. **Parar** interrompe o modelo na hora.
- **Pastas** (**11 · Pastas do modelo**): o modelo lista, lê e busca arquivos de texto nas pastas escolhidas (até 20). Nas pastas com gravação, ele também cria pastas e grava arquivos; ao substituir um arquivo, a versão anterior vai para a Lixeira. Ele nunca apaga nem move nada e não sai das pastas escolhidas. A página mostra só o nome de cada pasta, não o caminho completo.

O **modo** vale para o Navegador e para as Pastas:

- **Aprovar:** antes de uma ação final (enviar, comprar, gravar um arquivo), a página mostra o que vai acontecer e espera você aprovar.
- **Automático:** o modelo age sem perguntar.

**Pasta de trabalho:** com as Pastas ligadas, o seletor ao lado do modo escolhe uma pasta de trabalho para a conversa. Caminhos sem o nome de uma pasta liberada passam a valer dentro dela: `notas.md` vira `Projeto/notas.md`. A escolha fica salva em cada conversa. A pasta de trabalho padrão, usada nas conversas novas e na interface do llama.cpp, fica em **11 · Pastas do modelo**.

**Pela rede:** por padrão, só a página aberta neste computador usa o Navegador e as Pastas. A opção **Também pela página aberta pela rede** de cada cartão estende o uso a quem tiver o link da rede ou do Tailscale.

No vLLM os três botões aparecem desligados. O vLLM só aceita ferramentas com um ajuste próprio para cada família de modelo.

#### Ferramentas do launcher na interface do llama.cpp

Com o llama.cpp, Web, Navegador e Pastas chegam à interface do próprio llama.cpp como ferramentas, por um servidor MCP do launcher. Não é preciso configurar nada:

1. Libere as ferramentas em **Configurações** (cartões 09, 10 e 11).
2. Inicie o servidor e clique em **Abrir no navegador**.
3. Na interface do llama.cpp, o menu **+ > Tools** mostra o grupo **Launcher**. A interface pede permissão a cada uso (**Allow once**).

Diferenças em relação à página do launcher:

- Na interface do llama.cpp, **gravações no modo Aprovar são recusadas**, porque ela não aceita o pedido de aprovação do launcher. Para gravar por ela, use o modo **Automático** em **11 · Pastas do modelo**, ou use a página do launcher.
- A pasta de trabalho é a padrão de **11 · Pastas do modelo**.
- Pela interface aberta no launcher, os modelos não são apagados, baixados, carregados nem descarregados. Faça isso pelo launcher.

**Conversas antigas da interface do llama.cpp:** até a versão 0.41, a interface abria no endereço do llama-server (`http://127.0.0.1:8080`). Como o navegador guarda as conversas por endereço, as antigas continuam lá. Enquanto o servidor estiver rodando, abra esse endereço direto no navegador e exporte as conversas que quiser manter.

## 10. Perfis por modelo

Cada modelo tem um perfil por tipo de motor (Vulkan, CUDA, CPU…), salvo pelo caminho do arquivo ou da pasta. Os ajustes ficam em **Configurações > 03 · Perfil do modelo**, com os seletores **Modelo** e **Motor**, e são gravados quando você clica em **Salvar perfil e motor**. A tela **Llama** mostra qual perfil vai valer.

**Motor de cada modelo:** salvar guarda também o motor llama.cpp escolhido, que aparece na lista como **motor do modelo**. Ao escolher esse modelo, o launcher passa o principal para esse motor. Duas builds do mesmo tipo (dois Vulkan, por exemplo) dividem os mesmos ajustes; o motor salvo diz qual das duas usar. Com o servidor, a conversa ou um papel que segue o principal em execução, o motor não muda na hora: o launcher avisa e usa o motor salvo no próximo início do modelo. Você ainda pode trocar o motor na tela Llama para um teste: a troca não altera o que foi salvo.

### Como o painel funciona

- **Só aparecem os parâmetros do motor do modelo escolhido.** Um GGUF mostra os do llama.cpp; uma pasta Hugging Face, os do vLLM; uma configuração `strata-*.json`, os do Strata.
- **O que o modelo ou o hardware não suporta fica recolhido** em **Não se aplicam a este modelo (N)**, cada um com o motivo. Exemplos: "Modelo denso: não tem especialistas MoE", "Só com 2 ou mais GPUs", "O modelo não usa atenção com janela deslizante (SWA)".
- **Cada campo tem a caixa Auto.** Marcada, o launcher não passa a opção e o motor decide. Abaixo do campo aparece o valor automático quando dá para saber, com a origem: `Automático: 25 · ajuste automático (fit)`.
- As etiquetas no topo resumem o que o launcher leu do modelo: arquitetura, camadas, contexto de treino e tipo (denso, MoE, SWA, híbrido/recorrente, MTP).

O launcher descobre o que o modelo suporta sem carregar os pesos: lê o cabeçalho do GGUF (especialistas, camadas MTP/NextN, janela deslizante, camadas recorrentes), o `config.json` da pasta Hugging Face (especialistas, MTP, quantização, contexto máximo, cabeças de atenção) e as GPUs (`llama-server --list-devices` no llama.cpp, `nvidia-smi` no vLLM e no Strata).

### llama.cpp (GGUF)

| Grupo | Campo | Argumento | Aparece quando |
| --- | --- | --- | --- |
| GPU e memória | Camadas na GPU | `-ngl` | Há GPU. Valor: número, ou `all`. |
| | Contexto | `-c` | Sempre. Em Auto, o `-fit` escolhe o maior que cabe. |
| | Contexto mínimo do ajuste automático | `-fitc` | Contexto em Auto. |
| | Margem livre por GPU (MiB) | `-fitt` | Há GPU. |
| | Dispositivo | `-dev` | Há GPU. Nomes do `--list-devices` (ex.: `CUDA0`, `Vulkan1`); vários separados por vírgula; `none` = só CPU. |
| | Divisão entre GPUs / Proporção por GPU | `-sm` / `-ts` | 2 ou mais GPUs. |
| | Cache KV fora da GPU | `-nkvo` | Há GPU. |
| | Modo de carga | `-lm` | Sempre: `auto`, `none`, `mmap`, `mlock`, `mmap+mlock`, `dio`. |
| Especialistas MoE | Camadas de especialistas na CPU | `-ncmoe` | Modelo MoE. |
| Especialistas MoE | Todos os especialistas na CPU | `-cmoe` | Modelo MoE. Desliga o `-fit`. |
| | Cache de especialistas na GPU (MiB) | `--moe-cache-mib` | Modelo MoE com GPU. |
| | Fração das faltas do cache feita na CPU | `--moe-cache-cpu-share` | Cache de especialistas maior que 0. Auto: 0,95 com os especialistas em mmap (modo de carga padrão), 0 quando fixados (`-lm none`, `mlock`, `dio`). |
| Modelo denso | Camadas com FFN na CPU | `-ncffn` | Modelo sem especialistas, com GPU. |
| CPU e lotes | Threads de geração / de prompt | `-t` / `-tb` | Sempre. |
| | Batch / Microbatch | `-b` / `-ub` | Sempre. O microbatch não pode passar do batch. |
| Cache KV e atenção | Cache K / V | `-ctk` / `-ctv` | Sempre. Cache V quantizado exige Flash Attention. |
| | Flash Attention | `-fa` | Sempre. |
| | Cache SWA completo | `--swa-full` | Modelo com janela deslizante. |
| | Checkpoints de contexto por sessão | `-ctxcp` | Modelo SWA, híbrido ou recorrente. |
| | Reuso de cache por deslocamento | `--cache-reuse` | Só no servidor. |
| | Cache KV unificado entre sessões | `-kvu` | Servidor com 2 ou mais sessões simultâneas. |
| Raciocínio | Esforço | `--reasoning-effort` / `--reasoning off` | O template do modelo tem ajuste e o motor aceita a opção. Lista só o que o template aceita: em alguns modelos, só **Desligado**; em outros, só os níveis. Vale para o servidor, a conversa e o revisor. Um pedido do cliente pode mudar, e a mesma opção nos argumentos extras vale mais no servidor principal. |
| | Limite do raciocínio | `--reasoning-budget` | O motor aceita um limite em tokens. Vazio: sem limite. Ao chegar nele, o motor encerra o raciocínio e o modelo responde; `0` encerra logo no início. Vale para o servidor, a conversa e o revisor. |
| Decodificação especulativa | Tipo | `--spec-type` | Sempre: `none`, `ngram-mod`, `ngram-simple`, `ngram-map-k`; `draft-mtp` só se o GGUF tiver camadas MTP; `draft-simple`/`draft-eagle3` com um modelo rascunho; `draft-dflash`/`draft-dflash2` com o rascunho DFlash feito para o modelo. Só aparecem os tipos que o motor instalado aceita. |
| | Modelo rascunho | `-md` | Tipos `draft-simple`, `draft-eagle3`, `draft-dflash`, `draft-dflash2` e `draft-mtp` com cabeça MTP separada. Lista os GGUF menores das pastas. |
| | Tokens por rascunho | `--spec-draft-n-max` | Tipos `draft-*`. |
| | Argumentos extras do llama-server | (extra) | Grupo Avançado. Separados por espaço, no fim do comando. Rede, porta, chave, modelo, sessões, ferramentas e CORS ficam com o launcher. |
| | Variáveis de ambiente | (env) | `NOME=valor` separados por `;`, só com prefixo `GGML_`, `LLAMA_`, `AVALON_`, `TANDEM_`, `CUDA_`, `HIP_`, `HSA_` ou `ROCR_`. Valem para servidor, conversa, fit e autotuning. |

O launcher sempre passa `-fit on`: com campos em Auto, o llama.cpp ajusta camadas, contexto e especialistas na CPU à memória livre. **Sessões simultâneas** (`--parallel`) dividem o contexto: com contexto 8192 e 2 sessões, cada cliente tem 4096 tokens.

### vLLM (pasta Hugging Face)

| Campo | Argumento | Aparece quando |
| --- | --- | --- |
| Contexto | `--max-model-len` | Sempre. Em Auto, vale o `max_position_embeddings` do modelo. |
| Uso de memória da GPU | `--gpu-memory-utilization` | Só quando informado (0,05 a 0,99). Vazio usa a memória livre após o aquecimento; no vLLM 0.34 qualquer valor desliga o cache KV extensível. |
| Tipo do cache KV | `--kv-cache-dtype` | Sempre: `auto`, `float16`, `bfloat16`, `fp8`, `fp8_e4m3`, `fp8_e5m2`. fp8 depende da GPU. |
| Pesos na RAM / Cache KV na RAM (GiB) | `--cpu-offload-gb` / `--kv-offloading-size` | Sempre. |
| Tokens por lote | `--max-num-batched-tokens` | Sempre. |
| Cache de prefixo | `--enable-prefix-caching` / `--no-enable-prefix-caching` | Sempre. |
| Sem CUDA graphs | `--enforce-eager` | Sempre. |
| Precisão | `--dtype` | Só em modelo sem quantização. |
| GPUs (paralelismo de tensor) | `--tensor-parallel-size` | 2 ou mais GPUs NVIDIA; o número precisa dividir as cabeças de atenção. |
| Paralelismo de especialistas | `--enable-expert-parallel` | Modelo MoE com paralelismo de tensor maior que 1. |
| Decodificação especulativa | `--speculative-config` | `ngram` sempre; `mtp` quando o `config.json` indica camadas MTP. O launcher monta o JSON. |

### Strata e PolyStrata

A quantização e o modelo vêm da configuração `strata-*.json`. Estes ajustes ficam no perfil do launcher, que inicia o motor com uma cópia da configuração; o arquivo original não muda:

- **Versão do motor:** qual das versões instaladas roda este modelo.
- **Contexto máximo**, **Reserva de VRAM**, **Formato do cache KV**, **Threads da CPU** e **Tokens por passada**. No Strata original, só muda a opção que a configuração já usa.
- **Limite do raciocínio:** quantos tokens o modelo pode gastar pensando.
- **Variáveis de ambiente:** `NOME=valor`, separadas por `;`, com prefixo `STRATA_`, `CUDA_`, `HIP_`, `HSA_`, `ROCR_` ou `OMP_`. Exemplo: `STRATA_POLY_MIRROR=0`, que ajuda quando o modelo é quase do tamanho da RAM.

Os campos **GPU(s)** `--gpu`, **Fila máxima** `--max-queue`, **Descarregar após ociosidade** `--idle-unload` e **VRAM livre mínima** `--min-free-vram-mib` só ficam ativos se o `serve/server.py` instalado aceitar a opção.

Uma combinação exportada leva esses ajustes, a versão do motor e o nome do GGUF, sem caminhos. Em outra máquina, ela encontra a configuração pelo nome ou pelo mesmo GGUF.

### Sugestão, valores automáticos e autotuning

- **Aplicar sugestão inicial** preenche os campos pela RAM, CPU, GPU/VRAM e pelos dados do modelo. No GGUF, liga `draft-mtp` quando o modelo tem camadas MTP. No vLLM, calcula contexto, uso de memória e paralelismo de tensor pelo `config.json` e pela VRAM, e pergunta se você quer rodar o autotuning. Não existe no Strata.
- **Calcular valores automáticos** (só GGUF) roda o `llama-fit-params`, que vem no pacote oficial, e mostra nos campos em Auto o que o `-fit` escolheria: camadas na GPU, contexto, proporção por GPU e quantas camadas de especialistas ficariam na CPU. Roda sozinho ao abrir o perfil de um GGUF e leva alguns segundos.
- **Otimizar automaticamente** só roda com o servidor, a conversa, o revisor e o decisor parados. Ele procura os valores mais rápidos dentro do **Tempo** escolhido (5, 10, 20 ou 30 minutos) e da **Prioridade**: **Geração** (padrão; tokens/s de geração), **Prompt longo** (tokens/s de prompt) ou **Equilíbrio**. **Cancelar** para o teste e aplica o melhor até ali. O resultado vai para os campos, mas o perfil só é salvo quando você clicar em **Salvar**. **Medições do autotuning** mostra cada tentativa, inclusive as que falharam e o motivo. Com um rascunho `draft-*`, ele testa de 2 a 4 tokens e, se 4 for o melhor, 5 e 7; com DFlash, 3, 5 e 7. O DFlash só é medido se já estiver escolhido no perfil, com o modelo rascunho.
  - **llama.cpp:** primeiro o `llama-fit-params` define o teto de memória. Depois o `llama-bench` testa, um de cada vez, especialistas na CPU (MoE), Flash Attention, cache K/V (`f16`, `q8_0`, `q4_0`), microbatch, threads (quando a CPU trabalha) e divisão entre GPUs. Se sobrar tempo, um `llama-server` curto mede o que o `llama-bench` não mede: decodificação especulativa (com a taxa de aceitação do rascunho) e threads de prompt. Em modelos MoE com especialistas na CPU, mede em seguida o cache de especialistas como o `moe-cache-tune.py` do llama.cpp: sem cache, dois tamanhos × frações de CPU 0, 0,5 e 0,95 (1024 tokens gerados em cada, para o cache encher) e, com o tamanho vencedor, o modo de carga `dio`. Fica a menor fração a até 5% da mais rápida, porque um cache pequeno com fração 0 pode ser mais lento que nenhum cache e a melhor fração depende da máquina. O que não cabe na memória ou não é suportado (cache V quantizado sem Flash Attention, por exemplo) sai da lista. Um valor só troca o atual com ganho de pelo menos 2%.
  - **vLLM:** cada tentativa sobe o servidor de novo (no Windows, um contêiner) e recarrega o modelo, então leva vários minutos por tentativa: prefira 20 ou 30 minutos. Testa uso de memória da GPU, tipo do cache KV, tokens por lote e decodificação especulativa.
  - **Strata/PolyStrata:** não há autotuning.

Depois que o servidor sobe, a linha **Em uso**, abaixo do endpoint, mostra os valores reais: contexto, camadas na GPU e sessões no llama.cpp (lidos do `/props` e do registro); tamanho do cache KV e concorrência máxima no vLLM.

### Perfis salvos antes da versão 0.9.0

Perfis antigos continuam funcionando com os mesmos valores. Na primeira abertura da 0.9.0 eles ganham `version: 2`; `-ngl auto` e `-fa auto` passam a aparecer como Auto, que tem o mesmo efeito. Os campos novos começam em Auto.

### Análise pelo modelo

Na tela **Modelos**, **Copiar prompt** copia um pedido de análise do hardware e dos ajustes; **Analisar com modelo selecionado** envia esse pedido pela conversa integrada. A resposta é só uma recomendação e não altera nada sozinha.

## 11. Acesso pela rede e compartilhamento

Em **Acesso e sessões**, o **Endereço de acesso** lista:

- **Somente este computador (127.0.0.1):** sem chave; só programas desta máquina acessam.
- **Rede interna:** endereços privados (`10.x`, `172.16–31.x`, `192.168.x`). Exige a chave da API.
- **Tailscale:** endereços `100.64.0.0/10` da sua tailnet. Exige a chave e é a opção preferida, porque o tráfego é cifrado.

Na rede, use **Mostrar chave**, **Copiar chave** ou **Nova chave** (pare o servidor antes de gerar outra). Com o servidor ativo, o painel de conexão tem três blocos:

- **Conversar no navegador:** o endereço neste computador e o endereço pela rede (porta 8181 em diante). Em outro computador, abra o endereço da rede e cole a chave de acesso, ou use **Copiar link com acesso**, que entra sem pedir a chave.
- **Usar em programas (API):** endereço OpenAI, endereço Anthropic (llama.cpp e Strata/PolyStrata), modelo e chave, cada um com o seu **Copiar**. Escolha o aplicativo para copiar a configuração ou o comando dele. **Copiar teste** dá um comando para conferir a conexão no outro computador.
- **Emprestar acesso temporário:** **Copiar configuração**, **Bash** ou **PowerShell com acesso** levam uma credencial temporária. **Revogar acesso compartilhado** invalida o que foi compartilhado e derruba as conexões abertas. Quem tem a chave de acesso ainda consegue entrar. Parar o servidor ou fechar o launcher também encerra o compartilhamento.

O resultado de cada botão aparece no próprio bloco: o que foi copiado ou por que não deu certo.

A porta da API (8080) não é a da conversa: no Strata/PolyStrata ela abre o monitor do motor. Não troque o modelo por esse monitor, porque o launcher não fica sabendo.

Quem recebe um link ou comando com acesso pode usar o modelo, mas não acessa os arquivos do seu computador, a menos que as **Pastas do modelo** estejam liberadas também pela rede (seção 9). No Windows, a seção **Firewall do Windows** cria a regra de entrada para a porta ativa. A regra continua depois que o servidor para; remova-a em **Configurações > 08 · Firewall do Windows**. Detalhes de portas, chaves, clientes e firewall estão no **Guia de integração**.

### API de controle local

Em **Configurações > 07 · API de controle**, a caixa **Ativar a API de controle local** deixa outro programa deste computador (como o DepTriagem, antigo DevTools) listar os modelos, iniciar e parar o servidor principal, o revisor e o decisor e fechar o launcher, por `http://127.0.0.1:8787`. Os pedidos precisam do token de controle: copie-o com **Copiar token** ou defina a variável `DEPTRIAGEM_LAUNCHER_TOKEN` (o nome antigo, `DEVTOOLS_LAUNCHER_TOKEN`, ainda é aceito). Os serviços iniciados assim escutam só em `127.0.0.1` e usam o perfil salvo, a menos que o pedido traga outro dispositivo, contexto ou divisão de memória. O contrato completo está na seção 11 do **Guia de integração**.

### Monitor e vigia

A tela **Monitor** mostra memória e CPU, cada processo com a RAM e a VRAM que ocupa, os pedidos em andamento com os tokens por segundo, os clientes conectados, as funções de nuvem e o modo conjunto. Dela dá para cancelar pedidos, derrubar conexões e encerrar um servidor.

O **vigia** (**Configurações > 12 · Vigia**) vem ligado. Enquanto há modelo local no ar, ele confere a cada poucos segundos a RAM, a VRAM, a temperatura da placa e o driver de vídeo. No limite, para primeiro o Revisor, depois o Decisor e, se continuar crítico, o Principal. A função parada por ele fica com o selo **Parado pelo vigia**. Os limites podem ser mudados no mesmo cartão; 0 desliga aquela checagem.

### Memória fragmentada (Linux)

Depois de horas ligado, o Linux pode ficar com a memória livre picada em pedaços pequenos. Numa máquina medida, o mesmo modelo caiu de 74 para 66 tok/s e voltou a 78 depois de reorganizar a memória. É um caso só: em outras máquinas e modelos o efeito pode ser menor ou nenhum.

- **Aviso:** a tela **Llama** avisa quando menos de 50% da memória livre está em blocos grandes (2 MB ou mais). O aviso não impede de iniciar o modelo. Ele não aparece quando quase toda a memória disponível está em cache de arquivos, porque aí o número diz pouco. O limite de 50% é provisório.
- **Monitor:** o cartão **Memória e CPU** mostra esse número e o botão **Reorganizar memória**.
- **Reorganizar memória:** pare os modelos antes. O sistema pede a senha de administrador na janela dele; o launcher não vê a senha. O primeiro passo mantém o cache de arquivos. Se a memória continuar fragmentada, aparece **Limpar o cache e reorganizar**, que foi o testado na medida acima, mas deixa a próxima carga de modelo mais demorada, principalmente em HD.
- **Sem a janela de senha** (comum em acesso remoto), use **Copiar comando** e cole no terminal.

A memória volta a fragmentar com o uso. A função não existe no Windows, no macOS nem em contêiner. Com `--sem-tela`, o aviso vai só para o log.

### Rodar sem tela (servidor, VPS ou contêiner)

Inicie pelo terminal com `--sem-tela`: nenhuma janela abre, e a API de controle fica ligada só nessa execução.

```
llama-desktop-launcher --sem-tela
```

No Linux sem monitor, acrescente `--ozone-platform=headless`. Em contêiner como root, o Electron também exige `--no-sandbox`; prefira um usuário comum. Defina `DEPTRIAGEM_LAUNCHER_TOKEN` antes de iniciar ou use o token de `control-api-token.txt`. O motor, as pastas e os perfis são os de `settings.json`: configure-os numa abertura com tela ou copie esse arquivo de outra máquina. A API de controle escuta só em `127.0.0.1`; de fora, use um túnel SSH. Encerre com Ctrl+C ou `POST /v1/control/quit`. Com tela disponível, abrir o launcher de novo mostra a janela.

Em contêiner ou VPS, a memória mostrada e usada nas contas é a do limite do contêiner, e não a da máquina hospedeira.

## 12. Dados, atualização e desinstalação

As preferências e os perfis ficam em `settings.json`, na pasta de dados do aplicativo. Nessa mesma pasta ficam a chave da API (`server-api-key.txt`), o token da API de controle (`control-api-token.txt`), os motores baixados (`engines/`), os pacotes de atualização (`updates/`) e os dados já lidos dos cabeçalhos dos modelos (`model-info-cache.json`; pode ser apagado, o aplicativo lê de novo). A leitura dos modelos é feita em segundo plano: com disco lento, a tela mostra **Lendo os modelos…** e se atualiza quando terminar. O Guia de diagnóstico mostra o caminho em cada sistema. Os modelos ficam nas pastas que você escolheu.

### Atualizar o aplicativo

Ao abrir e uma vez por dia, o aplicativo consulta a release mais recente no GitHub. Quando há versão nova, o cabeçalho mostra **vX.Y.Z disponível**. Abra **Configurações > 05 · Atualizações** para ver as notas. Desmarque **Verificar atualizações ao iniciar** para desligar a consulta e use **Verificar agora** quando quiser.

**Baixar e instalar** (ou **Baixar atualização**, no macOS) baixa o pacote do seu sistema e o confere com o `SHA256SUMS.txt` da release antes de usar.

- **Windows e Linux:** se houver modelos rodando, o aplicativo avisa que vai encerrá-los.
- **Antivírus, proxy ou rede de empresa:** se eles inspecionam a conexão, o launcher aceita os certificados em que o sistema já confia. Se aparecer que o certificado do GitHub **não é confiável**, baixe pelo navegador ou peça ao responsável pela rede para instalar o certificado dela no sistema.
- **Windows:** o aplicativo abre o instalador e fecha.
- **macOS:** a imagem de disco é aberta; arraste o app para **Aplicativos** e substitua a versão atual.
- **Linux AppImage:** a AppImage atual é trocada pela nova no mesmo arquivo (os atalhos continuam valendo) e o app reabre na versão nova. Se a pasta não permitir gravar, a nova AppImage é salva ao lado da atual, já executável.
- **Linux DEB/RPM:** o app pede confirmação, o sistema abre a janela da senha de administrador (pkexec), o pacote é instalado com `apt-get`, `dnf`, `zypper` ou `rpm` e o app reabre na versão nova. O cartão mostra cada etapa ("Pacote conferido. Confirme a instalação na janela aberta." e depois "Instalando (aguardando a senha do sistema)…"). O launcher não vê a senha. Fechar a janela da senha cancela. Se a senha não for respondida em 5 minutos (por exemplo, quando a janela abre numa sessão remota que ninguém está olhando), a instalação é interrompida; se a janela de senha continuar aberta, clique em Cancelar nela. Em acesso remoto (RDP, SSH) ou contêiner, o sistema pode não ter essa janela: o cartão explica o motivo. Sempre que a instalação não puder ser feita ou falhar, o pacote verificado fica na pasta e o cartão mostra o comando `sudo apt install` ou `sudo dnf install` com o botão **Copiar comando**. Rode-o no terminal, onde a senha é pedida, e depois feche e abra o launcher.

Motores, modelos, perfis e a chave da API são mantidos. Os instaladores ainda não têm assinatura digital: a verificação protege contra download corrompido, não contra uma release adulterada.

### Desinstalar

Pare o servidor e feche o aplicativo antes. No Windows, use **Configurações > Aplicativos instalados**; o desinstalador pede para fechar o app se ele ainda estiver aberto e **preserva** modelos, perfis e motores. No Linux, remova o DEB/RPM pelo gerenciador ou apague a AppImage. No macOS, mova o app para o Lixo. Em todos os sistemas, os dados do usuário e os modelos ficam para você revisar e apagar manualmente, se quiser. O vLLM no Windows deixa a imagem `vllm/vllm-openai` no Docker Desktop (remova por lá), e a instalação do Strata/PolyStrata continua na pasta dela.

## 13. Créditos

O [llama.cpp](https://github.com/ggml-org/llama.cpp) foi iniciado por [Georgi Gerganov](https://github.com/ggerganov) e é mantido pelos [colaboradores da ggml-org](https://github.com/ggml-org/llama.cpp/blob/master/AUTHORS), sob [licença MIT](https://github.com/ggml-org/llama.cpp/blob/master/LICENSE). O [vLLM](https://github.com/vllm-project/vllm) é do projeto vllm-project, sob [licença Apache 2.0](https://github.com/vllm-project/vllm/blob/main/LICENSE). O [Strata](https://github.com/Niko1221/Strata) foi criado por Niko1221 e colaboradores, sob [licença MIT](https://github.com/Niko1221/Strata/blob/main/LICENSE). O [PolyStrata](https://github.com/simplexai-labs/PolyStrata) foi criado por VecSzn e colaboradores, baseado no Strata, sob [licença MIT](https://github.com/simplexai-labs/PolyStrata/blob/main/LICENSE).

O [Avalon](https://github.com/freriadoc/Avalon) é de freriadoc e colaboradores, sob licença MIT; o [tandem.cpp](https://github.com/ewhacc/tandem.cpp) é de ewhacc e não declara licença. O launcher só usa uma pasta compilada pelo usuário e não redistribui nenhum dos dois.

Este launcher independente foi desenvolvido para Célio com Codex, com base no launcher WinForms anterior, e está sob [licença MIT](../LICENSE), com copyright de Célio. Ele não redistribui esses motores: baixa o pacote oficial do llama.cpp, instala o pacote ou a imagem oficial do vLLM e só inicia instalações do Strata e do PolyStrata feitas pelos instaladores oficiais. Os autores desses projetos não participam nem endossam este aplicativo. Cada modelo tem licença própria.
