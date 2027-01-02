#!/usr/bin/env bash
# Magnitude x llama.cpp, com o mesmo GGUF nos dois motores, numa RTX 4090 24 GB, Ubuntu 24.04.
# Modelos: Qwen4 35B-A3B UD-IQ4_XS, Gemma 4 26B-A4B QAT UD-Q4_K_XL e Inkling 2 Mini UD-Q4_K_M (escolha com MODELOS="qwen4 gemma4").
# Extras, se sobrar hora paga: gemma12, qwen36 e nemochonk.
# Uso (com sudo -H): FIM=<epoch> W=/root/bench bash magnitude-4090.sh confere | prep | testa | extras | llamacpp | magnitude | pacote
# FIM é a hora limite dos testes: nada começa sem MIN_TESTE segundos de folga, e cada etapa é cortada em FIM.
# Cada motor roda com o acelerador recomendado (completo: geração, leitura, 3 códigos, v1 e v2 curta) e sem ele (geração).
# confere instala só o Magnitude e sai com código 3 se ele não aceitar a GPU: rode antes de baixar modelos.
# NOTAS=0 pula v1 e v2 curta; ORDEM="magnitude llamacpp" muda qual motor roda primeiro.
# Leve ponte.js na mesma pasta deste script. Nada escuta fora de 127.0.0.1.
set -uo pipefail
W=${W:-/root/bench}; MODELOS=${MODELOS:-qwen4 gemma4 inkling2}; FILLS=${FILLS:-0.016,0.125,0.5,0.95}
LLAMA_TAG=${LLAMA_TAG:-b13559}; CUDA_FLAVOR=${CUDA_FLAVOR:-13.5}
MAG_VERSION=${MAG_VERSION:-0.3.51}; MAG=${MAG:-$HOME/.magnitude/bin/magnitude}
T_BATERIA=${T_BATERIA:-1500}; T_NOTAS=${T_NOTAS:-900}   # limites em segundos, por motor
FIM=${FIM:-9999999999}; MIN_TESTE=${MIN_TESTE:-600}; EXTRAS=${EXTRAS:-gemma12 qwen36 nemochonk}
REPO=https://github.com/valmorbida4-eng/llama-desktop-launcher
REPO_TESTES=https://github.com/valmorbida4-eng/testes-modelos-locais
export HF_XET_HIGH_PERFORMANCE=1 HF_XET_CHUNK_CACHE_SIZE_BYTES=0
AQUI=$(cd "$(dirname "$0")" && pwd); mkdir -p "$W"/{models,logs,notas}; cd "$W" || exit 1
NOTAS=${NOTAS:-1}; ORDEM=${ORDEM:-llamacpp magnitude}
SERVER_PID=; VRAM_PID=; PROXY_PID=
# Em VM com cota de CPU o llama.cpp abre threads para todos os núcleos do hospedeiro.
export LLAMA_ARG_THREADS=${LLAMA_ARG_THREADS:-$(nproc)} LLAMA_ARG_THREADS_BATCH=${LLAMA_ARG_THREADS_BATCH:-$(nproc)}
PONTE=${PONTE:-$AQUI/ponte.js}; GPU_DIR=${GPU_DIR:-$W/launcher/scripts/gpu-battery}; BAT=${BAT:-$W/baterias/BateriaTestes}

