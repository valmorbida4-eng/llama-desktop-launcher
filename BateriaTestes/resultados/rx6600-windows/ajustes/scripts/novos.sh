S="$SCRATCH"; T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal; cd $T; L=/c/llama-engines/vulkan-b13002/llama-server.exe
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
run(){ tag=$1; cfg=$2; C=$3; shift 3; node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('$cfg'));c.args[c.args.indexOf('--max-context')+1]='$C';c.args.push(...process.argv.slice(1));fs.writeFileSync('ctx-tmp.json',JSON.stringify(c))" -- "$@"
 f0=$(free); STRATA_WDDM_MARGIN_MIB=256 timeout 1500 .venv/Scripts/python.exe serve/server.py --engine strata --config ctx-tmp.json --host 127.0.0.1 --port 18996 > $S/n-$tag.log 2>&1 & SP=$!
 OK=0; for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && OK=1 && break; kill -0 $SP 2>/dev/null || break; sleep 3; done; f1=$(free)
 [ $OK = 1 ] && for q in short long short long2; do curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$q.json -o /dev/null; done
 kill $SP 2>/dev/null; wait $SP 2>/dev/null; sleep 3
 echo "$tag | ok=$OK livre antes $f0 / carregado $f1 | $(grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/n-$tag.log | sed -E 's/done: 300 tokens in ([0-9]+) s \(([0-9.]+) tok\/s\)/\2(\1s)/' | tr '\n' ' ') $(grep -i -m1 -E 'error|unsupported' $S/n-$tag.log | cut -c1-120)"; }
for t in lfm25 tiel ornith; do run $t-32k strata-$t-rx6600.json 32768; run $t-128k strata-$t-rx6600.json 131072; done
rm -f ctx-tmp.json
for x in "lfm25|K:/models/LFM2.5-24B-A2B-GGUF/LFM2.5-24B-A2B-UD-Q4_K_XL.gguf" "tiel|K:/models/Tiel-Coder-35B-A3B-GGUF/Tiel-Coder-35B-A3B-MTP-UD-Q3_K_XL.gguf" "ornith|K:/models/Ornith-1.5-35B-A3B-GGUF/Ornith-1.5-35B-A3B-APEX-MTP-I-Compact.gguf"; do IFS='|' read t m <<< "$x"
 f0=$(free); $L -m "$m" -dev Vulkan0 -fit on -c 32768 -fa on -b 2048 -ub 2048 --port 18999 > $S/lc-$t.log 2>&1 & P=$!; ok=0; for i in $(seq 1 150); do curl -s 127.0.0.1:18999/health | grep -q ok && ok=1 && break; kill -0 $P 2>/dev/null || break; sleep 2; done; f1=$(free); r=""
 [ $ok = 1 ] && for q in short long short; do curl -s 127.0.0.1:18999/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$q.json -o $S/r.json; r="$r $(node -e "const t=require('$S/r.json').timings||{};process.stdout.write((t.prompt_per_second||0).toFixed(0)+'/'+(t.predicted_per_second||0).toFixed(1))")"; done
 kill $P 2>/dev/null; wait $P 2>/dev/null; sleep 2; echo "llama.cpp $t 32K fit | ok=$ok livre antes $f0 / carregado $f1 | pp/tg: $r"; done
