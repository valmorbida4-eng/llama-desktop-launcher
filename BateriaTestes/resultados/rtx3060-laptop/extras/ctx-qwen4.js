// Qwen4 sozinho (perfil salvo: fit on, fitt 256, fa on, MTP 2) com contextos maiores; mede VRAM, geração e leitura de um prompt de ~12K tokens.
const { spawn, execSync } = require('node:child_process'), os = require('node:os');
const EXE = 'C:\\Modelos-GGUF\\llama-b13023\\llama-server.exe';
const base = ['-m','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf','-fit','on','-fitt','256','-fa','on','--spec-type','draft-mtp','-md','C:\\Modelos-GGUF\\Qwen4-35B-A3B\\mtp-Qwen4-35B-A3B-Q8_0.gguf','--spec-draft-n-max','2','--host','127.0.0.1','--port','8350','--parallel','1'];
const CEN = [['16K','16384',[]],['32K','32768',[]],['64K','65536',[]],['128K','131072',[]],['128K KV q8_0','131072',['-ctk','q8_0','-ctv','q8_0']]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vram = () => execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits').toString().trim();
async function pronto(s=300){for(let i=0;i<s;i++){try{if((await fetch('http://127.0.0.1:8350/health')).ok)return true}catch{}await sleep(1000)}return false}
const chat = (content, max) => fetch('http://127.0.0.1:8350/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:[{role:'user',content}],max_tokens:max})}).then(r=>r.json());
const gerar = n => Array.from({length: n}, (_, i) => `Registro ${i}: o lote ${1000+i} saiu do armazém ${i%17} com ${(i*37)%500} sacas de soja às ${i%24}h.`).join('\n');
const t12 = gerar(330), t30 = gerar(830);
(async () => {
  for (const [nome, c, extra] of CEN) {
    const log = [];
    const p = spawn(EXE, [...base, '-c', c, ...extra], { stdio: ['ignore', 'ignore', 'pipe'] });
    p.stderr.on('data', d => log.push(String(d)));
    if (!await pronto()) { console.log(JSON.stringify({ cenario: nome, erro: 'não subiu', fim_log: log.join('').slice(-300) })); p.kill(); await sleep(5000); continue; }
    const l = log.join(''); const cam = (l.match(/offloaded (\d+\/\d+) layers/) || [])[1];
    await chat('Diga oi.', 20);
    const g = []; for (let i = 0; i < 2; i++) { const r = await chat('Explique em 6 frases como funciona um silo de grãos.', 300); g.push(Number(r.timings?.predicted_per_second || 0).toFixed(1)); }
    const lp = await chat(t12 + '\n\nQuantas sacas saíram no registro 277? Responda só o número.', 50);
    const lp2 = Number(c) >= 65536 ? await chat(t30 + '\n\nQuantas sacas saíram no registro 777? Responda só o número.', 50) : null;
    console.log(JSON.stringify({ cenario: nome, camadas_gpu: cam, vram_MiB: vram(), ram_livre_GB: (os.freemem()/1073741824).toFixed(1), geracao_tok_s: g.join(' e '), prompt_tokens: lp.timings?.prompt_n, leitura_tok_s: Number(lp.timings?.prompt_per_second||0).toFixed(0), certo12: (lp.choices?.[0]?.message?.content||'').includes(String((277*37)%500)), leitura30_tok_s: lp2 ? Number(lp2.timings?.prompt_per_second||0).toFixed(0) : null, prompt30: lp2?.timings?.prompt_n, certo30: lp2 ? (lp2.choices?.[0]?.message?.content||'').includes(String((777*37)%500)) : null }));
    p.kill(); await sleep(6000);
  }
})();
