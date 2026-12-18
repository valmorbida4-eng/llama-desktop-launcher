'use strict';
// Programa falso da origem CLI: roda sob node e é comandado por FAKE_MODE (ver tests/cli_run.test.js).
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const mode = process.env.FAKE_MODE || '';
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
const stdoutOf = f => { const t = read(f); const m = t.split('=== stdout ===\n')[1]; return m === undefined ? t : m.split('\n=== stderr ===')[0]; };
const stay = () => setInterval(() => {}, 1000);
// Neto que dorme; o pai grava o PID dele de forma síncrona, antes de escrever qualquer saída.
const sleeper = (inheritStdout) => {
  const file = process.env.FAKE_PIDFILE;
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: ['ignore', inheritStdout ? 'inherit' : 'ignore', 'ignore'] });
  fs.writeFileSync(file, String(child.pid));
  fs.writeFileSync(file + '.pai', String(process.pid));
};
// Escreve em pedaços respeitando o backpressure.
const flood = (stream, total, then) => {
  const chunk = Buffer.alloc(64 * 1024, 'x'); let sent = 0;
  const pump = () => { while (sent < total) { sent += chunk.length; if (!stream.write(chunk)) return stream.once('drain', pump); } then(); };
  pump();
};

if (mode === 'ajuda-ok') { process.stdout.write(read('claude-ajuda.txt')); process.exit(0); }
if (mode === 'ajuda-sem-flags') { process.stdout.write('Usage: fake [options]\n'); process.exit(0); }
if (mode === 'ajuda-falha') { process.stderr.write('boom\n'); process.exit(3); }
if (mode === 'fixture') { // imprime o stdout de um arquivo de amostra; FAKE_STAY mantém o processo vivo
  process.stdout.write(stdoutOf(process.env.FAKE_FIXTURE), () => { if (process.env.FAKE_STAY) stay(); else process.exit(0); });
} else {
  const chunks = [];
  process.stdin.on('data', c => chunks.push(c));
  process.stdin.on('end', () => {
    const input = Buffer.concat(chunks).toString('utf8');
    const reply = text => stdoutOf('claude-texto.txt').split('\n').map(l => {
      if (!l.trim()) return l;
      const j = JSON.parse(l); if (typeof j.result === 'string') j.result = text; return JSON.stringify(j);
    }).join('\n') + '\n';
    if (mode === 'vazio') process.exit(0);
    else if (mode === 'stderr-grande') flood(process.stderr, 10 * 1024 * 1024, () => process.stdout.write(reply('ok'), () => process.exit(0)));
    else if (mode === 'saida-grande') { fs.writeFileSync(process.env.FAKE_PIDFILE, String(process.pid)); flood(process.stdout, 5 * 1024 * 1024, stay); }
    else if (mode === 'dorme') { sleeper(); stay(); }
    else if (mode === 'env') process.stdout.write(reply(Object.keys(process.env).join(',')), () => process.exit(0));
    else if (mode === 'agy-lider-sai') { sleeper(true); process.stdout.write(stdoutOf('agy-texto.txt'), () => process.exit(0)); }
    else if (mode === 'agy-resultado') { sleeper(); process.stdout.write(stdoutOf('agy-texto.txt')); stay(); }
    else process.stdout.write(reply(input), () => process.exit(0));
  });
}
