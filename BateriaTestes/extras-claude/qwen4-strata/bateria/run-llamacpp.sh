#!/usr/bin/env bash
# Roda a bateria (10 testes + hospital + Hanói) num GGUF via llama-server local.
# Uso: bash run-llamacpp.sh <rotulo> <modelo.gguf> [args extras do llama-server...]
# Ex.: bash run-llamacpp.sh local-unsloth-iq3xxs /c/modelos/Qwen4-35B-A3B-UD-IQ3_XXS-00001-of-00002.gguf -md .../mtp.gguf --spec-type draft-mtp --spec-draft-n-max 2
set -u
ROT=$1; MOD=$2; shift 2
AQUI="$(cd "$(dirname "$0")" && pwd)"
SRV=${SRV:?defina SRV com o caminho do llama-server}
PORTA=${PORTA:-18400}
mkdir -p "$AQUI/$ROT" && cd "$AQUI/$ROT" || exit 1
cp -n ../prompt-hospital.txt . 2>/dev/null

"$SRV" -m "$MOD" --host 127.0.0.1 --port $PORTA --jinja -fa on -c ${CTX:-16384} "$@" > server.log 2>&1 &
pid=$!
for i in $(seq 1 600); do
  curl -s http://127.0.0.1:$PORTA/health | grep -q '"ok"' && break
  kill -0 $pid 2>/dev/null || { echo "servidor caiu"; tail -20 server.log; exit 1; }
  sleep 1
done
echo "$(date +%T) servidor pronto em ${i}s"

EXTERNAL_LABEL="$ROT" PORT=$PORTA MODEL_NAME="$ROT" MAX_TOKENS=6000 REQ_TIMEOUT_MS=900000 node ../bench.mjs > bench.log 2>&1
echo "$(date +%T) bench: $(grep -cE '"ok": ?true' results.json 2>/dev/null) ok"
BASE=http://127.0.0.1:$PORTA MODEL="$ROT" ROTULO="$ROT" TENTATIVAS=2 node ../qwen4-teste.mjs > qualidade.log 2>&1
echo "$(date +%T) qualidade terminou"
kill $pid 2>/dev/null; sleep 2; kill -9 $pid 2>/dev/null; true
