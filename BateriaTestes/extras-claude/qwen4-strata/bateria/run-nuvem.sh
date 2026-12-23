#!/usr/bin/env bash
# Roda bench.mjs (10 testes) e qwen4-teste.mjs (hospital + Hanói 5x8, 2 tentativas) em modelos da nuvem via opencode.
# Uso: bash run-nuvem.sh   (cada modelo tem um proxy numa porta e uma pasta próprias; rodam em paralelo)
cd "$(dirname "$0")"
MODELOS=(
  "nuvem-qwen4-35b-a3b|openrouter/qwen/qwen4-35b-a3b"
  "nuvem-qwen3.8-flash|openrouter/qwen/qwen3.8-flash"
  "nuvem-ternary-bonsai-2-27b|openrouter/prism-ml/ternary-bonsai-2-27b"
  "nuvem-inkling-2-mini|openrouter/thinkingmachines/inkling-2-mini"
  "nuvem-qwen2.5-coder-32b|openrouter/qwen/qwen-2.5-coder-32b-instruct"
  "nuvem-claude-haiku-5-5|anthropic/claude-haiku-5-5"
)
porta=18300
for m in "${MODELOS[@]}"; do
  rot="${m%%|*}"; mod="${m##*|}"; porta=$((porta+1))
  (
    mkdir -p "$rot"; cd "$rot"
    OC_MODEL="$mod" PORT=$porta node ../opencode-proxy.mjs > proxy.log 2>&1 & pid=$!
    sleep 2
    EXTERNAL_LABEL="$rot" PORT=$porta MODEL_NAME="$mod" MAX_TOKENS=6000 REQ_TIMEOUT_MS=900000 node ../bench.mjs > bench.log 2>&1
    cp ../prompt-hospital.txt .
    BASE=http://127.0.0.1:$porta MODEL="$mod" ROTULO="$rot" TENTATIVAS=2 node ../qwen4-teste.mjs > qualidade.log 2>&1
    kill $pid
    echo "$rot terminou"
  ) &
done
wait
echo TUDO
