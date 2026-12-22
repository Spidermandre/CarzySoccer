// Piccolo server locale per giocare sul proprio computer: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

export function serve(port = 8080) {
  return new Promise((ok) => {
    const s = createServer(async (req, res) => {
      try {
        const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
        const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
        if (!file.startsWith(ROOT)) throw new Error('fuori');
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
      } catch { res.writeHead(404).end('Non trovato'); }
    });
    s.listen(port, '127.0.0.1', () => ok(s));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.env.PORT || 8080); console.log(`Apri http://localhost:${s.address().port}`); }
