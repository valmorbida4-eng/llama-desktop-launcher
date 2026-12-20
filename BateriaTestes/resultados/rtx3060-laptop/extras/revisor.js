// Mede Qwen4 (principal, perfil salvo) + revisor em 3 cenários. Servidores iniciados e parados por este script.
const { spawn, execSync } = require('node:child_process');
const EXE = 'C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe';
const Q4 = ['-m','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf','-fit','on','-c','16384','-fitt','256','-fa','on','--spec-type','draft-mtp','-md','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\mtp-Qwen4-35B-A3B-Q8_0.gguf','--spec-draft-n-max','2','--host','127.0.0.1','--port','8350','--parallel','1'];
const CODER = 'C:\\Modelos-GGUF\\Auxiliares\\Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf', GEMMA = 'C:\\Modelos-GGUF\\Gemma4\\gemma-4-E4B-it-Q4_K_M.gguf';
const cpu = m => ['-m',m,'-dev','none','-ngl','0','-c','8192','-fit','off','--host','127.0.0.1','--port','8351','--parallel','1'];
const gpu = m => ['-m',m,'-dev','CUDA0','-ngl','99','-c','8192','-fit','off','-fa','on','--host','127.0.0.1','--port','8351','--parallel','1'];
const CEN = [['Coder-7B na CPU (atual)', cpu(CODER)], ['Gemma E4B na CPU', cpu(GEMMA)], ['Gemma E4B na GPU', gpu(GEMMA)]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vram = () => execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits').toString().trim();
const ramLivre = () => (require('node:os').freemem()/1073741824).toFixed(1);
async function pronto(port, s=240) { for (let i=0;i<s;i++){ try{ const r=await fetch(`http://127.0.0.1:${port}/health`); if(r.ok) return true; }catch{} await sleep(1000);} return false; }
async function medir(port) { const out=[]; for (const q of ['Explique em 5 frases o que é fotossíntese.','Revise este código Python e aponte o erro: def soma(l):\n  t=0\n  for x in l: t=+x\n  return t']) {
  const r = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:q}],max_tokens:300})}).then(r=>r.json());
  out.push(Number(r.timings?.predicted_per_second||0).toFixed(1)); } return out.join(' e '); }
(async () => {
  for (const [nome, args] of CEN) {
    const rev = spawn(EXE, args, { stdio: 'ignore' });
    if (!await pronto(8351)) { console.log(nome, ': revisor não subiu'); rev.kill(); continue; }
    const v1 = vram();
    const q = spawn(EXE, Q4, { stdio: 'ignore' });
    const ok = await pronto(8350);
    const linha = { cenario: nome, vram_revisor_MiB: v1, vram_total_MiB: vram(), ram_livre_GB: ramLivre() };
    if (ok) { linha.qwen4_tok_s = await medir(8350); linha.revisor_tok_s = await medir(8351); linha.qwen4_depois = await medir(8350); } else linha.erro = 'Qwen4 não subiu';
    console.log(JSON.stringify(linha));
    q.kill(); rev.kill(); await sleep(6000);
  }
})();
