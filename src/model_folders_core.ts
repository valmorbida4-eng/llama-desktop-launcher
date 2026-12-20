'use strict';
// Regras das pastas do modelo que não mexem em disco: configuração, apelidos (o modelo nunca vê o caminho completo),
// caminho pedido pelo modelo (só dentro da pasta), arquivo binário e os textos de listagem e de gravação.
const nodePath = require('node:path');

type FolderEntry = {path: string; write: boolean};
type FoldersConfig = {enabled: boolean; defaultOn: boolean; network: boolean; mode: 'aprovar'|'automatico'; list: FolderEntry[]};
const MAX_FOLDERS=20;

function normalizeFoldersConfig(v: any): FoldersConfig {
  const o=v&&typeof v==='object'?v:{};
  const list: FolderEntry[]=[];const seen=new Set<string>();
  for(const it of Array.isArray(o.list)?o.list:[]){
    const p=it&&typeof it.path==='string'?it.path.trim():'';
    if(!p||!nodePath.win32.isAbsolute(p)&&!nodePath.posix.isAbsolute(p))continue;
    const k=p.toLowerCase().replace(/[\\/]+$/,'');
    if(seen.has(k)||list.length>=MAX_FOLDERS)continue;
    seen.add(k);list.push({path:p,write:it.write===true});
  }
  return {enabled:o.enabled===true,defaultOn:o.defaultOn===true,network:o.network===true,mode:o.mode==='automatico'?'automatico':'aprovar',list};
}

function aliasesOf(list: FolderEntry[]): (FolderEntry&{alias: string})[] {
  const used=new Map<string,number>();
  return list.map(f=>{
    const trimmed=f.path.replace(/[\\/]+$/,'');
    let base=trimmed.split(/[\\/]/).pop()||'';
    if(!base||/^[a-zA-Z]:$/.test(base))base=(trimmed.match(/^([a-zA-Z]):?/)||[,'pasta'])[1]||'pasta';
    const n=(used.get(base.toLowerCase())||0)+1;used.set(base.toLowerCase(),n);
    return {...f,alias:n>1?base+' ('+n+')':base};
  });
}

const RESERVED=/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
function isUnsafeName(n: string): boolean {
  return /[<>:"|?*\x00-\x1f]/.test(n)||RESERVED.test(n)||/[. ]$/.test(n);
}

const OUTSIDE='Caminho fora das pastas liberadas. Use o nome de uma pasta da lista (folder_list) seguido do caminho dentro dela, como Docs/notas.txt.';
// "Docs/a/b.txt" -> {alias:'Docs', rest:['a','b.txt']}. Recusa caminho absoluto, de rede, ".." e nomes inválidos.
function splitModelPath(p: any): {alias: string; rest: string[]} {
  const s=String(p??'').trim();
  if(/^[a-zA-Z]:/.test(s)||/^[\\/]{2}/.test(s))throw Error(OUTSIDE);
  const parts=s.split(/[\\/]+/).filter(x=>x&&x!=='.');
  if(!parts.length)throw Error('Caminho inválido: informe a pasta, como Docs ou Docs/notas.txt.');
  for(const x of parts){
    if(x==='..')throw Error(OUTSIDE);
    if(isUnsafeName(x))throw Error('Nome inválido no caminho: "'+x.replace(/[\x00-\x1f]/g,'?').slice(0,60)+'" não é permitido no Windows.');
  }
  // O apelido pode ter espaços e "(2)", mas não barra: é sempre o primeiro trecho.
  return {alias:parts[0],rest:parts.slice(1)};
}

function looksBinary(buf: Buffer): boolean {
  const n=Math.min(buf.length,8192);
  for(let i=0;i<n;i++)if(buf[i]===0)return true;
  return false;
}

const sizeText=(n: number)=>n<1024?n+' B':n<1048576?(n/1024).toFixed(n<10240?1:0).replace('.',',')+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
function formatListing(display: string,entries: {name: string; dir: boolean; size: number}[],max: number): string {
  const head='Conteúdo de '+display+' ('+entries.length+(entries.length===1?' item':' itens')+'):\n';
  let text=head;
  for(const e of entries){
    const line=e.dir?e.name+'/':e.name+'  ('+sizeText(e.size)+')';
    if(text.length+line.length+1>max){text+='[lista cortada para caber no contexto]';return text;}
    text+=line+'\n';
  }
  return text.trimEnd();
}

function describeWrite(display: string,chars: number,exists: boolean): string {
  return exists?'substituir o arquivo '+display+' ('+chars+' caracteres; a versão atual vai para a Lixeira)':'criar o arquivo '+display+' ('+chars+' caracteres)';
}

module.exports={normalizeFoldersConfig,aliasesOf,splitModelPath,isUnsafeName,looksBinary,formatListing,describeWrite,sizeText,MAX_FOLDERS};
