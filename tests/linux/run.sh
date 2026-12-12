#!/usr/bin/env bash
# Roda dentro do container: copia o repo montado em /app para /work (sem node_modules
# nem build do host, que são do Windows), instala com npm ci, testa e abre o Electron.
set -euo pipefail

SRC=/app
WORK=/work
mkdir -p "$WORK"
echo "[linux] copiando repositório para $WORK"
tar -C "$SRC" --exclude=./node_modules --exclude=./build/app --exclude=./dist --exclude=./.git \
    --exclude=./graphify-out --exclude=./.claude -cf - . | tar -C "$WORK" -xf -
cd "$WORK"

echo "[linux] npm ci"
npm ci --no-audit --no-fund

echo "[linux] npm test"
npm test

# Electron como root precisa de --no-sandbox (sem user namespaces no container).
# smoke:ui já abre a janela e confere a interface; xvfb-run fornece o display.
echo "[linux] abrindo o launcher sob xvfb (limite de 20 s)"
export ELECTRON_DISABLE_SANDBOX=1
out="$(mktemp)"
set +e
timeout 20 xvfb-run -a --server-args="-screen 0 1280x800x24" \
    npx electron --no-sandbox --disable-gpu scripts/smoke-ui.js 2>&1 | tee "$out"
rc=${PIPESTATUS[0]}
set -e
if [ "$rc" -ne 0 ] || ! grep -q '^OK interface Electron' "$out"; then
  echo "[linux] FALHA: janela não carregou (código $rc)"
  exit 1
fi
echo "[linux] janela carregada"
