/* Gym logic without any screen code: exercises, plans, sessions, recovery, readiness.
   The recovery and readiness numbers are simple rules with assumed constants, not a trained model. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Gym = m; })(typeof self !== 'undefined' ? self : this, function () {
  const HOUR = 3600e3, DAY = 24 * HOUR;
  // Hours for fatigue to fall to about a third. Assumed starting values; soreness reports adjust them.
  const MUSCLES = { chest: ['Chest', 36], frontdelt: ['Front shoulders', 30], sidedelt: ['Side shoulders', 24], reardelt: ['Rear shoulders and cuff', 24], triceps: ['Triceps', 28], biceps: ['Biceps', 28], forearms: ['Forearms', 24], lats: ['Lats', 36], upperback: ['Upper back', 32], lowerback: ['Lower back', 48], abs: ['Abs', 24], glutes: ['Glutes', 42], quads: ['Quads', 42], hamstrings: ['Hamstrings', 46], calves: ['Calves', 26] };
  // name, main muscles, assisting muscles, unit (kg, bw = added weight, body = no weight), weight step
  const X = {
    'high-bar-squat': ['High-bar squat', 'quads glutes', 'hamstrings lowerback', 'kg', 2.5], 'bench-press': ['Bench press', 'chest', 'frontdelt triceps', 'kg', 2.5],
    'db-bench': ['Dumbbell bench press', 'chest', 'frontdelt triceps', 'kg', 2], 'deadlift': ['Conventional deadlift', 'glutes hamstrings lowerback', 'quads upperback forearms', 'kg', 2.5],
    'romanian-deadlift': ['Romanian deadlift', 'hamstrings glutes', 'lowerback forearms', 'kg', 2.5], 'power-clean': ['Power clean', 'glutes', 'quads hamstrings upperback', 'kg', 2.5],
    'pull-up': ['Weighted pull-up', 'lats', 'biceps upperback forearms', 'bw', 1.25], 'dip': ['Weighted dip', 'chest triceps', 'frontdelt', 'bw', 1.25], 'overhead-press': ['Overhead press', 'frontdelt', 'triceps sidedelt', 'kg', 1.25],
    'meadows-row': ['Meadows row', 'lats upperback', 'biceps reardelt', 'kg', 1.25], 'lateral-raise': ['Lateral raise', 'sidedelt', '', 'kg', 1], 'bulgarian-split-squat': ['Bulgarian split squat', 'quads glutes', 'hamstrings', 'kg', 2],
    'leg-curl': ['Leg curl', 'hamstrings', 'calves', 'kg', 2.5], 'leg-press-calf-raise': ['Leg-press calf raise', 'calves', '', 'kg', 5], 'cable-external-rotation': ['90/90 cable external rotation', 'reardelt', '', 'kg', 1.25],
    'weighted-sit-up': ['Weighted sit-up', 'abs', '', 'bw', 1.25], 'cable-spike-rotation': ['Cable spike rotation', 'abs', 'frontdelt lats', 'kg', 1.25], 'barbell-pass-through': ['Barbell pass-through', 'reardelt', 'frontdelt upperback', 'kg', 2.5],
    'drop-jump': ['Drop jump', 'calves', 'quads glutes', 'body', 1], 'front-lever': ['Front lever progression', 'lats', 'abs upperback', 'body', 1], 'planche': ['Planche progression', 'frontdelt', 'chest triceps abs', 'body', 1],
    'single-arm-rollout': ['Single-arm rollout', 'abs', 'lats', 'body', 1], 'back-squat': ['Back squat', 'quads glutes', 'lowerback', 'kg', 2.5], 'leg-press': ['Leg press', 'quads glutes', '', 'kg', 5], 'lat-pulldown': ['Lat pulldown', 'lats', 'biceps', 'kg', 2.5], 'cable-row': ['Cable row', 'upperback lats', 'biceps', 'kg', 2.5], 'biceps-curl': ['Biceps curl', 'biceps', 'forearms', 'kg', 1], 'triceps-extension': ['Triceps extension', 'triceps', '', 'kg', 1.25], 'push-up': ['Push-up', 'chest', 'triceps frontdelt', 'body', 1], 'plank': ['Plank', 'abs', '', 'body', 1]
  };
  const words = s => s ? s.split(' ') : [];
  const LIB = Object.fromEntries(Object.entries(X).map(([id, [name, main, assist, unit, step]]) => [id, { id, name, main: words(main), assist: words(assist), unit, step }]));
  // Hard-set equivalents per hour at full effort. Rough assumptions.
  const ACTIVITIES = { volleyball: ['Volleyball', { quads: 2, calves: 2.5, glutes: 1.5, hamstrings: 1, frontdelt: 1.5, reardelt: 1.5, abs: 1 }], intervals: ['Bike or rower intervals', { quads: 4, glutes: 2, calves: 1, hamstrings: 1 }], run: ['Run', { calves: 3, quads: 2, hamstrings: 2, glutes: 1.5 }], climbing: ['Climbing', { forearms: 4, lats: 2.5, biceps: 2, upperback: 1.5 }], other: ['Other', {}] };
  const num = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), clone = v => JSON.parse(JSON.stringify(v));
  const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function info(ex, plan) {
    const own = plan && plan.exercises && plan.exercises[ex], lib = LIB[ex];
    return own || lib ? { id: ex, name: ex, main: [], assist: [], unit: 'kg', step: 2.5, ...lib, ...own } : { id: ex, name: ex.replace(/-/g, ' '), main: [], assist: [], unit: 'kg', step: 2.5 };
  }

  /* ---- plans ---- */
  function checkPlan(p) {
    const bad = [], say = (c, m) => { if (!c) bad.push(m); }, range = (v, a, b) => v == null || (num(v) && v >= a && v <= b);
    if (!p || typeof p !== 'object' || p.schema !== 'gym-plan/1') return ['This is not a workout plan (schema must be "gym-plan/1").'];
    say(typeof p.name === 'string' && p.name, 'The plan needs a name.');
    if (p.exercises != null) { if (typeof p.exercises !== 'object' || Array.isArray(p.exercises)) return bad.concat('"exercises" must be an object.');
      for (const [id, e] of Object.entries(p.exercises)) { say(e && typeof e.name === 'string', `Exercise ${id} needs a name.`); if (!e) continue; for (const k of ['main', 'assist']) say(e[k] == null || (Array.isArray(e[k]) && e[k].every(m => MUSCLES[m])), `Exercise ${id}: unknown muscle in "${k}".`); say(e.unit == null || ['kg', 'bw', 'body'].includes(e.unit), `Exercise ${id}: unit must be kg, bw or body.`); say(e.step == null || (num(e.step) && e.step > 0), `Exercise ${id}: step must be above 0.`); } }
    if (p.goals != null) { if (!Array.isArray(p.goals)) return bad.concat('"goals" must be a list.'); for (const g of p.goals) say(g && (LIB[g.ex] || (p.exercises && p.exercises[g.ex])) && ((num(g.kg) && g.kg > 0 && g.kg <= 1000) || (num(g.xbw) && g.xbw > 0 && g.xbw <= 10)), 'Each goal needs a known "ex" and "kg" or "xbw".'); }
    if (!Array.isArray(p.workouts) || !p.workouts.length) return bad.concat('The plan has no workouts.');
    const ids = new Set();
    p.workouts.forEach((w, i) => {
      const at = `Workout ${i + 1}`; if (!w || typeof w.id !== 'string' || typeof w.name !== 'string' || !Array.isArray(w.exercises)) return bad.push(`${at} needs id, name and exercises.`);
      say(!ids.has(w.id), `${at}: the id "${w.id}" is used twice.`); ids.add(w.id);
      w.exercises.forEach((e, j) => {
        const a2 = `${w.name}, exercise ${j + 1}`; if (!e || typeof e.ex !== 'string' || !Array.isArray(e.sets) || !e.sets.length) return bad.push(`${a2} needs "ex" and at least one set.`);
        say(LIB[e.ex] || (p.exercises && p.exercises[e.ex]), `${a2}: "${e.ex}" is unknown. Define it under "exercises".`); say(range(e.rest, 0, 1800), `${a2}: rest must be 0-1800 seconds.`);
        e.sets.forEach(s => say(s && range(s.reps, 0, 200) && range(s.kg, 0, 1000) && range(s.rpe, 1, 10) && range(s.secs, 0, 7200) && (s.reps != null || s.secs != null), `${a2}: every set needs reps or secs, within normal limits.`));
      });
    });
    return [...new Set(bad)];
  }

  /* ---- sessions ---- */
  const lastSets = (sessions, ex, before = Infinity) => { let best = null; for (const s of sessions) if (s.end && s.start < before && (!best || s.start > best.start)) { const sets = s.entries.filter(e => e.ex === ex).flatMap(e => e.sets.filter(x => x.done)); if (sets.length) best = { start: s.start, sets }; } return best; };
  function makeEntry(e, sessions, planned, now) {
    const last = lastSets(sessions, e.ex, now);
    return { id: uid(), ex: e.ex, planned, rest: e.rest ?? 120, note: e.note || '', skipped: false,
      sets: e.sets.map((s, i) => { const l = last && (last.sets[i] || last.sets.at(-1)); return { plan: { reps: s.reps ?? null, kg: s.kg ?? null, rpe: s.rpe ?? null, secs: s.secs ?? null }, reps: s.reps ?? null, secs: s.secs ?? null, kg: s.kg ?? (l ? l.kg : null), rpe: null, done: null }; }) };
  }
  const startSession = (w, sessions, now = Date.now()) => ({ id: uid(), workout: w.id, name: w.name, start: now, end: null, effort: null, note: '', entries: w.exercises.map((e, i) => makeEntry(e, sessions, i, now)) });
  // A changed weight carries over to later sets that still had the same weight.
  function setValue(entry, i, key, value) { const old = entry.sets[i][key]; entry.sets[i][key] = value; if (key === 'kg') for (const s of entry.sets.slice(i + 1)) if (!s.done && s.kg === old) s.kg = value; }
  const nextSet = e => e.skipped ? -1 : e.sets.findIndex(s => !s.done);
  function nextEntry(session, from) { const n = session.entries.length; for (let k = 0; k < n; k++) { const i = (from + k) % n; if (nextSet(session.entries[i]) >= 0) return i; } return -1; }
  const doneSets = s => s.entries.flatMap(e => e.sets.filter(x => x.done).map(x => ({ ...x, ex: e.ex })));
  // Order in which exercises were really done, next to their planned position.
  const actualOrder = s => s.entries.filter(e => e.sets.some(x => x.done)).map(e => ({ ex: e.ex, planned: e.planned, first: Math.min(...e.sets.filter(x => x.done).map(x => x.done)) })).sort((a, b) => a.first - b.first);
  // Percent of a 1-rep max by reps plus reps left in reserve (common powerlifting RPE chart), in steps of half a rep.
  const RPE_CHART = [1, .978, .955, .939, .922, .907, .892, .878, .863, .85, .837, .824, .811, .799, .786, .774, .762, .751, .739, .723, .707, .694, .68];
  function e1rm(s) { if (!num(s.kg) || s.kg <= 0 || !num(s.reps) || s.reps < 1) return null; const pct = RPE_CHART[Math.round((s.reps + (num(s.rpe) ? clamp(10 - s.rpe, 0, 4) : 0) - 1) * 2)]; return pct ? s.kg / pct : null; }
  const bodyweight = db => { const d = Object.keys(db.checkins).filter(k => num(db.checkins[k].bw)).sort().at(-1); return d ? db.checkins[d].bw : null; };
  // Best estimate per kg lift since a time, and progress towards the plan's goals.
  function bests(db, since = 0) { const out = {}; for (const s of db.sessions) if (s.start >= since) for (const q of doneSets(s)) { if (info(q.ex, db.plan).unit !== 'kg') continue; const v = e1rm(q); if (v && v > (out[q.ex] || 0)) out[q.ex] = v; } return out; }
  function goals(db, now = Date.now()) { const b = bests(db, now - 90 * DAY), bw = bodyweight(db); return ((db.plan && db.plan.goals) || []).map(g => { const target = g.kg != null ? g.kg : bw ? g.xbw * bw : null, best = b[g.ex] || null; return { ex: g.ex, xbw: g.xbw ?? null, target, best, pct: target && best ? Math.min(100, Math.round(100 * best / target)) : null }; }); }

  /* ---- recovery per muscle ---- */
  const SORE = [0, 0.8, 2, 4], effortOf = rpe => clamp(((num(rpe) ? rpe : 7.5) - 4) / 6, 0.2, 1);
  function loadOf(session, plan) { const out = []; for (const s of doneSets(session)) { const x = info(s.ex, plan), f = effortOf(s.rpe); for (const m of x.main) out.push({ t: s.done, m, f }); for (const m of x.assist) out.push({ t: s.done, m, f: f / 2 }); } return out; }
  function recovery(db, now = Date.now()) {
    const ev = db.sessions.flatMap(s => loadOf(s, db.plan));
    for (const a of db.activities || []) for (const [m, w] of Object.entries((ACTIVITIES[a.kind] || ACTIVITIES.other)[1])) ev.push({ t: a.at, m, f: w * a.min / 60 * a.effort / 10 });
    for (const c of Object.values(db.checkins || {})) if (c.sore) for (const m in MUSCLES) ev.push({ t: c.at, m, sore: c.sore[m] || 0 });
    ev.sort((a, b) => a.t - b.t);
    const out = {};
    for (const m in MUSCLES) {
      let F = 0, t = null, k = 1, trained = null, reports = 0; const tau = () => MUSCLES[m][1] * k * HOUR;
      for (const e of ev) { if (e.m !== m || e.t > now) continue; if (t != null) F *= Math.exp(-(e.t - t) / tau()); t = e.t;
        if (e.sore == null) { F += e.f; trained = e.t; continue; }
        const target = SORE[clamp(e.sore, 0, 3)], since = trained == null ? Infinity : e.t - trained;
        if (since > 12 * HOUR && since < 96 * HOUR) { reports++; if (target > F + 0.5) k = Math.min(1.8, k * 1.08); else if (target < F - 0.5) k = Math.max(0.6, k * 0.95); }
        F = (F + target) / 2; }
      if (t != null) F *= Math.exp(-(now - t) / tau());
      const pct = Math.round(100 * Math.exp(-F / 4)), left = F > 0.42 ? tau() * Math.log(F / 0.42) : 0;   // 0.42 is about 90%
      out[m] = { name: MUSCLES[m][0], pct, trained, hoursTo90: Math.round(left / HOUR), speed: +k.toFixed(2), reports };
    }
    return out;
  }
  const workoutReady = (w, rec, plan) => { const ms = [...new Set(w.exercises.flatMap(e => info(e.ex, plan).main))].filter(m => rec[m]).sort((a, b) => rec[a].pct - rec[b].pct); return ms.length ? { muscle: rec[ms[0]].name, pct: rec[ms[0]].pct } : null; };

  /* ---- readiness and training load ---- */
  function readiness(checkins, day) {
    const c = checkins[day]; if (!c) return null;
    const past = Object.entries(checkins).filter(([d]) => d < day && Date.parse(day) - Date.parse(d) <= 28 * DAY).map(([, v]) => v), parts = [], waiting = [];
    const versus = (key, label, sign, weight, f = x => x) => { if (!num(c[key]) || c[key] <= 0) return; const xs = past.map(p => p[key]).filter(v => num(v) && v > 0).map(f); if (xs.length < 7) return waiting.push(`${label} (${xs.length} of 7 days)`);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.max(Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length), Math.abs(mean) * 0.02); parts.push([label, clamp(70 + sign * 20 * (f(c[key]) - mean) / sd, 0, 100), weight]); };
    if (num(c.sleepH)) parts.push(['Sleep length', clamp(c.sleepH / 8, 0, 1) * 100, 3]); if (num(c.sleepQ)) parts.push(['Sleep quality', c.sleepQ * 20, 1.5]); if (num(c.energy)) parts.push(['Energy', c.energy * 20, 2.5]);
    versus('rhr', 'Resting heart rate', -1, 1.5); versus('hrv', 'HRV', 1, 1.5, Math.log);
    const W = parts.reduce((a, p) => a + p[2], 0); return { score: W ? Math.round(parts.reduce((a, p) => a + p[1] * p[2], 0) / W) : null, parts: parts.map(([n, v]) => [n, Math.round(v)]), waiting };
  }
  // Session load = minutes x effort (1-10).
  function trainingLoad(db, now = Date.now()) {
    const xs = [...db.sessions.filter(s => s.end && num(s.effort)).map(s => [s.start, clamp((s.end - s.start) / 60e3, 1, 300) * s.effort]), ...(db.activities || []).map(a => [a.at, a.min * a.effort])].filter(([t]) => t <= now);
    const sum = (a, b) => xs.filter(([t]) => now - t >= a * DAY && now - t < b * DAY).reduce((s, x) => s + x[1], 0), oldest = xs.length ? (now - Math.min(...xs.map(x => x[0]))) / DAY : 0;
    return { week: Math.round(sum(0, 7)), usual: oldest >= 28 ? Math.round(sum(7, 35) / Math.min(4, (oldest - 7) / 7)) : null };
  }

  /* ---- files shared with an AI ---- */
  const emptyDb = () => ({ v: 1, plan: null, sessions: [], activities: [], checkins: {}, active: null, coach: [] });
  function exportFile(db, now = Date.now()) {
    return { schema: 'gym-backup/1', exported: new Date(now).toISOString(), about: 'Workout log. To change the plan, send back a gym-plan/1 file. Rules: gym/README.md. Recovery and readiness are rule-based estimates.', plan: db.plan, sessions: db.sessions, activities: db.activities, checkins: db.checkins, coach: db.coach,
      summary: { recovery: recovery(db, now), readiness: readiness(db.checkins, dayKey(now)), load: trainingLoad(db, now), goals: goals(db, now) } };
  }
  function readFile(text) {
    let f; try { f = JSON.parse(String(text).replace(/^\uFEFF/, '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); } catch { return { error: 'This is not valid JSON.' }; }
    if (f && f.schema === 'gym-plan/1') { const bad = checkPlan(f); return bad.length ? { error: bad.slice(0, 5).join(' ') } : { kind: 'plan', file: f }; }
    if (f && f.schema === 'gym-backup/1') { const ok = Array.isArray(f.sessions) && f.sessions.every(s => s && typeof s.id === 'string' && num(s.start) && num(s.end) && Array.isArray(s.entries) && s.entries.every(e => e && typeof e.ex === 'string' && Array.isArray(e.sets) && e.sets.every(x => x && typeof x === 'object')));
      const acts = f.activities == null || (Array.isArray(f.activities) && f.activities.every(a => a && a.id && num(a.at) && num(a.min) && num(a.effort)));
      return ok && acts && !(f.plan && checkPlan(f.plan).length) ? { kind: 'backup', file: f } : { error: 'This backup is damaged.' }; }
    if (f && f.schema === 'gym-signals/1') return Array.isArray(f.days) && f.days.length && f.days.every(d => d && /^\d{4}-\d\d-\d\d$/.test(d.date)) ? { kind: 'signals', file: f } : { error: 'The signals file needs "days" with dates.' };
    return { error: 'Unknown file. Expected a plan, a backup or a signals file.' };
  }
  function applyFile(db, r, now = Date.now()) {
    const d = clone(db), f = r.file, note = x => { if (typeof x === 'string' && x.trim()) d.coach.unshift({ at: now, by: String(f.by || 'AI').slice(0, 40), text: x.slice(0, 4000) }); };
    if (r.kind === 'plan') { d.plan = clone(f); note(f.note); }
    if (r.kind === 'signals') for (const s of f.days) { const c = d.checkins[s.date] || { at: Date.parse(s.date + 'T08:00:00') }; for (const k of ['sleepH', 'rhr', 'hrv', 'stress', 'bodyBattery', 'bw']) if (num(s[k]) && !(c.typed || []).includes(k)) c[k] = s[k]; d.checkins[s.date] = c; }
    if (r.kind === 'backup') { const join = (a, b) => [...a, ...(b || []).filter(x => !a.some(y => y.id === x.id))]; d.sessions = join(d.sessions, f.sessions); d.activities = join(d.activities, f.activities); d.checkins = { ...(f.checkins || {}), ...d.checkins }; d.plan = d.plan || f.plan || null; for (const c of f.coach || []) if (!d.coach.some(x => x.at === c.at && x.text === c.text)) d.coach.push(c); }
    return d;
  }
  return { HOUR, DAY, MUSCLES, LIB, ACTIVITIES, info, slug, uid, dayKey, checkPlan, lastSets, makeEntry, startSession, setValue, nextSet, nextEntry, doneSets, actualOrder, e1rm, bests, goals, bodyweight, recovery, workoutReady, readiness, trainingLoad, emptyDb, exportFile, readFile, applyFile };
});
