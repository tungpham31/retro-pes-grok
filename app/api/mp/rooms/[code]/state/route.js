import { latestSnapshot, setSnapshot } from '../../../../../../lib/mp.js';
import { fail, json, readJson, sameOriginWrite } from '../../../../../../lib/mp-http.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const { code } = await params;
  const token = new URL(request.url).searchParams.get('token') || '';
  const result = latestSnapshot(code, token);
  if (!result.ok) return fail(result);
  return json(result);
}

export async function POST(request, { params }) {
  if (!sameOriginWrite(request)) return json({ error: 'Request blocked.' }, 403);
  const { code } = await params;
  let payload = {};
  try {
    payload = await readJson(request);
  } catch {
    return json({ error: 'Invalid state.' }, 400);
  }
  const result = setSnapshot(code, String(payload.token || ''), payload.snapshot || payload);
  if (!result.ok) return fail(result);
  return json({ ok: true });
}
