'use strict';
// Modo sem tela: "llama-desktop-launcher --sem-tela". Não abre janela e liga a API de controle nesta execução, sem mudar
// a escolha salva. (--headless é uma opção do Chromium; por isso o nome próprio.)
const FLAGS=['--sem-tela','--no-window'];
const requested=(argv: string[])=>argv.some(a=>FLAGS.includes(a));
// O token nunca é impresso: só onde ele está.
function banner(api: {running: boolean; address: string; error: string|null; tokenSource: string; envVar: string},tokenFile: string) {
  if(!api.running)return `[launcher] Sem tela: a API de controle não subiu. ${api.error||''}`.trim();
  return `[launcher] Sem tela. API de controle em ${api.address} · token ${api.tokenSource==='env'?`da variável ${api.envVar}`:`em ${tokenFile}`} · encerre com Ctrl+C ou POST /v1/control/quit.`;
}
module.exports={FLAGS,requested,banner};
