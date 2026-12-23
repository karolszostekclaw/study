// Puts a hash of the app files into the cache name in app/sw.js, so phones notice a new version. --check only compares.
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const app = new URL('../gym/', import.meta.url), sw = new URL('sw.js', app), text = fs.readFileSync(sw, 'utf8'), h = createHash('sha256');
for (const f of ['index.html', 'core.js', 'body.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) h.update(fs.readFileSync(new URL(f, app))); h.update(text.replace(/'gym-\w+'/, ''));
const next = text.replace(/'gym-\w+'/, `'gym-${h.digest('hex').slice(0, 10)}'`);
if (process.argv.includes('--check')) { if (next !== text) { console.error('gym/ changed: run `npm run stamp`.'); process.exit(1); } } else fs.writeFileSync(sw, next);
