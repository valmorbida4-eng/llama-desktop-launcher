#!/usr/bin/env python3
# Principal no PolyStrata (placa) + decisor lev (processador), aberto com o mesmo comando do launcher 0.44. Sem revisor.
import os,sys,json,time,glob,threading,subprocess as sp,urllib.request as u
from concurrent.futures import ThreadPoolExecutor as TP
T=os.path.expanduser("~/muse-teste");sys.path.insert(0,T)
import noite; from noite import *
D=B+"/PolyStrata-0.2.20-poly.17/terminal"; SAI=T+"/combo-poly.jsonl"; SSD=T+"/ssd/Qwen4-Unsloth-IQ4/Qwen4-35B-A3B-Unsloth-UD-IQ4_XS-2-sessoes-16K-00001-of-00002.gguf"
M={"qwen4":("Qwen4-35B",SSD,W),"tiel":("Tiel-Coder-35B",G+"/"+MOD["tiel"],W),"ornith":("Ornith-1.5-35B",G+"/"+MOD["ornith"],W)}
F=[(1,131072),(2,65536),(2,131072)]
DEC=["-m",G+"/lev-Q4_K_M.gguf","-c","32768","-b","32768","-ub","512","--alias","decisor","-dev","none","-ngl","0"]
def cfg(m,np,ctx):
    base=json.load(open(sorted(glob.glob(f"{T}/logs/poly-{m}-*.json"),key=os.path.getmtime)[-1])); f=f"{D}/strata-{M[m][0].lower()}-poly17-{np}x{ctx//1024}k.json"
    c=dict(model_name=M[m][0].lower(),exe=base["exe"],cwd=base["cwd"],args=["--model",M[m][1],"--max-context",str(ctx)]+M[m][2],tokenizer=base["tokenizer"],lib_dirs=base["lib_dirs"])
    if np>1: c["parallel"]=np
    json.dump(c,open(f,"w"),indent=1); return f
def sobe(cmd,porta,log,cwd,env,lim=600):
    p=sp.Popen(cmd,cwd=cwd,stdout=open(log,"w"),stderr=sp.STDOUT,stdin=sp.DEVNULL,env={**os.environ,**env},start_new_session=True);t=time.time()
    while p.poll() is None and time.time()-t<lim:
        try:
            if u.urlopen(f"http://127.0.0.1:{porta}/health",timeout=2).status==200: return p,round(time.time()-t)
        except Exception: time.sleep(1)
    desce(p); raise RuntimeError(f"não subiu: {open(log,errors='replace').read()[-400:]}")
def desce(p):
    if p is None or p.poll() is not None: return
    p.terminate()
    try: p.wait(45)
    except sp.TimeoutExpired: os.killpg(p.pid,9); p.wait()
def pede(q,n=192):
    b=json.dumps(dict(model="x",messages=[dict(role="user",content=q)],max_tokens=n,temperature=0,stream=True,stream_options=dict(include_usage=True))).encode();t0=time.time();t1=tf=None;k=None;c=0
    for l in u.urlopen(u.Request("http://127.0.0.1:8350/v1/chat/completions",b,{"content-type":"application/json"}),timeout=600):
        if not l.startswith(b"data:") or b"[DONE]" in l: continue
        j=json.loads(l[5:]);k=(j.get("usage") or {}).get("completion_tokens") or k;d=(j.get("choices") or [{}])[0].get("delta") or {}
        if d.get("content") or d.get("reasoning_content") or d.get("reasoning"): t1=t1 or time.time();tf=time.time();c+=1
    if not t1: raise RuntimeError("resposta vazia")
    return dict(tps=round(((k or c)-1)/max(tf-t1,.01),1),espera=round(t1-t0,2),tokens=k or c)
def decide():
    b=json.dumps({"state":"Chegou um caminhão com soja a 18% de umidade. O limite de recebimento sem desconto é 14%.","questions":{"teste":{"type":"choice","instructions":"O que fazer com a carga?","criteria":{"receber sem desconto":"umidade dentro do limite","aplicar desconto":"umidade acima do limite"}}}}).encode();t=time.time()
    r=json.load(u.urlopen(u.Request("http://127.0.0.1:8352/v1/systemone",b,{"content-type":"application/json"}),timeout=300));return round(time.time()-t,2),r["answers"]["teste"].get("choice")
