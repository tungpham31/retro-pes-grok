import { setInput } from '../../../../../../lib/mp.js';
import { fail, json, readJson, sameOriginWrite } from '../../../../../../lib/mp-http.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request, { params }) {
  if (!sameOriginWrite(request)) return json({ error: 'Request blocked.' }, 403);
  const { code } = await params;
  let payload = {};
  try {
    payload = await readJson(request);
  } catch {
    return json({ error: 'Invalid input.' }, 400);
  }
  const result = setInput(code, String(payload.token || ''), payload);
  if (!result.ok) return fail(result);
  return json({ ok: true });
}