log(){ echo "[$(date +%H:%M:%S)] $*"; }
registra(){ printf '{"label":"%s","at":"%s","test":"%s","%s":"%s"}\n' "$1" "$(date -u +%FT%TZ)" "$2" "$3" "$4" >> results.jsonl; }
resta(){ echo $((FIM-$(date +%s))); }
cabe(){ [ "$(resta)" -ge "$MIN_TESTE" ] || { log "sem tempo para $1: restam $(resta) s"; registra "$1" pulado motivo "sem tempo"; return 1; }; }
corta(){ local r; r=$(resta); [ "$r" -gt 1 ] || r=1; [ "$1" -lt "$r" ] && echo "$1" || echo "$r"; }   # limite que não passa de FIM
usa(){ # define arquivo, contexto e acelerador do llama.cpp para o modelo
  D=$W/models/$1; MTP=()
  case "$1" in
    qwen4) REPO_HF=unsloth/Qwen4-35B-A3B-GGUF; INCLUI=(--include "UD-IQ4_XS/*" --include "MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf"); PADRAO='*UD-IQ4_XS-00001-of-*.gguf'
      FILTRO='qwen4*iq4_xs'; CTX=${CTX_TESTE:-262144}; ACEL='mtp-*.gguf'; N_RASCUNHO=2;;
    gemma4) REPO_HF=unsloth/gemma-4-26B-A4B-it-qat-GGUF; INCLUI=(--include "gemma-4-26B-A4B-it-qat-UD-Q4_K_XL.gguf" --include "MTP/mtp-gemma-4-26B-A4B-it-Q8_0.gguf"); PADRAO='*qat-UD-Q4_K_XL.gguf'
      FILTRO='gemma4*26b'; CTX=${CTX_TESTE:-262144}; ACEL='mtp-*.gguf'; N_RASCUNHO=2;;
    # 128K: com 262K o Inkling usou 25,6 GB na RTX 5090. O acelerador dele (DSpark/DFlash) não existe neste llama.cpp.
    inkling2) REPO_HF=unsloth/Inkling-2-Mini-GGUF; INCLUI=(--include "Inkling-2-Mini-UD-Q4_K_M.gguf"); PADRAO='Inkling-2-Mini-UD-Q4_K_M.gguf'
      FILTRO='inkling2*q4_k_m'; CTX=${CTX_TESTE:-131072}; ACEL=;;
    gemma12) REPO_HF=unsloth/gemma-4-12B-it-qat-GGUF; INCLUI=(--include "gemma-4-12B-it-qat-UD-Q4_K_XL.gguf" --include "MTP/mtp-gemma-4-12B-it-Q8_0.gguf"); PADRAO='*qat-UD-Q4_K_XL.gguf'
      FILTRO='gemma4*12b'; CTX=${CTX_TESTE:-131072}; ACEL='mtp-*.gguf'; N_RASCUNHO=2;;
    qwen36) REPO_HF=unsloth/Qwen3.6-35B-A3B-MTP-GGUF; INCLUI=(--include "Qwen3.6-35B-A3B-UD-Q3_K_XL.gguf"); PADRAO='*UD-Q3_K_XL.gguf'
      FILTRO='qwen3.6*q3_k_xl'; CTX=${CTX_TESTE:-131072}; ACEL=; MTP=(--spec-type draft-mtp --spec-draft-n-max 2);;   # cabeça MTP no próprio arquivo
    nemochonk) REPO_HF=magnitudedev/NemoChonk-Nano-95B-A7B-Preview-GGUF; INCLUI=(--include "IQ2_XXS/*"); PADRAO='*IQ2_XXS.gguf'
      FILTRO='nemochonk*iq2_xxs'; CTX=${CTX_TESTE:-131072}; ACEL=;;
    *) echo "modelo desconhecido: $1"; exit 2;;
  esac
  GGUF=$(find "$D" -name "$PADRAO" 2>/dev/null | head -1)
  if [ -n "$ACEL" ]; then local a; a=$(find "$D" -name "$ACEL" 2>/dev/null | head -1); [ -z "$a" ] || MTP=(-md "$a" --spec-type draft-mtp --spec-draft-n-max "$N_RASCUNHO"); fi; }
espera(){ # porta, segundos, pid opcional
  local fim=$((SECONDS+$2))
  while [ $SECONDS -lt $fim ]; do
    curl -sf -m 5 "http://127.0.0.1:$1/v1/models" >/dev/null 2>&1 && curl -sf -m 5 "http://127.0.0.1:$1/health" >/dev/null 2>&1 && return 0
    [ -n "${3:-}" ] && ! kill -0 "$3" 2>/dev/null && { log "o servidor encerrou"; return 1; }
    sleep 2
  done; log "tempo esgotado"; return 1; }
