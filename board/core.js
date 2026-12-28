/* Board rules, shared by the app and the agents' command line. No DOM, no network. */
(root => {
'use strict';
const COLUMNS = ['inbox', 'ready', 'doing', 'review', 'done'];
const OWNERS = ['karol', 'bolek', 'claude-code', 'antigravity', 'anyone'];
const fail = m => { throw new Error(m); };
const str = (v, name, max) => { if (typeof v !== 'string' || !v.trim()) fail(`${name} is empty`); if (v.length > max) fail(`${name} is longer than ${max} characters`); return v.trim(); };

function newId(now, rnd) { return 't' + new Date(now).toISOString().slice(2, 10).replace(/-/g, '') + '-' + rnd; }
function makeTask(o, by, now) {
  const status = o.status || 'inbox';
  return check({ id: o.id, title: str(o.title, 'title', 140), project: (o.project || 'general').toLowerCase(), status, owner: o.owner || 'anyone',
    priority: o.priority || 2, blockedBy: o.blockedBy || [], link: o.link || '', notes: o.notes || '', question: null, log: [{ at: now, by, text: 'created' }], created: now, updated: now, doneAt: status === 'done' ? now : null });
}
function check(t) {
  if (!t || typeof t !== 'object') fail('not a task');
  if (!/^t\d{6}-[a-z0-9]{4,}$/.test(t.id)) fail('bad id');
  str(t.title, 'title', 140);
  if (!COLUMNS.includes(t.status)) fail(`status must be one of: ${COLUMNS.join(', ')}`);
  if (!OWNERS.includes(t.owner)) fail(`owner must be one of: ${OWNERS.join(', ')}`);
  if (![1, 2, 3].includes(t.priority)) fail('priority must be 1, 2 or 3');
  if (!/^[a-z0-9-]{1,40}$/.test(t.project)) fail('project must be lowercase letters, digits and dashes');
  if (!Array.isArray(t.blockedBy) || t.blockedBy.includes(t.id)) fail('bad blockedBy');
  if (!Array.isArray(t.log)) fail('bad log');
  if (t.link && !/^https:\/\//.test(t.link)) fail('link must start with https://');
  return t;
}
/* Every change is a small operation, so it can be replayed on a fresh copy after a conflict. */
function apply(task, op, by, now) {
  const t = JSON.parse(JSON.stringify(task)); let text;
  const move = s => { t.status = s; t.doneAt = s === 'done' ? now : null; };
  switch (op.type) {
    case 'move': if (!COLUMNS.includes(op.status)) fail('unknown column'); if (t.status === op.status && (t.status !== 'done' || t.doneAt)) return t; move(op.status); text = `moved to ${op.status}`; break;
    case 'claim':
      if (t.status === 'done') fail('already done');
      if (t.owner !== 'anyone' && t.owner !== by) fail(`belongs to ${t.owner}`);
      if (t.status === 'doing' && t.owner === by) return t;
      t.owner = by; move('doing'); text = 'claimed'; break;
    case 'assign': if (!OWNERS.includes(op.owner)) fail('unknown owner'); t.owner = op.owner; text = `assigned to ${op.owner}`; break;
    case 'note': text = str(op.text, 'note', 2000); break;
    case 'ask': t.question = { by, text: str(op.text, 'question', 600), at: now }; text = 'asked: ' + op.text.trim(); break;
    case 'answer': text = 'answered: ' + str(op.text, 'answer', 2000); t.question = null; break;
    case 'edit': ['title', 'notes', 'project', 'priority', 'link', 'blockedBy'].forEach(k => { if (k in op) t[k] = op[k]; }); text = 'edited'; break;
    default: fail('unknown operation');
  }
  t.log = t.log.concat({ at: now, by, text }).slice(-60); t.updated = now;
  return check(t);
}
const byId = ts => Object.fromEntries(ts.map(t => [t.id, t]));
const openBlocks = (t, m) => t.blockedBy.filter(id => m[id] && m[id].status !== 'done').map(id => m[id]);
/* Does open task `from` wait, directly or through others, for `to`? */
function waitsFor(from, to, m) {
  const seen = new Set(), todo = [from];
  while (todo.length) for (const b of openBlocks(todo.pop(), m)) { if (b.id === to.id) return true; if (!seen.has(b.id)) { seen.add(b.id); todo.push(b); } }
  return false;
}
/* Blockers that wait for this task themselves. Such a circle can never clear, so it does not hold anyone back. */
function cycle(t, ts) { const m = byId(ts); return t.status === 'done' ? [] : openBlocks(t, m).filter(b => waitsFor(b, t, m)); }
function blockers(t, ts) { const loop = cycle(t, ts); return openBlocks(t, byId(ts)).filter(b => !loop.includes(b)); }
const order = (a, b) => a.priority - b.priority || a.created - b.created;
/* Today: open tasks that are yours, unblocked and not still in the inbox. Short on purpose. */
function today(ts, who, n = 5) {
  return ts.filter(t => t.owner === who && ['ready', 'doing'].includes(t.status) && !blockers(t, ts).length)
    .sort((a, b) => (b.status === 'doing') - (a.status === 'doing') || order(a, b)).slice(0, n);
}
const questions = ts => ts.filter(t => t.question && t.status !== 'done').sort((a, b) => a.question.at - b.question.at);
function news(ts, who, since) {
  return ts.flatMap(t => t.log.filter(l => l.by !== who && l.at > since).map(l => ({ id: t.id, title: t.title, at: l.at, by: l.by, text: l.text }))).sort((a, b) => b.at - a.at);
}

/* Routines: ticks per day. Shows days done out of the last 7, not a streak that breaks. */
const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const isDue = (r, d) => !r.days || !r.days.length || r.days.includes(new Date(d).getDay() || 7);
function tick(log, day, id, on, by, now) {
  const o = JSON.parse(JSON.stringify(log || {})); o[day] = o[day] || {};
  if (on) o[day][id] = { at: now, by }; else delete o[day][id];
  if (!Object.keys(o[day]).length) delete o[day];
  return o;
}
function week(r, log, now) {
  let due = 0, done = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(now); d.setDate(d.getDate() - i); const hit = !!(log[dayKey(d)] || {})[r.id]; if (isDue(r, d)) due++; if (hit) done++; }
  return { due, done };
}
function points(ts, log, who) {
  const tasks = ts.filter(t => t.status === 'done' && t.owner === who).length * 10;
  const ticks = Object.values(log).reduce((n, d) => n + Object.keys(d).length, 0) * 5;
  const total = tasks + ticks, level = Math.floor(Math.sqrt(total / 50)) + 1;
  return { total, level, next: level * level * 50 };
}
const api = { COLUMNS, OWNERS, newId, makeTask, check, apply, blockers, cycle, order, today, questions, news, dayKey, isDue, tick, week, points };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Board = api;
})(typeof self !== 'undefined' ? self : this);
