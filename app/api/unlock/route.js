import { NextResponse } from 'next/server';
import {
  cookieName,
  cookieSecure,
  createSessionToken,
  passwordConfigured,
  passwordsMatch,
  sameOriginWrite,
  sessionTtlSec,
} from '../../../lib/auth.js';

const attempts = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 12;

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

export async function POST(request) {
  if (!sameOriginWrite(request)) {
    return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  }

  if (tooManyAttempts(clientKey(request))) {
    return NextResponse.json({ error: 'Too many attempts. Wait and try again.' }, { status: 429 });
  }

  let password = '';
  const contentType = request.headers.get('content-type') || '';
  try {
    if (contentType.includes('application/json')) {
      const body = await request.json();
      password = typeof body?.password === 'string' ? body.password : '';
    } else {
      const form = await request.formData();
      password = String(form.get('password') || '');
    }
  } catch {
    return NextResponse.json({ error: 'Wrong password. Try again.' }, { status: 400 });
  }

  if (password.length > 256) {
    return NextResponse.json({ error: 'Wrong password. Try again.' }, { status: 401 });
  }

  if (!passwordConfigured() || !(await passwordsMatch(password))) {
    return NextResponse.json({ error: 'Wrong password. Try again.' }, { status: 401 });
  }

  const token = await createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookieName(), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieSecure(request),
    path: '/',
    maxAge: sessionTtlSec(),
  });
  response.headers.set('cache-control', 'private, no-store');
  return response;
}
