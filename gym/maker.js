(typeof self === 'undefined' ? globalThis : self)['GymSet:maker.js'] = 'set-b860b1a363';   // the same in all scripts of one version, written by `npm run stamp`
/* The programme generator. It proposes a gym-plan/1 file; it never replaces a plan by itself.
   Same input, same plan: no chance and no network. Rules, sources and guesses: docs/GENERATOR.md. */
(function (root, make) { const m = make(typeof module === 'object' && module.exports ? require('./core.js') : root.Gym); if (typeof module === 'object' && module.exports) module.exports = m; else root.Maker = m; })(typeof self !== 'undefined' ? self : this, function (G) {
  const WEEK = 168, DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], NOON = 12, EVENING = 19;
  // Hard limits. `check` tests a finished plan against them with the app's own recovery and set counting.
  const RULES = { floor: 4, cap: 20, perSession: 10, recovered: 70, withSport: 55, freeSets: 2, exercises: 10 };
  const TARGET = { forearms: 5, lowerback: 6, frontdelt: 8, reardelt: 8, abs: 8, calves: 8 }, REST = { 1: 60, 2: 90, 3: 120, 4: 150, 5: 180 };
  const GYM = ['barbell', 'rack', 'bench', 'dumbbells', 'kettlebell', 'cable', 'machines', 'pullupbar', 'dipbars', 'rings', 'box', 'band', 'wheel', 'medball', 'ghd', 'trapbar'];
  const PLACES = { gym: ['Full gym', GYM], rack: ['Barbell and rack at home', ['barbell', 'rack', 'bench', 'pullupbar', 'band']], dumbbells: ['Dumbbells and a bench', ['dumbbells', 'bench', 'band']], none: ['No equipment', []] };
  // Need practice first, or bother some shoulders: only proposed when they are a goal, a chosen skill or already in the plan.
  const SKILLS = ['planche', 'front-lever', 'handstand-push-up', 'nordic-curl', 'pistol-squat', 'sissy-squat', 'power-snatch', 'power-clean', 'hang-power-clean', 'clean-pull', 'trap-bar-jump', 'single-leg-bound', 'single-arm-rollout', 'ring-push-up', 'deficit-deadlift', 'good-morning', 'copenhagen-plank', 'upright-row', 'bench-dip', 'barbell-pass-through'];
  // Without a goal: the first possible one of each row becomes a main lift.
  const BASE = [['back-squat', 'leg-press', 'goblet-squat', 'bulgarian-split-squat', 'bodyweight-squat'], ['bench-press', 'db-bench', 'machine-chest-press', 'push-up'], ['romanian-deadlift', 'db-romanian-deadlift', 'hip-thrust', 'single-leg-hip-thrust', 'glute-bridge'], ['pull-up', 'lat-pulldown', 'db-row', 'inverted-row']];
  const PRACTICE = 4;   // value of one more set of a goal lift; guess, chosen with scripts/compare.mjs
  const KEY = { squat: 2, hinge: 2, hpush: 2, vpush: 2, hpull: 2, vpull: 2, lunge: 1, kneeflex: 1, calf: 1, raise: 1, cuff: 1, clean: 2 }, TRUNK = ['brace', 'crunch', 'twist'], LEGS = ['quads', 'glutes', 'hamstrings', 'calves'];
  const X = id => G.LIB[id], num = v => typeof v === 'number' && Number.isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), half = v => Math.round(v * 2) / 2, name = id => X(id).name, lower = s => s[0].toLowerCase() + s.slice(1);
  const known = {}, alike = (a, b) => { const k = a < b ? a + ' ' + b : b + ' ' + a; return known[k] ?? (known[k] = G.similar(a, b)); };

  function clean(input = {}) {
    const list = (v, ok) => [...new Set(Array.isArray(v) ? v : [])].filter(ok), day = d => Number.isInteger(d) && d >= 0 && d <= 6;
    const on = list(input.on, day).sort(), goals = (Array.isArray(input.goals) ? input.goals : []).filter(g => g && X(g.ex) && X(g.ex).move !== 'mobility');
    return { goals: goals.filter((g, i) => goals.findIndex(q => q.ex === g.ex) === i).slice(0, 6), goalBodyweight: input.goalBodyweight, on, days: on.length ? Math.min(6, on.length) : clamp(Math.round(input.days) || 3, 1, 6), minutes: clamp(input.minutes || 60, 20, 180), equipment: list(input.equipment || GYM, e => typeof e === 'string'),
      avoidMuscles: list(input.avoidMuscles, m => G.MUSCLES[m]), avoidJoints: list(input.avoidJoints, j => typeof j === 'string'), volleyball: list(input.volleyball, day), volleyMin: clamp(input.volleyMin || 90, 15, 240), volleyEffort: clamp(input.volleyEffort || 7, 1, 10), other: input.other && G.ACTIVITIES[input.other.kind] && input.other.kind !== 'volleyball' && list(input.other.days, day).length ? { kind: input.other.kind, days: list(input.other.days, day).sort(), min: clamp(input.other.min || 45, 10, 300), effort: clamp(input.other.effort || 6, 1, 10) } : null, focus: list(input.focus, X).slice(0, 2),
      weeks: clamp(Math.round(input.weeks) || 6, 3, 8), prefer: list(input.prefer, X), liked: list(input.liked, X), shunned: list(input.shunned, X), skills: list(input.skills, id => X(id) && X(id).flags.includes('hold')).slice(0, 3), max: input.max || {}, hold: input.hold || {}, steps: input.steps || {}, body: num(input.body) ? input.body : null, tag: String(input.tag || 'made').replace(/[^\w-]/g, '') || 'made' };
  }
  // The choices behind a plan travel with it, so the weekly review and the next plan can use them. Weights are read from the log instead.
  const without = q => { const { max, hold, steps, body, tag, goals, goalBodyweight, ...rest } = q; return JSON.parse(JSON.stringify(rest)); };
  const canUse = (x, equipment) => x.equip.every(any => any.some(e => equipment.includes(e)));
  const possible = (id, q) => { const x = X(id); return canUse(x, q.equipment) && !x.joints.some(j => q.avoidJoints.includes(j)) && ![...x.main, ...x.assist].some(m => q.avoidMuscles.includes(m)); };

  // Spread the training days, and keep them off volleyball days where that costs nothing.
  function pickDays(q) {
    if (q.on.length) return q.on.slice(0, 6); let best = null, low = Infinity;
    for (let mask = 1; mask < 128; mask++) { const ds = DAYS.map((_, i) => i).filter(i => mask >> i & 1); if (ds.length !== q.days) continue;
      const cost = ds.reduce((s, d, i) => { const gap = (ds[(i + 1) % ds.length] - d + 7) % 7 || 7; return s + 4 / gap ** 2 + (q.volleyball.includes(d) ? .5 : 0) + (q.volleyball.includes((d + 1) % 7) ? .1 : 0) + d * .001; }, 0); if (cost < low - 1e-9) { low = cost; best = ds; } }
    return best;
  }

  /* ---- time: 5 minutes to warm up, 1 per exercise to set up, 3 more for heavy lifts, then sets and rest ---- */
  const exSecs = (x, n, rest, secs) => 60 + (x.fatigue >= 4 ? 180 : 0) + n * (secs || x.secs) + (n - 1) * rest;
  const secsLeft = w => 300 + w.exercises.reduce((s, e) => s + exSecs(X(e.ex) || { fatigue: 3, secs: 40 }, e.sets.length, e.rest ?? 120, e.sets[0].secs), 0), minutesOf = w => Math.ceil(secsLeft(w) / 60);

  /* How long workouts really take against the formula: the middle of the last 8 that were mostly done, pulled towards 1 while there are few. Older than half a year does not count: imported history has no real times. Rule fixed before testing: scripts/pace.mjs. */
  function pace(sessions, now = Date.now()) {
    const used = sessions.filter(s => s.end && !s.late && now - s.start < 180 * G.DAY && s.entries.length && s.entries.every(e => X(e.ex))).sort((a, b) => a.start - b.start).map(s => { const kept = s.entries.map(e => ({ ex: e.ex, rest: e.rest, sets: e.sets.filter(q => q.done) })).filter(e => e.sets.length), all = s.entries.reduce((n, e) => n + e.sets.length, 0), done = kept.reduce((n, e) => n + e.sets.length, 0); return done >= 8 && done >= .7 * all ? G.lengthOf(s) / 60e3 / minutesOf({ exercises: kept }) : null; }).filter(v => v > .3 && v < 3).slice(-8);
    if (!used.length) return { factor: 1, n: 0 }; const xs = [...used].sort((a, b) => a - b), mid = (xs[xs.length - 1 >> 1] + xs[xs.length >> 1]) / 2; return { factor: clamp(1 + (mid - 1) * used.length / (used.length + 2), .6, 1.7), n: used.length };
  }

  const PEAK = { heavy: 8.5, volume: 8, variation: 8, accessory: 8.5, skill: 8, power: 7.5, jump: 6, trunk: 8, mobility: 1 };
  const restOf = e => e.role === 'mobility' ? 15 : e.role === 'jump' ? 90 : e.role === 'heavy' ? Math.max(180, REST[X(e.ex).fatigue]) : REST[X(e.ex).fatigue], secsOf = e => X(e.ex).flags.includes('hold') ? (e.role === 'skill' ? 10 : X(e.ex).secs > 45 ? 60 : 30) : null;
  // One exercise { ex, n, role, why } as it stands in week `w` (from 0) of the plan: a little harder each week, then a light one.
  function line(e, q, w) {
    const build = q.weeks - 1, light = w === build, held = e.ex in q.hold, p = held ? 0 : build > 1 ? Math.min(w, build - 1) / (build - 1) : 1, x = X(e.ex), secs = secsOf(e), n = light && e.role !== 'mobility' ? Math.max(1, Math.floor(e.n / 2)) : e.n, start = { heavy: 7, volume: 6.5, variation: 7, accessory: 7, trunk: 7, skill: 7, power: 6.5 }[e.role], rpe = ['mobility', 'jump'].includes(e.role) ? PEAK[e.role] : light ? 6 : half(start + (PEAK[e.role] - start) * p);
    const reps = e.role === 'heavy' ? x.unit === 'body' ? 12 : light ? 5 : Math.round(5 - 2 * p) : e.role === 'volume' ? x.unit === 'body' ? 15 : 6 : e.role === 'power' ? 3 : e.role === 'jump' ? x.flags.includes('one') ? 3 : 4 : e.role === 'mobility' ? 8 : x.fatigue >= 2 ? 8 : 12;
    const hang = x.unit === 'bw' && q.body > 0, est = (x.unit === 'kg' || hang) && num(q.max[e.ex]) && q.max[e.ex] > 0 && secs == null ? (G.e1rm({ kg: 1, reps, rpe }) || (hang ? null : 1 + (reps + 10 - rpe) / 30)) : null, kg = est ? Math.floor((q.max[e.ex] / est - (hang ? q.body : 0)) / x.step + 1e-9) * x.step : 0;
    const cap = held && num(q.hold[e.ex]) ? q.hold[e.ex] : Infinity, set = secs != null ? { secs } : { reps }; if (kg > 0 || hang && est) set.kg = +Math.min(cap, Math.max(0, G.snap(kg, { ...x, ...(q.steps[e.ex] || {}) }, -1))).toFixed(2); set.rpe = rpe;
    return { ex: e.ex, rest: restOf(e), note: e.why + (held ? ' It hurt when this plan was made, so few easy sets in this block. Swap it if you like.' : '') + (x.flags.includes('one') ? ' Per side.' : '') + (light && set.kg == null && x.unit !== 'body' ? G.LESS : ''), sets: Array.from({ length: n }, () => ({ ...set })) };
  }

  /* ---- the state while building: per day a list of { ex, n, role, why, rpe } ---- */
  function builder(q, on) {
    const MS = Object.keys(G.MUSCLES), blank = () => Object.fromEntries(MS.map(m => [m, 0])), days = on.map(() => []), times = on.map(d => d * 24 + NOON), effort = rpe => clamp((rpe - 4) / 6, .2, 1);   // the same effort rule as in core.js; `check` would show a difference
    const limit = pct => -4 * Math.log((pct + .6) / 100), LIFTS = limit(RULES.recovered), ALL = limit(RULES.withSport), games = [...q.volleyball.map(d => [d, 'volleyball', q.volleyMin, q.volleyEffort]), ...(q.other ? q.other.days.map(d => [d, q.other.kind, q.other.min, q.other.effort]) : [])];
    // What is left at `t` of one unit of fatigue from `from`, in a week that repeats for ever.
    const keep = (m, t, from) => { const k = G.MUSCLES[m][1], gap = (t - from + 2 * WEEK) % WEEK || WEEK; return Math.exp(-gap / k) / (1 - Math.exp(-WEEK / k)); };
    const K = Object.fromEntries(MS.map(m => [m, times.map(t => times.map(from => keep(m, t, from + 1)))])), sport = Object.fromEntries(MS.map(m => [m, times.map(t => games.reduce((s, [d, kind, min, effort]) => s + (G.ACTIVITIES[kind][1][m] || 0) * min / 60 * effort / 10 * keep(m, t, d * 24 + EVENING), 0))]));
    const F = on.map(blank), S = on.map(blank), M = on.map(blank), T = on.map(() => 300);   // per day: fatigue, sets (assisting ones half), sets as a main muscle, seconds
    const counts = x => !['jump', 'throw', 'mobility'].includes(x.move), lifts = (m, d) => F.reduce((s, f, i) => s + f[m] * K[m][d][i], 0), week = m => S.reduce((s, x) => s + x[m], 0);
    const extra = (e, more) => more ? more * ((secsOf(e) || X(e.ex).secs) + restOf(e)) : exSecs(X(e.ex), e.n, restOf(e), secsOf(e));
    // Would the week still keep every rule with this exercise, or with `more` sets of it?
    function fits(i, e, more = 0, part = 1) {
      const x = X(e.ex), n = more || e.n; if (!more && (days[i].length >= RULES.exercises || days[i].some(o => o.ex === e.ex))) return false;
      if (T[i] + extra(e, more) > q.minutes * 60 * part) return false; const c = counts(x), f = effort(e.rpe) * n;
      for (const m of [...x.main, ...x.assist]) { const main = x.main.includes(m), k = main ? 1 : .5; if (c && (S[i][m] + n * k > RULES.perSession || week(m) + n * k > RULES.cap)) return false;
        for (let d = 0; d < on.length; d++) if (M[d][m] + (d === i && main && c ? n : 0) > RULES.freeSets) { const now = lifts(m, d) + f * k * K[m][d][i]; if (now > LIFTS || now + sport[m][d] > ALL) return false; } }
      return true;
    }
    function count(i, e, more) { const x = X(e.ex), n = more || e.n, c = counts(x), f = effort(e.rpe) * n; T[i] += extra(e, more); for (const m of x.main) { F[i][m] += f; if (c) { S[i][m] += n; M[i][m] += n; } } for (const m of x.assist) { F[i][m] += f / 2; if (c) S[i][m] += n / 2; } }
    return { days, fits, week, left: (m, d) => lifts(m, d) + sport[m][d], sets: (m, i) => S[i][m], used: i => T[i], add: (i, e) => { count(i, e, 0); days[i].push(e); }, grow: (i, e, more) => { count(i, e, more); e.n += more; } };
  }

  /* With a focus lift: the strongest version that keeps every other goal's heavy day and lets no further muscle fall under the minimum. It says what came of it, also when that is little. Compared in scripts/focus.mjs. */
  function make(input) {
    const wish = clean(input).focus; if (!wish.length) return build(input, 0); const plain = build({ ...input, focus: [] }, 0); if (!plain.plan) return plain;
    const sets = (m, ex) => m.roles.flat().filter(e => e.ex === ex).reduce((s, e) => s + e.n, 0), heavy = (m, ex) => m.roles.flat().some(e => e.ex === ex && e.role === 'heavy'), goals = clean(input).goals.map(g => g.ex); let best = null;
    for (const level of [2, 1]) { const b = build(input, level); if (b.plan && b.gaps.every(m => plain.gaps.includes(m)) && goals.every(ex => heavy(b, ex) || !heavy(plain, ex)) && wish.some(ex => sets(b, ex) > sets(plain, ex))) { best = b; break; } }
    const out = best || plain, said = wish.map(ex => { const a = sets(plain, ex), b = sets(out, ex); return !b ? `${name(ex)} is not in the plan, so it cannot be the focus.` : b >= a + 3 || b >= 1.3 * a ? `Focus: ${lower(name(ex))} gets ${b} sets a week in this plan; without the focus it would be ${a}.` : `Focus on ${lower(name(ex))}: hardly possible here (${b} sets a week, ${a} without it).${X(ex).fatigue === 5 && X(ex).move === 'hinge' ? ' Deadlifts from the floor stay at a few hard sets.' : ' More time or days would help.'}`; });
    const less = goals.filter(ex => !wish.includes(ex) && sets(out, ex) < sets(plain, ex)).map(ex => `${lower(name(ex))} ${sets(out, ex)}, without the focus ${sets(plain, ex)}`); if (less.length) said.push(`In return, sets a week: ${less.join('; ')}.`);
    out.notes.unshift(...said); out.plan.note = out.plan.note.replace(' Each week gets', ` ${said.join(' ')} Each week gets`); out.plan.made.focus = wish; return out;
  }
  function build(input, level) {
    const q = clean(input), on = pickDays(q), B = builder(q, on), notes = [];
    const item = (ex, n, role, why) => ({ ex, n, role, why, rpe: PEAK[role] }), after = d => q.volleyball.includes((on[d] + 1) % 7), legs = x => x.main.some(m => LEGS.includes(m)), has = id => B.days.some(l => l.some(e => e.ex === id));
    // The best day for a lift: recovered muscles, room, no second very heavy lift, and not the day before volleyball for legs.
    function place(e, least, part = 1) {
      for (let n = e.n; n >= least; n--) { let best = -1, low = Infinity; on.forEach((_, i) => { const t = { ...e, n }, x = X(e.ex); if (!B.fits(i, t, 0, part)) return;
        const cost = x.main.reduce((s, m) => s + B.left(m, i) + B.sets(m, i) * .3, 0) + 2 * B.used(i) / (q.minutes * 60) + (x.fatigue === 5 && B.days[i].some(o => X(o.ex).fatigue === 5) ? 3 : 0) + (legs(x) && after(i) ? .6 : 0); if (cost < low - 1e-9) { low = cost; best = i; } });
        if (best >= 0) { B.add(best, { ...e, n }); return true; } }
      return false;
    }

    // 1. Main lifts: every goal heavy once, then once more for volume. Deadlifts from the floor come back as a lighter variation instead.
    const mains = [], late = q.goals.filter(g => !possible(g.ex, q)); for (const g of [...q.goals.filter(g => !late.includes(g)), ...late]) { if (possible(g.ex, q)) { if (!mains.some(m => m.ex === g.ex)) mains.push({ ex: g.ex, goal: g.ex }); continue; }
      const alt = G.alternatives(g.ex).find(a => a.like >= .6 && possible(a.id, q) && !SKILLS.includes(a.id) && !mains.some(m => m.ex === a.id)); if (alt) mains.push({ ex: alt.id, goal: g.ex }); notes.push(alt ? `${name(g.ex)} is not possible with your equipment or sore areas, so ${lower(name(alt.id))} stands in.` : `${name(g.ex)} is left out: nothing close enough is possible with your equipment or sore areas.`); }
    if (!mains.length) for (const row of BASE) { const id = row.find(r => possible(r, q)); if (id) mains.push({ ex: id }); }
    // With little time, different lifts matter more than the order of the goals: after the first one, always one that is unlike those before it.
    for (let i = 1; i < mains.length; i++) { const like = m => Math.floor(Math.max(...mains.slice(0, i).map(o => alike(o.ex, m.ex))) / .4), next = mains.slice(i).sort((a, b) => like(a) - like(b))[0]; mains.splice(mains.indexOf(next), 1); mains.splice(i, 0, next); }
    const held = ex => ex in q.hold, push = new Set(mains.filter(m => m.goal === m.ex && !held(m.ex) && q.focus.includes(m.ex) && !(X(m.ex).fatigue === 5 && X(m.ex).move === 'hinge')).map(m => m.ex)); if (push.size) mains.sort((a, b) => push.has(b.ex) - push.has(a.ex));
    const part = q.minutes < 40 ? .85 : .75, goalWhy = m => m.goal ? m.goal === m.ex ? `Your goal lift` : `Closest possible lift to your goal, ${lower(name(m.goal))}` : 'Main lift for ' + X(m.ex).main.map(k => lower(G.MUSCLES[k][0])).join(' and '), room = [];
    for (const m of mains) { const x = X(m.ex); if (!place(item(m.ex, held(m.ex) ? 2 : x.fatigue === 5 && x.move === 'hinge' || q.minutes < 60 ? 3 : 4, 'heavy', goalWhy(m) + ': the heavy day.'), 2, part)) room.push(name(m.ex)); }
    if (room.length) notes.push(`No room for: ${room.join(', ')}. More time or days would help.`);
    const floorPull = m => X(m.ex).fatigue === 5 && X(m.ex).move === 'hinge', twice = on.length > 1 ? mains.filter(m => has(m.ex)) : [];
    for (const m of twice) if (push.has(m.ex)) for (let k = 0; k < level; k++) place(item(m.ex, 4, 'volume', goalWhy(m) + ': your focus this block, so more practice.'), 2, .9);
    for (const m of twice) if (!floorPull(m) && !push.has(m.ex) && !held(m.ex)) place(item(m.ex, 3, 'volume', goalWhy(m) + ': the lighter day, for more practice.'), 2, part);
    const pull = q.prefer.find(id => X(id).move === 'clean' && possible(id, q)), pullWhy = 'Fast pull you already do: power for jumping. Stop when it slows down.'; if (pull && !has(pull)) place(item(pull, 3, 'power', pullWhy), 2);
    for (const m of twice.filter(floorPull)) { const v = G.alternatives(m.ex).filter(a => a.like >= .7 && X(a.id).fatigue < 5 && X(a.id).move === 'hinge' && possible(a.id, q) && !has(a.id) && (!SKILLS.includes(a.id) || q.prefer.includes(a.id))).sort((a, b) => b.like + q.prefer.includes(b.id) * .2 - a.like - q.prefer.includes(a.id) * .2)[0]; if (v) place(item(v.id, 3, 'variation', `Variation of ${lower(name(m.ex))}: trains the same muscles with less fatigue.`), 2, part); }

    // 2. Small amounts of mobility, jumping, chosen skills and trunk work.
    const DRILLS = [['hip-90-90', 'hips'], ['ankle-rock', 'ankles'], ['thoracic-rotation', 'upper back'], ['couch-stretch', 'front of the hips'], ['worlds-greatest-stretch', 'hips and upper back'], ['shoulder-dislocate', 'shoulders']].filter(([id]) => possible(id, q));
    if (DRILLS.length) on.forEach((_, i) => { for (let k = 0; k < (q.minutes >= 60 ? 2 : 1); k++) { const [id, what] = DRILLS[(i * 2 + k) % DRILLS.length], e = item(id, 1, 'mobility', `Mobility for the ${what}, about a minute.`); if (B.fits(i, e)) B.add(i, e); } });
    for (const id of q.skills) if (possible(id, q)) { let n = 0; for (const i of on.map((_, k) => k).sort((a, b) => B.used(a) - B.used(b))) if (n < 2 && B.fits(i, item(id, 3, 'skill', ''))) { B.add(i, item(id, 3, 'skill', 'A skill you chose: short, clean holds while fresh.')); n++; } if (!n) notes.push(`No room for ${lower(name(id))}.`); } else notes.push(`${name(id)} is left out because of your equipment or sore areas.`);
    const jump = [...q.prefer.filter(id => X(id).move === 'jump'), ...(q.volleyball.length ? ['approach-jump'] : []), 'countermovement-jump', 'box-jump'].find(id => possible(id, q)), jumps = Math.min(on.length, q.volleyball.length > 2 ? 1 : 2);
    if (jump && q.minutes * on.length >= 90) { let n = 0; const order = on.map((_, i) => i).sort((a, b) => q.volleyball.includes(on[a]) - q.volleyball.includes(on[b]) || after(a) - after(b) || a - b); for (const i of order) if (n < jumps) { const e = item(jump, q.minutes < 45 ? 2 : 3, 'jump', 'Jumping for height and stiffness: few, fast, fully rested' + (q.volleyball.length > 2 ? '. Only once a week, because volleyball has plenty.' : '.')); if (B.fits(i, e)) { B.add(i, e); n++; } } }
    const trunk = id => TRUNK.includes(X(id).move) && possible(id, q) && (!SKILLS.includes(id) || q.prefer.includes(id)), trunks = Object.keys(G.LIB).filter(trunk).sort((a, b) => q.prefer.includes(b) - q.prefer.includes(a) || X(a).secs - X(b).secs), seen = new Set();
    for (const id of trunks) { const kind = X(id).move; if (seen.size >= Math.min(2, on.length) || seen.has(kind)) continue; if (place(item(id, q.minutes < 45 ? 2 : 3, 'trunk', { brace: 'Trunk: resisting movement, for bracing in the big lifts.', crunch: 'Trunk: bending, for the front of the body.', twist: 'Trunk: turning, as in hitting a ball.' }[kind]), 2)) seen.add(kind); }

    // 3. The rest of the time: again and again the addition with the most use per minute.
    const wants = Object.fromEntries(Object.keys(G.MUSCLES).map(m => [m, mains.some(g => X(g.ex).main.includes(m)) ? 1.2 : 1])); wants.forearms = .4;
    const worth = (m, s) => q.avoidMuscles.includes(m) ? 0 : wants[m] * (TARGET[m] || 10) * .6 * (1 - Math.exp(-s / ((TARGET[m] || 10) * .5))) + 3 * Math.min(s, RULES.floor + .5) / RULES.floor;
    const weights = ['barbell', 'dumbbells', 'machines', 'cable'].some(e => q.equipment.includes(e)), pool = Object.keys(G.LIB).filter(id => possible(id, q) && !['mobility', 'jump', 'throw', 'carry', 'grip', 'scap', 'armpush'].includes(X(id).move) && X(id).fatigue < 5 && (!SKILLS.includes(id) || q.prefer.includes(id))), near = {};
    for (const id of pool) near[id] = Math.max(0, ...mains.map(g => alike(id, g.ex)));
    const gain = (x, n) => [...x.main.map(m => [m, n]), ...x.assist.map(m => [m, n / 2])].reduce((s, [m, k]) => { const have = B.week(m); return s + worth(m, have + k) - worth(m, have); }, 0);
    // One more set of a goal lift is also practice of that lift, worth less with every set. Deadlifts from the floor stay at a few hard sets.
    const aims = new Set(mains.filter(m => m.goal === m.ex && !floorPull(m)).map(m => m.ex)), practice = ex => PRACTICE * (push.has(ex) ? Object.keys(G.MUSCLES).some(m => !q.avoidMuscles.includes(m) && B.week(m) < RULES.floor) ? .5 : 3 : 1) * Math.exp(-B.days.flat().reduce((s, e) => s + (e.ex === ex ? e.n : 0), 0) / 6);
    for (let step = 0; step < 80; step++) { let best = null, top = .12;
      const try1 = (value, secs, i, e, more) => { const v = value / (secs / 60); if (v > top && B.fits(i, e, more)) { top = v; best = [i, e, more]; } };
      const all = B.days.flat(), kinds = new Set(all.map(e => X(e.ex).move));
      for (const id of pool) { if (held(id)) continue; const x = X(id), days = B.days.filter(l => l.some(e => e.ex === id)).length; if (days > 1) continue; let v = gain(x, 3) + (kinds.has(x.move) ? 0 : KEY[x.move] || 0) + (near[id] >= .5 && near[id] < 1 ? near[id] : 0) - .25 * x.fatigue; if (q.shunned.includes(id)) v *= .4; if (q.liked.includes(id)) v *= 2; else if (q.prefer.includes(id)) v *= 1.3; else if (weights && x.unit === 'body') v *= .7; /* harder to make heavier */ if (!days && all.some(e => alike(e.ex, id) >= .85)) v *= .6;
        for (let i = 0; i < on.length; i++) { if (B.days[i].some(e => alike(e.ex, id) >= .8)) continue; const e = item(id, 3, x.move === 'clean' ? 'power' : 'accessory', ''); try1(v * (1 - .02 * B.used(i) / 600), exSecs(x, 3, restOf(e), secsOf(e)), i, e, 0); } }
      B.days.forEach((l, i) => l.forEach(e => { if (held(e.ex)) return; const goal = ['heavy', 'volume'].includes(e.role) && aims.has(e.ex); if ((['accessory', 'trunk', 'volume', 'variation'].includes(e.role) || goal) && e.n < (goal ? push.has(e.ex) ? 8 : 6 : 4)) try1(gain(X(e.ex), 1) + (goal ? practice(e.ex) : 0), X(e.ex).secs + restOf(e), i, e, 1); }));
      if (!best) break; const [i, e, more] = best; if (more) { B.grow(i, e, more); continue; }
      const x = X(e.ex), low = x.main.filter(m => B.week(m) < RULES.floor).sort((a, b) => B.week(a) - B.week(b)), first = m => lower(G.MUSCLES[m][0]), g = mains.filter(m => alike(m.ex, e.ex) >= .5).sort((a, b) => alike(b.ex, e.ex) - alike(a.ex, e.ex))[0], both = g ? x.main.filter(m => [...X(g.ex).main, ...X(g.ex).assist].includes(m)) : []; /* only what both train */
      e.why = e.role === 'power' ? pullWhy : low.length ? `Accessory: brings ${low.map(first).join(' and ')} up to enough weekly sets.` : both.length && g.ex !== e.ex ? `Accessory: helps ${lower(name(g.ex))} through ${both.map(first).join(' and ')}.` : `Accessory: more weekly sets for ${x.main.map(first).join(' and ')}.`; B.add(i, e);
    }

    // Days without a single useful exercise are dropped. With nothing left there is no plan: stretching alone would look like one.
    const kept = on.map((_, i) => i).filter(i => B.days[i].some(e => e.role !== 'mobility')), dropped = on.length - kept.length;
    if (!pool.length && !B.days.flat().some(e => !['mobility', 'jump'].includes(e.role))) return { plan: null, on: [], minutes: [], weekly: {}, gaps: Object.keys(G.MUSCLES), roles: [], notes: ['No plan: with this equipment and these sore areas there is nothing sensible left to train. Rest, or change the choices. If the pain stays, see a professional.'] };
    if (dropped) notes.push(`Fewer days than asked: nothing useful was left for ${on.filter((_, i) => !kept.includes(i)).map(d => DAYS[d]).join(', ')}.`);

    // 4. Write it down, week by week: a little harder each week, then a light one.
    const RANK = { mobility: 9, trunk: 7, jump: 0, skill: 1, power: 1.5, heavy: 2, volume: 3, variation: 4, accessory: 5 }, rank = e => e.role === 'accessory' && X(e.ex).fatigue === 1 ? 6 : RANK[e.role];
    B.days.forEach(l => l.sort((a, b) => rank(a) - rank(b) || X(b.ex).fatigue - X(a.ex).fatigue));
    const lastWeek = q.weeks - 1, workouts = [], minutes = [];
    for (let w = 0; w < q.weeks; w++) { const light = w === lastWeek;
      kept.forEach((k, i) => { const d = on[k], l = B.days[k]; const lead = l.filter(e => ['heavy', 'volume'].includes(e.role)).slice(0, 2).map(e => lower(name(e.ex))).join(' + ');
        const work = { id: `${q.tag}-w${w + 1}-${'abcdef'[i]}`, name: `Week ${w + 1}${light ? ' (light)' : ''}, ${DAYS[d]}${lead ? ': ' + lead : ''}`, exercises: l.map(e => line(e, q, w)) };
        workouts.push(work); minutes.push(minutesOf(work)); }); }
    const weekly = Object.fromEntries(Object.keys(G.MUSCLES).map(m => [m, B.week(m)])), gaps = work(B.days, weekly).gaps;
    notes.push(...work(B.days, weekly).says.filter(Boolean));
    if (q.avoidJoints.length || q.avoidMuscles.length) notes.push('Sore or injured areas are left out completely. If the pain stays, see a professional.');
    const plan = { schema: 'gym-plan/1', name: `Proposal: ${kept.length} ${kept.length === 1 ? 'day' : 'days'} a week, ${q.weeks} weeks`, by: 'Gym app', note: [`Made by fixed rules for ${kept.map(i => DAYS[on[i]]).join(', ')}, at most ${q.minutes} minutes.`, `Each week gets a little harder; week ${q.weeks} is light.`, ...notes, 'Training suggestion, not medical advice. If something hurts, stop or swap it.'].join(' '), ...(q.goals.length ? { goals: q.goals } : {}), ...(num(q.goalBodyweight) ? { goalBodyweight: q.goalBodyweight } : {}), made: { ...without(q), on: kept.map(i => on[i]) }, workouts };
    return { plan, on: kept.map(i => on[i]), minutes, weekly, gaps, notes, roles: kept.map(i => B.days[i]).map(l => l.map(e => ({ ex: e.ex, n: e.n, role: e.role, why: e.why }))) };
  }

  // Which muscles get little, and what the plan says about it: [under the minimum, only as assisting muscle].
  function work(days, weekly) {
    const gaps = Object.keys(weekly).filter(m => weekly[m] < RULES.floor), direct = new Set(days.flat().flatMap(e => X(e.ex).main)), only = ['chest', 'lats', 'glutes', 'quads', 'hamstrings'].filter(m => !gaps.includes(m) && !direct.has(m)), names = l => l.map(m => lower(G.MUSCLES[m][0])).join(', ');
    return { gaps, says: [gaps.length ? `Under ${RULES.floor} sets a week: ${names(gaps)}.` : '', only.length ? `Only indirect work: ${names(only)}. No exercise in this plan trains ${only.length > 1 ? 'them' : 'it'} as the main muscle.` : ''] };
  }

  /* ---- an independent look at a finished plan: replays it through the app's own recovery and set counting ---- */
  function check(input, made) {
    const q = clean(input), { plan, on, gaps } = made; if (!plan) return Object.keys(G.LIB).some(id => possible(id, q) && !['mobility', 'jump', 'throw', 'carry', 'grip', 'scap', 'armpush'].includes(X(id).move) && X(id).fatigue < 5 && !SKILLS.includes(id)) ? ['no plan, although something is possible'] : [];
    const bad = G.checkPlan(plan), db = G.emptyDb(), t0 = new Date(2026, 0, 5).getTime(), at = (w, d, h) => t0 + ((w * 7 + d) * 24 + h) * G.HOUR, seen = new Set(), starts = [], totals = [];
    for (const w of plan.workouts) { const [, wk, letter] = w.id.match(/-w(\d+)-([a-f])$/), week = +wk - 1, d = on['abcdef'.indexOf(letter)], t = at(week, d, NOON), mins = minutesOf(w); if (mins > q.minutes) bad.push(`${w.name}: ${mins} minutes`); starts.push({ w, week, t });
      if (new Set(w.exercises.map(e => e.ex)).size !== w.exercises.length) bad.push(`${w.name}: an exercise twice`); if (!w.exercises.length) bad.push(`${w.name}: empty`); totals[week] = (totals[week] || 0) + w.exercises.reduce((s, e) => s + e.sets.length, 0);
      for (const e of w.exercises) { const x = X(e.ex); if (!e.note || !e.note.trim()) bad.push(`${e.ex}: no reason`); if (!canUse(x, q.equipment)) bad.push(`${e.ex}: equipment`); if (x.joints.some(j => q.avoidJoints.includes(j)) || [...x.main, ...x.assist].some(m => q.avoidMuscles.includes(m))) bad.push(`${e.ex}: sore area`); }
      db.sessions.push({ id: w.id, workout: w.id, name: w.name, start: t, end: t + G.HOUR, effort: 7, entries: w.exercises.map(e => ({ ex: e.ex, sets: e.sets.map(s => ({ ...s, done: t + G.HOUR })) })) }); }
    if (on.length < (q.on.length ? Math.min(6, q.on.length) : q.days) && !made.notes.some(n => n.startsWith('Fewer days'))) bad.push('days missing without saying so');
    for (let w = 0; w < q.weeks; w++) { for (const d of on) if (!starts.some(s => s.t === at(w, d, NOON))) bad.push(`week ${w + 1}: no workout on ${DAYS[d]}`); for (const d of q.volleyball) db.activities.push({ id: `v${w}-${d}`, kind: 'volleyball', min: q.volleyMin, effort: q.volleyEffort, at: at(w, d, EVENING) }); if (q.other) for (const d of q.other.days) db.activities.push({ id: `o${w}-${d}`, kind: q.other.kind, min: q.other.min, effort: q.other.effort, at: at(w, d, EVENING) }); }
    if (totals[q.weeks - 1] >= totals[q.weeks - 2]) bad.push('the light week is not lighter');
    const sets = G.weeklySets(db, at(q.weeks - 1, 6, 23), q.weeks).muscles; for (const m in sets) sets[m].forEach((n, w) => { if (n > RULES.cap) bad.push(`week ${w + 1}: ${n} sets for ${m}`); if (w < q.weeks - 1 && n < RULES.floor && !gaps.includes(m)) { seen.has(m) || bad.push(`${m} forgotten without saying so`); seen.add(m); } });
    for (const s of starts) { const n = {}; for (const e of s.w.exercises) if (!['jump', 'throw', 'mobility'].includes(X(e.ex).move)) { for (const m of X(e.ex).main) n[m] = (n[m] || 0) + e.sets.length; for (const m of X(e.ex).assist) n[m] = (n[m] || 0) + e.sets.length / 2; } for (const m in n) if (n[m] > RULES.perSession) bad.push(`${s.w.name}: ${n[m]} sets for ${m}`); if (s.w.exercises.length > RULES.exercises) bad.push(`${s.w.name}: ${s.w.exercises.length} exercises`); }
    for (const s of starts) { const main = {}; for (const e of s.w.exercises) if (!['jump', 'throw', 'mobility'].includes(X(e.ex).move)) for (const m of X(e.ex).main) main[m] = (main[m] || 0) + e.sets.length; const hard = Object.keys(main).filter(m => main[m] > RULES.freeSets); if (!hard.length) continue; const rec = G.recovery(db, s.t), alone = G.recovery({ ...db, activities: [] }, s.t); for (const m of hard) if (alone[m].pct < RULES.recovered || rec[m].pct < RULES.withSport) bad.push(`${s.w.name}: ${m} only ${alone[m].pct}% recovered from lifting, ${rec[m].pct}% with sport`); }
    return [...new Set(bad)];
  }
  // One set less: the last one, or the lightest where the weight rises, so warm-ups go before the heavy set.
  const oneLess = e => { const w = e.sets.map(s => s.kg ?? 0), low = Math.min(...w); e.sets.splice(w.lastIndexOf(low), 1); };
  /* Less time today: takes out, one after another, the set or exercise whose loss costs the week least per minute, until it fits. `others` are the other workouts of the week. Compared with stopping early in scripts/short.mjs. */
  function shorten(w, minutes, others = [], goals = []) {
    const out = { ...w, exercises: w.exercises.map(e => ({ ...e, sets: [...e.sets] })) }, info = ex => X(ex) || { main: [], assist: [], move: '' }, soft = ex => ['jump', 'throw', 'mobility'].includes(info(ex).move), lead = new Set(goals), have = Object.fromEntries(Object.keys(G.MUSCLES).map(m => [m, 0]));
    const each = (e, f) => { if (!soft(e.ex)) { for (const m of info(e.ex).main) f(m, 1); for (const m of info(e.ex).assist) f(m, .5); } }; for (const e of [...others, out].flatMap(v => v.exercises)) each(e, (m, k) => { have[m] += k * e.sets.length; });
    const worth = s => 6 * Math.min(s, RULES.floor) / RULES.floor + 4 * (1 - Math.exp(-s / 6)), loss = (e, n) => { let v = soft(e.ex) ? .3 * n : 0; const by = {}; each(e, (m, k) => { by[m] = k * n; }); for (const m in by) v += worth(have[m]) - worth(have[m] - by[m]); return v + (lead.has(e.ex) ? 6 * n + (n === e.sets.length ? 60 : 0) : 0); };
    while (out.exercises.length > 1 && minutesOf(out) > minutes) { let best = null, low = Infinity; const now = secsLeft(out);
      out.exercises.forEach((e, i) => { for (const n of e.sets.length > 1 ? [1, e.sets.length] : [1]) { const rest = { exercises: out.exercises.flatMap((o, j) => j !== i ? [o] : n === e.sets.length ? [] : [{ ...o, sets: o.sets.slice(0, -n) }]) }, v = loss(e, n) / (now - secsLeft(rest)); if (v < low) { low = v; best = [i, n]; } } });
      const [i, n] = best, e = out.exercises[i]; each(e, (m, k) => { have[m] -= k * n; }); if (n === e.sets.length) out.exercises.splice(i, 1); else oneLess(e); }
    while (out.exercises[0].sets.length > 1 && minutesOf(out) > minutes) oneLess(out.exercises[0]); return out;
  }

  // A swap that went into a plan is a wish for the next one too: the new exercise is favoured, the old one only comes when much is missing without it.
  const wish = (made, from, to) => ({ ...made, liked: [...new Set([...(made.liked || []).filter(id => id !== from), to])], shunned: [...new Set([...(made.shunned || []).filter(id => id !== to), from])] });
  /* Swapping an exercise in a proposal. Only what keeps every rule is offered, most alike first. */
  function swap(input, made, day, from, to) {
    const q = clean({ ...input, on: made.on }), out = JSON.parse(JSON.stringify(made)), e = out.roles[day].find(r => r.ex === from), was = e.was || from, role = ['heavy', 'volume'].includes(e.role) && X(to).unit === 'body' ? 'accessory' : e.role;
    out.plan.made = wish(out.plan.made, from, to); Object.assign(e, { ex: to, was, role, why: to === was ? e.first : `You chose this instead of ${lower(name(was))}.`, first: e.first || e.why }); const letter = 'abcdef'[day]; out.minutes = [];
    for (const w of out.plan.workouts) { const [, wk, l] = w.id.match(/-w(\d+)-([a-f])$/); if (l === letter) { const i = w.exercises.findIndex(o => o.ex === from); w.exercises[i] = line(e, q, wk - 1); const lead = out.roles[day].filter(r => ['heavy', 'volume'].includes(r.role)).slice(0, 2).map(r => lower(name(r.ex))).join(' + '); w.name = w.name.split(':')[0] + (lead ? ': ' + lead : ''); } out.minutes.push(minutesOf(w)); }
    out.weekly = Object.fromEntries(Object.keys(G.MUSCLES).map(m => [m, out.roles.flat().filter(r => !['jump', 'throw', 'mobility'].includes(X(r.ex).move)).reduce((s, r) => s + (X(r.ex).main.includes(m) ? r.n : X(r.ex).assist.includes(m) ? r.n / 2 : 0), 0)]));
    // The sentences about muscles with little work have to stay true.
    const old = work(made.roles, made.weekly).says, now = work(out.roles, out.weekly); for (const [k, t] of now.says.entries()) if (old[k] !== t) { const put = s => s.replace(old[k], t).replace(/ {2,}/g, ' ').trim(); if (old[k] && out.plan.note.includes(old[k])) { out.notes = out.notes.map(put).filter(Boolean); out.plan.note = put(out.plan.note); } else if (t) { out.notes.push(t); out.plan.note += ' ' + t; } } out.gaps = now.gaps; return out;
  }
  function options(input, made, day, from, most = 6) {
    const q = clean({ ...input, on: made.on }), e = made.roles[day].find(r => r.ex === from), soft = x => ['jump', 'throw', 'mobility'].includes(x.move), out = []; let tries = 0;
    for (const a of G.alternatives(from)) { if (out.length >= most || tries >= 16 || a.like < .3) break; if (!X(a.id) || SKILLS.includes(a.id) && ![...q.prefer, ...q.skills].includes(a.id) || !possible(a.id, q) || made.roles[day].some(r => r.ex === a.id) || soft(X(a.id)) !== soft(X(from)) || soft(X(from)) && X(a.id).move !== X(from).move || e.role === 'skill' && !X(a.id).flags.includes('hold')) continue; tries++; if (!check(q, { ...swap(input, made, day, from, a.id), gaps: made.gaps }).length) out.push(a); /* a muscle must not become forgotten through a swap */ }
    return out;
  }
  return { RULES, PLACES, GYM, DAYS, SKILLS, clean, make, check, swap, wish, options, pace, shorten, minutesOf };
});
