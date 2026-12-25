import { sql } from './db.js';
import { isValidUsername, normalizeUsername, usernameKey } from './username.js';

const MAX_TICK_SEC = 65;
const TOP_LIMIT = 20;
const MAX_PLAYERS = 5000;

function asInt(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

export function formatPlaytime(totalSeconds) {
  const seconds = Math.max(0, asInt(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return seconds > 0 ? '< 1 min' : '0 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remain = minutes % 60;
  return `${hours}h ${remain}m`;
}

function publicRow(row, rank) {
  const seconds = asInt(row.total_seconds);
  return {
    rank,
    username: row.username,
    seconds,
    minutesLabel: formatPlaytime(seconds),
  };
}

export async function creditPlaytime(rawUsername, rawSeconds) {
  if (!isValidUsername(rawUsername)) {
    return { ok: false, status: 400, error: 'Enter a valid player name.' };
  }
  const username = normalizeUsername(rawUsername);
  const key = usernameKey(username);
  const requested = Math.max(0, Math.min(MAX_TICK_SEC, asInt(rawSeconds)));

  const existing = await sql(
    'select username, total_seconds, last_heartbeat_at from playtime where username_key = $1',
    [key],
  );

  if (!existing.length) {
    const countRows = await sql('select count(*)::int as n from playtime');
    if (asInt(countRows[0]?.n) >= MAX_PLAYERS) {
      return { ok: false, status: 429, error: 'Leaderboard is full.' };
    }
  }

  const now = Date.now();
  let credit = requested;
  if (existing[0]?.last_heartbeat_at) {
    const last = new Date(existing[0].last_heartbeat_at).getTime();
    if (Number.isFinite(last)) {
      const serverElapsed = Math.max(0, Math.floor((now - last) / 1000) + 2);
      credit = Math.min(credit, serverElapsed, MAX_TICK_SEC);
    }
  }

  const rows = await sql(
    `insert into playtime (username_key, username, total_seconds, last_heartbeat_at, updated_at)
     values ($1, $2, $3, now(), now())
     on conflict (username_key) do update set
       username = excluded.username,
       total_seconds = playtime.total_seconds + $3,
       last_heartbeat_at = now(),
       updated_at = now()
     returning username, total_seconds`,
    [key, username, credit],
  );

  const rankRows = await sql(
    `select count(*)::int as n from playtime
     where total_seconds > $1 or (total_seconds = $1 and username_key < $2)`,
    [asInt(rows[0].total_seconds), key],
  );

  return {
    ok: true,
    credited: credit,
    player: publicRow(rows[0], asInt(rankRows[0]?.n) + 1),
  };
}

export async function readLeaderboard(rawUsername) {
  const top = await sql(
    `select username, username_key, total_seconds
     from playtime
     order by total_seconds desc, username_key asc
     limit $1`,
    [TOP_LIMIT],
  );

  const entries = top.map((row, index) => publicRow(row, index + 1));
  let you = null;

  if (isValidUsername(rawUsername)) {
    const key = usernameKey(rawUsername);
    const mine = await sql(
      'select username, total_seconds from playtime where username_key = $1',
      [key],
    );
    if (mine[0]) {
      const rankRows = await sql(
        `select count(*)::int as n from playtime
         where total_seconds > $1 or (total_seconds = $1 and username_key < $2)`,
        [asInt(mine[0].total_seconds), key],
      );
      you = publicRow(mine[0], asInt(rankRows[0]?.n) + 1);
    }
  }

  return { entries, you, limit: TOP_LIMIT };
}
