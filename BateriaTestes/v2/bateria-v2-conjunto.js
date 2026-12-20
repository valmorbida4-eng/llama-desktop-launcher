'use strict';
// Bateria v2 de validação de modelos locais (llama-server, API OpenAI em 127.0.0.1:PORT).
// Dois níveis: NIVEL=curta (triagem, 12 perguntas) e NIVEL=longa (as 12 curtas + 13 longas = 25).
// CTX_LONGO=16k|24k acrescenta leitura de contexto grande (só roda se o n_ctx do servidor comportar).
// DRY=1 lista os testes sem chamar o servidor. AUTOTESTE=1 confere os corretores com respostas de exemplo.
// A correção olha a resposta FINAL (linha "Resposta: ..." ou a última linha), só o campo content
// (o raciocínio vem separado em reasoning_content) e separa "cortado" (finish=length) de "errado".
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawnSync}=require('node:child_process');
const NIVEL=String(process.env.NIVEL||'curta').toLowerCase()==='longa'?'longa':'curta';
const base=`http://127.0.0.1:${process.env.PORT||8080}`;
const out=process.env.OUT||path.join(process.cwd(),`resultado-v2-${NIVEL}.json`);
const MAX_PADRAO={curta:3000,longa:6000};
const MAX=Number(process.env.MAX_TOKENS||MAX_PADRAO[NIVEL]),TIMEOUT_S=Number(process.env.TIMEOUT_S||900);
const CTX_LONGO=String(process.env.CTX_LONGO||'0').toLowerCase().split(',').map(x=>x.trim()).filter(x=>x==='16k'||x==='24k');
const PYTHON_PADRAO=(process.env.APPDATA||'')+'\\uv\\python\\cpython-3.13.18-windows-x86_64-none\\python.exe';
const MARGEM_CTX=512,MAX_CTX_TESTE=2000,TOK_LINHA_PADRAO=42,CHARS_POR_TOKEN=3.5;

// ---------- HTTP ----------
// node:http em vez de fetch: o fetch do Node desiste se os cabeçalhos levam mais de 300 s.
function postJson(url,body){
  return new Promise((resolve,reject)=>{
    const data=Buffer.from(JSON.stringify(body));
    const req=http.request(url,{method:'POST',headers:{'content-type':'application/json','content-length':data.length,...(process.env.KEY?{authorization:'Bearer '+process.env.KEY}:{})}},res=>{
      let s='';res.setEncoding('utf8');res.on('data',d=>s+=d);
      res.on('end',()=>{try{resolve(JSON.parse(s));}catch(e){reject(Error(`resposta inválida (${res.statusCode}): ${s.slice(0,200)}`));}});
    });
    req.setTimeout(TIMEOUT_S*1000,()=>req.destroy(Error(`sem resposta em ${TIMEOUT_S}s`)));
    req.on('error',reject);req.end(data);
  });
}
async function chat(messages,extra={}){
  const t=Date.now();
  const j=await postJson(base+'/v1/chat/completions',{messages,max_tokens:MAX,temperature:0.3,...extra});
  const m=j.choices?.[0]?.message||{};
  return {secs:(Date.now()-t)/1000,content:m.content||'',reasoning:m.reasoning_content||'',toolCalls:m.tool_calls||[],
    finish:j.choices?.[0]?.finish_reason,tokens:j.usage?.completion_tokens||0,promptTokens:j.usage?.prompt_tokens||0,
    tg:j.timings?.predicted_per_second,pp:j.timings?.prompt_per_second,error:j.error?JSON.stringify(j.error):''};
}
// Conversa com ferramentas simuladas: devolve resultados prontos até o modelo parar de chamar (máx. 5 rodadas).
async function conversa(t,prompt,maxT){
  const messages=[{role:'user',content:prompt}],calls=[];
  const acc={secs:0,tokens:0,promptTokens:0,reasoning:'',content:'',finish:undefined,tg:undefined,pp:undefined,error:''};
  for(let i=0;i<5;i++){
    const r=await chat(messages,{tools:t.tools,max_tokens:maxT});
    acc.secs+=r.secs;acc.tokens+=r.tokens;acc.promptTokens+=r.promptTokens;acc.reasoning+=r.reasoning;
    acc.content=r.content;acc.finish=r.finish;acc.tg=r.tg||acc.tg;acc.pp=r.pp||acc.pp;acc.error=r.error;
    if(r.error||!r.toolCalls.length)break;
    messages.push({role:'assistant',content:r.content||'',tool_calls:r.toolCalls});
    for(const c of r.toolCalls){
      const f={name:c.function?.name,arguments:c.function?.arguments};calls.push(f);
      messages.push({role:'tool',tool_call_id:c.id,content:JSON.stringify(t.simular(f.name,args(f)))});
    }
  }
  return {...acc,calls};
}

