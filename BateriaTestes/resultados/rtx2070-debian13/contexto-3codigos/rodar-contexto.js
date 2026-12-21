'use strict';
// Variante Linux do BateriaTestes/rodar-todos.js (v0.31.3) para a máquina com RTX 2070.
// Usa os módulos do launcher instalado (/opt) e os ajustes das combinações salvas (não os perfis Vulkan),
// sobe um servidor por vez, roda bateria-testes.js (sem alterações) e derruba o servidor.
const fs = require('node:fs'), path = require('node:path'), { spawn, spawnSync, execFileSync } = require('node:child_process');
const A = '/opt/Llama Desktop Launcher/resources/app.asar/build/app/';
const core = require(A + 'core'), params = require(A + 'params'), engines = require(A + 'engines');
const data = path.join(process.env.HOME, '.config/llama-desktop-launcher');
const config = JSON.parse(fs.readFileSync(path.join(data, 'settings.json'), 'utf8'));
const port = Number(process.env.PORT || 8350);
const here = __dirname, outDir = path.join(here, process.env.SAIDA || "resultados-contexto");
process.env.MIN_TG = process.env.MIN_TG || "9"; // abaixo disso a bateria aborta: o modelo não é usável
process.env.TIMEOUT_S = process.env.TIMEOUT_S_CONTEXTO || "2400"; // pergunta que passa disso conta como erro por tempo (v2 longa: 300)
const ORCAMENTO = ["--reasoning-budget", "1024", "--reasoning-budget-message", "Tempo de raciocínio esgotado. Vou responder agora."];
// Antes da bateria: 2 perguntas curtas para medir a geração. Abaixo de MIN_TG o modelo não é usável e é pulado.
async function preVelocidade(p) {
  const v = [];
  // As 2 primeiras só aquecem: o cache de especialistas do Qwen4 leva ~500 tokens para chegar à velocidade normal
  // (medido: 2,7 → 6 → 9 → 19 → 22 tok/s em perguntas seguidas). As 2 últimas são medidas.
  for (const [i, q] of ["Explique em um parágrafo o que é fotossíntese.", "Explique em um parágrafo como funciona um motor elétrico.", "Explique em um parágrafo o que é inflação.", "Explique em um parágrafo como funciona a internet."].entries()) {
    try {
      const r = await fetch(`http://127.0.0.1:${p}/v1/chat/completions`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: q }], max_tokens: 256, temperature: 0 }), signal: AbortSignal.timeout(180000) });
      const j = await r.json(); const t = j.timings?.predicted_per_second; if (i > 1 && t > 0) v.push(t);
    } catch (e) { }
  }
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null;
}
fs.mkdirSync(outDir, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const combo = name => { const c = (config.combinations || []).find(x => x.name === name); if (!c) throw Error('combinação não achada: ' + name); return c.main; };
const fullPath = file => { const p = Object.keys(config.engineProfiles).find(k => path.basename(k) === file); if (!p) throw Error('modelo sem perfil: ' + file); return p; };
const cudaDir = config.engineDir;

function vramUsed() { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim()); } catch { return -1; } }

function command(run) {
  let modelFile, engine, settings;
  if (run.raw) { // modelo sem perfil no launcher: argumentos medidos no ajuste (tune_solo.py)
    const args = ["-m", path.join(process.env.HOME, "Models/GGUF", run.raw.file), ...run.raw.args, "--alias", "modelo-local", "--host", "127.0.0.1", "--port", String(port), "--parallel", String(run.parallel || 1), ...(run.extraArgs || [])];
    return { file: path.join(cudaDir, "llama-server"), args, cwd: cudaDir, env: { LD_LIBRARY_PATH: [cudaDir, core.nvidiaLibraryPath?.()].filter(Boolean).join(":") }, engine: "cuda b13023", settings: {} };
  }
  if (run.combo) { const m = combo(run.combo); modelFile = m.model.file; engine = m.model.engine; settings = { ...m.settings }; }
  else { modelFile = run.file; engine = 'llamacpp'; settings = run.settings(); }
  if (engine === 'strata') {
    const model = { path: path.join(config.strataDir, modelFile), engine: 'strata' };
    const c = engines.serverCommand(model, settings, { host: '127.0.0.1', port, parallel: 1, strataDir: config.strataDir });
    return { file: c.file, args: c.args, cwd: c.cwd, env: c.env || {}, engine: 'strata', settings };
  }
  const args = [...core.argsForModel({ path: fullPath(modelFile) }, settings, 'server', port, { host: '127.0.0.1', parallel: run.parallel }), ...(run.extraArgs || [])];
  const libs = [cudaDir, core.nvidiaLibraryPath?.()].filter(Boolean).join(':');
  return { file: path.join(cudaDir, 'llama-server'), args, cwd: cudaDir, env: { ...params.llamaEnv(settings), LD_LIBRARY_PATH: libs }, engine: 'cuda b13023', settings };
}


