// Clicks through the screens in jsdom with a fake GitHub, voice and microphone. Layout is not tested here.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { JSDOM, VirtualConsole } from 'jsdom';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
function open(file, scripts, query = '') {
  const errors = [], vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(e.message)); vc.on('error', e => errors.push(String(e)));
  const html = read(file).replace(/<script src="[^"]*"[^>]*><\/script>/g, '');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script>[\s\S]*?<\/script>/g, ''), { url: 'https://example.test/' + file + query, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc }), w = dom.window;
  Object.assign(w, { Response, TextEncoder, TextDecoder, fetch: async () => { throw new TypeError('no network in tests'); } });
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  if (file === 'walk.html') w.Blob = Blob;   // jsdom's own Blob cannot be read back
  w.eval(read('tests/mock.js')); return { w, errors, run() { scripts.forEach(s => w.eval(read(s))); }, inline };
}
test('Board: tick, conflict, answer, routine, offline, columns', async t => {
  const { w: window, errors, run } = open('board/index.html', ['board/core.js', 'board/store.js', 'board/app.js']); run();
  t.after(() => window.close());
  const { document, navigator, localStorage, Event } = window;

  const w = ms => new Promise(r => setTimeout(r, ms)), $ = s => document.querySelector(s), out = {}, M = window.__mock, T = id => JSON.parse(M.files['board/tasks/' + id + '.json']);
  await w(1200);
  out.today = [...document.querySelectorAll('.item b')].map(x => x.textContent); out.question = $('.ask b').textContent; out.status0 = $('#status').textContent;
  // another writer changes the same file while the tick is being saved
  M.race = p => { const t = JSON.parse(M.files[p]); t.log.push({ at: 5, by: 'antigravity', text: 'parallel note' }); M.files[p] = JSON.stringify(t); };
  $('[data-done="t261223-one1"]').click(); await w(50); out.optimistic = $('[data-done="t261223-one1"]').getAttribute('aria-checked'); await w(2500);
  out.raced = { status: T('t261223-one1').status, keptNote: T('t261223-one1').log.some(l => l.text === 'parallel note') };
  out.unblocked = [...document.querySelectorAll('.item b')].map(x => x.textContent);
  const f = $('.ask'); f.elements.text.value = 'CTL-4100, zażółć'; f.requestSubmit(); await w(1500); out.answer = { q: T('t261223-ask3').question, last: T('t261223-ask3').log.at(-1) .text, by: T('t261223-ask3').log.at(-1).by };
  $('[data-tick]').click(); await w(1500); const lf = Object.keys(M.files).find(k => k.startsWith('board/log/')); out.routine = [lf, Object.values(JSON.parse(M.files[lf]))[0]['study-cards'].by, $('.item [data-tick]').getAttribute('aria-checked')];
  $('#quick').elements.title.value = 'Buy <b>switches</b>'; $('#quick').requestSubmit(); await w(1500); const n = Object.values(M.files).filter(x => x.includes('Buy <b>')).map(x => JSON.parse(x))[0]; out.added = [n.status, n.owner, n.title];
  // offline: keep the change on the device, then send it
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); $('[data-done="t261223-two2"]').click(); await w(900); out.offline = [$('#status').textContent, T('t261223-two2').status, JSON.parse(localStorage['board-queue-v1']).length];
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true }); window.dispatchEvent(new Event('online')); await w(1500); out.back = [T('t261223-two2').status, JSON.parse(localStorage['board-queue-v1']).length, $('#status').textContent];
  $('nav [data-v=board]').click(); await w(200); out.cols = [...document.querySelectorAll('.col h2')].map(x => x.textContent.trim()); out.xss = window.__xss || 'safe';
  $('.cardb[data-open="t261223-ask3"]').click(); await w(200); out.dialog = $('#dt').textContent; $('#mv').value = 'review'; $('#mv').onchange({ target: $('#mv') }); await w(1200); out.moved = T('t261223-ask3').status; $('#cl').click();
  $('nav [data-v=news]').click(); await w(200); out.news = document.querySelectorAll('.cardb').length; $('nav [data-v=today]').click(); out.points = document.querySelector('.stack:last-child .note').textContent; 
  
  assert.deepEqual(errors, []);
  assert.deepEqual(out.today, ['Start the pen mouse project in Antigravity', '5 study cards']); assert.match(out.question, /CTL-4100 or/);
  assert.equal(out.optimistic, 'true'); assert.deepEqual(out.raced, { status: 'done', keptNote: true }); assert.ok(out.unblocked.includes('Second step'));
  assert.deepEqual(out.answer, { q: null, last: 'answered: CTL-4100, zażółć', by: 'karol' }); assert.deepEqual(out.routine.slice(1), ['karol', 'true']);
  assert.deepEqual(out.added, ['inbox', 'bolek', 'Buy <b>switches</b>']);
  assert.match(out.offline[0], /1 change saved/); assert.deepEqual(out.offline.slice(1), ['ready', 1]); assert.deepEqual(out.back, ['done', 0, 'Synced']);
  assert.equal(out.xss, 'safe'); assert.equal(out.cols.length, 5); assert.equal(out.dialog, 'Pick a tablet'); assert.equal(out.moved, 'review'); assert.ok(out.news >= 1); assert.match(out.points, /Level 1/);
});
for (const key of ['', 'k']) test(`Walk: a spoken session ${key ? 'checked by Claude' : 'without a key'}`, async t => {
  const { w, errors, run, inline } = open('walk.html', ['hub.js', 'walk-core.js', 'walk-ja.js', 'pron-core.js'], key ? '?key=k' : ''), $ = id => w.document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  t.after(() => w.close()); run(); w.claude = { use: n => w.Hub.use(n) }; const content = await w.Hub.getContent();
  w.Bridge = { hub: w.Hub, content, start: f => f() }; inline.forEach(s => w.eval(s));
  assert.match($('count').textContent, /^2 cards/);
  w.__mock.heard.push('the kernel plus the image has the dimension of the domain'); $('start').click();
  await wait(6500); const said = w.__mock.said.join(' '); assert.match(said, /Rank nullity theorem/); assert.match(said, key ? /You missed the domain/ : /Kernel plus image equals the domain/);
  assert.equal($('rate').hidden, false); $('good').click(); await wait(600);
  let st = JSON.parse(w.localStorage['lemma-feed-v1']); assert.equal(st.p.a.b, 1); assert.equal(st.p.z.b, 3, 'older progress from the repo is kept'); assert.equal(st.days['2026-12-02'], 7);
  assert.match($('progress').textContent, /Card 2/); w.__mock.heard.push('stop'); $('stop').click(); await wait(300); assert.equal($('run').hidden, true);
  await w.Hub.flush().catch(() => {}); assert.deepEqual(errors, []);
});