Q=["Explique em um parágrafo o que é fotossíntese.","Explique em um parágrafo como funciona um motor elétrico.","Escreva em Python uma função que soma os números pares de uma lista.","Explique em um parágrafo como funciona a internet."]
md=lambda a:sorted(a)[len(a)//2]
class Olho:
    def __enter__(s):
        s.v=s.t=0;s.r=99;s.on=True;s.w=threading.Thread(target=s.go,daemon=True);s.w.start();return s
    def go(s):
        while s.on:
            try: s.v=max(s.v,nv("memory.used"));s.t=max(s.t,nv("temperature.gpu"));s.r=min(s.r,round(int([l for l in open("/proc/meminfo") if l.startswith("MemAvailable")][0].split()[1])/1048576,1))
            except Exception: pass
            time.sleep(1)
    def __exit__(s,*a): s.on=False
def roda(m,np,ctx,cheio=0):
    nome=f"{M[m][0]} + decisor · {np} × {ctx//1024}K";f=cfg(m,np,ctx);d=dict(quando=time.strftime("%F %T"),combo=nome,modelo=m,conexoes=np,ctx=ctx,motor="PolyStrata 0.2.20-poly.17",config=os.path.basename(f),args=" ".join(M[m][2]));P=L=None
    with Olho() as o:
        try:
            if nv("memory.used")>600: raise RuntimeError("placa ocupada")
            for a in glob.glob(M[m][1].replace("00001-of","0000?-of")): sp.run(["cat",a],stdout=sp.DEVNULL)
            P,d["carga_s"]=sobe([D+"/.venv/bin/python","serve/server.py","--engine","strata","--config",f,"--host","127.0.0.1","--port","8350"],8350,f"{T}/logs/combo-poly-{m}-{np}x{ctx//1024}.log",D,{})
            L,_=sobe([X+"/llama-server"]+DEC+["--host","127.0.0.1","--port","8352"],8352,f"{T}/logs/combo-poly-lev.log",G,{"LD_LIBRARY_PATH":LIBS})
            j=json.load(u.urlopen("http://127.0.0.1:8350/v1/models",timeout=10))["data"][0];d["ctx_servidor"]=j.get("context_length")
            for q in Q*2: pede(q)
            d["sozinho"]=[pede(q)["tps"] for q in Q*2];d["mediana"]=md(d["sozinho"]);r=[decide() for _ in range(4)][1:];d["decisor_s"]=md([x[0] for x in r]);d["escolha"]=r[0][1]
            J=[]
            for k in range(3):
                with TP(np+1) as p:
                    a=[p.submit(pede,Q[(k+i)%4]) for i in range(np)];b=p.submit(decide);J.append(dict(cada=[x.result()["tps"] for x in a],espera=[x.result()["espera"] for x in a],decisor=b.result()[0]))
            d["juntos_com_decisor"]=J
            if np>1:
                J=[]
                for k in range(3):
                    with TP(np) as p: r=list(p.map(pede,[Q[(k+i)%4] for i in range(np)]));J.append(dict(cada=[x["tps"] for x in r],espera=[x["espera"] for x in r]))
                d["juntos"]=J
            if cheio:
                out=T+"/combo-poly-contexto.jsonl";node("contexto-3codigos/contexto-3codigos.js",out,{"ALVOS":str(cheio),"MIN_RAM_GB":"0","CPT":"2.72","TIMEOUT_S":"1800","ROTULO":nome+" cheio"},"combo-poly-ctx")
                j=json.loads(open(out).read().strip().split("\n")[-1]);d["cheio"]=dict(rotulo=j["rotulo"],codigos=sum(map(bool,j["achados"])),prompt=j["prompt_tokens"],leitura=j["leitura_toks"],resposta=j["geracao_janela_cheia_toks"],erro=j["erro"]);d["decisor_depois_s"]=decide()[0]
        except Exception as e: d["erro"]=f"{type(e).__name__} {str(e)[:400]}"
        finally: desce(L);desce(P);time.sleep(3)
    d.update(vram=o.v,temp=o.t,ram_livre_min=o.r,limite_w=nv("power.limit"));open(SAI,"a").write(json.dumps(d,ensure_ascii=False)+"\n");diz("COMBO",nome,json.dumps({k:v for k,v in d.items() if k in("erro","ctx_servidor","mediana","decisor_s","juntos","juntos_com_decisor","cheio","vram","ram_livre_min","temp","carga_s")},ensure_ascii=False));return d
if __name__=="__main__":
    while sp.run(["pgrep","-f","^python3 -u repete.py"],capture_output=True).returncode==0: time.sleep(5)
    if len(sys.argv)>1: m,np,ctx,ch=sys.argv[1:5];roda(m,int(np),int(ctx),int(ch))
    else:
        for m in M:
            for np,ctx in F: roda(m,np,ctx)
    print("FIM-COMBO",flush=True)
