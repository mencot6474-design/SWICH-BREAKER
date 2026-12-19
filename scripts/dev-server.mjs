import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || process.argv[2] || 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/favicon.ico') {
    const icon = path.join(ROOT, 'assets', 'zack_portrait.webp');
    if (fs.existsSync(icon)) {
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-cache' });
      fs.createReadStream(icon).pipe(res);
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }

  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.resolve(ROOT, rel);
  if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not Found: ${urlPath}`);
    return;
  }

  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(full).pipe(res);
});

const FALLBACK_PORTS = [PORT, PORT + 1, PORT + 2, PORT + 3, PORT + 4, PORT + 5];
let portAttemptIdx = 0;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const busyPort = FALLBACK_PORTS[portAttemptIdx];
    portAttemptIdx++;
    if (portAttemptIdx < FALLBACK_PORTS.length) {
      const nextPort = FALLBACK_PORTS[portAttemptIdx];
      console.error(`Port ${busyPort} already in use (if SWITCHBREAKER is already running there, use http://localhost:${busyPort}/ to keep localStorage save). Trying fixed port ${nextPort}...`);
      server.listen(nextPort, '127.0.0.1');
    } else {
      console.error(`All fixed ports (${FALLBACK_PORTS.join(', ')}) are in use.`);
      process.exit(1);
    }
  } else {
    console.error(err);
    process.exit(1);
  }
});

server.listen(FALLBACK_PORTS[0], '127.0.0.1', () => {
  const actualPort = server.address().port;
  console.log(`SWITCHBREAKER dev server running:`);
  console.log(`  Normal : http://localhost:${actualPort}/`);
  console.log(`  Debug  : http://localhost:${actualPort}/?debug=1`);
});
