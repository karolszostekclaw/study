// The gym app is built and tested in the private repo gym-app (272 tests there) and only published here. This checks that one complete version was copied.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../gym/' + f, import.meta.url), 'utf8');
test('gym: every file the offline copy needs is here and from the same version', () => {
  const sw = read('sw.js'), files = [...sw.match(/FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './'), set = read('core.js').match(/'(set-\w+)'/)[1];
  assert.ok(files.length >= 9); assert.ok(sw.includes(`'${set}'`), 'sw.js');
  for (const f of files) { assert.ok(fs.statSync(new URL('../gym/' + f, import.meta.url)).size > 200, f); if (/\.(js|html)$/.test(f)) assert.ok(read(f).includes(`'${set}'`), f + ' is from another version'); }
  for (const [, src] of read('index.html').matchAll(/<script src="([^"?]+)/g)) assert.ok(files.includes(src), src + ' is missing offline');
});
test('gym: no connection to anywhere else, nothing personal', () => {
  assert.match(read('index.html'), /default-src 'self'/);
  for (const f of ['index.html', 'core.js', 'maker.js', 'adjust.js', 'body.js', 'app.js']) assert.ok(!/karol/i.test(read(f)), f);
});
