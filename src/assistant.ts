'use strict';

// Papel "assistente": responde pelo servidor principal quando ativo; senão sobe um llama-server pequeno na CPU,
// só se a memória permitir, e o para após um tempo sem uso ou quando outro papel precisa da memória.
export type AssistantStopped = { reason: 'yield' | 'idle'; role: string | null };
export type AssistantDeps = {
  spawnServer: () => Promise<string>;
  stopServer: () => Promise<void>;
  mainEndpoint: () => string | null;
  admitMemory: () => Promise<boolean> | boolean;
  post: (url: string, body: any, signal?: AbortSignal) => AsyncIterable<string>;
  now?: () => number;
  idleMs?: number;
  schedule?: (fn: () => void, ms: number) => () => void;
  onStopped?: (info: AssistantStopped) => void;
  // Campos extras só na chamada ao modelo pequeno (ex.: max_tokens, desligar raciocínio do Qwen3).
  smallExtra?: () => Record<string, unknown>;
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
  let stopping: Promise<void> | null = null;
  let generation = 0;
  let via: 'main' | 'small' | null = null;
  let lastUse = 0;
  let busy = false;
  let cancelTimer: (() => void) | null = null;
  let controller: AbortController | null = null;

  // Cada stop invalida a subida em curso (nova geração) e só termina depois de o servidor parar.
  function stop(): Promise<void> {
    generation++;
    controller?.abort();
    cancelTimer?.(); cancelTimer = null;
    const pending = starting, wasRunning = small !== null, previous = stopping;
    starting = null; small = null;
    if (via === 'small') via = null;
    const run = (async () => {
      if (previous) await previous;
      // Para já (mata a subida em curso) e de novo se a subida ainda assim terminar com um servidor no ar.
      if (wasRunning || pending) await deps.stopServer();
      if (pending) { try { await pending; } catch { return; } await deps.stopServer(); }
    })();
    const current = run.finally(() => { if (stopping === current) stopping = null; });
    stopping = current;
    return current;
  }

  async function stopWith(info: AssistantStopped) {
    const had = small !== null || !!starting;
    await stop();
    if (had) deps.onStopped?.(info);
  }

  async function checkIdle() {
    if (small !== null && !busy && now() - lastUse >= idleMs) await stopWith({ reason: 'idle', role: null });
  }

  async function ensureSmall(): Promise<string> {
    while (stopping) await stopping;
    if (small !== null) return small;
    const mine = generation;
    if (!starting) {
      starting = (async () => {
        if (!(await deps.admitMemory())) throw new Error('ASSISTANT_NO_MEMORY');
        return deps.spawnServer();
      })();
      starting.catch(() => {});
    }
    const pending = starting;
    let endpoint: string;
    try { endpoint = await pending; }
    catch (e) { if (starting === pending) starting = null; throw e; }
    if (generation !== mine || starting !== pending) throw new Error('ASSISTANT_STOPPED');
    small = endpoint; starting = null;
    cancelTimer ||= schedule(() => { checkIdle().catch(() => {}); }, Math.min(idleMs, 60000));
    return endpoint;
  }

  async function* ask(messages: any[]): AsyncIterable<string> {
    if (busy) throw new Error('ASSISTANT_BUSY');
    busy = true;
    const mine = new AbortController();
    controller = mine;
    const stopped = () => mine.signal.aborted;
    try {
      lastUse = now();
      const body = { messages, stream: true };
      const main = deps.mainEndpoint();
      if (main) {
        via = 'main';
        try { for await (const chunk of deps.post(`${main}/chat/completions`, body, mine.signal)) { if (stopped()) break; yield chunk; } }
        catch { throw new Error(stopped() ? 'ASSISTANT_STOPPED' : 'ASSISTANT_MAIN_GONE'); }
        if (stopped()) throw new Error('ASSISTANT_STOPPED');
        return;
      }
      const endpoint = await ensureSmall();
      if (stopped()) throw new Error('ASSISTANT_STOPPED');
      via = 'small';
      const smallBody = { ...body, ...(deps.smallExtra ? deps.smallExtra() : {}) };
      try { for await (const chunk of deps.post(`${endpoint}/chat/completions`, smallBody, mine.signal)) { if (stopped()) break; lastUse = now(); yield chunk; } }
      catch (e) { if (stopped()) throw new Error('ASSISTANT_STOPPED'); throw e; }
      if (stopped()) throw new Error('ASSISTANT_STOPPED');
    } finally {
      if (controller === mine) controller = null;
      lastUse = now();
      busy = false;
    }
  }

  async function yieldFor(role: string) {
    if (small !== null || starting) await stopWith({ reason: 'yield', role });
    else if (stopping) await stopping;
  }

  function status() {
    return { running: small !== null, via: small !== null ? via : via === 'main' ? 'main' as const : null };
  }

  return { ask, stop, yieldFor, status, checkIdle };
}

module.exports = { createAssistant };
