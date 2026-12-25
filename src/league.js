const STORAGE_KEY = 'ubunbun-league';
const TROPHY_KEY = 'ubunbun-league-trophies';

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function teamPower(team) {
  if (!team?.stats) return 30;
  return team.stats.att + team.stats.mid + team.stats.def + team.stats.spd;
}

export function readLeagueTrophies() {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(TROPHY_KEY) || 0) || 0));
  } catch {
    return 0;
  }
}

export function addLeagueTrophy() {
  const next = readLeagueTrophies() + 1;
  try {
    localStorage.setItem(TROPHY_KEY, String(next));
  } catch {
    // Private mode still lets the overlay show this run's trophy.
  }
  return next;
}

export function loadLeague() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.playerTeamId || !Array.isArray(parsed.teams) || parsed.teams.length !== 4) return null;
    if (!Array.isArray(parsed.fixtures) || parsed.fixtures.length !== 6) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLeague(league) {
  try {
    if (!league) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(league));
  } catch {
    // Private mode keeps the in-memory league for this visit.
  }
}

export function clearLeague() {
  saveLeague(null);
}

function emptyRow(id) {
  return { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 };
}

export function leagueTable(league) {
  const rows = (league?.teams || []).map((id) => emptyRow(id));
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  for (const fixture of league?.fixtures || []) {
    if (!fixture.played) continue;
    const home = byId[fixture.home];
    const away = byId[fixture.away];
    if (!home || !away) continue;
    home.p += 1;
    away.p += 1;
    home.gf += fixture.homeGoals;
    home.ga += fixture.awayGoals;
    away.gf += fixture.awayGoals;
    away.ga += fixture.homeGoals;
    if (fixture.homeGoals > fixture.awayGoals) {
      home.w += 1;
      away.l += 1;
      home.pts += 3;
    } else if (fixture.homeGoals < fixture.awayGoals) {
      away.w += 1;
      home.l += 1;
      away.pts += 3;
    } else {
      home.d += 1;
      away.d += 1;
      home.pts += 1;
      away.pts += 1;
    }
  }
  for (const row of rows) row.gd = row.gf - row.ga;
  rows.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.id.localeCompare(b.id));
  return rows.map((row, i) => ({ ...row, pos: i + 1 }));
}

function schedule(teams) {
  const [a, b, c, d] = teams;
  return [
    { matchday: 1, home: a, away: b, homeGoals: null, awayGoals: null, played: false },
    { matchday: 1, home: c, away: d, homeGoals: null, awayGoals: null, played: false },
    { matchday: 2, home: a, away: c, homeGoals: null, awayGoals: null, played: false },
    { matchday: 2, home: d, away: b, homeGoals: null, awayGoals: null, played: false },
    { matchday: 3, home: a, away: d, homeGoals: null, awayGoals: null, played: false },
    { matchday: 3, home: b, away: c, homeGoals: null, awayGoals: null, played: false },
  ];
}

export function createLeague(playerTeamId, allIds) {
  const others = shuffle((allIds || []).filter((id) => id !== playerTeamId)).slice(0, 3);
  const teams = [playerTeamId, ...others];
  const league = {
    playerTeamId,
    teams,
    matchday: 1,
    fixtures: schedule(teams),
    champion: null,
    complete: false,
    lastResult: null,
    trophies: readLeagueTrophies(),
  };
  saveLeague(league);
  return league;
}

export function currentLeagueFixture(league) {
  if (!league || league.complete) return null;
  return (league.fixtures || []).find((fx) => (
    fx.matchday === league.matchday
    && !fx.played
    && (fx.home === league.playerTeamId || fx.away === league.playerTeamId)
  )) || null;
}

export function opponentOfLeague(fixture, teamId) {
  if (!fixture) return null;
  return fixture.home === teamId ? fixture.away : fixture.home;
}

export function simulateLeagueFixture(fixture, teamById) {
  if (!fixture || fixture.played) return fixture;
  const home = teamById(fixture.home);
  const away = teamById(fixture.away);
  const hp = teamPower(home);
  const ap = teamPower(away);
  let hg = Math.max(0, Math.round(Math.random() * 2.6 + (hp - ap) * 0.07));
  let ag = Math.max(0, Math.round(Math.random() * 2.6 + (ap - hp) * 0.07));
  if (hg > 4) hg = 4;
  if (ag > 4) ag = 4;
  fixture.homeGoals = hg;
  fixture.awayGoals = ag;
  fixture.played = true;
  return fixture;
}

function finishMatchday(league, teamById) {
  for (const fixture of league.fixtures) {
    if (fixture.matchday !== league.matchday || fixture.played) continue;
    simulateLeagueFixture(fixture, teamById);
  }
  if (league.matchday >= 3) {
    const table = leagueTable(league);
    league.champion = table[0]?.id || league.playerTeamId;
    league.complete = true;
    if (league.champion === league.playerTeamId) league.trophies = addLeagueTrophy();
  } else {
    league.matchday += 1;
  }
}

export function recordPlayerLeagueResult(league, result, teamById) {
  const fixture = currentLeagueFixture(league);
  if (!fixture) return league;
  const playerHome = fixture.home === league.playerTeamId;
  fixture.homeGoals = playerHome ? result.playerGoals : result.oppGoals;
  fixture.awayGoals = playerHome ? result.oppGoals : result.playerGoals;
  fixture.played = true;
  league.lastResult = {
    home: fixture.home,
    away: fixture.away,
    homeGoals: fixture.homeGoals,
    awayGoals: fixture.awayGoals,
    matchday: fixture.matchday,
  };
  finishMatchday(league, teamById);
  saveLeague(league);
  return league;
}

export function matchdayLabel(league) {
  if (!league) return 'MATCHDAY 1';
  if (league.complete) return 'FINAL TABLE';
  return `MATCHDAY ${league.matchday}`;
}

export function renderLeagueTable(league, teamById) {
  if (!league) return '';
  const rows = leagueTable(league);
  const body = rows.map((row) => {
    const team = teamById(row.id);
    const mine = row.id === league.playerTeamId ? ' mine' : '';
    const gd = row.gd > 0 ? `+${row.gd}` : String(row.gd);
    return `<div class="league-row${mine}">
      <span>${row.pos}</span>
      <span class="league-team"><i class="kit-dot" style="background:${team.home.shirt}"></i>${team.code}</span>
      <span>${row.p}</span><span>${row.w}</span><span>${row.d}</span><span>${row.l}</span>
      <span>${row.gf}</span><span>${row.ga}</span><span>${gd}</span><span>${row.pts}</span>
    </div>`;
  }).join('');
  return `
    <div class="league-table">
      <div class="league-row head">
        <span>POS</span><span>TEAM</span><span>P</span><span>W</span><span>D</span><span>L</span>
        <span>GF</span><span>GA</span><span>GD</span><span>PTS</span>
      </div>
      ${body}
    </div>
  `;
}