test('Walk: Japanese phrases teach, listen, requeue and leave study progress alone', async t => {
  const { w, errors, run, inline } = open('walk.html', ['hub.js', 'walk-core.js', 'walk-ja.js', 'pron-core.js']), $ = id => w.document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  t.after(() => w.close()); run(); w.claude = { use: n => w.Hub.use(n) }; const content = await w.Hub.getContent();
  w.Bridge = { hub: w.Hub, content, start: f => f() }; inline.forEach(s => w.eval(s));
  const before = w.localStorage['lemma-feed-v1'], until = async f => { for (let i = 0; i < 150; i++) { if (f()) return; await wait(100); } assert.fail('timed out: ' + f); };
  const prog = () => JSON.parse(w.localStorage['walk-ja-v1'] || '{}'), M = w.__mock;
  M.heard.push('すいません'); $('start-ja').click(); await until(() => !$('rate').hidden);
  assert.deepEqual(await Promise.all(M.played.map(u => M.blobs[u.slice(5) - 1].text())), ['AUDIO excuse-k-slow', 'AUDIO excuse-k', 'AUDIO excuse-k'], 'recordings come from the private repo'); assert.ok(!M.said.includes('すみません')); assert.ok(M.said.includes('That matched.')); assert.match($('model').textContent, /sumimasen/);
  await wait(200); $('cmp-open').click(); await until(() => !$('cmp').hidden); assert.equal($('cja').textContent, 'すみません'); $('c-done').click(); await until(() => !$('run').hidden && !$('rate').hidden); M.audioFails = true; await wait(200); $('again').click(); await until(() => /Phrase 2/.test($('progress').textContent)); assert.equal(prog().excuse.b, 0);
  for (let i = 2; i <= 5; i++) { await until(() => new RegExp('Phrase ' + i).test($('progress').textContent) && !$('done').hidden); $('done').click(); await until(() => !$('rate').hidden); await wait(200); $('good').click(); }
  assert.ok(M.said.includes('ありがとうございます'), 'the phone voice takes over when a recording cannot be loaded');
  await until(() => $('progress').textContent === 'Once more' && !$('done').hidden); assert.equal($('model').hidden, true, 'the answer is hidden while recalling');
  $('done').click(); await until(() => !$('rate').hidden); await wait(200); $('good').click(); await until(() => !$('end').hidden);
  assert.equal(Object.keys(prog()).length, 5); assert.equal(prog().excuse.b, 0); assert.equal(prog().thanks.b, 1); assert.equal(w.localStorage['lemma-feed-v1'], before);
  $('more').click(); await until(() => /Phrase 1/.test($('progress').textContent) && !$('run').hidden); $('stop').click(); assert.equal($('run').hidden, true); assert.deepEqual(errors, []);
});

