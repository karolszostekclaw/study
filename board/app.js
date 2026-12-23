(() => {
'use strict';
const B = window.Board, S = window.Store, $ = id => document.getElementById(id), ME = 'karol';
const NAMES = { karol: 'You', bolek: 'Bolek', 'claude-code': 'Claude Code', antigravity: 'Antigravity', anyone: 'Anyone' };
const COLS = { inbox: 'Inbox', ready: 'Ready', doing: 'Doing', review: 'Review', done: 'Done' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
let view = localStorage.getItem('board-view') || 'today', own = '', proj = '', openId = null, seen = +localStorage.getItem('board-seen') || 0, seenShown = seen;
const act = (id, op) => S.push({ kind: 'op', id, op });
const meta = (t, ts) => { const b = B.blockers(t, ts); return `<span class="note">${esc(t.project)} · ${NAMES[t.owner]}${t.priority === 1 ? ' · important' : ''}${b.length ? ` · <span class="blocked">waiting for ${esc(b[0].title)}</span>` : ''}</span>`; };
const row = (t, ts) => `<div class="item ${t.status === 'done' ? 'done' : ''}"><button class="tick" role="checkbox" aria-checked="${t.status === 'done'}" aria-label="Done: ${esc(t.title)}" data-done="${t.id}"><i>${t.status === 'done' ? '✓' : ''}</i></button><button class="open" data-open="${t.id}"><b>${esc(t.title)}</b>${meta(t, ts)}</button></div>`;
const quick = '<form class="quick" id="quick"><input name="title" maxlength="140" placeholder="Add anything" aria-label="New task" autocomplete="off" required><button class="btn primary">Add</button></form>';

const views = {
  today(v) {
    const now = Date.now(), day = B.dayKey(now), ticks = v.log[day] || {}, due = v.routines.filter(r => B.isDue(r, now)), qs = B.questions(v.tasks), list = B.today(v.tasks, ME);
    const doneToday = v.tasks.filter(t => t.owner === ME && t.status === 'done' && t.doneAt && B.dayKey(t.doneAt) === day), p = B.points(v.tasks, v.log, ME);
    return `<div class="stack">${quick}</div>
      ${qs.length ? `<div class="stack"><h2>Needs your answer</h2>${qs.map(t => `<form class="ask" data-answer="${t.id}"><p><b>${esc(t.question.text)}</b></p><p class="note">${NAMES[t.question.by] || esc(t.question.by)} on ${esc(t.title)}</p><textarea name="text" required maxlength="1900" aria-label="Your answer"></textarea><button class="btn primary">Send answer</button></form>`).join('')}</div>` : ''}
      <div class="stack"><h2>Your next steps</h2>${list.map(t => row(t, v.tasks)).join('') || '<p class="note">Nothing waiting for you.</p>'}${doneToday.map(t => row(t, v.tasks)).join('')}</div>
      ${due.length ? `<div class="stack"><h2>Routines</h2>${due.map(r => { const w = B.week(r, v.log, now), on = !!ticks[r.id]; return `<div class="item"><button class="tick" role="checkbox" aria-checked="${on}" aria-label="${esc(r.title)}" data-tick="${esc(r.id)}"><i>${on ? '✓' : ''}</i></button><div class="open" style="cursor:default"><b>${esc(r.title)}</b><span class="note">${w.done} of the last 7 days</span></div></div>`; }).join('')}</div>` : ''}
      <div class="stack"><p class="note">Level ${p.level} · ${p.total} of ${p.next} points</p></div>`;
  },
  board(v) {
    const projects = [...new Set(v.tasks.map(t => t.project))].sort();
    const ts = v.tasks.filter(t => (!own || t.owner === own) && (!proj || t.project === proj));
    const sel = (id, all, vals, cur, lab) => `<select id="${id}" aria-label="${all}"><option value="">${all}</option>${vals.map(x => `<option value="${esc(x)}" ${x === cur ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`;
    return `<div class="filters">${sel('own', 'Everyone', B.OWNERS, own, x => NAMES[x])}${sel('proj', 'All projects', projects, proj, x => x)}</div><div class="cols">${B.COLUMNS.map(c => {
      let l = ts.filter(t => t.status === c).sort(B.order); const n = l.length; if (c === 'done') l = l.sort((a, b) => b.doneAt - a.doneAt).slice(0, 20);
      return `<section class="col"><h2>${COLS[c]} <span class="note">${n}</span></h2>${l.map(t => `<button class="cardb" data-open="${t.id}"><b>${esc(t.title)}</b><br>${meta(t, v.tasks)}</button>`).join('')}</section>`; }).join('')}</div>`;
  },
  news(v) {
    const n = B.news(v.tasks, ME, Date.now() - 14 * 864e5).slice(0, 60);
    return `<div class="stack">${n.map(x => `<button class="cardb" data-open="${x.id}"><b>${esc(x.title)}</b>${x.at > seenShown ? ' <span class="note">new</span>' : ''}<br>${esc(x.text.slice(0, 280))}<br><span class="note">${NAMES[x.by] || esc(x.by)} · ${ago(x.at)}</span></button>`).join('') || '<p class="note">No updates from agents in the last two weeks.</p>'}</div>`;
  },
  settings() {
    const c = S.cfg();
    return `<div class="stack"><form id="cfg"><label>Private repo<input name="repo" value="${esc(c.repo)}" autocapitalize="off" spellcheck="false"></label><label>GitHub token<input name="token" type="password" placeholder="${c.token ? 'Using the saved token' : 'github_pat_…'}" autocomplete="off"></label><button class="btn primary">Save and sync</button></form><p class="note">The board uses the Study app's token unless you enter another one. It needs Contents: Read and write. Tokens stay on this device.</p>${S.waiting ? `<p class="note">${S.waiting} changes waiting to sync.</p>` : ''}</div>`;
  }
};
function render() {
  const v = S.view(), m = $('main'), a = document.activeElement;
  $('status').textContent = S.status; $('h').textContent = { today: 'Today', board: 'Board', news: 'News', settings: 'Settings' }[view];
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === view)));
  if (m.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && m.dataset.view === view) return;   // do not wipe what is being typed
  const typed = [...m.querySelectorAll('textarea')].filter(x => x.value).map(x => [x.closest('form').dataset.answer, x.value]);
  const cols = m.querySelector('.cols'), x = cols && m.dataset.view === view ? cols.scrollLeft : 0, y = m.dataset.view === view ? m.scrollTop : 0;
  m.dataset.view = view; m.innerHTML = (v.bad.length ? `<p class="note">Could not read: ${esc(v.bad.join(', '))}</p>` : '') + views[view](v); m.scrollTop = y; const nc = m.querySelector('.cols'); if (nc) nc.scrollLeft = x;
  typed.forEach(([id, val]) => { const f = m.querySelector(`[data-answer="${id}"] textarea`); if (f) f.value = val; });
}
function detail(id) {
  const v = S.view(), t = v.tasks.find(x => x.id === id); if (!t) return; openId = id;
  const opt = (vals, cur, lab) => vals.map(x => `<option value="${x}" ${x === cur ? 'selected' : ''}>${lab[x]}</option>`).join('');
  $('dlg').innerHTML = `<div class="stack" style="margin:0"><h2 id="dt">${esc(t.title)}</h2>${meta(t, v.tasks)}${t.notes ? `<p class="notes">${esc(t.notes)}</p>` : ''}${t.link ? `<p style="margin:0"><a href="${esc(t.link)}" target="_blank" rel="noopener">Open link</a></p>` : ''}
    <div class="row"><label>Column<select id="mv">${opt(B.COLUMNS, t.status, COLS)}</select></label><label>Owner<select id="as">${opt(B.OWNERS, t.owner, NAMES)}</select></label></div>
    <form id="cm"><textarea name="text" required maxlength="1900" placeholder="${t.question ? 'Answer: ' + esc(t.question.text) : 'Write a note'}" aria-label="Note"></textarea><div class="row"><button class="btn primary">${t.question ? 'Send answer' : 'Add note'}</button><button class="btn" type="button" id="cl">Close</button></div></form>
    <ul class="log">${t.log.slice().reverse().map(l => `<li>${esc(l.text)}<br><span class="note">${NAMES[l.by] || esc(l.by)} · ${ago(l.at)}</span></li>`).join('')}</ul></div>`;
  $('mv').onchange = e => { act(id, { type: 'move', status: e.target.value }); detail(id); };
  $('as').onchange = e => { act(id, { type: 'assign', owner: e.target.value }); detail(id); };
  $('cl').onclick = () => $('dlg').close();
  $('cm').onsubmit = e => { e.preventDefault(); act(id, { type: t.question ? 'answer' : 'note', text: e.target.text.value }); detail(id); };
  if (!$('dlg').open) $('dlg').showModal();
}
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const v = S.view();
  if (b.dataset.open) detail(b.dataset.open);
  if (b.dataset.done) { const t = v.tasks.find(x => x.id === b.dataset.done); act(t.id, { type: 'move', status: t.status === 'done' ? 'ready' : 'done' }); }
  if (b.dataset.tick) { const day = B.dayKey(Date.now()); S.push({ kind: 'tick', day, id: b.dataset.tick, on: !(v.log[day] || {})[b.dataset.tick] }); }
});
$('main').addEventListener('change', e => { if (e.target.id === 'own' || e.target.id === 'proj') { if (e.target.id === 'own') own = e.target.value; else proj = e.target.value; e.target.blur(); render(); } });
$('main').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; if (document.activeElement) document.activeElement.blur();
  if (f.id === 'quick') { const now = Date.now(); const task = B.makeTask({ id: B.newId(now, Math.random().toString(36).slice(2, 8).padEnd(6, '0')), title: f.elements.title.value, owner: 'bolek' }, ME, now); f.reset(); S.push({ kind: 'new', task }); $('status').textContent = 'Added to the inbox'; }
  else if (f.dataset.answer) { const text = f.elements.text.value; f.reset(); act(f.dataset.answer, { type: 'answer', text }); }
  else if (f.id === 'cfg') { S.saveCfg({ repo: f.elements.repo.value.trim(), token: f.elements.token.value.trim() || undefined }); S.sync(true); }
});
document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; localStorage.setItem('board-view', view); if (view === 'news') { seenShown = seen; seen = Date.now(); localStorage.setItem('board-seen', seen); } render(); });
S.onChange(render); if (!views[view]) view = 'today'; render(); S.sync(true);
const again = () => { if (document.visibilityState === 'visible') S.sync(Date.now() - S.loadedAt > 30000); };
document.addEventListener('visibilitychange', again); window.addEventListener('online', again); setInterval(again, 120000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
