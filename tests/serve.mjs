// Local test server: node tests/serve.mjs [port]. Serves the app with tests/mock.js injected, so no real GitHub or microphone is used.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
http.createServer((q, s) => {
  let p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root)) return s.writeHead(403).end();
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!fs.existsSync(p)) return s.writeHead(404).end();
  let b = fs.readFileSync(p); if (p.endsWith('.html')) b = b.toString().replace(/<head>/, '<head><script src="/tests/mock.js"></script>');
  s.writeHead(200, { 'content-type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' }).end(b);
}).listen(+process.argv[2] || 8123, '127.0.0.1');
