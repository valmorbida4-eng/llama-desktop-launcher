'use strict';
// Vídeos de ajuda: a lista (docs/help-videos.json) fica no main do repositório e os vídeos, em releases "videos-ajuda*".
// As releases são imutáveis: vídeos novos vão numa release nova, citada no campo release de cada vídeo. Cada vídeo diz
// a versão do launcher que mostra; de cada id fica a maior versão que não passe da instalada (ou, se todas forem mais
// novas, a mais nova, marcada como newer). O endereço de cada vídeo é montado aqui, nunca vem pronto da lista.

type Lang='pt-BR'|'en';
type HelpVideo={id: string; title: string; duration: number; version: string; url: string; newer: boolean};

const VIDEOS_BASE='https://github.com/valmorbida4-eng/llama-desktop-launcher/releases/download/';
const VIDEOS_LIST_URL='https://raw.githubusercontent.com/valmorbida4-eng/llama-desktop-launcher/main/docs/help-videos.json';
const DEFAULT_RELEASE='videos-ajuda';
const RELEASE_RE=/^videos-ajuda(-\d+(\.\d+){1,2}(-\d+)?)?$/;
const LIST_LIMIT=262144;
const LIST_TIMEOUT=10000;
const FILE_RE=/^[A-Za-z0-9._-]+\.mp4$/;
const VERSION_RE=/^\d+\.\d+\.\d+$/;

function helpVideoUrl(file: unknown,release: unknown=DEFAULT_RELEASE): string|null {
  if(typeof file!=='string'||!FILE_RE.test(file)||file.startsWith('.'))return null;
  if(typeof release!=='string'||!RELEASE_RE.test(release))return null;
  return VIDEOS_BASE+release+'/'+file;
}
// Só endereços que o launcher mesmo montaria (usado ao abrir no navegador).
function isHelpVideoUrl(url: unknown): boolean {
  if(typeof url!=='string'||!url.startsWith(VIDEOS_BASE))return false;
  const [release,file,...rest]=url.slice(VIDEOS_BASE.length).split('/');
  return !rest.length&&helpVideoUrl(file,release)===url;
}

// Só X.Y.Z conta: um sufixo como -beta.1 na versão instalada não pode estragar a comparação.
function compareVersions(a: string,b: string): number {
  const x=a.split('-')[0].split('.').map(Number),y=b.split('-')[0].split('.').map(Number);
  for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];
  return 0;
}

function pick(map: unknown,lang: Lang): unknown {
  if(!map||typeof map!=='object')return undefined;
  const m=map as Record<string,unknown>;
  const v=m[lang];
  return typeof v==='string'&&v.trim()?v:m['pt-BR'];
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
    const file=fileMap?(helpVideoUrl(fileMap[lang],v.release)?fileMap[lang]:fileMap['pt-BR']):undefined;
    const url=helpVideoUrl(file,v.release);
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

// Lê um endereço https com prazo e limite em bytes. Segue até 5 redirecionamentos, só para https. No prazo,
// a requisição em andamento é cancelada. Os bytes são juntados antes de decodificar (UTF-8 partido não quebra).
type Get=(url: string,opts: object,cb: (res: any)=>void)=>any;
function readLimited(url: string,limit: number,timeoutMs: number,get: Get=require('node:https').get): Promise<string> {
  return new Promise((resolve,reject)=>{
    let req: any=null,res: any=null,done=false;
    const finish=(err: Error|null,value?: string)=>{if(done)return;done=true;clearTimeout(timer);if(err){res?.destroy?.();req?.destroy?.();reject(err);}else resolve(value as string);};
    const timer=setTimeout(()=>finish(Error('Prazo esgotado.')),timeoutMs);
    const open=(target: string,redirects: number)=>{
      if(redirects>5||!target.startsWith('https://'))return finish(Error('Redirecionamento inválido.'));
      req=get(target,{headers:{'User-Agent':'Llama-Desktop-Launcher'}},(r: any)=>{
        if(done){r.destroy?.();return;}
        if([301,302,303,307,308].includes(r.statusCode)&&r.headers?.location){r.resume?.();return open(new URL(r.headers.location,target).href,redirects+1);}
        if(r.statusCode!==200){r.resume?.();return finish(Error(`HTTP ${r.statusCode}`));}
        res=r;const parts: Buffer[]=[];let size=0;
        r.on('data',(chunk: Buffer)=>{size+=chunk.length;if(size>limit)return finish(Error('Resposta grande demais.'));parts.push(chunk);});
        r.on('end',()=>finish(null,Buffer.concat(parts).toString('utf8')));
        r.on('error',(err: Error)=>finish(err));
      });
      req?.on?.('error',(err: Error)=>finish(err));
    };
    open(url,0);
  });
}

async function fetchHelpVideos(lang: Lang,appVersion: string,read: (url: string,limit: number,timeoutMs: number)=>Promise<string>):
  Promise<{ok: true; videos: HelpVideo[]}|{ok: false; error: string}> {
  try{return {ok:true,videos:parseHelpVideos(await read(VIDEOS_LIST_URL,LIST_LIMIT,LIST_TIMEOUT),lang,appVersion)};}
  catch{return {ok:false,error:'Não foi possível carregar a lista de vídeos.'};}
}

module.exports={VIDEOS_BASE,VIDEOS_LIST_URL,helpVideoUrl,isHelpVideoUrl,parseHelpVideos,fetchHelpVideos,compareVersions,readLimited};
