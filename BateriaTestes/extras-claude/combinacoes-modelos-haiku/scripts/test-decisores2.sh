#!/usr/bin/env bash
# Testa decisores: bateria de 12 (PT/EN) + 8 casos de prioridade. Tenta b11514 e, se não for reconhecido, b12359.
cd "$(dirname "$0")"; mkdir -p local
MD="${MODELS_DIR:?defina MODELS_DIR com a pasta dos GGUF}"
for M in "$@"; do
  for E in ${ENGINES:-1793926039730 1795484005536}; do
    "$APPDATA/llama-desktop-launcher/engines/$E/llama-server.exe" -m "$MD/$M.gguf" -c 4096 -b 4096 -ub 4096 --alias decisor --host 127.0.0.1 --port 18090 -dev none -ngl 0 > "local/server_${M}_$E.log" 2>&1 & P=$!
    for i in $(seq 1 120); do curl -s -m 2 http://127.0.0.1:18090/health | grep -q ok && break; kill -0 $P 2>/dev/null || break; sleep 1; done
    T=$(grep -a -o 'decision model type: [a-z0-9_-]*' "local/server_${M}_$E.log" | head -1)
    if [ -z "$T" ] || ! curl -s -m 2 http://127.0.0.1:18090/health | grep -q ok; then echo "=== $M: engine $E não reconheceu como decisor"; grep -a -i -E 'error|unknown|failed' "local/server_${M}_$E.log" | head -2; kill $P 2>/dev/null; sleep 3; continue; fi
    echo "=== $M (engine $E, $T, carga ${i}s)"
    (cd local && for L in pt en; do echo "--- bateria $L"; HOST=127.0.0.1 PORT=18090 LANG_TESTS=$L RESULT_SUFFIX=-$M-$L node ../decisor.mjs | tail -1; done)
    echo "--- prioridade (8 casos)"; node prioridade2.mjs
    kill $P 2>/dev/null; sleep 3; break
  done
done