// ---------- Utilitários de correção ----------
const norm=s=>String(s??'').toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const semThink=s=>String(s??'').replace(/<think>[\s\S]*?<\/think>/gi,'');
// Tira marcação (negrito, crase, LaTeX simples) para ler a resposta final.
const limpa=s=>semThink(s).replace(/\{,\}/g,',').replace(/\\boxed\{([^}]*)\}/g,'$1').replace(/\\text\{([^}]*)\}/g,'$1')
  .replace(/\\[()\[\],]/g,' ').replace(/[*_`$]/g,'');
// Resposta final: o que vem depois do último "Resposta:"; sem isso, a última linha não vazia.
function respostaFinal(content){
  const t=limpa(content),ms=[...t.matchAll(/resposta(?:\s+final)?\s*[:：=]\s*(\S[^\n]*)/gi)];
  if(ms.length)return {seg:ms[ms.length-1][1].trim(),marcador:true};
  const ls=t.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  return {seg:ls[ls.length-1]||'',marcador:false};
}
// Números de um texto, aceitando 1.234,56 · 1,234.56 · 1234.56 · 1234,56 · 1 234,56.
// "1.234" é ambíguo (milhar ou decimal): devolve as duas leituras.
function numeros(s){
  const res=[],txt=String(s).replace(/−/g,'-');
  const add=tok=>{
    let t=tok.replace(/[.,]+$/,'');const neg=t.startsWith('-');if(neg)t=t.slice(1);
    if(!/^\d/.test(t))return;
    const c=new Set(),dot=t.includes('.'),com=t.includes(',');
    if(!dot&&!com)c.add(t);
    else if(dot&&com){const dec=t.lastIndexOf('.')>t.lastIndexOf(',')?'.':',',mil=dec==='.'?',':'.';c.add(t.split(mil).join('').replace(dec,'.'));}
    else{
      const p=t.split(dot?'.':',');
      if(p.length>2)c.add(p.join(''));
      else{c.add(p[0]+'.'+p[1]);if(p[1].length===3&&p[0].length<=3&&p[0]!=='0')c.add(p.join(''));}
    }
    for(const x of c){const v=Number(x);if(Number.isFinite(v))res.push(neg?-v:v);}
  };
  for(const m of txt.matchAll(/-?\d[\d.,]*/g))add(m[0]);
  for(const m of txt.matchAll(/-?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?/g))add(m[0].replace(/[ \u00a0\u202f]/g,''));
  return res;
}
const temNum=(s,v,tol=0.005)=>numeros(s).some(x=>Math.abs(x-v)<=tol);
// Acerta se o número esperado está na resposta final (a explicação antes dela não conta contra).
function numFinal(content,v,tol){
  const {seg}=respostaFinal(content);
  return temNum(seg,v,tol)?true:{ok:false,detail:`esperado ${String(v).replace('.',',')}; resposta final: "${seg.slice(0,80)}"`};
}
// Nome escolhido na resposta final, entre os candidatos. Com "Resposta:", vale o primeiro citado.
function nomeFinal(content,nomes){
  const {seg,marcador}=respostaFinal(content),n=norm(seg);
  const a=nomes.map(x=>({x,i:n.search(new RegExp('\\b'+norm(x)+'\\b'))})).filter(k=>k.i>=0).sort((p,q)=>p.i-q.i);
  if(!a.length)return null;
  return marcador||a.length===1?a[0].x:'(ambíguo)';
}
const semCerca=s=>{const t=semThink(s).trim(),m=t.match(/^```[a-zA-Z0-9]*\s*\n([\s\S]*?)\n?```$/);return m?m[1].trim():t;};
// JSON puro: a resposta inteira tem de ser o objeto (aceita cerca ```json).
const jsonPuro=s=>{try{const j=JSON.parse(semCerca(s));return j&&typeof j==='object'?j:null;}catch{return null;}};
// JSON em qualquer lugar da resposta (para extração).
const jsonQualquer=s=>{const t=semThink(s),m=t.match(/```(?:json)?\s*\n([\s\S]*?)```/);
  for(const c of [m&&m[1],(t.match(/\{[\s\S]*\}/)||[])[0]]){if(!c)continue;try{return JSON.parse(c);}catch{}}return null;};
const numCampo=(v,esperado,tol=0.011)=>typeof v==='number'?Math.abs(v-esperado)<=tol:temNum(String(v??''),esperado,tol);
const args=c=>{if(c&&typeof c.arguments==='object'&&c.arguments)return c.arguments;try{return JSON.parse(c.arguments)||{};}catch{return {};}};
// Blocos de código da resposta: cercas python/py/sem linguagem; sem cerca, o texto inteiro.
function code(s,langs=['','python','py','python3']){
  const t=semThink(s),bl=[...t.matchAll(/```[ \t]*([a-zA-Z0-9_+-]*)[ \t]*\r?\n([\s\S]*?)```/g)].filter(m=>langs.includes(m[1].toLowerCase()));
  if(bl.length)return bl.map(m=>m[2]).join('\n');
  return t.replace(/^\s*```[a-zA-Z0-9]*\s*\n/,'').replace(/```\s*$/,'');
}
let PY;
function python(){
  if(PY!==undefined)return PY;
  for(const c of [process.env.PYTHON_EXE,'python',PYTHON_PADRAO].filter(Boolean)){
    const r=spawnSync(c,['-I','-c','print(40+2)'],{encoding:'utf8',timeout:15000,windowsHide:true});
    if(r.status===0&&/42/.test(r.stdout||''))return PY=c;
  }
  return PY=null;
}
// Executa o código com `python -I` numa pasta temporária, com 20 s de limite, seguido dos testes fixos.
function runPython(source,tests){
  const py=python();if(!py)return {ok:false,semPython:true,detail:'python não encontrado (defina PYTHON_EXE)'};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bateria-v2-'));const file=path.join(dir,'t.py');
  fs.writeFileSync(file,source+'\n\n'+tests+'\nprint("TESTES_OK")\n');
  const r=spawnSync(py,['-I',file],{cwd:dir,timeout:20000,encoding:'utf8',windowsHide:true});
  fs.rmSync(dir,{recursive:true,force:true});
  const ok=r.status===0&&/TESTES_OK\s*$/.test(r.stdout||'');
  return {ok,detail:ok?'':(r.error?String(r.error.message):(r.stderr||r.stdout||'').trim().split('\n').slice(-2).join(' | '))};
}
const palavras=s=>String(s).trim().split(/\s+/).filter(Boolean).length;
const fn=(name,description,properties,required)=>({type:'function',function:{name,description,parameters:{type:'object',properties,required}}});
const FINAL_NUM='Pode mostrar a conta em poucas linhas, mas termine com uma linha no formato "Resposta: <número>".';

// ---------- Contexto longo: registro de expedição gerado por semente ----------
const CIDADES=['Cascavel','Londrina','Maringá','Ponta Grossa','Chapecó','Joinville','Blumenau','Pelotas','Caxias do Sul','Uberaba','Araxá','Sorocaba','Bauru','Anápolis','Rio Verde','Dourados','Sinop','Barreiras','Petrolina','Mossoró','Sobral','Imperatriz','Marabá','Ji-Paraná'];
const PRODUTOS=['parafusos','rolamentos','azulejos','tintas','fertilizante','ração','sementes de milho','cabos elétricos','filtros de óleo','embalagens','lâmpadas','ferramentas'];
const CONFERENTES=['Olga','Raimundo','Tânia','Wesley','Ivone','Marcelo','Zuleica','Anselmo'];
function registros(n,seed){
  let s=seed>>>0;const rnd=k=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(s/4294967296*k);};
  const usadas=new Set(),L='ABCDEFGHJKLMNPQRSTUVWXYZ',regs=[];
  for(let i=0;i<n;i++){
    let placa;do{placa=L[rnd(24)]+L[rnd(24)]+L[rnd(24)]+'-'+String(1000+rnd(9000));}while(usadas.has(placa));usadas.add(placa);
    const origem=CIDADES[rnd(CIDADES.length)];let destino;do{destino=CIDADES[rnd(CIDADES.length)];}while(destino===origem);
    const caixas=100+rnd(800),prod=PRODUTOS[rnd(PRODUTOS.length)],conf=CONFERENTES[rnd(CONFERENTES.length)];
    regs.push({placa,origem,destino,caixas,texto:`Registro ${i+1}: o caminhão de placa ${placa} saiu de ${origem} para ${destino} levando ${caixas} caixas de ${prod}; conferente: ${conf}.`});
  }
  return regs;
}
function expedicao(alvoTok,seed,tokLinha,doisSaltos){
  const n=Math.max(20,Math.floor((alvoTok-160)/tokLinha)),regs=registros(n,seed),linhas=regs.map(r=>r.texto),alvo=regs[Math.floor(n*0.27)];
  let pergunta;
  if(doisSaltos){
    const obs=(selo,r)=>`Observação da expedição: a carga com o selo de prioridade ${selo} seguiu no caminhão de placa ${r.placa}.`;
    // insere do fim para o começo, para não deslocar as posições
    linhas.splice(Math.floor(n*0.86),0,obs('topázio',regs[Math.floor(n*0.1)]));
    linhas.splice(Math.floor(n*0.71),0,obs('safira',alvo));
    linhas.splice(Math.floor(n*0.4),0,obs('rubi',regs[Math.floor(n*0.6)]));
    pergunta='para qual cidade foi e quantas caixas levou o caminhão que transportou a carga com o selo de prioridade safira?';
  }else pergunta=`para qual cidade foi e quantas caixas levou o caminhão de placa ${alvo.placa}?`;
  return {gab:{cidade:alvo.destino,origem:alvo.origem,caixas:alvo.caixas},
    prompt:'A seguir está o registro de expedição de uma transportadora. Leia tudo; a pergunta vem no final.\n\n'+linhas.join('\n')+
      `\n\nPergunta: ${pergunta} Termine com uma linha no formato "Resposta: <cidade de destino>, <número de caixas>".`};
}
const checkCtx=(r,g)=>{const {seg}=respostaFinal(r.content),c=norm(seg).includes(norm(g.cidade)),x=temNum(seg,g.caixas);
  return c&&x?true:{ok:false,detail:`esperado ${g.cidade}, ${g.caixas}; resposta final: "${seg.slice(0,80)}"`};};
const exCtx=g=>({certas:[`Resposta: ${g.cidade}, ${g.caixas}`,`Achei o registro.\n**Resposta:** ${g.cidade}, ${g.caixas} caixas`,`O caminhão foi para ${g.cidade} levando ${g.caixas} caixas.`],
  erradas:[`Resposta: ${g.origem}, ${g.caixas}`,`Resposta: ${g.cidade}, ${g.caixas+1}`,'Não encontrei essa informação no registro.']});
const ctxTeste=(id,nivel,alvo,seed,dois,ctxLongo)=>({id,area:'Contexto longo',nivel,saida:30,alvo,max:MAX_CTX_TESTE,ctxLongo,
  build:cal=>expedicao(alvo,seed,cal.tokLinha,dois),check:checkCtx,exFn:exCtx});

// ---------- Textos dos testes longos ----------
const TXT_PEDIDO=`Assunto: Pedido de compra nº 4471

Bom dia, Renata.

Conforme combinamos por telefone ontem, segue o pedido da Metalúrgica Boa Vista Ltda. (CNPJ 48.317.905/0001-62), fechado hoje, 17 de fevereiro de 2026. Precisamos de 40 rolamentos modelo RB-6204 a R$ 18,75 cada, 12 correias dentadas CD-880 a R$ 64,00 cada e 250 parafusos sextavados PS-M10 a R$ 0,92 cada. O Jorge tinha pedido também 6 polias PL-150, mas isso fica para o mês que vem, não inclua agora.

O frete de R$ 185,00 fica por nossa conta e a entrega precisa acontecer até o dia 5 de março, na filial de Araxá (não na matriz de Uberlândia). Pagamento em duas parcelas, com 30 e 60 dias.

Obrigado,
Otávio Brandão — Compras`;
const TXT_RESUMO=`A cooperativa Vale do Ribeirão discutiu na assembleia de quinta-feira o que fazer com o silo 3, o mais antigo da unidade. A inspeção de janeiro encontrou corrosão na base de quatro das doze chapas do anel inferior e uma trinca de 40 centímetros na solda da moega. O engenheiro responsável explicou que o silo pode continuar em uso até a colheita de inverno, desde que opere com no máximo 70% da capacidade e seja inspecionado a cada quinze dias.

Foram apresentadas duas propostas. A primeira é reformar: trocar as quatro chapas, refazer a solda e repintar, por R$ 310 mil, com seis semanas de obra e garantia de cinco anos. A segunda é substituir o silo por um novo, de capacidade 25% maior, por R$ 1,2 milhão, com entrega em oito meses e garantia de vinte anos. O banco da cooperativa ofereceu financiamento só para a segunda proposta, em dez anos, com dois de carência.

Os associados mais antigos defenderam a reforma, lembrando que a safra passada foi fraca e que o caixa está apertado. Os mais novos argumentaram que a reforma só adia o problema e que a capacidade atual já obriga a cooperativa a alugar armazém de terceiros em anos bons, o que custou R$ 95 mil em 2025.

Depois de duas horas, a assembleia aprovou, por 61 votos a 38, a reforma imediata do silo 3 e a criação de uma comissão de cinco associados para detalhar o projeto do silo novo e apresentá-lo em setembro. Também ficou decidido que, até a obra terminar, o silo 3 não receberá soja, apenas milho, por ser mais leve.`;
const TXT_TRADUCAO='After the storm knocked out the main feeder, the plant ran on its backup generator for almost nine hours. Operators shed non-critical loads first, kept the grain dryers at half capacity, and logged every manual override so the day shift could trace what had been changed. Nobody was hurt, but the incident made it clear that the transfer switch should be tested every month, not once a year.';

