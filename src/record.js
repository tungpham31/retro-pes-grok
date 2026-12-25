const STORAGE_KEY = 'ubunbun-match-record';

function emptyRecord() {
  return {
    w: 0,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    trophies: 0,
    streak: 0,
    streakKind: '',
  };
}

function clampInt(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}

export function readMatchRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyRecord();
    const parsed = JSON.parse(raw);
    return {
      w: clampInt(parsed.w),
      d: clampInt(parsed.d),
      l: clampInt(parsed.l),
      gf: clampInt(parsed.gf),
      ga: clampInt(parsed.ga),
      trophies: clampInt(parsed.trophies),
      streak: clampInt(parsed.streak),
      streakKind: parsed.streakKind === 'W' || parsed.streakKind === 'D' || parsed.streakKind === 'L' ? parsed.streakKind : '',
    };
  } catch {
    return emptyRecord();
  }
}

function writeMatchRecord(record) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Private mode still keeps the in-memory visit totals if the caller holds them.
  }
  return record;
}

export function recordLocalMatch({ goalsFor = 0, goalsAgainst = 0, trophy = false } = {}) {
  const rec = readMatchRecord();
  const gf = clampInt(goalsFor);
  const ga = clampInt(goalsAgainst);
  rec.gf += gf;
  rec.ga += ga;
  let kind = 'D';
  if (gf > ga) {
    rec.w += 1;
    kind = 'W';
  } else if (gf < ga) {
    rec.l += 1;
    kind = 'L';
  } else {
    rec.d += 1;
  }
  if (rec.streakKind === kind) rec.streak += 1;
  else {
    rec.streakKind = kind;
    rec.streak = 1;
  }
  if (trophy) rec.trophies += 1;
  return writeMatchRecord(rec);
}

export function formatMatchRecord(record = readMatchRecord()) {
  const rec = record || emptyRecord();
  const streak = rec.streak > 0 && rec.streakKind
    ? `${rec.streakKind}${rec.streak}`
    : '—';
  return {
    wdl: `${rec.w}-${rec.d}-${rec.l}`,
    goals: `${rec.gf} / ${rec.ga}`,
    trophies: String(rec.trophies),
    streak,
  };
}

export function paintMatchRecord(el) {
  if (!el) return;
  const view = formatMatchRecord();
  el.innerHTML = `
    <div class="lb-record-cell"><span>W-D-L</span><b>${view.wdl}</b></div>
    <div class="lb-record-cell"><span>GOALS FOR / AGAINST</span><b>${view.goals}</b></div>
    <div class="lb-record-cell"><span>CUPS &amp; LEAGUES WON</span><b>${view.trophies}</b></div>
    <div class="lb-record-cell"><span>CURRENT STREAK</span><b>${view.streak}</b></div>
  `;
}
