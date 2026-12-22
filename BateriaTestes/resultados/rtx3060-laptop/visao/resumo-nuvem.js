// Soma por modelo e rodada das linhas da nuvem em resultados-visao.jsonl, com custo, tempo mediano e campos inventados
const L=require('fs').readFileSync(__dirname+'/resultados-visao.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)).filter(j=>j.rodada);
const custo={};for(const j of L)custo[j.modelo]=(custo[j.modelo]||0)+(j.custo||0); // inclui as tentativas repetidas
{const u=new Map;for(const j of L)u.set([j.modelo,/sem rac/.test(j.config),j.rodada,j.caso].join(),j);L.length=0;L.push(...u.values())} // vale a última tentativa de cada caso
const g={};for(const j of L){const k=j.modelo+(j.modelo==='qwen4-nuvem'?' '+(/sem rac/.test(j.config)?'sem':'com'):'');const m=(g[k]??={custo:0,t:[],r:{},inv:{},n:0,vazio:0});m.n++;m.custo+=j.custo||0;m.t.push(j.segundos);if(j.sem_resposta)m.vazio++;
const x=(m.r[j.rodada]??={l:[0,0,0],g:[0,0,0]})[/-[123]-/.test(j.caso)?'g':'l'];x[0]+=j.campos_ok;x[1]+=j.errados;x[2]+=j.de;
if(/-[123]-/.test(j.caso))for(const[c,v]of Object.entries(j.detalhe))if(/^ERRO/.test(v))m.inv[c+'='+v.slice(5,-1)]=(m.inv[c+'='+v.slice(5,-1)]||0)+1}
for(const[k,m]of Object.entries(g))console.log(k,'| docs',m.n,'vazios',m.vazio,'|',Object.entries(m.r).map(([i,x])=>`r${i} limpos ${x.l.join('/')} gastos ${x.g.join('/')}`).join(' ; '),'| US$',m.custo.toFixed(4),'| mediana',m.t.sort((a,b)=>a-b)[m.t.length>>1],'s |',Object.entries(m.inv).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x.join('×')).join(', '));
console.log('custo total',custo);
