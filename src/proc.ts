'use strict';
const {execFile}=require('node:child_process');

// Encerra o processo e os filhos dele (no Windows, `taskkill /T`; nos demais, o grupo de processos, o que exige spawn com `detached`).
function killTree(child: any) {
  if(!child||child.exitCode!==null||child.killed&&child.signalCode)return;
  if(process.platform==='win32'&&child.pid)execFile('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true},()=>{});
  else try{process.kill(-child.pid,'SIGKILL');}catch{try{child.kill('SIGKILL');}catch{}}
}

module.exports={killTree};
