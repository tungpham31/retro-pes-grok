const COOKIE_NAME = 'retro_pes_unlock';
const SESSION_TTL_SEC = 60 * 60 * 24 * 30;
const encoder = new TextEncoder();

function passwordSecret() {
  return process.env.RETRO_PES_PASSWORD?.trim() ?? '';
}

function toBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmacKey() {
  const secret = passwordSecret();
  if (!secret) return null;
  const raw = await sha256(`retro-pes-session:${secret}`);
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function sign(payload) {
  const key = await hmacKey();
  if (!key) return '';
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toBase64Url(new Uint8Array(signature));
}

export function cookieName() {
  return COOKIE_NAME;
}

export function sessionTtlSec() {
  return SESSION_TTL_SEC;
}

export function passwordConfigured() {
  return passwordSecret().length > 0;
}

export async function passwordsMatch(candidate) {
  const secret = passwordSecret();
  if (!secret || typeof candidate !== 'string') return false;
  const [left, right] = await Promise.all([sha256(candidate), sha256(secret)]);
  return timingSafeEqual(left, right);
}

export async function createSessionToken() {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = `v1.${exp}`;
  const signature = await sign(payload);
  if (!signature) return '';
  return `${payload}.${signature}`;
}

export async function isValidSession(token) {
  if (!passwordConfigured() || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const payload = `v1.${parts[1]}`;
  const expected = await sign(payload);
  if (!expected) return false;
  try {
    return timingSafeEqual(fromBase64Url(parts[2]), fromBase64Url(expected));
  } catch {
    return false;
  }
}

export function readCookie(request, name = COOKIE_NAME) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

export async function requestUnlocked(request) {
  // Local/dev fallback: this VM never receives the published secret.
  if (!passwordConfigured()) return true;
  return isValidSession(readCookie(request));
}

export function cookieSecure(request) {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function sameOriginWrite(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origin = request.headers.get('origin');
  return Boolean(origin) && origin !== 'null';
}
