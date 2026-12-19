S="$SCRATCH"; T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal
W="$S/wt-testes/BateriaTestes"; R="$W/resultados/rx6600-windows"; mkdir -p "$R/v1" "$R/v2-curta" "$R/v2-longa"
export TIMEOUT_S=180 PYTHON_EXE="$APPDATA/uv/python/cpython-3.13.15-windows-x86_64-none/python.exe" PORT=18995
L=/c/llama-engines/vulkan-b13002/llama-server.exe; MIN=9
# velocidade das últimas respostas: Strata pelo log do servidor, llama.cpp pelo timings
vel(){ if [ -n "$LOGS" ]; then grep -oE 'done: [0-9]+ tokens in [0-9.]+ s \([0-9.]+ tok/s\)' "$LOGS" | tail -3 | grep -oE '\([0-9.]+' | tr -d '(' | awk '{s+=$1;n++}END{if(n)printf "%.1f",s/n; else print ""}'; else cat "$S/qual/tg.txt" 2>/dev/null; fi; }
lenta(){ v=$(vel); [ -n "$v" ] && awk "BEGIN{exit !($v<$MIN)}"; }
roda(){ nome=$1; arq=$2; shift 2; [ -s "$arq" ] && { echo "  $nome já feito"; return 0; }
 env "$@" OUT="$arq" node "${BAT[@]}" > "$S/qual/$slug-$nome.txt" 2>&1 & BP=$!
 while kill -0 $BP 2>/dev/null; do sleep 30; if lenta; then kill $BP; echo "  $nome ABORTADO: $(vel) tok/s < $MIN"; echo "{\"abortado\":\"baixa velocidade\",\"tok_s\":$(vel)}" > "$arq"; return 1; fi; done
 echo "  $nome: $(grep -m1 '^Resumo' "$S/qual/$slug-$nome.txt" | cut -c1-110)"; }
baterias(){ slug=$1; echo "## $slug (sonda: $(vel) tok/s)"; if lenta; then echo "  ABORTADO na sonda: $(vel) tok/s < $MIN — não usável"; for d in v1 v2-curta v2-longa; do [ -s "$R/$d/$slug.json" ] || echo "{\"abortado\":\"baixa velocidade\",\"tok_s\":$(vel)}" > "$R/$d/$slug.json"; done; return; fi
 BAT=("$W/bateria-testes.js"); roda v1 "$R/v1/$slug.json" A=1 || return
 BAT=("$W/v2/bateria-v2.js"); roda v2c "$R/v2-curta/$slug.json" NIVEL=curta || return
 roda v2l "$R/v2-longa/$slug.json" TIMEOUT_S=300 NIVEL=longa CTX_LONGO=16k,24k; }
sonda(){ for k in 1 2; do curl -s 127.0.0.1:$1/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/short.json -o $S/qual/sonda.json; done
 [ -z "$LOGS" ] && node -e "const t=require('$S/qual/sonda.json').timings||{};process.stdout.write((t.predicted_per_second||0).toFixed(1))" > $S/qual/tg.txt; }
for x in qwen36:Qwen3.6-35B-A3B-UD-Q4_K_M-strata-256K ornith:Ornith-1.5-35B-A3B-I-Compact-strata-256K lfm25:LFM2.5-24B-A2B-UD-Q4_K_XL-strata-128K qwen4-128k:Qwen4-35B-A3B-UD-IQ4_XS-strata-512K gemma4:gemma-4-26B-A4B-qat-q4_0-strata-256K inkling2:Inkling-2-Mini-UD-Q4_K_M-strata-512K; do
 c=${x%%:*}; slug=${x#*:}; cd $T; N=$(node -e "const j=JSON.parse(require('fs').readFileSync('strata-$c-rx6600.json'));console.log(j.args[j.args.indexOf('--max-context')+1])")
 LOGS="$S/qual/$slug-server2.log"; STRATA_WDDM_MARGIN_MIB=256 .venv/Scripts/python.exe serve/server.py --engine strata --config strata-$c-rx6600.json --host 127.0.0.1 --port 18996 > "$LOGS" 2>&1 & SP=$!
 node "$S/qual/props-proxy.js" 18995 18996 $N "$slug" & PP=$!
 for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && break; sleep 3; done
 sonda 18996; baterias $slug; kill $SP $PP; wait $SP $PP 2>/dev/null; sleep 5; done
LOGS=""; slug=Qwen3-Coder-30B-A3B-Q4_K_M-llamacpp-32K
$L -m K:/models/Qwen3-Coder-30B-A3B-Instruct-Q4_K_M-GGUF/Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf -dev Vulkan0 -fit off -ncmoe 32 -c 32768 -ctk q4_0 -ctv q4_0 -fa on -b 2048 -ub 2048 --jinja --port 18995 > "$S/qual/coder-server.log" 2>&1 & LP=$!
for i in $(seq 1 150); do curl -s 127.0.0.1:18995/health | grep -q ok && break; sleep 2; done
sonda 18995; baterias $slug; kill $LP; wait $LP 2>/dev/null
