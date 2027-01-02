# User manual — Llama Desktop Launcher

Version 0.54.0 · English

This is the first of three guides. The **Integration guide** (`INTEGRATION-en`) explains how to connect OpenCode, other clients and your own applications to the API. The **Diagnostics guide** (`DIAGNOSTICS-en`) covers common problems, the app's messages and the support report. All three are linked in the app footer and live in the repository's `docs/` folder.

## 1. What the application does

Llama Desktop Launcher prepares and starts a language model server on your computer and exposes it as an OpenAI-compatible API. It works with these engines:

- **[llama.cpp](https://github.com/ggml-org/llama.cpp)** (tested build `b12359`) for **GGUF** files. It is the main engine: it has the integrated chat, the terminal CLI, settings suggestions and the benchmark.
- **[vLLM](https://github.com/vllm-project/vllm)** `0.34.0` for **Hugging Face folders** (`config.json` and `.safetensors` weights, including AWQ and GPTQ). It runs on Linux through a launcher-managed Python environment and on Windows through Docker Desktop.
- **[Strata](https://github.com/Niko1221/Strata) and [PolyStrata](https://github.com/simplexai-labs/PolyStrata)** for the models those projects install. You install them with their official installer; the launcher only starts the server.
- **Basalt and NInfer**, only on NVIDIA Blackwell cards, built or downloaded by you (section 7).

You choose the access: this computer only, local network (LAN) or Tailscale. Outside this computer the API requires a key, and you can share the model with revocable links and commands.

The application installer **does not include models or engines**. The app downloads llama.cpp itself; vLLM and Strata have their own setup (sections 6 and 7).

The interface has four screens, reachable from the top navigation:

- **Llama:** choose the model, start the server, the reviewer and the decider, chat and copy client setups.
- **Models:** recommendations for your hardware and links to find models for each engine.
- **Monitor:** memory, processes, requests and connections of the running models.
- **Settings:** engines, model folders, profiles, import, updates, diagnostics and, on Windows, the firewall rules created by the launcher.

The launcher version appears in the header, next to “llama.cpp no seu computador”. Each engine has its own version.

## 2. Requirements

| System | Architecture | llama.cpp | vLLM | Strata / PolyStrata |
| --- | --- | --- | --- | --- |
| Windows 10/11 | x64 | Vulkan, NVIDIA CUDA, AMD ROCm, Intel SYCL or CPU | Docker Desktop with WSL2 and an NVIDIA GPU | Yes, through their official installer |
| Linux (DEB, RPM, AppImage) | x64 | Vulkan, CUDA, ROCm, SYCL or CPU | Python 3.10–3.13 and an NVIDIA GPU (CUDA) | Yes, through their official installer |
| Linux (DEB, RPM, AppImage) | ARM64 | Vulkan or CPU | Not tested | Depends on the project |
| macOS (Apple Silicon and Intel) | ARM64 / x64 | Metal | Not offered | Not offered |

Disk space depends on the model. Leave room for the weights, the cache and the engine (the llama.cpp CUDA package and the vLLM Docker image are several GB). Large models may need much more memory than their size on disk. Without a compatible GPU, llama.cpp falls back to the CPU and becomes slow; vLLM and Strata require a GPU. On Linux, the official llama.cpp package is built on Ubuntu; other distributions may need compatible libraries.

## 3. Install the application

Installers and the `SHA256SUMS.txt` checksum file are on the [latest release page](https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/latest). The source code is in the [project repository](https://github.com/valmorbida4-eng/llama-desktop-launcher).

| System | File in the release (X.Y.Z = version) |
| --- | --- |
| Windows x64 | `Llama.Desktop.Launcher.Setup.X.Y.Z.exe` |
| Debian, Ubuntu, Mint, Pop!_OS | `llama-desktop-launcher_X.Y.Z_amd64.deb` or `_arm64.deb` |
| Fedora, RHEL, openSUSE | `llama-desktop-launcher-X.Y.Z.x86_64.rpm` or `.aarch64.rpm` |
| Any Linux distribution (portable) | `Llama.Desktop.Launcher-X.Y.Z.AppImage` or `-arm64.AppImage` |
| macOS Apple Silicon | `Llama.Desktop.Launcher-X.Y.Z-arm64.dmg` |
| macOS Intel | `Llama.Desktop.Launcher-X.Y.Z.dmg` |

### Windows

1. Open the `.exe` installer.
2. Choose the installation folder. The installer is per-user and does not need `Program Files`.
3. Tick or untick the desktop shortcut. Updates and silent installs (`/S`) keep your previous choice.
4. Open the app from the Start menu or the shortcut.

### Linux

- **DEB / RPM:** install with your distribution's package manager (`sudo apt install ./file.deb` or `sudo dnf install ./file.rpm`).
- **AppImage:** make the file executable (`chmod +x`) and open it. It stays in the folder you choose.

### macOS

1. Open the DMG and drag the app to **Applications** (or another folder).
2. Open it from Finder. The packages are not yet signed or notarized, so macOS may ask for permission in **System Settings > Privacy & Security**. Allow only this app; do not turn off system protections.

## 4. First use

On first launch, the app opens **Settings** while it still lacks a ready engine, a model in the folders or a selected model. Once everything is ready, later launches go straight to **Llama**. You can leave at any time with **Concluir e ir para Llama** (Finish and go to Llama) and come back later.

Suggested route:

1. **Prepare an engine.** Start with llama.cpp (section 5). vLLM and Strata are optional.
2. **Choose the model folders** in **02 · Pastas** (section 8). The first one starts at `~/Models/GGUF`; the second is optional.
3. **Get a model.** The **Models** screen shows what fits your hardware and opens the Hugging Face search. Download through the browser into one of the folders and click **Atualizar lista** (Refresh list).
4. **Select the model** on the **Llama** screen and click **Conversar aqui** (Chat here, GGUF only) or **Iniciar servidor** (Start server).

The window has no native menu (File, Edit…): everything lives in the **Llama**, **Models** and **Settings** tabs. The theme button in the top-right corner cycles through **Sistema** (System, follows the OS), **Claro** (Light) and **Escuro** (Dark); the choice is saved on this computer. Next to it, the **−**, **100%** and **+** buttons change the interface zoom between 50% and 200% (also with Ctrl + +, Ctrl + -, Ctrl + 0 or Ctrl + mouse wheel); the zoom is saved in the settings and comes back the same when the app reopens. In each card, the ▸ arrow next to the title opens its description.

**Collapsible cards.** In **Settings**, **Models** and **Monitor**, click a card's title to open or collapse it. In Settings every card starts collapsed; **Abrir tudo** (Expand all) and **Recolher tudo** (Collapse all), at the top of the screen, change all of them at once. In Models, only **Comece por aqui** (Start here) starts open, and the **Modelos encontrados nestas pastas** (Models found in these folders) list is collapsed, with the number of models in its title. The audio card sits at the end of the screen, after **Prompt pronto** (Ready prompt), and always opens collapsed. In Monitor every card starts open, and the screen also has **Abrir tudo** and **Recolher tudo**. The launcher remembers what you opened or collapsed (except audio). Shortcuts that lead to a card, such as **Abrir motor** (Open engine) in Getting started, open the card before scrolling to it.

**Help videos.** The **Vídeos de ajuda** (Help videos) button, next to **Primeiros passos** (Getting started), and the footer link open the video list, grouped by launcher version with the newest on top. Click a video to watch it in the window itself. **Baixar vídeo** (Download video) saves the file to watch later, offline. The videos live on GitHub and are updated with each version without updating the launcher. When a video shows a newer version than the one installed, a note asks you to update. Without internet, the window shows the manuals (Usage, Integration and Diagnostics), which ship with the app.

**Model tests.** The **Testes de modelos** (Model tests) footer link opens, in the browser, the site with model scores and speeds by GPU (in Portuguese). The tests live in a separate repository, [testes-modelos-locais](https://github.com/valmorbida4-eng/testes-modelos-locais).

## 5. llama.cpp engine

In **Settings > 01 · Motor**, choose one option:

1. **Download official engine:** choose the **official package backend** and click the button. The app downloads the `ggml-org/llama.cpp` `b12359` release from GitHub for your platform and checks the SHA-256 when the release provides the digest. The engine is stored under `engines/` in the app data folder, outside the installation.
2. **Choose existing folder:** pick a folder that already contains `llama-server` (or `llama-server.exe`), such as the `b11193-vulkan` folder of the previous Windows launcher.

Choose the backend by GPU, not by CPU brand:

- **Vulkan:** works with AMD, Intel and NVIDIA GPUs with up-to-date drivers. It is the most universal option.
- **NVIDIA CUDA:** best performance on NVIDIA cards. The download includes the CUDA libraries; you only need a compatible driver. For an RTX 4060 on Windows, start with **NVIDIA CUDA 12.4**.
- **AMD ROCm / Intel SYCL:** x64 only, and they may need extra runtimes.
- **CPU:** no acceleration. **Metal:** macOS.

The download is extracted into a temporary folder next to its final destination; if it fails, the folder is removed and the previous engine stays configured. To change engines, download another backend or choose another folder; stop the server and the chat first.

### Compatible forks: Avalon and tandem.cpp

[Avalon](https://github.com/freriadoc/Avalon) (built for Qwen3.8-Flash-Next) and [tandem.cpp](https://github.com/ewhacc/tandem.cpp) (any MoE model that does not fit in VRAM) are llama.cpp forks with the same `llama-server`. **Neither publishes ready-made programs**, so the launcher has nothing to download: the links in the engine card lead to the source code. Build `llama-server` and pick the folder with **Choose existing folder**.

| | Avalon | tandem.cpp |
|---|---|---|
| For | Qwen3.8-Flash-Next, in Avalon's own GGUF (~89 GiB) | Any MoE model larger than the VRAM |
| System tested by the author | Linux (the author did not test Windows) | Linux (Ubuntu 22.04/24.04) |
| GPU | AMD RDNA3/RDNA4 with ROCm 7.x; CUDA builds but was only measured on an RTX 4090 | NVIDIA with CUDA 13; AMD with ROCm (less tuned) |
| Memory | 16 GB of RAM or more | Depends on the model; with less RAM than the model, use the automatic load mode |
| Tools | git, CMake, a C++ compiler and the ROCm or CUDA SDK | git, CMake, a C++ compiler and the CUDA or ROCm SDK |

#### Name an engine from another project

In **Motores instalados** (installed engines), **Nomear** (name) stores a name and the project page (for example, PrismML's llama.cpp for Bonsai). The name appears in the engine lists and travels with the combination. Whoever opens it without that engine gets a warning with the page; an engine with the same name is used if present.

#### Build a fork

1. Install git, CMake, a C++ compiler and your GPU SDK (CUDA Toolkit for NVIDIA; ROCm for AMD).
2. Get the code: `git clone https://github.com/freriadoc/Avalon` or `git clone https://github.com/ewhacc/tandem.cpp`.
3. Build only `llama-server`, following the project README:
   - **Avalon on AMD:** `cmake -B build -DGGML_HIP=ON -DAMDGPU_TARGETS=gfx1100 -DCMAKE_BUILD_TYPE=Release` and `cmake --build build -j --target llama-server` (replace `gfx1100` with your card). Its `install.sh` also builds and downloads the ~89 GiB model; use it only if you want the model too.
   - **Avalon on NVIDIA:** `cmake -B build -DGGML_CUDA=ON -DCMAKE_CUDA_ARCHITECTURES=89 -DCMAKE_BUILD_TYPE=Release` (replace `89` with your card's architecture) and the same `cmake --build`.
   - **tandem.cpp:** `bash build.sh` downloads llama.cpp at the right commit, applies the patch and builds.
4. In the launcher, under **Settings > 01 · Engine**, click **Choose existing folder** and pick the folder that holds `llama-server` (usually `build/bin`).
5. The engine card shows the fork and its build. With Qwen3.8-Flash-Next selected, **Model profiles** offers **Apply recipe**: it uses the MTP head if a file with `mtp` in its name is in your model folders. Use 1 concurrent session.

On Windows there is a [third-party Avalon port](https://github.com/ppkrol/Avalon_windows), also without ready-made programs. Building on Windows needs Visual Studio Build Tools and the CUDA Toolkit or the HIP SDK, and the Avalon author has not tested the result.

What the launcher does with a fork folder:

- Without `llama-bench`, autotuning measures with `llama-server`: each run reloads the model, so allow more time.
- Fork-only options go in **Extra llama-server arguments**; variables such as `GGML_CUDA_MOE_TAIL_SKIP=0` in **Environment variables** (Advanced group).
- The launcher does not download, build or redistribute the forks, and does not run their scripts.

### Export and import tuning profiles

In **Settings > 04 · Perfis de ajuste**, **Exportar perfis…** (Export profiles) writes every saved profile, for all models and all engines (one model can have separate Vulkan, CUDA, etc. profiles), to a JSON file. The file carries the model file name (never the folder), the settings, the draft model name and the files mentioned in extra arguments (such as a LoRA), plus a summary of the source machine (GPU, VRAM, RAM and the Sessions value). The suggested file goes to the Documents folder and carries the machine and the date, such as `perfis-ajuste-PC01-2026-12-17.json`.

What is **not** in the file: paths from this machine (only file names are kept), API keys, tokens, and environment variables with TOKEN, KEY, SECRET or PASSWORD in the name. For Strata/PolyStrata models the file also holds a configuration summary (name, architecture, sessions, executable and arguments) **for reference only**: the engine is not in the file, and Strata profiles only work if it is installed on the new machine (the import warns when it is missing).

**Importar perfis…** (Import profiles) accepts that file or the old launcher's `launcher-profiles.tsv`. For JSON, the launcher looks up each model by file name in your model folders (size only breaks a tie between two files with the same name; for split models the size of the first part is used) and shows a list: tick what you want to import. At the top, a summary counts the rows (new, replacing, same, model not here, file missing) and says when there is nothing to import; **Importar** (Import) is only enabled with at least one row ticked. Each row says whether the profile is new, **replaces the saved profile** (before replacing, the launcher shows what changes in each profile, such as "Contexto 8192 → 16384", and asks you to confirm) or is **the same as the saved profile**, or why it cannot be imported (model not found, or more than one file with that name). A row also warns when the local file has the same name but a different size (maybe another quantization or download) and when the profile's engine (for example CUDA) is not installed here: the profile is kept until you install it.

Files named in the profile (draft model, LoRA) are searched by name in the model folders and in the paths your saved profiles and combinations already use (that is how a LoRA outside the model folders is found). Rows with a file missing on this machine, and rows equal to the saved profile, start unticked: if you tick one with a missing file, it is imported with the bare file name and you fix the path in Settings > 03 before starting the server.

Warnings at the top of the list: if the source machine's VRAM or RAM differs from this one, review context, expert layers on the CPU (`-ncmoe`) and the expert cache; if the Sessions value differs, remember that profiles serving several conversations at once depend on it.

### Import profiles from the previous launcher

If you used the WinForms launcher, set up the folder with your GGUF files first. Then, in **Settings > 04 · Perfis de ajuste**, click **Importar perfis…** and choose `launcher-profiles.tsv`. Profiles are matched by the model's full path; profiles already saved are not overwritten. The result shows how many were imported, not found, already present or invalid.

## 6. vLLM engine

vLLM serves models in Hugging Face format: a folder with `config.json` and `.safetensors` weights (including AWQ and GPTQ). Put these folders inside the model folders; they appear in the list with the `· vLLM` suffix. Hugging Face cache folders (`models--org--name/snapshots/<hash>`) are also recognized.

### Linux

1. Install `python3` and `python3-venv` (Python 3.10 to 3.13) and the NVIDIA driver with CUDA.
2. In **Settings > 01B · Outros motores**, click **Instalar vLLM**. The launcher creates a Python environment in the data folder and runs `pip install vllm==0.34.0` (several GB). Progress appears in the **Registro do motor** (engine log) on the **Llama** screen.
3. If you already have an environment with vLLM, use **Usar ambiente existente** and choose the folder that contains `bin/vllm`.

The pip package only supports NVIDIA CUDA. For AMD (ROCm), install vLLM following the [official documentation](https://docs.vllm.ai/en/latest/getting_started/installation/gpu.html) and point to that environment.

### Windows

1. Install [Docker Desktop](https://docs.docker.com/desktop/features/gpu/) with the WSL2 backend and NVIDIA GPU support, and keep it running.
2. In **01B · Outros motores**, click **Baixar imagem do vLLM**. The launcher pulls `vllm/vllm-openai:v0.34.0` (about 10 GB). Use **Verificar de novo** (Check again) after opening Docker Desktop.
3. When the server starts, the model is mounted in the container **read-only** and without internet access (`HF_HUB_OFFLINE=1`): the folder must be complete. The container stops with the server.

### What vLLM uses

- The vLLM profile has its own fields: GPU memory utilization, KV cache type, tensor parallelism, speculative decoding and more (section 10). **Simultaneous sessions** become `--max-num-seqs`.
- The first load can take several minutes (graph compilation). The launcher waits up to 30 minutes.
- **Abrir no navegador** (Open in browser) opens the launcher's chat page, because vLLM has no chat interface. The **API do vLLM** button on that page opens the API documentation (`/docs`).
- vLLM is not offered on macOS.

## 7. Strata and PolyStrata

Strata and PolyStrata serve specific model families with their own quantization and GPU usage. They work on Windows and Linux.

1. Install with the project's official installer ([Strata](https://github.com/Niko1221/Strata) or [PolyStrata](https://github.com/simplexai-labs/PolyStrata)), using `START-HERE.bat` (Windows) or `setup.sh` (Linux), and configure at least one model. Their installer downloads the weights and creates the `.venv` folder.
2. In **01B · Outros motores**, click **Adicionar pasta instalada** (add installed folder) and select the folder that contains `serve/server.py` and `.venv`. You can add several, such as two PolyStrata versions; a folder without `.venv` uses the Python of another one from the same project. **Tirar da lista** (remove from list) deletes nothing from disk.
3. Each `strata-<model>.json` file in those folders becomes a list item, with the project and version next to the name, such as `· PolyStrata poly.18`.
4. If you set the model up with `strata launch`, click **Importar do strata launch**. The launcher copies the configuration to the first folder of that project, without API key, address or port, and never replaces an existing file.

The launcher does not download or run these projects' installers. Quantization and GPU come from the `strata-*.json` configuration; the launcher sets the address, port and API key. Context, VRAM reserve, KV and other settings can be changed in the profile without touching that file (section 10). Extra server options (GPU, queue, unload when idle, minimum VRAM) appear in the profile when the installed version accepts them (section 10). The launcher's **Simultaneous sessions** apply to Strata only; PolyStrata uses the value from its own configuration.

With a cold disk, the first replies are much slower because the model is still being read. The screen says the engine is warming up, and the speed stored in the combination only counts after the third reply.

To discover models, use the **Outros motores** card on the **Models** screen. It links to the Strata, PolyStrata and vLLM model lists and says whether the detected GPU meets each one's requirements.

### Basalt and NInfer

They only run on NVIDIA Blackwell GPUs (RTX 50 or RTX PRO 6000), on Windows and Linux x64. The launcher does not download or build these engines.

1. **Basalt:** unpack the [project](https://github.com/jesdga95/basalt) archive and, in **01B · Outros motores**, click **Escolher pasta do Basalt** and select the folder that contains `bin/basalt`. It needs driver R580 or newer and the CUDA 13 cuBLAS libraries.
2. **NInfer:** build the [igorls fork](https://github.com/igorls/ninfer) and click **Escolher pasta do NInfer**. It may need a driver newer than R580.
3. Put the `.basalt` and `.ninfer` files in the model folders (section 8). They appear in the list on the **Llama** screen.

The profile starts with a 32,768-token context and has each engine's KV cache and speculative decoding options. Autotuning, CLI and benchmark are only available for llama.cpp and vLLM. In Basalt, **Reserva de VRAM** (VRAM reserve) sets how much of the card stays free: raise it so another model fits beside it.

### Full context test

With the main server running, open **Teste de contexto cheio** on the **Llama** screen, choose 25%, 50% or the whole context and click **Testar contexto**. The launcher hides 3 codes in a long text and checks that the model returns all 3. It also shows prompt speed, time to first token and generation speed.

## 8. Folders and models

The app accepts **two model folders** in **Settings > 02 · Pastas**. Use **Alterar** (Change) to pick another disk, **Abrir** (Open) to view the folder and **Remover** (Remove) to clear the second one. The scan includes subfolders.

| Engine | What counts as a model | How it appears in the list |
| --- | --- | --- |
| llama.cpp | `.gguf` files; for split models, only the first shard | File name |
| vLLM | Folders with `config.json` and `.safetensors` | Folder name `· vLLM` |
| Strata / PolyStrata | `strata-*.json` in the installed Strata folder | `model_name` `· Strata` or `· PolyStrata` |

For GGUF:

- On the **Models** screen, use **Explorar todos os GGUF**, **Buscar quantizados**, **Buscar MoE** or **Buscar densos F16** to open Hugging Face in the browser. Q4_K_M is a good starting point for the balance between memory and quality. On old processors without AVX (generally from before 2011) and with no graphics card, prefer **Q4_0**: on a Core i3-540 it was almost twice as fast.
- Check the license, memory requirements and the author's instructions before downloading.
- If the model uses a multimodal projector, keep a single `mmproj*.gguf` in the same folder; it is attached automatically.
- In **Configurações > 03** (Settings), the **Imagens** (images) group has the **Leitura de imagens** (image reading) field, saved in each model's profile: **Ligada na GPU** (on the GPU), **Ligada na CPU** (on the CPU: uses no VRAM, but each image takes longer) or **Desligada** (off: frees the reader's memory). In automatic mode, the main model reads images and the reviewer does not. In models with audio, the choice also applies to audio. The decider does not use this field. The extra argument `--no-mmproj-offload` is the same as **Ligada na CPU**; combined with **Ligada na GPU**, the launcher reports the conflict and does not start.
- In Strata and PolyStrata, the field is available when the model's configuration already has an image reader. **Desligada** and, if the engine allows it, **Ligada na CPU** apply to a copy of the configuration; the installer's file does not change. The launcher does not install the reader. The VRAM reserve stays the same: lower it in the profile to use that space.
- Keep all shards of a split model together.

GGUF describes the format, but does not guarantee compatibility with `b12359`; some models need a newer engine. The app does not accept model folders inside the installation or inside its internal data folder.

The **Models** screen estimates use RAM, CPU, detectable GPU/VRAM and free space. They are conservative starting points, not guarantees. For MoE models, consider the total weight size, not just the active parameters.

## 9. Llama screen: chat and start the server

1. Choose the model in the **Modelo** list. The line below shows its size, path and engine.
2. Choose the **Endereço de acesso** (access address) and **Sessões simultâneas** (simultaneous sessions, 1 to 8) under **Acesso e sessões**.
3. Use one of the buttons:

- **Conversar aqui** (GGUF only): opens `llama-cli` inside the window. Enter sends; Shift+Enter adds a line. History is not saved.
- **Abrir CLI no terminal** (GGUF only): opens `llama-cli` in a separate terminal with the current model and settings. On Linux, a graphical terminal must be installed.
- **Iniciar servidor:** loads the model and shows the API endpoint without opening the browser.
- **Abrir no navegador:** starts the server if needed and opens the engine's interface. With the server running, it only opens the page.
- **Parar servidor:** stops the server, sharing and, for vLLM on Windows, the container.

The main server and the chat do not run together: stop one before starting the other. The reviewer and the decider run alongside them, and the benchmark only runs with everything stopped. Closing the browser tab does not stop the server; closing the launcher does.

The **Registro do motor** (engine log), below the buttons, shows the engine output and the launcher's messages. It is the first place to look when something fails (see the Diagnostics guide).

### Combinations: Main, Decider and Reviewer at once

The **Combinations** strip at the top of the Llama screen keeps what worked: the Main model with its engine profile and, when chosen, the Decider and the Reviewer.

Until a combination is saved, the open strip shows the current setup: the models chosen in the cards (Main, Decider and Reviewer) and this machine's resources (GPU and VRAM, CPU and cores, RAM and system). Measurements and usage start being recorded after saving.

- **Save current…** asks for a name and a note. It also stores this machine's resources (OS, CPU, RAM, GPU and VRAM, engine and build) and the best result of the Main model's last autotuning in this session. The Main model's **Sessões simultâneas** (simultaneous sessions) are stored with the combination, shown next to the model and exported; for PolyStrata, the number shown is the one in its JSON.
- **Apply** fills the cards. If the model's profile would be replaced, the launcher asks first. A role not in the combination is turned off.
- **Start all** starts Main, then Decider, then Reviewer, and stops at the first one that fails. Main uses the access address chosen on its card and the sessions stored in the combination (for those saved before v0.47.0, the ones on the card; save again to store the number). If the saved address is unavailable (Tailscale off, for example), it starts on this computer only, the launcher warns you and the saved address is kept. Decider and Reviewer use the address saved in the combination.
- **Role badges:** grey, stopped; yellow, **Carregando…** (loading); green, ready; red, **Falhou** (failed) or **Parado pelo vigia** (stopped by the guard). Hover over a red badge to see why. It clears on the next start or with **Stop all**.
- **Stop all**, next to **Start all**, stops Reviewer, Decider and Main (local or remote, by API or CLI). It is always visible and enabled only when some role is running.
- **Record measurement…** stores generation and prompt tok/s, context and a note (up to 50 per combination).
- **Speed in use:** while the Main model (llama.cpp) answers, the launcher reads the tok/s the server writes to its log and keeps in memory the highest prompt and generation speed per model (replies under 16 tokens are ignored). **Save current…** stores them in the combination as a test measurement, together with the last autotuning. Closing the launcher before saving loses them.
- **Export…** and **Import…** move combinations to another machine in a `.json` file (export starts with the selected combination ticked; the suggested file goes to Documents, with the machine and the date). The file carries no paths, keys, network addresses or this machine's usage; on import, the Decisor and Revisor go back to 127.0.0.1 (to use them over the network, pick the address on their cards and save the combination again). If a ticked combination is invalid, the others are exported and the message gives its name and the reason; models are matched by file name. On import, files named in it (draft model, LoRA) are replaced with this machine's paths when it is saved, and a combination whose name is already taken gets, right in the list, the choice **Salvar como cópia** (Save as copy, the default) or **Substituir** (Replace). If a model is missing, the combination says which and cannot be applied. Made on CUDA and applied on Vulkan (or another family), the device is cleared with a warning; with less VRAM or RAM than the source, it also warns.

### Reviewer: a second model

The **Modelo revisor** (reviewer model) card runs a second text-generating GGUF to review what the main model wrote. By default it listens on `127.0.0.1` without a key. Choose a LAN or Tailscale address in **Endereço de acesso** to share it, and use **Copiar chave** to get the Launcher API key. The reviewer uses the first free port between 8081 and 8089 and serves the OpenAI-compatible model `modelo-revisor`.

1. Choose the model, the device and the context (8192 by default). With **Automático** (automatic), the launcher prefers the dedicated card, then the integrated GPU and finally the CPU, according to the memory headroom.
2. Read the memory line. **Cabe** (fits): there is headroom. **No limite** (tight): it starts but may be slow. **Não cabe** (does not fit): the button is disabled and the launcher refuses to start it. **Sem medição** (not measured): it warns and lets you start. **Medir de novo** (measure again) repeats the check after you close other programs.
3. Click **Iniciar revisor** (start reviewer). **Copiar link da API** copies the address.

The reviewer runs entirely on the chosen device, unless you turn on **Ajuste automático** (automatic fit). With it on, the memory line shows the GPU/CPU split llama.cpp would make, not the whole model on the card; if llama.cpp cannot work out the split, it shows **Sem medição** and you can still start.

With **Automático**, a MoE model that does not fit entirely on the NVIDIA card still uses it, with the experts on the CPU and a cache of them in the remaining VRAM, instead of running on the CPU only or with the automatic fit plan, which was slower and took longer to open in our tests. If the cache does not fit in VRAM and RAM, automatic fit is used. The launcher uses the cache only if **Especialistas na CPU** (experts on CPU) and **Cache de especialistas** (expert cache) are empty and the engine accepts `--moe-cache-mib`. The memory line says which option was chosen (whole model on the GPU, automatic fit, or cache with its size), and the fields stay as you left them.

From the model's profile it only uses batch, microbatch, KV cache, Flash Attention, threads, effort and reasoning limit. **Esforço** (effort) and **Limite do raciocínio** (reasoning limit), on the card, are saved to the chosen model's profile and also apply when it is the main model; change it while the reviewer is stopped. On Vulkan the microbatch is capped at 128, because larger batches with the whole model on the card can make the AMD driver reset.

**Argumentos extras** (extra arguments), on the card, applies only to the reviewer and is empty by default: the extra arguments in the model's profile are not passed to it. Whatever changes memory (LoRA, KV cache, draft model) counts in the memory line; for the draft model, its file size is counted. The launcher refuses options that have their own field, such as context, device and microbatch, and those it controls, such as network, port and key.

The reviewer also accepts **Strata and PolyStrata** models. The context is the one on the card; VRAM reserve, KV and threads come from the model's profile. These engines adapt to the free VRAM while loading, so the memory line shows **Sem medição** (not measured): if the main model fills the card, raise its VRAM reserve first. The API model name is the model's own, not `modelo-revisor`.

The reviewer context goes up to 1,048,576 tokens; the real limit is the model's and the memory's.

If no layer fits on an NVIDIA card with automatic fit on, the memory line says whether layers would fit with `--no-op-offload` in the extra arguments. It is a suggestion to test: the launcher does not switch by itself.

When two or more models use the CPU and their threads add up to more than the cores, the screen warns and suggests a number for each. On an 8-core machine with three models, going from 8 to 4 threads took the main model from 3.6 to 13.4 tok/s.

**Sugerir trio** (suggest a trio) searches the downloaded models for a main model that fits entirely on the GPU, a reviewer and a decider that fit together. The search can take a minute and prefers different model families and, off the dedicated card, a reviewer of up to 6 GB, which answers faster. **Usar este trio** (use this trio) only fills in the fields: it starts and stops nothing.

A very small decider (file of up to 256 MiB, such as Julia-1) is suggested on the CPU only, because it answers quickly there and leaves the GPUs free. Your saved decider still has priority: if it is larger, the small one appears on the **Ou na CPU** (or on CPU) line, with the **Usar com o decisor na CPU** (use with the decider on CPU) button. Very small models are less accurate on vague cases: test your own questions before switching.

With another launcher model loaded, the main model, the chat, the CLI and the decider also go through the check. The main model may then start with fewer GPU layers to fit beside the others; the saved profile does not change. Starts happen one at a time: the next waits for the previous one to finish loading, and **Parar** (stop) cancels a queued start. The check is a snapshot: it does not count programs opened later, or models in the separate terminal CLI.

### Taking turns: Main and Reviewer in the same conversation

For computers with little video memory: the **Principal e Revisor, um de cada vez** (Main and Reviewer, one at a time) card opens a conversation in which the two models take turns. The Main model answers, the Reviewer checks and the Main model corrects. If both do not fit together, the launcher unloads one to load the other, so each model has the whole card on its turn.

1. Choose the Main model and, in the **Modelo revisor** card, the Reviewer's model and context. You do not need to start either of them.
2. In the turns card, click **Abrir conversa em revezamento** (open a taking-turns conversation). The page opens in the browser and follows the Main model as it loads.
3. Ask your question. When the answer is finished, click **Passar para o Revisor** (hand over to the Reviewer): it reads the conversation, lists the problems and ends with **VEREDITO: APROVADO** (approved) or **VEREDITO: CORRIGIR** (fix).
4. Click **Corrigir com o Principal** (correct with the Main model) to bring it back to write the final answer.

The controls sit above the message box:

- **Principal** and **Revisor:** show whose turn it is. Click the other one to pass the turn without asking for a review; the next messages go to it.
- **Revisão automática** (automatic review): with 1, 2 or 3 rounds, each Main answer goes through the Reviewer and back for correction on its own. It stops early if the Reviewer approves, and the Main model has the turn at the end.
- **Parar** (stop) interrupts the answer or the switch in progress. If the switch stops after a model has left the card, click the one that should come back.

Each answer shows the role and the name of the model that wrote it.

**Time:** each switch reloads the model and rereads the conversation. It ranges from seconds with small models to more than a minute with files of 20 GB or more; one automatic round takes at least two switches. When both fit on the card with room to spare, neither is unloaded and the switch is immediate. Strata and PolyStrata have no memory estimate, so it is always one at a time unless you have already started both.

**Keep in mind:**

- The conversation must fit in the context of the model that will read it. If it does not, the page says so before switching: use **Compactar** (compact) or increase the Reviewer's context.
- A model that does not read images receives only the name of the attached image. In llama.cpp, the Reviewer reads images only with **Leitura de imagens** (image reading) turned on in its profile.
- If a model stops midway (by the guard, for lack of memory, or after a failure), the conversation shows the reason. Close other programs and click the role to load it again.
- The Reviewer makes mistakes too. Check the correction when the subject matters.
- When switching, other programs using the Main model or the Reviewer lose their connection.
- An **API** or **CLI** model can take part: start it first. It does not use the card.
- Conversations are saved in the browser of each device (port 8420 and up on this computer, 8240 and up over the network): one started on your phone does not show up on the computer. Joint mode must be off.

#### Opening the conversation on another device

Network access is off by default and has to be allowed each time you turn the feature on.

1. With the taking-turns conversation open, go to its card in the launcher, under **Abrir em outro aparelho** (open on another device).
2. Choose the address: the local network one, for devices on the same network, or the Tailscale one, for your own devices anywhere.
3. Click **Liberar pela rede** (allow over the network). The address appears in the card.
4. On the other device, open the address and paste the access key (**Copiar chave**, copy key), or use **Copiar link com acesso** (copy access link), which signs in without asking for the key.

On Windows, if the address does not open, create the rule under **Firewall do Windows**, on the same screen.

- **Anyone who signs in can change the model loaded on this computer.** Allow only people you trust.
- There is a single turn for everyone: if someone switches, the other pages follow within seconds. Nobody can switch while a model is answering.
- The connection is HTTP, with no encryption of its own. Use it on a trusted network or through Tailscale, which encrypts the traffic.
- The model's browser and folders work over the network only if you allow it in Settings.
- **Revogar links** (revoke links) disconnects everyone and invalidates the links; anyone with the key can still sign in. **Encerrar acesso pela rede** (end network access) closes the address and keeps the conversation on this computer.

**Desligar** (turn off) closes the page, including over the network, and leaves the model whose turn it was loaded. **Parar tudo** (stop all), in Combinations, also ends the turns.

**Taking turns or joint mode?** Taking turns is a conversation in the browser, one model at a time, in which you follow each step. Joint mode gives other programs an address and needs the models loaded at the same time.

### Joint mode: one address for the three roles

The **Decisor, Principal e Revisor juntos** (Decider, Main and Reviewer together) card starts a fourth server, with no model, that gives clients such as OpenCode and Aider a single address. Each request goes through the roles already started and comes back as one answer, checked when needed. The published model is `conjunto`, on the first free port between 8200 and 8209. The Main model and the ticked roles must be running; if one is missing, the message says which to start (the **Combinações** strip has **Iniciar tudo**).

The two checkboxes define the combination (at least one ticked; while on, they are locked):

- **Decider + Main + Reviewer:** the Decider decides whether the request needs checking (confidence of 50% or more). The Main model answers, and the Reviewer checks only when the Decider asked for it.
- **Main + Reviewer:** the Main model answers and the Reviewer always checks.
- **Main + Decider (judge):** the Main model answers and the Decider judges the answer; it approves at 80% confidence or more.

If the check rejects the answer, the Main model **redoes it once**, with the Reviewer's remarks (or a generic note, for the judge). The redone version goes to the client without a new check, and the client never receives the rejected draft. Answers with tool calls (`tool_calls`, as in OpenCode) pass straight through, unchecked. A client with `stream: true` on a checked request gets the final answer in one piece, in stream format.

If a stage fails: the Decider, the check goes ahead anyway; the Reviewer or the judge, the Main model's draft is returned; the Main model (including during the redo), error 502. The response carries the `x_conjunto` field (`conferir`, `confianca`, `conferido`, `refeito` and, after a failure, `aviso`), and the card counts the latest requests: checked, direct and redone. Cancelling the request in the Monitor, or the client closing the connection, cancels the calls to the roles. With a full queue (32 requests), the joint mode answers 429.

**Network and key:** the joint mode listens on the Main model's address, the **Endereço de acesso** (access address), and always requires the launcher key (**Copiar chave**), in any scope. Outside Local, the firewall rule includes the joint mode's port. Requests with an `Origin` header (from a browser) are refused. **Copiar link da API** and the connect-an-app section (OpenCode, Aider, Generic, etc.) carry the address; the commands ask for the key when run and the configuration carries the `SUBSTITUA_PELA_CHAVE_DA_API` placeholder, to replace with the key from **Copiar chave**. Codex is not listed there: the joint mode only serves `/v1/chat/completions`. Outside Local, the card reminds you to create the rule in the **Firewall do Windows** card. Each request leaves one line in the **Registro do motor** (engine log), plus one per warning or error. Stopping the Main model, or the Reviewer or Decider in use, turns the joint mode off with a warning.

**Integrated terminal:** the **Conversar com** (Chat with) selector picks **Principal** or **Conjunto**. With the Main server running, **Principal** chats through the API; stopped, it uses `llama-cli` as before. **Conjunto** chats through the joint mode API and shows the stage: `[Decisor: conferir (NN%)]` or `[Decisor: direto (NN%)]`, `[Principal respondendo]`, `[Revisor conferindo]` or `[Juiz conferindo]`, and `[refazendo]`. With the joint mode off, it shows "Ligue o modo conjunto primeiro.". History stays in the window's memory only.

**Decider and judge question:** both receive the question in English, with the two options described, because 4B decision models (such as lev and Kev-4B) only understand English. The judge only catches simple factual errors; for calculations, code and health the Reviewer is the right choice (Main + Reviewer, or all three).

### Origin of each role (Local, API or CLI)

Each role card (Main, Reviewer and Decider) has an **Origin** selector: **Local** (the model runs on this machine, as before), **API** (a cloud model, billed by the provider) and **CLI** (a command-line program you already subscribe to: Claude Code, Codex or OpenCode; Antigravity is listed but not supported yet). Fields that only apply to the local model (model folder and file, engine, device, context, profile) are hidden under the remote origins (API or CLI). **Access address** applies to all three.

**API origin.** The card shows **Provider**, **Model** with **Search models**, the key state and a notice that usage is billed by the provider.

- **Providers:** OpenRouter, OpenAI, Gemini, Anthropic, OpenCode Zen, Fireworks, Groq and ZenMux, fixed in the app (no address is typed). Environment variables: `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENCODE_API_KEY`, `FIREWORKS_API_KEY`, `GROQ_API_KEY` and `ZENMUX_API_KEY`.
- **Key:** **Save key** (or **Change key**) stores the key in `api-keys.json`, in the app's data folder, encrypted by the operating system (DPAPI on Windows). There are two separate areas: one for Main and Reviewer and another for the Decider. **Remove** deletes the saved key. The order of use is saved key, then the provider's environment variable, then an error. Without OS encryption, the key lives only for the session. The card shows the state: `Chave salva neste computador`, `Chave desta sessão (não foi possível cifrar no disco)`, `Chave da variável <VAR>` or `Sem chave`. The key is never shown back and never written to logs.
- **Decider:** OpenRouter only. The launcher lists only models with decision output and serves `/v1/systemone` through the Decisions API; incomplete answers become an error.

**CLI origin.** Uses the login of your subscription in the chosen program: no API key is asked for, and API keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `CODEX_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`) and the variables that redirect billing (`ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX`, `OPENAI_BASE_URL`) are removed from the program's environment, so it never bills per token. The card shows **Program** (Claude Code, Codex, OpenCode or Antigravity; a program that is not installed appears as "(não encontrado)" and Antigravity as "(não suportado nesta versão)", disabled) and **Model** (free text, with **Search models**; empty means the program's default model; for OpenCode the model is required and uses the `provider/model` format). The card notes: `Usa o login da sua assinatura nesse programa. Sem ferramentas: só texto.` (on Main, plus ` Para o OpenCode com ferramentas, use a origem API.`).

- **How it runs:** each request runs the program once, in a temporary folder, with tools disabled (no files, no commands and no MCP) in Claude Code, Codex and OpenCode. History: Claude Code (`--no-session-persistence`) and Codex (`--ephemeral`) save nothing; OpenCode saves the session and the launcher deletes it after each request (`opencode session delete`). At start, the launcher checks that the installed version allows disabling tools; if not, the role does not start and shows the isolation text (see the diagnostics guide).
- **Text only:** requests with tools or images are refused with fixed texts. **Main** by CLI serves conversation clients (integrated terminal, Aider, Joint mode, DepTriagem); for OpenCode with tools, use Main by API. **Reviewer** works with text. **Decider** answers choice and yes/no questions in Jev's format, at most 10 per request.
- **Queue and deadline:** 2 requests at a time per role and 32 waiting; the 10-minute deadline counts the queue.
- **Text arrival:** with Claude Code, OpenCode and Antigravity the text arrives in parts; Codex delivers everything at the end.
- **Tokens:** the Monitor shows tokens only when the program reports them.
- **Antigravity:** not supported in this version: it could not be confirmed that its tools stay off, so the launcher refuses to start it or to apply combinations that use it. Support returns in a 0.31.x release. (When it returns, a trivial request costs about 25k input tokens of the subscription quota.)
- **"Modelos de nuvem" card (removed in 0.31.0):** the opencode bridge on port 8180 is gone. The equivalent use is **Origin: CLI** with the **OpenCode** program on the role. An old `settings.json` with the bridge opens normally; the setting is ignored. The firewall did not change.

**For both remote origins:**

- **Clients:** the port and model name do not change (`modelo-local`, `modelo-revisor` and `decisor`). Outside the Local scope, the relay requires the launcher key (**Copy key**); browser pages are refused (403) in every scope. Each request times out after 10 minutes, and closing the client connection cancels the request.
- **Not available under remote origins:** browser UI, CLI in the terminal, profiles, performance test, and the `/props` and `/slots` routes.
- **Changing the origin** requires the role to be stopped. In the **Monitor**, the **Funções de nuvem** table lists requests in progress (API and CLI), each with **Cancelar pedido**; a line below shows **Último pedido: N+M tokens** (usage of the last finished request, when the provider or program reports it). The **Windows Firewall** action also creates rules for remote roles outside the Local scope (launcher program and role port).
- **Combinations** store each role's origin (provider and model, or program and model; never the key); old combinations load as Local.

### What each engine offers

| Feature | llama.cpp | vLLM | Strata / PolyStrata |
| --- | --- | --- | --- |
| Integrated chat and CLI | Yes | No | No |
| Initial suggestion | Yes | Yes | No |
| Autotuning | `llama-bench` and a short `llama-server` run | Optional; reloads the model on each attempt | No |
| Open in browser | `llama-server` web interface, with the launcher tools | Launcher chat page, without tools | Launcher chat page, with the tools |
| Profile settings | llama.cpp's | vLLM's | Sessions (Strata only) and options the installed `server.py` accepts |
| Maximum load wait | 5 minutes | 30 minutes | 30 minutes |
| Model ID in the API | `modelo-local` | `modelo-local` | `model_name` from the config |

### Chat page and model tools

Strata, PolyStrata and vLLM have no chat interface of their own. For them, **Abrir no navegador** (Open in browser) opens the launcher's chat page. llama.cpp keeps its own interface, except in **taking turns**, which uses the launcher page with any engine.

On the chat page:

- **Header:** shows the model the engine is actually running. If it was switched outside the launcher, the header also shows the model the launcher started (`<running> · iniciado como <started>`).
- **Conversations:** saved in the browser. The page always opens at the same local address (port 8300 and up for llama.cpp, 8340 for Strata, 8380 for vLLM, 8420 for taking turns; over the network, taking turns uses 8240), so conversations are still there after restarting the server or the launcher.
- **Anexar** (Attach): text, code, PDF and, when the model supports them, images.
- **Compactar** (compact) asks the model to summarize the conversation. From then on it receives the summary and the last exchange, which frees context. **Limpar contexto** (clear context) makes the model forget what came before, with no summary. In both cases the whole conversation stays on screen, with a line where the change happened; **Desfazer** (undo) gives the model back what was above. The summary may lose details: check it in **Ver o resumo** (view summary).
- **Exportar** saves the conversation as Markdown. **Ajustes** keeps temperature, the response limit and instruction profiles. With **Máximo de tokens na resposta** (maximum response tokens) empty, the response can use whatever is left of the context. The launcher tells the model the limit and asks it to split anything that does not fit in one response into parts; ask it to continue to get the next part. Some models ignore this: if the response is still cut, use **Continuar** (continue) below it.
- **Monitor do Strata** (or **API do vLLM**) opens the engine's own screen inside the page, without the model list.

#### Web, Browser and Folders

The three buttons below the message box only appear after they are allowed in **Settings**. Each conversation turns each one on or off.

- **Web** (**09 · Pesquisa na web**): the model searches and reads pages before answering. The source can be DuckDuckGo (no key), Brave Search (with a key) or your own SearXNG server. Without a key, DuckDuckGo usually returns only instant answers: rates, prices and news may come back empty. Brave gives a free monthly credit, charges for usage above it and requires a credit card; check the prices on its site. The launcher does the internet access, on public addresses only.
- **Navegador** (**10 · Navegador do modelo**): the model opens sites in a launcher window, reads, clicks and types while you watch. The window has its own profile, without your accounts, and forgets everything when the launcher closes. **Parar** stops the model at once.
- **Pastas** (**11 · Pastas do modelo**): the model lists, reads and searches text files in the chosen folders (up to 20). In folders with write access it also creates folders and writes files; when it replaces a file, the previous version goes to the Recycle Bin. It never deletes or moves anything and never leaves the chosen folders. The page shows only each folder's name, not the full path.

The **mode** applies to Browser and Folders:

- **Aprovar** (Approve): before a final action (send, buy, write a file), the page shows what will happen and waits for your approval.
- **Automático** (Automatic): the model acts without asking.

**Working folder:** with Folders on, the selector next to the mode picks a working folder for the conversation. Paths without the name of an allowed folder are read inside it: `notes.md` becomes `Project/notes.md`. The choice is saved with each conversation. The default working folder, used by new conversations and by the llama.cpp interface, is set in **11 · Pastas do modelo**.

**Over the network:** by default only the page opened on this computer uses Browser and Folders. Each card's **Também pela página aberta pela rede** option (also from the network page) extends that to anyone with the network or Tailscale link.

On vLLM the three buttons appear disabled. vLLM only accepts tools with a dedicated setting for each model family.

#### Launcher tools in the llama.cpp interface

With llama.cpp, Web, Browser and Folders reach llama.cpp's own interface as tools, through a launcher MCP server. Nothing needs to be configured:

1. Allow the tools in **Settings** (cards 09, 10 and 11).
2. Start the server and click **Abrir no navegador**.
3. In the llama.cpp interface, the **+ > Tools** menu shows the **Launcher** group. The interface asks for permission on each use (**Allow once**).

Differences from the launcher's page:

- In the llama.cpp interface, **writes in Approve mode are refused**, because it does not accept the launcher's approval request. To write from it, use **Automático** mode in **11 · Pastas do modelo**, or use the launcher's page.
- The working folder is the default one from **11 · Pastas do modelo**.
- Models cannot be deleted, downloaded, loaded or unloaded from the interface opened by the launcher. Do that in the launcher.

**Older llama.cpp interface conversations:** up to version 0.41 the interface opened at the llama-server address (`http://127.0.0.1:8080`). Since the browser keeps conversations per address, the old ones are still there. While the server is running, open that address directly in the browser and export the conversations you want to keep.

## 10. Per-model profiles

Each model has one profile per engine type (Vulkan, CUDA, CPU…), saved by its file or folder path. The settings are in **Settings > 03 · Perfil do modelo** (Model profile), with **Modelo** (Model) and **Motor** (Engine) selectors, and are stored when you click **Salvar perfil e motor** (Save profile and engine). The **Llama** screen shows which profile will apply.

**Engine for each model:** saving also stores the chosen llama.cpp engine, marked in the list as **motor do modelo** (model's engine). When you pick that model, the launcher switches the main model to that engine. Two builds of the same type (two Vulkan builds, for example) share the same settings; the stored engine says which one to use. While the server, the chat or a role that follows the main engine is running, the engine does not change right away: the launcher tells you and uses the saved engine the next time the model starts. You can still switch the engine on the Llama screen for a test: that does not change what was saved.

### How the panel works

- **Only the chosen model's engine parameters are shown.** A GGUF shows llama.cpp's; a Hugging Face folder, vLLM's; a `strata-*.json` configuration, Strata's.
- **What the model or the hardware does not support is collapsed** under **Não se aplicam a este modelo (N)** (Not applicable to this model), each with its reason. Examples: "Modelo denso: não tem especialistas MoE" (dense model, no MoE experts), "Só com 2 ou mais GPUs" (needs 2 or more GPUs), "O modelo não usa atenção com janela deslizante (SWA)".
- **Each field has an Auto box.** When checked, the launcher does not pass the option and the engine decides. Below the field, the automatic value is shown when it can be known, with its source: `Automático: 25 · ajuste automático (fit)`.
- The chips at the top summarize what the launcher read from the model: architecture, layers, training context and type (dense, MoE, SWA, hybrid/recurrent, MTP).

The launcher finds out what the model supports without loading the weights: it reads the GGUF header (experts, MTP/NextN layers, sliding window, recurrent layers), the Hugging Face folder's `config.json` (experts, MTP, quantization, maximum context, attention heads) and the GPUs (`llama-server --list-devices` for llama.cpp, `nvidia-smi` for vLLM and Strata).

### llama.cpp (GGUF)

| Group | Field | Argument | Shown when |
| --- | --- | --- | --- |
| GPU and memory | GPU layers | `-ngl` | There is a GPU. Value: a number, or `all`. |
| | Context | `-c` | Always. On Auto, `-fit` picks the largest that fits. |
| | Minimum context for automatic fitting | `-fitc` | Context on Auto. |
| | Free margin per GPU (MiB) | `-fitt` | There is a GPU. |
| | Device | `-dev` | There is a GPU. Names from `--list-devices` (e.g. `CUDA0`, `Vulkan1`); several separated by commas; `none` = CPU only. |
| | Split across GPUs / Share per GPU | `-sm` / `-ts` | 2 or more GPUs. |
| | KV cache off the GPU | `-nkvo` | There is a GPU. |
| | Load mode | `-lm` | Always: `auto`, `none`, `mmap`, `mlock`, `mmap+mlock`, `dio`. |
| MoE experts | Expert layers on CPU | `-ncmoe` | MoE model. |
| MoE experts | All experts on CPU | `-cmoe` | MoE model. Turns `-fit` off. |
| | Expert cache on GPU (MiB) | `--moe-cache-mib` | MoE model with a GPU. |
| | Share of cache misses computed on CPU | `--moe-cache-cpu-share` | Expert cache above 0. Auto: 0.95 with experts in mmap (default load mode), 0 when pinned (`-lm none`, `mlock`, `dio`). |
| Dense model | Layers with FFN on CPU | `-ncffn` | Model without experts, with a GPU. |
| CPU and batches | Generation / prompt threads | `-t` / `-tb` | Always. |
| | Batch / Microbatch | `-b` / `-ub` | Always. The microbatch cannot exceed the batch. |
| KV cache and attention | K / V cache | `-ctk` / `-ctv` | Always. A quantized V cache requires Flash Attention. |
| | Flash Attention | `-fa` | Always. |
| | Full SWA cache | `--swa-full` | Model with a sliding window. |
| | Context checkpoints per session | `-ctxcp` | SWA, hybrid or recurrent model. |
| | Cache reuse by shifting | `--cache-reuse` | Server only. |
| | Unified KV cache across sessions | `-kvu` | Server with 2 or more simultaneous sessions. |
| Reasoning | Effort (**Esforço**) | `--reasoning-effort` / `--reasoning off` | The model's template has the setting and the engine accepts the option. Only what the template accepts is listed: for some models just **Desligado** (off), for others just the levels. Used by the server, chat and reviewer. A client request can change it, and the same option in the extra arguments wins on the main server. |
| | Reasoning limit (**Limite do raciocínio**) | `--reasoning-budget` | The engine accepts a limit in tokens. Empty: no limit. When it is reached, the engine ends the reasoning and the model answers; `0` ends it right away. Used by the server, chat and reviewer. |
| Speculative decoding | Type | `--spec-type` | Always: `none`, `ngram-mod`, `ngram-simple`, `ngram-map-k`; `draft-mtp` only if the GGUF has MTP layers; `draft-simple`/`draft-eagle3` with a draft model; `draft-dflash`/`draft-dflash2` with the DFlash draft made for the model. Only the types the installed engine accepts are listed. |
| | Draft model | `-md` | Types `draft-simple`, `draft-eagle3`, `draft-dflash`, `draft-dflash2`, and `draft-mtp` with a separate MTP head. Lists the smaller GGUFs in your folders. |
| | Tokens per draft | `--spec-draft-n-max` | `draft-*` types. |
| | Extra llama-server arguments | (extra) | Advanced group. Space-separated, at the end of the command. Network, port, key, model, sessions, tools and CORS stay with the launcher. |
| | Environment variables | (env) | `NAME=value` separated by `;`, only with the `GGML_`, `LLAMA_`, `AVALON_`, `TANDEM_`, `CUDA_`, `HIP_`, `HSA_` or `ROCR_` prefix. Used by the server, chat, fit and autotuning. |

The launcher always passes `-fit on`: with fields on Auto, llama.cpp fits layers, context and experts on CPU to the free memory. **Simultaneous sessions** (`--parallel`) split the context: with context 8192 and 2 sessions, each client gets 4096 tokens.

### vLLM (Hugging Face folder)

| Field | Argument | Shown when |
| --- | --- | --- |
| Context | `--max-model-len` | Always. On Auto, the model's `max_position_embeddings` applies. |
| GPU memory utilization | `--gpu-memory-utilization` | Only when set (0.05 to 0.99). Empty uses the memory free after warmup; in vLLM 0.34 any value turns off the extensible KV cache. |
| KV cache type | `--kv-cache-dtype` | Always: `auto`, `float16`, `bfloat16`, `fp8`, `fp8_e4m3`, `fp8_e5m2`. fp8 depends on the GPU. |
| Weights in RAM / KV cache in RAM (GiB) | `--cpu-offload-gb` / `--kv-offloading-size` | Always. |
| Tokens per batch | `--max-num-batched-tokens` | Always. |
| Prefix cache | `--enable-prefix-caching` / `--no-enable-prefix-caching` | Always. |
| No CUDA graphs | `--enforce-eager` | Always. |
| Precision | `--dtype` | Only for a non-quantized model. |
| GPUs (tensor parallelism) | `--tensor-parallel-size` | 2 or more NVIDIA GPUs; the number must divide the attention heads. |
| Expert parallelism | `--enable-expert-parallel` | MoE model with tensor parallelism above 1. |
| Speculative decoding | `--speculative-config` | `ngram` always; `mtp` when `config.json` declares MTP layers. The launcher builds the JSON. |

### Strata and PolyStrata

The model and quantization come from the `strata-*.json` configuration. These settings live in the launcher profile, which starts the engine with a copy of the configuration; the original file does not change:

- **Versão do motor** (engine version): which installed version runs this model.
- **Contexto máximo**, **Reserva de VRAM**, **Formato do cache KV**, **Threads da CPU** and **Tokens por passada** (maximum context, VRAM reserve, KV cache format, CPU threads and tokens per pass). In the original Strata, only options already present in the configuration can change.
- **Limite do raciocínio** (thinking limit): how many tokens the model may spend thinking.
- **Variáveis de ambiente** (environment variables): `NAME=value` separated by `;`, with the prefix `STRATA_`, `CUDA_`, `HIP_`, `HSA_`, `ROCR_` or `OMP_`. Example: `STRATA_POLY_MIRROR=0`, which helps when the model is almost as large as the RAM.

The **GPU(s)** `--gpu`, **Max queue** `--max-queue`, **Unload when idle** `--idle-unload` and **Minimum free VRAM** `--min-free-vram-mib` fields are enabled only if the installed `serve/server.py` accepts the option.

An exported combination carries these settings, the engine version and the GGUF name, without paths. On another machine it finds the configuration by name or by the same GGUF.

### Suggestion, automatic values and autotuning

- **Aplicar sugestão inicial** (Apply initial suggestion) fills the fields from RAM, CPU, GPU/VRAM and the model data. For a GGUF, it turns on `draft-mtp` when the model has MTP layers. For vLLM, it computes context, memory utilization and tensor parallelism from `config.json` and the VRAM, then asks whether you want to run autotuning. Not available for Strata.
- **Calcular valores automáticos** (Compute automatic values, GGUF only) runs `llama-fit-params`, which ships with the official package, and shows in the Auto fields what `-fit` would choose: GPU layers, context, share per GPU and how many expert layers would stay on the CPU. It runs by itself when you open a GGUF profile and takes a few seconds.
- **Otimizar automaticamente** (Optimize automatically) only runs with the server, chat, reviewer and decider stopped. It searches for the fastest values within the chosen **Tempo** (time: 5, 10, 20 or 30 minutes) and **Prioridade** (priority): **Geração** (generation, the default; generation tokens/s), **Prompt longo** (long prompt; prompt tokens/s) or **Equilíbrio** (balance). **Cancelar** stops the test and applies the best so far. The result goes into the fields, but the profile is saved only when you click **Save**. **Medições do autotuning** lists every attempt, including failures and their reasons. With a `draft-*` type it tests 2 to 4 tokens and, if 4 is best, 5 and 7; with DFlash, 3, 5 and 7. DFlash is measured only if it is already chosen in the profile, with its draft model.
  - **llama.cpp:** first `llama-fit-params` sets the memory ceiling. Then `llama-bench` tests, one at a time, experts on CPU (MoE), Flash Attention, K/V cache (`f16`, `q8_0`, `q4_0`), microbatch, threads (when the CPU does work) and GPU split. If time is left, a short `llama-server` run measures what `llama-bench` cannot: speculative decoding (with the draft acceptance rate) and prompt threads. For MoE models with experts on the CPU, it then measures the expert cache the same way as llama.cpp's `moe-cache-tune.py`: no cache, two sizes × CPU shares 0, 0.5 and 0.95 (1024 generated tokens each, so the cache fills), then the `dio` load mode with the winning size. It keeps the lowest share within 5% of the fastest run, because a small cache with share 0 can be slower than no cache and the best share depends on the machine. What does not fit in memory or is not supported (a quantized V cache without Flash Attention, for example) is dropped. A value replaces the current one only with a gain of at least 2%.
  - **vLLM:** each attempt starts the server again (on Windows, a container) and reloads the model, so each attempt takes several minutes: prefer 20 or 30 minutes. It tests GPU memory utilization, KV cache type, tokens per batch and speculative decoding.
  - **Strata/PolyStrata:** there is no autotuning.

Once the server is up, the **Em uso** (In use) line below the endpoint shows the real values: context, GPU layers and sessions for llama.cpp (read from `/props` and the log); KV cache size and maximum concurrency for vLLM.

### Profiles saved before version 0.9.0

Old profiles keep working with the same values. The first time 0.9.0 opens, they get `version: 2`; `-ngl auto` and `-fa auto` now show as Auto, which has the same effect. New fields start on Auto.

### Analysis by the model

On the **Models** screen, **Copiar prompt** copies a request to analyze the hardware and settings; **Analisar com modelo selecionado** sends it through the integrated chat. The answer is only a recommendation and changes nothing by itself.

## 11. Network access and sharing

Under **Acesso e sessões**, the **Endereço de acesso** list shows:

- **Somente este computador (127.0.0.1):** no key; only programs on this machine can connect.
- **Rede interna** (local network): private addresses (`10.x`, `172.16–31.x`, `192.168.x`). Requires the API key.
- **Tailscale:** `100.64.0.0/10` addresses on your tailnet. Requires the key and is the preferred option, because traffic is encrypted.

On the network, use **Mostrar chave** (Show key), **Copiar chave** (Copy key) or **Nova chave** (New key; stop the server first). With the server running, the connection panel has three blocks:

- **Conversar no navegador** (chat in the browser): the address on this computer and the network address (port 8181 and up). On another computer, open the network address and paste the access key, or use **Copiar link com acesso**, which signs in without asking for the key.
- **Usar em programas (API)** (use in programs): OpenAI address, Anthropic address (llama.cpp and Strata/PolyStrata), model and key, each with its own **Copiar** button. Choose the application to copy its configuration or command. **Copiar teste** gives a command to check the connection from the other computer.
- **Emprestar acesso temporário** (lend temporary access): **Copiar configuração**, **Bash** or **PowerShell com acesso** carry a temporary credential. **Revogar acesso compartilhado** invalidates everything shared and drops open connections. Anyone with the access key can still sign in. Stopping the server or closing the launcher also ends sharing.

Each button's result appears in its own block: what was copied, or why it failed.

The API port (8080) is not the chat: on Strata/PolyStrata it opens the engine monitor. Do not switch models there, because the launcher is not notified.

Whoever receives a link or command with access can use the model, but cannot reach the files on your computer, unless **Pastas do modelo** (model folders) is also allowed over the network (section 9). On Windows, the **Firewall do Windows** section creates the inbound rule for the active port. The rule stays after the server stops; remove it in **Settings > 08 · Firewall do Windows**. Ports, keys, clients and firewall details are in the **Integration guide**.

### Local control API

In **Settings > 07 · API de controle**, the **Ativar a API de controle local** box lets another program on this computer (such as DepTriagem, formerly DevTools) list models, start and stop the main server, the reviewer and the decider, and close the launcher through `http://127.0.0.1:8787`. Requests need the control token: copy it with **Copiar token** or set the `DEPTRIAGEM_LAUNCHER_TOKEN` variable (the old name, `DEVTOOLS_LAUNCHER_TOKEN`, is still accepted). Services started this way listen only on `127.0.0.1` and use the saved profile unless the request sets another device, context or memory split. The full contract is in section 11 of the **Integration guide**.

### Monitor and guard

The **Monitor** screen shows memory and CPU, each process with the RAM and VRAM it uses, requests in progress with tokens per second, connected clients, cloud roles and joint mode. From there you can cancel requests, drop connections and end a server.

The **guard** (**Configurações > 12 · Vigia**) is on by default. While a local model is up, every few seconds it checks RAM, VRAM, the card's temperature and the video driver. At the limit it stops the Reviewer first, then the Decider and, if things are still critical, the Main model. A role it stopped shows the **Parado pelo vigia** (stopped by the guard) badge. The limits can be changed in the same card; 0 turns that check off.

### Fragmented memory (Linux)

After hours of uptime, Linux can end up with its free memory split into small pieces. On one measured machine, the same model dropped from 74 to 66 tok/s and went back to 78 after the memory was reorganized. That is a single case: on other machines and models the effect may be smaller or absent.

- **Warning:** the **Llama** screen warns when less than 50% of free memory is in large blocks (2 MB or more). The warning does not stop you from starting the model. It does not appear when almost all available memory is file cache, because the number means little then. The 50% limit is provisional.
- **Monitor:** the **Memória e CPU** (Memory and CPU) card shows this number and the **Reorganizar memória** (Reorganize memory) button.
- **Reorganizar memória:** stop the models first. The system asks for the administrator password in its own window; the launcher never sees it. The first step keeps the file cache. If memory is still fragmented, **Limpar o cache e reorganizar** (Clear the cache and reorganize) appears; it is what was tested in the measurement above, but makes the next model load slower, especially from a hard disk.
- **Without the password window** (common in remote access), use **Copiar comando** (Copy command) and paste it in a terminal.

Memory fragments again with use. The feature does not exist on Windows, macOS or in containers. With `--no-window`, the warning goes only to the log.

### Run without a window (server, VPS or container)

Start it from a terminal with `--sem-tela` (or `--no-window`): no window opens, and the control API is on for that run only.

```
llama-desktop-launcher --no-window
```

On Linux without a display, add `--ozone-platform=headless`. In a container running as root, Electron also requires `--no-sandbox`; prefer a regular user. Set `DEPTRIAGEM_LAUNCHER_TOKEN` before starting or use the token in `control-api-token.txt`. The engine, folders and profiles are those in `settings.json`: set them up once with a window or copy the file from another machine. The control API listens only on `127.0.0.1`; from outside, use an SSH tunnel. Stop it with Ctrl+C or `POST /v1/control/quit`. If a display is available, opening the launcher again shows the window.

In a container or VPS, the memory shown and used in the estimates is the container limit, not the host total.

## 12. Data, updates and uninstalling

Preferences and profiles are stored in `settings.json`, in the app data folder. The same folder holds the API key (`server-api-key.txt`), the control API token (`control-api-token.txt`), the downloaded engines (`engines/`), update packages (`updates/`) and the model header data already read (`model-info-cache.json`; safe to delete, the app reads it again). Models are read in the background: on a slow disk the screen shows **Lendo os modelos…** (reading models) and updates itself when done. The Diagnostics guide lists the path on each system. Models stay in the folders you chose.

### Update the application

At startup and once a day, the app checks the latest release on GitHub. When a new version exists, the header shows **vX.Y.Z disponível**. Open **Settings > 05 · Atualizações** to read the notes. Untick **Verificar atualizações ao iniciar** to turn the check off and use **Verificar agora** (Check now) whenever you want.

**Baixar e instalar** (or **Baixar atualização** on macOS) downloads your system's package and checks it against the release's `SHA256SUMS.txt` before using it.

- **Windows and Linux:** if models are running, the app warns that it will stop them.
- **Antivirus, proxy or company network:** if they inspect the connection, the launcher accepts the certificates the system already trusts. If it reports that GitHub's certificate is not trusted (**não é confiável**), download with the browser or ask the network administrator to install its certificate on the system.
- **Windows:** the app opens the installer and quits.
- **macOS:** the disk image opens; drag the app to **Applications** and replace the current version.
- **Linux AppImage:** the current AppImage is replaced by the new one in the same file (shortcuts keep working) and the app reopens on the new version. If the folder is not writable, the new AppImage is saved next to the current one, already executable.
- **Linux DEB/RPM:** the app asks for confirmation, the system opens its administrator password window (pkexec), the package is installed with `apt-get`, `dnf`, `zypper` or `rpm`, and the app reopens on the new version. The card shows each step ("Pacote conferido. Confirme a instalação na janela aberta." and then "Instalando (aguardando a senha do sistema)…"). The launcher never sees the password. Closing the password window cancels. If the password is not answered within 5 minutes (for example, when the window opens in a remote session nobody is watching), the install is interrupted; if the password window stays open, click Cancel in it. Over remote access (RDP, SSH) or in a container, the system may not have that window: the card explains why. Whenever the install cannot be done or fails, the verified package stays in its folder and the card shows the `sudo apt install` or `sudo dnf install` command with a **Copiar comando** (copy command) button. Run it in a terminal, where the password is asked, then close and reopen the launcher.

Engines, models, profiles and the API key are kept. The installers are not yet code-signed: the check protects against corrupted downloads, not against a tampered release.

### Uninstall

Stop the server and close the app first. On Windows, use **Settings > Installed apps**; the uninstaller asks you to close the app if it is still open and **keeps** models, profiles and engines. On Linux, remove the DEB/RPM with the package manager or delete the AppImage. On macOS, move the app to the Trash. On every system, user data and models stay for you to review and delete manually if you want. vLLM on Windows leaves the `vllm/vllm-openai` image in Docker Desktop (remove it there), and the Strata/PolyStrata installation stays in its own folder.

## 13. Credits

[llama.cpp](https://github.com/ggml-org/llama.cpp) was started by [Georgi Gerganov](https://github.com/ggerganov) and is maintained by the [ggml-org contributors](https://github.com/ggml-org/llama.cpp/blob/master/AUTHORS) under the [MIT license](https://github.com/ggml-org/llama.cpp/blob/master/LICENSE). [vLLM](https://github.com/vllm-project/vllm) belongs to the vllm-project, under the [Apache 2.0 license](https://github.com/vllm-project/vllm/blob/main/LICENSE). [Strata](https://github.com/Niko1221/Strata) was created by Niko1221 and contributors under the [MIT license](https://github.com/Niko1221/Strata/blob/main/LICENSE). [PolyStrata](https://github.com/simplexai-labs/PolyStrata) was created by VecSzn and contributors, based on Strata, under the [MIT license](https://github.com/simplexai-labs/PolyStrata/blob/main/LICENSE).

[Avalon](https://github.com/freriadoc/Avalon) is by freriadoc and contributors, under the MIT license; [tandem.cpp](https://github.com/ewhacc/tandem.cpp) is by ewhacc and declares no license. The launcher only uses a folder the user built and redistributes neither.

This independent launcher was developed for Célio with Codex, based on the previous WinForms launcher, and is released under the [MIT license](../LICENSE), copyright Célio. It does not redistribute these engines: it downloads the official llama.cpp package, installs the official vLLM package or image, and only starts Strata and PolyStrata installations made by their official installers. The authors of those projects do not participate in or endorse this application. Each model has its own license.
