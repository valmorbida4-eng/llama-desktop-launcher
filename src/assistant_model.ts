'use strict';

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

export type AssistantModel = { id: string; repo: string; file: string; url: string; bytes: number; sha256: string };

// Preenchidos na Tarefa 8 (modelo escolhido e hash real).
export const CANDIDATES: AssistantModel[] = [];
export const CHOSEN = '';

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
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  const part = dest + '.part';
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
