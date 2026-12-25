import { NextResponse } from 'next/server';
import { readLeaderboard } from '../../../lib/playtime.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const username = new URL(request.url).searchParams.get('username') || '';
    const data = await readLeaderboard(username);
    return NextResponse.json(data, {
      headers: { 'cache-control': 'private, no-store' },
    });
  } catch {
    return NextResponse.json({ error: 'Leaderboard unavailable.' }, { status: 500 });
  }
}
