// Reaplica a correção de teste-visao.js a todas as respostas gravadas em resultados-visao.jsonl
const fs=require('fs'),f=__dirname+'/resultados-visao.jsonl',src=fs.readFileSync(__dirname+'/teste-visao.js','utf8');
const {verdade,NOTA,nota}=new Function(src.slice(src.indexOf('const verdade'),src.indexOf('function cfg()'))+';return {verdade,NOTA,nota}')();
fs.writeFileSync(f,fs.readFileSync(f,'utf8').trim().split('\n').map(l=>{const j=JSON.parse(l),t=j.resposta||'';let d;try{d=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch{return l}
const n=nota(d,/^nota/.test(j.caso)?NOTA:verdade);if(n.campos_ok!==j.campos_ok)console.log(j.modelo||'tiel',j.caso,j.campos_ok,'->',n.campos_ok);return JSON.stringify({...j,...n})}).join('\n')+'\n');