'use strict';

// Papel "assistente": responde pelo servidor principal quando ativo; senão sobe um llama-server pequeno na CPU,
// só se a memória permitir, e o para após um tempo sem uso ou quando outro papel precisa da memória.
export type AssistantDeps = {
  spawnServer: () => Promise<string>;
  stopServer: () => Promise<void>;
  mainEndpoint: () => string | null;
  admitMemory: () => Promise<boolean> | boolean;
  post: (url: string, body: any) => AsyncIterable<string>;
  now?: () => number;
  idleMs?: number;
  schedule?: (fn: () => void, ms: number) => () => void;
};

function defaultSchedule(fn: () => void, ms: number) {
  const timer: any = setInterval(fn, ms);
  timer.unref?.();
  return () => clearInterval(timer);
}

function createAssistant(deps: AssistantDeps) {
  const now = deps.now || Date.now;
  const idleMs = deps.idleMs ?? 600000;
  const schedule = deps.schedule || defaultSchedule;
  let small: string | null = null;
  let starting: Promise<string> | null = null;
  let via: 'main' | 'small' | null = null;
  let lastUse = 0;
  let cancelTimer: (() => void) | null = null;

  async function stop() {
    cancelTimer?.(); cancelTimer = null;
    const pending = starting; starting = null;
    if (pending) { try { await pending; } catch {} }
    if (small !== null || pending) { small = null; await deps.stopServer(); }
    if (via === 'small') via = null;
  }

  async function checkIdle() {
    if (small !== null && now() - lastUse >= idleMs) await stop();
  }

  async function ensureSmall(): Promise<string> {
    if (small !== null) return small;
    if (!starting) {
      starting = (async () => {
        if (!(await deps.admitMemory())) throw new Error('ASSISTANT_NO_MEMORY');
        return deps.spawnServer();
      })();
      starting.then(() => {}, () => {});
    }
    const mine = starting;
    try {
      const endpoint = await mine;
      if (starting === mine) {
        small = endpoint; starting = null;
        cancelTimer ||= schedule(() => { checkIdle().catch(() => {}); }, Math.min(idleMs, 60000));
      }
      return endpoint;
    } catch (e) {
      if (starting === mine) starting = null;
      throw e;
    }
  }

  async function* ask(messages: any[]): AsyncIterable<string> {
    lastUse = now();
    const body = { messages, stream: true };
    const main = deps.mainEndpoint();
    if (main) {
      via = 'main';
      try { for await (const chunk of deps.post(`${main}/chat/completions`, body)) yield chunk; }
      catch { throw new Error('ASSISTANT_MAIN_GONE'); }
      return;
    }
    const endpoint = await ensureSmall();
    via = 'small';
    for await (const chunk of deps.post(`${endpoint}/chat/completions`, body)) { lastUse = now(); yield chunk; }
    lastUse = now();
  }

  async function yieldFor(_role: string) {
    if (small !== null || starting) await stop();
  }

  function status() {
    return { running: small !== null, via: small !== null ? via : via === 'main' ? 'main' as const : null };
  }

  return { ask, stop, yieldFor, status, checkIdle };
}

module.exports = { createAssistant };
