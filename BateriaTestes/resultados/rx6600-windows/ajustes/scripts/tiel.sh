S="$SCRATCH"; T=/c/PolyStrata-0.2.20/src/PolyStrata-0.2.20-poly.15/terminal; cd $T; L=/c/llama-engines/vulkan-b13002/llama-server.exe
CF=strata-tiel-rx6600.json; P=$S/tiel.profile
free(){ powershell -c '[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)'; }
up(){ tag=$1; C=$2; shift 2; SA=(); CA=(); while [ $# -gt 0 ]; do if [ "$1" = "--parallel" ]; then SA+=("$1" "$2"); shift 2; else CA+=("$1"); shift; fi; done
 node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('$CF'));c.args[c.args.indexOf('--max-context')+1]='$C';c.args.push(...process.argv.slice(1));fs.writeFileSync('ctx-tmp.json',JSON.stringify(c))" -- "${CA[@]}"
 F0=$(free); STRATA_WDDM_MARGIN_MIB=256 timeout 1500 .venv/Scripts/python.exe serve/server.py --engine strata --config ctx-tmp.json --host 127.0.0.1 --port 18996 "${SA[@]}" > $S/t-$tag.log 2>&1 & SP=$!
 OK=0; for i in $(seq 1 200); do curl -s 127.0.0.1:18996/v1/models | grep -q '"id"' && OK=1 && break; kill -0 $SP 2>/dev/null || break; sleep 3; done; F1=$(free); }
down(){ kill $SP 2>/dev/null; wait $SP 2>/dev/null; sleep 3; }
res(){ grep -oE 'done: 300 tokens in [0-9]+ s \([0-9.]+ tok/s\)' $S/t-$1.log | sed -E 's/done: 300 tokens in ([0-9]+) s \(([0-9.]+) tok\/s\)/\2(\1s)/' | tr '\n' ' '; grep -i -m1 -E 'error|unsupported|out of memory' $S/t-$1.log | cut -c1-120; }
run(){ tag=$1; up "$@"; [ $OK = 1 ] && for q in short long short long2; do curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/$q.json -o /dev/null; done; down; echo "$tag | ok=$OK livre $F0 -> $F1 | $(res $tag)"; }
# contexto
run ctx256k 262144
run ctx512k 524288
# otimizacoes (128K)
run base 131072
run vram-pool 131072 --vram-pool
run kv-q8 131072 --kv q8_0
run draft-leve 131072 --draft-head-q4 --draft-vocab-file data/draft_vocab.bin
run janela8 131072 --window 8
run perfil-grava 131072 --expert-profile $P
run perfil-le 131072 --expert-profile $P
run ram-todos 131072 --ram-experts-mib -1
# decisor
$L -m C:/models/Kev-4B-GGUF/Kev-4B-Q8_0.gguf -dev none -t 4 -c 4096 --port 18998 > $S/kev.log 2>&1 & KP=$!; for i in $(seq 1 90); do curl -s 127.0.0.1:18998/health | grep -q ok && break; sleep 2; done
run decisor 131072; t0=$(date +%s%N); curl -s 127.0.0.1:18998/completion -d '{"prompt":"ok?","n_predict":2}' -o /dev/null; echo "  decisao $(( ($(date +%s%N)-t0)/1000000 )) ms"; kill $KP; wait $KP 2>/dev/null
# sessoes
for N in 2 3; do up par$N 131072 --parallel $N; curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/short.json -o /dev/null
 t0=$(date +%s%N); for k in $(seq 1 $N); do node -e "const fs=require('fs');const j=JSON.parse(fs.readFileSync('$S/long.json'));j.messages[0].content='Sessao $k. '+j.messages[0].content;fs.writeFileSync('$S/p$k.json',JSON.stringify(j))"; curl -s 127.0.0.1:18996/v1/chat/completions -H "Content-Type: application/json" --data-binary @$S/p$k.json -o $S/o$k.json & CP+=($!); done; wait "${CP[@]}"; CP=()
 ms=$(( ($(date +%s%N)-t0)/1000000 )); down; echo "sessoes $N | ok=$OK | $N x 300 tokens em ${ms} ms = $(node -e "console.log((${N}*300/(${ms}/1000)).toFixed(1))") tok/s somados"; rm -f $S/o*.json; done
rm -f ctx-tmp.json
