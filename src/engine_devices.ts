'use strict';
// Placa salva que o motor não tem (CUDA0, Vulkan1… são nomes de cada motor) e o motivo de um motor que não abriu.

// Nomes pedidos que não estão na lista do motor. Sem lista (vazia ou com falha) não dá para afirmar nada.
function missing(wanted: any,listed: any): string[] {
  const names=new Set((Array.isArray(listed)?listed:[]).map((d: any)=>String(d?.name||'').toLowerCase()).filter(Boolean));
  if(!names.size)return [];
  // O llama.cpp não diferencia maiúsculas no nome do dispositivo.
  return [...new Set(String(wanted||'').split(',').map(name=>name.trim()).filter(name=>name&&!/^(none|cpu)$/i.test(name)&&!names.has(name.toLowerCase())))];
}
function message(names: string[],listed: any): string {
  const have=(listed||[]).map((d: any)=>d.name).join(', ');
  return `O motor não encontrou ${names.length>1?'os dispositivos':'o dispositivo'} ${names.join(', ')}. Este motor tem ${have}. Escolha Automático ou um desses em Dispositivo.`;
}
function check(wanted: any,listed: any): void {
  const names=missing(wanted,listed);
  if(names.length)throw Object.assign(Error(message(names,listed)),{code:'unknown_device'});
}

const EXITED=/encerrou antes de ficar pronto/;
// A linha do registro que diz por que o motor saiu. No llama.cpp, os erros (" E ") se repetem em cascata e a causa vem
// primeiro; nos outros motores, o erro que derrubou o processo é o último.
function errorLine(log: any): string {
  const lines=String(log||'').split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith('[launcher]'));
  const own=lines.filter(line=>/^[\d.]+ E /.test(line)&&!/fit_params/.test(line)).map(line=>line.replace(/^[\d.]+ E +/,''));
  const found=lines.filter(line=>/error while handling argument|invalid argument|unrecognized argument|unknown argument/i.test(line)).pop()
    ||own.find(line=>/allocat|out of memory|error loading model: (?!llama_model_loader: failed to load)/i.test(line))||own[0]
    ||lines.filter(line=>/\berror\b|\bfailed\b|\bexception\b|out of memory/i.test(line)).pop()||'';
  // Só o nome do arquivo: a resposta da API não leva caminhos deste computador.
  return found.replace(/(['"])(?:[A-Za-z]:[\\/]|\/)[^'"]*[\\/]([^'"\\/]+)\1/g,'$1$2$1').replace(/(?:[A-Za-z]:[\\/]|(?<![\w:/.])\/)(?:[^\s'"\\/]+[\\/])+([^\s'"\\/]+)/g,'$1').slice(0,300);
}
function withReason(error: any,log: any): any {
  if(!EXITED.test(String(error?.message)))return error;
  const line=errorLine(log);
  return line?Object.assign(Error(`${error.message} O motor informou: ${line}`),{code:error.code}):error;
}
module.exports={missing,message,check,errorLine,withReason};