const K=1024;
// Janela por modelo: cada uma sobe o servidor com -c W e pede um prompt de ~90% de W.
const RUNS = [
  { slug: "Qwen4-35B-A3B-UD-IQ4_XS-cache-especialistas", combo: "Qwen4 sozinho (2 sessões × 64K, cache de especialistas)", janelas: [32*K,64*K,128*K,256*K] },
  { slug: "Ornith-1.5-35B-A3B-I-Compact-cache-especialistas", raw: RAW("Ornith-1.5-35B-A3B-I-Compact-64K-cache-especialistas"), janelas: [32*K,64*K,128*K,256*K] },
  { slug: "Tiel-Coder-35B-A3B-IQ3_XXS-cache-especialistas", raw: RAW("Tiel-Coder-35B-A3B-IQ3_XXS-64K-cache-especialistas"), janelas: [32*K,64*K,128*K,256*K] },
  { slug: "Inkling-2-Mini-IQ3_S-PolyStrata", poly: true, janelas: [128*K] , alvos: [29000,58000,118000] },
  // Complementos (rodar com SO=...): Qwen4 com o perfil de 1 sessão 128K e Inkling com cache de contexto q8_0.
  { slug: "Qwen4-35B-A3B-UD-IQ4_XS-LoRA-1-sessao", combo: "Qwen4 LoRA sozinho (1 sessão, 128K)", janelas: [128*K,256*K] },
  { slug: "Inkling-2-Mini-IQ3_S-PolyStrata-kv-q8_0", poly: true, kv: "q8_0", janelas: [256*K], alvos: [29000,58000,118000,236000] },
  { slug: "gemma-4-E4B-it-Q4_K_M", raw: RAW("gemma-4-E4B-it-Q4_K_M-32K-f16"), janelas: [32*K,64*K,128*K] },
  { slug: "gemma-4-26B-q4_0", raw: RAW("gemma-4-26B-q4_0-32K-fit-q4"), janelas: [32*K,64*K,128*K] },
  { slug: "LFM2.5-8B-A1B-Q4_K_M", raw: RAW("LFM2.5-8B-A1B-Q4_K_M-32K-f16"), janelas: [32*K,64*K,128*K] },
  { slug: "Qwen3-Coder-30B-A3B-Instruct-Q2_K", combo: "Qwen3-Coder-30B sozinho (64K)", janelas: [32*K,64*K,128*K] },
  { slug: "Qwen3-4B-Q4_K_M", combo: "Qwen3-4B sozinho (32K, cache f16)", janelas: [32*K] },
  { slug: "Qwen2.5-Coder-7B-Instruct-Q4_K_M", combo: "Qwen2.5-Coder-7B sozinho (32K, cache f16)", janelas: [32*K] },
  { slug: "Jan-Nano-2x4B-Q4_K_M", combo: "Jan-Nano sozinho (16K, cache f16)", janelas: [16*K,32*K] },
];
function RAW(slug){ const t=fs.readFileSync(path.join(here,"rodar-linux.js"),"utf8"); const l=t.split("\n").find(x=>x.includes("slug: \""+slug+"\"")||x.includes("slug: '"+slug+"'")); if(!l) throw Error("sem raw: "+slug); return eval("({"+l.slice(l.indexOf("raw:"),l.lastIndexOf("}")).replace(/,\s*$/,"")+"})").raw; }
function comJanela(run,W){
  if (run.raw) { const a=[...run.raw.args]; a[a.indexOf("-c")+1]=String(W);
    if (W>32*K && a.includes("-ngl")) { a.splice(a.indexOf("-fit"),2,"-fit","on"); a.splice(a.indexOf("-ngl"),2); }
    return { ...run, raw: { ...run.raw, args: a }, parallel: 1 }; }
  return { ...run, parallel: 1, janela: W };
}
const comboOrig = combo;
function cmdDe(run){
  if (run.poly) { const base=path.join(process.env.HOME,".local/share/polystrata/launcher"); const cfg=JSON.parse(fs.readFileSync(path.join(base,"strata-inkling-2-mini-poly.json"),"utf8"));
    cfg.args[cfg.args.indexOf("--max-context")+1]=String(run.janela); if(run.kv) cfg.args.push("--kv",run.kv); const f=path.join(base,"strata-inkling-2-mini-poly-contexto.json"); fs.writeFileSync(f,JSON.stringify(cfg,null,1));
    return { file: path.join(base,".venv/bin/python"), args: ["serve/server.py","--engine","strata","--config",f,"--host","127.0.0.1","--port",String(port)], cwd: base, env: {}, engine: "PolyStrata poly.16" }; }
  if (run.combo) { const m=comboOrig(run.combo); const s={...m.settings, context:String(run.janela)};
    const args=[...core.argsForModel({ path: fullPath(m.model.file) }, s, "server", port, { host: "127.0.0.1", parallel: 1 })];
    const libs=[cudaDir, core.nvidiaLibraryPath?.()].filter(Boolean).join(":");
    return { file: path.join(cudaDir,"llama-server"), args, cwd: cudaDir, env: { ...params.llamaEnv(s), LD_LIBRARY_PATH: libs }, engine: "cuda b13023" }; }
  return command(run);
}
async function umaJanela(run,W){
  const r=comJanela(run,W); const cmd=cmdDe(run.poly?{...r,janela:W}:r);
  if (vramUsed()>600) { console.log("=== "+run.slug+" "+W/K+"K · PULADO: GPU ocupada"); return { parar:true }; }
  const tag=run.slug+"-"+(W/K)+"K"; const log=path.join(outDir,tag+".server.log");
  fs.writeFileSync(log,"motor: "+cmd.engine+"\ncmd: "+cmd.file+" "+cmd.args.join(" ")+"\n");
  const child=spawn(cmd.file,cmd.args,{cwd:cmd.cwd,env:{...process.env,...cmd.env},detached:true});
  for (const s of [child.stdout,child.stderr]) s.on("data",d=>fs.appendFileSync(log,d));
  let exited=null; child.on("exit",c=>{exited="saiu com código "+c;});
  const t0=Date.now(); let ready=false;
  for (let i=0;i<900&&!exited;i++){ await sleep(1000); try{ if((await fetch("http://127.0.0.1:"+port+"/health")).ok){ready=true;break;} }catch{} }
  const out=path.join(outDir,run.slug+".jsonl"); let parar=false;
  console.log("\n=== "+tag+" · "+cmd.engine+" · carga "+((Date.now()-t0)/1000).toFixed(0)+"s · VRAM "+vramUsed()+" MiB"+(ready?"":" · FALHOU "+(exited||"tempo esgotado")));
  if (!ready) { fs.appendFileSync(out,JSON.stringify({rotulo:tag,janela:W,erro:"carga falhou: "+(exited||"tempo esgotado")})+"\n"); parar=true; }
  else {
    const alvos=run.alvos||[Math.round(W*0.9)];
    const antes=fs.existsSync(out)?fs.readFileSync(out,"utf8").split("\n").filter(Boolean).length:0;
    let pico=0; const w=setInterval(()=>{pico=Math.max(pico,vramUsed());},5000);
    await new Promise(res=>spawn(process.execPath,[path.join(here,"contexto-3codigos.js")],{stdio:"inherit",env:{...process.env,PORT:String(port),ALVOS:alvos.join(","),OUT:out,ROTULO:run.slug+" "+cmd.engine+" janela "+(W/K)+"K",...(run.poly?{CPT:"3.0"}:{})}}).on("exit",res));
    clearInterval(w);
    const novas=fs.readFileSync(out,"utf8").split("\n").filter(Boolean).slice(antes).map(l=>JSON.parse(l));
    for (const n of novas) console.log("--- alvo "+n.alvo_tokens+": passou="+n.passou+" achados="+JSON.stringify(n.achados)+" leitura="+n.leitura_toks+" ttft="+n.tempo_ate_1o_token_s+" tg_cheia="+n.geracao_janela_cheia_toks+(n.abortado?" ABORTADO "+n.abortado:"")+(n.erro?" ERRO "+n.erro:"")+" vramPico="+pico);
    if (!novas.length || novas.some(n=>!n.passou||n.abortado||n.erro||n.abaixo_do_minimo)) parar=true;
  }
  try{process.kill(-child.pid,"SIGTERM");}catch{} for(let i=0;i<40&&!exited;i++) await sleep(500);
  if(!exited){try{process.kill(-child.pid,"SIGKILL");}catch{} await sleep(2000);}
  return { parar };
}
(async()=>{ fs.mkdirSync(outDir,{recursive:true}); const so=String(process.env.SO||"").split(",").filter(Boolean);
  for (const r of RUNS){ if(so.length&&!so.includes(r.slug)) continue; try{fs.unlinkSync(path.join(outDir,r.slug+".jsonl"));}catch{}
    for (const W of r.janelas){ if(process.env.SECO){ const rr=comJanela(r,W); const c=cmdDe(r.poly?{...rr,janela:W}:rr); console.log(r.slug,W/K+"K",c.engine,c.args.join(" ").replace(/\/home\/ti/g,"~")); continue; } const x=await umaJanela(r,W); if(x.parar) break; } }
  console.log("\nFIM"); })().catch(e=>{console.error("FALHA",e.stack||e);process.exitCode=1;});
