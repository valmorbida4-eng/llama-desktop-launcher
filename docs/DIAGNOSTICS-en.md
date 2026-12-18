# Diagnostics guide — Llama Desktop Launcher

Version 0.9.0 · English

This guide helps you find out why something did not work: where to look, what the app's messages mean, common problems for each engine and platform, and how to build a report when asking for help. For normal use, see the **User manual** (`MANUAL-en`); for clients and the API, the **Integration guide** (`INTEGRATION-en`).

The app interface is in Portuguese, so messages are quoted in Portuguese with their meaning in English.

## 1. Where to start

1. **Read the message** shown below the buttons (red when it is an error). The most common ones are in section 10.
2. **Open the Registro do motor** (engine log) on the **Llama** screen (accordion below the buttons). It shows the engine output and `[launcher]` lines describing what the app tried to do. The last lines before a failure usually give the cause: not enough memory, incompatible file, busy port, missing driver.
3. **Copy the diagnostic report** in **Settings > 06 · Diagnóstico** (section 3) if you will ask for help.

The log lives **in memory only** while the launcher is open: the window shows the last 30,000 characters and the report takes the last 12,000. There is no log file on disk. Copy the report **before** closing the app.

## 2. Where data is stored

| System | App data folder |
| --- | --- |
| Windows | `%APPDATA%\Llama Desktop Launcher` |
| Linux | `~/.config/Llama Desktop Launcher` |
| macOS | `~/Library/Application Support/Llama Desktop Launcher` |

| Item | Location |
| --- | --- |
| Preferences, folders and profiles | `settings.json` in the data folder |
| Permanent API key | `server-api-key.txt` in the data folder (never send it to anyone) |
| Control API token | `control-api-token.txt` in the data folder, or the `DEPTRIAGEM_LAUNCHER_TOKEN` variable (old name accepted: `DEVTOOLS_LAUNCHER_TOKEN`) when set |
| Downloaded llama.cpp | `engines/` in the data folder, one subfolder per download |
| vLLM on Linux | `engines/vllm-0.34.0-…` in the data folder (or the environment you chose) |
| vLLM on Windows | The `vllm/vllm-openai:v0.34.0` image in Docker Desktop; `llama-desktop-vllm-…` containers |
| Strata / PolyStrata | The folder where their installer ran |
| Update packages | `updates/` in the data folder |
| Models | The folders chosen in **02 · Pastas** |

Each engine's path is also shown in **Settings**. If `settings.json` is corrupted, the app falls back to the default configuration and overwrites the file. Make a copy before editing it by hand.

## 3. Diagnostic report

In **Settings > 06 · Diagnóstico**, click **Copiar relatório de diagnóstico** (Copy diagnostic report). The text goes to the clipboard and is shown right below the button for you to review.

The report contains:

- launcher, Electron and Node versions, operating system and architecture;
- detected CPU, RAM, GPU and VRAM;
- each engine's state (ready, pending or unavailable), version, mode and path, plus the llama.cpp backend and release and the Docker state on Windows;
- model folders (and whether they exist), model count per engine, the selected model and its profile;
- chosen address and sessions, the running server (engine, port, model ID, context, sharing);
- update check state;
- the last 12,000 characters of the engine log.

Before copying, the app **removes** the permanent API key, the sharing credential, `Bearer` headers, `token=` parameters, variables such as `*_API_KEY` and `*_TOKEN`, Hugging Face tokens (`hf_…`), and replaces your home folder with `~`. Even so, **read the text before sending it**: model names, local network IPs and prompt fragments in the log remain visible.

