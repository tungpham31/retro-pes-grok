import { NextResponse } from 'next/server';
import { creditPlaytime } from '../../../lib/playtime.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const attempts = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_ATTEMPTS = 20;

function clientKey(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

function tooManyAttempts(key) {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_ATTEMPTS;
}

function sameOriginWrite(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origin = request.headers.get('origin');
  return Boolean(origin) && origin !== 'null';
}

async function readPayload(request) {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json') || contentType.includes('text/plain') || contentType === '') {
    const text = await request.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    return {
      username: String(form.get('username') || ''),
      seconds: form.get('seconds'),
    };
  }
  return {};
}

export async function POST(request) {
  if (!sameOriginWrite(request)) {
    return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  }
  if (tooManyAttempts(clientKey(request))) {
    return NextResponse.json({ error: 'Too many updates. Wait and try again.' }, { status: 429 });
  }

  let payload = {};
  try {
    payload = await readPayload(request);
  } catch {
    return NextResponse.json({ error: 'Invalid playtime update.' }, { status: 400 });
  }

  try {
    const result = await creditPlaytime(payload?.username, payload?.seconds);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(
      { ok: true, credited: result.credited, player: result.player },
      { headers: { 'cache-control': 'private, no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'Could not save playtime.' }, { status: 500 });
  }
}
