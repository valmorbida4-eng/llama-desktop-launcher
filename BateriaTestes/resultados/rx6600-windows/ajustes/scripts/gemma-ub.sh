S="$SCRATCH"; W="$S/wt-testes/BateriaTestes"; R="$W/resultados/rx6600-windows/gemma26b-contexto"; mkdir -p "$R"
L=/c/llama-engines/vulkan-b13002/llama-server.exe; M=/c/models/gemma-4-26B-A4B-it-QAT-GGUF/gemma-4-26B_q4_0-it.gguf
export PYTHON_EXE="$APPDATA/uv/python/cpython-3.13.15-windows-x86_64-none/python.exe" PORT=18995
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
for C in 32768 65536; do f0=$(free); $L -m $M -dev Vulkan0 -fit on -c $C -fa on -b 2048 -ub 512 -ctk q8_0 -ctv q8_0 --jinja --port 18995 > $S/qual/gemma-ub-$C.log 2>&1 & LP=$!
 for i in $(seq 1 150); do curl -s 127.0.0.1:18995/health | grep -q ok && break; kill -0 $LP 2>/dev/null || break; sleep 2; done; f1=$(free)
 curl -s 127.0.0.1:18995/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/short.json -o $S/qual/r.json; tg=$(node -e "console.log((require('$S/qual/r.json').timings||{}).predicted_per_second?.toFixed(1))")
 NIVEL=longa CTX_LONGO=16k,24k TIMEOUT_S=300 ONLY=x-contexto-16k,x-contexto-24k OUT="$R/ub512-kvq8-$C.json" node "$W/v2/bateria-v2.js" > $S/qual/gemma-ub-$C.txt 2>&1
 echo "ctx $C | livre $f0 -> $f1 | geracao $tg tok/s | $(grep -E '^(OK|XX|ER|CT) ' $S/qual/gemma-ub-$C.txt | cut -c1-110 | tr '\n' ';') | device lost: $(grep -c 'device lost' $S/qual/gemma-ub-$C.log)"
 kill $LP 2>/dev/null; wait $LP 2>/dev/null; sleep 5; done
