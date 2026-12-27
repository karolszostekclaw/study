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
const JA = require('../walk-ja.js').create([['excuse', 'すみません', 'すみません', ['済みません']], ['thanks', 'ありがとうございます', 'ありがとうございます', []], ['time', '今何時ですか', 'いまなんじですか', []], ['what', 'これは何ですか', 'これはなんですか', ['これ何ですか']], ['much', 'これはいくらですか', 'これはいくらですか', ['これいくらですか']], ['water', 'お水をください', 'おみずをください', []], ...['いぬ', 'ねこ', 'さかな', 'とりにく', 'くるま'].map((t, i) => ['w' + i, t, t, []])].map(([id, ja, kana, alt]) => ({ id, en: id, ja, kana, romaji: id, alt })));
test('Japanese: each phrase accepts its own forms and no other phrase', () => {
  for (const p of JA.PHRASES) {
    assert.ok(p.en && p.ja && p.kana && p.romaji, p.id);
    for (const f of [p.ja, p.kana, ...p.alt]) for (const q of JA.PHRASES) assert.equal(JA.matches(q, f), p === q, `${f} against ${q.id}`);
    assert.equal(JA.command(p.ja), null, p.id);
  }
  assert.equal(new Set(JA.PHRASES.map(p => p.id)).size, JA.PHRASES.length);
  assert.equal(JA.matches(JA.PHRASES[0], ''), false); assert.equal(JA.command('ストップ'), 'stop');
});
test('Japanese: due first, then new; again comes back in ten minutes', () => {
  const prog = {}, now = 1e12, first = JA.pick(prog, 5, now).map(p => p.id);
  first.forEach((id, i) => JA.rate(prog, id, i > 0, now));
  const next = JA.pick(prog, 5, now + 11 * 60e3).map(p => p.id);
  assert.equal(next[0], first[0]); assert.ok(next.slice(1).every(id => !first.includes(id)));
  assert.equal(prog[first[1]].d, now + 864e5);
});
test('version: index.html, sw.js and version.json agree, or the app reloads itself', () => {
  const fs = require('node:fs'), read = f => fs.readFileSync(require('node:path').join(__dirname, '..', f), 'utf8'), v = read('index.html').match(/VERSION = '([\d.]+)'/)[1];
  assert.ok(read('sw.js').includes(`'study-${v}'`)); assert.ok(read('version.json').includes(`"${v}"`));
});
const N = require('../notes-core.js');
test('notes: text is escaped and only web links become links', () => {
  const h = N.render('# A <img src=x onerror=1>\n[x](javascript:alert(1)) [y](https://a.b/c_(d)) "q" https://e.f/g.\n`<b>`');
  assert.ok(!/<img|<b>|href="javascript/.test(h)); assert.match(h, /href="https:\/\/a\.b\/c_\(d\)"/); assert.match(h, /href="https:\/\/e\.f\/g"/);
  assert.ok(!/onerror=1>/.test(N.render('[a](https://x.y/"onmouseover="z)')) && !/" ?onmouseover="z/.test(N.render('[a](https://x.y/"onmouseover="z)')));
});
test('notes: tables, nested lists, boxes and wiki links', () => {
  const h = N.render('| a | b |\n|---|---|\n| [[x/Note\\|name]] | **2** |\n\n- one\n  - two\n- [ ] three\n\n1. first\n2. second\n\nend [[p/q/Deep note]]');
  assert.match(h, /<td>name<\/td><td><strong>2<\/strong><\/td>/); assert.match(h, /<li>one\n<ul><li>two\n<\/li><\/ul>/); assert.match(h, /☐ three/); assert.match(h, /<ol><li>first/); assert.match(h, /end Deep note/);
  for (const t of ['ul', 'ol', 'li', 'p', 'table']) assert.equal((h.match(new RegExp('<' + t + '[ >]', 'g')) || []).length, (h.match(new RegExp('</' + t + '>', 'g')) || []).length, t);
});
const PR = require('../pron-core.js');
test('this public repo holds no learning content', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..'), bad = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git', 'vendor', 'tests'].includes(f.name)) continue; const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(mp3|ogg|wav|m4a|opus|pdf|epub|docx?)$/i.test(f.name)) bad.push(p); else if (/\.(js|html|json)$/.test(f.name) && (fs.readFileSync(p, 'utf8').match(/[\u3040-\u30ff]/g) || []).length > 60) bad.push(p + ' (Japanese text)'); } })(root);
  assert.deepEqual(bad, []);
});
test('pronunciation: finds pitch, spots a flat voice, copes with silence', () => {
  /* A made-up voice: a rich tone per beat whose colour also changes, so that beats can be lined up. */
  const voice = (st, base, beat, rate = 24000) => { const x = new Float32Array(Math.round((st.length * beat + .5) * rate)); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / rate - .25, k = Math.floor(t / beat); if (k < 0 || k >= st.length) continue; ph += base * 2 ** (st[k] / 12) / rate; const f = [700, 350, 500, 900, 400][k % 5]; for (let h = 1; h < 20; h++) x[i] += Math.sin(2 * Math.PI * h * ph) * .05 / h * (1 + 6 * Math.exp(-(((h * base - f) / 200) ** 2))); } return x; };
  const st = [-4, 0, 3, 3, -3], morae = st.map((s, i) => ['x', .25 + i * .15, .4 + i * .15, Math.log(200) + s * Math.LN2 / 12, i === 3 ? 1 : 0]), model = { x: voice(st, 200, .15), rate: 24000, morae };
  for (const base of [95, 120, 220, 320]) { const f = [...PR.pitch(PR.resample(voice([0, 0, 0, 0, 0], base, .15), 24000)).f0].filter(Boolean); f.sort((a, b) => a - b); assert.ok(Math.abs(f[f.length >> 1] / base - 1) < .03, base + ' ' + f[f.length >> 1]); }
  const good = PR.compare(model, voice(st, 110, .19), 24000), flat = PR.compare(model, voice([0, 0, .3, 0, 0], 110, .19), 24000);
  assert.ok(good.ok && good.same > .8 && good.size > .7, JSON.stringify([good.same, good.size])); assert.match(PR.verdict(good).title, /by ear/); assert.match(PR.verdict(flat).title, /flatter/);
  assert.equal(PR.compare(model, new Float32Array(24000), 24000).ok, false); assert.match(PR.verdict({ ok: false, why: 'quiet' }).title, /could not hear/);
});