To ask for help, open a [GitHub issue](https://github.com/valmorbida4-eng/llama-desktop-launcher/issues) with the report, what you did and what you expected. Never post the API key or links with access.

### If the app does not open

Build the report by hand: system and version, launcher version (installer name), how you installed it (EXE, DEB, RPM, AppImage, DMG) and the message shown. On Linux, start it from a terminal (`llama-desktop-launcher` or the AppImage) to see error output. If the problem started after editing `settings.json`, rename the file and open the app again.

## 4. General problems

| Symptom | What to do |
| --- | --- |
| The model list is empty | Check the folders in **02 · Pastas** and click **Atualizar lista**. GGUF files must end in `.gguf`; vLLM needs `config.json` and `.safetensors` in the same folder; Strata needs its installed folder chosen in **01B**. |
| The app always opens in Settings | A ready engine, a model in the folders or a selected model is missing. Select a model on the **Llama** screen or click **Concluir e ir para Llama**. |
| Start buttons are disabled | The selected model's engine is not ready (see the badge in **Settings**) or something is already running. Stop the server, chat or benchmark. |
| “Conversar aqui” and “Abrir CLI” are disabled | They are for GGUF on llama.cpp only. With vLLM or Strata, use **Iniciar servidor** and a client. |
| The model folder is rejected | It cannot be inside the installation or inside the app data folder. |
| GPU or VRAM shows as “não medida” (not measured) | The system did not report a reliable value. Suggestions use RAM only; adjust by hand. |

### Reviewer and memory

| Symptom | What to do |
| --- | --- |
| “Não cabe” (does not fit) on the reviewer or when starting another model | The message shows what is missing (VRAM or RAM). Close programs and click **Medir de novo**, choose another device, use a smaller model or context, stop another model or use **Sugerir trio**. |
| “Sem medição” (not measured) on the reviewer | The engine could not estimate this file or the system did not report free memory. The start is not blocked; if it fails, see **Registro do revisor**. A GGUF this engine cannot open also shows up like this. |
| The client cannot find the reviewer on 8081 | Another program holds the port: the reviewer uses the next free one up to 8089. Copy the address from the card. |
| A start seems stuck | Starts wait in a queue, and the memory check adds time (about a minute in the slowest test). Wait for the previous one or click **Parar**. |
| Autotuning is disabled with the server stopped | Stop the reviewer and the decider too. |
| **Esforço** (effort) does not apply | The model's template has no such setting, or the engine is old. The field shows the reason. |
| The model thinks differently from the chosen effort | The client's request wins. In DepTriagem, use the server's effort. Check the extra arguments too. On automatic, some models do not think for easy questions. |
| Empty answer with thinking on | Thinking used up `max_tokens`. Raise the limit in the client, choose a lower effort or **Desligado** (off). |

### Joint mode

| Symptom | What to do |
| --- | --- |
| “Ligue o modo conjunto primeiro.” in the terminal | **Conversar com: Conjunto** needs the joint mode on. Turn it on in the **Decisor, Principal e Revisor juntos** card. |
| I cannot turn the joint mode on | The Main model or a ticked role is not running. The message says which to start. |
| The joint mode turned itself off | The Main model, or the Reviewer or Decider in use, was stopped. The warning says which. Start it again and turn the joint mode on. |
| Response with `aviso` in `x_conjunto` | The Decider failed (the check was done anyway) or the Reviewer/judge failed or answered outside the format (the Main model's draft came back, unchecked). See the **Registro do motor** (engine log), which has one line per joint mode request. |
| Error 502 | The Main model failed, including during the redo. See the Main model's log. |
| Error 429 | The joint mode queue is full (32 requests). Try again when it empties. |
| 401 or 403 on the joint mode address | 401: wrong key, use **Copiar chave**. 403: the request has an `Origin` header (browser), which the joint mode refuses. |
| The answer is slow | Each request waits its turn at each role (the Reviewer and Decider serve one at a time) and may include a check and a redo. Each stage runs for up to 10 minutes. |
| Aider or OpenCode gives up on long checked requests | The check and the redo add time. Raise the client's timeout: `--timeout` in Aider; the provider's `options.timeout` in OpenCode. |
| Aider or OpenCode cancelled and the request vanished from the Monitor | Expected: closing the connection cancels the request and the calls to the roles. |

## 5. llama.cpp

| Symptom | Likely cause and fix |
| --- | --- |
| Engine download fails | No internet, no space, or GitHub blocked. Try again or use **Escolher pasta existente** with an engine downloaded by hand. |
| “A versão … não contém todos os pacotes de …” | The release lacks that backend for your platform. Choose another backend. |
| “Checksum SHA-256 do download não confere” (checksum mismatch) | Corrupted or intercepted download. Try again on another network. |
| “O pacote CUDA não contém as bibliotecas esperadas” / “Pacote baixado sem llama-server” | The release layout changed. Choose another backend or an existing folder and report it. |
| “O motor encerrou antes de ficar pronto.” (engine exited before ready) | Check the end of the engine log. Usually: not enough memory (lower context, batch or GPU layers, or use `q8_0` cache), GGUF incompatible with `b12211`, missing shards or missing driver. |
| “Tempo esgotado ao carregar o modelo.” (load timed out) | llama.cpp has 5 minutes to load. Use a smaller model, a faster disk or less context. |
| The GPU is not used | Check the backend (CUDA for NVIDIA, Vulkan for any GPU), the driver and the **GPU layers** field (`auto` or `all`). The log shows how many layers went to the GPU. |
| CUDA does not load on Windows | Update the NVIDIA driver. If it persists, try the Vulkan backend. |
| “Este pacote não inclui llama-bench.” / benchmark fails | Use an official package with `llama-bench` or more conservative settings. The test is limited to 10 minutes. |
| “Não encontrei um terminal gráfico.” (Linux) | Install a terminal such as `gnome-terminal` or `xterm` to use **Abrir CLI no terminal**. |
| “Este pacote do llama.cpp não inclui llama-fit-params.” | Old or incomplete package. Download the official engine again. Without it, automatic values are not shown, but the server works. |
| Autotuning: attempt with “não coube na memória” (did not fit in memory) or “failed to allocate” | Expected: that combination exceeds the GPU limit and was dropped. The result uses the ones that fit. |
| Autotuning: “Divisão entre GPUs: row” fails | The backend (Vulkan, for example) does not support `-sm row`. The attempt is dropped. |
| Autotuning changes little or nothing | A value replaces the current one only with a gain of at least 2%. With a short budget the search stops before testing everything; the **Medições do autotuning** table shows what was tested. |
| “Este modelo não tem camadas MTP (draft-mtp).” | The GGUF has no NextN/MTP layers. Pick another speculative decoding type or leave it on Auto. |
| “Cache V quantizado exige Flash Attention ligado ou automático.” | Turn Flash Attention on or use an `f16` V cache. |
| “Escolha o modelo rascunho para a decodificação especulativa.” | The `draft-simple` and `draft-eagle3` types need a smaller GGUF of the same family in your model folders. |
| A field appears under “Não se aplicam a este modelo” | The reason is shown below it. If the launcher cannot read the GGUF header, nothing is hidden. |

## 6. vLLM

### Linux (Python environment)

| Symptom | Likely cause and fix |
| --- | --- |
| “Python 3 não encontrado.” | Install `python3` and `python3-venv` (Python 3.10 to 3.13), e.g. `sudo apt install python3 python3-venv`. |
| “python falhou (1): …” during install | `pip` failed; the end of the message and the log show why (network, space, Python version without a wheel). The incomplete folder is deleted; try again. |
| “A pasta precisa conter bin/vllm.” | In **Usar ambiente existente**, choose the environment root (the folder that contains `bin/`). |
| CUDA error or “no GPU” on start | The pip package is NVIDIA-only. Check `nvidia-smi`. For AMD, install vLLM with ROCm from the official docs and point to that environment. |
| GPU out of memory | Lower **Context** (`--max-model-len`) and **Simultaneous sessions** (`--max-num-seqs`), or use a quantized model (AWQ, GPTQ). |

### Windows (Docker Desktop)

| Symptom | Likely cause and fix |
| --- | --- |
| “Docker Desktop não encontrado ou parado.” | Install Docker Desktop with WSL2, open it, wait until it is ready and click **Verificar de novo**. |
| The image pull fails | It needs about 10 GB free on the WSL disk and a stable connection. Try again; `docker pull` resumes. |
| The container does not see the GPU | Enable GPU support in WSL2 following the [Docker documentation](https://docs.docker.com/desktop/features/gpu/) and update the Windows NVIDIA driver. |
| “Os pesos deste modelo são links simbólicos…” (weights are symlinks) | The folder points to files outside it. Use a folder with the real files or the Hugging Face cache layout (`models--org--name/snapshots/<hash>`). |
| “O caminho do modelo não pode conter vírgulas…” (no commas in path) | Rename the folder or move the model to a path without commas. |
| The model asks to download or a file is missing | The container runs offline (`HF_HUB_OFFLINE=1`). Download the complete repository (including the tokenizer) first. |
| A container is left running | Run `docker ps --filter name=llama-desktop-vllm-` and `docker stop NAME`. |
| Network clients cannot connect | The automatic firewall rule does not cover Docker; create the manual rule from the Integration guide. |
| “O número de GPUs (N) precisa dividir as … cabeças de atenção do modelo.” | Choose a tensor parallelism that divides the number of heads (1, 2, 4…). |
| vLLM autotuning: the `fp8` attempt fails | The GPU does not accept an fp8 KV cache; the attempt is dropped. |
| vLLM autotuning takes very long | Each attempt reloads the model and captures CUDA graphs. Choose 20 or 30 minutes, or tune by hand after the initial suggestion. |

vLLM can take several minutes on the first load. The launcher waits up to 30 minutes before showing “Tempo esgotado ao carregar o modelo.”.

## 7. Strata and PolyStrata

| Symptom | Likely cause and fix |
| --- | --- |
| “A pasta precisa ser uma instalação do Strata ou do PolyStrata já configurada…” | Choose the installation root, which contains `serve/server.py` and `.venv`. If `.venv` is missing, run their `START-HERE.bat` or `setup.sh` to the end. |
| The folder is accepted but no model appears | The launcher only reads `strata-*.json` at the folder root and ignores `*.shared-settings.json`, files over 1 MB and invalid JSON. Configure a model with their installer. |
| Simultaneous sessions change nothing | PolyStrata uses the `parallel` value from its own config; change it there. |
| The server exits or never gets ready | Check the log: usually the weights were not downloaded, the GPU is not supported or memory ran out. Test the server with the project's own tools to isolate the problem. |
| “Não foi possível localizar o Python base do Strata / PolyStrata (pyvenv.cfg)…” | The `.venv` does not point to an existing Python. Recreate the environment with their installer or open the port in the firewall manually. |
| The client says the model does not exist | Use the **Modelo API** from the panel (the config's `model_name`), not `modelo-local`. Copy the setup again. |
| A Strata field disabled with “A versão instalada … não aceita --…” | The installed `serve/server.py` lacks that option. Update through the project's installer. |

## 8. Network, keys and firewall

| Symptom | Likely cause and fix |
| --- | --- |
| The LAN or Tailscale address is not listed | Only private IPv4 and Tailscale (`100.64.0.0/10`) addresses are listed. Make sure Tailscale is connected and reopen the launcher. |
| Works on this PC but not on another | Firewall, wrong IP or different network. Test `GET /v1/models` from the other computer (examples in the Integration guide). |
| “Acesso negado: chave ou token de sessão local ausente ou inválido.” | The local bridge page was opened without its token. Use **Abrir no navegador** again. |
| “Acesso compartilhado ausente, expirado ou revogado.” | The shared link is from a previous run or was revoked. Copy a new one. |
| 401 on the direct port | Wrong key, or it was replaced with **Nova chave**. Copy the current key. |
| “A faixa de clientes precisa conter o endereço da rede selecionada.” | Use a range that includes the server IP, such as `192.168.1.0/24` for `192.168.1.5`. |
| “O endereço remoto deve ficar dentro de uma rede LAN privada ou Tailscale.” | The rule only accepts `10/8`, `172.16/12`, `192.168/16` or `100.64/10`. |
| “As regras não foram removidas: a autorização de administrador foi negada…” (rules not removed) | The administrator prompt was denied or closed. Click **Remover regras do launcher** again and accept. |
| The firewall rule is not created | The administrator prompt was denied or closed. Click again and accept. |
| Old rules are still open | `LlamaDesktopLauncher-…` rules stay in Windows after the server stops. For Strata/PolyStrata they allow the system-wide `python.exe`, used by every Python program. Use **Settings > 08 · Firewall do Windows > Remover regras do launcher**, `wf.msc` or, in an administrator PowerShell, `Get-NetFirewallRule -Name 'LlamaDesktopLauncher-*' \| Remove-NetFirewallRule`. |
| “ID de modelo inválido.” when copying | The Strata `model_name` is empty, longer than 128 characters, starts with `-` or contains a line break or another control character. Spaces and symbols are accepted. Fix the name in the `strata-*.json` config. |
| “A porta 8787 já está em uso por outro programa.” in **07 · API de controle** | Another program holds the control API port. Close it (find it with `Get-NetTCPConnection -LocalPort 8787`), then uncheck and check **Ativar a API de controle local** again. |
| DepTriagem gets 401 from the control API | The tokens differ. Copy the current one with **Copiar token**, or make sure the variable has the same value for both programs. With `DEPTRIAGEM_LAUNCHER_TOKEN` and `DEVTOOLS_LAUNCHER_TOKEN` both set, the launcher uses the first and clients named DevTools use the second, so keep them equal; the launcher reads the variable only when it opens. |
| “DEPTRIAGEM_LAUNCHER_TOKEN inválido…” or “DEVTOOLS_LAUNCHER_TOKEN inválido…” | The variable is shorter than 32 characters or has spaces. Generate another value, store it with `setx` and reopen the launcher. |

## 9. Updates

| Symptom | Likely cause and fix |
| --- | --- |
| “Você já usa a versão mais recente” (you are up to date) but a new one exists | The check runs at startup and once a day. Click **Verificar agora**. |
| The check fails | No access to `api.github.com` (network, proxy or rate limit). Try later or download from the releases page. |
| “Esta versão não tem pacote para este sistema.” | The release has no installer for your platform. Use the release notes to download another format. |
| “SHA256SUMS.txt não lista o pacote…” / “Checksum … não confere” | The package was deleted for safety. Try again; if it repeats, report it. |

## 10. App messages

| Message | Meaning |
| --- | --- |
| “Pare a execução atual antes de iniciar outra.” | A server, chat, benchmark or engine setup is already running. |
| “Instale ou selecione o llama.cpp primeiro.” | The model is GGUF and llama.cpp is not ready. |
| “Prepare o vLLM em Configurações primeiro.” | vLLM is not installed (Linux) or the image is not pulled (Windows). |
| “Escolha a pasta do Strata ou do PolyStrata em Configurações primeiro.” | The model belongs to Strata, but the folder is not set or no longer valid. |
| “… está disponível só para modelos GGUF no llama.cpp.” | Integrated chat, CLI, analysis and automatic values (`llama-fit-params`) exist only for llama.cpp. |
| “O Strata e o PolyStrata não têm autotuning…” | Quantization, context and GPU come from their installer's configuration. |
| “Já existe um teste em execução.” | Wait, or click **Cancelar** in autotuning. |
| “Modelo não encontrado nas pastas configuradas.” | The file moved or the folder changed. Refresh the list. |
| “Escolha um endereço de rede disponível.” | The chosen IP no longer exists (network changed). Choose again. |
| “Pare o servidor antes de gerar outra chave.” | The key cannot change while the server runs. |
| “Inicie o servidor em LAN ou Tailscale para compartilhar.” | Sharing does not exist for local access. |
| “Chave de API inválida. Gere uma nova chave.” | `server-api-key.txt` was modified. Use **Nova chave**. |
| “O vLLM no Docker escuta pelo Docker Desktop…” | The automatic rule does not cover Docker; create the manual rule. |
| “Escolha uma pasta fora da instalação do aplicativo…” | Uninstalling would delete that folder. |
| “Escolha o modelo da API.” | The role is on **API** with no model chosen. Use **Search models** and pick one. |
| “Pare a função antes de trocar a origem.” | The origin cannot change while the role is running. |
| “Cadastre a chave da <P> ou defina <VARIÁVEL>.” | There is no saved key or environment variable for the provider. Use **Save key** or set the variable. |
| “A <P> recusou a chave.” | The provider answered 401 or 403: the key is wrong, revoked or has no access to the model. |
| “A <P> recusou o pedido por limite de uso ou saldo.” | Answer 402 or 429, or a limit or balance signal: check the plan and balance at the provider. |
| “A <P> falhou (HTTP <n>).” | Another provider error. The response body is not shown; try again or change model. |
| “Não foi possível falar com a <P>.” | Network failure, or the provider tried to redirect the request (refused, so the key does not follow). |
| “Tempo esgotado: a <P> demorou mais de 10 minutos.” | The request exceeded the time limit and was cancelled. |
| “Pedido cancelado.” | The request was cancelled by **Cancelar pedido** in the Monitor or because the client closed the connection. |
| “O modelo de decisão não respondeu a todas as perguntas.” | The cloud Decider returned an incomplete answer. Try again or use another decision model. |
| “O Decisor de nuvem só atende /v1/systemone.” | The cloud Decider does not answer other routes. |
| “Chave ausente ou inválida. Use a chave do launcher (Copiar chave).” | The client called the cloud role outside the Local scope without the launcher key. |
| “Pedido de navegador recusado.” | A web page called the relay (403). Use an API client, not the browser. |
| “A origem CLI não executa ferramentas. Para o OpenCode com ferramentas, use a origem API ou Local.” | The request to Main, Reviewer or Decider by CLI carried `tools`. Use the API or Local origin for that client. |
| “A origem CLI só lê texto. Para imagens, use Local (modelo com visão) ou API.” | The request carried an image. Use Local with a vision model, or API. |
| “A origem CLI do Decisor só responde perguntas de escolha ou de sim/não.” | The Decider by CLI got another kind of question. Send only choice or yes/no questions. |
| “Envie no máximo 10 perguntas por pedido.” | The request to the Decider by CLI had more than 10 questions. Split it into smaller requests. |
| “Fila cheia: espere os pedidos em andamento terminarem.” | 429: that role already has 2 requests running and 32 waiting. Wait, or cancel requests in the Monitor. |
| “O <Programa> não foi encontrado nesta máquina.” | The program (Claude Code, Codex, OpenCode or Antigravity) is not installed or left the PATH. Install it or choose another. |
| “Entre na sua conta no <Programa> (rode `<comando de login>` num terminal).” | The program is not logged in. Run the login command shown, in a terminal, and try again. |
| “O <Programa> atingiu o limite da sua assinatura. Tente mais tarde.” | 429: the subscription quota is used up. Wait for renewal or switch program. |
| “O <Programa> falhou ao responder (código N).” | 502: the program exited with an error (code N). Test the program directly in a terminal and update it. |
| “Tempo esgotado: o <Programa> demorou mais de 10 minutos.” | 504: the request passed the deadline (which counts the queue) and was cancelled. |
| “A resposta do <Programa> passou de 4 MiB.” | 502: the output passed the limit. Ask for a shorter answer. |
| “Esta versão do <Programa> não permite desligar as ferramentas; atualize o programa.” | The CLI role does not start: the installed version cannot disable tools, and the launcher will not run the program with them. Update the program. |
| “O Antigravity ainda não é suportado pela origem CLI: não foi possível confirmar que as ferramentas ficam desligadas.” | Antigravity is turned off in this version: the CLI role does not start, the model list does not open and a combination using it does not apply. Use Claude Code, Codex or OpenCode. |
| “A pergunta de escolha precisa de opções (criteria).” | The CLI Decider received a choice question without `criteria` (or empty). Send the options in `criteria`; no quota was spent. |
| “Não foi possível listar os modelos do <Programa>; digite o nome.” | **Search models** failed. Type the model name (for OpenCode, `provider/model`). |

## 11. Before opening an issue

- Update to the latest version and reproduce the problem.
- Reproduce it with the smallest possible model and default settings.
- Copy the diagnostic report right after the failure, before closing the launcher.
- Review the report and remove anything personal.
- Describe the steps, the expected result and what happened.
