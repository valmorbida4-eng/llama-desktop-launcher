M=$1
S="$SCRATCH"; T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal; cd $T; L=/c/llama-engines/vulkan-b13002/llama-server.exe
CF=strata-$M-rx6600.json; P=$S/$M.profile
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
up(){ tag=$1; C=$2; shift 2; SA=(); CA=(); while [ $# -gt 0 ]; do if [ "$1" = "--parallel" ]; then SA+=("$1" "$2"); shift 2; else CA+=("$1"); shift; fi; done
 node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('$CF'));c.args[c.args.indexOf('--max-context')+1]='$C';c.args.push(...process.argv.slice(1));fs.writeFileSync('ctx-tmp.json',JSON.stringify(c))" -- "${CA[@]}"
 F0=$(free); STRATA_WDDM_MARGIN_MIB=256 timeout 1500 .venv/Scripts/python.exe serve/server.py --engine strata --config ctx-tmp.json --host 127.0.0.1 --port 18996 "${SA[@]}" > $S/e1-$M-$tag.log 2>&1 & SP=$!
 OK=0; for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && OK=1 && break; kill -0 $SP 2>/dev/null || break; sleep 3; done; F1=$(free); }
down(){ kill $SP 2>/dev/null; wait $SP 2>/dev/null; sleep 3; }
res(){ grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/e1-$M-$1.log | sed -E 's/done: 300 tokens in ([0-9]+) s \(([0-9.]+) tok\/s\)/\2(\1s)/' | tr '\n' ' '; grep -i -m1 -E 'error|unsupported|out of memory' $S/e1-$M-$1.log | cut -c1-120; }
run(){ tag=$1; up "$@"; [ $OK = 1 ] && for q in short long short long2; do curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$q.json -o /dev/null; done; down; echo "$tag | ok=$OK livre $F0 -> $F1 | $(res $tag)"; }
run base 131072
run vram-pool 131072 --vram-pool
run kv-q8 131072 --kv q8_0
run janela4 131072 --window 4
run janela8 131072 --window 8
run perfil-grava 131072 --expert-profile $P
run perfil-le 131072 --expert-profile $P
run ram-todos 131072 --ram-experts-mib -1
rm -f ctx-tmp.json
