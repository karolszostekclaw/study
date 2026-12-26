/* Compares a recording with a model recording: melody (pitch) and timing. No DOM, no network. */
(root => {
'use strict';
const RATE = 16000, HOP = 160, WIN = 640, FFT = 512, BANDS = 24, CEPS = 12;

function resample(x, from) {
  if (from === RATE) return Float32Array.from(x);
  const n = Math.floor(x.length * RATE / from), out = new Float32Array(n), k = from / RATE, half = Math.max(1, Math.round(k / 2));
  for (let i = 0; i < n; i++) { const c = i * k; let s = 0, m = 0; for (let j = Math.max(0, Math.floor(c) - half + 1); j <= Math.min(x.length - 1, Math.floor(c) + half); j++) { const w = 1 - Math.abs(j - c) / (half + 1); if (w > 0) { s += x[j] * w; m += w; } } out[i] = m ? s / m : 0; }
  return out;
}
/* Keeps the voice's base tone and drops the overtones that make an "a" look like a much higher note. */
const LP = (() => { const n = 65, c = 700 / RATE, h = [...Array(n)].map((_, i) => { const k = i - (n - 1) / 2; return (k ? Math.sin(2 * Math.PI * c * k) / (Math.PI * k) : 2 * c) * (.54 - .46 * Math.cos(2 * Math.PI * i / (n - 1))); }), t = h.reduce((a, b) => a + b, 0); return h.map(v => v / t); })();
function lowpass(x) { const out = new Float32Array(x.length), h = (LP.length - 1) / 2; for (let i = 0; i < x.length; i++) { let s = 0; for (let k = 0; k < LP.length; k++) s += LP[k] * (x[i + k - h] || 0); out[i] = s; } return out; }
/* Pitch per 10 ms by normalised autocorrelation; 0 where there is no clear voice.
   First pass finds the speaker's own range, the second looks only there. */
function pitch(x) {
  const n = Math.max(0, Math.floor((x.length - WIN * 2) / HOP)), rms = new Float32Array(n), y = lowpass(x);
  for (let f = 0; f < n; f++) { let e = 0; for (let i = 0; i < WIN; i++) e += x[f * HOP + i] ** 2; rms[f] = Math.sqrt(e / WIN); }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(n * .95)] || 0;
  const pass = (lo, hi, need) => {
    const f0 = new Float32Array(n), minL = Math.floor(RATE / hi), maxL = Math.ceil(RATE / lo), W = Math.min(WIN, Math.max(400, Math.round(maxL * 1.6)));
    for (let f = 0; f < n; f++) {
      if (rms[f] < loud * .06) continue;
      const r = new Float32Array(maxL + 2), mid = f * HOP + WIN / 2; let best = 0;
      for (let L = minL; L <= maxL + 1; L++) { const s = Math.round(mid - (W + L) / 2); let c = 0, e0 = 0, e = 0; for (let i = 0; i < W; i += 2) { const a = y[s + i] || 0, b = y[s + i + L] || 0; c += a * b; e0 += a * a; e += b * b; } r[L] = c / Math.sqrt(e0 * e + 1e-12); if (r[L] > best) best = r[L]; }
      if (best < need) continue;
      for (let L = minL + 1; L <= maxL; L++) if (r[L] > best * .92 && r[L] >= r[L - 1] && r[L] >= r[L + 1]) { const d = r[L - 1] - 2 * r[L] + r[L + 1]; f0[f] = RATE / (L + (d ? .5 * (r[L - 1] - r[L + 1]) / d : 0)); break; }
    }
    return f0;
  };
  const first = [...pass(65, 620, .75)].filter(Boolean).sort((a, b) => a - b), mid = first[first.length >> 1] || 0;
  return { f0: mid ? pass(Math.max(60, mid / 1.9), Math.min(700, mid * 1.9), .72) : new Float32Array(n), rms, loud, mid };
}
function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2, tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; } }
}
const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
const edges = [...Array(BANDS + 2)].map((_, i) => inv(mel(80) + (mel(7000) - mel(80)) * i / (BANDS + 1)) * FFT / RATE);
/* Sound shape per frame, evened out per recording so that different voices and microphones can be lined up. */
function shape(x, a, b) {
  const out = [];
  for (let f = a; f < b; f++) {
    const re = new Float64Array(FFT), im = new Float64Array(FFT);
    for (let i = 0; i < 400; i++) { const k = f * HOP + i, v = (x[k] || 0) - .97 * (x[k - 1] || 0); re[i] = v * (.54 - .46 * Math.cos(2 * Math.PI * i / 399)); }
    fft(re, im); const m = [];
    for (let j = 1; j <= BANDS; j++) { let s = 1e-7; for (let k = Math.ceil(edges[j - 1]); k < edges[j + 1]; k++) { const w = k < edges[j] ? (k - edges[j - 1]) / (edges[j] - edges[j - 1]) : (edges[j + 1] - k) / (edges[j + 1] - edges[j]); s += w * (re[k] ** 2 + im[k] ** 2); } m.push(Math.log(s)); }
    const c = []; for (let q = 0; q <= CEPS; q++) { let s = 0; for (let j = 0; j < BANDS; j++) s += m[j] * Math.cos(Math.PI * q * (j + .5) / BANDS); c.push(s); } out.push(c);
  }
  for (let q = 0; q <= CEPS; q++) { const v = out.map(c => c[q]), mu = v.reduce((s, y) => s + y, 0) / v.length, sd = Math.sqrt(v.reduce((s, y) => s + (y - mu) ** 2, 0) / v.length) || 1; out.forEach(c => { c[q] = (c[q] - mu) / sd * (q ? 1 : 1.5); }); }
  return out;
}
/* For each model frame, the matching frame in the other recording. */
function align(A, B) {
  const n = A.length, m = B.length, D = new Float32Array(n * m).fill(1e9), P = new Uint8Array(n * m), d = (i, j) => { let s = 0; for (let q = 0; q <= CEPS; q++) s += (A[i][q] - B[j][q]) ** 2; return Math.sqrt(s); };
  const band = Math.max(25, Math.ceil(m * .3));
  for (let i = 0; i < n; i++) for (let j = Math.max(0, Math.floor(i * m / n) - band); j < Math.min(m, i * m / n + band); j++) {
    const c = d(i, j); if (!i && !j) { D[0] = c; continue; }
    const dg = i && j ? D[(i - 1) * m + j - 1] + c : 1e9, up = i ? D[(i - 1) * m + j] + c * 1.15 : 1e9, lf = j ? D[i * m + j - 1] + c * 1.15 : 1e9;
    const b = Math.min(dg, up, lf); D[i * m + j] = b; P[i * m + j] = b === dg ? 0 : b === up ? 1 : 2;
  }
  const first = new Int32Array(n).fill(-1), last = new Int32Array(n); let i = n - 1, j = m - 1;
  for (;;) { if (first[i] < 0) last[i] = j; first[i] = j; if (!i && !j) break; const p = P[i * m + j]; if (p !== 2 && i) i--; if (p !== 1 && j) j--; else if (p === 1 && !i && j) j--; }
  return { map: k => (first[Math.max(0, Math.min(n - 1, k))] + last[Math.max(0, Math.min(n - 1, k))]) / 2, cost: D[n * m - 1] / (n + m) };
}
function trim(p) {
  const on = [...p.rms].map(v => v > p.loud * .09); let a = on.indexOf(true), b = on.lastIndexOf(true) + 1;
  /* Ignore clicks: the start must stay loud for a moment. */
  while (a >= 0 && a < b && on.slice(a, a + 6).filter(Boolean).length < 5) a = on.indexOf(true, a + 1); return a < 0 ? null : [a, b];
}
const med = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
/* model: {x, rate, morae:[[label, start s, end s, log pitch (0 = whispered), falls after]]} */
function compare(model, x, rate) {
  const a = resample(model.x, model.rate), b = resample(x, rate), pa = pitch(a), pb = pitch(b), ta = trim(pa), tb = trim(pb);
  if (!ta || !tb || tb[1] - tb[0] < 15 || [...pb.f0].filter(Boolean).length < 12) return { ok: false, why: 'quiet' };
  const M = model.morae, ratio = (tb[1] - tb[0]) / (ta[1] - ta[0]); if (ratio > 3 || ratio < .33) return { ok: false, why: 'length' };
  const al = align(shape(a, ta[0], ta[1]), shape(b, tb[0], tb[1])), at = s => tb[0] + al.map(Math.round(s * RATE / HOP) - ta[0]);
  const base = med(M.filter(m => m[3] > 0).map(m => m[3])), rows = M.map((m, i) => {
    const s = i ? at(m[1]) : tb[0], e = i === M.length - 1 ? tb[1] : at(m[2]), k = Math.max(0, (e - s) * .2), v = [];
    for (let f = Math.round(s + k); f <= Math.round(e - k * .5); f++) if (pb.f0[f]) v.push(12 * Math.log2(pb.f0[f]));
    return { label: m[0], start: s, end: e, dur: (e - s) / ratio, want: m[2] - m[1], model: m[3] > 0 ? (m[3] - base) * 12 / Math.LN2 : null, you: v.length >= 2 ? med(v) : null, falls: !!m[4] };
  });
  const both = rows.filter(r => r.model !== null && r.you !== null); if (both.length < Math.max(2, M.length * .5)) return { ok: false, why: 'quiet' };
  const my = both.reduce((s, r) => s + r.you, 0) / both.length, mm = both.reduce((s, r) => s + r.model, 0) / both.length;
  rows.forEach(r => { if (r.you !== null) r.you -= my; if (r.model !== null) r.model -= mm; });
  let ab = 0, aa = 0, bb = 0; both.forEach(r => { ab += r.model * r.you; aa += r.model ** 2; bb += r.you ** 2; });
  const same = ab / Math.sqrt(aa * bb + 1e-9), size = Math.sqrt(bb / (aa + 1e-9));
  const curve = [...pb.f0.slice(tb[0], tb[1])].map(f => f ? 12 * Math.log2(f) - my : null);
  return { ok: true, same, size, rows, curve, cost: al.cost, from: tb[0], hop: HOP / RATE };
}
/* Tested on 116 correct and 116 wrongly accented recordings: natural voices differ too much for a fair right/wrong on melody,
   so the only judgement made here is "much flatter than the model". Everything else is for the ear and the eye. */
function verdict(r) {
  if (!r.ok) return { title: r.why === 'length' ? 'Your recording is much longer or shorter than the phrase. Try again.' : 'I could not hear enough. Hold the phone a little closer and try again.', tips: [] };
  return r.size < FLAT ? { title: 'Your melody was flatter than the model.', tips: ['Make the drop clearer: go up, then let your voice fall at the arrow.'] } : { title: 'Now compare by ear and in the picture.', tips: [] };
}
const FLAT = .5;
const MP3_DELAY = .046;   // silence the MP3 format adds at the start, measured in Chromium
const api = { compare, verdict, pitch, resample, RATE, HOP, MP3_DELAY };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pron = api;
})(typeof self !== 'undefined' ? self : this);
