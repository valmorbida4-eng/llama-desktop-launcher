'use strict';

const fs = require('node:fs');

export type Section = { id: string; doc: 'MANUAL' | 'INTEGRATION' | 'DIAGNOSTICS'; lang: 'pt-BR' | 'en'; title: string; text: string };

const MAX_SECTION = 1500;

// Corta o texto em partes de até MAX_SECTION caracteres, preferindo quebrar em fim de linha.
function chunk(text: string): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > MAX_SECTION) {
    let cut = rest.lastIndexOf('\n', MAX_SECTION);
    if (cut < MAX_SECTION / 2) cut = MAX_SECTION;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest || !parts.length) parts.push(rest);
  return parts.filter((p, i) => p || i === 0);
}

// Divide em seções por `##`/`###`, ignorando `#` dentro de blocos ``` (cerca de código).
function splitSections(markdown: string, doc: Section['doc'], lang: Section['lang']): Section[] {
  const raw: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let fence = false;
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fence = !fence;
    const heading = !fence && /^#{2,3}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!fence && /^#{2,3}(\s|$)/.test(line)) {
      current = { title: (heading && heading[1]) || '', lines: [] };
      raw.push(current);
    } else if (current) current.lines.push(line);
  }
  const out: Section[] = [];
  for (const sec of raw) {
    const title = sec.title.trim() || doc;
    chunk(sec.lines.join('\n').trim()).forEach((text, i) => {
      out.push({ id: `${doc}-${lang}-${out.length}`, doc, lang, title: i === 0 ? title : `${title} (${i + 1})`, text });
    });
  }
  return out;
}

function loadIndex(file: string): Section[] {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function tokenize(text: string): string[] {
  return String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2);
}

// BM25 (k1=1.2, b=0.75) sobre título (peso 2) + texto.
function search(sections: Section[], query: string, lang: Section['lang'], k = 4): Section[] {
  const docs = sections.filter((s) => s.lang === lang);
  const qTerms = [...new Set(tokenize(query))];
  if (!docs.length || !qTerms.length) return [];
  const tokens = docs.map((s) => [...tokenize(s.title), ...tokenize(s.title), ...tokenize(s.text)]);
  const avg = tokens.reduce((n, t) => n + t.length, 0) / docs.length || 1;
  const df = new Map<string, number>();
  for (const t of tokens) for (const w of new Set(t)) df.set(w, (df.get(w) || 0) + 1);
  const k1 = 1.2;
  const b = 0.75;
  const scored = docs.map((section, i) => {
    const tf = new Map<string, number>();
    for (const w of tokens[i]) tf.set(w, (tf.get(w) || 0) + 1);
    let score = 0;
    for (const q of qTerms) {
      const f = tf.get(q);
      if (!f) continue;
      const n = df.get(q) || 0;
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * tokens[i].length / avg));
    }
    return { section, score, i };
  });
  return scored.filter((x) => x.score > 0).sort((a, c) => c.score - a.score || a.i - c.i).slice(0, k).map((x) => x.section);
}

module.exports = { splitSections, loadIndex, search };
