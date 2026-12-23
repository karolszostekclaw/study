/* Gym screens. Everything is stored on this device; nothing is sent anywhere unless you share a file. */
(function () {
  const G = window.Gym, KEY = 'gym-v1', $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let db, broken = false, view = 'train', cur = 0, editing = null, wake = null, audio = null, beeped = false;
  try { const raw = localStorage.getItem(KEY); db = { ...G.emptyDb(), ...(raw ? JSON.parse(raw) : {}) }; } catch { db = G.emptyDb(); broken = true; }
  function save() { if (broken) return toast('Saved data could not be read, so nothing new is being saved. Tell Bolek before you train.'); try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Could not save. Share a backup now: Plan & AI > Share.'); } }
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 5000); }
  const kg = v => v == null ? '–' : String(+(+v).toFixed(2)), mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), date = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const X = id => G.info(id, db.plan), today = () => G.dayKey(Date.now());
  const weight = (s, x) => x.unit === 'body' ? '' : x.unit === 'bw' ? (s.kg ? (s.kg > 0 ? '+' : '') + kg(s.kg) : 'BW') : kg(s.kg);
  const amount = s => s.secs != null ? s.secs + ' s' : s.reps, setText = (s, x) => { const w = weight(s, x); return (w ? w + ' × ' : '') + amount(s) + (s.rpe ? ' @' + s.rpe : ''); };
  const tone = p => p >= 85 ? '' : p >= 60 ? 'mid' : 'low';
  const dlg = html => { const d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); return d; }, close = () => $('#dlg').close();
  async function awake() { try { if (db.active && document.visibilityState === 'visible' && navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { wake = null; } }
  function beep() { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); if (!audio) return; for (const d of [0, .25]) { const o = audio.createOscillator(), g = audio.createGain(); o.connect(g); g.connect(audio.destination); o.frequency.value = 880; g.gain.value = .2; o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .15); } } catch { /* sound is optional */ } }
  function unlockSound() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume && audio.resume(); } catch { audio = null; } }

  /* ---- train ---- */
  function home() {
    const rec = G.recovery(db), r = G.readiness(db.checkins, today()), ws = db.plan ? db.plan.workouts : [];
    return `<div class="stack">
      ${r && r.score != null ? `<button class="card" data-act="checkin"><span class="between"><b>Readiness ${r.score}</b><span class="note">Edit check-in</span></span><span class="note">${r.parts.map(p => esc(p[0]) + ' ' + p[1]).join(' · ')}</span></button>` : `<button class="btn" data-act="checkin">Morning check-in</button>`}
      ${ws.length ? `<h2>Start a workout</h2>${ws.map(w => { const a = G.workoutReady(w, rec, db.plan), last = db.sessions.filter(s => s.workout === w.id).sort((x, y) => y.start - x.start)[0]; return `<button class="card" data-start="${esc(w.id)}"><b>${esc(w.name)}</b><span class="note">${w.exercises.length} exercises · ${last ? 'last ' + date(last.start) : 'not done yet'}</span>${a ? `<span class="note">Least recovered: ${esc(a.muscle)}, about ${a.pct}%</span>` : ''}</button>`; }).join('')}` : `<div class="card"><h3>No plan yet</h3><p class="note">Import the plan file Bolek sent you, or start an empty workout and add exercises as you go.</p><button class="btn go" data-act="import">Import a plan</button></div>`}
      <button class="btn" data-start="">Empty workout</button><button class="btn" data-act="activity">Log volleyball or cardio</button></div>`;
  }
  function training() {
    const s = db.active, e = s.entries[cur], x = e && X(e.ex); if (!e) return `<div class="stack"><button class="btn go big" data-act="add">Add an exercise</button><button class="btn danger" data-act="discard">Discard workout</button></div>`;
    const i = editing != null ? editing : G.nextSet(e), v = e.sets[i], last = G.lastSets(db.sessions, e.ex, s.start), rest = db.active.rest, more = G.nextEntry(s, cur) >= 0;
    const dial = (key, label, val, step, unit) => `<div class="dial"><button class="btn" data-step="${key}:${-step}" aria-label="Less ${label}">−</button><button class="value" data-type="${key}" aria-label="Type ${label}">${val} <small>${unit}</small></button><button class="btn" data-step="${key}:${step}" aria-label="More ${label}">+</button></div>`;
    const p = v && v.plan, target = p && [p.kg != null ? kg(p.kg) + ' kg' : '', p.secs != null ? p.secs + ' s' : p.reps != null ? p.reps + ' reps' : '', p.rpe ? 'RPE ' + p.rpe : ''].filter(Boolean).join(' · ');
    return `<div class="stack">
      <div class="between"><h2 style="margin:0;font-size:1.35rem">${esc(x.name)}</h2><span class="note">${v ? `Set ${i + 1} of ${e.sets.length}` : 'Done'}</span></div>
      ${last ? `<p class="note">Last time (${date(last.start)}): ${last.sets.map(q => esc(setText(q, x))).join(' · ')}</p>` : ''}${e.note ? `<p class="note wrap">${esc(e.note)}</p>` : ''}
      ${rest && editing == null ? `<div class="card"><div class="timer" id="timer">0:00</div><div class="row"><button class="btn grow" data-rest="-15">−15 s</button><button class="btn grow" data-rest="30">+30 s</button><button class="btn grow" data-rest="end">Skip rest</button></div></div>` : ''}
      ${v ? `${target ? `<p class="note">Target: ${target}</p>` : ''}
        ${x.unit === 'body' ? '' : dial('kg', 'weight', kg(v.kg ?? (x.unit === 'bw' ? 0 : null)), x.step, x.unit === 'bw' ? 'kg added' : 'kg')}
        ${v.secs != null ? dial('secs', 'time', v.secs, 5, 's') : dial('reps', 'reps', v.reps ?? 0, 1, 'reps')}
        <div class="chips" role="group" aria-label="How hard it was (RPE)">${[6, 7, 8, 8.5, 9, 9.5, 10].map(n => `<button data-rpe="${n}" aria-pressed="${v.rpe === n}">${n}</button>`).join('')}</div><p class="note">RPE (optional): 10 is nothing left, 8 is two more reps in you.</p>
        ${editing != null ? `<div class="row"><button class="btn go grow" data-act="edited">Save set</button><button class="btn" data-act="undo">Mark as not done</button></div>` : `<button class="btn go big" data-act="done">Done</button>`}` : `<button class="btn go big" data-act="${more ? 'next' : 'finish'}">${more ? 'Next exercise' : 'Finish workout'}</button>`}
      <div class="sets">${e.sets.map((q, n) => `<button data-set="${n}" class="${q.done ? 'ok' : ''} ${n === i ? 'now' : ''}" ${q.done ? '' : 'disabled'} aria-label="Set ${n + 1}${q.done ? ', done, tap to edit' : ''}">${esc(q.done ? setText(q, x) : (n + 1) + '.')}</button>`).join('')}<button data-act="moreset" aria-label="Add a set">+ set</button></div>
      <h2>Exercises</h2>${s.entries.map((q, n) => `<div class="ex ${n === cur ? 'cur' : ''} ${q.skipped ? 'off' : ''}"><button data-go="${n}">${esc(X(q.ex).name)}<br><span class="note">${q.skipped ? 'Skipped' : q.sets.filter(z => z.done).length + ' of ' + q.sets.length + ' sets'}</span></button><button class="btn" data-menu="${n}" aria-label="Options for ${esc(X(q.ex).name)}">⋯</button></div>`).join('')}
      <button class="btn" data-act="add">Add an exercise</button><div class="row"><button class="btn grow" data-act="finish">Finish</button><button class="btn danger" data-act="discard">Discard</button></div></div>`;
  }
  function logSet() {
    const s = db.active, e = s.entries[cur], i = G.nextSet(e), v = e.sets[i], x = X(e.ex); if (!v) return;
    if (x.unit === 'kg' && v.kg == null) return typeValue('kg');
    if (x.unit === 'bw' && v.kg == null) G.setValue(e, i, 'kg', 0);
    v.done = Date.now(); s.rest = { from: Date.now(), secs: e.rest }; beeped = false; unlockSound();
    if (G.nextSet(e) < 0) { const n = G.nextEntry(s, cur); if (n >= 0) cur = n; else s.rest = null; }
    save(); render();
  }
  function typeValue(key) {
    const e = db.active.entries[cur], i = editing != null ? editing : G.nextSet(e), v = e.sets[i]; if (!v) return;
    dlg(`<form id="f"><label>${key === 'kg' ? 'Weight in kg' : key === 'secs' ? 'Seconds' : 'Reps'}<input name="v" inputmode="decimal" autocomplete="off" value="${v[key] ?? ''}"></label><button class="btn go">Set</button></form>`); const inp = $('#f').elements.v; inp.focus(); inp.select();
    $('#f').onsubmit = ev => { ev.preventDefault(); const n = parseFloat(inp.value.replace(',', '.')), max = key === 'kg' ? 1000 : key === 'secs' ? 7200 : 200, min = key === 'kg' && X(e.ex).unit === 'bw' ? -200 : 0; if (!Number.isFinite(n) || n < min || n > max) return toast('Enter a number from ' + min + ' to ' + max + '.'); G.setValue(e, i, key, key === 'kg' ? n : Math.round(n)); save(); close(); render(); };
  }
  function pick(title, done) {
    const own = Object.keys((db.plan && db.plan.exercises) || {}), all = [...new Set([...own, ...Object.keys(G.LIB)])].map(X).sort((a, b) => a.name.localeCompare(b.name));
    dlg(`<div class="stack"><h3>${title}</h3><input id="q" placeholder="Search" aria-label="Search exercises"><div class="stack" id="found"></div><button class="btn" id="x">Cancel</button></div>`); $('#x').onclick = close;
    const show = () => { const q = $('#q').value.toLowerCase(); $('#found').innerHTML = all.filter(a => a.name.toLowerCase().includes(q)).slice(0, 40).map(a => `<button class="btn" style="text-align:left" data-pick="${esc(a.id)}">${esc(a.name)}</button>`).join('') || '<p class="note">Not in the list. Ask Bolek to add it to the plan.</p>'; };
    show(); $('#q').oninput = show; $('#found').onclick = ev => { const b = ev.target.closest('[data-pick]'); if (b) { close(); done(b.dataset.pick); } };
  }
  const freshSets = ex => { const l = G.lastSets(db.sessions, ex); return Array.from({ length: l ? l.sets.length : 3 }, (_, i) => l ? { reps: l.sets[i].reps, secs: l.sets[i].secs } : { reps: 8 }); };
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
    const s = db.active, n = G.doneSets(s).length; if (!n) return toast('Log at least one set first, or discard the workout.');
    dlg(`<form id="f"><h3>Finish: ${n} sets</h3><label>How hard was the whole session? (1-10)<select name="effort">${Array.from({ length: 10 }, (_, i) => `<option ${i === 6 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label><label>Notes (your coach or AI reads these)<textarea name="note" placeholder="Anything that hurt, felt easy or needs changing"></textarea></label><button class="btn go">Save workout</button><button type="button" class="btn" id="x">Keep training</button></form>`);
    $('#x').onclick = close; $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements; s.effort = +f.effort.value; s.note = f.note.value.trim(); s.end = Date.now(); delete s.rest; db.sessions.push(s); db.active = null; if (wake) wake.release().catch(() => {}); save(); close(); view = 'history'; render(); toast('Workout saved.'); };
  }
  function checkin() {
    const c = db.checkins[today()] || {}, sore = c.sore || {}, o = (a, v) => a.map(([k, t]) => `<option value="${k}" ${String(v ?? '') === k ? 'selected' : ''}>${t}</option>`).join('');
    const five = [['', '–'], ['1', '1 bad'], ['2', '2'], ['3', '3 OK'], ['4', '4'], ['5', '5 great']];
    dlg(`<form id="f"><h3>Morning check-in</h3><p class="note">Fill in what you know.</p><div class="two"><label>Sleep, hours<input name="sleepH" inputmode="decimal" value="${c.sleepH ?? ''}"></label><label>Sleep quality<select name="sleepQ">${o(five, c.sleepQ)}</select></label><label>Energy<select name="energy">${o(five, c.energy)}</select></label><label>Resting heart rate<input name="rhr" inputmode="numeric" value="${c.rhr ?? ''}"></label><label>HRV, ms<input name="hrv" inputmode="numeric" value="${c.hrv ?? ''}"></label><label>Bodyweight, kg<input name="bw" inputmode="decimal" value="${c.bw ?? ''}"></label></div><h3>Soreness</h3><p class="note">Leave at None if a muscle feels fine. This tunes how fast the app thinks you recover.</p><div class="two">${Object.entries(G.MUSCLES).map(([m, [n]]) => `<label>${n}<select name="s-${m}">${o([['0', 'None'], ['1', 'A little'], ['2', 'Sore'], ['3', 'Very sore']], sore[m] ?? 0)}</select></label>`).join('')}</div><button class="btn go">Save</button><button type="button" class="btn" id="x">Cancel</button></form>`);
    $('#x').onclick = close; $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements, n = { ...c, at: Date.now(), sore: {} }, typed = new Set(c.typed || []);
      for (const [k, a, b] of [['sleepH', 0, 24], ['sleepQ', 1, 5], ['energy', 1, 5], ['rhr', 25, 150], ['hrv', 3, 300], ['bw', 30, 300]]) { const t = f[k].value.trim(); if (!t) { delete n[k]; typed.delete(k); continue; } const v = parseFloat(t.replace(',', '.')); if (!(v >= a && v <= b)) return toast(`Check this value: ${t}. It should be ${a}-${b}.`); if (v !== c[k]) typed.add(k); n[k] = v; }
      for (const m in G.MUSCLES) { const v = +f['s-' + m].value; if (v) n.sore[m] = v; } n.typed = [...typed]; db.checkins[today()] = n; save(); close(); render(); };
  }
  function activity() {
    dlg(`<form id="f"><h3>Log an activity</h3><label>What<select name="kind">${Object.entries(G.ACTIVITIES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label><div class="two"><label>Minutes<input name="min" inputmode="numeric" value="90"></label><label>Effort (1-10)<input name="effort" inputmode="numeric" value="6"></label></div><label>Finished at<input name="at" type="datetime-local"></label><button class="btn go">Save</button><button type="button" class="btn" id="x">Cancel</button></form>`);
    const now = new Date(); $('#f').elements.at.value = G.dayKey(now) + 'T' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'); $('#x').onclick = close;
    $('#f').onsubmit = ev => { ev.preventDefault(); const f = ev.target.elements, min = +f.min.value, effort = +f.effort.value, at = new Date(f.at.value).getTime(); if (!(min >= 1 && min <= 600) || !(effort >= 1 && effort <= 10) || !(at <= Date.now() + 60e3)) return toast('Check the minutes (1-600), effort (1-10) and time.'); db.activities.push({ id: G.uid(), kind: f.kind.value, min, effort, at }); save(); close(); render(); toast('Saved.'); };
  }

  /* ---- other screens ---- */
  function recovery() {
    const rec = Object.values(G.recovery(db)).sort((a, b) => a.pct - b.pct), r = G.readiness(db.checkins, today()), l = G.trainingLoad(db);
    return `<div class="stack"><button class="card" data-act="checkin"><b>${r && r.score != null ? 'Readiness ' + r.score : 'Morning check-in'}</b><span class="note">${r ? [...r.parts.map(p => esc(p[0]) + ' ' + p[1]), ...r.waiting.map(w => 'Learning your normal: ' + esc(w))].join(' · ') : 'Add sleep, energy and soreness.'}</span></button>
      <div class="card"><b>Training load, last 7 days: ${l.week}</b><span class="note">${l.usual == null ? 'Your usual week appears after 4 weeks of logging.' : 'Your usual week: ' + l.usual} Load is minutes × effort.</span></div>
      <h2>Muscles</h2>${rec.map(m => `<div><div class="between"><span>${esc(m.name)}</span><span class="note">${m.trained || m.pct < 100 ? `about ${m.pct}%${m.hoursTo90 ? ' · 90% in ' + (m.hoursTo90 < 36 ? m.hoursTo90 + ' h' : Math.round(m.hoursTo90 / 24) + ' days') : ''}` : 'no recent training'}</span></div><div class="bar"><i class="${tone(m.pct)}" style="width:${m.pct}%"></i></div></div>`).join('')}
      <p class="note">These are estimates from your sets, effort and soreness, not measurements. They become more personal as you report soreness. Trust pain over the numbers.</p></div>`;
  }
  function history() {
    const xs = [...db.sessions].sort((a, b) => b.start - a.start), best = G.bests(db, Date.now() - 90 * G.DAY), gs = G.goals(db);
    return `<div class="stack">${gs.length ? `<div class="card"><h3>Goals</h3>${gs.map(g => `<div><div class="between"><span>${esc(X(g.ex).name)}</span><span class="note">${g.target ? (g.best ? Math.round(g.best) + ' of ' : 'goal ') + Math.round(g.target) + ' kg' : g.xbw + '× bodyweight: add your weight in the check-in'}</span></div><div class="bar"><i style="width:${g.pct || 0}%"></i></div></div>`).join('')}</div>` : ''}${Object.keys(best).length ? `<div class="card"><h3>Estimated 1-rep max, best in 90 days</h3>${Object.entries(best).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="between"><span>${esc(X(k).name)}</span><b>${Math.round(v)} kg</b></div>`).join('')}</div>` : ''}
      ${xs.map(s => `<details class="card"><summary><b>${esc(s.name)}</b> <span class="note">${date(s.start)} · ${Math.max(1, Math.round((s.end - s.start) / 60e3))} min · ${G.doneSets(s).length} sets</span></summary>${G.actualOrder(s).map(o => `<div><b>${esc(X(o.ex).name)}</b><br><span class="note">${s.entries.filter(e => e.ex === o.ex && e.planned === o.planned).flatMap(e => e.sets.filter(q => q.done)).map(q => esc(setText(q, X(o.ex)))).join(' · ')}</span></div>`).join('')}${s.note ? `<p class="note wrap">${esc(s.note)}</p>` : ''}<button class="btn danger" data-del="${esc(s.id)}">Delete</button></details>`).join('') || '<p class="note">Finished workouts appear here.</p>'}</div>`;
  }
  function plan() {
    const p = db.plan; return `<div class="stack"><div class="card"><h3>${p ? esc(p.name) : 'No plan yet'}</h3>${p ? `<p class="note">${p.workouts.map(w => esc(w.name)).join(' · ')}</p>` : ''}<button class="btn ${p ? '' : 'go'}" data-act="import">Import a file</button></div>
      <div class="card"><h3>Share with your AI</h3><p class="note">Sends your workouts, check-ins and recovery as one file. Your AI can read it and send back a changed plan. It includes health data, so choose where it goes.</p><button class="btn go" data-act="share">Share log</button><button class="btn" data-act="save">Save a backup file</button></div>
      ${db.coach.length ? `<h2>Coach notes</h2>${db.coach.slice(0, 20).map(c => `<div class="card"><span class="note">${date(c.at)} · ${esc(c.by)}</span><p class="wrap">${esc(c.text)}</p></div>`).join('')}` : ''}<p class="note">Data is stored only on this device. Clearing Chrome's site data deletes it, so save a backup now and then.</p></div>`;
  }
  function importFile() {
    dlg(`<form id="f"><h3>Import</h3><label>Choose the file<input type="file" id="file"></label><label>or paste its text<textarea name="v" id="paste"></textarea></label><button class="btn go">Check it</button><button type="button" class="btn" id="x">Cancel</button></form>`); $('#x').onclick = close;
    $('#f').onsubmit = async ev => { ev.preventDefault(); const f = $('#file').files[0], text = f ? await f.text() : $('#paste').value; if (!text.trim()) return toast('Choose a file or paste the text first.'); const r = G.readFile(text); if (r.error) return toast(r.error);
      const about = r.kind === 'plan' ? `${esc(r.file.name)}: ${r.file.workouts.map(w => esc(w.name) + ' (' + w.exercises.length + ' exercises)').join(', ')}. ${db.plan ? 'It replaces your current plan.' : ''} Your logged workouts stay.` : r.kind === 'backup' ? `${r.file.sessions.length} workouts. Only missing ones are added.` : `${r.file.days.length} days of sleep and heart data. Values you typed stay.`;
      dlg(`<div class="stack"><h3>Import this?</h3><p>${about}</p>${r.file.note ? `<p class="note wrap">${esc(r.file.note)}</p>` : ''}<button class="btn go" id="ok">Import</button><button class="btn" id="x">Cancel</button></div>`); $('#x').onclick = close; $('#ok').onclick = () => { db = G.applyFile(db, r); save(); close(); view = r.kind === 'plan' ? 'train' : view; render(); toast('Imported.'); }; };
  }
  async function share(direct) {
    const text = JSON.stringify(G.exportFile(db), null, 1), name = `gym-${today()}.txt`, file = new File([text], name, { type: 'text/plain' });
    if (!direct && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Gym log' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); toast('Saved as ' + name + '.');
  }

  function render() {
    const live = !!db.active; $('#h').textContent = view === 'train' ? (live ? db.active.name : 'Train') : { recovery: 'Recovery', history: 'History', plan: 'Plan & AI' }[view];
    $('#main').innerHTML = view === 'train' ? (live ? training() : home()) : view === 'recovery' ? recovery() : view === 'history' ? history() : plan();
    document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === view)); tick(); awake();
  }
  function tick() {
    const s = db.active; $('#status').textContent = s ? mmss((Date.now() - s.start) / 1000) : ''; if (!s || !s.rest) return;
    const left = Math.ceil((s.rest.from + s.rest.secs * 1000 - Date.now()) / 1000), t = $('#timer'); if (t) { t.textContent = left >= 0 ? mmss(left) : '+' + mmss(-left); t.classList.toggle('over', left <= 0); }
    if (left <= 0 && !beeped) { beeped = true; if (left > -5) beep(); }
  }
  const acts = { checkin, activity, import: importFile, share: () => share(false), save: () => share(true), add: addExercise, finish, done: logSet, edited: () => { editing = null; save(); render(); },
    undo: () => { db.active.entries[cur].sets[editing].done = null; editing = null; save(); render(); }, next: () => { const n = G.nextEntry(db.active, cur); if (n >= 0) cur = n; render(); },
    moreset: () => { const e = db.active.entries[cur], l = e.sets.at(-1) || { reps: 8, kg: null, secs: null }; e.sets.push({ plan: { reps: null, kg: null, rpe: null, secs: null }, reps: l.reps, kg: l.kg, secs: l.secs, rpe: null, done: null }); e.skipped = false; save(); render(); },
    discard: () => { if (confirm('Discard this workout? Its sets are deleted.')) { db.active = null; save(); render(); } } };
  $('#main').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, s = db.active, e = s && s.entries[cur], i = e && (editing != null ? editing : G.nextSet(e));
    if (d.act) return acts[d.act]();
    if (d.start != null) { const w = d.start && db.plan.workouts.find(q => q.id === d.start); db.active = G.startSession(w || { id: 'empty', name: 'Workout', exercises: [] }, db.sessions); cur = 0; editing = null; unlockSound(); save(); render(); if (!w) addExercise(); navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); return; }
    if (d.step) { const [k, by] = d.step.split(':'), v = e.sets[i], min = k === 'kg' && X(e.ex).unit === 'bw' ? -200 : 0; G.setValue(e, i, k, Math.max(min, +(((v[k] || 0) + +by).toFixed(2)))); save(); return render(); }
    if (d.type) return typeValue(d.type); if (d.rpe) { const v = e.sets[i]; v.rpe = v.rpe === +d.rpe ? null : +d.rpe; save(); return render(); }
    if (d.rest) { if (d.rest === 'end') s.rest = null; else { s.rest.secs = Math.max(0, s.rest.secs + +d.rest); beeped = false; } save(); return render(); }
    if (d.set) { editing = +d.set; return render(); } if (d.go) { cur = +d.go; editing = null; render(); return $('#main').scrollTo && $('#main').scrollTo(0, 0); } if (d.menu) return menu(+d.menu);
    if (d.del && confirm('Delete this workout?')) { db.sessions = db.sessions.filter(q => q.id !== d.del); save(); render(); }
  });
  $('nav').addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) { view = b.dataset.v; editing = null; render(); $('#main').scrollTo && $('#main').scrollTo(0, 0); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); tick(); } });
  if (db.active) cur = Math.max(0, G.nextEntry(db.active, 0));
  setInterval(tick, 500); render(); if (broken) toast('Saved data could not be read. Nothing was deleted. Tell Bolek.');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
