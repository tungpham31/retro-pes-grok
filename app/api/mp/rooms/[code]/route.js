import {
  continueCpu,
  getRoom,
  joinRoom,
  kickoffRoom,
  leaveRoom,
  pingRoom,
  publicRoom,
  reactRoom,
  rematchRoom,
  rematchReady,
  swapRoom,
  updateLobby,
} from '../../../../../lib/mp.js';
import { fail, json, readJson, sameOriginWrite } from '../../../../../lib/mp-http.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_request, { params }) {
  const { code } = await params;
  const room = getRoom(code);
  if (!room) return json({ error: 'Room not found or expired.' }, 404);
  return json({ ok: true, room: publicRoom(room) });
}

export async function POST(request, { params }) {
  if (!sameOriginWrite(request)) return json({ error: 'Request blocked.' }, 403);
  const { code } = await params;
  let payload = {};
  try {
    payload = await readJson(request);
  } catch {
    return json({ error: 'Invalid room update.' }, 400);
  }
  const op = String(payload.op || 'join');
  const token = String(payload.token || '');
  let result;
  if (op === 'join') result = joinRoom(code, payload);
  else if (op === 'lobby') result = updateLobby(code, token, payload);
  else if (op === 'kickoff') result = kickoffRoom(code, token);
  else if (op === 'leave') result = leaveRoom(code, token);
  else if (op === 'ping') result = pingRoom(code, token, payload.rtt);
  else if (op === 'rematch') result = rematchRoom(code, token);
  else if (op === 'rematch-ready') result = rematchReady(code, token);
  else if (op === 'swap') result = swapRoom(code, token);
  else if (op === 'continue-cpu') result = continueCpu(code, token);
  else if (op === 'react') result = reactRoom(code, token, payload.text);
  else return json({ error: 'Unknown room action.' }, 400);
  if (!result.ok) return fail(result);
  return json(result);
}
