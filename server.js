import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4173);
const PASSWORD = process.env.RETRO_PES_PASSWORD || '';
const COOKIE = 'rp_gate';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function gateToken() {
  return crypto.createHmac('sha256', PASSWORD).update('retro-pes-ok').digest('hex');
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function authorized(req) {
  if (!PASSWORD) return true;
  const got = cookies(req)[COOKIE] || '';
  const want = gateToken();
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function passwordOk(value) {
  const a = Buffer.from(String(value || ''));
  const b = Buffer.from(PASSWORD);
  if (a.length !== b.length) {
    crypto.timingSafeEqual(Buffer.alloc(b.length), b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function gatePage(error = false) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pitch Eleven</title>
  <style>
    html, body { margin: 0; height: 100%; background: #04101f; color: #f4f7ff; font-family: "Arial Black", sans-serif; }
    main { min-height: 100%; display: grid; place-items: center; padding: 24px; }
    form { width: min(380px, 92vw); padding: 22px; background: linear-gradient(180deg, #1d4f9c, #0a2148); border: 3px solid #d7b24a; }
    h1 { margin: 0 0 8px; letter-spacing: 0.08em; }
    p { margin: 0 0 14px; color: #b7c7ea; font-family: "Trebuchet MS", sans-serif; }
    input, button { width: 100%; box-sizing: border-box; min-height: 44px; margin-top: 8px; font: inherit; }
    input { padding: 8px 10px; border: 2px solid #0a1d3d; }
    button { border: 2px solid #ffe9a3; background: linear-gradient(180deg, #f3d36a, #8d6a10); color: #1a1404; cursor: pointer; }
    .err { color: #fecaca; }
  </style>
</head>
<body>
  <main>
    <form method="POST" action="/unlock">
      <h1>PITCH ELEVEN</h1>
      <p>Enter the match password to play.</p>
      ${error ? '<p class="err">Wrong password. Try again.</p>' : ''}
      <input type="password" name="password" autocomplete="current-password" autofocus />
      <button type="submit">ENTER</button>
    </form>
  </main>
</body>
</html>`;
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent((urlPath || '/').split('?')[0]);
  const rel = decoded === '/' ? '/index.html' : decoded;
  const full = path.normalize(path.join(DIST, rel));
  if (!full.startsWith(DIST)) return null;
  return full;
}

function serveStatic(req, res) {
  const file = safeFile(req.url);
  if (!file) return send(res, 403, 'Forbidden');
  fs.readFile(file, (err, data) => {
    if (err) {
      fs.readFile(path.join(DIST, 'index.html'), (indexErr, html) => {
        if (indexErr) return send(res, 404, 'Not found');
        send(res, 200, html, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      });
      return;
    }
    const ext = path.extname(file).toLowerCase();
    send(res, 200, data, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
    });
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 4096) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url?.startsWith('/unlock')) {
      if (!PASSWORD) {
        res.writeHead(302, { Location: '/' });
        res.end();
        return;
      }
      const body = await readBody(req);
      const params = new URLSearchParams(body);
      if (!passwordOk(params.get('password'))) {
        send(res, 401, gatePage(true), { 'Content-Type': 'text/html; charset=utf-8' });
        return;
      }
      res.writeHead(302, {
        Location: '/',
        'Set-Cookie': `${COOKIE}=${gateToken()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`,
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }

    if (!authorized(req)) {
      send(res, 401, gatePage(false), { 'Content-Type': 'text/html; charset=utf-8' });
      return;
    }
    serveStatic(req, res);
  } catch {
    send(res, 400, 'Bad request');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Pitch Eleven listening on ${PORT}`);
});
