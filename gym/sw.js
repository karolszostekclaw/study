/* Works offline from one complete set of files, so versions are never mixed and a bad gym signal never delays the start.
   The name holds a hash of the app files. After changing any of them run `npm run stamp`; a test checks it. */
const CACHE = 'gym-b860b1a363', FILES = ['./', 'index.html', 'core.js', 'maker.js', 'adjust.js', 'body.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
// Every script carries the number of its set. A server can hand out an old file for a while after publishing: then nothing is installed, the old complete copy stays, and the browser tries again later.
const SET = 'set-b860b1a363', get = f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(f); return r; });
const whole = rs => Promise.all(FILES.map((f, i) => !/(\.js|\.html|\/)$/.test(f) || rs[i].clone().text().then(t => { if (!t.includes(`'${SET}'`)) throw new Error(f + ' is from another version'); })));
// Everything is fetched and checked before the first file is stored, so a failed try never touches a copy in use.
self.addEventListener('install', e => e.waitUntil(Promise.all(FILES.map(get)).then(rs => whole(rs).then(() => caches.open(CACHE)).then(c => Promise.all(FILES.map((f, i) => c.put(f, rs[i])))))));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gym-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ws => ws[0] ? ws[0].focus() : self.clients.openWindow('./'))); });
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request))); });
