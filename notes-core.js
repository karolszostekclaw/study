/* Small Markdown renderer for the Notes screen. Everything is escaped first; only http(s) links become links. */
(root => {
'use strict';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(raw) {
  const keep = [], hold = h => '\u0000' + (keep.push(h) - 1) + '\u0000';
  let s = raw.replace(/\u0000/g, '').replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (_, p, t) => t || p.replace(/#.*/, '').replace(/\\$/, '').split('/').pop())
    .replace(/\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g, (_, t, u) => hold(`<a href="${esc(u)}" target="_blank" rel="noopener">`) + t + hold('</a>'))
    .replace(/<?(https?:\/\/[^\s<>|]*[^\s<>|.,;:)\]])>?/g, (_, u) => hold(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>`));
  s = esc(s).replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>').replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/(^|[^*\w])\*(?=\S)([^*]+?)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
}
const cells = l => l.trim().replace(/^\||\|$/g, '').replace(/\\\|/g, '\u0001').split('|').map(c => inline(c.trim().replace(/\u0001/g, '|')));
function render(md) {
  const L = md.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n'), out = [], stack = [];
  let para = [], i = 0;
  const flush = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
  const close = (n = 0) => { while (stack.length > n) out.push(`</li></${stack.pop().tag}>`); };
  for (; i < L.length; i++) {
    const l = L[i]; let m;
    if (/^\s*```/.test(l)) { flush(); close(); const c = []; while (++i < L.length && !/^\s*```/.test(L[i])) c.push(L[i]); out.push(`<pre>${esc(c.join('\n'))}</pre>`); continue; }
    if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]+$/.test(L[i + 1] || '') && /-/.test(L[i + 1])) {
      flush(); close(); let h = `<div class="scroll" tabindex="0"><table><tr>${cells(l).map(c => `<th>${c}</th>`).join('')}</tr>`; i++;
      while (/^\s*\|/.test(L[i + 1] || '')) h += `<tr>${cells(L[++i]).map(c => `<td>${c}</td>`).join('')}</tr>`;
      out.push(h + '</table></div>'); continue;
    }
    if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { flush(); close(); const n = Math.min(m[1].length, 4); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); close(); out.push('<hr>'); continue; }
    if ((m = l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/))) {
      flush(); const ind = m[1].replace(/\t/g, '    ').length, tag = /\d/.test(m[2]) ? 'ol' : 'ul';
      while (stack.length && stack.at(-1).ind > ind) close(stack.length - 1);
      if (stack.length && stack.at(-1).ind === ind && stack.at(-1).tag !== tag) close(stack.length - 1);
      const box = m[3].match(/^\[( |x|X)\]\s*(.*)$/), li = box ? `<li class="box">${box[1] === ' ' ? '☐' : '☑'} ${inline(box[2])}` : `<li>${inline(m[3])}`;
      if (stack.length && stack.at(-1).ind === ind) out.push('</li>' + li); else { stack.push({ ind, tag }); out.push(`<${tag}${tag === 'ol' && parseInt(m[2]) !== 1 ? ` start="${parseInt(m[2])}"` : ''}>${li}`); }
      continue;
    }
    if (!l.trim()) { flush(); if (!/^\s*([-*+]|\d+[.)])\s|^\s{2,}\S/.test(L[i + 1] || '')) close(); continue; }
    if ((m = l.match(/^>\s?(.*)$/))) { flush(); close(); const q = [m[1]]; while (/^>/.test(L[i + 1] || '')) q.push(L[++i].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue; }
    if (stack.length) { out.push(' ' + inline(l.trim())); continue; }
    para.push(l.trim());
  }
  flush(); close(); return out.join('\n');
}
const api = { render, inline };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NotesMd = api;
})(typeof self !== 'undefined' ? self : this);
