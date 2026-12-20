'use strict';
// Vídeos de ajuda: a lista (videos.json) e os vídeos ficam na release fixa "videos-ajuda" do GitHub. Cada vídeo diz
// a versão do launcher que mostra; de cada id fica a maior versão que não passe da instalada (ou, se todas forem mais
// novas, a mais nova, marcada como newer). O endereço de cada vídeo é montado aqui, nunca vem pronto da lista.

type Lang='pt-BR'|'en';
type HelpVideo={id: string; title: string; duration: number; version: string; url: string; newer: boolean};

const VIDEOS_BASE='https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/videos-ajuda/';
const VIDEOS_LIST_URL=VIDEOS_BASE+'videos.json';
const LIST_LIMIT=262144;
const LIST_TIMEOUT=10000;
const FILE_RE=/^[A-Za-z0-9._-]+\.mp4$/;
const VERSION_RE=/^\d+\.\d+\.\d+$/;

function helpVideoUrl(file: unknown): string|null {
  if(typeof file!=='string'||!FILE_RE.test(file)||file.startsWith('.'))return null;
  return VIDEOS_BASE+file;
}

function compareVersions(a: string,b: string): number {
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];
  return 0;
}

function pick(map: unknown,lang: Lang): unknown {
  if(!map||typeof map!=='object')return undefined;
  const m=map as Record<string,unknown>;
  return m[lang]??m['pt-BR'];
}

function parseHelpVideos(text: string,lang: Lang,appVersion: string): HelpVideo[] {
  let data: any;
  try{data=JSON.parse(text);}catch{throw Error('Lista de vídeos inválida.');}
  if(!data||!Array.isArray(data.videos))throw Error('Lista de vídeos inválida.');
  const valid: (HelpVideo&{order: number})[]=[];
  data.videos.forEach((v: any,order: number)=>{
    if(!v||typeof v!=='object')return;
    const id=typeof v.id==='string'?v.id.trim():'';
    const title=pick(v.title,lang);
    const fileMap=v.files&&typeof v.files==='object'?v.files:null;
    const file=fileMap?(helpVideoUrl(fileMap[lang])?fileMap[lang]:fileMap['pt-BR']):undefined;
    const url=helpVideoUrl(file);
    if(!id||typeof title!=='string'||!title.trim()||!url)return;
    if(typeof v.duration!=='number'||!Number.isFinite(v.duration)||v.duration<=0)return;
    if(typeof v.version!=='string'||!VERSION_RE.test(v.version))return;
    valid.push({id,title:title.trim(),duration:Math.round(v.duration),version:v.version,url,newer:compareVersions(v.version,appVersion)>0,order});
  });
  const chosen=new Map<string,HelpVideo&{order: number}>();
  for(const v of valid){
    const cur=chosen.get(v.id);
    if(!cur){chosen.set(v.id,v);continue;}
    // Prefere quem não é mais novo que a instalada; entre iguais nesse critério, a versão maior.
    if(cur.newer!==v.newer){if(!v.newer)chosen.set(v.id,v);continue;}
    if(compareVersions(v.version,cur.version)>0)chosen.set(v.id,v);
  }
  return [...chosen.values()]
    .sort((a,b)=>compareVersions(b.version,a.version)||a.order-b.order)
    .map(({order: _order,...v})=>v);
}

async function fetchHelpVideos(lang: Lang,appVersion: string,read: (url: string,limit: number,timeoutMs: number)=>Promise<string>):
  Promise<{ok: true; videos: HelpVideo[]}|{ok: false; error: string}> {
  try{return {ok:true,videos:parseHelpVideos(await read(VIDEOS_LIST_URL,LIST_LIMIT,LIST_TIMEOUT),lang,appVersion)};}
  catch{return {ok:false,error:'Não foi possível carregar a lista de vídeos.'};}
}

module.exports={VIDEOS_BASE,VIDEOS_LIST_URL,helpVideoUrl,parseHelpVideos,fetchHelpVideos,compareVersions};
