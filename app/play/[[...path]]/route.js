import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { requestUnlocked } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ROOT = path.resolve(process.cwd(), 'protected');

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

function safeFile(parts) {
  const relative = parts.length ? parts.join('/') : 'index.html';
  const resolved = path.resolve(ROOT, relative);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) return null;
  return resolved;
}

async function existingFile(filePath) {
  try {
    const info = await stat(filePath);
    if (info.isFile()) return filePath;
    if (info.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      const indexInfo = await stat(indexPath);
      if (indexInfo.isFile()) return indexPath;
    }
  } catch {
    return null;
  }
  return null;
}

export async function GET(request, { params }) {
  if (!(await requestUnlocked(request))) {
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/html')) {
      return Response.redirect(new URL('/', request.url), 302);
    }
    return new Response('Locked', { status: 401, headers: { 'cache-control': 'private, no-store' } });
  }

  const resolvedParams = await params;
  const parts = Array.isArray(resolvedParams?.path) ? resolvedParams.path : [];
  const candidate = safeFile(parts);
  if (!candidate) {
    return new Response('Not found', { status: 404 });
  }

  const filePath = await existingFile(candidate);
  if (!filePath) {
    return new Response('Not found', { status: 404 });
  }

  const body = await readFile(filePath);
  const type = TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  return new Response(body, {
    headers: {
      'content-type': type,
      'cache-control': 'private, no-store',
    },
  });
}
