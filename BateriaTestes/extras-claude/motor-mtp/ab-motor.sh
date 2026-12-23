#!/usr/bin/env bash
# b13023 x b13435 (MTP) e DFlash2 no b13435, Qwen4 UD-IQ4_XS, parâmetros do launcher.
D=${MODELS_DIR:?defina MODELS_DIR com a pasta dos GGUF do Qwen4}
MOTORES=${MOTORES:?defina MOTORES com a pasta que contem llama-b13023 e llama-b13435}
OUT="$(cd "$(dirname "$0")" && pwd)"; R="$OUT/ab-motor.txt"
PS1W="$(cygpath -w "$OUT/teste-chat.ps1")"
rodar() { # rotulo build args...
  local rot=$1 b=$2; shift 2
  echo "##### $rot" >> "$R"
  "$MOTORES"/llama-$b/llama-server.exe -m "$D"/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf --host 127.0.0.1 --port 18402 --jinja -fa on -c 16384 -fit on -fitt 256 -np 1 "$@" > "$OUT/ab-$rot.log" 2>&1 &
  pid=$!
  for i in $(seq 1 600); do curl -s http://127.0.0.1:18402/health | grep -q '"ok"' && break; kill -0 $pid 2>/dev/null || break; sleep 1; done
  echo "pronto em ${i}s; VRAM $(nvidia-smi --query-gpu=memory.used --format=csv,noheader)" >> "$R"
  powershell -NoProfile -ExecutionPolicy Bypass -File "$PS1W" -Porta 18402 >> "$R" 2>&1
  kill $pid; sleep 3; kill -9 $pid 2>/dev/null; sleep 5
}
: > "$R"
echo "RAM livre: $(powershell -NoProfile -c '[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1KB)') MB; VRAM em uso: $(nvidia-smi --query-gpu=memory.used --format=csv,noheader)" >> "$R"
rodar b13023-mtp2   b13023 -md "$D"/mtp-Qwen4-35B-A3B-Q8_0.gguf --spec-type draft-mtp --spec-draft-n-max 2
rodar b13435-mtp2   b13435 -md "$D"/mtp-Qwen4-35B-A3B-Q8_0.gguf --spec-type draft-mtp --spec-draft-n-max 2
rodar b13435-dflash4 b13435 -md "$D"/dflash-Qwen4-35B-A3B-Q8_0.gguf --spec-type draft-dflash2 --spec-draft-n-max 4
rodar b13435-dflash8 b13435 -md "$D"/dflash-Qwen4-35B-A3B-Q8_0.gguf --spec-type draft-dflash2 --spec-draft-n-max 8
echo FIM >> "$R"
