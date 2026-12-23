/* Gym logic without any screen code: exercises, plans, sessions, recovery, readiness.
   The recovery and readiness numbers are simple rules with assumed constants, not a trained model. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Gym = m; })(typeof self !== 'undefined' ? self : this, function () {
  const HOUR = 3600e3, DAY = 24 * HOUR;
  // Hours for fatigue to fall to about a third. Set so that five hard sets are 90% recovered after about 2 days (upper body) or 3 (lower body).
  // The split between single muscles is a guess; soreness reports adjust it. Sources and reasons: docs/MODEL.md.
  const MUSCLES = { chest: ['Chest', 24], frontdelt: ['Front shoulders', 24], sidedelt: ['Side shoulders', 20], reardelt: ['Rear shoulders and cuff', 20], triceps: ['Triceps', 24], biceps: ['Biceps', 24], forearms: ['Forearms', 20], lats: ['Lats', 24], upperback: ['Upper back', 24], lowerback: ['Lower back', 36], abs: ['Abs', 20], glutes: ['Glutes', 34], quads: ['Quads', 34], hamstrings: ['Hamstrings', 34], calves: ['Calves', 24] };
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
    'low-bar-squat': ['Low-bar squat', 'quads glutes', 'hamstrings lowerback', 'kg', 2.5], 'front-squat': ['Front squat', 'quads', 'glutes upperback', 'kg', 2.5], 'sumo-deadlift': ['Sumo deadlift', 'glutes quads', 'hamstrings lowerback upperback forearms', 'kg', 2.5], 'paused-bench-press': ['Paused bench press', 'chest', 'frontdelt triceps', 'kg', 2.5],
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
    say(p.goalBodyweight == null || (num(p.goalBodyweight) && p.goalBodyweight >= 30 && p.goalBodyweight <= 300), '"goalBodyweight" must be 30-300 kg.');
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
  const lastSets = (sessions, ex, before = Infinity) => { let best = null; for (const s of sessions) if (s.end && s.start < before && (!best || s.start > best.start)) { const sets = s.entries.filter(e => e.ex === ex).flatMap(e => e.sets.filter(x => x.done)); if (sets.length) best = { start: s.start, tz: s.tz, sets }; } return best; };
  // Weights from more than half a year ago are shown but never filled in: too heavy after a break.
  const recent = (last, now) => last && now - last.start < 180 * DAY ? last : null;
  function makeEntry(e, sessions, planned, now) {
    const last = recent(lastSets(sessions, e.ex, now), now);
    return { id: uid(), ex: e.ex, planned, rest: e.rest ?? 120, note: e.note || '', skipped: false,
      sets: e.sets.map((s, i) => { const l = last && (last.sets[i] || last.sets.at(-1)); return { plan: { reps: s.reps ?? null, kg: s.kg ?? null, rpe: s.rpe ?? null, secs: s.secs ?? null }, reps: s.reps ?? null, secs: s.secs ?? null, kg: s.kg ?? (l ? l.kg : null), rpe: null, done: null }; }) };
  }
  const startSession = (w, sessions, now = Date.now()) => ({ id: uid(), workout: w.id, name: w.name, start: now, tz: -new Date(now).getTimezoneOffset(), end: null, effort: null, note: '', entries: w.exercises.map((e, i) => makeEntry(e, sessions, i, now)) });
  // A changed weight carries over to later sets that still had the same weight.
  function setValue(entry, i, key, value) { const old = entry.sets[i][key]; entry.sets[i][key] = value; if (key === 'kg') for (const s of entry.sets.slice(i + 1)) if (!s.done && s.kg === old) s.kg = value; }
  // Forgot to press Finish? More than an hour after the last set the workout ended at that set, or its length and load would be far too high.
  const endOf = (s, now = Date.now()) => { const last = Math.max(s.start, ...doneSets(s).map(q => q.done)); return now - last > HOUR ? last : now; };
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
  function goals(db, now = Date.now()) { const b = bests(db, now - 90 * DAY), old = bests({ ...db, sessions: db.sessions.filter(s => s.start < now - 90 * DAY) }, now - 180 * DAY), aim = db.plan && db.plan.goalBodyweight, bw = aim || bodyweight(db);
    // Weighted pull-ups and dips: bodyweight counts in the goal and in the best.
    for (const g of (db.plan && db.plan.goals) || []) if (info(g.ex, db.plan).unit === 'bw') for (const p of maxSeries(db, g.ex)) { const age = now - p.t, at = age <= 90 * DAY ? b : age <= 180 * DAY ? old : null; if (at && p.v > (at[g.ex] || 0)) at[g.ex] = p.v; }
    return ((db.plan && db.plan.goals) || []).map(g => { const target = g.kg != null ? g.kg : bw ? g.xbw * bw : null, best = b[g.ex] || null; return { ex: g.ex, xbw: g.xbw ?? null, target, best, pct: target && best ? Math.min(100, Math.round(100 * best / target)) : null, before: old[g.ex] || null }; }); }

  /* ---- progress over time ---- */
  // Best estimate per workout. Lifts with added weight count bodyweight too, taken from the last check-in before that day (or the first one after).
  function maxSeries(db, ex) {
    const bw = info(ex, db.plan).unit === 'bw', ws = bw ? Object.entries(db.checkins).filter(([, c]) => num(c.bw)).map(([d, c]) => [d, c.bw]).sort() : [], out = [];
    for (const s of db.sessions) { let best = null; const body = bw ? (ws.filter(([d]) => d <= dayKey(s.start)).at(-1) || ws[0] || [])[1] : 0; if (body == null) continue;
      for (const q of doneSets(s)) if (q.ex === ex) { const v = e1rm(bw ? { ...q, kg: body + (q.kg || 0) } : q); if (v && (!best || v > best.v)) best = { t: s.start, tz: s.tz, v, set: q }; } if (best) out.push(best); }
    return out.sort((a, b) => a.t - b.t);
  }
  const monday = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  // A hard set: RPE 6 or more (the target counts if none was logged). Jumps are not hard sets. Assisting muscles count half.
  const hard = q => q.ex !== 'drop-jump' && rpeOf(q) >= 6;
  function weeklySets(db, now = Date.now(), weeks = 6) {
    const from = Array.from({ length: weeks }, (_, i) => { const d = monday(now); d.setDate(d.getDate() - 7 * (weeks - 1 - i)); return d.getTime(); }), muscles = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, Array(weeks).fill(0)]));
    for (const s of db.sessions) for (const q of doneSets(s)) { const w = from.findLastIndex(t => q.done >= t); if (w < 0 || q.done > now || !hard(q)) continue; const x = info(q.ex, db.plan); for (const m of x.main) if (muscles[m]) muscles[m][w]++; for (const m of x.assist) if (muscles[m]) muscles[m][w] += .5; }
    return { from, muscles };
  }

  /* ---- recovery per muscle ---- */
  const SORE = [0, 0.8, 2, 4], levelOf = F => F < .4 ? 0 : F < 1.4 ? 1 : F < 3 ? 2 : 3, pctOf = F => Math.round(100 * Math.exp(-F / 4)), rpeOf = s => num(s.rpe) ? s.rpe : s.plan && num(s.plan.rpe) ? s.plan.rpe : 7.5, effortOf = rpe => clamp((rpe - 4) / 6, 0.2, 1);
  function loadOf(session, plan) { const out = []; for (const s of doneSets(session)) { const x = info(s.ex, plan), f = effortOf(rpeOf(s)); for (const m of x.main) out.push({ t: s.done, m, f }); for (const m of x.assist) out.push({ t: s.done, m, f: f / 2 }); } return out; }
  // Runs through everything that happened, in order. `asks` are moments ({ t, m }) that get the estimate as it was then, without later knowledge.
  function replay(db, now, asks = []) {
    const by = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, []])), put = e => { if (by[e.m] && e.t <= now) by[e.m].push(e); }, reports = [], state = {};
    for (const s of db.sessions) for (const e of loadOf(s, db.plan)) put(e);
    for (const a of db.activities || []) for (const [m, w] of Object.entries((ACTIVITIES[a.kind] || ACTIVITIES.other)[1])) put({ t: a.at, m, f: w * a.min / 60 * a.effort / 10 });
    for (const c of Object.values(db.checkins || {})) if (c.sore) for (const m in MUSCLES) put({ t: c.at, m, sore: clamp(c.sore[m] || 0, 0, 3) });
    asks.forEach(put); const rank = e => e.f == null ? 0 : 1;
    for (const m in MUSCLES) {
      let F = 0, t = null, k = 1, trained = null, learned = null, n = 0; const tau = () => MUSCLES[m][1] * k * HOUR;
      for (const e of by[m].sort((a, b) => a.t - b.t || rank(a) - rank(b))) {
        if (t != null) F *= Math.exp(-(e.t - t) / tau()); t = e.t;
        if (e.ask) { e.pct = pctOf(F); continue; }
        if (e.f != null) { F += e.f; trained = e.t; continue; }
        const target = SORE[e.sore], since = trained == null ? Infinity : e.t - trained;
        if (since > 12 * HOUR && since < 96 * HOUR) { reports.push({ t: e.t, m, said: e.sore, expected: levelOf(F) }); n++; }
        // Learn once per training of this muscle, in small steps. No soreness is weak evidence of recovery, so it counts half.
        if (since > 24 * HOUR && since < 96 * HOUR && learned !== trained) { if (target > F + 0.5) { k = Math.min(1.8, k * 1.04); learned = trained; } else if (target < F - 0.5) { k = Math.max(0.6, k * 0.98); learned = trained; } }
        // Soreness comes late: "none" on the first day says nothing yet.
        if (target > F) F = (F + target) / 2; else if (since > 24 * HOUR) F = F * .75 + target * .25; }
      if (t != null) F *= Math.exp(-(now - t) / tau()); state[m] = { F, k, trained, n, tau: tau() };
    }
    return { state, reports };
  }
  function recovery(db, now = Date.now()) {
    const { state } = replay(db, now), out = {};
    for (const m in MUSCLES) { const { F, k, n, tau } = state[m], left = F > 0.42 ? tau * Math.log(F / 0.42) : 0;   // 0.42 is about 90%
      const trained = now - state[m].trained > 14 * DAY ? null : state[m].trained;   // old workouts say nothing about today
      out[m] = { name: MUSCLES[m][0], pct: pctOf(F), trained, hoursTo90: Math.round(left / HOUR), speed: +k.toFixed(2), reports: n }; }
    return out;
  }
  // Did the estimates come true? Soreness against the next report, and strength against the same lift last time.
  function accuracy(db, now = Date.now()) {
    const lifts = []; for (const ex of new Set(db.sessions.flatMap(s => s.entries.map(e => e.ex)))) { const main = info(ex, db.plan).main.filter(m => MUSCLES[m]), pts = maxSeries(db, ex); if (main.length) pts.forEach((p, i) => { const q = pts[i - 1]; if (q && p.t <= now && p.t - q.t < 28 * DAY && num(p.set.rpe) === num(q.set.rpe)) lifts.push({ t: p.t, tz: p.tz, change: 100 * (p.v / q.v - 1), asks: main.map(m => ({ t: p.t, m, ask: true })) }); }); }
    const { reports } = replay(db, now, lifts.flatMap(l => l.asks)), share = f => reports.length ? Math.round(100 * reports.filter(f).length / reports.length) : null;
    const mean = xs => ({ n: xs.length, change: xs.length ? +(xs.reduce((a, l) => a + l.change, 0) / xs.length).toFixed(1) : null }), split = (value, limit) => { const known = lifts.filter(l => value(l) != null); return { limit, below: mean(known.filter(l => value(l) < limit)), above: mean(known.filter(l => value(l) >= limit)) }; };
    const known = {}, ready = l => { const d = dayKey(l.t); if (!(d in known)) { const r = readiness(db.checkins, d); known[d] = r ? r.score : null; } return known[d]; };
    return { soreness: { n: reports.length, right: share(r => r.said === r.expected), close: share(r => Math.abs(r.said - r.expected) <= 1), alwaysNone: share(r => r.said === 0) }, recovery: split(l => Math.min(...l.asks.map(a => a.pct)), 85), readiness: split(ready, 70) };
  }
  const workoutReady = (w, rec, plan) => { const ms = [...new Set(w.exercises.flatMap(e => info(e.ex, plan).main))].filter(m => rec[m]).sort((a, b) => rec[a].pct - rec[b].pct); return ms.length ? { muscle: rec[ms[0]].name, pct: rec[ms[0]].pct } : null; };

  /* ---- readiness and training load ---- */
  function readiness(checkins, day) {
    const c = checkins[day]; if (!c) return null;
    // Look up only the days needed: going through years of check-ins for every lift took seconds.
    const back = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => checkins[new Date(Date.parse(day) - (from - i) * DAY).toISOString().slice(0, 10)]).filter(Boolean), past = back(28, 1), parts = [], waiting = [];
    // One night of heart rate or HRV is noisy, so the last three days count together.
    const recent3 = key => back(2, 0).map(v => v[key]).filter(v => num(v) && v > 0);
    const versus = (key, label, sign, weight, f = x => x) => { if (!num(c[key]) || c[key] <= 0) return; const xs = past.map(p => p[key]).filter(v => num(v) && v > 0).map(f); if (xs.length < 7) return waiting.push(`${label} (${xs.length} of 7 days)`);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.max(Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length), Math.abs(mean) * 0.02); parts.push([label, clamp(70 + sign * 20 * (recent3(key).map(f).reduce((a, b, _, l) => a + b / l.length, 0) - mean) / sd, 0, 100), weight]); };
    if (num(c.sleepH)) parts.push(['Sleep length', clamp(c.sleepH / 8, 0, 1) * 100, 2]); if (num(c.sleepQ)) parts.push(['Sleep quality', c.sleepQ * 20, 1.5]); if (num(c.energy)) parts.push(['Energy', c.energy * 20, 3]);
    versus('rhr', 'Resting heart rate', -1, 1); versus('hrv', 'HRV', 1, 1, Math.log);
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
    return { schema: 'gym-backup/1', exported: new Date(now).toISOString(), about: 'Workout log. To change the plan, send back a gym-plan/1 file. Rules: gym/README.md. Recovery and readiness are rule-based estimates.', plan: db.plan, sessions: db.sessions, activities: db.activities, checkins: db.checkins, coach: db.coach, ...(db.active && doneSets(db.active).length ? { active: db.active } : {}),
      summary: { recovery: recovery(db, now), readiness: readiness(db.checkins, dayKey(now)), load: trainingLoad(db, now), goals: goals(db, now), accuracy: accuracy(db, now) } };
  }
  function readFile(text) {
    let f; try { f = JSON.parse(String(text).replace(/^\uFEFF/, '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); } catch { return { error: 'This is not valid JSON.' }; }
    if (f && f.schema === 'gym-plan/1') { const bad = checkPlan(f); return bad.length ? { error: bad.slice(0, 5).join(' ') } : { kind: 'plan', file: f }; }
    if (f && f.schema === 'gym-backup/1') { const whole = s => s && typeof s.id === 'string' && num(s.start) && Array.isArray(s.entries) && s.entries.every(e => e && typeof e.ex === 'string' && Array.isArray(e.sets) && e.sets.every(x => x && typeof x === 'object')), ok = Array.isArray(f.sessions) && f.sessions.every(s => whole(s) && num(s.end)) && (f.active == null || whole(f.active));
      const acts = f.activities == null || (Array.isArray(f.activities) && f.activities.every(a => a && a.id && num(a.at) && num(a.min) && num(a.effort)));
      return ok && acts && !(f.plan && checkPlan(f.plan).length) ? { kind: 'backup', file: f } : { error: 'This backup is damaged.' }; }
    if (f && f.schema === 'gym-signals/1') return Array.isArray(f.days) && f.days.length && f.days.every(d => d && /^\d{4}-\d\d-\d\d$/.test(d.date)) ? { kind: 'signals', file: f } : { error: 'The signals file needs "days" with dates.' };
    return { error: 'Unknown file. Expected a plan, a backup or a signals file.' };
  }
  function applyFile(db, r, now = Date.now()) {
    const d = clone(db), f = r.file, note = x => { if (typeof x === 'string' && x.trim()) d.coach.unshift({ at: now, by: String(f.by || 'AI').slice(0, 40), text: x.slice(0, 4000) }); };
    if (r.kind === 'plan') { d.plan = clone(f); note(f.note); }
    if (r.kind === 'signals') for (const s of f.days) { const c = d.checkins[s.date] || { at: Date.parse(s.date + 'T08:00:00') }; for (const k of ['sleepH', 'rhr', 'hrv', 'stress', 'bodyBattery', 'bw']) if (num(s[k]) && !(c.typed || []).includes(k)) c[k] = s[k]; d.checkins[s.date] = c; }
    if (r.kind === 'backup') { const join = (a, b) => [...a, ...(b || []).filter(x => !a.some(y => y.id === x.id))]; d.sessions = join(d.sessions, f.sessions.filter(s => !d.active || s.id !== d.active.id)); d.activities = join(d.activities, f.activities); d.checkins = { ...(f.checkins || {}), ...d.checkins }; d.plan = d.plan || f.plan || null; if (!d.active && f.active && !d.sessions.some(s => s.id === f.active.id)) { d.active = clone(f.active); delete d.active.rest; } for (const c of f.coach || []) if (!d.coach.some(x => x.at === c.at && x.text === c.text)) d.coach.push(c); }
    return d;
  }
  return { HOUR, DAY, MUSCLES, LIB, ACTIVITIES, info, slug, uid, dayKey, checkPlan, recent, lastSets, makeEntry, startSession, setValue, endOf, nextSet, nextEntry, doneSets, actualOrder, e1rm, bests, goals, bodyweight, maxSeries, weeklySets, recovery, accuracy, workoutReady, readiness, trainingLoad, emptyDb, exportFile, readFile, applyFile };
});
