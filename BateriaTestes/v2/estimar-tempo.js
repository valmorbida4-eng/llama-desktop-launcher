'use strict';
// Tempo estimado da bateria v2 por modelo, neste PC (Ryzen 7 6800H · 31 GB · RTX 3060 Laptop 6 GB · CUDA).
// Por teste: (tokens de prompt ÷ velocidade de leitura) + (min(saída esperada × fator de raciocínio, limite) ÷ velocidade de geração).
// Velocidades e fator vêm dos JSONs da bateria v1 (../resultados-*). Onde não há medida neste PC, converte de outra máquina.
// Uso: node estimar-tempo.js   (imprime markdown)
const fs=require('node:fs'),path=require('node:path');
const B=require('./bateria-v2.js');
const raiz=path.join(__dirname,'..');
const ler=(...p)=>JSON.parse(fs.readFileSync(path.join(raiz,...p),'utf8'));
const mediana=a=>{a=a.filter(x=>x>0).sort((x,y)=>x-y);return a[a.length>>1];};
const f1=x=>x.toFixed(1).replace('.',','),f0=x=>String(Math.round(x));

// Medidas de um JSON da v1: geração = mediana de tg; leitura = tokens do contexto-longo ÷ (tempo − tempo de geração);
// tokens = total gerado nas 19 perguntas (raciocínio incluído).
function medida(j){
  const R=j.results,tg=mediana(R.map(r=>r.tg)),cl=R.find(r=>r.id==='contexto-longo');
  const pp=cl.promptTokens/(cl.secs-cl.tokens/(cl.tg||tg));
  return {tg,pp,tokens:R.reduce((s,r)=>s+(r.tokens||0),0),secs:R.reduce((s,r)=>s+(r.secs||0),0),
    previsto:R.reduce((s,r)=>s+(r.promptTokens||0)/pp+(r.tokens||0)/tg,0),load:j.loadSecs};
}
const coder=medida(ler('resultados-rtx3060','Qwen2.5-Coder-7B-Instruct-Q4_K_M-12K-CUDA0.json'));
const qwen=medida(ler('resultados-rtx3060','Qwen4-35B-A3B-UD-IQ4_XS-16K-mtp-perfil.json'));
const qwenRx=medida(ler('resultados-ref-rx6600','Qwen4-35B-A3B-IQ4_XS-mtp.json'));
const inkRx=medida(ler('resultados-ref-rx6600','Inkling-2-Mini-UD-Q4_K_M.json'));
// Fator de raciocínio: tokens que o modelo gerou na v1 ÷ tokens de um modelo que responde direto (Coder-7B, sem raciocínio).
const BASE=coder.tokens,fator=tokens=>tokens/BASE;
// Conversão RX 6600 -> este PC: razão observada no Qwen4 35B-A3B IQ4_XS com MTP, medido nas duas máquinas.
const conv={tg:qwen.tg/qwenRx.tg,pp:qwen.pp/qwenRx.pp};
// Números do ../relatorio.md (RX 6600), que não têm JSON nesta pasta.
const REL={e4b:{tg:43.8,pp:1205,min:4.6,ctxSecs:15},g26:{tg:17.3,pp:210,min:12.1,ctxPrompt:7300},g26fit:{tg:9.4,pp:135}};
const tokE4b=(REL.e4b.min*60-REL.e4b.ctxSecs)*REL.e4b.tg;
const tokG26=(REL.g26.min*60-REL.g26.ctxPrompt/REL.g26.pp)*REL.g26.tg;

