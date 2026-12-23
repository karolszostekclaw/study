import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { JSDOM, VirtualConsole } from 'jsdom';
const G = createRequire(import.meta.url)('../gym/core.js'), read = f => fs.readFileSync(new URL('../gym/' + f, import.meta.url), 'utf8'), H = G.HOUR, NOW = Date.parse('2026-12-23T18:00:00');
const PLAN = { schema: 'gym-plan/1', name: 'Test plan', by: 'Bolek', note: 'Go <b>easy</b>', exercises: { 'sled-push': { name: 'Sled push', main: ['quads'], unit: 'kg', step: 5 } }, workouts: [{ id: 'a', name: 'Day A', exercises: [
  { ex: 'high-bar-squat', rest: 180, sets: [{ reps: 5, kg: 100, rpe: 8 }, { reps: 5, kg: 100, rpe: 8 }] }, { ex: 'pull-up', sets: [{ reps: 6 }] }, { ex: 'planche', sets: [{ secs: 20 }] }, { ex: 'sled-push', sets: [{ reps: 10, kg: 50 }] }] }] };
const session = (hoursAgo, ex, n, rpe = 8, kg = 100, reps = 5) => ({ id: G.uid(), workout: 'a', name: 'A', start: NOW - hoursAgo * H, end: NOW - hoursAgo * H + H, effort: 7, entries: [{ ex, planned: 0, sets: Array.from({ length: n }, () => ({ reps, kg, rpe, done: NOW - hoursAgo * H })) }] });
const db = o => ({ ...G.emptyDb(), ...o });

