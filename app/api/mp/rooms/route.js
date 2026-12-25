import { createRoom, roomCount } from '../../../../lib/mp.js';
import { fail, json, readJson, sameOriginWrite } from '../../../../lib/mp-http.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return json({ ok: true, rooms: roomCount() });
}

export async function POST(request) {
  if (!sameOriginWrite(request)) return json({ error: 'Request blocked.' }, 403);
  let payload = {};
  try {
    payload = await readJson(request);
  } catch {
    return json({ error: 'Invalid room request.' }, 400);
  }
  const result = createRoom(payload);
  if (!result.ok) return fail(result);
  return json(result);
}
