/* Test double, injected by tests/screens.test.mjs only: an in-memory GitHub, a fake voice and a fake microphone. */
(() => {
  const top = window.top; if (top.__mock) { window.fetch = top.__mock.fetch; window.SpeechRecognition = window.webkitSpeechRecognition = top.__mock.Rec; Object.defineProperty(window, 'speechSynthesis', { value: top.__mock.synth }); window.SpeechSynthesisUtterance = top.__mock.Utt; return; }
  const real = window.fetch.bind(window), now = Date.now(), B = {}, files = {}, log = [];
  localStorage.setItem('study-settings-v1', JSON.stringify({ ghToken: 'test', apiKey: new URLSearchParams(location.search).get('key') || '' }));
  const task = o => Object.assign({ project: 'demo', status: 'ready', owner: 'karol', priority: 2, blockedBy: [], link: '', notes: '', question: null, log: [{ at: now - 36e5, by: 'bolek', text: 'created' }], created: now - 36e5, updated: now, doneAt: null }, o);
  [task({ id: 't261223-one1', title: 'Start the pen mouse project in Antigravity', priority: 1, notes: 'Line one\nLine two' }), task({ id: 't261223-two2', title: 'Second step', blockedBy: ['t261223-one1'] }),
   task({ id: 't261223-ask3', title: 'Pick a tablet', owner: 'bolek', status: 'doing', question: { by: 'bolek', text: 'CTL-4100 or PTK-470?', at: now - 6e5 } }), task({ id: 't261223-xss4', title: '<img src=x onerror="window.top.__xss=1">', owner: 'antigravity' })]
    .forEach(t => { files[`board/tasks/${t.id}.json`] = JSON.stringify(t); });
  files['board/routines.json'] = '{"routines":[{"id":"study-cards","title":"5 study cards","days":[]}]}';
  files['app-data/content/lemma-deck.txt'] = '=== a | la | thm | Rank–nullity theorem | MML 2.24\nbody: $\\dim$\nsay: Kernel plus image equals the domain.\n\n=== b | la | def | Entropy | X\nbody: h\nsay: Average surprise.\n';
  files['app-data/content/desk-mfml.json'] = '{}'; files['app-data/lemma-progress.json'] = '{"updatedAt":5,"record":{"p":{"z":{"b":3,"d":9,"s":4,"l":8}},"days":{"2026-12-02":7}}}';
  const sha = s => 's' + [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))), ub = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  const M = top.__mock = { files, log, race: null, said: [], heard: [] };
  M.fetch = window.fetch = async (u, o = {}) => {
    u = String(u); if (u.includes('api.anthropic.com')) return new Response('data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: '{"verdict":"partial","spoken":"Right idea. You missed the domain."}' } }) + '\n\n');
    if (!u.includes('api.github.com')) return real(u, o);
    log.push((o.method || 'GET') + ' ' + u.split('api.github.com')[1]);
    if (u.endsWith('/graphql')) { const tree = d => ({ entries: Object.keys(files).filter(f => f.startsWith(d)).map(f => ({ name: f.split('/').pop(), object: { text: files[f] } })) }); return J({ data: { repository: { t: tree('board/tasks/'), l: tree('board/log/'), r: { text: files['board/routines.json'] } } } }); }
    const m = u.match(/contents\/([^?]+)/); if (!m) return J({ message: 'unsupported' }, 500); const p = decodeURIComponent(m[1]);
    if (o.method === 'PUT') { if (M.race) { const r = M.race; M.race = null; r(p); } const b = JSON.parse(o.body); if ((files[p] ? sha(files[p]) : undefined) !== b.sha) return J({ message: 'conflict' }, 409); files[p] = ub(b.content); return J({ ok: 1 }); }
    if (!(p in files)) return J({ message: 'Not Found' }, 404);
    return /raw/.test((o.headers || {}).Accept || '') ? new Response(files[p]) : J({ sha: sha(files[p]), content: b64(files[p]) });
  };
  M.Utt = window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  M.synth = { speak(u) { M.said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {} }; Object.defineProperty(window, 'speechSynthesis', { value: M.synth });
  M.played = []; window.Audio = function (src) { this.play = () => { M.played.push(src); setTimeout(() => M.audioFails ? this.onerror && this.onerror() : this.onended && this.onended(), 15); return Promise.resolve(); }; this.pause = () => {}; };
  M.Rec = window.SpeechRecognition = window.webkitSpeechRecognition = function () { this.start = () => setTimeout(() => { const t = M.heard.shift(); if (t && this.onresult) this.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: true })] }); setTimeout(() => this.onend && this.onend(), 30); }, 30); this.abort = () => {}; };
})();
