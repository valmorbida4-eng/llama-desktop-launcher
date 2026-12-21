#!/usr/bin/env bash
# Bateria do vídeo (Qwen4 35B A3B) numa GPU Blackwell (Colab G4 / RTX PRO 6000, Hostinger RTX 5090).
# Etapas: prepara (downloads em paralelo) -> Basalt -> llama.cpp (receita do vídeo). Resultados em $W/results.jsonl.
# Uso: bash colab.sh prep | basalt | llamacpp | all   (W=/root/bench CTX=262144 para outra máquina)
set -uo pipefail
W=${W:-/content/bench}; CTX=${CTX:-1048576}; LCTX=${LCTX:-262144}; mkdir -p "$W/models"; cd "$W"
BRANCH=${BRANCH:-developer}
REPO=https://github.com/valmorbida4-eng/llama-desktop-launcher
BASALT_TAG=${BASALT_TAG:-v0.10.0}
LLAMA_TAG=${LLAMA_TAG:-b13559}
CUDA_FLAVOR=${CUDA_FLAVOR:-13.5}
export HF_XET_HIGH_PERFORMANCE=1 HF_XET_CHUNK_CACHE_SIZE_BYTES=0  # sem cache duplicado: o disco da Hostinger tem 89 GB

wait_health(){ # porta, segundos
  for i in $(seq 1 "$2"); do
    if curl -sf "http://127.0.0.1:$1/health" >/dev/null 2>&1; then return 0; fi
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then echo "servidor encerrou"; return 1; fi
    sleep 1
  done; echo "tempo esgotado"; return 1; }
stop_server(){ kill "$SERVER_PID" 2>/dev/null; for i in $(seq 1 60); do kill -0 "$SERVER_PID" 2>/dev/null || return 0; sleep 1; done; kill -9 "$SERVER_PID" 2>/dev/null; }

prep(){
  nvidia-smi --query-gpu=name,memory.total,driver_version,compute_cap --format=csv | tee gpu.txt
  command -v node >/dev/null || { curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null && apt-get install -y -qq nodejs >/dev/null; }
  command -v pip >/dev/null || apt-get install -y -qq python3-pip python3-venv git >/dev/null
  pip -q install -U --break-system-packages uv "huggingface_hub[hf_xet]" >/dev/null 2>&1 || pip -q install -U uv "huggingface_hub[hf_xet]" >/dev/null
  # Downloads grandes em segundo plano.
  (hf download jesdga/Qwen4-35B-A3B-Basalt Qwen4-35B-A3B-NVFP4.basalt --local-dir models > dl-basalt.log 2>&1; echo fim >> dl-basalt.log) &
  # Um padrão por --include: um segundo nome solto vira arquivo explícito e o --include é ignorado.
  (hf download unsloth/Qwen4-35B-A3B-GGUF --include "UD-Q4_K_M/*" --include "MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf" --local-dir models > dl-gguf.log 2>&1; echo fim >> dl-gguf.log) &
  # Código do teste de contexto (o mesmo do launcher).
  rm -rf launcher && git clone -q --depth 1 -b "$BRANCH" "$REPO" launcher
  npx -y esbuild@0.25 launcher/src/context_test.ts --format=cjs --platform=node --outfile=launcher/scripts/gpu-battery/ct/context_test.js --log-level=warning
  # Basalt pronto (glibc 2.39 no Ubuntu 24.04).
  curl -sL "https://github.com/jesdga95/basalt/releases/download/$BASALT_TAG/basalt-$BASALT_TAG-linux-x64.tar.gz" | tar xz
  (cd "basalt-$BASALT_TAG-linux-x64" && uv sync -q)
  # llama.cpp oficial com CUDA.
  for f in "llama-$LLAMA_TAG-bin-ubuntu-cuda-$CUDA_FLAVOR-x64.tar.gz" "cudart-llama-$LLAMA_TAG-bin-ubuntu-cuda-$CUDA_FLAVOR-x64.tar.gz"; do
    curl -sL "https://github.com/ggml-org/llama.cpp/releases/download/$LLAMA_TAG/$f" | tar xz -C "$W"; done
  LLAMA_DIR=$(dirname "$(find "$W" -name llama-server -type f | head -1)"); echo "llama-server em $LLAMA_DIR"
  CUBLAS=$(dirname "$(find "$W" / -xdev -name 'libcublas.so.13*' 2>/dev/null | head -1)" 2>/dev/null)
  echo "cuBLAS 13 em: ${CUBLAS:-não encontrado}"
  if [ -z "$CUBLAS" ]; then pip -q install --break-system-packages nvidia-cublas >/dev/null 2>&1 || pip -q install nvidia-cublas >/dev/null; fi
  "basalt-$BASALT_TAG-linux-x64/bin/basalt" doctor 2>&1 | tail -15
  echo "Aguardando downloads…"; until grep -q fim dl-basalt.log && grep -q fim dl-gguf.log; do sleep 10; done
  du -sh models/* models/*/* 2>/dev/null
}

libpath(){ local d; d=$(find "$W" /usr/local/lib/python3*/dist-packages/nvidia /usr/lib/python3/dist-packages/nvidia -xdev -name 'libcublas.so.13*' 2>/dev/null | head -1); [ -n "$d" ] && export LD_LIBRARY_PATH="$(dirname "$d"):${LD_LIBRARY_PATH:-}"; }

basalt(){
  libpath; local B="$W/basalt-$BASALT_TAG-linux-x64"
  "$B/bin/basalt" serve "$W/models/Qwen4-35B-A3B-NVFP4.basalt" --kv int8 --max-context "$CTX" --ple-io ram \
    --host 127.0.0.1 --port 8081 --health-loading 503 > basalt.log 2>&1 & SERVER_PID=$!
  if wait_health 8081 1800; then
    node launcher/scripts/gpu-battery/battery.js --port 8081 --context "$CTX" --fills 0.125,0.5,0.95 --label basalt --out results.jsonl
  else tail -40 basalt.log; fi
  stop_server
}

llamacpp(){
  libpath; local L; L=$(dirname "$(find "$W" -name llama-server -type f | head -1)")
  local M; M=$(ls "$W"/models/UD-Q4_K_M/*00001-of-*.gguf)
  # Receita do vídeo: MTP com 2 tokens, cache KV em 8 bits, lote maior. Se a cabeça MTP separada não for aceita, roda sem.
  "$L/llama-server" -m "$M" -md "$W/models/MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf" --spec-type draft-mtp --spec-draft-n-max 2 \
    -c "$LCTX" -fit on -fa on -ctk q8_0 -ctv q8_0 -b 2048 -ub 2048 --host 127.0.0.1 --port 8082 > llama.log 2>&1 & SERVER_PID=$!
  local label=llamacpp-mtp2
  if ! wait_health 8082 900; then tail -20 llama.log; stop_server
    "$L/llama-server" -m "$M" -c "$LCTX" -fit on -fa on -ctk q8_0 -ctv q8_0 -b 2048 -ub 2048 --host 127.0.0.1 --port 8082 > llama.log 2>&1 & SERVER_PID=$!
    label=llamacpp; wait_health 8082 900 || { tail -40 llama.log; stop_server; return; }
  fi
  node launcher/scripts/gpu-battery/battery.js --port 8082 --context "$LCTX" --fills 0.5,0.99 --label "$label" --out results.jsonl
  stop_server
}

case "${1:-all}" in
  prep) prep;; basalt) basalt;; llamacpp) llamacpp;;
  all) prep; basalt; llamacpp;;
esac
echo "== resultados =="; cat results.jsonl 2>/dev/null