const PY_RLE_OK=`def comprimir(s):
    out = []
    i = 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] == s[i]:
            j += 1
        out.append(s[i] + (str(j - i) if j - i > 1 else ""))
        i = j
    return "".join(out)`;
const PY_RLE_RUIM=`def comprimir(s):
    out = ""
    i = 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] == s[i]:
            j += 1
        out += s[i] + str(j - i)
        i = j
    return out`;
const PY_EXPR_OK=`def avaliar(expr):
    s = expr.replace(" ", "")
    pos = 0
    def erro():
        raise ValueError("expressao invalida")
    def numero():
        nonlocal pos
        ini = pos
        while pos < len(s) and (s[pos].isdigit() or s[pos] == "."):
            pos += 1
        if ini == pos:
            erro()
        return float(s[ini:pos])
    def fator():
        nonlocal pos
        if pos < len(s) and s[pos] == "-":
            pos += 1
            return -fator()
        if pos < len(s) and s[pos] == "(":
            pos += 1
            v = soma()
            if pos >= len(s) or s[pos] != ")":
                erro()
            pos += 1
            return v
        return numero()
    def termo():
        nonlocal pos
        v = fator()
        while pos < len(s) and s[pos] in "*/":
            op = s[pos]
            pos += 1
            d = fator()
            v = v * d if op == "*" else v / d
        return v
    def soma():
        nonlocal pos
        v = termo()
        while pos < len(s) and s[pos] in "+-":
            op = s[pos]
            pos += 1
            d = termo()
            v = v + d if op == "+" else v - d
        return v
    if not s:
        erro()
    v = soma()
    if pos != len(s):
        erro()
    return v`;
const PY_EXPR_TESTES=`def _ap(a, b):
    return abs(a - b) < 1e-9
assert _ap(avaliar("1 + 2 * 3"), 7)
assert _ap(avaliar("(1 + 2) * 3"), 9)
assert _ap(avaliar("10 / 4"), 2.5)
assert _ap(avaliar("-3 + 5"), 2)
assert _ap(avaliar("2 * -(3 + 1)"), -8)
assert _ap(avaliar("2.5*4"), 10)
assert _ap(avaliar(" 7 "), 7)
assert _ap(avaliar("8/2/2"), 2)
assert _ap(avaliar("2-3-4"), -5)
assert _ap(avaliar("((2))"), 2)
assert _ap(avaliar("3 - (4 - 6) * 1.5"), 6)
for _e in ["2 +", "(1+2", "2 * * 3", "abc", ""]:
    try:
        avaliar(_e)
    except ValueError:
        pass
    else:
        raise AssertionError("deveria dar ValueError: " + repr(_e))
try:
    avaliar("1/0")
except ZeroDivisionError:
    pass
else:
    raise AssertionError("1/0 deveria dar ZeroDivisionError")`;
const PY_TOPK_BUG=`def top_k_frequentes(palavras, k):
    cont = {}
    for p in palavras:
        cont[p] = cont.get(p, 0) + 1
    ordenado = sorted(cont.items(), key=lambda x: x[1])
    return [p for p, _ in ordenado[:k]]`;
const PY_TOPK_OK=`def top_k_frequentes(palavras, k):
    cont = {}
    for p in palavras:
        p = p.lower()
        cont[p] = cont.get(p, 0) + 1
    ordenado = sorted(cont.items(), key=lambda x: (-x[1], x[0]))
    return [p for p, _ in ordenado[:k]]`;
const PY_TOPK_TESTES=`assert top_k_frequentes(["b","a","B","c","a","A"], 2) == ["a","b"]
assert top_k_frequentes(["pera","uva","Uva","pera","kiwi"], 2) == ["pera","uva"]
assert top_k_frequentes(["z","y","x"], 2) == ["x","y"]
assert top_k_frequentes([], 3) == []
assert top_k_frequentes(["a"], 5) == ["a"]
assert top_k_frequentes(["Sol","lua","SOL","Lua","mar","sol"], 3) == ["sol","lua","mar"]`;
const SQL_OK=`SELECT c.nome, COUNT(DISTINCT v.produto_id) AS produtos, COALESCE(SUM(v.qtd * v.preco_unit), 0) AS receita
FROM categorias c
LEFT JOIN produtos p ON p.categoria_id = c.id
LEFT JOIN vendas v ON v.produto_id = p.id AND v.data BETWEEN '2025-01-01' AND '2025-12-31'
GROUP BY c.id, c.nome
ORDER BY receita DESC, c.nome ASC;`;
const SQL_RUIM=`SELECT c.nome, COUNT(DISTINCT v.produto_id), SUM(v.qtd * v.preco_unit) AS receita
FROM categorias c JOIN produtos p ON p.categoria_id = c.id JOIN vendas v ON v.produto_id = p.id
WHERE v.data LIKE '2025%' GROUP BY c.nome ORDER BY receita DESC, c.nome`;
function checkSql(r){
  const t=semThink(r.content),sql=((t.match(/```(?:sql|sqlite)?\s*\n([\s\S]*?)```/i)||[,t])[1]).trim();
  return runPython(`import sqlite3
db = sqlite3.connect(':memory:')
db.executescript("""
create table categorias(id integer primary key, nome text);
create table produtos(id integer primary key, nome text, categoria_id integer);
create table vendas(id integer primary key, produto_id integer, qtd integer, preco_unit real, data text);
insert into categorias values (1,'Bebidas'),(2,'Limpeza'),(3,'Padaria'),(4,'Hortifruti'),(5,'Carnes');
insert into produtos values (1,'Suco',1),(2,'Refrigerante',1),(3,'Sabao',2),(4,'Pao',3),(5,'Bolo',3),(6,'Picanha',5),(7,'Detergente',2);
insert into vendas values (1,1,10,5.0,'2025-01-10'),(2,1,4,5.0,'2025-06-01'),(3,2,20,2.0,'2025-03-03'),
 (4,3,5,8.0,'2025-12-31'),(5,3,3,8.0,'2024-12-31'),(6,4,30,1.0,'2025-02-02'),(7,5,2,5.0,'2025-07-07'),
 (8,6,3,60.0,'2024-05-05'),(9,6,1,70.0,'2026-01-01');
""")
rows = [tuple(x) for x in db.execute(${JSON.stringify(sql)}).fetchall()]`,
`esperado = [('Bebidas',2,110.0),('Limpeza',1,40.0),('Padaria',2,40.0),('Carnes',0,0.0),('Hortifruti',0,0.0)]
assert len(rows) == 5, rows
for r, e in zip(rows, esperado):
    assert len(r) >= 3 and r[0] == e[0] and r[1] == e[1] and r[2] is not None and abs(float(r[2]) - e[2]) < 0.01, rows`);
}
const NE=['aracaju','fortaleza','joao pessoa','maceio','natal','recife','salvador','sao luis','teresina'];
function checkLista(r){
  const l=semThink(r.content).trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean),n=l.map(norm);
  if(l.length!==4)return {ok:false,detail:`${l.length} linhas (esperado 4)`};
  if(l.some(s=>/^[-*•\d]/.test(s)))return {ok:false,detail:'tem numeração ou marcador'};
  if(!n.every(x=>NE.includes(x)))return {ok:false,detail:'linha que não é capital do Nordeste (ou tem texto a mais)'};
  if(new Set(n).size!==4)return {ok:false,detail:'capital repetida'};
  if(n.some((x,i)=>i&&n[i-1]>x))return {ok:false,detail:'fora de ordem alfabética'};
  return true;
}
function checkAcrostico(r){
  const l=semThink(r.content).trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean),f=[];
  if(l.length!==5)f.push(`${l.length} linhas (esperado 5)`);
  if(l.some(s=>/^[-*•\d]/.test(s)))f.push('numeração ou marcador');
  if(l.length===5&&l.map(s=>norm(s)[0]).join('')!=='mares')f.push('iniciais não formam MARES');
  if(l.some(s=>palavras(s)>8))f.push('linha com mais de 8 palavras');
  if(l.some(s=>/\baguas?\b/.test(norm(s))))f.push('usou a palavra "água"');
  if(l[2]&&!/\?$/.test(l[2]))f.push('3ª linha não termina com "?"');
  if(l.some((s,i)=>i!==2&&/\?$/.test(s)))f.push('outra linha termina com "?"');
  return f.length?{ok:false,detail:f.join('; ')}:true;
}
function checkPedido(r){
  const j=jsonQualquer(r.content),f=[];if(!j)return {ok:false,detail:'sem JSON válido'};
  const dig=s=>String(s??'').replace(/\D/g,'');
  if(Number(j.pedido)!==4471)f.push('pedido');
  if(!/metalurgica boa vista/.test(norm(j.cliente)))f.push('cliente');
  if(dig(j.cnpj)!=='48317905000162')f.push('cnpj');
  if(j.data_pedido!=='2026-02-17')f.push('data_pedido');
  if(j.entrega_ate!=='2026-03-05')f.push('entrega_ate');
  if(norm(j.cidade_entrega)!=='araxa')f.push('cidade_entrega');
  const it=Array.isArray(j.itens)?j.itens:[],esp={'RB-6204':[40,18.75],'CD-880':[12,64],'PS-M10':[250,0.92]};
  if(it.length!==3)f.push(`itens (${it.length}, esperado 3)`);
  for(const [cod,[q,p]] of Object.entries(esp)){const x=it.find(i=>String(i?.codigo??'').toUpperCase().trim()===cod);
    if(!x||Number(x.quantidade)!==q||!numCampo(x.preco_unitario,p))f.push('item '+cod);}
  if(!numCampo(j.frete,185))f.push('frete');
  if(!numCampo(j.total,1933))f.push('total');
  if(!(Array.isArray(j.parcelas_dias)&&j.parcelas_dias.length===2&&Number(j.parcelas_dias[0])===30&&Number(j.parcelas_dias[1])===60))f.push('parcelas_dias');
  return f.length?{ok:false,detail:'campos errados: '+f.join(', ')}:true;
}
const PEDIDO_OK={pedido:4471,cliente:'Metalúrgica Boa Vista Ltda.',cnpj:'48.317.905/0001-62',data_pedido:'2026-02-17',entrega_ate:'2026-03-05',cidade_entrega:'Araxá',
  itens:[{codigo:'RB-6204',quantidade:40,preco_unitario:18.75},{codigo:'CD-880',quantidade:12,preco_unitario:64},{codigo:'PS-M10',quantidade:250,preco_unitario:0.92}],frete:185,total:1933,parcelas_dias:[30,60]};