# setsid dá um grupo próprio ao servidor: encerra os filhos dele e mais nada.
para(){ [ -n "$SERVER_PID" ] || return 0; kill -- "-$SERVER_PID" 2>/dev/null
  for _ in $(seq 1 30); do kill -0 -- "-$SERVER_PID" 2>/dev/null || break; sleep 1; done
  kill -9 -- "-$SERVER_PID" 2>/dev/null; SERVER_PID=; }
vram_inicia(){ : > "logs/vram-$1.txt"; (while :; do nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits >> "logs/vram-$1.txt" 2>/dev/null; sleep 2; done) & VRAM_PID=$!; }
vram_fim(){ [ -n "$VRAM_PID" ] || return 0; kill "$VRAM_PID" 2>/dev/null; wait "$VRAM_PID" 2>/dev/null; VRAM_PID=
  registra "$1" vram picoMiB "$(sort -n "logs/vram-$1.txt" | tail -1)"; }
limpa(){ [ -n "$PROXY_PID" ] && kill "$PROXY_PID" 2>/dev/null; [ -n "$VRAM_PID" ] && kill "$VRAM_PID" 2>/dev/null; para; }
trap limpa EXIT

instala_mag(){ [ -x "$MAG" ] && return 0
  curl -fsSL https://magnitude.dev/install.sh -o magnitude-install.sh && sh magnitude-install.sh --version "$MAG_VERSION" > logs/magnitude-install.log 2>&1 || { log "PARE: a instalação do Magnitude falhou"; tail -5 logs/magnitude-install.log; exit 2; }; }
confere(){ local i
  nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv | tee gpu.txt
  instala_mag; setsid "$MAG" serve > logs/magnitude-serve.log 2>&1 < /dev/null & SERVER_PID=$!
  for i in $(seq 1 90); do curl -sf -m 5 http://127.0.0.1:10100/health >/dev/null 2>&1 && break; sleep 2; done
  "$MAG" hardware 2>&1 | tee logs/magnitude-hardware.txt; para
  if ! grep -q 'CUDA acceleration' logs/magnitude-hardware.txt; then
    registra magnitude erro etapa "GPU não aceita (logs/magnitude-hardware.txt)"; log "PARE: o Magnitude não aceitou a GPU"; tail -20 logs/magnitude-serve.log; exit 3; fi
  log "o Magnitude aceitou a GPU"; }

prep(){
  nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv | tee gpu.txt
  { nproc; free -g; df -h "$W"; } | tee -a gpu.txt
  local livre; livre=$(df -BG --output=avail "$W" | tail -1 | tr -dc 0-9)
  [ "$livre" -ge 85 ] || { log "PARE: só $livre GB livres; são precisos 85"; exit 2; }
  apt-get update -qq; apt-get install -y -qq git curl python3-pip python3-venv >/dev/null
  command -v python >/dev/null || ln -s "$(command -v python3)" /usr/local/bin/python   # a bateria v1 chama "python"
  command -v node >/dev/null || { curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null && apt-get install -y -qq nodejs >/dev/null; }
  pip -q install -U --break-system-packages "huggingface_hub[hf_xet]" >/dev/null || exit 2
  # Um padrão por --include: um segundo nome solto faz o hf ignorar o primeiro.
  (for m in $MODELOS; do usa "$m"; hf download "$REPO_HF" "${INCLUI[@]}" --local-dir "$D" || exit 1; done) > logs/download.log 2>&1 & local dl=$!
  [ -d launcher ] || git clone -q --depth 1 -b developer "$REPO" launcher || exit 2
  [ -d baterias ] || git clone -q --depth 1 "$REPO_TESTES" baterias || exit 2
  npx -y esbuild@0.25 launcher/src/context_test.ts --format=cjs --platform=node --outfile=launcher/scripts/gpu-battery/ct/context_test.js --log-level=warning || exit 2
  local f
  for f in "llama-$LLAMA_TAG" "cudart-llama-$LLAMA_TAG"; do
    curl -fsSL "https://github.com/ggml-org/llama.cpp/releases/download/$LLAMA_TAG/$f-bin-ubuntu-cuda-$CUDA_FLAVOR-x64.tar.gz" | tar xz || log "falhou: $f"
  done
  instala_mag
  log "aguardando os modelos (cerca de 66 GB)"; wait $dl || { log "PARE: o download falhou"; tail -5 logs/download.log; exit 2; }
  local m; for m in $MODELOS; do usa "$m"; [ -n "$GGUF" ] || { log "PARE: falta o arquivo de $m"; ls -R "$D"; exit 2; }; done
  du -sh models; log "prep concluída"
}

acha_id(){ # primeiro id da entrada que serve ao FILTRO, sem maiúsculas nem separadores, como no ponte.js
  local id n f; f=$(tr -d '._-' <<<"${FILTRO,,}")
  while IFS= read -r id; do n=$(tr -d '._-' <<<"${id,,}"); if [[ $n == *$f* ]]; then echo "$id"; return 0; fi; done
  return 0
}

mede(){ # rótulo, porta do motor, prefixo da API, completo|geracao
  local filtro=; [ -z "$3" ] || filtro=$FILTRO   # o llama-server só tem um modelo
  node "$PONTE" 8350 "$2" "$CTX" "$(basename "$GGUF" .gguf)" "$3" "$filtro" > "logs/ponte-$1.log" 2>&1 & PROXY_PID=$!; sleep 1
  local fills=$FILLS; [ "$4" = completo ] || fills=0   # 0 = só a geração
  log "$1: battery.js ($4)"
  timeout "$(corta $T_BATERIA)" node "$GPU_DIR/battery.js" --port 8350 --context "$CTX" --fills "$fills" --label "$1" --out results.jsonl || registra "$1" erro etapa "battery.js: código $?"
  if [ "$4" = completo ] && [ "$NOTAS" = 1 ]; then
    log "$1: v1 e v2 curta"
    PORT=8350 MIN_TG=${MIN_TG:-9} TIMEOUT_S=${TIMEOUT_S:-180} OUT="$W/notas/$1-v1.json" timeout "$(corta $T_NOTAS)" node "$BAT/bateria-testes.js" > "logs/$1-v1.txt" 2>&1 || log "$1: v1 terminou com código $?"
    PORT=8350 MIN_TG=${MIN_TG:-9} TIMEOUT_S=${TIMEOUT_S:-180} NIVEL=curta PYTHON_EXE=$(command -v python3) OUT="$W/notas/$1-v2-curta.json" timeout "$(corta $T_NOTAS)" node "$BAT/v2/bateria-v2.js" > "logs/$1-v2.txt" 2>&1 || log "$1: v2 terminou com código $?"
    tail -n 2 "logs/$1-v1.txt"; tail -n 2 "logs/$1-v2.txt"
  fi
  kill "$PROXY_PID" 2>/dev/null; wait "$PROXY_PID" 2>/dev/null; PROXY_PID=
}

llama_roda(){ # rótulo, modo, argumentos extras
  local r=$1 modo=$2; shift 2; cabe "$r" || return 0; vram_inicia "$r"
  setsid "$L" -m "$GGUF" -c "$CTX" -fit on -fa on -ctk q8_0 -ctv q8_0 -b 2048 -ub 2048 --parallel 1 --jinja --host 127.0.0.1 --port 8082 "$@" > "logs/$r.log" 2>&1 & SERVER_PID=$!
  if espera 8082 900 "$SERVER_PID"; then mede "$r" 8082 "" "$modo"; else registra "$r" erro etapa "não subiu"; tail -30 "logs/$r.log"; modo=falhou; fi
  para; vram_fim "$r"; [ "$modo" != falhou ]; }
llamacpp(){
  local m L libs antes=${LD_LIBRARY_PATH:-}; L=$(find "$W" -name llama-server -type f | head -1)
  libs=$(find "$W" -name 'libcublas.so*' -printf '%h\n' | sort -u | paste -sd:); export LD_LIBRARY_PATH="$(dirname "$L"):$libs"
  for m in $MODELOS; do usa "$m"
    if [ ${#MTP[@]} -gt 0 ] && llama_roda "$m-llamacpp-mtp" completo "${MTP[@]}"; then llama_roda "$m-llamacpp-sem-mtp" geracao
    else llama_roda "$m-llamacpp-sem-mtp" completo; fi; done
  export LD_LIBRARY_PATH=$antes; }

magnitude(){
  local id i m
  [ -x "$MAG" ] || { registra magnitude erro etapa "comando não encontrado"; return 1; }
  mkdir -p modelo-magnitude; for m in $MODELOS; do usa "$m"; ln -f "$(dirname "$GGUF")"/$(basename "$GGUF" | sed "s/00001-of-/*-of-/") modelo-magnitude/; done   # sem o MTP, para o motor escolher o acelerador dele
  setsid "$MAG" serve > logs/magnitude-serve.log 2>&1 < /dev/null & SERVER_PID=$!
  for i in $(seq 1 60); do curl -sf -m 5 http://127.0.0.1:10100/health >/dev/null 2>&1 && break; sleep 2; done
  "$MAG" hardware 2>&1 | tee logs/magnitude-hardware.txt
  "$MAG" models folders add "$W/modelo-magnitude" 2>&1
  mag_roda(){ # rótulo, acelerador, modo
    cabe "$1" || return 0
    "$MAG" models drafter "$id" "$2" 2>&1 | tee "logs/$1-acelerador.txt"
    for i in $(seq 1 60); do "$MAG" models list 2>/dev/null | grep -qiE 'download(ing)?.*%' || break; sleep 5; done
    vram_inicia "$1"
    if timeout "$(corta 1200)" "$MAG" models load "$id" > "logs/$1-carga.txt" 2>&1; then "$MAG" models show "$id" > "logs/$1-modelo.txt" 2>&1; mede "$1" 10100 /inference "$3"
    else registra "$1" erro etapa "não carregou"; tail -20 "logs/$1-carga.txt"; fi
    "$MAG" models stop "$id" >/dev/null 2>&1; vram_fim "$1"; }
  for m in $MODELOS; do usa "$m"; id=
    for i in $(seq 1 60); do
      id=$(curl -s -m 5 http://127.0.0.1:10100/inference/v1/models | grep -oE '"id": ?"[^"]*"' | sed -E 's/^"id": ?"//; s/"$//' | acha_id)
      [ -n "$id" ] && break; sleep 2; done
    "$MAG" models list --all > logs/magnitude-modelos.txt 2>&1
    [ -n "$id" ] || { registra "$m-magnitude" erro etapa "modelo não reconhecido (logs/magnitude-modelos.txt)"; cat logs/magnitude-modelos.txt; continue; }
    "$MAG" models context "$id" "$((CTX/1024))k" 2>&1 | tee "logs/$m-magnitude-contexto.txt"
    mag_roda "$m-magnitude-auto" auto completo; mag_roda "$m-magnitude-sem-acelerador" none geracao
  done
  cp -r "$HOME/.magnitude/logs" logs/magnitude-internos 2>/dev/null; para; }

# Um modelo de cada vez, nos dois motores: se o tempo acabar, o que terminou já tem comparação.
testa(){ local lista=$MODELOS x e; for x in $lista; do MODELOS=$x; for e in $ORDEM; do $e; done; pacote >/dev/null; done; MODELOS=$lista; }
extras(){ local x livre
  for x in $EXTRAS; do cabe "$x" || continue; usa "$x"
    livre=$(df -BG --output=avail "$W" | tail -1 | tr -dc 0-9); [ "$livre" -ge 40 ] || { log "sem disco para $x: $livre GB"; continue; }
    log "baixando $x"; timeout "$(corta 1200)" hf download "$REPO_HF" "${INCLUI[@]}" --local-dir "$D" > "logs/download-$x.log" 2>&1 || { registra "$x" erro etapa "download"; continue; }
    MODELOS=$x testa; done; }
pacote(){ tar czf resultados-magnitude-4090.tar.gz results.jsonl gpu.txt notas logs && ls -l resultados-magnitude-4090.tar.gz && sha256sum resultados-magnitude-4090.tar.gz; }

case "${1:-}" in
  confere) confere;; prep) prep;; testa) testa;; extras) extras;; llamacpp) llamacpp;; magnitude) magnitude;; pacote) pacote;;
  *) echo "etapa desconhecida: $1"; exit 2;;
esac
echo "== resultados =="; cat results.jsonl 2>/dev/null; exit 0
