export const CUP_TEAM_IDS = ['bra', 'ita', 'arg', 'fra', 'eng', 'esp', 'ger', 'ned', 'por', 'jpn', 'cro', 'cmr'];
const TROPHY_KEY = 'ubunbun-cup-trophies';

export function readCupTrophies() {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(TROPHY_KEY) || 0) || 0));
  } catch {
    return 0;
  }
}

export function addCupTrophy() {
  const next = readCupTrophies() + 1;
  try {
    localStorage.setItem(TROPHY_KEY, String(next));
  } catch {
    // Private mode still lets the overlay show this run's trophy.
  }
  return next;
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function emptyTie(id) {
  return {
    id,
    home: null,
    away: null,
    homeGoals: null,
    awayGoals: null,
    winner: null,
    pens: false,
    played: false,
    weather: 'clear',
  };
}

export function pickCupWeather(pref) {
  if (pref === 'rain' || pref === 'clear') return pref;
  return Math.random() < 0.5 ? 'rain' : 'clear';
}

export function createCup(playerTeamId, weatherPref = 'random') {
  const pool = CUP_TEAM_IDS.includes(playerTeamId) ? CUP_TEAM_IDS : [...CUP_TEAM_IDS, playerTeamId];
  const others = shuffle(pool.filter((id) => id !== playerTeamId)).slice(0, 7);
  const qf = [
    { ...emptyTie('qf1'), home: playerTeamId, away: others[0] },
    { ...emptyTie('qf2'), home: others[1], away: others[2] },
    { ...emptyTie('qf3'), home: others[3], away: others[4] },
    { ...emptyTie('qf4'), home: others[5], away: others[6] },
  ];
  const sf = [emptyTie('sf1'), emptyTie('sf2')];
  const final = emptyTie('final');
  for (const tie of [...qf, ...sf, final]) tie.weather = pickCupWeather(weatherPref);
  return {
    playerTeamId,
    weatherPref,
    round: 'qf',
    qf,
    sf,
    final,
    champion: null,
    eliminated: false,
    stats: { played: 0, won: 0, goalsFor: 0, goalsAgainst: 0, shootouts: 0 },
    trophies: readCupTrophies(),
  };
}

export function currentPlayerTie(cup) {
  if (!cup || cup.eliminated || cup.champion) return null;
  const pool = cup.round === 'qf' ? cup.qf : cup.round === 'sf' ? cup.sf : [cup.final];
  return pool.find((tie) => !tie.played && (tie.home === cup.playerTeamId || tie.away === cup.playerTeamId)) || null;
}

export function opponentOf(tie, teamId) {
  if (!tie) return null;
  return tie.home === teamId ? tie.away : tie.home;
}

export function roundLabel(round) {
  if (round === 'sf') return 'SEMI-FINAL';
  if (round === 'final') return 'FINAL';
  if (round === 'done') return 'CHAMPION';
  return 'QUARTER-FINAL';
}

function teamPower(team) {
  if (!team?.stats) return 30;
  return team.stats.att + team.stats.mid + team.stats.def + team.stats.spd;
}

export function simulateTie(tie, teamById) {
  if (!tie?.home || !tie?.away || tie.played) return tie;
  const home = teamById(tie.home);
  const away = teamById(tie.away);
  const hp = teamPower(home);
  const ap = teamPower(away);
  let hg = Math.max(0, Math.round(Math.random() * 2.6 + (hp - ap) * 0.07));
  let ag = Math.max(0, Math.round(Math.random() * 2.6 + (ap - hp) * 0.07));
  if (hg > 4) hg = 4;
  if (ag > 4) ag = 4;
  tie.homeGoals = hg;
  tie.awayGoals = ag;
  tie.played = true;
  if (hg === ag) {
    tie.pens = true;
    tie.winner = Math.random() < hp / (hp + ap) ? tie.home : tie.away;
  } else {
    tie.winner = hg > ag ? tie.home : tie.away;
  }
  return tie;
}

function fillNextRound(cup) {
  if (cup.round === 'qf' && cup.qf.every((t) => t.played)) {
    cup.sf[0].home = cup.qf[0].winner;
    cup.sf[0].away = cup.qf[1].winner;
    cup.sf[1].home = cup.qf[2].winner;
    cup.sf[1].away = cup.qf[3].winner;
    cup.sf[0].weather = pickCupWeather(cup.weatherPref);
    cup.sf[1].weather = pickCupWeather(cup.weatherPref);
    cup.round = 'sf';
  } else if (cup.round === 'sf' && cup.sf.every((t) => t.played)) {
    cup.final.home = cup.sf[0].winner;
    cup.final.away = cup.sf[1].winner;
    cup.final.weather = pickCupWeather(cup.weatherPref);
    cup.round = 'final';
  } else if (cup.round === 'final' && cup.final.played) {
    cup.champion = cup.final.winner;
    cup.round = 'done';
  }
}

export function simulateIdleTies(cup, teamById) {
  const pool = cup.round === 'qf' ? cup.qf : cup.round === 'sf' ? cup.sf : cup.round === 'final' ? [cup.final] : [];
  for (const tie of pool) {
    if (tie.played) continue;
    if (tie.home === cup.playerTeamId || tie.away === cup.playerTeamId) continue;
    simulateTie(tie, teamById);
  }
}

export function recordPlayerCupResult(cup, result, teamById) {
  const tie = currentPlayerTie(cup);
  if (!tie) return cup;
  const playerHome = tie.home === cup.playerTeamId;
  const homeGoals = playerHome ? result.playerGoals : result.oppGoals;
  const awayGoals = playerHome ? result.oppGoals : result.playerGoals;
  tie.homeGoals = homeGoals;
  tie.awayGoals = awayGoals;
  tie.played = true;
  tie.pens = !!result.pens;
  if (result.pens) {
    tie.winner = result.playerWon ? cup.playerTeamId : opponentOf(tie, cup.playerTeamId);
    cup.stats.shootouts += 1;
  } else {
    tie.winner = homeGoals > awayGoals ? tie.home : tie.away;
  }
  cup.stats.played += 1;
  cup.stats.goalsFor += result.playerGoals;
  cup.stats.goalsAgainst += result.oppGoals;
  if (tie.winner === cup.playerTeamId) cup.stats.won += 1;
  else cup.eliminated = true;
  simulateIdleTies(cup, teamById);
  if (!cup.eliminated) fillNextRound(cup);
  if (cup.champion === cup.playerTeamId) {
    cup.trophies = addCupTrophy();
  }
  return cup;
}

function tieScore(tie, teamById) {
  if (!tie.home || !tie.away) return 'TBD';
  const home = teamById(tie.home);
  const away = teamById(tie.away);
  if (!tie.played) return `${home.code}  vs  ${away.code}`;
  const pens = tie.pens ? '  PENS' : '';
  return `${home.code}  ${tie.homeGoals}-${tie.awayGoals}  ${away.code}${pens}`;
}

function tieClass(tie, cup) {
  const mine = tie.home === cup.playerTeamId || tie.away === cup.playerTeamId;
  const live = !tie.played && mine;
  return `cup-tie${mine ? ' mine' : ''}${live ? ' live' : ''}${tie.played ? ' done' : ''}`;
}

export function renderCupBracket(cup, teamById) {
  if (!cup) return '';
  const col = (title, ties) => `
    <div class="cup-col">
      <h3>${title}</h3>
      ${ties.map((tie) => `<div class="${tieClass(tie, cup)}"><span>${tieScore(tie, teamById)}</span><em>${(tie.weather || 'clear').toUpperCase()}</em></div>`).join('')}
    </div>`;
  return `
    <div class="cup-bracket">
      ${col('QUARTER-FINAL', cup.qf)}
      ${col('SEMI-FINAL', cup.sf)}
      ${col('FINAL', [cup.final])}
    </div>
  `;
}
