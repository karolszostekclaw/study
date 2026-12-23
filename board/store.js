/* Loads the board from a private GitHub repo and saves one file at a time.
   Changes are queued as operations, so a conflict is replayed on the newest copy instead of overwriting it. */
(() => {
'use strict';
const B = window.Board, K = { cache: 'board-cache-v1', queue: 'board-queue-v1', cfg: 'board-config-v1' };
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
// Same site as the Study app, so its token works here without typing it again.
function cfg() { const s = get('study-settings-v1', {}), c = get(K.cfg, {}); return { token: c.token || s.ghToken || '', repo: c.repo || s.ghRepo || 'karolszostekclaw/karol-learning', branch: 'main', dir: 'board', me: 'karol' }; }
let data = get(K.cache, { tasks: [], routines: [], log: {}, at: 0 }), queue = get(K.queue, []), busy = null, onChange = () => {}, status = '';
const say = s => { status = s; onChange(); };
class Http extends Error { constructor(st, m) { super(m || 'GitHub ' + st); this.status = st; } }
async function http(url, opt = {}) {
  const c = cfg(); if (!c.token) throw new Http(401, 'Add a GitHub token in Settings');
  const r = await fetch('https://api.github.com/' + url, { method: opt.method || 'GET', cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  if (r.status === 404 && opt.ok404) return null;
  if (!r.ok) { let m = ''; try { m = (await r.json()).message; } catch (e) {} throw new Http(r.status, `GitHub ${r.status}${m ? ': ' + m : ''}`); }
  return r.json();
}
const b64 = s => { let o = ''; for (const x of new TextEncoder().encode(s)) o += String.fromCharCode(x); return btoa(o); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), x => x.charCodeAt(0)));
const file = p => { const c = cfg(); return `repos/${c.repo}/contents/${c.dir}/${p}`; };
async function readFile(p) { const r = await http(file(p) + '?ref=' + cfg().branch, { ok404: true }); return r ? { sha: r.sha, json: JSON.parse(unb64(r.content)) } : null; }
async function load() {
  const c = cfg(), [owner, name] = c.repo.split('/'), blob = 'entries { name object { ... on Blob { text } } }';
  const q = `query($o:String!,$n:String!){ repository(owner:$o,name:$n){ t: object(expression:"${c.branch}:${c.dir}/tasks"){ ... on Tree { ${blob} } } l: object(expression:"${c.branch}:${c.dir}/log"){ ... on Tree { ${blob} } } r: object(expression:"${c.branch}:${c.dir}/routines.json"){ ... on Blob { text } } } }`;
  const r = await http('graphql', { method: 'POST', body: { query: q, variables: { o: owner, n: name } } });
  if (r.errors || !r.data || !r.data.repository) throw new Http(404, r.errors ? r.errors[0].message : 'Repo not found');
  const x = r.data.repository, bad = [];
  const parse = e => { try { return JSON.parse(e.object.text); } catch (err) { bad.push(e.name); return null; } };
  const js = o => (o && o.entries || []).filter(e => e.name.endsWith('.json'));
  const tasks = js(x.t).map(e => { const t = parse(e); if (!t) return null; try { return B.check(t); } catch (err) { bad.push(e.name); return null; } }).filter(Boolean);
  data = { tasks, routines: x.r ? JSON.parse(x.r.text).routines : [], log: Object.assign({}, ...js(x.l).map(parse).filter(Boolean)), at: Date.now(), bad };
  put(K.cache, data);
}
/* What the screen shows: the last copy from GitHub plus changes still waiting to be saved. */
function view() {
  const v = { tasks: data.tasks.slice(), routines: data.routines, log: data.log, bad: data.bad || [] };
  for (const q of queue) {
    if (q.kind === 'new') { if (!v.tasks.some(t => t.id === q.task.id)) v.tasks.push(q.task); }
    else if (q.kind === 'tick') v.log = B.tick(v.log, q.day, q.id, q.on, q.by, q.at);
    else { const i = v.tasks.findIndex(t => t.id === q.id); if (i >= 0) try { v.tasks[i] = B.apply(v.tasks[i], q.op, q.by, q.at); } catch (e) {} }
  }
  return v;
}
async function save(path, change, message) {
  for (let n = 0; ; n++) {
    const cur = await readFile(path), next = change(cur && cur.json); if (next === undefined) return cur && cur.json;
    try { await http(file(path), { method: 'PUT', body: { message, branch: cfg().branch, content: b64(JSON.stringify(next, null, 2) + '\n'), sha: cur ? cur.sha : undefined } }); return next; }
    catch (e) { if (![409, 422].includes(e.status) || n >= 4) throw e; await new Promise(r => setTimeout(r, 300 * (n + 1))); }
  }
}
async function run(q) {
  if (q.kind === 'tick') {
    const m = q.day.slice(0, 7);
    const out = await save(`log/${m}.json`, j => B.tick(j, q.day, q.id, q.on, q.by, q.at), 'board: routine');
    Object.keys(data.log).filter(d => d.startsWith(m)).forEach(d => delete data.log[d]); Object.assign(data.log, out);
  } else {
    const id = q.kind === 'new' ? q.task.id : q.id;
    const out = await save(`tasks/${id}.json`, j => {
      if (q.kind === 'new') return j ? undefined : q.task;
      if (!j) throw new Http(410, 'That task no longer exists');
      return B.apply(j, q.op, q.by, q.at);
    }, `board: ${q.kind === 'new' ? 'add' : q.op.type} ${id}`);
    const i = data.tasks.findIndex(t => t.id === id); if (i >= 0) data.tasks[i] = out; else data.tasks.push(out);
  }
}
function sync(reload) {
  if (busy) return busy;
  busy = (async () => {
    await null;   // so 'busy' is set before the cleanup below can clear it, even when we return at once
    try {
      if (!navigator.onLine) return say(queue.length ? `Offline. ${queue.length} change${queue.length > 1 ? 's' : ''} saved on this phone.` : 'Offline');
      say('Syncing');
      while (queue.length) {
        try { await run(queue[0]); }
        catch (e) { if (e.status && e.status !== 410) throw e; if (!e.status && !(e instanceof TypeError)) say('Skipped one change: ' + e.message); else if (e instanceof TypeError) throw e; }
        queue.shift(); put(K.queue, queue); put(K.cache, data);
      }
      if (reload) await load();
      say('Synced');
    } catch (e) { say(e instanceof TypeError ? 'No connection. Will retry.' : e.message); }
    finally { busy = null; if (queue.length && navigator.onLine && !/token|401|403|404/.test(status)) setTimeout(sync, 15000); }
  })();
  return busy;
}
function push(q) { queue.push(Object.assign({ by: cfg().me, at: Date.now() }, q)); put(K.queue, queue); onChange(); setTimeout(sync, 400); }
window.Store = { cfg, view, sync, push, get status() { return status; }, get waiting() { return queue.length; }, get loadedAt() { return data.at; },
  saveCfg(c) { put(K.cfg, c); }, onChange(f) { onChange = f; } };
})();
