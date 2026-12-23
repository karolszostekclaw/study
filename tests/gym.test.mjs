import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { JSDOM, VirtualConsole } from 'jsdom';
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
  assert.equal(Math.round(G.e1rm({ kg: 105, reps: 3, rpe: 9 })), 118); assert.equal(G.e1rm({ kg: 140, reps: 1, rpe: 10 }), 140); assert.equal(Math.round(G.e1rm({ kg: 100, reps: 3, rpe: 8.5 })), 114); assert.equal(G.e1rm({ kg: 0, reps: 5 }), null);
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
  w.eval(read('core.js')); w.eval(read('app.js')); const $ = s => w.document.querySelector(s), click = s => { const e = $(s); assert.ok(e, 'missing ' + s); assert.ok(!e.disabled, 'disabled ' + s); e.click(); };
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
