'use strict';
// Cofre de chaves das funções de API, por área: `funcoes` (Principal e Revisor) e `decisor`.
// Chaves cifradas pelo `cipher` (safeStorage do Electron no app; falso nos testes). Sem cofre, só na memória.
// A chave nunca entra em mensagem de erro nem em log.
const fs = require('node:fs');
const path = require('node:path');
const {providerById,DECISION_PROVIDER} = require('./api_providers');

type Area='funcoes'|'decisor';
type Source='saved'|'session'|'env';
type Cipher={isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string};

const FORMAT='llama-launcher-chaves';
const AREAS: Area[]=['funcoes','decisor'];
const MAX_KEY=500;

function checkArea(area: Area, providerId: string) {
  if(!AREAS.includes(area))throw Error('Área desconhecida.');
  const p=providerById(providerId);
  if(area==='decisor'&&providerId!==DECISION_PROVIDER)throw Error('O Decisor por API usa só a OpenRouter.');
  return p;
}

function createKeyStore(o: {file: string; cipher: Cipher; env?: Record<string,string|undefined>}) {
  const {file,cipher}=o;
  const env=o.env||process.env;
  const session: Record<Area,Record<string,string>>={funcoes:{},decisor:{}};

  function load(): Record<Area,Record<string,string>> {
    const out: Record<Area,Record<string,string>>={funcoes:{},decisor:{}};
    try{
      const data=JSON.parse(fs.readFileSync(file,'utf8'));
      if(!data||data.formato!==FORMAT)return out;
      for(const a of AREAS){
        const src=data[a];
        if(!src||typeof src!=='object')continue;
        for(const [id,v] of Object.entries(src))if(typeof v==='string')out[a][id]=v;
      }
    }catch{}
    return out;
  }

  function persist(data: Record<Area,Record<string,string>>): void {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const tmp=`${file}.tmp`;
    fs.writeFileSync(tmp,JSON.stringify({formato:FORMAT,versao:1,funcoes:data.funcoes,decisor:data.decisor}),{mode:0o600});
    fs.renameSync(tmp,file);
  }

  function savedKey(area: Area, providerId: string): string|null {
    const b64=load()[area][providerId];
    if(!b64)return null;
    try{
      const key=cipher.decryptString(Buffer.from(b64,'base64'));
      return key||null;
    }catch{return null;}
  }

  function save(area: Area, providerId: string, key: string): 'saved'|'session' {
    checkArea(area,providerId);
    if(typeof key!=='string'||!key.trim()||/[\r\n]/.test(key)||key.length>MAX_KEY)throw Error('Chave inválida.');
    const clean=key.trim();
    let available=false;
    try{available=!!cipher.isEncryptionAvailable();}catch{}
    if(!available){
      session[area][providerId]=clean;
      return 'session';
    }
    const data=load();
    data[area][providerId]=cipher.encryptString(clean).toString('base64');
    persist(data);
    delete session[area][providerId];
    return 'saved';
  }

  function remove(area: Area, providerId: string): void {
    checkArea(area,providerId);
    delete session[area][providerId];
    const data=load();
    if(data[area][providerId]===undefined)return;
    delete data[area][providerId];
    persist(data);
  }

  function resolve(area: Area, providerId: string): {key: string; source: Source}|null {
    const p=checkArea(area,providerId);
    const saved=savedKey(area,providerId);
    if(saved)return {key:saved,source:'saved'};
    if(session[area][providerId])return {key:session[area][providerId],source:'session'};
    const e=String(env[p.envVar]||'').trim();
    if(e)return {key:e,source:'env'};
    return null;
  }

  function status(area: Area, providerId: string): {source: Source|'none'; envVar: string} {
    const p=checkArea(area,providerId);
    const r=resolve(area,providerId);
    return {source:r?r.source:'none',envVar:p.envVar};
  }

  return {save,remove,resolve,status};
}

module.exports={createKeyStore};
