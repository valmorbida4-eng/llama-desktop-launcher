'use strict';

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

export type AssistantModel = { id: string; name: string; repo: string; file: string; url: string; bytes: number; sha256: string };

const hf = (repo: string, file: string) => `https://huggingface.co/${repo}/resolve/main/${file}`;

// Candidatos avaliados (só CPU, -ngl 0, -t 2, -c 8192); SHA-256 conferidos com o Hugging Face.
export const CANDIDATES: AssistantModel[] = [
  { id: 'qwen3-0.6b', name: 'Qwen3 0.6B (Q4_K_M)', repo: 'unsloth/Qwen3-0.6B-GGUF', file: 'Qwen3-0.6B-Q4_K_M.gguf', url: hf('unsloth/Qwen3-0.6B-GGUF', 'Qwen3-0.6B-Q4_K_M.gguf'), bytes: 396705472, sha256: 'ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a' },
  { id: 'gemma-3-1b', name: 'Gemma 3 1B it (Q4_K_M)', repo: 'ggml-org/gemma-3-1b-it-GGUF', file: 'gemma-3-1b-it-Q4_K_M.gguf', url: hf('ggml-org/gemma-3-1b-it-GGUF', 'gemma-3-1b-it-Q4_K_M.gguf'), bytes: 806058240, sha256: '8ccc5cd1f1b3602548715ae25a66ed73fd5dc68a210412eea643eb20eb75a135' },
  { id: 'qwen3-1.7b', name: 'Qwen3 1.7B (Q4_K_M)', repo: 'unsloth/Qwen3-1.7B-GGUF', file: 'Qwen3-1.7B-Q4_K_M.gguf', url: hf('unsloth/Qwen3-1.7B-GGUF', 'Qwen3-1.7B-Q4_K_M.gguf'), bytes: 1107409472, sha256: 'b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897' },
];
// Aceito pelo usuário abaixo do critério (VM-PROD, 4 CPUs: 14/20, 1º token máx. 28,6 s); ver spec.
export const CHOSEN = 'qwen3-1.7b';

// Corpo extra da chamada ao modelo pequeno: limita a resposta e, no Qwen3, desliga o raciocínio.
export function smallRequestExtra(id: string = CHOSEN): Record<string, unknown> {
  return { max_tokens: 300, ...(/^qwen3/i.test(id) ? { chat_template_kwargs: { enable_thinking: false } } : {}) };
}

export function modelPath(userData: string): string {
  const chosen = CANDIDATES.find((c) => c.id === CHOSEN);
  return path.join(userData, 'assistant', chosen ? chosen.file : 'assistant-model.gguf');
}

export async function downloadVerified(
  url: string,
  dest: string,
  sha256: string,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  requireHttps = true
): Promise<void> {
  const part = dest + '.part';
  if (requireHttps && !/^https:\/\//i.test(url)) throw new Error('URL de download precisa ser https');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const cleanup = () => { try { fs.rmSync(part, { force: true, maxRetries: 5, retryDelay: 50 }); } catch {} };
  let out: fs.WriteStream | null = null;
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal });
    if (!res.ok || !res.body) throw new Error(`Download falhou: HTTP ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 0;
    const hash = crypto.createHash('sha256');
    out = fs.createWriteStream(part);
    const failed = new Promise<never>((_, rej) => out!.once('error', rej));
    failed.catch(() => {});
    const reader = (res.body as any).getReader();
    let done = 0;
    for (;;) {
      if (signal.aborted) throw new Error('Download cancelado');
      const { value, done: end } = await reader.read();
      if (end) break;
      const buf = Buffer.from(value);
      hash.update(buf);
      await Promise.race([new Promise<void>((ok) => out!.write(buf, () => ok())), failed]);
      done += buf.length;
      onProgress(done, total || done);
    }
    await Promise.race([new Promise<void>((ok) => out!.end(ok)), failed]);
    out = null;
    if (hash.digest('hex') !== String(sha256).toLowerCase()) throw new Error('SHA-256 do modelo não confere');
    fs.renameSync(part, dest);
  } catch (e) {
    try { out?.destroy(); } catch {}
    cleanup();
    throw e;
  }
}
