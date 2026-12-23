#!/usr/bin/env bash
# Compara MTP antigo x novo no Qwen4 UD-IQ4_XS (llama.cpp b13023), mesmos parâmetros do launcher.
D=${MODELS_DIR:?defina MODELS_DIR com a pasta dos GGUF do Qwen4}
SRV=${SRV:?defina SRV com o caminho do llama-server}
OUT="$(cd "$(dirname "$0")" && pwd)"
PS1W="$(cygpath -w "$OUT/teste-chat.ps1")"
rodar() { # rotulo mtp n
  echo "##### $1" >> "$OUT/ab-mtp.txt"
  "$SRV" -m "$D"/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf --host 127.0.0.1 --port 18402 --jinja -fa on -c 16384 -fit on -fitt 256 -np 1 \
    -md "$2" --spec-type draft-mtp --spec-draft-n-max $3 > "$OUT/ab-$1.log" 2>&1 &
  pid=$!
  for i in $(seq 1 600); do curl -s http://127.0.0.1:18402/health | grep -q '"ok"' && break; sleep 1; done
  echo "pronto em ${i}s" >> "$OUT/ab-mtp.txt"
  powershell -NoProfile -ExecutionPolicy Bypass -File "$PS1W" -Porta 18402 >> "$OUT/ab-mtp.txt" 2>&1
  kill $pid; sleep 3; kill -9 $pid 2>/dev/null; sleep 5
}
: > "$OUT/ab-mtp.txt"
rodar antigo-n2 "$D"/mtp-Qwen4-35B-A3B-Q8_0-antigo-1205.gguf 2
rodar novo-n2   "$D"/mtp-Qwen4-35B-A3B-Q8_0.gguf 2
rodar novo-n3   "$D"/mtp-Qwen4-35B-A3B-Q8_0.gguf 3
echo FIM >> "$OUT/ab-mtp.txt"