// central = estimativa principal; pior = pior caso razoável (null quando o modelo foi medido neste PC).
const MODELOS=[
  {nome:'Qwen4 35B-A3B UD-IQ4_XS (perfil salvo, MTP)',central:{tg:qwen.tg,pp:qwen.pp,f:fator(qwen.tokens)},pior:null,
    fonte:`medido neste PC (resultados-rtx3060): geração ${f1(qwen.tg)} tok/s, leitura ${f0(qwen.pp)} tok/s, ${qwen.tokens} tokens na v1`},
  {nome:'Qwen2.5-Coder-7B Q4_K_M (`-fit on`, 24/29 camadas)',central:{tg:coder.tg,pp:coder.pp,f:1},pior:null,
    fonte:`medido neste PC: geração ${f1(coder.tg)} tok/s, leitura ${f0(coder.pp)} tok/s (contexto longo da v1), sem raciocínio`},
  {nome:'Qwen2.5-Coder-7B Q4_K_M (`-ngl 99`, tudo na GPU)',central:{tg:59,pp:coder.pp,f:1},pior:null,
    fonte:`geração 59 tok/s do RESUMO.md deste PC; leitura mantida em ${f0(coder.pp)} tok/s (conservador)`},
  {nome:'Gemma 4 E4B Q4_K_M',central:{tg:REL.e4b.tg*Math.sqrt(conv.tg),pp:REL.e4b.pp,f:fator(tokE4b)},pior:{tg:REL.e4b.tg,pp:REL.e4b.pp/2,f:fator(tokE4b)},
    fonte:`RX 6600 (relatorio.md): 43,8 tok/s, leitura 1.205 tok/s, 4,6 min na v1 (≈ ${f0(tokE4b)} tokens). Geração × ${f1(Math.sqrt(conv.tg))} (raiz da razão do Qwen4, porque o modelo cabe na GPU nas duas máquinas); pior caso = velocidade da RX 6600 e metade da leitura`},
  {nome:'LFM2.5-8B-A1B Q4_K_M',central:{tg:80,pp:1200,f:2},pior:{tg:45,pp:400,f:4},
    fonte:'SUPOSIÇÃO, sem medida em lugar nenhum: MoE pequeno (1B ativo) que cabe na GPU; geração entre o Coder-7B (59) e o dobro; fator de raciocínio 2 (pior caso 4)'},
  {nome:'Gemma 4 26B-A4B QAT Q4_0',central:{tg:REL.g26.tg*conv.tg,pp:REL.g26.pp*conv.pp,f:fator(tokG26)},pior:{tg:REL.g26fit.tg,pp:REL.g26fit.pp,f:fator(tokG26)},
    fonte:`RX 6600 com perfil ajustado (relatorio.md): 17,3 tok/s, leitura 210 tok/s, 12,1 min na v1 (≈ ${f0(tokG26)} tokens) × razão do Qwen4; pior caso = RX 6600 só com \`-fit on\` (9,4 e 135 tok/s)`},
  {nome:'Inkling 2 Mini UD-Q4_K_M',central:{tg:inkRx.tg*conv.tg,pp:inkRx.pp*conv.pp,f:fator(inkRx.tokens)},pior:{tg:inkRx.tg,pp:inkRx.pp,f:fator(inkRx.tokens)},
    fonte:`RX 6600 (resultados-ref-rx6600): ${f1(inkRx.tg)} tok/s, leitura ${f0(inkRx.pp)} tok/s, ${inkRx.tokens} tokens na v1 × razão do Qwen4; pior caso = velocidade da RX 6600`},
];

function segundos(v,plano){return plano.reduce((s,t)=>s+t.promptTok/v.pp+Math.min(t.saida*v.f,t.max)/v.tg,0);}
const curta=B.plano('curta'),longa=B.plano('longa'),ctx=k=>B.plano('longa',[k]).filter(t=>t.ctxLongo===k);
const cel=(m,p)=>{const c=segundos(m.central,p)/60;return m.pior?`${f1(c)} (até ${f1(segundos(m.pior,p)/60)})`:f1(c);};

const L=[];
L.push('| Modelo | Curta (min) | Longa (min) | + CTX_LONGO=16k (min) | + CTX_LONGO=24k (min) | Geração / leitura / fator usados |');
L.push('|---|---|---|---|---|---|');
for(const m of MODELOS)L.push(`| ${m.nome} | ${cel(m,curta)} | ${cel(m,longa)} | +${cel(m,ctx('16k'))} | +${cel(m,ctx('24k'))} | ${f0(m.central.tg)} tok/s / ${f0(m.central.pp)} tok/s / ${f1(m.central.f)}× |`);
L.push('');
L.push(`Testes: curta ${curta.length} (prompt ≈ ${curta.reduce((s,t)=>s+t.promptTok,0)} tok, saída esperada ≈ ${curta.reduce((s,t)=>s+t.saida,0)} tok); longa ${longa.length} (prompt ≈ ${longa.reduce((s,t)=>s+t.promptTok,0)} tok, saída esperada ≈ ${longa.reduce((s,t)=>s+t.saida,0)} tok). A longa já inclui as perguntas da curta.`);
L.push('');
L.push('Fonte de cada número:');
for(const m of MODELOS)L.push(`- **${m.nome}:** ${m.fonte}.`);
L.push('');
L.push('Como ler:');
L.push('- Tempo de cada teste = tokens de prompt ÷ leitura + min(saída esperada × fator, limite de tokens) ÷ geração. O valor entre parênteses é o pior caso razoável.');
L.push(`- Fator de raciocínio = tokens gerados na bateria v1 ÷ ${BASE} (o que o Coder-7B, que responde direto, gerou neste PC nas mesmas 19 perguntas).`);
L.push(`- Conversão RX 6600 → este PC: o Qwen4 35B-A3B IQ4_XS com MTP fez ${f1(qwenRx.tg)} tok/s e leitura de ${f0(qwenRx.pp)} tok/s lá, contra ${f1(qwen.tg)} e ${f0(qwen.pp)} aqui: geração × ${f1(conv.tg)}, leitura × ${f1(conv.pp)}.`);
L.push(`- Conferência da fórmula na v1, com os tokens reais: Qwen4 previsto ${f0(qwen.previsto)} s, medido ${f0(qwen.secs)} s; Coder-7B previsto ${f0(coder.previsto)} s, medido ${f0(coder.secs)} s. A fórmula fica até uns 10% abaixo, porque não conta o custo fixo de cada chamada.`);
L.push(`- Não inclui a carga do modelo (v1 neste PC: Qwen4 ${qwen.load??'?'} s, Coder-7B ${coder.load??'?'} s).`);
L.push('- As colunas CTX_LONGO são o acréscimo de cada teste de contexto grande e exigem n_ctx de pelo menos 18.512 (16k) ou 26.512 (24k).');
console.log(L.join('\n'));
