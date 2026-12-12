'use strict';

import type { Section } from './assistant_knowledge';

type PromptLang = 'pt-BR' | 'en';
export type PcSummary = { lang: PromptLang; ramGb: number; freeRamGb: number; gpu: string; vramGb: number | null; engine: string | null; models: string[]; mainRunning: boolean; lastError: string | null };
export type PromptMessage = { role: 'system' | 'user'; content: string };

const GB = 1024 ** 3;
const round1 = (n: number) => Math.round(n * 10) / 10;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Troca a pasta do usuário por ~ (sem diferenciar maiúsculas, `\` ou `/`) e remove segredos e IPs externos.
function anonymize(text: string, home: string): string {
  let out = String(text ?? '');
  const base = String(home || '').replace(/[\\/]+$/, '');
  if (base) {
    const pattern = base.split(/[\\/]+/).map(escapeRe).join('[\\\\/]+');
    out = out.replace(new RegExp(pattern + '(?![\\p{L}\\p{N}_-])', 'giu'), '~');
  }
  out = out.replace(/\bhttps?:\/\/(?!(?:127\.0\.0\.1|localhost)(?![\w.-]))[^\s\/:?#'"<>]+/gi, m => m.slice(0, m.indexOf('//') + 2) + '[host removido]');
  out = out.replace(/\bBearer\s+[A-Za-z0-9._~+\/=-]+/gi, 'Bearer [removido]');
  out = out.replace(/\bsk-[A-Za-z0-9_-]+/g, '[chave removida]');
  out = out.replace(/\b(?:hf_|ghp_|github_pat_)[A-Za-z0-9_]+/g, '[chave removida]');
  out = out.replace(/\b(api_?key|token)(\s*[=:]\s*)[^\s&"',;]+/gi, '$1$2[removido]');
  // IPv6: grupos hex com ao menos dois ':'; mantém ::1 (loopback).
  out = out.replace(/(?<![\w:.])(?:[0-9a-f]{1,4}:){1,7}(?::|(?::?[0-9a-f]{1,4}){1,7})(?![\w:])|(?<![\w:])::(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4}(?![\w:])/gi, ip => (ip === '::1' ? ip : '[ip removido]'));
  out = out.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, ip => (ip === '127.0.0.1' ? ip : '[ip removido]'));
  return out;
}

function summarize(state: any, home: string, lastLog: string | null): PcSummary {
  const s = state || {};
  const hw = s.hardware || {};
  const engines: any[] = Array.isArray(s.llamaEngines) ? s.llamaEngines : [];
  const main = engines.find(e => e && e.main);
  const engine = s.engineReady ? String((main && (main.label || main.key)) || 'llama.cpp') : null;
  const models = (Array.isArray(s.models) ? s.models : [])
    .map((m: any) => String(m?.name || String(m?.path || '').split(/[\\/]/).pop() || ''))
    .filter(Boolean).slice(0, 20);
  // Campos ausentes em state.hardware (RAM livre, GPU, VRAM) ficam 0/''/null.
  const lastError = lastLog === null || lastLog === undefined
    ? null
    : String(lastLog).trimEnd().split(/\r?\n/).slice(-30).map(l => anonymize(l, home).slice(0, 300)).join('\n');
  return {
    lang: s.config?.language === 'en' || s.lang === 'en' ? 'en' : 'pt-BR',
    ramGb: round1((Number(hw.memoryBytes) || 0) / GB),
    freeRamGb: round1((Number(hw.freeMemoryBytes) || 0) / GB),
    gpu: anonymize(String(hw.gpuName || ''), home),
    vramGb: hw.gpuMemoryBytes ? round1(Number(hw.gpuMemoryBytes) / GB) : null,
    engine: engine ? anonymize(engine, home) : null,
    models: models.map((m: string) => anonymize(m, home)),
    mainRunning: !!s.active,
    lastError,
  };
}

const RULES = {
  'pt-BR': [
    'Você é o assistente de ajuda do Llama Desktop Launcher. Responda em português do Brasil.',
    'Responda só sobre o launcher, com base nos trechos do manual e no resumo do PC. Fora disso, diga que não sabe.',
    'Nunca invente botões, telas ou opções: cite só o que aparece nos trechos. Se não souber, diga "não sei".',
    'Você não executa ações (baixar, iniciar servidor, firewall): só explica e indica o botão ou a tela.',
    'Cite a seção do manual pelo título.',
  ],
  en: [
    'You are the help assistant of Llama Desktop Launcher. Answer in English.',
    'Answer only about the launcher, based on the manual excerpts and the PC summary. Otherwise say you do not know.',
    'Never invent buttons, screens or options: mention only what appears in the excerpts. If unsure, say "I don\'t know".',
    'You do not perform actions (download, start server, firewall): only explain and point to the button or screen.',
    'Cite the manual section by its title.',
  ],
};

function buildMessages(question: string, sections: Section[], pc: PcSummary): PromptMessage[] {
  const en = pc.lang === 'en';
  const system = [...RULES[en ? 'en' : 'pt-BR']];
  if (!sections.length) system.push(en ? 'There is no manual excerpt for this question: no manual excerpt found. Say you do not know.' : 'Não há trecho do manual para esta pergunta: nenhum trecho do manual encontrado. Diga que não sabe.');
  const excerpts = sections.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join('\n\n');
  const L = en
    ? { ex: 'Manual excerpts', pc: 'PC summary', q: 'Question', none: 'none', yes: 'yes', no: 'no', err: 'Last server log lines' }
    : { ex: 'Trechos do manual', pc: 'Resumo do PC', q: 'Pergunta', none: 'nenhum', yes: 'sim', no: 'não', err: 'Últimas linhas do log do servidor' };
  const lines = [
    `RAM: ${pc.ramGb} GB (${en ? 'free' : 'livre'}: ${pc.freeRamGb} GB)`,
    `GPU: ${pc.gpu || L.none}${pc.vramGb !== null ? ` (${pc.vramGb} GB VRAM)` : ''}`,
    `${en ? 'Engine' : 'Motor'}: ${pc.engine || L.none}`,
    `${en ? 'Models' : 'Modelos'}: ${pc.models.length ? pc.models.join(', ') : L.none}`,
    `${en ? 'Main server running' : 'Servidor principal rodando'}: ${pc.mainRunning ? L.yes : L.no}`,
  ];
  if (pc.lastError) lines.push(`${L.err}:\n${pc.lastError}`);
  const user = `${L.ex}:\n${excerpts || L.none}\n\n${L.pc}:\n${lines.join('\n')}\n\n${L.q}: ${question}`;
  return [{ role: 'system', content: system.join('\n') }, { role: 'user', content: user }];
}

module.exports = { anonymize, summarize, buildMessages };
