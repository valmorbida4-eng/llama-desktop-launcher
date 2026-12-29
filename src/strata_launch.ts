'use strict';
// Configurações criadas pelo "strata launch": ficam na pasta de estado do Strata/PolyStrata, não na instalação.
// Importar copia para strata-<nome>.json na pasta do motor, sem chave de API, endereço nem porta (são do launcher).
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

const DROP=['api_key','host','port','log','open_browser'];
const SECRET=/(^|_)(api_?key|password|secret|token)$/i;
function launchDir(distribution: string,{env=process.env,platform=process.platform,home=os.homedir()}: any={}) {
  const poly=distribution==='PolyStrata';
  if(platform==='win32')return path.join(env.LOCALAPPDATA||path.join(home,'AppData','Local'),poly?'PolyStrata':'Strata','launch');
  return path.join(env.XDG_STATE_HOME||path.join(home,'.local','state'),poly?'polystrata':'strata','launch');
}
function read(file: string): any {
  try{if(fs.statSync(file).size>1024*1024)return null;const data=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));return data&&typeof data==='object'&&Array.isArray(data.args)&&typeof data.exe==='string'?data:null;}catch{return null;}
}
function list(dir: string): {file: string; name: string; config: any}[] {
  let names: string[]=[];try{names=fs.readdirSync(dir);}catch{return [];}
  return names.filter(n=>/^[a-z0-9][a-z0-9_.-]*\.json$/i.test(n)&&!/\.(tune|choices|shared-settings)\.json$/i.test(n)).sort()
    .map(n=>({file:path.join(dir,n),name:n.replace(/\.json$/i,''),config:read(path.join(dir,n))})).filter(x=>x.config);
}
function clean(config: any) {return Object.fromEntries(Object.entries(config).filter(([key])=>!DROP.includes(key)&&!SECRET.test(key)));}
// Não substitui um arquivo que já existe: ele pode ter ajustes feitos à mão.
function importAll(installs: {dir: string; distribution: string}[],where=launchDir) {
  const imported: string[]=[],existing: string[]=[],done=new Set<string>();
  for(const install of installs){
    if(done.has(install.distribution))continue;done.add(install.distribution);
    for(const item of list(where(install.distribution))){
      const target=path.join(install.dir,`strata-${item.name.replace(/^strata-/i,'')}.json`);
      try{fs.writeFileSync(target,JSON.stringify(clean(item.config),null,1),{flag:'wx'});imported.push(path.basename(target));}
      catch(error){if(error.code!=='EEXIST')throw error;existing.push(path.basename(target));}
    }
  }
  return {imported,existing};
}
module.exports={launchDir,list,clean,importAll};
