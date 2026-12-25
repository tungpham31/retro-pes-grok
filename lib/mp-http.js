import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'cache-control': 'private, no-store' },
  });
}

export function sameOriginWrite(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origin = request.headers.get('origin');
  return Boolean(origin) && origin !== 'null';
}

export async function readJson(request) {
  const text = await request.text();
  if (!text) return {};
  if (text.length > 64_000) throw new Error('payload too large');
  return JSON.parse(text);
}

export function fail(result) {
  return json({ error: result.error || 'Request failed.' }, result.status || 400);
}
