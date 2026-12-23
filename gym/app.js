/* Gym screens. Everything is stored on this device; nothing is sent anywhere unless you share a file. */
(function () {
  const G = window.Gym, KEY = 'gym-v1', $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let db, broken = false, view = 'train', cur = 0, editing = null, wake = null, audio = null, beeped = false, held = false;
  let seen = null, full = false, asked = false, newer = null;
  function load() { broken = false; try { seen = localStorage.getItem(KEY); db = { ...G.emptyDb(), ...(seen ? JSON.parse(seen) : {}) }; } catch { db = G.emptyDb(); broken = true; } }
  load();
  // The app can be open twice (a Chrome tab and the installed app). Take over what the other one saved, so neither overwrites the other.
  function sync() { let now; try { now = localStorage.getItem(KEY); } catch { return; } if (now == null || now === seen || full || held) return; load(); editing = null; if ($('#dlg').open) close(); cur = db.active ? place() : 0; render(); }
  const place = () => { const a = db.active, n = a.entries.length; return a.cur >= 0 && a.cur < n ? a.cur : Math.max(0, G.nextEntry(a, 0)); };
  function save() { if (broken) return toast('Saved data could not be read, so nothing new is being saved. Tell Bolek before you train.'); if (db.active) db.active.cur = cur; const text = JSON.stringify(db);
    try { localStorage.setItem(KEY, text); seen = text; full = false; } catch { full = true; } $('#warn').hidden = !full; }
  // The second tap of a double tap (same place, right after) must not hit whatever appears next. Keyboard clicks have detail 0 and always count.
  let quiet = 0; const settle = (ms = 350) => { quiet = Date.now() + ms; };
  let was = [-99, -99]; window.addEventListener('click', ev => { if (!ev.detail) return; const near = Math.hypot(ev.clientX - was[0], ev.clientY - was[1]) < 40; was = [ev.clientX, ev.clientY]; if (near && Date.now() < quiet && quiet - Date.now() < 1000) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); /* above an open dialog */ } clearTimeout(tt); tt = setTimeout(hush, 5000); }
  function hush() { const t = $('#toast'); clearTimeout(tt); if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); t.hidden = true; }
  const kg = v => v == null ? '–' : String(+(+v).toFixed(2)), mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), day = (d, o) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric', weekday: undefined }), ...o }), date = t => day(new Date(t));
  // A workout keeps the date it had where it was done, also after travelling.
  const dateOf = s => Number.isFinite(s.tz) ? day(new Date(s.start + s.tz * 60e3), { timeZone: 'UTC' }) : date(s.start);
  const X = id => G.info(id, db.plan), today = () => G.dayKey(Date.now());
  const weight = (s, x) => x.unit === 'body' ? '' : x.unit === 'bw' ? (s.kg ? (s.kg > 0 ? '+' : '') + kg(s.kg) : 'BW') : kg(s.kg);
  const amount = s => s.secs != null ? s.secs + ' s' : s.reps, setText = (s, x) => { const w = weight(s, x); return (w ? w + ' × ' : '') + amount(s) + (s.rpe ? ' @' + s.rpe : ''); };
  // Equal sets in a row are shown once: "80 × 5 @8 (3 sets)".
  const setList = (sets, x) => { const out = []; for (const q of sets) { const t = setText(q, x), l = out.at(-1); if (l && l[0] === t) l[1]++; else out.push([t, 1]); } return out.map(([t, n]) => esc(t) + (n > 1 ? ` (${n} sets)` : '')).join(' · '); };
  const tone = p => p >= 85 ? '' : p >= 60 ? 'mid' : 'low';
  const dlg = html => { const d = $('#dlg'); d.innerHTML = html; settle(); if (!d.open) d.showModal(); return d; }, close = () => { settle(); $('#dlg').close(); };
  async function awake() {
    const want = !!db.active && document.visibilityState === 'visible'; if (!want && wake) { const w = wake; wake = null; return w.release().catch(() => {}); } if (!want || wake || asked || !navigator.wakeLock) return;
    asked = true; try { const w = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => { if (wake === w) wake = null; }); wake = w; } catch { wake = null; } asked = false; if (!db.active) awake();
  }
  // With the screen locked a page may not vibrate, so show a notification if that is allowed. Android can still pause the page.
  function beep() { try { if (document.hidden && window.Notification && Notification.permission === 'granted') navigator.serviceWorker.ready.then(q => q.showNotification('Rest is over', { tag: 'rest', icon: 'icon-192.png', vibrate: [200, 100, 200] })).catch(() => {}); navigator.vibrate && navigator.vibrate([200, 100, 200]); if (!audio) return; for (const d of [0, .25]) { const o = audio.createOscillator(), g = audio.createGain(); o.connect(g); g.connect(audio.destination); o.frequency.value = 880; g.gain.value = .2; o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .15); } } catch { /* sound is optional */ } }
  function unlockSound() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume && audio.resume(); } catch { audio = null; } }

  /* ---- train ---- */
  function home() {
    const rec = G.recovery(db), r = G.readiness(db.checkins, today()), ws = db.plan ? db.plan.workouts : [];
    return `<div class="stack">${newer ? '<button class="card" data-act="update"><b>New version ready</b><span class="note">Tap to update. Your data stays.</span></button>' : ''}
      ${r && r.score != null ? `<button class="card" data-act="checkin"><span class="between"><b>Readiness ${r.score}</b><span class="note">Edit check-in</span></span><span class="note">${r.parts.map(p => esc(p[0]) + ' ' + p[1]).join(' · ')}</span></button>` : `<button class="btn" data-act="checkin">Morning check-in</button>`}
      ${ws.length ? `<h2>Start a workout</h2>${ws.map(w => { const a = G.workoutReady(w, rec, db.plan), last = db.sessions.filter(s => s.workout === w.id).sort((x, y) => y.start - x.start)[0]; return `<button class="card" data-start="${esc(w.id)}"><b>${esc(w.name)}</b><span class="note">${w.exercises.length} exercises · ${last ? 'last ' + dateOf(last) : 'not done yet'}</span>${a ? `<span class="note">Least recovered: ${esc(a.muscle)}, about ${a.pct}%</span>` : ''}</button>`; }).join('')}` : `<div class="card"><h3>No plan yet</h3><p class="note">Import the plan file Bolek sent you, or start an empty workout and add exercises as you go.</p><button class="btn go" data-act="import">Import a plan</button></div>`}
      <button class="btn" data-start="">Empty workout</button><button class="btn" data-act="activity">Log volleyball or cardio</button></div>`;
  }
  function training() {
    const s = db.active, e = s.entries[cur], x = e && X(e.ex); if (!e) return `<div class="stack"><button class="btn go big" data-act="add">Add an exercise</button><button class="btn danger" data-act="discard">Discard workout</button></div>`;
    const i = editing != null ? editing : G.nextSet(e), v = e.sets[i], last = G.lastSets(db.sessions, e.ex, s.start);
    const dial = (key, label, val, step, unit) => `<div class="dial"><button class="btn" data-step="${key}:${-step}" aria-label="Less ${label}">−</button><button class="value" data-type="${key}" aria-label="Type ${label}">${val} <small>${unit}</small></button><button class="btn" data-step="${key}:${step}" aria-label="More ${label}">+</button></div>`;
    const p = v && v.plan, target = p && [p.kg != null ? kg(p.kg) + ' kg' : '', p.secs != null ? p.secs + ' s' : p.reps != null ? p.reps + ' reps' : '', p.rpe ? 'RPE ' + p.rpe : ''].filter(Boolean).join(' · ');
    return `<div class="stack">
      <div class="between"><h2 style="margin:0;font-size:1.35rem">${esc(x.name)}</h2><span class="note">${v ? `Set ${i + 1} of ${e.sets.length}` : 'Done'}</span></div>
      ${last ? `<p class="note">Last time (${dateOf(last)}): ${setList(last.sets, x)}</p>` : ''}${e.note ? `<p class="note wrap">${esc(e.note)}</p>` : ''}
      ${v ? `${target ? `<p class="note">Target: ${target}</p>` : ''}
        ${x.unit === 'body' ? '' : dial('kg', 'weight', kg(v.kg ?? (x.unit === 'bw' ? 0 : null)), x.step, x.unit === 'bw' ? 'kg added' : 'kg')}
        ${v.secs != null ? dial('secs', 'time', v.secs, 5, 's') : dial('reps', 'reps', v.reps ?? 0, 1, 'reps')}
        <div class="chips" role="group" aria-label="How hard it was (RPE)">${[6, 7, 8, 8.5, 9, 9.5, 10].map(n => `<button data-rpe="${n}" aria-pressed="${v.rpe === n}">${n}</button>`).join('')}</div><p class="note">RPE, optional: 8 means two more reps left.</p>
        ` : ''}
      <div class="sets">${e.sets.map((q, n) => `<button data-set="${n}" class="${q.done ? 'ok' : ''} ${n === i ? 'now' : ''}" ${q.done ? '' : 'disabled'} aria-label="Set ${n + 1}${q.done ? ', done, tap to edit' : ''}">${esc(q.done ? setText(q, x) : (n + 1) + '.')}</button>`).join('')}<button data-act="moreset" aria-label="Add a set">+ set</button></div>
      <h2>Exercises</h2>${s.entries.map((q, n) => `<div class="ex ${n === cur ? 'cur' : ''} ${q.skipped ? 'off' : ''}"><button data-go="${n}">${esc(X(q.ex).name)}<br><span class="note">${q.skipped ? 'Skipped' : q.sets.filter(z => z.done).length + ' of ' + q.sets.length + ' sets'}</span></button><button class="btn" data-menu="${n}" aria-label="Options for ${esc(X(q.ex).name)}">⋯</button></div>`).join('')}
      <button class="btn" data-act="add">Add an exercise</button><div class="row"><button class="btn grow" data-act="finish">Finish</button><button class="btn danger" data-act="discard">Discard</button></div></div>`;
  }
  // The main button never moves: it sits under the thumb, with the rest timer above it.
  function actions() {
    const s = db.active, e = s && s.entries[cur]; if (!e) return ''; const more = G.nextEntry(s, cur) >= 0;
    if (editing != null) return `<div class="row"><button class="btn go big grow" data-act="edited">Save set ${editing + 1}</button><button class="btn big" style="width:auto;font-size:1rem" data-act="undo">Not done</button></div>`;
    return `${s.rest ? `<div class="rest"><div class="timer" id="timer" role="timer" aria-label="Rest left">0:00</div><button class="btn" data-rest="-15" aria-label="15 seconds less rest">−15</button><button class="btn" data-rest="30" aria-label="30 seconds more rest">+30</button><button class="btn" data-rest="end" aria-label="Skip rest">Skip</button></div>` : ''}${G.nextSet(e) >= 0 ? '<button class="btn go big" data-act="done">Done</button>' : `<button class="btn go big" data-act="${more ? 'next' : 'finish'}">${more ? 'Next exercise' : 'Finish workout'}</button>`}`;
  }
  function logSet() {
    const s = db.active, e = s.entries[cur], i = G.nextSet(e), v = e.sets[i], x = X(e.ex); if (!v) return;
    if (x.unit === 'kg' && v.kg == null) return typeValue('kg');
    if (x.unit === 'bw' && v.kg == null) G.setValue(e, i, 'kg', 0);
    v.done = Date.now(); s.rest = { from: Date.now(), secs: e.rest }; beeped = false; unlockSound(); settle(500);
    if (G.nextSet(e) < 0) { const n = G.nextEntry(s, cur); if (n >= 0) { if (n !== cur) top(); cur = n; } else s.rest = null; }
    save(); render();
  }
  function typeValue(key) {
    const e = db.active.entries[cur], i = editing != null ? editing : G.nextSet(e), v = e.sets[i]; if (!v) return;
    dlg(`<form id="f"><label>${key === 'kg' ? 'Weight in kg' : key === 'secs' ? 'Seconds' : 'Reps'}<input name="v" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${v[key] ?? ''}"></label>${key === 'kg' ? `<div class="chips">${[-10, -5, 5, 10].map(n => `<button type="button" data-q="${n}">${n > 0 ? '+' : '−'}${Math.abs(n)}</button>`).join('')}</div>` : ''}<button class="btn go">Set</button></form>`); const inp = $('#f').elements.v; inp.focus(); inp.select();
    $('#f').onclick = ev => { const q = ev.target.dataset.q; if (!q) return; inp.value = Math.max(X(e.ex).unit === 'bw' ? -200 : 0, +((v.kg || 0) + +q).toFixed(2)); $('#f').requestSubmit(); };
    $('#f').onsubmit = ev => { ev.preventDefault(); const n = parseFloat(inp.value.replace(',', '.')), max = key === 'kg' ? 1000 : key === 'secs' ? 7200 : 200, min = key === 'kg' && X(e.ex).unit === 'bw' ? -200 : 0; if (!Number.isFinite(n) || n < min || n > max) return toast('Enter a number from ' + min + ' to ' + max + '.'); G.setValue(e, i, key, key === 'kg' ? n : Math.round(n)); save(); close(); render(); };
  }
  function pick(title, done) {
    const own = Object.keys((db.plan && db.plan.exercises) || {}), all = [...new Set([...own, ...Object.keys(G.LIB)])].map(X).sort((a, b) => a.name.localeCompare(b.name));
    dlg(`<div class="stack"><h3 tabindex="-1" autofocus>${title}</h3><input id="q" placeholder="Search" aria-label="Search exercises"><div class="stack" id="found"></div><button class="btn" id="x">Cancel</button></div>`); $('#x').onclick = close;
    const show = () => { const q = $('#q').value.toLowerCase(); $('#found').innerHTML = all.filter(a => a.name.toLowerCase().includes(q)).slice(0, 40).map(a => `<button class="btn" style="text-align:left" data-pick="${esc(a.id)}">${esc(a.name)}</button>`).join('') || '<p class="note">Not in the list. Ask Bolek to add it to the plan.</p>'; };
    show(); $('#q').oninput = show; $('#found').onclick = ev => { const b = ev.target.closest('[data-pick]'); if (b) { close(); done(b.dataset.pick); } };
  }
  const freshSets = ex => { const l = G.recent(G.lastSets(db.sessions, ex), Date.now()); return Array.from({ length: l ? l.sets.length : 3 }, (_, i) => l ? { reps: l.sets[i].reps, secs: l.sets[i].secs } : { reps: 8 }); };
  function addExercise() { pick('Add an exercise', ex => { db.active.entries.push(G.makeEntry({ ex, sets: freshSets(ex) }, db.sessions, null, db.active.start)); cur = db.active.entries.length - 1; editing = null; save(); render(); }); }
  function menu(n) {
    const s = db.active, e = s.entries[n], some = e.sets.some(q => q.done); dlg(`<div class="stack"><h3>${esc(X(e.ex).name)}</h3>${some ? '' : '<button class="btn" data-m="swap">Swap for another exercise</button>'}<button class="btn" data-m="skip">${e.skipped ? 'Bring back' : some ? 'Skip the remaining sets' : 'Skip'}</button><button class="btn" data-m="note">Note</button>${e.sets.some(q => !q.done) && e.sets.length > 1 ? '<button class="btn" data-m="less">Remove one set</button>' : ''}<button class="btn" data-m="x">Cancel</button></div>`);
    $('#dlg').firstElementChild.onclick = ev => { const m = ev.target.dataset.m; if (!m) return; close(); if (m === 'x') return;
      if (m === 'swap') return pick('Swap for', ex => { const was = e.ex, ne = G.makeEntry({ ex, rest: e.rest, note: 'Instead of ' + X(was).name, sets: e.sets.map(q => ({ reps: q.plan.reps, secs: q.plan.secs, rpe: q.plan.rpe })) }, db.sessions, e.planned, s.start); ne.swappedFrom = was; s.entries[n] = ne; cur = n; editing = null; save(); render(); });
      if (m === 'less') e.sets.splice(e.sets.findLastIndex(q => !q.done), 1); if (m === 'skip') { e.skipped = !e.skipped; if (e.skipped && n === cur) { const k = G.nextEntry(s, cur); if (k >= 0) cur = k; } }
      if (m === 'note') { dlg(`<form id="f"><label>Note for ${esc(X(e.ex).name)}<textarea name="v">${esc(e.userNote || '')}</textarea></label><button class="btn go">Save</button></form>`); $('#f').onsubmit = z => { z.preventDefault(); e.userNote = $('#f').elements.v.value.trim(); save(); close(); render(); }; return; }
      editing = null; save(); render(); };
  }
  function finish() {
    const s = db.active, n = G.doneSets(s).length, end = G.endOf(s), late = Date.now() - end > G.HOUR; if (!n) return toast('Log at least one set first, or discard the workout.');
    dlg(`<form id="f"><h3>Finish: ${n} sets</h3>${late ? `<p class="note">Your last set was more than an hour ago, so the workout ends there: ${date(end)}, ${new Date(end).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.</p>` : ''}<label>How hard was the whole session? (1-10)<select name="effort">${Array.from({ length: 10 }, (_, i) => `<option ${i === 6 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label><label>Notes (your coach or AI reads these)<textarea name="note" placeholder="Anything that hurt, felt easy or needs changing"></textarea></label><button class="btn go">Save workout</button><button type="button" class="btn" id="x">Keep training</button></form>`);
    $('#x').onclick = close; $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements; s.effort = +f.effort.value; s.note = f.note.value.trim(); s.end = G.endOf(s); delete s.rest; delete s.cur; db.sessions.push(s); db.active = null; save(); close(); view = 'history'; render(); toast('Workout saved.'); };
  }
  function checkin() {
    const day = today(), c = db.checkins[day] || {}, sore = c.sore || {}, levels = ['None', 'A little', 'Sore', 'Very sore'];
    const five = (k, label) => `<div class="field" role="group" aria-label="${label}, 1 to 5"><span class="between"><span>${label}</span><span>1 bad, 5 great</span></span><div class="chips"><input type="hidden" name="${k}" value="${c[k] ?? ''}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-five="${n}" aria-pressed="${c[k] === n}">${n}</button>`).join('')}</div></div>`;
    dlg(`<form id="f"><h3 tabindex="-1" autofocus>Morning check-in</h3><p class="note">Everything is optional. Fill in what you know.</p>${five('sleepQ', 'Sleep quality')}${five('energy', 'Energy')}<div class="two"><label>Sleep, hours<input name="sleepH" inputmode="decimal" autocomplete="off" value="${c.sleepH ?? ''}"></label><label>Resting heart rate<input name="rhr" inputmode="numeric" autocomplete="off" value="${c.rhr ?? ''}"></label><label>HRV, ms<input name="hrv" inputmode="numeric" autocomplete="off" value="${c.hrv ?? ''}"></label><label>Bodyweight, kg<input name="bw" inputmode="decimal" autocomplete="off" value="${c.bw ?? ''}"></label></div><h3>Soreness</h3><p class="note">Tap a muscle until it matches. Leave the rest at None. This tunes how fast the app thinks you recover.</p><div class="two">${Object.entries(G.MUSCLES).map(([m, [n]]) => `<div class="sore" data-l="${sore[m] || 0}"><input type="hidden" name="s-${m}" value="${sore[m] || 0}"><button type="button" class="btn" data-sore>${n}<br><small>${levels[sore[m] || 0]}</small></button></div>`).join('')}</div><div class="row foot"><button class="btn go grow">Save</button><button type="button" class="btn" id="x">Cancel</button></div></form>`);
    $('#f').onclick = ev => { const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.five) { const h = b.parentNode.querySelector('input'); h.value = h.value === b.dataset.five ? '' : b.dataset.five; b.parentNode.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q.dataset.five === h.value)); }
      if (b.dataset.sore != null) { const w = b.parentNode, h = w.querySelector('input'); h.value = (+h.value + 1) % 4; w.dataset.l = h.value; w.querySelector('small').textContent = levels[h.value]; } };
    $('#x').onclick = close; $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements, n = { ...c, sore: {} }, typed = new Set(c.typed || []);
      for (const [k, a, b] of [['sleepH', 0, 24], ['sleepQ', 1, 5], ['energy', 1, 5], ['rhr', 25, 150], ['hrv', 3, 300], ['bw', 30, 300]]) { const t = f[k].value.trim(); if (!t) { delete n[k]; typed.delete(k); continue; } const v = parseFloat(t.replace(',', '.')); if (!(v >= a && v <= b)) return toast(`Check this value: ${t}. It should be ${a}-${b}.`); if (v !== c[k]) typed.add(k); n[k] = v; }
      for (const m in G.MUSCLES) { const v = +f['s-' + m].value; if (v) n.sore[m] = v; } n.typed = [...typed];
      // Soreness counts from when it was reported. Adding a weight in the evening must not move it to after the training.
      const same = c.sore && Object.keys(G.MUSCLES).every(m => (c.sore[m] || 0) === (n.sore[m] || 0)); n.at = same ? c.at : Date.now(); db.checkins[day] = n; save(); close(); render(); };
  }
  function activity() {
    dlg(`<form id="f"><h3>Log an activity</h3><label>What<select name="kind">${Object.entries(G.ACTIVITIES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label><div class="two"><label>Minutes<input name="min" inputmode="numeric" value="90"></label><label>Effort (1-10)<input name="effort" inputmode="numeric" value="6"></label></div><label>Finished at<input name="at" type="datetime-local"></label><button class="btn go">Save</button><button type="button" class="btn" id="x">Cancel</button></form>`);
    const now = new Date(); $('#f').elements.at.value = G.dayKey(now) + 'T' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'); $('#x').onclick = close;
    $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements, min = +f.min.value, effort = +f.effort.value, at = new Date(f.at.value).getTime(); if (!(min >= 1 && min <= 600) || !(effort >= 1 && effort <= 10) || !(at <= Date.now() + 60e3)) return toast('Check the minutes (1-600), effort (1-10) and time.'); db.activities.push({ id: G.uid(), kind: f.kind.value, min, effort, at }); save(); close(); render(); toast('Saved.'); };
  }

  /* ---- other screens ---- */
  function honest() {
    const a = G.accuracy(db), s = a.soreness, sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
    const pair = (name, x, low, high) => x.below.n >= 5 && x.above.n >= 5 ? `<p>${name}: ${low} your estimated max changed by <b>${sign(x.below.change)}</b> on average from the last time (${x.below.n} lifts), ${high} by <b>${sign(x.above.change)}</b> (${x.above.n}).</p>` : `<p class="note">${name}: needs 5 lifts on both sides of ${x.limit}${name === 'Recovery' ? '%' : ''}. So far ${x.below.n} below and ${x.above.n} above.</p>`;
    return `<details class="card"><summary><b>How right has this been?</b><br><span class="note">${s.n >= 20 ? `Soreness guessed right ${s.right}% of the time; always "None" would be ${s.alwaysNone}%` : `Still collecting: ${s.n} of 20 soreness reports`}</span></summary>
      ${s.n >= 20 ? `<p>Soreness, ${s.n} reports 12 hours to 4 days after training: exactly right <b>${s.right}%</b>, at most one step off <b>${s.close}%</b>. Always guessing "None" would be right ${s.alwaysNone}%${s.alwaysNone >= s.right ? ', so the model adds nothing here yet' : ''}.</p>` : ''}
      ${pair('Recovery', a.recovery, 'under 85%', 'at 85% or more')}${pair('Readiness', a.readiness, 'under 70', 'at 70 or more')}
      <p class="note">If the estimates mean anything, the first number should be lower than the second. Differences of a few percent can be chance: even a tested max varies by about 4% from day to day.</p></details>`;
  }
  // The drawing: colours as in the bars below it, grey for muscles that were not trained lately.
  let muscle = null;
  const rested = m => !m.trained && m.pct === 100, state = m => rested(m) ? 'no recent training' : `about ${m.pct}%${m.hoursTo90 ? ' · 90% in ' + (m.hoursTo90 < 36 ? m.hoursTo90 + ' h' : Math.round(m.hoursTo90 / 24) + ' days') : ''}`;
  const about = m => `<b>${esc(m.name)}</b>: ${state(m)}`;
  function bodyCard(all) {
    if (!muscle) muscle = Object.keys(all).reduce((a, b) => all[b].pct < all[a].pct ? b : a);
    return `<div class="card body"><h3>Muscles</h3><p id="which" aria-live="polite">${about(all[muscle])}</p>${Body.draw(m => (rested(all[m]) ? 'none' : tone(all[m].pct) || 'good') + (m === muscle ? ' on' : ''), 'Body from the front and the back, muscles coloured by recovery. The list below says the same in words.')}<div class="legend"><span class="low">under 60%</span><span class="mid">60–84%</span><span class="good">85% or more</span><span class="none">not trained lately</span></div><p class="note">Tap a muscle to read it.</p></div>`;
  }
  // Small muscles are hard to hit, so a near miss takes the closest one.
  function touchMuscle(ev) {
    const hit = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest('#body [data-m]'); }; let p = ev.target.closest('[data-m]');
    for (let r = 2; !p && r <= 20; r += 2) for (let k = 0; !p && k < 16; k++) p = hit(ev.clientX + r * Math.cos(k * Math.PI / 8), ev.clientY + r * Math.sin(k * Math.PI / 8));
    if (!p) return; muscle = p.dataset.m; document.querySelectorAll('#body [data-m]').forEach(e => e.classList.toggle('on', e.dataset.m === muscle)); $('#which').innerHTML = about(G.recovery(db)[muscle]);
  }
  function recovery() {
    const all = G.recovery(db), rec = Object.values(all).sort((a, b) => a.pct - b.pct), r = G.readiness(db.checkins, today()), l = G.trainingLoad(db);
    return `<div class="stack"><button class="card" data-act="checkin"><b>${r && r.score != null ? 'Readiness ' + r.score : 'Morning check-in'}</b><span class="note">${r ? [...r.parts.map(p => esc(p[0]) + ' ' + p[1]), ...r.waiting.map(w => 'Learning your normal: ' + esc(w))].join(' · ') : 'Add sleep, energy and soreness.'}</span></button>
      ${bodyCard(all)}
      <div class="card"><b>Training load, last 7 days: ${l.week}</b><span class="note">${l.usual == null ? 'Your usual week appears after 4 weeks of logging.' : 'Your usual week: ' + l.usual + '.'} Load is minutes × effort.</span></div>
      ${rec.map(m => `<div><div class="between"><span>${esc(m.name)}</span><span class="note">${state(m)}</span></div><div class="bar"><i class="${tone(m.pct)}" style="width:${m.pct}%"></i></div></div>`).join('')}
      <p class="note">These are estimates from your sets, effort and soreness, not measurements. They slowly become more personal as you report soreness. Trust pain over the numbers.</p>${honest()}</div>`;
  }
  /* ---- progress ---- */
  let lift = null, range = 90, spot = null;
  const niceStep = v => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  function maxChart() {
    const all = [...new Set(db.sessions.flatMap(s => s.entries.map(e => e.ex)))].map(id => [id, G.maxSeries(db, id)]).filter(([, p]) => p.length).sort((a, b) => b[1].length - a[1].length); if (!all.length) return '';
    const gs = ((db.plan && db.plan.goals) || []).map(g => g.ex); if (!all.some(([id]) => id === lift)) lift = (gs.find(g => all.some(([id]) => id === g)) || all[0][0]);
    const x = X(lift), every = all.find(([id]) => id === lift)[1], pts = every.filter(p => !range || p.t > Date.now() - range * G.DAY), sets = [90, 365, 0].map(n => `<button data-range="${n}" aria-pressed="${range === n}">${n === 90 ? '3 months' : n ? '1 year' : 'All'}</button>`).join('');
    const say = p => `<b>about ${Math.round(p.v)} kg</b> · ${dateOf({ start: p.t, tz: p.tz })} · ${esc(setText(p.set, x))}`;
    let body = `<p class="note">No sets in this period.${every.length ? ' Last one: ' + dateOf({ start: every.at(-1).t, tz: every.at(-1).tz }) + '.' : ''}</p>`;
    if (pts.length) {
      const W = Math.max(260, Math.min(560, innerWidth - 32) - 30), H = 170, L = 34, R = 10, T = 10, B = 22, vs = pts.map(p => p.v), step = niceStep(Math.max(5, Math.max(...vs) - Math.min(...vs)) / 3), lo = Math.floor(Math.min(...vs) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(...vs) / step) * step), steps = pts.map((p, i) => i ? p.t - pts[i - 1].t : 0), brk = i => i > 0 && steps[i] > 60 * G.DAY, active = steps.reduce((a, d, i) => a + (brk(i) ? 0 : d), 0), short = Math.max(active * .15, 5 * G.DAY);
      // Breaks of more than 60 days are shortened and left open, or years without data would squeeze the rest.
      let sum = 0; const pos = steps.map((d, i) => (sum += brk(i) ? short : d)), px = i => sum ? L + pos[i] / sum * (W - L - R) : (L + W - R) / 2, py = v => T + (hi - v) / (hi - lo) * (H - T - B);
      if (spot == null || !pts[spot]) spot = pts.length - 1;
      const path = pts.map((p, i) => (i && !brk(i) ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(p.v).toFixed(1)).join(''), grid = []; for (let v = lo; v <= hi + .01; v += step) grid.push(`<path d="M${L} ${py(v)}H${W - R}" class="grid"/><text x="${L - 6}" y="${py(v) + 4}" text-anchor="end">${v}</text>`);
      const long = pts.at(-1).t - pts[0].t > 300 * G.DAY, tick = t => new Date(t).toLocaleDateString('en-GB', long ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }), dots = pts.map((p, i) => `<circle cx="${px(i).toFixed(1)}" cy="${py(p.v).toFixed(1)}" r="${pts.length > 40 ? 2 : 3}"/>`).join(''), end = W - R, dates = []; let free = end - 54;
      for (let i = pts.length - 1; i >= 0; i--) if (i === pts.length - 1) dates.push(`<text x="${pts.length > 1 ? end : px(0)}" y="${H - 4}" text-anchor="${pts.length > 1 ? 'end' : 'middle'}">${tick(pts[i].t)}</text>`); else if ((i === 0 || brk(i)) && px(i) + 50 < free) { dates.push(`<text x="${px(i)}" y="${H - 4}">${tick(pts[i].t)}</text>`); free = px(i); }
      body = `<p id="read" class="note" aria-live="polite">${say(pts[spot])}</p><svg id="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Estimated max of ${esc(x.name)}: ${pts.length} workouts, from ${Math.round(pts[0].v)} to ${Math.round(pts.at(-1).v)} kg. Arrow keys move between them.">${grid.join('')}<path d="${path}" class="line"/>${dots}<path id="cross" class="cross"/><circle id="on" r="5"/>${dates.join('')}</svg>${pts.some((_, i) => brk(i)) ? '<p class="note">Breaks of more than 60 days are shortened.</p>' : ''}`;
      setTimeout(() => { const svg = $('#chart'); if (!svg) return; const go = i => { spot = Math.min(pts.length - 1, Math.max(0, i)); const p = pts[spot], a = px(spot), b = py(p.v); $('#on').setAttribute('cx', a); $('#on').setAttribute('cy', b); $('#cross').setAttribute('d', `M${a} ${T}V${H - B}`); $('#read').innerHTML = say(p); }; go(spot);
        const near = ev => { const r = svg.getBoundingClientRect(), at = (ev.clientX - r.left) * W / r.width; let k = 0; pts.forEach((p, i) => { if (Math.abs(px(i) - at) < Math.abs(px(k) - at)) k = i; }); go(k); };
        svg.onpointerdown = svg.onpointermove = near; svg.onkeydown = ev => { const by = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (by) { ev.preventDefault(); go(spot + by); } }; }, 0);
    }
    return `<div class="card"><h3>Estimated max over time</h3><select id="lift" aria-label="Lift">${all.map(([id]) => `<option value="${esc(id)}" ${id === lift ? 'selected' : ''}>${esc(X(id).name)}</option>`).join('')}</select><div class="chips">${sets}</div>${body}<p class="note">Best set of each workout, estimated from weight, reps and RPE${x.unit === 'bw' ? ', bodyweight included' : ''}. Without an RPE it is on the low side.</p></div>`;
  }
  function weekTable() {
    const w = G.weeklySets(db), rows = Object.entries(w.muscles).filter(([, n]) => n.some(Boolean)); if (!rows.length) return '';
    return `<div class="card"><h3>Hard sets per week</h3><table class="weeks"><thead><tr><th scope="col">Week from</th>${w.from.map((t, i) => `<th scope="col">${i === w.from.length - 1 ? 'This<br>week' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).replace(' ', '<br>')}</th>`).join('')}</tr></thead><tbody>${rows.map(([m, n]) => `<tr><th scope="row">${esc(G.MUSCLES[m][0])}</th>${n.map(v => `<td class="q${v >= 15 ? 4 : v >= 10 ? 3 : v >= 5 ? 2 : v ? 1 : 0}">${v ? +v.toFixed(1) : '·'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">Brighter means more. Sets at RPE 6 or higher; the target counts if you logged no RPE. Assisting muscles count half. Volleyball and jumps are not included.</p></div>`;
  }
  function history() {
    const xs = [...db.sessions].sort((a, b) => b.start - a.start), best = G.bests(db, Date.now() - 90 * G.DAY), gs = G.goals(db);
    return `<div class="stack">${gs.length ? `<div class="card"><h3>Goals</h3>${gs.map(g => `<div><div class="between"><span>${esc(X(g.ex).name)}</span><span class="note">${g.target ? (g.best ? Math.round(g.best) + ' of ' : 'goal ') + Math.round(g.target) + ' kg' + (g.pct ? ' · ' + g.pct + '%' : '') : g.xbw + '× bodyweight: add your weight in the check-in'}</span></div>${X(g.ex).unit === 'bw' ? `<span class="note">Bodyweight included${g.best || G.bodyweight(db) ? '' : ': add your weight in the check-in'}</span>` : ''}<div class="bar"><i style="width:${g.pct || 0}%"></i></div>${g.best && g.before ? `<span class="note">${Math.round(g.best) === Math.round(g.before) ? 'Same as' : `${g.best > g.before ? '+' : '−'}${Math.abs(Math.round(g.best) - Math.round(g.before))} kg against`} the 90 days before</span>` : ''}</div>`).join('')}<p class="note">Estimated max, best of the last 90 days.${db.plan.goalBodyweight && gs.some(g => g.xbw) ? ` Goals are for a bodyweight of ${kg(db.plan.goalBodyweight)} kg.` : ''}</p></div>` : ''}${maxChart()}${weekTable()}${Object.keys(best).length ? `<div class="card"><h3>Estimated 1-rep max, best in 90 days</h3>${Object.entries(best).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="between"><span>${esc(X(k).name)}</span><b>${Math.round(v)} kg</b></div>`).join('')}</div>` : ''}
      ${xs.length ? '<h2>Workouts</h2>' : ''}${xs.map(s => `<details class="card"><summary><b>${esc(s.name)}</b><br><span class="note">${dateOf(s)} · ${s.end > s.start ? Math.max(1, Math.round((s.end - s.start) / 60e3)) + ' min · ' : ''}${G.doneSets(s).length} sets</span></summary>${G.actualOrder(s).map(o => `<div><b>${esc(X(o.ex).name)}</b><br><span class="note">${setList(s.entries.filter(e => e.ex === o.ex && e.planned === o.planned).flatMap(e => e.sets.filter(q => q.done)), X(o.ex))}</span></div>`).join('')}${s.note ? `<p class="note wrap">${esc(s.note)}</p>` : ''}<button class="btn danger" data-del="${esc(s.id)}">Delete</button></details>`).join('') || '<p class="note">Finished workouts appear here.</p>'}</div>`;
  }
  function plan() {
    const p = db.plan; return `<div class="stack"><div class="card"><h3>${p ? esc(p.name) : 'No plan yet'}</h3>${p ? `<p class="note">${p.workouts.map(w => esc(w.name)).join(' · ')}</p>` : ''}<button class="btn ${p ? '' : 'go'}" data-act="import">Import a file</button></div>
      <div class="card"><h3>Share with your AI</h3><p class="note">Sends your workouts, check-ins and recovery as one file. Your AI can read it and send back a changed plan. It includes health data, so choose where it goes.</p><button class="btn go" data-act="share">Share log</button><button class="btn" data-act="save">Save a backup file</button></div>
      ${db.coach.length ? `<h2>Coach notes</h2>${db.coach.slice(0, 20).map(c => `<div class="card"><span class="note">${date(c.at)} · ${esc(c.by)}</span><p class="wrap">${esc(c.text)}</p></div>`).join('')}` : ''}${window.Notification && Notification.permission === 'default' ? '<div class="card"><h3>Rest timer with the screen locked</h3><p class="note">The app keeps the screen on while you train. If you lock it anyway, a notification can tell you that rest is over. Android may still delay it.</p><button class="btn" data-act="notify">Allow notifications</button></div>' : ''}<p class="note">Data is stored only on this device. Clearing Chrome's site data deletes it, so save a backup now and then. ${db.backupAt ? 'Last backup: ' + date(db.backupAt) + '.' : 'No backup saved yet.'} Space used: ${Math.max(1, Math.round((seen || '').length / 52000))}%.</p></div>`;
  }
  function importFile() {
    dlg(`<form id="f"><h3>Import</h3><label>Choose the file<input type="file" id="file"></label><label>or paste its text<textarea name="v" id="paste"></textarea></label><button class="btn go">Check it</button><button type="button" class="btn" id="x">Cancel</button></form>`); $('#x').onclick = close;
    $('#f').onsubmit = async ev => { ev.preventDefault(); const f = $('#file').files[0], text = f ? await f.text() : $('#paste').value; if (!text.trim()) return toast('Choose a file or paste the text first.'); const r = G.readFile(text); if (r.error) return toast(r.error);
      const about = r.kind === 'plan' ? `${esc(r.file.name)}: ${r.file.workouts.map(w => esc(w.name) + ' (' + w.exercises.length + ' exercises)').join(', ')}. ${db.plan ? 'It replaces your current plan.' : ''} Your logged workouts stay.` : r.kind === 'backup' ? `${r.file.sessions.length} workouts. Only missing ones are added.${r.file.active && !db.active ? ' It also has a workout in progress.' : ''}` : `${r.file.days.length} days of sleep and heart data. Values you typed stay.`;
      dlg(`<div class="stack"><h3>Import this?</h3><p>${about}</p>${r.file.note ? `<p class="note wrap">${esc(r.file.note)}</p>` : ''}<button class="btn go" id="ok">Import</button><button class="btn" id="x">Cancel</button></div>`); $('#x').onclick = close; $('#ok').onclick = () => { const had = !!db.active; db = G.applyFile(db, r); if (db.active && !had) cur = place(); save(); close(); view = r.kind === 'plan' ? 'train' : view; render(); toast('Imported.'); }; };
  }
  async function share(direct) {
    const text = JSON.stringify(G.exportFile(db), null, 1), name = `gym-${today()}.txt`, file = new File([text], name, { type: 'text/plain' });
    if (!direct && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Gym log' }); backedUp(); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); backedUp(); toast('Saved as ' + name + '.');
  }
  function backedUp() { db.backupAt = Date.now(); save(); render(); }

  const top = () => { $('#main').scrollTop = 0; };
  function render() {
    const on = document.activeElement, key = on && on.closest('#main, #act') && Object.entries(on.dataset)[0];
    const live = !!db.active; $('#h').textContent = view === 'train' ? (live ? db.active.name : 'Train') : { recovery: 'Recovery', history: 'Progress', plan: 'Plan & AI' }[view];
    $('#main').innerHTML = view === 'train' ? (live ? training() : home()) : view === 'recovery' ? recovery() : view === 'history' ? history() : plan();
    $('#act').innerHTML = view === 'train' && live ? actions() : ''; $('#act').hidden = !$('#act').innerHTML;
    if (key) { const same = document.querySelector(`[data-${key[0]}="${CSS.escape(key[1])}"]`); if (same) same.focus({ preventScroll: true }); }
    document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === view)); tick(); awake();
  }
  function tick() {
    const s = db.active; $('#status').textContent = s ? mmss(Math.max(0, Date.now() - s.start) / 1000) : ''; if (!s || !s.rest) return;
    const left = Math.min(s.rest.secs, Math.ceil((s.rest.from + s.rest.secs * 1000 - Date.now()) / 1000)), t = $('#timer'); if (t) { t.textContent = left >= 0 ? mmss(left) : '+' + mmss(-left); t.classList.toggle('over', left <= 0); }
    if (left <= 0 && !beeped) { beeped = true; if (left > -5) beep(); }
  }
  const acts = { update: () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); newer.postMessage('update'); }, notify: async () => { await Notification.requestPermission(); render(); }, checkin, activity, import: importFile, share: () => share(false), save: () => share(true), add: addExercise, finish, done: logSet, edited: () => { editing = null; settle(); save(); render(); },
    undo: () => { db.active.entries[cur].sets[editing].done = null; editing = null; save(); render(); }, next: () => { const n = G.nextEntry(db.active, cur); if (n >= 0) cur = n; top(); settle(); save(); render(); },
    moreset: () => { const e = db.active.entries[cur], l = e.sets.at(-1) || { reps: 8, kg: null, secs: null }; e.sets.push({ plan: { reps: null, kg: null, rpe: null, secs: null }, reps: l.reps, kg: l.kg, secs: l.secs, rpe: null, done: null }); e.skipped = false; save(); render(); },
    discard: () => { if (confirm('Discard this workout? Its sets are deleted.')) { db.active = null; save(); render(); } } };
  function step(key, by) { const e = db.active.entries[cur], i = editing != null ? editing : G.nextSet(e), v = e.sets[i], min = key === 'kg' && X(e.ex).unit === 'bw' ? -200 : 0; G.setValue(e, i, key, Math.max(min, +(((v[key] || 0) + by).toFixed(2)))); return v[key]; }
  // Holding + or - repeats, so a big change does not need many taps.
  let hold = null;
  $('#main').addEventListener('pointerdown', ev => { const b = ev.target.closest('[data-step]'); held = false; clearTimeout(hold); if (!b) return; const [k, by] = b.dataset.step.split(':'), big = b.parentNode.querySelector('.value');
    const again = () => { held = true; big.firstChild.data = kg(step(k, +by)) + ' '; hold = setTimeout(again, 110); }; hold = setTimeout(again, 450); });
  const release = () => { clearTimeout(hold); hold = null; if (held) { save(); setTimeout(render, 0); setTimeout(() => { held = false; }, 400); /* the click that follows is not another step */ } };
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, release); $('#main').addEventListener('contextmenu', ev => { if (ev.target.closest('[data-step]')) ev.preventDefault(); });
  const onTap = ev => {
    if (ev.target.closest('#body')) return touchMuscle(ev);
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, s = db.active, e = s && s.entries[cur], i = e && (editing != null ? editing : G.nextSet(e));
    if (d.act) return acts[d.act](); if (d.range) { range = +d.range; spot = null; return render(); }
    if (d.start != null) { const w = d.start && db.plan.workouts.find(q => q.id === d.start); db.active = G.startSession(w || { id: 'empty', name: 'Workout', exercises: [] }, db.sessions); cur = 0; editing = null; hush(); unlockSound(); settle(); save(); render(); if (!w) addExercise(); navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); return; }
    if (d.step) { if (held) return; const [k, by] = d.step.split(':'); step(k, +by); save(); return render(); }
    if (d.type) return typeValue(d.type); if (d.rpe) { const v = e.sets[i]; v.rpe = v.rpe === +d.rpe ? null : +d.rpe; save(); return render(); }
    if (d.rest) { if (d.rest === 'end') s.rest = null; else { s.rest.secs = Math.max(0, s.rest.secs + +d.rest); beeped = false; } save(); return render(); }
    if (d.set) { editing = +d.set; top(); return render(); } if (d.go) { cur = +d.go; editing = null; top(); save(); return render(); } if (d.menu) return menu(+d.menu);
    if (d.del && confirm('Delete this workout?')) { db.sessions = db.sessions.filter(q => q.id !== d.del); save(); render(); }
  };
  $('#main').addEventListener('change', ev => { if (ev.target.id === 'lift') { lift = ev.target.value; spot = null; render(); } }); $('#main').addEventListener('click', onTap); $('#act').addEventListener('click', onTap);
  $('nav').addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) { view = b.dataset.v; editing = null; muscle = null; hush(); top(); render(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return awake(); sync(); if (!$('#dlg').open && !held) render(); /* a new day may have started */ });
  window.addEventListener('storage', ev => { if (ev.key === KEY || ev.key === null) sync(); });
  if (db.active) cur = place();
  setInterval(tick, 500); render(); if (broken) toast('Saved data could not be read. Nothing was deleted. Tell Bolek.');
  // A new version waits until it is asked for on the home screen or the app is closed, so it never interrupts a workout.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
    const ready = () => { if (reg.waiting && navigator.serviceWorker.controller) { newer = reg.waiting; if (!db.active && !$('#dlg').open) render(); } };
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', ready); }); ready();
  }).catch(() => {});
})();
