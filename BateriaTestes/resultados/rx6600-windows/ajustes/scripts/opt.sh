S="$SCRATCH"
T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal; cd $T; L=/c/llama-engines/vulkan-b13002/llama-server.exe
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
run(){ tag=$1; cfg=$2; shift 2; node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('$cfg'));c.args.push(...process.argv.slice(1));fs.writeFileSync('ctx-tmp.json',JSON.stringify(c))" -- "$@"
 STRATA_WDDM_MARGIN_MIB=256 timeout 1500 .venv/Scripts/python.exe serve/server.py --engine strata --config ctx-tmp.json --host 127.0.0.1 --port 18996 > $S/o-$tag.log 2>&1 & SP=$!
 OK=0; for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && OK=1 && break; kill -0 $SP 2>/dev/null || break; sleep 3; done; fr=$(free)
 [ $OK = 1 ] && for q in short long short long2; do curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$q.json -o /dev/null; done
 kill $SP 2>/dev/null; wait $SP 2>/dev/null; sleep 3
 echo "$tag | ok=$OK livres=$fr | $(grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/o-$tag.log | sed -E 's/done: 300 tokens in ([0-9]+) s \(([0-9.]+) tok\/s\)/\2(\1s)/' | tr '\n' ' ') $(grep -i -m1 -E 'error|invalid|unknown' $S/o-$tag.log | cut -c1-100)"; }
Q=strata-qwen4-128k-rx6600.json; P=$S/qwen4.prof; rm -f $P
run base $Q
run perfil-grava $Q --expert-profile $P
run perfil-le $Q --expert-profile $P
run ram-todos $Q --ram-experts-mib -1
run kv-q8 $Q --kv q8_0
run vram-pool $Q --vram-pool
run draft-leve $Q --draft-head-q4 --draft-vocab-file data/draft_vocab.bin
run q36-base strata-qwen36-rx6600.json
run q36-janela6 strata-qwen36-rx6600.json --window 6
rm -f ctx-tmp.json
# conjuntos: revisor e decisor com menos threads
for th in 4 2; do $L -m C:/models/Kev-4B-GGUF/Kev-4B-Q8_0.gguf -dev none -t $th -c 4096 --port 18998 > $S/kev.log 2>&1 & KP=$!
 $L -m C:/models/gemma-4-E4B-it-GGUF/gemma-4-E4B-it-Q4_K_M.gguf -dev none -t $th -c 8192 --port 18997 > $S/rev.log 2>&1 & RP=$!
 for p in 18998 18997; do for i in $(seq 1 90); do curl -s 127.0.0.1:$p/health | grep -q ok && break; sleep 2; done; done
 run trio-t$th $Q
 curl -s 127.0.0.1:18997/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/req4.json -o $S/rv.json; node -e "const t=require('$S/rv.json').timings;console.log('  revisor t$th gen',t.predicted_per_second.toFixed(1))"
 t0=$(date +%s%N); curl -s 127.0.0.1:18998/completion -d '{"prompt":"ok?","n_predict":2}' -o /dev/null; echo "  decisao t$th $(( ($(date +%s%N)-t0)/1000000 )) ms"; kill $KP $RP; wait $KP $RP 2>/dev/null; done