test('plans: a good one passes, broken ones explain why', () => {
  assert.deepEqual(G.checkPlan(PLAN), []); const bad = f => { const p = structuredClone(PLAN); f(p); return G.checkPlan(p).join(' '); };
  assert.match(bad(p => { p.workouts[0].exercises[0].ex = 'nope'; }), /unknown/); assert.match(bad(p => { p.workouts[0].exercises[0].sets[0].kg = '100'; }), /limits/); assert.match(bad(p => { p.exercises['sled-push'].main = ['wings']; }), /muscle/); assert.match(bad(p => { p.exercises.x = null; }), /name/); assert.match(bad(p => { p.workouts.push(p.workouts[0]); }), /twice/);
  assert.match(G.readFile('{').error, /JSON/); assert.equal(G.readFile('```json\n' + JSON.stringify(PLAN) + '\n```').kind, 'plan'); assert.match(G.readFile('{"schema":"gym-backup/1","sessions":[{}]}').error, /damaged/); assert.match(G.readFile('null').error, /Unknown/);
});
test('sessions: prefill, weight carry-over, order', () => {
  const s = G.startSession({ id: 'a', name: 'A', exercises: [{ ex: 'bench-press', sets: [{ reps: 5 }, { reps: 5 }, { reps: 5 }] }, { ex: 'dip', sets: [{ reps: 5 }] }] }, [session(72, 'bench-press', 2, 8, 90)], NOW), e = s.entries[0];
  assert.deepEqual(e.sets.map(x => x.kg), [90, 90, 90]); e.sets[0].done = 2; G.setValue(e, 1, 'kg', 92.5); assert.deepEqual(e.sets.map(x => x.kg), [90, 92.5, 92.5]); s.entries[1].sets[0].done = 1;
  assert.deepEqual(G.actualOrder(s).map(o => [o.ex, o.planned]), [['dip', 1], ['bench-press', 0]]); assert.equal(Math.round(G.e1rm({ kg: 100, reps: 5, rpe: 8 })), 123); assert.equal(G.e1rm({ kg: 100, reps: 20 }), null);
});
test('recovery: falls after training, returns with time, learns from soreness', () => {
  const at = (h, extra = {}) => G.recovery(db({ sessions: [session(h, 'high-bar-squat', 5)], ...extra }), NOW); const a = at(1), b = at(48), c = at(96);
  assert.ok(a.quads.pct < b.quads.pct && b.quads.pct < c.quads.pct); assert.ok(a.quads.pct < a.hamstrings.pct); assert.equal(a.chest.pct, 100); assert.ok(c.quads.pct > 90);
  const sore = at(48, { checkins: { x: { at: NOW - H, sore: { quads: 3 } } } }), fine = at(48, { checkins: { x: { at: NOW - H, sore: {} } } }); assert.ok(sore.quads.pct < b.quads.pct && fine.quads.pct > b.quads.pct); assert.ok(sore.quads.speed > 1 && fine.quads.speed < 1);
  const v = G.recovery(db({ activities: [{ id: '1', kind: 'volleyball', min: 90, effort: 8, at: NOW - H }] }), NOW); assert.ok(v.calves.pct < 90 && v.triceps.pct === 100);
  assert.equal(G.recovery(db({ sessions: [session(-5, 'high-bar-squat', 5)] }), NOW).quads.pct, 100, 'the future does not count');
});
test('readiness: waits for a baseline, then compares with your own normal', () => {
  const cs = {}; for (let i = 1; i <= 10; i++) cs['2026-12-' + String(23 - i).padStart(2, '0')] = { rhr: 50 + i % 2, hrv: 60 }; const day = '2026-12-23', r = x => G.readiness({ ...cs, [day]: { sleepH: 8, energy: 4, ...x } }, day);
  assert.ok(r({ rhr: 60 }).score < r({ rhr: 50 }).score); assert.equal(G.readiness({ [day]: { sleepH: 8, rhr: 50 } }, day).score, 100); assert.match(G.readiness({ [day]: { rhr: 50 } }, day).waiting[0], /0 of 7/); assert.equal(G.readiness({ [day]: { rhr: 50 } }, day).score, null); assert.equal(G.readiness({}, day), null);
  assert.equal(G.trainingLoad(db({ sessions: [session(24, 'dip', 1)] }), NOW).week, 420); assert.equal(G.trainingLoad(db({ sessions: [session(24, 'dip', 1)] }), NOW).usual, null);
});
test('goals: the RPE chart, bodyweight and progress', () => {
  assert.equal(Math.round(G.e1rm({ kg: 50, reps: 3, rpe: 9 })), 56); assert.equal(G.e1rm({ kg: 140, reps: 1, rpe: 10 }), 140); assert.equal(Math.round(G.e1rm({ kg: 100, reps: 3, rpe: 8.5 })), 114); assert.equal(G.e1rm({ kg: 0, reps: 5 }), null);
  const plan = { ...PLAN, goals: [{ ex: 'high-bar-squat', xbw: 3 }, { ex: 'bench-press', kg: 150 }] }; assert.deepEqual(G.checkPlan(plan), []); assert.match(G.checkPlan({ ...PLAN, goals: [{ ex: 'nope', kg: 1 }] }).join(), /goal/);
  const d = db({ plan, sessions: [session(24, 'high-bar-squat', 1, 10, 117, 1)] }); assert.equal(G.goals(d, NOW)[0].target, null); d.checkins['2026-12-20'] = { bw: 78 }; assert.deepEqual([G.goals(d, NOW)[0].target, G.goals(d, NOW)[0].pct, G.goals(d, NOW)[1].best], [234, 50, null]);
});
test('files: backups merge without duplicates, signals keep typed values', () => {
  const d = db({ plan: PLAN, sessions: [session(24, 'dip', 1)], checkins: { '2026-12-23': { at: NOW, rhr: 48, typed: ['rhr'] } } }), f = G.readFile(JSON.stringify(G.exportFile(d, NOW))); assert.equal(f.kind, 'backup'); assert.equal(G.applyFile(d, f).sessions.length, 1); assert.equal(G.applyFile(G.emptyDb(), f).sessions.length, 1);
  const s = G.applyFile(d, G.readFile(JSON.stringify({ schema: 'gym-signals/1', days: [{ date: '2026-12-23', rhr: 55, sleepH: 7.2 }] }))); assert.deepEqual([s.checkins['2026-12-23'].rhr, s.checkins['2026-12-23'].sleepH], [48, 7.2]); assert.equal(G.applyFile(d, { kind: 'plan', file: PLAN }).sessions.length, 1);
});