test('Desk: follow-up questions keep the score, history and drafts', async t => {
  const { w, errors, run, inline } = open('desk.html', ['hub.js'], '?key=k'), $ = s => w.document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
  t.after(() => w.close());
  const F = w.__mock.files, file = 'app-data/attempts/bk-2-1.json', sent = [];
  F['app-data/content/desk-mfml.json'] = JSON.stringify({ book: 'bk', toolkit: {}, chapters: [{ n: 2, title: 'Linear algebra', problems: [{ id: '2.1', anchor: true, text: 'Find the image.' }, { id: '2.2', anchor: true, text: 'Another.' }] }] });
  w.localStorage['study-desk-v1'] = JSON.stringify({ '2.1': { started: 0, elapsed: 0, running: false, hints: [], solutionFirst: false, mark: { score: 1, transcript: 'MY WORK', quote: 'b1', gap: 'wrong basis', solution: 'MODEL', confidence: 'high' }, disputed: true, postmortem: '', queued: null, updatedAt: 5 } });
  run(); w.claude = { use: n => w.Hub.use(n) }; const content = await w.Hub.getContent();
  let fail = false; const base = w.fetch;
  w.fetch = async (u, o) => { if (!String(u).includes('anthropic')) return base(u, o); sent.push(JSON.parse(o.body)); await wait(30); if (fail) throw new TypeError('down'); return new w.Response('data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Answer ' + sent.length + ' <img src=x>' } }) + '\n\n'); };
  w.localStorage['study-desk-v1-view'] = JSON.stringify({ ch: 2, id: '2.1' });
  w.Bridge = { hub: w.Hub, content, start: f => f() }; inline.forEach(s => w.eval(s)); await wait(500);
  const ask = async q => { $('#fu-q').value = q; $('#fu-q').dispatchEvent(new w.Event('input')); $('#fu-ask').click(); await wait(150); };
  const sol = [...w.document.querySelectorAll('.verdict details')].find(d => /Model solution/.test(d.textContent)); sol.open = true;
  await ask('Why the <b>original</b> columns?');
  assert.equal(sent.length, 1); assert.match(sent[0].messages[0].content, /MY WORK[\s\S]*1\/3[\s\S]*MODEL[\s\S]*original/); assert.doesNotMatch(sent[0].messages[0].content, /Dispute this mark/, 'no dispute is left to suggest');
  assert.ok(sol.isConnected && sol.open, 'the open solution stays open'); assert.equal($('#fu-q').value, '');
  assert.equal($('#fu-list img'), null, 'answers are escaped'); assert.equal($('#fu-list b'), null, 'questions are escaped');
  await ask('And the rank?'); assert.deepEqual(sent[1].messages.map(m => m.role), ['user', 'assistant', 'user']); assert.match(sent[1].messages[0].content, /MY WORK/);
  fail = true; await ask('Lost?'); assert.equal($('#fu-q').value, 'Lost?', 'a failed question is kept'); assert.equal($('#fu-err').hidden, false); assert.equal($('#fu-ask').disabled, false);
  const rec = JSON.parse(w.localStorage['study-desk-v1'])['2.1'];
  assert.equal(rec.mark.score, 1); assert.deepEqual(rec.questions.map(x => x.q), ['Why the <b>original</b> columns?', 'And the rank?']);
  const pend = JSON.parse(Object.values({ ...w.localStorage }).find(v => v.includes(file) && v.includes('"label"')))[file]; assert.equal(JSON.parse(pend.content).record.questions.length, 2, 'queued for the repo'); assert.equal(JSON.parse(pend.content).score, 1);
  w.localStorage['study-desk-v1-view'] = ''; $('#back').click(); assert.equal($('#followup'), null);
  assert.deepEqual(errors, []);
});