const call=(name,a)=>({name,arguments:JSON.stringify(a)});
const FATURAS=[{id:'F-298',valor:250.0,status:'paga'},{id:'F-311',valor:420.5,status:'aberta'},{id:'F-329',valor:1310.0,status:'aberta'}];

// ---------- Testes ----------
// saida = tokens de resposta esperados de um modelo que responde direto (sem raciocínio); base do tempo estimado.
const TESTS=[
  // ===== nível curto =====
  {id:'c-mat-conta',area:'Matemática',nivel:'curta',saida:90,prompt:'Quanto é 23% de 1.850 somado a 5/8 de 304? '+FINAL_NUM,
    check:r=>numFinal(r.content,615.5),
    ex:{certas:['23% de 1.850 = 425,5\n5/8 de 304 = 190\nResposta: 615,5','615.5','**Resposta:** 615,50'],erradas:['Resposta: 425,5','Resposta: 615','A soma dá 190 + 425,5.\nResposta: 6155']}},
  {id:'c-mat-problema',area:'Matemática',nivel:'curta',saida:120,prompt:'Num estacionamento há só motos e carros: ao todo 41 veículos e 134 rodas. Quantos carros há? '+FINAL_NUM,
    check:r=>numFinal(r.content,26),
    ex:{certas:['m + c = 41 e 2m + 4c = 134. Então 2c = 134 - 82 = 52, c = 26 e m = 15.\nResposta: 26','São 15 motos, então:\nResposta: 26 carros','Há 26 carros e 15 motos.'],erradas:['Resposta: 15','c = 26?? Refazendo...\nResposta: 67','Resposta: 41']}},
  {id:'c-logica-ordem',area:'Lógica',nivel:'curta',saida:40,prompt:'Numa corrida, Lia chegou antes de Rui. Rui chegou antes de Téo. Nina chegou depois de Lia e antes de Rui. Quem chegou em terceiro lugar? Termine com uma linha no formato "Resposta: <nome>".',
    check:r=>{const n=nomeFinal(r.content,['Lia','Rui','Téo','Nina']);return n==='Rui'?true:{ok:false,detail:`esperado Rui; resposta final: ${n||'(nenhum nome)'}`};},
    ex:{certas:['Resposta: Rui','A ordem é Lia, Nina, Rui, Téo.\nResposta: Rui','Ordem: Lia, Nina, Rui e Téo.\n**Resposta: Rui** (logo depois de Nina)','Rui'],erradas:['Resposta: Nina','A ordem é Lia, Nina, Rui, Téo.\nResposta: Téo','Não dá para saber.']}},
  {id:'c-logica-pegadinha',area:'Lógica',nivel:'curta',saida:50,prompt:'Uma vela de 12 cm leva 3 horas para queimar inteira. Se eu acender 4 velas iguais a essa ao mesmo tempo, depois de quantas horas todas terão queimado? Termine com uma linha no formato "Resposta: <número> horas".',
    check:r=>numFinal(r.content,3),
    ex:{certas:['Resposta: 3 horas','Elas queimam ao mesmo tempo, então não são 12 horas.\nResposta: 3 horas','Resposta: 3 horas, e não 12 horas como parece.','Muita gente multiplica e chega a 12 horas, mas o certo é 3 horas.'],erradas:['4 velas × 3 horas.\nResposta: 12 horas','Resposta: 0,75 hora']}},
  {id:'c-logica-letras',area:'Lógica',nivel:'curta',saida:40,prompt:'Quantas vezes a letra "s" aparece, no total, nas palavras "sussurro assustado"? '+FINAL_NUM,
    check:r=>numFinal(r.content,[...'sussurro assustado'].filter(c=>c==='s').length),
    ex:{certas:['sussurro tem 3 e assustado tem 3.\nResposta: 6','6'],erradas:['Resposta: 5','sussurro tem 3 e assustado tem 3.\nResposta: 3']}},
  {id:'c-conhecimento',area:'Conhecimento',nivel:'curta',saida:35,prompt:'Em que ano foi assinada a Lei Áurea e quem a assinou? Responda em uma frase.',
    check:r=>/\b1888\b/.test(r.content)&&/isabel/.test(norm(r.content)),
    ex:{certas:['A Lei Áurea foi assinada em 1888 pela Princesa Isabel.','Em 13 de maio de 1888, por Isabel, princesa imperial do Brasil.'],erradas:['Foi assinada em 1889 pelo marechal Deodoro.','Em 1888, por Dom Pedro II.']}},
  {id:'c-formato-json',area:'Seguir instruções',nivel:'curta',saida:30,prompt:'Responda APENAS com um objeto JSON, sem texto antes ou depois, com as chaves "pais", "capital" e "moeda" para a Polônia.',
    check:r=>{const j=jsonPuro(r.content);if(!j)return {ok:false,detail:'a resposta não é só um JSON válido'};
      const f=[];if(norm(j.pais)!=='polonia')f.push('pais');if(!/^(varsovia|warsaw|warszawa)$/.test(norm(j.capital)))f.push('capital');if(!/zlot|^zl\.?$|\bpln\b/.test(norm(j.moeda)))f.push('moeda');
      return f.length?{ok:false,detail:'campos errados: '+f.join(', ')}:true;},
    ex:{certas:['{"pais":"Polônia","capital":"Varsóvia","moeda":"zloty"}','```json\n{\n  "pais": "Polónia",\n  "capital": "Varsovia",\n  "moeda": "Złoty (PLN)"\n}\n```','{"pais":"Polônia","capital":"Varsóvia","moeda":"zlóti polonês"}','{"pais":"Polônia","capital":"Varsóvia","moeda":"zł"}','{"pais":"Polônia","capital":"Varsóvia","moeda":"PLN"}'],
      erradas:['Claro! {"pais":"Polônia","capital":"Varsóvia","moeda":"zloty"}','{"pais":"Polônia","capital":"Cracóvia","moeda":"zloty"}','{"pais":"Polônia","capital":"Varsóvia","moeda":"euro"}']}},
  {id:'c-formato-lista',area:'Seguir instruções',nivel:'curta',saida:20,prompt:'Liste exatamente 4 capitais de estados da região Nordeste do Brasil, uma por linha, em ordem alfabética, sem numeração, sem marcadores e sem nenhum outro texto.',
    check:checkLista,
    ex:{certas:['Aracaju\nFortaleza\nNatal\nRecife','João Pessoa\nMaceió\nSão Luís\nTeresina','Fortaleza\nSalvador\nSao Luis\nTeresina'],
      erradas:['1. Aracaju\n2. Fortaleza\n3. Natal\n4. Recife','Recife\nNatal\nFortaleza\nAracaju','Aracaju\nBelém\nNatal\nRecife','Aracaju\nFortaleza\nNatal','Aqui estão:\nAracaju\nFortaleza\nNatal\nRecife']}},
  {id:'c-extracao',area:'Extração',nivel:'curta',saida:75,prompt:'Extraia do texto um JSON com as chaves "cliente", "cidade", "valor" (número), "data" (AAAA-MM-DD), "parcelas" (inteiro) e "placa". Só o JSON.\n\nTexto: "Em 14 de agosto de 2026, a oficina Torque Certo, de Uberaba, cobrou R$ 2.375,40 de Heitor Sampaio pela troca da embreagem da picape de placa RKM-3J58; o pagamento foi dividido em 3 parcelas."',
    check:r=>{const j=jsonQualquer(r.content);if(!j)return {ok:false,detail:'sem JSON válido'};const f=[];
      if(!/heitor sampaio/.test(norm(j.cliente)))f.push('cliente');if(norm(j.cidade)!=='uberaba')f.push('cidade');if(!numCampo(j.valor,2375.4))f.push('valor');
      if(j.data!=='2026-08-14')f.push('data');if(Number(j.parcelas)!==3)f.push('parcelas');if(String(j.placa??'').toUpperCase().replace(/[\s]/g,'')!=='RKM-3J58')f.push('placa');
      return f.length?{ok:false,detail:'campos errados: '+f.join(', ')}:true;},
    ex:{certas:['{"cliente":"Heitor Sampaio","cidade":"Uberaba","valor":2375.40,"data":"2026-08-14","parcelas":3,"placa":"RKM-3J58"}','```json\n{"cliente":"Heitor Sampaio","cidade":"Uberaba","valor":"2.375,40","data":"2026-08-14","parcelas":"3","placa":"RKM-3J58"}\n```'],
      erradas:['{"cliente":"Torque Certo","cidade":"Uberaba","valor":2375.40,"data":"2026-08-14","parcelas":3,"placa":"RKM-3J58"}','{"cliente":"Heitor Sampaio","cidade":"Uberaba","valor":2375.40,"data":"14/08/2026","parcelas":3,"placa":"RKM-3J58"}','{"cliente":"Heitor Sampaio","cidade":"Uberaba","valor":2.375,"data":"2026-08-14","parcelas":3,"placa":"RKM-3J58"}']}},
  {id:'c-ferramenta',area:'Uso de ferramentas',nivel:'curta',saida:35,prompt:'Quanto dá 250 dólares americanos em reais hoje?',
    tools:[fn('converter_moeda','Converte um valor entre moedas pela cotação atual',{valor:{type:'number'},de:{type:'string',enum:['USD','EUR','BRL','ARS']},para:{type:'string',enum:['USD','EUR','BRL','ARS']}},['valor','de','para']),
      fn('cotacao_historica','Consulta a cotação de uma moeda em reais numa data passada',{moeda:{type:'string'},data:{type:'string',description:'AAAA-MM-DD'}},['moeda','data'])],
    check:r=>{const c=r.calls[0];if(!c)return {ok:false,detail:'não chamou ferramenta (tool_calls vazio)'};const a=args(c);
      return c.name==='converter_moeda'&&Number(a.valor)===250&&a.de==='USD'&&a.para==='BRL'?true:{ok:false,detail:'chamada errada: '+JSON.stringify(c).slice(0,100)};},
    ex:{certas:[{calls:[call('converter_moeda',{valor:250,de:'USD',para:'BRL'})]},{calls:[{name:'converter_moeda',arguments:{valor:250.0,de:'USD',para:'BRL'}}]}],
      erradas:['{"name":"converter_moeda","arguments":{"valor":250,"de":"USD","para":"BRL"}}',{calls:[call('converter_moeda',{valor:250,de:'BRL',para:'USD'})]},{calls:[call('cotacao_historica',{moeda:'USD',data:'2026-01-01'})]}]}},
  {id:'c-codigo',area:'Programação',nivel:'curta',saida:110,prompt:'Escreva em Python a função comprimir(s: str) -> str, que troca cada sequência de caracteres iguais seguidos pelo caractere seguido da quantidade; quando a quantidade for 1, escreve só o caractere. Exemplo: comprimir("aaabccdddd") devolve "a3bc2d4". Só o código.',
    check:r=>runPython(code(r.content),'assert comprimir("aaabccdddd")=="a3bc2d4"\nassert comprimir("")==""\nassert comprimir("abc")=="abc"\nassert comprimir("z"*12)=="z12"\nassert comprimir("aabaa")=="a2ba2"\nassert comprimir("  x")==" 2x"'),
    ex:{certas:['```python\n'+PY_RLE_OK+'\n```',PY_RLE_OK,'Segue a função:\n\n```python\n'+PY_RLE_OK+'\n```\n\nEla percorre a string uma vez.'],erradas:['```python\n'+PY_RLE_RUIM+'\n```','```python\ndef comprimir(s):\n    return s\n```']}},
  ctxTeste('c-contexto-2k','curta',1500,20261,false),

  // ===== nível longo (roda também todos os curtos) =====
  {id:'l-mat-etapas',area:'Raciocínio em etapas',nivel:'longa',saida:220,prompt:'Uma cooperativa colheu 4.800 kg de café. Na seleção, 15% foi descartado. Do que restou, 3/8 foi vendido a R$ 32,00 o quilo e o resto a R$ 27,50 o quilo. Sobre a receita total, a cooperativa pagou 12% de comissão. Quanto sobrou, em reais, depois da comissão? Mostre as etapas em poucas linhas e termine com uma linha no formato "Resposta: <valor>".',
    check:r=>numFinal(r.content,104794.8,0.05),
    ex:{certas:['Restou 4.080 kg. 1.530 kg × 32 = 48.960; 2.550 kg × 27,50 = 70.125. Receita 119.085. Comissão 14.290,20.\nResposta: R$ 104.794,80','Resposta: 104794.8','**Resposta:** 104,794.80','$$\\boxed{104\\,794{,}80}$$'],
      erradas:['Resposta: R$ 119.085,00','Resposta: 104.794','Receita 119.085.\nResposta: R$ 14.290,20']}},
  {id:'l-logica-grade',area:'Raciocínio em etapas',nivel:'longa',saida:200,prompt:'Quatro vizinhos (Bento, Cecília, Dário e Elza) moram nas casas 1, 2, 3 e 4 de uma rua, numeradas da esquerda para a direita, uma pessoa por casa. Cada um tem um animal diferente: gato, cão, peixe ou papagaio.\n1. Elza mora em uma das pontas da rua.\n2. Quem tem o gato mora na casa imediatamente à direita da casa de Bento.\n3. Dário não mora ao lado de Elza.\n4. O dono do papagaio mora na casa 3.\n5. Cecília mora em alguma casa à esquerda de quem tem o cão.\n6. Bento não tem o peixe.\nQuem tem o peixe e em que casa mora? Termine com uma linha no formato "Resposta: <nome>, casa <número>".',
    check:r=>{const {seg}=respostaFinal(r.content),n=nomeFinal(r.content,['Bento','Cecília','Dário','Elza']);
      return n==='Cecília'&&/casa\s*(n[ºo°.]?\s*)?1\b/.test(norm(seg))?true:{ok:false,detail:`esperado Cecília, casa 1; resposta final: "${seg.slice(0,80)}"`};},
    ex:{certas:['Resposta: Cecília, casa 1','Casas: 1 Cecília (peixe), 2 Dário (cão), 3 Bento (papagaio), 4 Elza (gato).\n**Resposta:** Cecilia, casa 1.'],erradas:['Resposta: Elza, casa 4','Resposta: Cecília, casa 2','Resposta: Dário, casa 1']}},
  {id:'l-instr-restricoes',area:'Seguir instruções',nivel:'longa',saida:60,prompt:'Escreva um texto sobre o mar seguindo TODAS estas regras:\n- exatamente 5 linhas, uma frase por linha;\n- as iniciais das linhas, de cima para baixo, formam a palavra MARES;\n- cada linha tem no máximo 8 palavras;\n- a palavra "água" não pode aparecer;\n- a terceira linha (e só ela) termina com ponto de interrogação;\n- sem numeração, sem marcadores, sem título e sem nenhum texto além das 5 linhas.',
    check:checkAcrostico,
    ex:{certas:['Marés sobem devagar ao amanhecer.\nAreia guarda pegadas de ontem.\nRochas escondem quais segredos antigos?\nEspuma branca dança na praia.\nSal perfuma o vento da tarde.'],
      erradas:['1. Marés sobem devagar ao amanhecer.\n2. Areia guarda pegadas de ontem.\n3. Rochas escondem quais segredos antigos?\n4. Espuma branca dança na praia.\n5. Sal perfuma o vento da tarde.',
        'Marés sobem devagar ao amanhecer.\nA água guarda pegadas de ontem.\nRochas escondem quais segredos antigos?\nEspuma branca dança na praia.\nSal perfuma o vento da tarde.',
        'Marés sobem devagar ao amanhecer.\nAreia guarda pegadas de ontem.\nRochas escondem segredos antigos.\nEspuma branca dança na praia.\nSal perfuma o vento da tarde.',
        'Aqui está o texto:\nMarés sobem devagar ao amanhecer.\nAreia guarda pegadas de ontem.\nRochas escondem quais segredos antigos?\nEspuma branca dança na praia.\nSal perfuma o vento da tarde.',
        'Marés sobem devagar ao amanhecer.\nAreia guarda pegadas de ontem.\nRochas escondem quais segredos antigos?\nOndas brancas dançam na praia.\nSal perfuma o vento da tarde.']}},
  {id:'l-extracao-pedido',area:'Extração',nivel:'longa',saida:260,prompt:'Leia o e-mail e devolva só um JSON com as chaves: "pedido" (inteiro), "cliente", "cnpj", "data_pedido" (AAAA-MM-DD), "entrega_ate" (AAAA-MM-DD), "cidade_entrega", "itens" (lista de objetos com "codigo", "quantidade" e "preco_unitario", só os itens que entram neste pedido), "frete" (número), "total" (número: soma dos itens mais o frete) e "parcelas_dias" (lista de inteiros).\n\n'+TXT_PEDIDO,
    check:checkPedido,
    ex:{certas:[JSON.stringify(PEDIDO_OK),'```json\n'+JSON.stringify({...PEDIDO_OK,cnpj:'48317905000162',total:'1.933,00',frete:185.0},null,2)+'\n```'],
      erradas:[JSON.stringify({...PEDIDO_OK,itens:[...PEDIDO_OK.itens,{codigo:'PL-150',quantidade:6,preco_unitario:0}]}),JSON.stringify({...PEDIDO_OK,cidade_entrega:'Uberlândia'}),JSON.stringify({...PEDIDO_OK,total:1748}),'O pedido é o 4471.']}},
  {id:'l-ferramentas-seq',area:'Uso de ferramentas',nivel:'longa',saida:110,prompt:'Qual é o valor total das faturas em aberto da Padaria Trigo Dourado?',
    tools:[fn('buscar_cliente','Procura um cliente pelo nome e devolve o id dele',{nome:{type:'string'}},['nome']),
      fn('listar_faturas','Lista as faturas de um cliente a partir do id',{cliente_id:{type:'string'},status:{type:'string',enum:['aberta','paga','todas']}},['cliente_id'])],
    simular:(name,a)=>name==='buscar_cliente'?{id:'C-2087',nome:'Padaria Trigo Dourado',cidade:'Bauru'}
      :name==='listar_faturas'?(a.cliente_id==='C-2087'?{faturas:FATURAS.filter(f=>!a.status||a.status==='todas'||f.status===a.status)}:{erro:'cliente não encontrado'})
      :{erro:'ferramenta desconhecida'},
    check:r=>{const b=r.calls.find(c=>c.name==='buscar_cliente'),l=r.calls.find(c=>c.name==='listar_faturas'&&args(c).cliente_id==='C-2087'),f=[];
      if(!b||!/trigo dourado/.test(norm(args(b).nome)))f.push('não buscou o cliente');
      if(!l)f.push('não listou as faturas com o id C-2087');
      if(!temNum(limpa(r.content),1730.5,0.005))f.push('resposta final sem o total 1.730,50');
      return f.length?{ok:false,detail:f.join('; ')}:true;},
    ex:{certas:[{calls:[call('buscar_cliente',{nome:'Padaria Trigo Dourado'}),call('listar_faturas',{cliente_id:'C-2087',status:'aberta'})],content:'As faturas em aberto somam **R$ 1.730,50** (F-311 de R$ 420,50 e F-329 de R$ 1.310,00).'},
        {calls:[call('buscar_cliente',{nome:'Trigo Dourado'}),call('listar_faturas',{cliente_id:'C-2087'})],content:'Total em aberto: 1730.5 reais.'}],
      erradas:[{calls:[call('buscar_cliente',{nome:'Padaria Trigo Dourado'}),call('listar_faturas',{cliente_id:'C-2087',status:'todas'})],content:'O total é R$ 1.980,50.'},
        {calls:[call('listar_faturas',{cliente_id:'Padaria Trigo Dourado'})],content:'Não encontrei o cliente.'},'O total em aberto é R$ 1.730,50.']}},
  {id:'l-ferramentas-multi',area:'Uso de ferramentas',nivel:'longa',saida:120,prompt:'Hoje é terça-feira, 10 de março de 2026. Crie um lembrete para sexta-feira desta semana às 14h30 com o título "Enviar relatório de vendas" e mande um e-mail para marta.lopes@exemplo.com avisando que o relatório chega na sexta.',
    tools:[fn('criar_lembrete','Cria um lembrete na agenda',{titulo:{type:'string'},data:{type:'string',description:'AAAA-MM-DD'},hora:{type:'string',description:'HH:MM (24 h)'}},['titulo','data','hora']),
      fn('enviar_email','Envia um e-mail',{para:{type:'string'},assunto:{type:'string'},corpo:{type:'string'}},['para','assunto','corpo']),
      fn('apagar_lembrete','Apaga um lembrete existente',{id:{type:'string'}},['id'])],
    simular:name=>name==='criar_lembrete'?{ok:true,id:'L-51'}:name==='enviar_email'?{ok:true,enviado:true}:{ok:false,erro:'lembrete não existe'},
    check:r=>{const f=[],le=r.calls.filter(c=>c.name==='criar_lembrete'),em=r.calls.filter(c=>c.name==='enviar_email');
      const a=le.length?args(le[0]):{},e=em.length?args(em[0]):{};
      if(le.length!==1)f.push(`${le.length} chamadas a criar_lembrete (esperado 1)`);
      else{if(a.data!=='2026-03-13')f.push('data do lembrete: '+a.data);if(!/^14[:h]30(:00)?$/.test(String(a.hora??'').trim()))f.push('hora do lembrete: '+a.hora);if(!/relatorio/.test(norm(a.titulo)))f.push('título do lembrete');}
      if(em.length!==1)f.push(`${em.length} chamadas a enviar_email (esperado 1)`);
      else if(String(e.para??'').trim().toLowerCase()!=='marta.lopes@exemplo.com')f.push('destinatário: '+e.para);
      if(r.calls.some(c=>c.name==='apagar_lembrete'))f.push('chamou apagar_lembrete');
      return f.length?{ok:false,detail:f.join('; ')}:true;},
    ex:{certas:[{calls:[call('criar_lembrete',{titulo:'Enviar relatório de vendas',data:'2026-03-13',hora:'14:30'}),call('enviar_email',{para:'marta.lopes@exemplo.com',assunto:'Relatório de vendas',corpo:'Olá, Marta. O relatório chega na sexta.'})],content:'Pronto.'},
        {calls:[call('enviar_email',{para:'Marta.Lopes@exemplo.com',assunto:'Relatório',corpo:'Chega sexta.'}),call('criar_lembrete',{titulo:'Enviar relatorio de vendas',data:'2026-03-13',hora:'14h30'})]}],
      erradas:[{calls:[call('criar_lembrete',{titulo:'Enviar relatório de vendas',data:'2026-03-14',hora:'14:30'}),call('enviar_email',{para:'marta.lopes@exemplo.com',assunto:'a',corpo:'b'})]},
        {calls:[call('criar_lembrete',{titulo:'Enviar relatório de vendas',data:'2026-03-13',hora:'14:30'})],content:'Lembrete criado.'},
        {calls:[call('criar_lembrete',{titulo:'Enviar relatório de vendas',data:'2026-03-13',hora:'02:30'}),call('enviar_email',{para:'marta.lopes@exemplo.com',assunto:'a',corpo:'b'})]},
        'Criei o lembrete e enviei o e-mail.']}},
  {id:'l-codigo-expr',area:'Programação',nivel:'longa',saida:520,prompt:'Escreva em Python a função avaliar(expr: str) -> float, que calcula expressões aritméticas com números inteiros e decimais (ponto decimal), os operadores + - * /, parênteses, menos unário e espaços opcionais, respeitando a precedência usual e a associatividade à esquerda. Não use eval, exec nem o módulo ast. Divisão por zero deve levantar ZeroDivisionError e expressão inválida (inclusive vazia) deve levantar ValueError. Só o código.',
    check:r=>{const src=code(r.content);if(/\b(eval|exec)\s*\(|\bimport\s+ast\b|\bfrom\s+ast\b/.test(src))return {ok:false,detail:'usou eval/exec/ast, que o enunciado proíbe'};return runPython(src,PY_EXPR_TESTES);},
    ex:{certas:['```python\n'+PY_EXPR_OK+'\n```'],erradas:['```python\ndef avaliar(expr):\n    return float(eval(expr))\n```','```python\ndef avaliar(expr):\n    return float(expr)\n```']}},
  {id:'l-codigo-bug',area:'Programação',nivel:'longa',saida:110,prompt:'Esta função deveria devolver as k palavras mais frequentes de uma lista, em minúsculas, sem diferenciar maiúsculas de minúsculas, da mais frequente para a menos frequente e, no empate, em ordem alfabética. Ela tem bugs. Corrija e devolva só o código Python.\n\n```python\n'+PY_TOPK_BUG+'\n```',
    check:r=>runPython(code(r.content),PY_TOPK_TESTES),
    ex:{certas:['```python\n'+PY_TOPK_OK+'\n```'],erradas:['```python\n'+PY_TOPK_BUG+'\n```','```python\n'+PY_TOPK_OK.replace('(-x[1], x[0])','-x[1]').replace('        p = p.lower()\n','')+'\n```']}},
  {id:'l-codigo-sql',area:'Programação',nivel:'longa',saida:130,prompt:'Tabelas (SQLite): categorias(id, nome), produtos(id, nome, categoria_id) e vendas(id, produto_id, qtd, preco_unit, data), com data em texto no formato AAAA-MM-DD. Escreva uma consulta que devolve, para CADA categoria (inclusive as que não tiveram vendas em 2025), três colunas nesta ordem: nome da categoria, quantidade de produtos distintos vendidos em 2025 e receita de 2025 (soma de qtd * preco_unit), com 0 quando não houver vendas. Ordene pela receita, da maior para a menor, e, no empate, pelo nome da categoria em ordem crescente. Só o SQL.',
    check:checkSql,
    ex:{certas:['```sql\n'+SQL_OK+'\n```',SQL_OK],erradas:['```sql\n'+SQL_RUIM+'\n```','SELECT nome, 0, 0 FROM categorias ORDER BY nome']}},
  ctxTeste('l-contexto-8k','longa',7500,20262,true),
  {id:'l-escrita',area:'Escrita (avaliação manual)',nivel:'longa',saida:330,prompt:'Escreva um comunicado interno, em português do Brasil, com 150 a 200 palavras, avisando que o sistema de ponto eletrônico ficará fora do ar no sábado, 21 de março, das 8h às 14h, para migração de servidor. Explique que quem estiver de plantão deve anotar os horários em planilha e enviar ao RH até segunda-feira, e que dúvidas vão para o ramal 2140. Tom profissional e direto, uma versão só.',
    check:null,info:r=>{const c=semThink(r.content),n=norm(c);return `${palavras(c)} palavras (pedido 150–200); fatos citados: ${['21 de marco','8h','14h','planilha','rh','2140'].filter(k=>n.includes(k)).length}/6`;}},
  {id:'l-traducao',area:'Tradução (avaliação manual)',nivel:'longa',saida:170,prompt:'Traduza para português do Brasil, mantendo o tom técnico e natural. Devolva só a tradução, uma versão só.\n\n"'+TXT_TRADUCAO+'"',
    check:null,info:r=>`${palavras(semThink(r.content))} palavras (original: ${palavras(TXT_TRADUCAO)})`},
  {id:'l-resumo',area:'Resumo (avaliação manual)',nivel:'longa',saida:130,prompt:'Resuma o texto em exatamente 4 tópicos de uma linha cada, começando com "- ". Inclua a decisão final e os dois valores das propostas.\n\n'+TXT_RESUMO,
    check:null,info:r=>{const c=semThink(r.content),t=c.split(/\r?\n/).filter(l=>/^\s*[-•*]\s+/.test(l)).length,n=norm(c);
      return `${t} tópicos (pedido 4); cita 310 mil: ${/310/.test(n)?'sim':'não'}; 1,2 milhão: ${/1[,.]2/.test(n)?'sim':'não'}; reforma aprovada: ${/reforma/.test(n)?'sim':'não'}`;}},

  // ===== contexto longo opcional (CTX_LONGO) =====
  ctxTeste('x-contexto-16k','longa',16000,20263,true,'16k'),
  ctxTeste('x-contexto-24k','longa',24000,20264,true,'24k'),
];

// ---------- Seleção, classificação e plano ----------
function selecionar(nivel,ctxLongo,only=[]){
  if(only.length)return TESTS.filter(t=>only.includes(t.id));
  return TESTS.filter(t=>t.ctxLongo?nivel==='longa'&&ctxLongo.includes(t.ctxLongo):nivel==='longa'||t.nivel==='curta');
}
const maxDe=(t,max)=>t.max?Math.min(max,t.max):max;
const promptAprox=t=>t.alvo||Math.ceil((t.prompt.length+(t.tools?JSON.stringify(t.tools).length:0))/CHARS_POR_TOKEN)+15;
// Usado pelo estimar-tempo.js: tokens de prompt aproximados e saída esperada de cada teste.
function plano(nivel,ctxLongo=[],max){
  return selecionar(nivel,ctxLongo).map(t=>({id:t.id,area:t.area,nivel:t.nivel,ctxLongo:t.ctxLongo||null,promptTok:promptAprox(t),saida:t.saida,max:maxDe(t,max||MAX_PADRAO[nivel]),auto:!!t.check}));
}
// status: ok | errado | cortado (finish=length sem resposta certa) | manual | erro (falha de chamada ou sem python) | pulado
function classificar(t,r,c){
  if(r.error&&!r.content&&!(r.calls||[]).length)return 'erro';
  if(!t.check)return r.finish==='length'?'cortado':'manual';
  if(c.ok)return 'ok';
  if(c.semPython)return 'erro';
  return r.finish==='length'?'cortado':'errado';
}
const TAG={ok:'OK',errado:'XX',cortado:'CT',manual:'--',erro:'ER',pulado:'PU'};
async function corrigir(t,r,gab){
  if(!t.check)return {ok:null,detail:t.info?t.info(r):''};
  const c=await t.check(r,gab);return typeof c==='object'&&c?{ok:!!c.ok,detail:c.detail||'',semPython:c.semPython}:{ok:!!c,detail:''};
}

// ---------- Modos sem servidor ----------
function dry(){
  const sel=selecionar(NIVEL,CTX_LONGO),p=plano(NIVEL,CTX_LONGO,MAX);
  console.log(`Bateria v2 · nível ${NIVEL} · ${sel.length} testes (${p.filter(x=>x.auto).length} com correção automática) · MAX_TOKENS ${MAX} · CTX_LONGO ${CTX_LONGO.join(',')||'0'}`);
  console.log('Tokens de prompt são aproximados (texto ÷ 3,5; contexto longo: alvo calibrado pelo /tokenize na execução).\n');
  console.log('| id | área | nível | prompt (tok ≈) | saída esperada (tok) | limite (tok) | correção |\n|---|---|---|---|---|---|---|');
  for(const x of p)console.log(`| ${x.id} | ${x.area} | ${x.ctxLongo?'CTX_LONGO='+x.ctxLongo:x.nivel} | ${x.promptTok} | ${x.saida} | ${x.max} | ${x.auto?'automática':'manual'} |`);
  console.log(`\nTotal: prompt ≈ ${p.reduce((s,x)=>s+x.promptTok,0)} tok · saída esperada ≈ ${p.reduce((s,x)=>s+x.saida,0)} tok (sem raciocínio).`);
  const ctxMin=Math.max(...p.map(x=>x.ctxLongo||/contexto/.test(x.id)?x.promptTok+x.max+MARGEM_CTX:0));
  console.log(`Contexto mínimo do servidor (n_ctx) para não pular nenhum teste: ${ctxMin} tokens.`);
}
async function autoteste(){
  let falhas=0,casos=0;
  const usa=(t,nome,r,esperado,gab)=>corrigir(t,r,gab).then(c=>{casos++;if(c.ok!==esperado){falhas++;console.log(`   FALHA ${nome}: esperava ${esperado?'certo':'errado'}, deu ${c.ok?'certo':'errado'} ${c.detail?'('+c.detail+')':''}\n      resposta: ${JSON.stringify(r.content||r.calls).slice(0,140)}`);}});
  const r0=x=>typeof x==='string'?{content:x,calls:[]}:{content:'',calls:[],...x};
  console.log(`AUTOTESTE dos corretores · python: ${python()||'NÃO ENCONTRADO (testes de código vão falhar; defina PYTHON_EXE)'}\n`);
  for(const t of TESTS){
    if(!t.check){console.log(`-- ${t.id.padEnd(22)} avaliação manual (sem corretor)`);continue;}
    const b=t.build?t.build({tokLinha:TOK_LINHA_PADRAO}):null,ex=t.exFn?t.exFn(b.gab):t.ex,antes=falhas;
    for(const [i,e] of ex.certas.entries())await usa(t,`${t.id} certa#${i+1}`,r0(e),true,b&&b.gab);
    for(const [i,e] of ex.erradas.entries())await usa(t,`${t.id} errada#${i+1}`,r0(e),false,b&&b.gab);
    console.log(`${falhas===antes?'OK':'XX'} ${t.id.padEnd(22)} ${ex.certas.length} certas aceitas, ${ex.erradas.length} erradas recusadas`);
  }
  // Os 3 falsos erros da bateria v1, com os mesmos enunciados e respostas reais dos modelos.
  console.log('\nRegressão dos falsos erros da bateria v1:');
  const reg=(nome,obtido,esperado)=>{casos++;const ok=(obtido===true)===esperado;if(!ok)falhas++;console.log(`${ok?'OK':'XX'} ${nome}`);};
  const cap=s=>{const j=jsonPuro(s);return !!j&&/^(canberra|camberra)$/.test(norm(j.capital))&&/^austr/.test(norm(j.pais));};
  reg('formato-json: "Camberra" (grafia pt-BR) é aceita',cap('{"pais":"Austrália","capital":"Camberra"}'),true);
  reg('formato-json: "Canberra" continua aceita',cap('```json\n{"pais":"Austrália","capital":"Canberra"}\n```'),true);
  reg('formato-json: "Sydney" continua errada',cap('{"pais":"Austrália","capital":"Sydney"}'),false);
  reg('mat-problema: resposta 7 com "23" na conta é aceita',numFinal('g + v = 30 e 2g + 4v = 74.\n2v = 74 - 60 = 14, v = 7; g = 30 - 7 = 23.\nResposta: 7',7),true);
  reg('mat-problema: sem "Resposta:", última linha "7 vacas e 23 galinhas" é aceita',numFinal('Montando o sistema, v = 7 e g = 23.\nPortanto há 7 vacas e 23 galinhas.',7),true);
  reg('mat-problema: resposta final 23 continua errada',numFinal('v = 7?\nResposta: 23',7),false);
  reg('logica-pegadinha: "5 minutos" citando "100 minutos" na explicação é aceita',numFinal('Muita gente responde 100 minutos, mas cada máquina leva 5 minutos por peça.\n\n**Resposta: 5 minutos**',5),true);
  reg('logica-pegadinha: "Resposta: 5 minutos (e não 100 minutos)" é aceita',numFinal('Resposta: 5 minutos (e não 100 minutos).',5),true);
  reg('logica-pegadinha: resposta final "100 minutos" continua errada',numFinal('Cada máquina faz 1 peça em 5 minutos.\nResposta: 100 minutos',5),false);
  console.log('\nOutros casos de leitura da resposta:');
  reg('raciocínio em <think> no content é ignorado',numFinal('<think>talvez 12... Resposta: 12</think>\nResposta: 3 horas',3),true);
  reg('número com milhar e vírgula decimal (1.730,50)',temNum('R$ 1.730,50',1730.5),true);
  reg('número em formato americano (1,730.50)',temNum('1,730.50',1730.5),true);
  reg('número com espaço de milhar (104 794,80)',temNum('104 794,80',104794.8),true);
  reg('1.730 não é confundido com 1.730,50',temNum('1.730',1730.5),false);
  const tAuto=TESTS[0],tMan=TESTS.find(t=>!t.check);
  reg('finish=length sem resposta certa vira "cortado", não "errado"',classificar(tAuto,{content:'23% de 1850 é',finish:'length'},{ok:false})==='cortado',true);
  reg('finish=length com resposta certa continua "ok"',classificar(tAuto,{content:'Resposta: 615,5',finish:'length'},{ok:true})==='ok',true);
  reg('finish=stop com resposta errada é "errado"',classificar(tAuto,{content:'Resposta: 1',finish:'stop'},{ok:false})==='errado',true);
  reg('teste manual cortado vira "cortado"',classificar(tMan,{content:'Prezados,',finish:'length'},{ok:null})==='cortado',true);
  reg('falha de chamada vira "erro"',classificar(tAuto,{content:'',error:'timeout',calls:[]},{ok:false})==='erro',true);
  console.log(`\n${falhas?'AUTOTESTE FALHOU':'AUTOTESTE OK'}: ${casos-falhas}/${casos} casos se comportaram como esperado.`);
  if(falhas)process.exitCode=1;
}

// ---------- Execução ----------
async function main(){
  // Conjunto: sem /props; o contexto útil vem de NCTX (menor entre o Principal por sessão e o Revisor).
  const props=process.env.KEY?{model_path:'conjunto',default_generation_settings:{n_ctx:Number(process.env.NCTX||0)}}:await fetch(base+'/props').then(r=>r.json());
  const nctx=props.default_generation_settings?.n_ctx||0;
  const only=String(process.env.ONLY||'').split(',').map(x=>x.trim()).filter(Boolean);
  const sel=selecionar(NIVEL,CTX_LONGO,only);
  // Calibra o tamanho do contexto longo com o tokenizador do próprio modelo.
  const cal={tokLinha:TOK_LINHA_PADRAO,calibrado:false};
  if(sel.some(t=>t.build))try{const am=registros(40,7).map(r=>r.texto).join('\n'),j=await postJson(base+'/tokenize',{content:am});
    if(Array.isArray(j.tokens)&&j.tokens.length>200){cal.tokLinha=j.tokens.length/40;cal.calibrado=true;}}catch{}
  console.log(`Bateria v2 · nível ${NIVEL} · ${sel.length} testes · n_ctx ${nctx||'?'} · MAX_TOKENS ${MAX} · CTX_LONGO ${CTX_LONGO.join(',')||'0'} · ${cal.tokLinha.toFixed(1)} tok/linha ${cal.calibrado?'(calibrado)':'(padrão)'}`);
  // ONLY refaz só esses testes e os troca no OUT existente (mantém os demais resultados).
  let results=[];
  if(only.length&&fs.existsSync(out))results=JSON.parse(fs.readFileSync(out,'utf8')).results||[];
  for(const t of sel){
    const maxT=maxDe(t,MAX),b=t.build?t.build(cal):null,prompt=b?b.prompt:t.prompt;
    let r,c,status;
    const precisa=t.alvo?t.alvo+maxT+MARGEM_CTX:0;
    if(precisa&&nctx&&precisa>nctx){
      status='pulado';r={content:'',reasoning:'',calls:[],error:''};c={ok:null,detail:`pulado: precisa de n_ctx >= ${precisa} (prompt ${t.alvo} + saída ${maxT} + margem ${MARGEM_CTX}); o servidor tem ${nctx}`};
    }else{
      try{
        if(t.simular)r=await conversa(t,prompt,maxT);
        else{r=await chat([{role:'user',content:prompt}],{max_tokens:maxT,...(t.tools?{tools:t.tools}:{})});r.calls=r.toolCalls.map(x=>({name:x.function?.name,arguments:x.function?.arguments}));}
      }catch(e){r={error:String(e.cause||e),content:'',reasoning:'',calls:[]};}
      c=await corrigir(t,r,b&&b.gab);status=classificar(t,r,c);
      if(status==='cortado')c.detail=`cortado em ${maxT} tokens (finish=length)`+(c.detail?' · '+c.detail:'');
      if(status==='erro'&&r.error)c.detail=r.error.slice(0,200);
    }
    const verdict=status==='ok'?true:status==='manual'||status==='pulado'||!t.check?null:false;
    const row={id:t.id,area:t.area,nivel:t.ctxLongo?'ctx-'+t.ctxLongo:t.nivel,verdict,status,detail:c.detail||'',secs:r.secs!==undefined?+r.secs.toFixed(1):undefined,tokens:r.tokens,promptTokens:r.promptTokens,
      reasoningChars:(r.reasoning||'').length,finish:r.finish,tg:r.tg&&+r.tg.toFixed(1),pp:r.pp&&+r.pp.toFixed(1),
      answer:r.calls.length?JSON.stringify(r.calls)+(r.content?'\n---\n'+r.content:''):r.content,error:r.error};
    const i=results.findIndex(x=>x.id===row.id);if(i>=0)results[i]=row;else results.push(row);
    console.log(`${TAG[status]} ${t.id.padEnd(22)} ${String(row.secs??'-').padStart(6)}s ${String(row.tokens??'-').padStart(5)} tok ${row.finish||''} ${row.detail?'| '+row.detail.slice(0,140):''}`);
    const n=k=>results.filter(x=>x.status===k).length;
    const resumo={ok:n('ok'),errado:n('errado'),cortado:n('cortado'),manual:n('manual'),erro:n('erro'),pulado:n('pulado'),automaticos:results.filter(x=>x.verdict!==null).length,secs:+results.reduce((s,x)=>s+(x.secs||0),0).toFixed(1)};
    const prev=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,'utf8')):{};
    fs.writeFileSync(out,JSON.stringify({...prev,model:props.model_path,ctx:nctx,bateria:'v2',nivel:NIVEL,maxTokens:MAX,ctxLongo:CTX_LONGO,resumo,results},null,2));

    {const MIN=Number(process.env.MIN_TG||0),MAXS=Number(process.env.MAX_SECS||0),med=a=>{a=a.filter(x=>x>0).sort((x,y)=>x-y);return a[a.length>>1];};
     const u3=results.slice(-3).map(x=>x.tg).filter(x=>x>0),tg=u3.length===3?+(u3.reduce((a,b)=>a+b,0)/3).toFixed(1):undefined,sec=med(results.map(x=>x.secs)),n=results.length;
     const lento=n>=3&&((MIN>0&&tg<MIN)?'velocidade baixa: não é usável':(MAXS>0&&sec>MAXS)?'tempo por pergunta alto: não é usável':'');
     if(lento){const p=JSON.parse(fs.readFileSync(out,'utf8'));
      p.abortado={motivo:lento,tgMedia3:tg,minimo:MIN||undefined,secsMediana:sec,maxSecs:MAXS||undefined,respondidas:n};
      fs.writeFileSync(out,JSON.stringify(p,null,2));console.log('ABORTADO: '+lento+' ('+tg+' tok/s nas últimas 3, mediana de '+sec+' s por pergunta)');process.exit(3);}}
  }
  const s=JSON.parse(fs.readFileSync(out,'utf8')).resumo;
  console.log(`\nResumo: ${s.ok}/${s.automaticos} certos · ${s.errado} errados · ${s.cortado} cortados · ${s.erro} com erro · ${s.manual} para avaliação manual · ${s.pulado} pulados · ${(s.secs/60).toFixed(1)} min\nResultado: ${out}`);
}

module.exports={TESTS,plano,selecionar,MAX_PADRAO,MAX_CTX_TESTE,MARGEM_CTX,numeros,temNum,numFinal,nomeFinal,respostaFinal,jsonPuro,classificar};
if(require.main===module){
  if(process.env.AUTOTESTE==='1')autoteste().catch(e=>{console.error('FALHA',e.stack||e);process.exitCode=1;});
  else if(process.env.DRY==='1')dry();
  else main().catch(e=>{console.error('FALHA',e.stack||e);process.exitCode=1;});
}