function open(stored) {
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(read('index.html').replace(/<script src="[^"]*"><\/script>/g, ''), { url: 'https://example.test/gym/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc }), w = dom.window;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; }; w.confirm = () => true; if (stored) w.localStorage['gym-v1'] = stored;
  w.eval(read('core.js')); w.eval(read('body.js')); w.eval(read('app.js')); const $ = s => w.document.querySelector(s), click = s => { const e = $(s); assert.ok(e, 'missing ' + s); assert.ok(!e.disabled, 'disabled ' + s); e.click(); };
  return { w, $, click, errors, text: () => $('#main').textContent, data: () => JSON.parse(w.localStorage['gym-v1']), submit: (vals = {}) => { for (const [k, v] of Object.entries(vals)) $('#f').elements[k].value = v; $('#f').requestSubmit(); }, tick: ms => new Promise(r => setTimeout(r, ms)) };
}
test('screens: a whole workout, with a reload in the middle', async t => {
  let a = open(); t.after(() => a.w.close());
  a.click('[data-act=import]'); a.submit({ v: JSON.stringify(PLAN) }); await a.tick(20); assert.match(a.$('#dlg').textContent, /Day A \(4 exercises\)/); a.click('#ok');
  a.click('[data-start=a]'); assert.match(a.text(), /High-bar squat.*Set 1 of 2/s); a.click('[data-step="kg:2.5"]'); a.click('[data-step="reps:-1"]'); a.click('[data-rpe="9"]'); a.click('[data-act=done]');
  let e = a.data().active.entries[0]; assert.deepEqual([e.sets[0].kg, e.sets[0].reps, e.sets[0].rpe, e.sets[1].kg, e.sets[0].plan.kg], [102.5, 4, 9, 102.5, 100]); assert.match(a.$('#timer').textContent, /^(3:00|2:59)$/); a.click('[data-rest="30"]'); assert.match(a.$('#timer').textContent, /^3:(30|29)$/);
  const saved = a.w.localStorage['gym-v1']; a.w.close(); a = open(saved); assert.match(a.text(), /Set 2 of 2/); assert.ok(a.$('#timer'), 'the rest timer survives a reload');
  a.click('[data-go="1"]'); a.click('[data-type=kg]'); a.submit({ v: '7,5' }); a.click('[data-act=done]'); assert.equal(a.data().active.entries[1].sets[0].kg, 7.5); assert.match(a.text(), /Planche/);
  a.click('[data-act=done]'); assert.equal(a.data().active.entries[2].sets[0].secs, 20); assert.match(a.text(), /Sled push/);
  a.click('[data-menu="3"]'); a.click('[data-m=swap]'); a.$('#q').value = 'leg press'; a.$('#q').oninput(); a.click('[data-pick="leg-press"]'); assert.deepEqual([a.data().active.entries[3].ex, a.data().active.entries[3].swappedFrom, a.data().active.entries[3].planned], ['leg-press', 'sled-push', 3]);
  a.click('[data-act=done]'); assert.equal(a.data().active.entries[3].sets[0].done, null, 'asks for a missing weight first'); a.submit({ v: '120' }); a.click('[data-act=done]'); assert.match(a.text(), /High-bar squat.*Set 2 of 2/s, 'returns to what was left');
  a.click('[data-set="0"]'); a.click('[data-step="reps:1"]'); a.click('[data-act=edited]'); assert.equal(a.data().active.entries[0].sets[0].reps, 5); a.click('[data-act=done]'); a.click('[data-act=finish]'); a.submit({ effort: '8', note: 'Knee <img src=x onerror=boom>' });
  const d = a.data(); assert.equal(d.active, null); assert.equal(d.sessions[0].effort, 8); assert.match(a.text(), /Estimated 1-rep max/); assert.equal(a.w.document.querySelectorAll('main img, dialog img').length, 0);
  a.click('nav [data-v=recovery]'); assert.match(a.text(), /Quads.*about \d\d%/s); a.click('[data-act=checkin]'); a.submit({ sleepH: '7,5', energy: '4', 's-quads': '2' }); assert.match(a.text(), /Readiness \d+/); const day = G.dayKey(Date.now()); assert.deepEqual([a.data().checkins[day].sleepH, a.data().checkins[day].sore], [7.5, { quads: 2 }]);
  a.click('nav [data-v=plan]'); assert.match(a.text(), /Go <b>easy<\/b>/); a.click('nav [data-v=train]'); a.click('[data-act=activity]'); a.submit({ kind: 'volleyball', min: '60', effort: '7' }); assert.equal(a.data().activities.length, 1);
  a.click('[data-start=a]'); assert.match(a.text(), /Last time.*102\.5 × 5 @9/s); a.click('[data-act=discard]'); assert.equal(a.data().active, null); assert.equal(a.data().sessions.length, 1); a.click('[data-start=""]'); a.click('[data-pick="plank"]'); assert.match(a.text(), /Plank/); assert.deepEqual(a.errors, []);
});
test('screens: unreadable saved data is never overwritten', t => { const a = open('{oops'); t.after(() => a.w.close()); a.click('[data-start=""]'); assert.equal(a.w.localStorage['gym-v1'], '{oops'); assert.match(a.$('#toast').textContent, /could not be read/); });
test('offline copy: the version in sw.js matches the app files', () => { const r = spawnSync(process.execPath, [new URL('../scripts/stamp.mjs', import.meta.url).pathname, '--check'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); });
test('screens: a reload returns to the exercise you were on, and a workout keeps its local date', t => {
  let a = open(); t.after(() => a.w.close()); a.w.localStorage['gym-v1'] = JSON.stringify(db({ plan: PLAN })); const saved = a.w.localStorage['gym-v1']; a.w.close(); a = open(saved);
  a.click('[data-start=a]'); assert.ok(Number.isFinite(a.data().active.tz)); a.click('[data-go="2"]'); const mid = a.w.localStorage['gym-v1']; a.w.close(); a = open(mid); assert.match(a.text(), /^\s*Planche/);
  a.w.close(); const s = session(24, 'dip', 1); s.start = Date.UTC(2020, 0, 1, 23, 30); s.end = s.start + H; s.tz = 60; a = open(JSON.stringify(db({ sessions: [s] }))); a.click('nav [data-v=history]'); assert.match(a.text(), /2 Jan 2020/, 'shown as it was where it happened');
});
test('progress: max per workout, hard sets per week, goals against the 90 days before', t => {
  const plan = { ...PLAN, goals: [{ ex: 'bench-press', kg: 150 }] }, d = db({ plan, sessions: [session(24 * 120, 'bench-press', 1, 10, 90, 1), session(24 * 9, 'bench-press', 3, 10, 95, 1), session(48, 'bench-press', 4, 8, 100, 1), session(49, 'pull-up', 2, 10, 10, 1), session(50, 'high-bar-squat', 2, 5)] });
  assert.deepEqual(G.maxSeries(d, 'bench-press').map(p => Math.round(p.v)), [90, 95, 108]); assert.deepEqual(G.maxSeries(d, 'pull-up'), [], 'unknown bodyweight'); d.checkins['2026-12-01'] = { bw: 70 }; assert.deepEqual(G.maxSeries(d, 'pull-up').map(p => p.v), [80]);
  const g = G.goals(d, NOW)[0]; assert.deepEqual([Math.round(g.best), g.before], [108, 90]);
  const w = G.weeklySets(d, NOW, 3); assert.equal(new Date(w.from[2]).getDay(), 1); assert.deepEqual(w.muscles.chest, [0, 3, 4], 'Wednesday 23 December: two days ago is this week'); assert.deepEqual([w.muscles.triceps[2], w.muscles.quads[2]], [2, 0], 'half for assisting, nothing for RPE 5');
  const a = open(JSON.stringify({ ...d, sessions: d.sessions.map(s => ({ ...s, start: s.start + Date.now() - NOW, end: s.end + Date.now() - NOW })) })); t.after(() => a.w.close()); a.click('nav [data-v=history]'); assert.match(a.text(), /\+18 kg against the 90 days before/); assert.match(a.text(), /about 108 kg/); assert.equal(a.w.document.querySelectorAll('#chart circle').length, 3); a.click('[data-range="0"]'); assert.equal(a.w.document.querySelectorAll('#chart circle').length, 4); assert.deepEqual(a.errors, []);
});
test('recovery model: size against published times, slow learning, late soreness', () => {
  const pct = (ex, h, rpe, m) => G.recovery(db({ sessions: [session(h, ex, 5, rpe)] }), NOW)[m].pct; assert.ok(Math.abs(pct('bench-press', 48, 8, 'chest') - 90) <= 3); assert.ok(Math.abs(pct('high-bar-squat', 72, 8, 'quads') - 90) <= 3); assert.ok(pct('high-bar-squat', 48, 6, 'quads') > pct('high-bar-squat', 48, 10, 'quads') + 10, 'going to failure costs more');
  const planned = session(24, 'bench-press', 5, null); for (const q of planned.entries[0].sets) q.plan = { rpe: 5 }; assert.ok(G.recovery(db({ sessions: [planned] }), NOW).chest.pct > pct('bench-press', 24, 8, 'chest'), 'uses the target when no RPE was logged');
  const none = h => ({ checkins: { a: { at: NOW - h * H, sore: {} } } }), base = db({ sessions: [session(30, 'high-bar-squat', 5)] }); assert.equal(G.recovery({ ...base, ...none(16) }, NOW).quads.pct, G.recovery(base, NOW).quads.pct, 'no soreness after 14 hours changes nothing'); assert.ok(G.recovery({ ...base, ...none(4) }, NOW).quads.pct > G.recovery(base, NOW).quads.pct);
  const many = {}; for (let h = 1; h <= 70; h += 6) many['c' + h] = { at: NOW - h * H, sore: { quads: 3 } }; assert.equal(G.recovery(db({ sessions: [session(96, 'high-bar-squat', 5)], checkins: many }), NOW).quads.speed, 1.04, 'one training teaches once');
});
test('accuracy: predictions use only what was known then, and both kinds of outcome are scored', t => {
  const sessions = [], checkins = {}; for (let i = 0; i < 12; i++) { const h = 24 * (60 - i * 5) + (i % 2 ? 80 : 0); sessions.push(session(h, 'bench-press', 10, 9, i % 2 ? 95 : 100)); checkins['2026-10-' + (10 + i)] = { at: NOW - (h - 26) * H, sore: i % 3 ? {} : { chest: 2 } }; }
  const d = db({ sessions, checkins }), a = G.accuracy(d, NOW); assert.equal(a.soreness.n % 3, 0); assert.ok(a.soreness.n >= 20); assert.ok(a.recovery.below.n >= 5 && a.recovery.above.n >= 5); assert.ok(a.recovery.below.change < 0 && a.recovery.above.change > 0, JSON.stringify(a.recovery)); assert.equal(a.readiness.below.n, 0);
  const cut = NOW - 24 * 20 * H - H, early = { ...d, sessions: sessions.filter(s => s.start < cut), checkins: Object.fromEntries(Object.entries(checkins).filter(([, c]) => c.at < cut)) }; assert.deepEqual(G.accuracy(d, cut), G.accuracy(early, cut), 'later data does not change earlier scores');
  const empty = G.accuracy(db({}), NOW); assert.deepEqual([empty.soreness.n, empty.soreness.right, empty.recovery.below.change], [0, null, null]);
  const o = open(JSON.stringify(d)); t.after(() => o.w.close()); o.click('nav [data-v=recovery]'); assert.match(o.text(), /How right has this been\?/); assert.match(o.text(), /Always guessing "None" would be right \d+%/); assert.deepEqual(o.errors, []);
});
test('readiness: three days of HRV count together, how you feel counts most', () => {
  const cs = {}; for (let i = 3; i <= 14; i++) cs['2026-12-' + String(23 - i).padStart(2, '0')] = { hrv: 58 + i % 5 }; const day = '2026-12-23', score = o => G.readiness({ ...cs, ...o }, day).score;
  assert.ok(score({ [day]: { hrv: 40 }, '2026-12-22': { hrv: 60 }, '2026-12-21': { hrv: 60 } }) > score({ [day]: { hrv: 40 }, '2026-12-22': { hrv: 40 }, '2026-12-21': { hrv: 40 } }), 'one bad night is not a trend'); const f = o => G.readiness({ [day]: o }, day).score; assert.ok(f({ sleepH: 8, energy: 1 }) < f({ sleepH: 4, energy: 5 }));
});
test('backup: a workout in progress is included and can go on on another phone', t => {
  const d = db({}); d.active = G.startSession({ id: 'w', name: 'Demo', exercises: [{ ex: 'bench-press', sets: [{ reps: 5, kg: 40 }, { reps: 5, kg: 40 }] }] }, [], NOW); assert.equal(G.exportFile(d, NOW).active, undefined, 'nothing done yet');
  d.active.entries[0].sets[0].done = NOW; d.active.rest = { from: NOW, secs: 60 }; const text = JSON.stringify(G.exportFile(d, NOW)), r = G.readFile(text); assert.equal(r.kind, 'backup');
  const got = G.applyFile(db({}), r, NOW); assert.equal(got.active.id, d.active.id); assert.equal(G.doneSets(got.active).length, 1); assert.equal(got.active.rest, undefined);
  const busy = { ...db({}), active: { id: 'mine', start: NOW, entries: [] } }; assert.equal(G.applyFile(busy, r, NOW).active.id, 'mine', 'never replaces your own');
  const finished = { ...d.active, end: NOW }; assert.equal(G.applyFile({ ...db({}), sessions: [finished] }, r, NOW).active, null, 'already finished here');
  assert.equal(G.applyFile(d, { kind: 'backup', file: { sessions: [finished] } }, NOW).sessions.length, 0, 'not twice');
  assert.match(G.readFile(JSON.stringify({ schema: 'gym-backup/1', sessions: [], active: { id: 'x' } })).error, /damaged/);
  const o = open(JSON.stringify(got)); t.after(() => o.w.close()); assert.match(o.text(), /Set 2 of 2/); assert.deepEqual(o.errors, []);
});
test('finish: a forgotten workout ends at its last set', () => {
  const s = { start: NOW, entries: [{ ex: 'bench-press', sets: [{ done: NOW + 30 * 60e3 }, { done: null }] }] }; assert.equal(G.endOf(s, NOW + 80 * 60e3), NOW + 80 * 60e3); assert.equal(G.endOf(s, NOW + 14 * H), NOW + 30 * 60e3);
});
test('check-in: a later edit keeps the time of the soreness report', t => {
  const day = G.dayKey(Date.now()), at = Date.now() - 1000, o = open(JSON.stringify({ ...G.emptyDb(), checkins: { [day]: { at, sore: { quads: 2 }, typed: [] } } })); t.after(() => o.w.close());
  const saved = () => JSON.parse(o.w.localStorage.getItem('gym-v1')).checkins[day], send = () => o.w.document.querySelector('#f').dispatchEvent(new o.w.Event('submit', { bubbles: true, cancelable: true }));
  o.click('[data-act=checkin]'); o.w.document.querySelector('[name=bw]').value = '70'; send(); assert.deepEqual([saved().at, saved().bw], [at, 70]);
  o.click('[data-act=checkin]'); o.w.document.querySelector('[name=s-quads]').value = '1'; send(); assert.ok(saved().at > at);
});
test('speed: three years of training stay quick', () => {
  const d = db({}); for (let i = 1095; i > 0; i--) { const at = NOW - i * 24 * H; d.checkins[G.dayKey(at)] = { at, sleepH: 7, energy: 3, rhr: 50 + i % 4, hrv: 60 + i % 5, sore: { quads: i % 3 } }; if (i % 2) d.sessions.push({ id: 's' + i, start: at, end: at + H, effort: 7, entries: Object.keys(G.LIB).slice(0, 8).map((ex, k) => ({ ex, planned: k, sets: Array.from({ length: 4 }, () => ({ plan: {}, reps: 5, kg: 60, rpe: 8, done: at + k })) })) }); }
  const t0 = performance.now(); assert.ok(G.accuracy(d, NOW).soreness.n > 500); const ms = performance.now() - t0; assert.ok(ms < 2000, Math.round(ms) + ' ms; it was 10 seconds and more');
});
test('goals: a bodyweight to aim for, and lifts where bodyweight counts', t => {
  const plan = { ...PLAN, goalBodyweight: 60, goals: [{ ex: 'bench-press', xbw: 2 }, { ex: 'dip', xbw: 1.5 }] }; assert.deepEqual(G.checkPlan(plan), []); assert.match(G.checkPlan({ ...plan, goalBodyweight: 5 }).join(), /goalBodyweight/);
  const d = db({ plan, sessions: [session(24 * 100, 'dip', 1, 10, 0, 1), session(24, 'dip', 1, 10, 13, 1), session(24 * 400, 'dip', 1, 10, 50, 1)] }); assert.deepEqual([G.goals(d, NOW)[1].target, G.goals(d, NOW)[1].best], [90, null], 'no weight known yet');
  d.checkins['2026-12-20'] = { at: NOW, bw: 50 }; const [a, b] = G.goals(d, NOW); assert.equal(a.target, 120, 'not the weight of today'); assert.deepEqual([b.target, b.best, b.before, b.pct], [90, 63, 50, 70]);
  const o = open(JSON.stringify(d)); t.after(() => o.w.close()); o.click('nav [data-v=history]'); assert.match(o.text(), /Bodyweight included/); assert.match(o.text(), /bodyweight of 60 kg/); assert.deepEqual(o.errors, []);
});
test('muscle drawing: every muscle is on it, coloured like the list', t => {
  const at = Date.now() - H, s = { ...session(0, 'high-bar-squat', 6, 10), start: at, end: at + 1 }; s.entries[0].sets.forEach(q => { q.done = at; }); const o = open(JSON.stringify(db({ sessions: [s] }))); t.after(() => o.w.close()); o.click('nav [data-v=recovery]');
  assert.deepEqual([...o.w.Body.muscles].sort(), Object.keys(G.MUSCLES).sort()); const css = m => [...o.w.document.querySelectorAll(`#body [data-m=${m}]`)].map(e => e.getAttribute('class')); assert.ok(css('quads').length >= 2 && css('quads').every(c => /low|mid/.test(c)), 'both legs'); assert.ok(css('chest').every(c => /none/.test(c)));
  assert.match(o.w.document.querySelector('#which').textContent, /^(Quads|Glutes): about \d+%/, 'starts with the least recovered'); assert.deepEqual(o.errors, []);
});
