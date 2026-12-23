const test = require('node:test'), assert = require('node:assert'), B = require('../board/core.js'), W = require('../walk-core.js');
const T = (o = {}) => B.makeTask(Object.assign({ id: 't261223-aaaa', title: 'x', status: 'ready' }, o), 'bolek', 1000);
test('claim respects owners and finished tasks', () => {
  assert.equal(B.apply(T(), { type: 'claim' }, 'antigravity', 2).owner, 'antigravity');
  assert.throws(() => B.apply(T({ owner: 'bolek' }), { type: 'claim' }, 'antigravity', 2), /belongs to bolek/);
  assert.throws(() => B.apply(B.apply(T(), { type: 'move', status: 'done' }, 'karol', 2), { type: 'claim' }, 'bolek', 3), /already done/);
});
test('question is cleared by an answer and logged', () => {
  const a = B.apply(T(), { type: 'ask', text: 'A or B?' }, 'bolek', 2); assert.equal(B.questions([a]).length, 1);
  const b = B.apply(a, { type: 'answer', text: 'A' }, 'karol', 3); assert.equal(b.question, null); assert.match(b.log.at(-1).text, /A$/);
});
test('today hides blocked, inbox and other people\'s tasks', () => {
  const a = T({ id: 't261223-aaaa', owner: 'karol' }), b = T({ id: 't261223-bbbb', owner: 'karol', blockedBy: ['t261223-aaaa'] }), c = T({ id: 't261223-cccc', owner: 'bolek' }), d = T({ id: 't261223-dddd', owner: 'karol', status: 'inbox' });
  assert.deepEqual(B.today([a, b, c, d], 'karol').map(t => t.id), ['t261223-aaaa']);
  assert.deepEqual(B.today([B.apply(a, { type: 'move', status: 'done' }, 'karol', 5), b], 'karol').map(t => t.id), ['t261223-bbbb']);
});
test('invalid tasks are rejected', () => { assert.throws(() => T({ title: ' ' })); assert.throws(() => T({ owner: 'mallory' })); assert.throws(() => T({ link: 'javascript:alert(1)' })); assert.throws(() => T({ blockedBy: ['t261223-aaaa'] })); });
test('routine ticks toggle and count over seven days', () => {
  const now = new Date(2026, 11, 23, 12).getTime(), r = { id: 'a', days: [] }; let l = B.tick({}, '2026-12-23', 'a', true, 'karol', 1); l = B.tick(l, '2026-12-10', 'a', true, 'karol', 1);
  assert.deepEqual(B.week(r, l, now), { due: 7, done: 1 }); assert.deepEqual(B.tick(B.tick({}, 'd', 'a', true, 'k', 1), 'd', 'a', false, 'k', 2), {});
});
test('voice replies: commands only when short', () => {
  assert.equal(W.parseCommand('Got it.'), 'good'); assert.equal(W.parseCommand('again'), 'again'); assert.equal(W.parseCommand('stop'), 'stop');
  assert.equal(W.parseCommand('you add the squared weights again and again as a penalty'), null);
  assert.equal(W.parseAnswer("I don't know"), 'skip'); assert.equal(W.parseAnswer('yes it is convex'), null);
  assert.equal(W.parseAnswer('good'), null);
});
test('session puts overdue cards first and ignores unspeakable ones', () => {
  const D = W.parseDeck('=== a | la | def | A | s\nbody: x\nsay: x\n=== b | la | def | B | s\nbody: x\nsay: x\n=== c | la | def | C | s\nbody: $x$\n');
  assert.deepEqual(W.pickSession(D, { p: { b: { d: 5, l: 1 } } }, 5, 10).map(c => c.id), ['b', 'a']);
  const st = {}; W.rate(st, 'a', true, 1e12); assert.equal(st.p.a.b, 1); assert.equal(st.p.a.d - 1e12, 864e5); W.rate(st, 'a', false, 1e12); assert.equal(st.p.a.b, 0);
});
test('a bad marking reply falls back to the card text', () => {
  assert.deepEqual(W.readMark({ verdict: 'great' }, { say: 'S' }), { verdict: null, spoken: 'S' });
  assert.equal(W.readMark({ verdict: 'good', spoken: 'Yes, $x$ **is**.' }, { say: 'S' }).spoken, 'Yes, x is .');
  assert.ok(W.chunks('word '.repeat(200)).every(c => c.length <= 180));
});
