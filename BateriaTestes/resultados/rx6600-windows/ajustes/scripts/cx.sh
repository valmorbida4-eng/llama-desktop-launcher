M=$1
S="$SCRATCH"; T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal; cd $T; L=/c/llama-engines/vulkan-b13002/llama-server.exe
CF=strata-$M-rx6600.json
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
up(){ tag=$1; C=$2; shift 2; SA=(); CA=(); while [ $# -gt 0 ]; do if [ "$1" = "--parallel" ]; then SA+=("$1" "$2"); shift 2; else CA+=("$1"); shift; fi; done
 node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('$CF'));c.args[c.args.indexOf('--max-context')+1]='$C';c.args.push(...process.argv.slice(1));fs.writeFileSync('ctx-tmp.json',JSON.stringify(c))" -- "${CA[@]}"
 F0=$(free); STRATA_WDDM_MARGIN_MIB=256 timeout 1500 .venv/Scripts/python.exe serve/server.py --engine strata --config ctx-tmp.json --host 127.0.0.1 --port 18996 "${SA[@]}" > $S/cx-$M-$tag.log 2>&1 & SP=$!
 OK=0; for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && OK=1 && break; kill -0 $SP 2>/dev/null || break; sleep 3; done; F1=$(free); }
down(){ kill $SP 2>/dev/null; wait $SP 2>/dev/null; sleep 3; }
res(){ grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/cx-$M-$1.log | sed -E 's/done: 300 tokens in ([0-9]+) s \(([0-9.]+) tok\/s\)/\2(\1s)/' | tr '\n' ' '; grep -i -m1 -E 'error|unsupported|out of memory' $S/cx-$M-$1.log | cut -c1-120; }
ms(){ t0=$(date +%s%N); curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$1 -o /dev/null; echo $(( ($(date +%s%N)-t0)/1000000 )); }
for C in 131072 262144 524288 1048576; do tag=c$C; up $tag $C
 if [ $OK != 1 ]; then down; echo "$M $C | NAO CARREGOU | $(grep -i -m1 -E 'error|memory|exceed|max' $S/cx-$M-$tag.log | cut -c1-120)"; break; fi
 ms short.json >/dev/null; ms short.json >/dev/null; a=$(ms long.json); b=$(ms long2.json); down
 G=$(grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/cx-$M-$tag.log | tail -2 | grep -oE '\([0-9.]+' | tr -d '(' | tr '\n' ' ')
 node -e "const [g1,g2]='$G'.trim().split(' ').map(Number);const pp=[[$a,g1],[$b,g2]].map(([t,g])=>7011/Math.max(0.5,t/1000-300/g));const g=(g1+g2)/2,p=(pp[0]+pp[1])/2;console.log('$M $C | livre $F0 -> $F1 | geracao '+g.toFixed(1)+' | leitura '+p.toFixed(0)+' tok/s | equilibrada '+Math.sqrt(g*p).toFixed(1)+' | longos ${a}ms ${b}ms')"
done
rm -f ctx-tmp.json
