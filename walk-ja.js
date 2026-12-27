/* Japanese phrases for Walk mode: matching and spacing only. No DOM, so it can be tested in Node.
   The phrases and recordings are private content (app-data/content/japanese.json); never put learning content in this public repo. */
(root => {
'use strict';
const DAY = 864e5, INTERVALS = [0, 1, 3, 7, 16, 35, 90];

/* Full-width digits become normal ones, katakana becomes hiragana, spaces and punctuation go. */
const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[^\p{L}\p{N}ー]/gu, '');
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
/* phrases: [{ id, en, ja, kana, romaji, alt: [] }] */
function create(PHRASES) {
/* Recognisers drop particles, so a near match counts, unless another phrase fits better. "No match" is not proof of a mistake. */
const score = (p, h) => Math.max(...[p.ja, p.kana, ...p.alt].map(norm).map(f => 1 - distance(h, f) / Math.max(h.length, f.length)));
function matches(p, heard) {
  const h = norm(heard); if (!h) return false;
  const s = score(p, h); return s >= 0.75 && PHRASES.every(q => q === p || score(q, h) < s);
}
/* The microphone is set to Japanese here, so commands come as Japanese words or from the buttons. */
function command(text) {
  const s = norm(text);
  if (['stop', 'すとっぷ'].includes(s)) return 'stop';
  if (['repeat', 'りぴーと'].includes(s)) return 'repeat';
  if (['skip', 'すきっぷ', 'わからない', '分からない'].includes(s)) return 'skip';
  return null;
}
/* Due first, then new, then the ones due soonest. */
function pick(prog, n, now) {
  const g = p => !prog[p.id] ? 1 : prog[p.id].d <= now ? 0 : 2;
  return PHRASES.map((p, i) => ({ p, i, g: g(p), d: prog[p.id] ? prog[p.id].d : 0 })).sort((a, b) => a.g - b.g || a.d - b.d || a.i - b.i).slice(0, n).map(x => x.p);
}
function rate(prog, id, good, now) {
  const p = prog[id] || (prog[id] = { b: 0, d: now });
  p.b = good ? Math.min(p.b + 1, INTERVALS.length - 1) : 0; p.d = good ? now + INTERVALS[p.b] * DAY : now + 10 * 60e3;
  return p;
}
return { PHRASES, norm, matches, command, pick, rate };
}
const api = { create };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WalkJa = api;
})(typeof self !== 'undefined' ? self : this);
