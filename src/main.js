import { TEAMS, teamById, teamRatings, resolveKits, kitsClash, kitFor } from './teams.js';
import {
  createCup,
  currentPlayerTie,
  opponentOf,
  readCupTrophies,
  recordPlayerCupResult,
  renderCupBracket,
  roundLabel,
  simulateIdleTies,
} from './cup.js';
import {
  clearLeague,
  createLeague,
  currentLeagueFixture,
  loadLeague,
  matchdayLabel,
  opponentOfLeague,
  readLeagueTrophies,
  recordPlayerLeagueResult,
  renderLeagueTable,
} from './league.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { MatchEngine } from './match.js';
import { preloadAthletes } from './players.js';
import { createSocial } from './social.js';
import { recordLocalMatch } from './record.js';
import { createControls } from './controls.js';
import { createOnline } from './online.js';
import {
  createFormationAnimator,
  drawStartingXiPitch,
  previewFormationPlayers,
  tickFormationAnimator,
} from './formationView.js';

const social = createSocial();
const controls = createControls();
await preloadAthletes();

const canvas = document.getElementById('view');
const audio = new GameAudio();
const input = new Input();
const match = new MatchEngine(canvas, audio);

const state = {
  screen: 'title',
  titleIndex: 0,
  homeId: 'bra',
  awayId: 'ita',
  homeKitSide: 'home',
  awayKitSide: 'home',
  teamFocus: 'home',
  difficulty: readDifficulty(),
  timeOfDay: 'day',
  weather: 'clear',
  cameraMode: 'wide',
  stadium: 'sansiro',
  versus: false,
  cpuVsCpu: false,
  online: false,
  extraTime: false,
  cupWeather: 'random',
  cupTeamId: 'bra',
  cup: null,
  leagueTeamId: 'bra',
  league: loadLeague(),
  leagueMatch: false,
  pendingChampion: null,
  recordedMatch: false,
  formation: '4-4-2',
  minutes: 3,
  setupIndex: 0,
  pauseIndex: 0,
  fullIndex: 0,
  subsFrom: 'pause',
  subsSlot: 9,
  subsBench: 4,
  leaderboardFrom: 'title',
  crt: false,
  last: performance.now(),
};

const titleButtons = [...document.querySelectorAll('#screen-title .menu-btn')];
const pauseButtons = [...document.querySelectorAll('#screen-pause .menu-btn')];
const setupFormAnim = createFormationAnimator();
const pauseFormAnim = createFormationAnimator();
const halfFormAnim = createFormationAnimator();
const subsFormAnim = createFormationAnimator();
const MENU_MUSIC_SCREENS = new Set(['title', 'setup', 'league', 'cup', 'league-select', 'cup-select', 'online', 'lobby']);
const DIFF_KEY = 'ubunbun-difficulty';
const DIFF_IDS = ['beginner', 'amateur', 'regular', 'professional', 'top'];

function readDifficulty() {
  try {
    const raw = localStorage.getItem(DIFF_KEY);
    if (DIFF_IDS.includes(raw)) return raw;
  } catch {
    // Ignore private-mode storage failures.
  }
  return 'regular';
}

function writeDifficulty(value) {
  try {
    localStorage.setItem(DIFF_KEY, DIFF_IDS.includes(value) ? value : 'regular');
  } catch {
    // Ignore private-mode storage failures.
  }
}

function unlockAudio() {
  audio.unlock();
}

function show(screen) {
  state.screen = screen;
  document.body.classList.toggle('menu-cursor', screen !== 'match');
  document.body.classList.toggle('match-live', screen === 'match');
  document.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
  const hud = document.getElementById('hud');
  if (screen === 'match') {
    hud.classList.remove('hidden');
  } else if (screen === 'pause' || screen === 'half' || screen === 'full' || screen === 'subs') {
    hud.classList.remove('hidden');
    document.getElementById(`screen-${screen}`).classList.add('active');
  } else {
    hud.classList.add('hidden');
  }
  if (screen !== 'match' && screen !== 'pause' && screen !== 'half' && screen !== 'full' && screen !== 'leaderboard' && screen !== 'subs') {
    document.getElementById(`screen-${screen}`).classList.add('active');
  }
  if (screen === 'leaderboard') {
    hud.classList.toggle('hidden', state.leaderboardFrom === 'title' || state.leaderboardFrom === 'setup');
    document.getElementById('screen-leaderboard').classList.add('active');
    social.refreshLeaderboard();
  }
  if (screen !== 'match') {
    document.getElementById('letterbox')?.classList.remove('on');
    document.getElementById('hud')?.classList.remove('celebrate');
    document.getElementById('hud')?.classList.remove('replay');
    document.getElementById('replay-label')?.classList.add('hidden');
    document.getElementById('replay-telemetry')?.classList.add('hidden');
    document.getElementById('replay-skip')?.classList.add('hidden');
    document.getElementById('replay-vcr')?.classList.add('hidden');
    document.getElementById('camera-toast')?.classList.add('hidden');
    document.getElementById('gk-dist-hint')?.classList.add('hidden');
    document.getElementById('setpiece-taker')?.classList.add('hidden');
    document.getElementById('carrier-gauge')?.classList.add('hidden');
    document.getElementById('finesse-tag')?.classList.add('hidden');
    document.getElementById('yellow-card')?.classList.add('hidden');
    document.getElementById('red-card')?.classList.add('hidden');
    document.getElementById('gk-rush-pip')?.classList.add('hidden');
    document.getElementById('offside-trap-pip')?.classList.add('hidden');
    document.getElementById('strategy-pip')?.classList.add('hidden');
    document.getElementById('hud-home-strategy')?.classList.add('hidden');
    document.getElementById('hud-away-strategy')?.classList.add('hidden');
    document.getElementById('training-hint')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
    document.getElementById('penalty-hud')?.classList.add('hidden');
    document.getElementById('setpiece-hud')?.classList.add('hidden');
    document.getElementById('shootout-strip')?.classList.add('hidden');
    document.getElementById('sub-bar')?.classList.add('hidden');
    document.getElementById('lineup-sweep')?.classList.add('hidden');
    document.getElementById('stadium-intro')?.classList.add('hidden');
    document.getElementById('offside-chyron')?.classList.add('hidden');
    document.getElementById('hud-stoppage')?.classList.add('hidden');
    document.getElementById('advantage-badge')?.classList.add('hidden');
    document.getElementById('one-two-badge')?.classList.add('hidden');
    document.getElementById('shield-pill')?.classList.add('hidden');
    document.getElementById('super-cancel-pill')?.classList.add('hidden');
    document.getElementById('chip-shot-pill')?.classList.add('hidden');
    document.getElementById('finesse-pill')?.classList.add('hidden');
    document.getElementById('team-press-pill')?.classList.add('hidden');
    document.getElementById('knuckle-pill')?.classList.add('hidden');
    document.getElementById('exit-highlights')?.classList.add('hidden');
    document.getElementById('runner-arrow')?.classList.add('hidden');
    document.getElementById('champions-banner')?.classList.add('hidden');
    document.getElementById('champions-skip')?.classList.add('hidden');
  }
  audio.setMenuWanted(MENU_MUSIC_SCREENS.has(screen));
  paintFormationViews();
  if (screen === 'teams') renderTeams();
  if (screen === 'setup') renderSetup();
  if (screen === 'cup-select') renderCupSelect();
  if (screen === 'cup') renderCup();
  if (screen === 'cup-champion') renderCupChampion();
  if (screen === 'cup-out') renderCupOut();
  if (screen === 'league-select') renderLeagueSelect();
  if (screen === 'league') renderLeague();
  if (screen === 'league-champion') renderLeagueChampion();
  if (screen === 'pause') {
    renderPauseFormation();
    renderSummary('pause');
  }
  if (screen === 'half') {
    renderSummary('half');
    paintFormationViews();
  }
  if (screen === 'full') renderSummary('full');
  if (screen === 'subs') renderSubs();
}

function setCrt(on) {
  state.crt = on;
  document.getElementById('crt').classList.toggle('off', !on);
  const label = on ? 'CRT SCANLINES: ON' : 'CRT SCANLINES: OFF';
  document.querySelectorAll('[data-action="toggle-crt"]').forEach((btn) => {
    if (btn.closest('#screen-title')) btn.textContent = label;
  });
}

function setMuteLabel() {
  const sfx = audio.sfxOn;
  const music = audio.musicOn;
  const commentary = match.commentaryOn !== false;
  document.getElementById('mute-btn').textContent = sfx ? 'SFX ON' : 'SFX OFF';
  document.querySelectorAll('[data-action="toggle-sfx"], [data-action="toggle-mute"]').forEach((btn) => {
    if (btn.closest('#screen-title')) btn.textContent = sfx ? 'SFX: ON' : 'SFX: OFF';
    else btn.textContent = sfx ? 'SFX: ON' : 'SFX: OFF';
  });
  document.querySelectorAll('[data-action="toggle-music"]').forEach((btn) => {
    if (btn.closest('#screen-title')) btn.textContent = music ? 'MUSIC: ON' : 'MUSIC: OFF';
    else btn.textContent = music ? 'MUSIC: ON' : 'MUSIC: OFF';
  });
  document.querySelectorAll('[data-action="toggle-commentary"]').forEach((btn) => {
    btn.textContent = commentary ? 'COMMENTARY: ON' : 'COMMENTARY: OFF';
  });
}

function paintShotMap(shots) {
  const canvas = document.getElementById('full-shot-map');
  if (!canvas) return;
  const g = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  g.fillStyle = '#1f5a28';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#246b30';
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) g.fillRect((i * w) / 8, 0, w / 8, h);
  }
  g.strokeStyle = 'rgba(244, 247, 239, 0.82)';
  g.lineWidth = 1.4;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.beginPath();
  g.moveTo(w / 2, 8);
  g.lineTo(w / 2, h - 8);
  g.stroke();
  g.beginPath();
  g.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
  g.stroke();
  g.strokeRect(8, h * 0.22, 34, h * 0.56);
  g.strokeRect(w - 42, h * 0.22, 34, h * 0.56);
  g.strokeRect(8, h * 0.36, 14, h * 0.28);
  g.strokeRect(w - 22, h * 0.36, 14, h * 0.28);
  const plot = (shot) => {
    const px = 8 + ((shot.x + 52.5) / 105) * (w - 16);
    const py = 8 + ((shot.z + 34) / 68) * (h - 16);
    if (shot.outcome === 'goal') {
      g.fillStyle = '#f0c14b';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 5.4 : 2.3;
        const x = px + Math.cos(a) * r;
        const y = py + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
    } else if (shot.outcome === 'woodwork') {
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 2;
      g.strokeRect(px - 3.4, py - 3.4, 6.8, 6.8);
      g.strokeStyle = 'rgba(244, 247, 239, 0.82)';
      g.lineWidth = 1.4;
    } else {
      g.beginPath();
      g.fillStyle = shot.team === 0 ? '#7dd3fc' : '#fda4af';
      g.arc(px, py, shot.outcome === 'save' ? 3.6 : 3.1, 0, Math.PI * 2);
      g.fill();
      if (shot.outcome === 'save') {
        g.strokeStyle = '#fff';
        g.lineWidth = 1.2;
        g.stroke();
      }
    }
  };
  (shots || []).forEach(plot);
}

function paintRatings(hud) {
  const el = document.getElementById('full-ratings');
  if (!el) return;
  const motm = hud.motm;
  const rows = (hud.ratings || []).slice(0, 6);
  el.innerHTML = `<div class="rating-head">PLAYER MATCH RATINGS</div>`
    + rows.map((row) => {
      const mine = motm && row.name === motm.name && row.team === motm.team;
      return `<div class="rating-row${mine ? ' motm' : ''}"><span>${row.number} ${row.name}${mine ? ' <i class="mom-badge">★ MOM</i>' : ''}</span><b>${row.rating.toFixed(1)}</b></div>`;
    }).join('');
}

function paintFormationViews() {
  const home = teamById(state.homeId);
  if (state.screen === 'setup') {
    tickFormationAnimator(
      setupFormAnim,
      document.getElementById('setup-formation-pitch'),
      state.formation,
      previewFormationPlayers(home, state.formation, 19),
    );
  }
  const live = match?.players?.length ? match.squadCards(0) : previewFormationPlayers(home, state.formation, 19);
  if (state.screen === 'half') {
    tickFormationAnimator(
      halfFormAnim,
      document.getElementById('half-formation-pitch'),
      state.formation,
      live,
    );
  }
  if (state.screen === 'pause') {
    tickFormationAnimator(
      pauseFormAnim,
      document.getElementById('pause-formation-pitch'),
      state.formation,
      live,
    );
  }
  if (state.screen === 'subs') {
    tickFormationAnimator(
      subsFormAnim,
      document.getElementById('subs-formation-pitch'),
      state.formation,
      live,
    );
  }
}

function statBars(team) {
  return ['att', 'mid', 'def', 'spd'].map((k) => {
    const label = { att: 'ATT', mid: 'MID', def: 'DEF', spd: 'SPD' }[k];
    return `<div class="stat-row"><span>${label}</span><div class="bar"><i style="width:${team.stats[k] * 10}%"></i></div></div>`;
  }).join('');
}

function renderTeams() {
  const homeList = document.getElementById('home-list');
  const awayList = document.getElementById('away-list');
  const make = (team, side) => {
    const selected = (side === 'home' ? state.homeId : state.awayId) === team.id;
    return `<button class="team-card ${selected ? 'selected' : ''}" data-side="${side}" data-id="${team.id}">
      <span class="kit-dot" style="background:${team.home.shirt}"></span>
      <span>${team.name}</span>
      <span class="code">${team.code}</span>
    </button>`;
  };
  homeList.innerHTML = TEAMS.map((t) => make(t, 'home')).join('');
  awayList.innerHTML = TEAMS.map((t) => make(t, 'away')).join('');
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  document.getElementById('matchup-preview').innerHTML = `
    <div><b>${home.code}</b>${statBars(home)}</div>
    <div style="margin-top:8px"><b>${away.code}</b>${statBars(away)}</div>
  `;
}

function resetKitSides() {
  state.homeKitSide = 'home';
  state.awayKitSide = 'home';
  applyAutoKitClash();
}

function applyAutoKitClash() {
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const kits = resolveKits(home, away, state.homeKitSide, state.awayKitSide);
  state.homeKitSide = kits.homeSide;
  state.awayKitSide = kits.awaySide;
  return kits;
}

function toggleKitSide(side) {
  if (side === 'home') state.homeKitSide = state.homeKitSide === 'away' ? 'home' : 'away';
  else state.awayKitSide = state.awayKitSide === 'away' ? 'home' : 'away';
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const homeKit = kitFor(home, state.homeKitSide);
  const awayKit = kitFor(away, state.awayKitSide);
  if (kitsClash(homeKit, awayKit)) {
    if (side === 'home') {
      const alt = state.awayKitSide === 'away' ? 'home' : 'away';
      if (!kitsClash(homeKit, kitFor(away, alt))) state.awayKitSide = alt;
    } else {
      const alt = state.homeKitSide === 'away' ? 'home' : 'away';
      if (!kitsClash(kitFor(home, alt), awayKit)) state.homeKitSide = alt;
    }
  }
}

function paintSetupTeam(el, team, side) {
  if (!el) return;
  const kitSide = side === 'away' ? state.awayKitSide : state.homeKitSide;
  const kit = kitFor(team, kitSide);
  el.innerHTML = `<i class="kit-swatch kit-strip"><i style="background:${kit.shirt}"></i><i style="background:${kit.trim || kit.shirt}"></i><i style="background:${kit.shorts}"></i><i style="background:${kit.socks}"></i></i><b>${team.name.toUpperCase()}</b><span>${team.code}</span><button type="button" class="kit-toggle ${kitSide === 'away' ? 'away' : ''}" data-kit-side="${side}">${kitSide === 'away' ? 'AWAY' : 'HOME'}</button>`;
}

function paintSetupRatings(el, team) {
  if (!el) return;
  const ratings = teamRatings(team);
  el.innerHTML = ['att', 'def', 'spd', 'tec'].map((key) => {
    const label = { att: 'ATT', def: 'DEF', spd: 'SPD', tec: 'TEC' }[key];
    const value = ratings[key];
    return `<div class="setup-stat"><span>${label}</span><div class="bar"><i style="width:${value * 10}%"></i></div><b>${value}</b></div>`;
  }).join('');
}

function renderSetup() {
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  document.getElementById('setup-fixture').textContent = `${home.code} vs ${away.code}`;
  applyAutoKitClash();
  paintSetupTeam(document.getElementById('setup-home'), home, 'home');
  paintSetupTeam(document.getElementById('setup-away'), away, 'away');
  paintSetupRatings(document.getElementById('setup-home-ratings'), home);
  paintSetupRatings(document.getElementById('setup-away-ratings'), away);
  document.querySelectorAll('#diff-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.diff === state.difficulty);
  });
  document.querySelectorAll('#time-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.time === state.timeOfDay);
  });
  document.querySelectorAll('#weather-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.weather === state.weather);
  });
  const atmosphere = state.weather === 'rain' ? 'rain' : state.timeOfDay === 'evening' ? 'dusk' : state.timeOfDay;
  document.querySelectorAll('#atmosphere-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.atmosphere === atmosphere);
  });
  document.querySelectorAll('#len-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.len) === state.minutes);
  });
  document.querySelectorAll('#form-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.form === state.formation);
  });
  document.querySelectorAll('#camera-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.camera === state.cameraMode);
  });
  document.querySelectorAll('#stadium-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.stadium === state.stadium);
  });
  document.querySelectorAll('#mode-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.mode === (state.online ? 'online' : state.cpuVsCpu ? 'cpu_vs_cpu' : state.versus ? 'versus' : 'cpu'));
  });
  document.querySelectorAll('#et-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.et === (state.extraTime ? 'on' : 'off'));
  });
  paintFormationViews();
}

function renderPauseFormation() {
  document.querySelectorAll('#pause-form-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.pauseForm === state.formation);
  });
  document.querySelectorAll('#pause-camera-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.pauseCamera === state.cameraMode);
  });
  paintFormationViews();
}

function paintFormArrow(el, form) {
  if (!el) return;
  const arrow = form?.formArrow || '→';
  el.textContent = arrow;
  el.className = `form-arrow ${form?.form || 'normal'}`;
  el.style.color = form?.formColor || '#22c55e';
  el.title = form?.formLabel || 'NORMAL';
}

function stamClass(value) {
  const stam = Math.max(0, Math.min(1, Number(value) || 0));
  if (stam < 0.25) return 'low';
  if (stam < 0.55) return 'mid';
  return 'high';
}

function renderSubs() {
  const xi = match.squadCards(0);
  const bench = match.benchCards(0);
  const left = match.subsLeft?.[0] ?? 3;
  const leftEl = document.getElementById('subs-left');
  if (leftEl) leftEl.textContent = `SUBS LEFT  ${left}`;
  const xiEl = document.getElementById('subs-xi');
  const benchEl = document.getElementById('subs-bench');
  if (xiEl) {
    xiEl.innerHTML = xi.map((p) => `
      <button class="subs-row${p.slot === state.subsSlot ? ' selected' : ''}" type="button" data-sub-slot="${p.slot}">
        <span>${p.pos}</span>
        <b>${p.number}</b>
        <span>${p.name}</span>
        <i class="form-arrow ${p.form || 'normal'}" style="color:${p.formColor || '#22c55e'}">${p.formArrow || '→'}</i>
        <span class="stam ${stamClass(p.stamina)}"><i style="width:${Math.round((p.stamina || 0) * 100)}%"></i></span>
        <i class="ycard${p.yellow ? ' on' : ''}"></i>
      </button>
    `).join('');
  }
  if (benchEl) {
    benchEl.innerHTML = bench.map((p) => `
      <button class="subs-row${p.idx === state.subsBench ? ' selected' : ''}${p.used ? ' used' : ''}" type="button" data-sub-bench="${p.idx}" ${p.used ? 'disabled' : ''}>
        <span>${p.pos}</span>
        <b>${p.number}</b>
        <span>${p.name}</span>
        <i class="form-arrow ${p.form || 'normal'}" style="color:${p.formColor || '#22c55e'}">${p.formArrow || '→'}</i>
        <span class="stam high"><i style="width:${Math.round((p.stamina || 1) * 100)}%"></i></span>
        <i class="ycard"></i>
      </button>
    `).join('');
  }
  xiEl?.querySelector('.subs-row.selected')?.scrollIntoView({ block: 'nearest' });
  const status = document.getElementById('subs-status');
  const starter = xi.find((p) => p.slot === state.subsSlot);
  const incoming = bench.find((p) => p.idx === state.subsBench);
  if (status) {
    if (left <= 0) status.textContent = 'NO SUBSTITUTIONS LEFT';
    else if (starter && incoming && !incoming.used) status.textContent = `OUT ${starter.number} ${starter.name}   ·   IN ${incoming.number} ${incoming.name}`;
    else status.textContent = 'SELECT A PLAYER TO COME OFF';
  }
}

function openSubs(from) {
  state.subsFrom = from || (state.screen === 'half' ? 'half' : 'pause');
  match.paused = true;
  show('subs');
}

function closeSubs() {
  const back = state.subsFrom === 'half' ? 'half' : 'pause';
  match.paused = true;
  show(back);
}

function confirmSub() {
  const result = match.applySubstitution(0, state.subsSlot, state.subsBench);
  if (!result?.ok) {
    const status = document.getElementById('subs-status');
    if (status) status.textContent = result?.reason || 'CANNOT SUBSTITUTE';
    audio.menu();
    return;
  }
  audio.confirm();
  const bench = match.benchCards(0);
  const next = bench.find((p) => !p.used);
  if (next) state.subsBench = next.idx;
  renderSubs();
}

function paintMentality(el, level) {
  if (!el) return;
  const ment = Math.max(0, Math.min(4, Number(level) || 0));
  el.className = `ment-pips m${ment}`;
  el.innerHTML = [0, 1, 2, 3, 4].map((i) => {
    const h = 6 + i * 2;
    return `<i class="${i <= ment ? 'on' : ''}" style="height:${h}px"></i>`;
  }).join('');
}

function passPct(stats) {
  const total = stats?.passes || 0;
  if (!total) return 0;
  return Math.round(((stats.passOk || 0) / total) * 100);
}

function statBarRow(label, homeVal, awayVal, homeText, awayText) {
  const h = Math.max(0, Number(homeVal) || 0);
  const a = Math.max(0, Number(awayVal) || 0);
  const empty = h === 0 && a === 0;
  const sum = h + a || 1;
  const homeW = empty ? 50 : Math.round((h / sum) * 100);
  const awayW = empty ? 50 : 100 - homeW;
  return `<div class="stat-bar-row${empty ? ' empty' : ''}">
    <span class="stat-val home">${homeText}</span>
    <div class="stat-bar-mid">
      <b>${label}</b>
      <div class="stat-bar${empty ? ' neutral' : ''}">
        <i class="home" style="width:${homeW}%"></i>
        <i class="away" style="width:${awayW}%"></i>
      </div>
    </div>
    <span class="stat-val away">${awayText}</span>
  </div>`;
}

function paintScorers(id, scorers) {
  const el = document.getElementById(id);
  if (!el) return;
  const home = scorers?.[0] || [];
  const away = scorers?.[1] || [];
  const col = (lines, side) => `<div class="scorer-col ${side}">${lines.map((line) => `<span>${line}</span>`).join('')}</div>`;
  el.innerHTML = col(home, 'home') + col(away, 'away');
}

function renderSummary(which) {
  const hud = match.hud();
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const score = `${home.code}  ${hud.score[0]} - ${hud.score[1]}  ${away.code}`;
  const hs = hud.stats[0] || {};
  const as = hud.stats[1] || {};
  const html = `<div class="row head"><span>${home.code}</span><span>MATCH STATS</span><span>${away.code}</span></div>`
    + statBarRow('POSSESSION %', hud.poss[0], hud.poss[1], `${hud.poss[0]}%`, `${hud.poss[1]}%`)
    + statBarRow('SHOTS (ON TARGET)', hs.shots || 0, as.shots || 0, `${hs.shots || 0} (${hs.onTarget || 0})`, `${as.shots || 0} (${as.onTarget || 0})`)
    + statBarRow('PASS COMPLETION %', passPct(hs), passPct(as), `${passPct(hs)}%`, `${passPct(as)}%`)
    + statBarRow('TACKLES', hs.tackles || 0, as.tackles || 0, hs.tackles || 0, as.tackles || 0)
    + statBarRow('CORNERS', hs.corners || 0, as.corners || 0, hs.corners || 0, as.corners || 0)
    + statBarRow('OFFSIDES', hs.offsides || 0, as.offsides || 0, hs.offsides || 0, as.offsides || 0);
  if (which === 'pause') {
    const el = document.getElementById('pause-stats');
    if (el) el.innerHTML = html;
    return;
  }
  if (which === 'half') {
    document.getElementById('half-score').textContent = score;
    paintScorers('half-scorers', hud.scorers);
    document.getElementById('half-stats').innerHTML = html;
    const etBreak = match.half === 3;
    const title = document.getElementById('half-title');
    const cont = document.getElementById('half-continue');
    if (title) title.textContent = etBreak ? 'EXTRA TIME' : 'HALF TIME';
    if (cont) cont.textContent = etBreak ? '▶ ET 2ND KICKOFF' : '▶ 2ND HALF KICKOFF';
    const staminaEl = document.getElementById('half-stamina');
    if (staminaEl) {
      const tired = hud.tiredStarters || match.tiredStarters?.() || [];
      if (tired.length) {
        staminaEl.classList.remove('ok');
        staminaEl.textContent = `STAMINA ALERT  ·  ${tired.map((p) => `${p.number} ${p.name} ${Math.round((p.stamina || 0) * 100)}%`).join('   ·   ')}`;
      } else {
        staminaEl.classList.add('ok');
        staminaEl.textContent = 'STAMINA  ·  STARTING XI LOOKING FRESH';
      }
    }
    document.querySelectorAll('#half-form-row .choice').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.halfForm === state.formation);
    });
    document.getElementById('half-formation')?.classList.remove('hidden');
  } else {
    document.getElementById('full-score').textContent = score;
    paintScorers('full-scorers', hud.scorers);
    document.getElementById('full-stats').innerHTML = html;
    const replayBtn = document.getElementById('full-goal-replays');
    if (replayBtn) {
      replayBtn.disabled = !(hud.goalCount > 0);
      replayBtn.textContent = 'WATCH HIGHLIGHTS';
    }
    const motm = hud.motm || match.manOfTheMatch();
    const motmEl = document.getElementById('full-motm');
    if (motmEl) {
      motmEl.textContent = motm
        ? `MAN OF THE MATCH: #${motm.number} ${motm.name} (${motm.rating.toFixed(1)})`
        : 'MAN OF THE MATCH';
    }
    paintShotMap(hud.shotLog || match.shotLog);
    paintRatings({ ...hud, motm });
    const [hs, as] = hud.score;
    const shootout = match.shootout;
    const shootBtn = document.getElementById('full-shootout');
    if (shootout?.done) {
      const winner = shootout.winner === 0 ? home : away;
      document.getElementById('full-result').textContent = `${winner.name.toUpperCase()} WIN ON PENALTIES`;
      document.getElementById('full-score').textContent = `${home.code}  ${match.shootoutScore(0)} - ${match.shootoutScore(1)}  ${away.code}`;
      shootBtn?.classList.add('hidden');
    } else {
      document.getElementById('full-result').textContent = hs === as ? 'DRAW' : hs > as ? `${home.name.toUpperCase()} WIN` : `${away.name.toUpperCase()} WIN`;
      shootBtn?.classList.toggle('hidden', hs !== as);
    }
  }
}

function paintPortrait(el, kit) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2418';
  g.fillRect(0, 0, 48, 48);
  g.fillStyle = '#d7a57a';
  g.beginPath();
  g.ellipse(24, 20, 11, 13, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a2118';
  g.beginPath();
  g.ellipse(24, 12, 12, 8, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#1f2937';
  g.fillRect(19, 19, 3, 3);
  g.fillRect(27, 19, 3, 3);
  g.fillStyle = kit.shirt;
  g.fillRect(8, 34, 32, 14);
  g.fillStyle = kit.trim || '#f8fafc';
  g.fillRect(8, 34, 32, 3);
  el.style.background = `center / cover no-repeat url(${c.toDataURL()})`;
}

function paintCrest(el, kit, code) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = kit.shirt;
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = kit.trim || '#f8fafc';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = kit.shorts || '#111827';
  g.beginPath();
  g.arc(32, 32, 18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = kit.shirt;
  g.font = 'bold 13px Arial Black, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(code, 32, 33);
  el.style.background = `center / cover no-repeat url(${c.toDataURL()})`;
}

function startMatch(opts = {}) {
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const kits = resolveKits(home, away, state.homeKitSide, state.awayKitSide);
  state.homeKitSide = kits.homeSide;
  state.awayKitSide = kits.awaySide;
  match.begin({
    home,
    away,
    homeKit: kits.homeKit,
    awayKit: kits.awayKit,
    homeGk: kits.homeGk,
    awayGk: kits.awayGk,
    difficulty: (opts.cpuVsCpu ?? state.cpuVsCpu) ? 'top' : state.difficulty,
    minutes: state.minutes,
    timeOfDay: state.timeOfDay,
    weather: opts.weather || state.weather,
    cameraMode: state.cameraMode,
    formation: state.formation,
    awayFormation: opts.awayFormation || state.awayFormation || '4-4-2',
    stadium: state.stadium,
    versus: !!(opts.versus ?? state.versus) && !opts.training && !opts.shootout && !(opts.cpuVsCpu ?? state.cpuVsCpu),
    cpuVsCpu: !!(opts.cpuVsCpu ?? state.cpuVsCpu) && !opts.training && !opts.shootout,
    onlineRole: opts.onlineRole || '',
    extraTime: !!(opts.extraTime ?? (state.cup ? true : state.extraTime)) && !opts.training && !opts.shootout && !state.leagueMatch,
    shootout: !!opts.shootout,
    training: !!opts.training,
    cup: !!state.cup,
  });
  document.getElementById('hud-home-code').textContent = home.code;
  document.getElementById('hud-away-code').textContent = away.code;
  paintCrest(document.getElementById('hud-home-swatch'), kits.homeKit, home.code);
  paintCrest(document.getElementById('hud-away-swatch'), kits.awayKit, away.code);
  paintPortrait(document.getElementById('hud-home-chip'), kits.homeKit);
  paintPortrait(document.getElementById('hud-away-chip'), kits.awayKit);
  state.homeShirt = kits.homeKit.shirt;
  state.awayShirt = kits.awayKit.shirt;
  renderPauseFormation();
  audio.setMenuWanted(false);
  state.recordedMatch = false;
  show('match');
}

function cycleTeam(side, dir) {
  const key = side === 'home' ? 'homeId' : 'awayId';
  const idx = TEAMS.findIndex((t) => t.id === state[key]);
  state[key] = TEAMS[(idx + dir + TEAMS.length) % TEAMS.length].id;
  resetKitSides();
  renderTeams();
}

function renderCupSelect() {
  const list = document.getElementById('cup-team-list');
  if (!list) return;
  list.innerHTML = TEAMS.map((team) => {
    const selected = state.cupTeamId === team.id;
    return `<button class="team-card ${selected ? 'selected' : ''}" data-cup-team="${team.id}">
      <span class="kit-dot" style="background:${team.home.shirt}"></span>
      <span>${team.name}</span>
      <span class="code">${team.code}</span>
    </button>`;
  }).join('');
  document.querySelectorAll('#cup-weather-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.cupWeather === state.cupWeather);
  });
  const trophies = document.getElementById('cup-trophy-count');
  if (trophies) trophies.textContent = `TROPHIES  ${readCupTrophies()}`;
}

function renderCup() {
  const cup = state.cup;
  if (!cup) return;
  const label = document.getElementById('cup-round-label');
  if (label) label.textContent = roundLabel(cup.round);
  const bracket = document.getElementById('cup-bracket');
  if (bracket) bracket.innerHTML = renderCupBracket(cup, teamById);
  const tie = currentPlayerTie(cup);
  const next = document.getElementById('cup-next-fixture');
  const playBtn = document.querySelector('#screen-cup [data-action="cup-play"]');
  if (tie) {
    const opp = teamById(opponentOf(tie, cup.playerTeamId));
    const you = teamById(cup.playerTeamId);
    if (next) next.textContent = `NEXT  ${you.code} vs ${opp.code}   ·   ${(tie.weather || 'clear').toUpperCase()}`;
    playBtn?.classList.remove('hidden');
  } else {
    if (next) next.textContent = cup.eliminated ? 'ELIMINATED' : 'CUP COMPLETE';
    playBtn?.classList.add('hidden');
  }
}

function renderCupChampion() {
  const cup = state.cup;
  const team = teamById(cup?.champion || cup?.playerTeamId || 'bra');
  const name = document.getElementById('cup-champion-team');
  if (name) name.textContent = team.name.toUpperCase();
  const stats = cup?.stats || { played: 0, won: 0, goalsFor: 0, goalsAgainst: 0, shootouts: 0 };
  const el = document.getElementById('cup-champion-stats');
  if (el) {
    el.innerHTML = `
      <div class="row"><span>${stats.played}</span><span>MATCHES</span><span>${stats.won}</span></div>
      <div class="row"><span>${stats.goalsFor}</span><span>GOALS FOR</span><span>${stats.goalsAgainst}</span></div>
      <div class="row"><span>${stats.shootouts}</span><span>SHOOTOUTS</span><span>${cup?.trophies ?? readCupTrophies()}</span></div>
      <div class="row head"><span>PLAYED</span><span>TROPHY LIFT</span><span>CUPS WON</span></div>
    `;
  }
}

function renderCupOut() {
  const cup = state.cup;
  const copy = document.getElementById('cup-out-copy');
  if (copy) copy.textContent = `${teamById(cup?.playerTeamId || 'bra').name.toUpperCase()} ARE OUT OF THE CUP`;
  const bracket = document.getElementById('cup-out-bracket');
  if (bracket && cup) bracket.innerHTML = renderCupBracket(cup, teamById);
}

function renderLeagueSelect() {
  const list = document.getElementById('league-team-list');
  if (!list) return;
  list.innerHTML = TEAMS.map((team) => {
    const selected = state.leagueTeamId === team.id;
    return `<button class="team-card ${selected ? 'selected' : ''}" data-league-team="${team.id}">
      <span class="kit-dot" style="background:${team.home.shirt}"></span>
      <span>${team.name}</span>
      <span class="code">${team.code}</span>
    </button>`;
  }).join('');
  const trophies = document.getElementById('league-trophy-count');
  if (trophies) trophies.textContent = `TROPHIES  ${readLeagueTrophies()}`;
}

function renderLeague() {
  const league = state.league;
  if (!league) return;
  const label = document.getElementById('league-matchday');
  if (label) label.textContent = matchdayLabel(league);
  const table = document.getElementById('league-table');
  if (table) table.innerHTML = renderLeagueTable(league, teamById);
  const fixture = currentLeagueFixture(league);
  const next = document.getElementById('league-next-fixture');
  const playBtn = document.querySelector('#screen-league [data-action="league-play"]');
  if (fixture) {
    const opp = teamById(opponentOfLeague(fixture, league.playerTeamId));
    const you = teamById(league.playerTeamId);
    const last = league.lastResult;
    const lastCopy = last
      ? `LAST  ${teamById(last.home).code} ${last.homeGoals}-${last.awayGoals} ${teamById(last.away).code}   ·   `
      : '';
    if (next) next.textContent = `${lastCopy}NEXT  ${you.code} vs ${opp.code}`;
    playBtn?.classList.remove('hidden');
  } else {
    if (next) next.textContent = league.complete ? 'LEAGUE COMPLETE' : 'NO FIXTURE';
    playBtn?.classList.add('hidden');
  }
}

function renderLeagueChampion() {
  const league = state.league;
  const team = teamById(league?.champion || league?.playerTeamId || 'bra');
  const name = document.getElementById('league-champion-team');
  if (name) name.textContent = team.name.toUpperCase();
  const table = document.getElementById('league-champion-table');
  if (table && league) table.innerHTML = renderLeagueTable(league, teamById);
}

function startLeagueMatch() {
  const league = state.league;
  const fixture = currentLeagueFixture(league);
  if (!fixture) return;
  const oppId = opponentOfLeague(fixture, league.playerTeamId);
  const playerHome = fixture.home === league.playerTeamId;
  state.homeId = playerHome ? league.playerTeamId : oppId;
  state.awayId = playerHome ? oppId : league.playerTeamId;
  state.leagueMatch = true;
  startMatch({ versus: false, extraTime: false });
}

function finishLeagueMatch() {
  const league = state.league;
  if (!league) {
    show('full');
    return;
  }
  const playerHome = state.homeId === league.playerTeamId;
  recordPlayerLeagueResult(league, {
    playerGoals: playerHome ? match.score[0] : match.score[1],
    oppGoals: playerHome ? match.score[1] : match.score[0],
  }, teamById);
  state.leagueMatch = false;
  const gf = playerHome ? match.score[0] : match.score[1];
  const ga = playerHome ? match.score[1] : match.score[0];
  const trophy = !!(league.complete && league.champion === league.playerTeamId);
  if (!state.recordedMatch) {
    recordLocalMatch({ goalsFor: gf, goalsAgainst: ga, trophy });
    state.recordedMatch = true;
  }
  if (trophy) {
    const team = teamById(league.playerTeamId);
    match.startTrophyCeremony(playerHome ? 0 : 1, team.name);
    state.pendingChampion = 'league';
    show('match');
    return;
  }
  match.setMenuMode();
  if (league.complete) show('league-champion');
  else show('league');
}

function startCupMatch() {
  const cup = state.cup;
  const tie = currentPlayerTie(cup);
  if (!tie) return;
  const oppId = opponentOf(tie, cup.playerTeamId);
  state.homeId = cup.playerTeamId;
  state.awayId = oppId;
  state.weather = tie.weather === 'rain' ? 'rain' : 'clear';
  startMatch({ weather: state.weather, extraTime: true, versus: false });
}

function finishCupMatch() {
  const cup = state.cup;
  if (!cup) {
    show('full');
    return;
  }
  const shootout = match.shootout;
  const playerGoals = shootout?.done ? match.shootoutScore(0) : match.score[0];
  const oppGoals = shootout?.done ? match.shootoutScore(1) : match.score[1];
  const playerWon = shootout?.done ? shootout.winner === 0 : match.score[0] > match.score[1];
  recordPlayerCupResult(cup, {
    playerGoals: match.score[0],
    oppGoals: match.score[1],
    pens: !!shootout?.done,
    playerWon,
  }, teamById);
  void playerGoals;
  void oppGoals;
  if (!state.recordedMatch) {
    recordLocalMatch({
      goalsFor: playerGoals,
      goalsAgainst: oppGoals,
      trophy: cup.champion === cup.playerTeamId,
    });
    state.recordedMatch = true;
  }
  if (cup.champion === cup.playerTeamId) {
    const team = teamById(cup.playerTeamId);
    match.startTrophyCeremony(0, team.name);
    state.pendingChampion = 'cup';
    show('match');
    return;
  }
  match.setMenuMode();
  if (cup.eliminated) show('cup-out');
  else show('cup');
}

function handleAction(action) {
  audio.ensure();
  if (action === 'quick-match') {
    audio.confirm();
    state.cup = null;
    state.leagueMatch = false;
    state.versus = false;
    state.cpuVsCpu = false;
    startMatch({ versus: false, cpuVsCpu: false });
  } else if (action === 'cpu-vs-cpu') {
    audio.confirm();
    state.cup = null;
    state.leagueMatch = false;
    state.versus = false;
    state.online = false;
    state.cpuVsCpu = true;
    state.difficulty = 'top';
    startMatch({ versus: false, cpuVsCpu: true });
  } else if (action === 'spec-camera') {
    match.cycleCameraMode();
  } else if (action === 'spec-skip') {
    if (match.phase === 'lineup') match.finishLineup();
    else if (match.phase === 'replay') match.finishReplay?.();
    else if (match.phase === 'kickoff') match.phase = 'play';
    else if (match.phase === 'halftime') match.startSecondHalf();
    else if (match.phase === 'offside') match.finishOffsideFreeze?.();
  } else if (action === 'spec-restart' || action === 'spec-rematch') {
    audio.confirm();
    startMatch({ versus: false, cpuVsCpu: true });
  } else if (action === 'versus') {
    audio.confirm();
    state.cup = null;
    state.leagueMatch = false;
    state.versus = true;
    state.cpuVsCpu = false;
    state.online = false;
    startMatch({ versus: true, cpuVsCpu: false });
  } else if (action === 'online') {
    audio.confirm();
    show('online');
  } else if (action === 'online-create') {
    audio.confirm();
    online.create();
  } else if (action === 'online-join') {
    audio.confirm();
    online.join(document.getElementById('online-code-input')?.value || '');
  } else if (action === 'online-kickoff') {
    audio.confirm();
    online.kickoff();
  } else if (action === 'online-leave') {
    audio.menu();
    online.leave();
  } else if (action === 'online-wait') {
    online.waitReconnect();
  } else if (action === 'online-cpu') {
    online.continueVsCpu();
  } else if (action === 'cup') {
    audio.confirm();
    state.leagueMatch = false;
    show('cup-select');
  } else if (action === 'league') {
    audio.confirm();
    state.cup = null;
    const saved = state.league && !state.league.complete ? state.league : loadLeague();
    if (saved && !saved.complete) {
      state.league = saved;
      show('league');
    } else {
      state.league = saved?.complete ? saved : null;
      show('league-select');
    }
  } else if (action === 'league-start') {
    audio.confirm();
    state.league = createLeague(state.leagueTeamId, TEAMS.map((t) => t.id));
    show('league');
  } else if (action === 'league-play') {
    audio.confirm();
    startLeagueMatch();
  } else if (action === 'league-new') {
    audio.menu();
    clearLeague();
    state.league = null;
    state.leagueMatch = false;
    show('league-select');
  } else if (action === 'league-quit') {
    audio.menu();
    state.leagueMatch = false;
    match.setMenuMode();
    show('title');
  } else if (action === 'cup-start') {
    audio.confirm();
    state.cup = createCup(state.cupTeamId, state.cupWeather);
    simulateIdleTies(state.cup, teamById);
    show('cup');
  } else if (action === 'cup-play') {
    audio.confirm();
    startCupMatch();
  } else if (action === 'cup-quit') {
    audio.menu();
    state.cup = null;
    match.setMenuMode();
    show('title');
  } else if (action === 'training') {
    audio.confirm();
    state.cup = null;
    state.leagueMatch = false;
    startMatch({ training: true });
  } else if (action === 'shootout') {
    audio.confirm();
    if (state.screen === 'full' && match.mode === 'match' && match.score[0] === match.score[1] && !match.shootout?.done) {
      match.startShootout();
      show('match');
    } else {
      startMatch({ shootout: true });
    }
  } else if (action === 'start') {
    audio.confirm();
    show('setup');
  } else if (action === 'howto') {
    audio.menu();
    show('howto');
  } else if (action === 'controls') {
    audio.menu();
    input.captureBlocked = true;
    controls.open(state.screen === 'pause' ? 'pause' : 'setup');
  } else if (action === 'leaderboard') {
    audio.menu();
    state.leaderboardFrom = state.screen === 'leaderboard' ? state.leaderboardFrom : state.screen;
    show('leaderboard');
  } else if (action === 'back-leaderboard') {
    audio.menu();
    const back = state.leaderboardFrom || 'title';
    if (back === 'pause') {
      match.paused = true;
      show('pause');
    } else if (back === 'full') {
      show('full');
    } else if (back === 'setup') {
      show('setup');
    } else {
      match.setMenuMode();
      show('title');
    }
  } else if (action === 'back-title') {
    audio.menu();
    match.setMenuMode();
    show('title');
  } else if (action === 'to-setup') {
    audio.confirm();
    show('setup');
  } else if (action === 'back-teams') {
    audio.menu();
    show('teams');
  } else if (action === 'kickoff' || action === 'rematch') {
    audio.confirm();
    if (state.online && action === 'rematch') {
      online.rematch();
    } else if (state.cup && action === 'rematch') startCupMatch();
    else {
      if (action === 'kickoff') {
        if (state.online) {
          show('online');
          return;
        }
        state.cup = null;
        state.leagueMatch = false;
      }
      startMatch({ versus: state.versus, cpuVsCpu: state.cpuVsCpu, extraTime: state.extraTime });
    }
  } else if (action === 'swap-sides') {
    audio.confirm();
    if (state.online) {
      online.swapSides();
      return;
    }
    const homeId = state.homeId;
    state.homeId = state.awayId;
    state.awayId = homeId;
    const homeKit = state.homeKitSide;
    state.homeKitSide = state.awayKitSide;
    state.awayKitSide = homeKit;
    startMatch({ versus: state.versus, cpuVsCpu: state.cpuVsCpu, extraTime: state.extraTime });
  } else if (action === 'resume') {
    match.paused = false;
    show('match');
  } else if (action === 'goal-replays') {
    audio.confirm();
    if (match.startGoalReel()) show('match');
  } else if (action === 'exit-highlights') {
    audio.menu();
    match.finishGoalReel();
    show('full');
  } else if (action === 'instant-replay') {
    audio.confirm();
    match.paused = false;
    show('match');
    match.startInstantReplay();
  } else if (action === 'subs') {
    audio.menu();
    openSubs(state.screen === 'half' ? 'half' : 'pause');
  } else if (action === 'subs-back') {
    audio.menu();
    closeSubs();
  } else if (action === 'subs-confirm') {
    confirmSub();
  } else if (action === 'quit-teams') {
    match.setMenuMode();
    if (state.cup) show('cup');
    else if (state.leagueMatch && state.league) show('league');
    else if (state.screen === 'pause' || match.training) show('title');
    else show('setup');
  } else if (action === 'second-half') {
    match.startSecondHalf();
    show('match');
  } else if (action === 'half-formation') {
    audio.menu();
    document.getElementById('half-formation')?.classList.toggle('hidden');
    paintFormationViews();
  } else if (action === 'toggle-crt') {
    setCrt(!state.crt);
    audio.menu();
  } else if (action === 'toggle-mute' || action === 'toggle-sfx') {
    audio.toggleSfx();
    setMuteLabel();
  } else if (action === 'toggle-music') {
    audio.toggleMusic();
    setMuteLabel();
  } else if (action === 'toggle-commentary') {
    match.toggleCommentary();
    setMuteLabel();
    audio.menu();
  }
}

document.getElementById('exit-highlights')?.addEventListener('click', () => handleAction('exit-highlights'));
document.getElementById('ui').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action], .team-card, .choice, [data-cycle], [data-kit-side], [data-cup-team], [data-league-team], [data-cup-weather], [data-weather], [data-atmosphere], [data-camera], [data-pause-camera], [data-stadium], [data-mode], [data-et], [data-sub-slot], [data-sub-bench], #setpiece-tab-pill');
  if (!btn) return;
  if (btn.dataset.action) handleAction(btn.dataset.action);
  if (btn.dataset.side) {
    state[btn.dataset.side === 'home' ? 'homeId' : 'awayId'] = btn.dataset.id;
    state.teamFocus = btn.dataset.side;
    resetKitSides();
    audio.menu();
    renderTeams();
  }
  if (btn.dataset.kitSide) {
    toggleKitSide(btn.dataset.kitSide);
    audio.menu();
    renderSetup();
  }
  if (btn.id === 'setpiece-tab-pill') {
    match.cycleSetPieceTaker();
    audio.menu();
  }
  if (btn.dataset.diff) {
    state.difficulty = DIFF_IDS.includes(btn.dataset.diff) ? btn.dataset.diff : 'regular';
    writeDifficulty(state.difficulty);
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.time) {
    state.timeOfDay = btn.dataset.time === 'dusk' ? 'evening' : btn.dataset.time;
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.weather) {
    state.weather = btn.dataset.weather === 'rain' ? 'rain' : 'clear';
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.atmosphere) {
    applyAtmosphere(btn.dataset.atmosphere);
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.cupWeather) {
    state.cupWeather = btn.dataset.cupWeather;
    audio.menu();
    renderCupSelect();
  }
  if (btn.dataset.cupTeam) {
    state.cupTeamId = btn.dataset.cupTeam;
    audio.menu();
    renderCupSelect();
  }
  if (btn.dataset.leagueTeam) {
    state.leagueTeamId = btn.dataset.leagueTeam;
    audio.menu();
    renderLeagueSelect();
  }
  if (btn.dataset.cycle) {
    cycleTeam(btn.dataset.cycle, Number(btn.dataset.dir) || 1);
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.len) {
    state.minutes = Number(btn.dataset.len);
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.form) {
    state.formation = btn.dataset.form;
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.pauseForm) {
    state.formation = btn.dataset.pauseForm;
    match.setFormation(state.formation);
    audio.menu();
    renderPauseFormation();
  }
  if (btn.dataset.halfForm) {
    state.formation = btn.dataset.halfForm;
    match.setFormation(state.formation);
    audio.menu();
    document.querySelectorAll('#half-form-row .choice').forEach((choice) => {
      choice.classList.toggle('selected', choice.dataset.halfForm === state.formation);
    });
    paintFormationViews();
  }
  if (btn.dataset.camera) {
    state.cameraMode = btn.dataset.camera;
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.stadium) {
    state.stadium = btn.dataset.stadium;
    match.setStadium(state.stadium);
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.mode) {
    if (btn.dataset.mode === 'online') {
      audio.confirm();
      show('online');
      return;
    }
    state.online = false;
    state.versus = btn.dataset.mode === 'versus';
    state.cpuVsCpu = btn.dataset.mode === 'cpu_vs_cpu';
    if (state.cpuVsCpu) state.difficulty = 'top';
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.et) {
    state.extraTime = btn.dataset.et === 'on';
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.pauseCamera) {
    state.cameraMode = btn.dataset.pauseCamera;
    match.setCameraMode(state.cameraMode);
    audio.menu();
    renderPauseFormation();
  }
  if (btn.dataset.subSlot != null && btn.dataset.subSlot !== '') {
    state.subsSlot = Number(btn.dataset.subSlot);
    audio.menu();
    renderSubs();
  }
  if (btn.dataset.subBench != null && btn.dataset.subBench !== '' && !btn.disabled) {
    state.subsBench = Number(btn.dataset.subBench);
    audio.menu();
    renderSubs();
  }
});

document.getElementById('mute-btn').addEventListener('click', () => {
  unlockAudio();
  audio.toggleSfx();
  setMuteLabel();
});

window.addEventListener('pointerdown', unlockAudio, { once: false });
window.addEventListener('keydown', unlockAudio, { once: false });
window.addEventListener('pointerdown', () => {
  if (state.screen === 'match' && match.phase === 'lineup' && (match.lineupSkipLock || 0) <= 0) {
    match.finishLineup();
  }
  if (state.screen === 'match' && match.phase === 'offside' && (match.offsideSkipLock || 0) <= 0) {
    match.finishOffsideFreeze();
  }
});

function updateMenus() {
  if (social.locked || controls.locked) return;
  const m = input.menu;
  if (state.screen === 'title') {
    if (m.up) state.titleIndex = (state.titleIndex + titleButtons.length - 1) % titleButtons.length;
    if (m.down) state.titleIndex = (state.titleIndex + 1) % titleButtons.length;
    titleButtons.forEach((b, i) => b.classList.toggle('selected', i === state.titleIndex));
    if (m.confirm) handleAction(titleButtons[state.titleIndex].dataset.action);
  } else if (state.screen === 'howto') {
    if (m.confirm || m.back) handleAction('back-title');
  } else if (state.screen === 'teams') {
    if (m.left || m.right) state.teamFocus = state.teamFocus === 'home' ? 'away' : 'home';
    if (m.up) cycleTeam(state.teamFocus, -1);
    if (m.down) cycleTeam(state.teamFocus, 1);
    if (m.confirm) handleAction('to-setup');
    if (m.back) handleAction('back-title');
  } else if (state.screen === 'online' || state.screen === 'lobby') {
    if (m.back) handleAction(state.screen === 'lobby' ? 'online-leave' : 'back-title');
    if (m.confirm && state.screen === 'lobby') handleAction('online-kickoff');
    if (m.confirm && state.screen === 'online') handleAction('online-create');
  } else if (state.screen === 'setup') {
    if (m.left || m.right) {
      cycleTeam(state.teamFocus, m.right ? 1 : -1);
      renderSetup();
    }
    if (m.up || m.down) {
      state.teamFocus = state.teamFocus === 'home' ? 'away' : 'home';
    }
    if (m.confirm) handleAction('kickoff');
    if (m.back) handleAction('back-title');
  } else if (state.screen === 'pause') {
    if (m.up) state.pauseIndex = (state.pauseIndex + pauseButtons.length - 1) % pauseButtons.length;
    if (m.down) state.pauseIndex = (state.pauseIndex + 1) % pauseButtons.length;
    pauseButtons.forEach((b, i) => b.classList.toggle('selected', i === state.pauseIndex));
    if (m.confirm) handleAction(pauseButtons[state.pauseIndex].dataset.action);
    if (m.back) handleAction('resume');
  } else if (state.screen === 'half') {
    if (m.confirm) handleAction('second-half');
    if (m.left || m.right) handleAction('subs');
  } else if (state.screen === 'subs') {
    if (m.up) state.subsSlot = (state.subsSlot + 10) % 11;
    if (m.down) state.subsSlot = (state.subsSlot + 1) % 11;
    if (m.left) state.subsBench = (state.subsBench + 4) % 5;
    if (m.right) state.subsBench = (state.subsBench + 1) % 5;
    if (m.up || m.down || m.left || m.right) renderSubs();
    if (m.confirm) handleAction('subs-confirm');
    if (m.back) handleAction('subs-back');
  } else if (state.screen === 'full') {
    const shootBtn = document.getElementById('full-shootout');
    const canShootout = shootBtn && !shootBtn.classList.contains('hidden');
    const fullButtons = [...document.querySelectorAll('#screen-full .panel-actions .menu-btn')].filter((b) => !b.classList.contains('hidden') && !b.disabled);
    if (m.left || m.right || m.up || m.down) {
      state.fullIndex = ((state.fullIndex || 0) + (m.left || m.up ? -1 : 1) + fullButtons.length) % Math.max(1, fullButtons.length);
    }
    fullButtons.forEach((b, i) => b.classList.toggle('selected', i === (state.fullIndex || 0)));
    if (m.confirm) {
      const chosen = fullButtons[state.fullIndex || 0];
      if (chosen?.dataset.action) handleAction(chosen.dataset.action);
      else if (canShootout && (state.fullIndex || 0) === 1) handleAction('shootout');
      else handleAction('rematch');
    }
    if (m.back) handleAction('quit-teams');
  } else if (state.screen === 'leaderboard') {
    if (m.confirm || m.back) handleAction('back-leaderboard');
  } else if (state.screen === 'cup-select') {
    const ids = TEAMS.map((t) => t.id);
    const idx = Math.max(0, ids.indexOf(state.cupTeamId));
    if (m.left || m.up) state.cupTeamId = ids[(idx + ids.length - 1) % ids.length];
    if (m.right || m.down) state.cupTeamId = ids[(idx + 1) % ids.length];
    if (m.left || m.right || m.up || m.down) renderCupSelect();
    if (m.confirm) handleAction('cup-start');
    if (m.back) handleAction('back-title');
  } else if (state.screen === 'cup') {
    if (m.confirm) handleAction('cup-play');
    if (m.back) handleAction('cup-quit');
  } else if (state.screen === 'cup-champion' || state.screen === 'cup-out') {
    if (m.confirm || m.back) handleAction('cup-quit');
  } else if (state.screen === 'league-select') {
    const ids = TEAMS.map((t) => t.id);
    const idx = Math.max(0, ids.indexOf(state.leagueTeamId));
    if (m.left || m.up) state.leagueTeamId = ids[(idx + ids.length - 1) % ids.length];
    if (m.right || m.down) state.leagueTeamId = ids[(idx + 1) % ids.length];
    if (m.left || m.right || m.up || m.down) renderLeagueSelect();
    if (m.confirm) handleAction('league-start');
    if (m.back) handleAction('back-title');
  } else if (state.screen === 'league') {
    if (m.confirm) handleAction(state.league?.complete ? 'league-quit' : 'league-play');
    if (m.back) handleAction('league-quit');
  } else if (state.screen === 'league-champion') {
    if (m.confirm || m.back) handleAction('league-quit');
  }
}

function paintShootoutStrip(shootout) {
  const el = document.getElementById('shootout-strip');
  if (!el) return;
  if (!shootout || (!shootout.active && !shootout.done) || state.screen !== 'match' && state.screen !== 'full') {
    el.classList.add('hidden');
    return;
  }
  const marks = (kicks) => {
    const cells = [];
    const n = Math.max(5, kicks.length);
    for (let i = 0; i < n; i++) {
      if (i >= kicks.length) cells.push('<i class="pk-mark"></i>');
      else if (kicks[i]) cells.push('<i class="pk-mark goal">●</i>');
      else cells.push('<i class="pk-mark miss">✕</i>');
    }
    return cells.join('');
  };
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  el.innerHTML = `<div class="shootout-side"><b>${home.code}</b>${marks(shootout.kicks[0] || [])}</div>
    <div class="shootout-side"><b>${away.code}</b>${marks(shootout.kicks[1] || [])}</div>`;
  el.classList.remove('hidden');
}

function paintStamina(el, value) {
  if (!el) return;
  const stam = Math.max(0, Math.min(1, Number(value) || 0));
  el.style.width = `${Math.round(stam * 100)}%`;
  el.classList.toggle('high', stam >= 0.55);
  el.classList.toggle('mid', stam >= 0.25 && stam < 0.55);
  el.classList.toggle('low', stam < 0.25);
}

function paintRunnerArrow(hud) {
  const el = document.getElementById('runner-arrow');
  if (!el) return;
  const hint = hud?.runnerHint;
  if (!hint || state.screen !== 'match' || hud.intro || hud.penalty || hud.shootout?.active) {
    el.classList.add('hidden');
    return;
  }
  const deg = (hint.angle || 0) * 180 / Math.PI;
  el.style.left = `${hint.x}px`;
  el.style.top = `${hint.y}px`;
  el.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
  el.innerHTML = `<i></i><b style="transform: rotate(${-deg}deg)">${hint.label}</b>`;
  el.classList.remove('hidden');
}

function drawRadar(hud) {
  const c = document.getElementById('radar');
  const g = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(8, 16, 12, 0.22)';
  g.fillRect(4, 4, w - 8, h - 8);
  g.strokeStyle = 'rgba(255,255,255,0.34)';
  g.lineWidth = 1;
  g.strokeRect(4, 4, w - 8, h - 8);
  const mapX = (x) => 4 + ((x + 52.5) / 105) * (w - 8);
  const mapZ = (z) => 4 + ((z + 34) / 68) * (h - 8);
  const camX = hud.camX ?? hud.ball.x;
  const camZ = hud.camZ ?? hud.ball.z;
  const nearZ = Math.min(33, camZ + 16);
  const farZ = Math.max(-33, camZ - 18);
  g.strokeStyle = 'rgba(255,255,255,0.32)';
  g.beginPath();
  g.moveTo(mapX(camX - 16), mapZ(nearZ));
  g.lineTo(mapX(camX - 9), mapZ(farZ));
  g.lineTo(mapX(camX + 9), mapZ(farZ));
  g.lineTo(mapX(camX + 16), mapZ(nearZ));
  g.closePath();
  g.stroke();
  g.beginPath();
  g.moveTo(w / 2, 4);
  g.lineTo(w / 2, h - 4);
  g.stroke();
  g.beginPath();
  g.arc(w / 2, h / 2, 9, 0, Math.PI * 2);
  g.stroke();
  g.strokeRect(4, h * 0.28, 16, h * 0.44);
  g.strokeRect(w - 20, h * 0.28, 16, h * 0.44);
  g.strokeRect(4, h * 0.38, 7, h * 0.24);
  g.strokeRect(w - 11, h * 0.38, 7, h * 0.24);

  for (const p of hud.players) {
    const active = p.id === match.controlled || (match.versus && p.id === match.controlledAway);
    if (p.role === 'gk') g.fillStyle = 'rgba(240, 193, 75, 0.96)';
    else g.fillStyle = p.team === 0 ? 'rgba(47, 111, 224, 0.92)' : 'rgba(210, 59, 59, 0.92)';
    g.beginPath();
    g.arc(mapX(p.x), mapZ(p.z), active ? 3.2 : p.role === 'gk' ? 2.7 : 2.3, 0, Math.PI * 2);
    g.fill();
    if (active) {
      g.strokeStyle = 'rgba(255, 236, 160, 0.96)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(mapX(p.x), mapZ(p.z), 5.1, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(mapX(hud.ball.x), mapZ(hud.ball.z), 1.7, 0, Math.PI * 2);
  g.fill();
}

function paintLineup(hud) {
  const intro = document.getElementById('stadium-intro');
  const el = document.getElementById('lineup-sweep');
  const show = !!(hud?.intro && state.screen === 'match');
  if (el) el.classList.add('hidden');
  if (!intro) return;
  if (!show) {
    intro.classList.add('hidden');
    return;
  }
  const title = document.getElementById('intro-title');
  const meta = document.getElementById('intro-meta');
  if (title) title.textContent = hud.introTitle || '';
  if (meta) meta.textContent = hud.introMeta || '';
  intro.classList.remove('hidden');
}

let gamepadToastT = 0;

function paintGamepadToast(dt) {
  const toast = document.getElementById('gamepad-toast');
  if (!toast) return;
  if (input.gamepadJustConnected && !captureMode) gamepadToastT = 2.2;
  gamepadToastT = Math.max(0, gamepadToastT - dt);
  toast.classList.toggle('hidden', gamepadToastT <= 0);
}

function updateHud() {
  if (match.mode !== 'match') return;
  const hud = match.hud();
  document.getElementById('hud-home-score').textContent = String(hud.score[0]);
  document.getElementById('hud-away-score').textContent = String(hud.score[1]);
  paintMentality(document.getElementById('hud-home-ment'), hud.mentality);
  paintMentality(document.getElementById('hud-away-ment'), hud.awayMentality);
  const homeStrat = document.getElementById('hud-home-strategy');
  if (homeStrat) {
    const showHome = !!(hud.homeStrategy && state.screen === 'match' && match.isHumanTeam(0));
    homeStrat.classList.toggle('hidden', !showHome);
    if (showHome) homeStrat.textContent = hud.homeStrategy;
  }
  const awayStrat = document.getElementById('hud-away-strategy');
  if (awayStrat) {
    const showAway = !!(hud.awayStrategy && state.screen === 'match' && match.isHumanTeam(1));
    awayStrat.classList.toggle('hidden', !showAway);
    if (showAway) awayStrat.textContent = hud.awayStrategy;
  }
  document.getElementById('hud-half').textContent = hud.halfLabel || (hud.training ? 'TRN' : hud.half === 1 ? '1st' : hud.half === 3 ? 'ET 1st' : hud.half === 4 ? 'ET 2nd' : '2nd');
  document.getElementById('hud-clock').textContent = hud.clock;
  const stoppageEl = document.getElementById('hud-stoppage');
  if (stoppageEl) {
    if (hud.stoppage) {
      stoppageEl.textContent = `+${hud.stoppage}`;
      stoppageEl.classList.remove('hidden');
    } else {
      stoppageEl.classList.add('hidden');
    }
  }
  paintLineup(hud);
  document.getElementById('hud')?.classList.toggle('hidden', state.screen !== 'match' || !!hud.intro);
  document.getElementById('hud-player-name').textContent = hud.player ? hud.player.charAt(0) + hud.player.slice(1).toLowerCase() : '';
  document.getElementById('hud-player-pos').textContent = hud.playerPos;
  paintFormArrow(document.getElementById('hud-player-form'), hud.playerForm);
  paintStamina(document.getElementById('hud-stamina'), hud.stamina);
  const subPulse = document.getElementById('hud-sub-pulse');
  if (subPulse) subPulse.classList.toggle('hidden', !(hud.subPulse && state.screen === 'match'));
  const powerPct = `${Math.round(hud.power * 100)}%`;
  document.getElementById('hud-power').style.width = powerPct;
  const homePower = document.querySelector('.nameplate.home .power-bar');
  homePower?.classList.toggle('hidden', !(hud.charging && hud.power > 0.02 && (!hud.versus || match.ball.owner?.team === 0)));
  homePower?.classList.toggle('sweet', !!(hud.timed || hud.sweetSpot) && hud.charging);
  homePower?.classList.toggle('sweet-hit', !!hud.sweetHit);
  document.getElementById('hud-p1-tag')?.classList.toggle('hidden', !hud.versus);
  document.getElementById('hud-p2-tag')?.classList.toggle('hidden', !hud.versus);
  document.getElementById('cpu-vs-cpu-badge')?.classList.toggle('hidden', !(hud.cpuVsCpu && state.screen === 'match'));
  document.getElementById('cpu-spectator-bar')?.classList.toggle('hidden', !(hud.cpuVsCpu && state.screen === 'match'));
  document.getElementById('hud')?.classList.toggle('cpu-mode', !!(hud.cpuVsCpu && state.screen === 'match'));
  const p2Power = document.querySelector('.nameplate.away .p2-power');
  const p2PowerBar = document.getElementById('hud-p2-power');
  if (p2Power && p2PowerBar) {
    const showP2 = !!(hud.versus && hud.charging && hud.power > 0.02 && match.ball.owner?.team === 1);
    p2Power.classList.toggle('hidden', !showP2);
    p2PowerBar.style.width = powerPct;
    p2Power.classList.toggle('sweet', !!(showP2 && (hud.timed || hud.sweetSpot)));
    p2Power.classList.toggle('sweet-hit', !!(showP2 && hud.sweetHit));
  }
  document.getElementById('timed-pill')?.classList.toggle('hidden', !(hud.timed && state.screen === 'match'));
  const carrierGauge = document.getElementById('carrier-gauge');
  const carrierPower = document.getElementById('carrier-power');
  if (hud.charging && hud.power > 0.02 && match.ball.owner) {
    const owner = match.ball.owner;
    const screen = match.projectToScreen(owner.x, 0.05, owner.z);
    carrierGauge.classList.remove('hidden');
    carrierGauge.style.left = `${screen.x}px`;
    carrierGauge.style.top = `${screen.y}px`;
    carrierPower.style.width = powerPct;
    carrierGauge.classList.toggle('finesse', !!hud.finesse);
    carrierGauge.classList.toggle('sweet', !!(hud.timed || hud.sweetSpot));
  } else {
    carrierGauge.classList.add('hidden');
    carrierGauge.classList.remove('finesse');
    carrierGauge.classList.remove('sweet');
  }
  const finesseTag = document.getElementById('finesse-tag');
  if (finesseTag) {
    finesseTag.textContent = hud.chip ? 'CHIP' : 'FINESSE';
    finesseTag.classList.toggle('hidden', !((hud.finesse || hud.chip) && hud.charging));
  }
  const yellow = document.getElementById('yellow-card');
  if (yellow) yellow.classList.toggle('hidden', !(hud.yellowCard && state.screen === 'match'));
  const red = document.getElementById('red-card');
  const redName = document.getElementById('red-card-name');
  if (red) {
    const showRed = !!(hud.redCard && state.screen === 'match');
    red.classList.toggle('hidden', !showRed);
    if (redName && hud.redCard) redName.textContent = `RED CARD  ${hud.redCard.name}`;
  }
  document.getElementById('hud-home-red')?.classList.toggle('hidden', !(hud.redCards?.[0] > 0));
  document.getElementById('hud-away-red')?.classList.toggle('hidden', !(hud.redCards?.[1] > 0));
  document.getElementById('gk-rush-pip')?.classList.toggle('hidden', !(hud.gkRush && state.screen === 'match'));
  document.getElementById('offside-trap-pip')?.classList.toggle('hidden', !(hud.offsideTrap && state.screen === 'match'));
  document.getElementById('strategy-pip')?.classList.add('hidden');
  document.getElementById('advantage-badge')?.classList.toggle('hidden', !(hud.advantage && state.screen === 'match'));
  document.getElementById('one-two-badge')?.classList.toggle('hidden', !(hud.oneTwo && state.screen === 'match'));
  document.getElementById('shield-pill')?.classList.toggle('hidden', !(hud.shield && state.screen === 'match'));
  document.getElementById('fake-shot-pill')?.classList.toggle('hidden', !(hud.fakeShot && state.screen === 'match'));
  document.getElementById('super-cancel-pill')?.classList.toggle('hidden', !(hud.superCancel && state.screen === 'match'));
  document.getElementById('chip-shot-pill')?.classList.toggle('hidden', !(hud.chipPill && state.screen === 'match'));
  document.getElementById('finesse-pill')?.classList.toggle('hidden', !(hud.finessePill && state.screen === 'match'));
  document.getElementById('team-press-pill')?.classList.toggle('hidden', !(hud.teamPress && state.screen === 'match'));
  document.getElementById('knuckle-pill')?.classList.toggle('hidden', !(hud.knucklePill && state.screen === 'match'));
  const mentalityPill = document.getElementById('mentality-pill');
  if (mentalityPill) {
    const showMent = !!(hud.mentalityPill && state.screen === 'match');
    mentalityPill.classList.toggle('hidden', !showMent);
    if (showMent) mentalityPill.textContent = hud.mentalityPill;
  }
  document.getElementById('fingertip-pill')?.classList.toggle('hidden', !(hud.fingertipPill && state.screen === 'match'));
  const cornerZonePill = document.getElementById('corner-zone-pill');
  if (cornerZonePill) {
    const showZone = !!(hud.cornerZone && state.screen === 'match');
    cornerZonePill.classList.toggle('hidden', !showZone);
    if (showZone) cornerZonePill.textContent = hud.cornerZone;
  }
  document.getElementById('wall-jump-pill')?.classList.toggle('hidden', !(hud.wallJumpPill && state.screen === 'match'));
  document.getElementById('roulette-pill')?.classList.toggle('hidden', !(hud.roulettePill && state.screen === 'match'));
  document.getElementById('knockon-pill')?.classList.toggle('hidden', !(hud.knockOnPill && state.screen === 'match'));
  document.getElementById('backheel-pill')?.classList.toggle('hidden', !(hud.backheelPill && state.screen === 'match'));
  document.getElementById('rabona-pill')?.classList.toggle('hidden', !(hud.rabonaPill && state.screen === 'match'));
  document.getElementById('driven-cross-pill')?.classList.toggle('hidden', !(hud.drivenCrossPill && state.screen === 'match'));
  document.getElementById('cutback-pill')?.classList.toggle('hidden', !(hud.cutbackPill && state.screen === 'match'));
  const offsideChyron = document.getElementById('offside-chyron');
  if (offsideChyron) {
    const showOff = !!(hud.offside && state.screen === 'match');
    offsideChyron.classList.toggle('hidden', !showOff);
    const meta = document.getElementById('offside-chyron-meta');
    if (meta && hud.offsideMeta) meta.textContent = hud.offsideMeta;
  }
  paintRunnerArrow(hud);
  const trainingHint = document.getElementById('training-hint');
  if (trainingHint) trainingHint.classList.toggle('hidden', !(hud.training && state.screen === 'match'));
  const gkHint = document.getElementById('gk-dist-hint');
  if (gkHint) gkHint.classList.toggle('hidden', !(hud.gkHold && state.screen === 'match' && hud.phase !== 'replay'));
  const cameraToast = document.getElementById('camera-toast');
  if (cameraToast) {
    if (hud.cameraToast && state.screen === 'match') {
      cameraToast.textContent = hud.cameraToast;
      cameraToast.classList.remove('hidden');
    } else {
      cameraToast.classList.add('hidden');
    }
  }
  document.getElementById('hud-opp-name').textContent = hud.opponent ? hud.opponent.charAt(0) + hud.opponent.slice(1).toLowerCase() : '';
  document.getElementById('hud-opp-pos').textContent = hud.opponentPos;
  paintFormArrow(document.getElementById('hud-opp-form'), hud.opponentForm);
  const setHud = document.getElementById('setpiece-hud');
  if (setHud) {
    if (hud.setPiece === 'CORNER KICK') {
      setHud.textContent = 'ARROWS AIM · A/D CROSS · E SHORT/NEAR/SPOT/FAR · TAB SWITCH TAKER';
      setHud.classList.remove('hidden');
    } else if (hud.setPiece === 'THROW IN') {
      setHud.textContent = 'ARROWS AIM · S SHORT THROW · A LONG THROW';
      setHud.classList.remove('hidden');
    } else if (hud.quickFk) {
      setHud.textContent = 'S QUICK FREE KICK · TAB SWITCH TAKER';
      setHud.classList.remove('hidden');
    } else if (hud.directFk || hud.setPiece === 'FREE KICK') {
      setHud.textContent = 'ARROWS AIM · D SHOOT · CURL · DIP/LOFT · TAB · DEFEND A/S WALL JUMP';
      setHud.classList.remove('hidden');
    } else {
      setHud.classList.add('hidden');
    }
  }
  const takerCard = document.getElementById('setpiece-taker');
  if (takerCard) {
    const showTaker = !!(hud.setPieceTaker && state.screen === 'match' && hud.phase !== 'replay');
    takerCard.classList.toggle('hidden', !showTaker);
    if (showTaker) {
      const nameEl = document.getElementById('setpiece-taker-name');
      const rateEl = document.getElementById('setpiece-taker-ratings');
      if (nameEl) nameEl.textContent = `${hud.setPieceTaker.number} ${hud.setPieceTaker.name}`;
      if (rateEl) rateEl.textContent = `PWR ${hud.setPieceTaker.pwr} · CURL ${hud.setPieceTaker.curl}`;
    }
  }
  paintStamina(document.getElementById('hud-opp-stamina'), hud.opponentStamina);
  const banner = document.getElementById('banner');
  if (hud.banner && state.screen === 'match') {
    banner.textContent = hud.banner;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  const callout = document.getElementById('callout');
  if (callout) {
    if (hud.callout && hud.callout !== hud.banner && state.screen === 'match') {
      callout.textContent = hud.callout;
      callout.classList.remove('hidden');
    } else {
      callout.classList.add('hidden');
    }
  }
  const commentary = document.getElementById('commentary');
  if (commentary) {
    if (hud.commentary && hud.commentaryOn && state.screen === 'match' && !hud.offside) {
      commentary.textContent = hud.commentary;
      commentary.classList.remove('hidden');
    } else {
      commentary.classList.add('hidden');
    }
  }
  const hintRaised = !!(
    state.screen === 'match'
    && (
      (hud.setPiece && hud.phase !== 'replay')
      || (hud.penalty && match.phase === 'restart')
      || (hud.gkHold && hud.phase !== 'replay')
    )
  );
  document.getElementById('hud')?.classList.toggle('hint-raised', hintRaised);
  document.getElementById('hud')?.classList.toggle('sub-live', !!(hud.subGraphic && state.screen === 'match' && !match.paused));
  const penaltyHud = document.getElementById('penalty-hud');
  if (penaltyHud) {
    penaltyHud.textContent = 'ARROWS AIM · HOLD D POWER · C+D PANENKA';
    penaltyHud.classList.toggle('hidden', !(hud.penalty && state.screen === 'match' && match.phase === 'restart'));
  }
  paintShootoutStrip(hud.shootout);
  const radar = document.getElementById('radar');
  if (radar) radar.style.visibility = (hud.penalty || hud.shootout?.active) ? 'hidden' : '';
  drawRadar(hud);
  const celebrating = hud.phase === 'goal';
  const replaying = hud.phase === 'replay' || !!hud.replay;
  const trophy = hud.phase === 'trophy';
  document.getElementById('hud').classList.toggle('celebrate', celebrating || trophy);
  document.getElementById('hud').classList.toggle('replay', replaying);
  document.getElementById('letterbox').classList.toggle('on', celebrating || replaying || trophy);
  const champBanner = document.getElementById('champions-banner');
  const champSkip = document.getElementById('champions-skip');
  if (champBanner) {
    champBanner.textContent = hud.trophyLabel || 'CHAMPIONS!';
    champBanner.classList.toggle('hidden', !(trophy && state.screen === 'match'));
  }
  if (champSkip) champSkip.classList.toggle('hidden', !(trophy && state.screen === 'match'));
  document.getElementById('replay-label')?.classList.toggle('hidden', !replaying);
  document.getElementById('replay-skip')?.classList.toggle('hidden', !replaying);
  const goalLower = document.getElementById('goal-lower-third');
  if (goalLower) {
    const showGoal = !!(hud.goalLower && state.screen === 'match' && !replaying);
    goalLower.classList.toggle('hidden', !showGoal);
    const meta = document.getElementById('goal-lower-meta');
    if (meta && hud.goalLower) meta.textContent = hud.goalLower.replace(/^GOAL!\s*/, '');
  }
  const replayVcr = document.getElementById('replay-vcr');
  if (replayVcr) {
    replayVcr.textContent = hud.replayVcr || '● REPLAY · CAM 1 BROADCAST · 0.55x · 1-3 CAM · SPACE SLOW-MO';
    replayVcr.classList.toggle('hidden', !replaying);
  }
  const exitHighlights = document.getElementById('exit-highlights');
  if (exitHighlights) {
    const showExit = !!(hud.goalReel && state.screen === 'match');
    exitHighlights.classList.toggle('hidden', !showExit);
    if (showExit) {
      document.getElementById('replay-skip')?.classList.add('hidden');
      const replaySkip = document.getElementById('replay-skip');
      if (replaySkip) replaySkip.textContent = 'EXIT HIGHLIGHTS';
    }
  }
  const replayTelemetry = document.getElementById('replay-telemetry');
  if (replayTelemetry) {
    const label = hud.replayTelemetry || '';
    replayTelemetry.textContent = label;
    replayTelemetry.classList.toggle('hidden', !(replaying && label));
  }
  const subBar = document.getElementById('sub-bar');
  if (subBar) {
    const graphic = hud.subGraphic;
    if (graphic && state.screen === 'match' && !match.paused) {
      document.getElementById('sub-out').textContent = `▼ OUT ${graphic.outNumber} ${graphic.outName}`;
      document.getElementById('sub-in').textContent = `▲ IN ${graphic.inNumber} ${graphic.inName}`;
      subBar.classList.remove('hidden');
    } else {
      subBar.classList.add('hidden');
    }
  }
  const statsTicker = document.getElementById('stats-ticker');
  if (statsTicker) {
    const showTicker = !!(hud.statsTicker && state.screen === 'match' && !match.paused);
    statsTicker.classList.toggle('hidden', !showTicker);
    document.getElementById('hud')?.classList.toggle('stats-live', showTicker);
    if (showTicker) {
      const text = document.getElementById('stats-ticker-text');
      if (text) text.textContent = hud.statsTicker;
    }
  }
  if (hud.phase === 'halftime' && state.screen === 'match') show('half');
  if (hud.phase === 'fulltime' && state.screen === 'match') {
    if (match.score[0] === match.score[1] && !match.shootout?.done && (state.cup || match.extraTime)) {
      match.startShootout();
      return;
    }
    if (state.cup) finishCupMatch();
    else if (state.leagueMatch) finishLeagueMatch();
    else {
      if (!state.recordedMatch && !match.versus && !match.cpuVsCpu && !match.training && !match.shootout?.active) {
        recordLocalMatch({ goalsFor: match.score[0], goalsAgainst: match.score[1] });
        state.recordedMatch = true;
      } else if (!state.recordedMatch && match.shootout?.done && !match.versus) {
        const homeWon = match.shootout.winner === 0;
        recordLocalMatch({ goalsFor: homeWon ? 1 : 0, goalsAgainst: homeWon ? 0 : 1 });
        state.recordedMatch = true;
      }
      show('full');
    }
  }
  if (hud.phase === 'trophy' && hud.trophyDone && state.screen === 'match') {
    const next = state.pendingChampion;
    state.pendingChampion = null;
    match.setMenuMode();
    if (next === 'cup') show('cup-champion');
    else if (next === 'league') show('league-champion');
    else show('title');
  }
}

let holdSim = false;
let captureMode = false;

const online = createOnline({
  state,
  match,
  input,
  social,
  show,
  startMatch,
});

function frame(now) {
  const rawDt = Math.min(0.1, (now - state.last) / 1000 || 0.016);
  state.last = now;
  input.beginFrame();
  input.captureBlocked = social.locked || controls.locked;
  input.pollGamepadMenu();

  if (controls.locked) {
    match.render(rawDt);
    updateHud();
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }

  if (input.mutePressed() && !(state.screen === 'match' && match.versus)) {
    unlockAudio();
    audio.toggleSfx();
    setMuteLabel();
  }

  if (holdSim) {
    if (!captureMode) {
      match.render(1 / 60);
      updateHud();
    }
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }

  if (social.locked) {
    match.render(rawDt);
    updateHud();
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }

  if (online.pendingRoom && !online.isOnline()) {
    online.maybeAutoJoin();
  }

  if (state.screen === 'match') {
    if (match.phase !== 'replay' && match.phase !== 'trophy' && input.pausePressed() && !online.isOnline()) {
      match.paused = true;
      state.pauseIndex = 0;
      show('pause');
    } else {
      let remaining = rawDt;
      let first = true;
      const pad = online.isHost() ? online.hostInput() : input;
      while (remaining > 0.0001) {
        const step = Math.min(1 / 60, remaining);
        match.update(step, pad);
        online.tick(step);
        if (first) {
          input.pressed.clear();
          input.released.clear();
          first = false;
        }
        remaining -= step;
      }
    }
  } else {
    updateMenus();
    online.tick(rawDt);
  }

  match.render(rawDt);
  updateHud();
  online.paintBadges();
  paintFormationViews();
  paintGamepadToast(rawDt);
  input.endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => match.resize());

window.__pitchEleven = {
  state,
  match,
  input,
  social,
  controls,
  online,
  startMatch,
  startVersus() {
    state.versus = true;
    state.cpuVsCpu = false;
    startMatch({ versus: true, cpuVsCpu: false });
  },
  startCpuVsCpu() {
    state.versus = false;
    state.cpuVsCpu = true;
    state.difficulty = 'top';
    startMatch({ versus: false, cpuVsCpu: true });
  },
  startShootout() {
    startMatch({ shootout: true });
  },
  startTraining() {
    startMatch({ training: true });
  },
  startCup(teamId = 'bra', weatherPref = 'random') {
    state.cupTeamId = teamId;
    state.cupWeather = weatherPref;
    state.cup = createCup(teamId, weatherPref);
    simulateIdleTies(state.cup, teamById);
    show('cup');
  },
  playCupMatch() {
    startCupMatch();
  },
  startLeague(teamId = 'bra') {
    state.leagueTeamId = teamId;
    state.league = createLeague(teamId, TEAMS.map((t) => t.id));
    state.cup = null;
    show('league');
  },
  playLeagueMatch() {
    startLeagueMatch();
  },
  finishLeagueMatch,
  finishCupMatch,
  showLeagueTable() {
    if (!state.league) state.league = loadLeague();
    show('league');
  },
  show,
  setFormation(id) {
    state.formation = id;
    match.setFormation(id);
    renderPauseFormation();
  },
  setMentality(level) {
    match.mentality[0] = Math.max(0, Math.min(4, Number(level) || 0));
    match.mentalityPill = match.mentalityPillLabel();
    match.mentalityPillT = 1.15;
  },
  openSubs,
  confirmSub,
  setCameraMode(mode) {
    state.cameraMode = mode;
    match.setCameraMode(mode);
    renderSetup();
    renderPauseFormation();
  },
  hold(on) {
    holdSim = !!on;
    match.paused = false;
  },
  setCaptureMode(on) {
    captureMode = !!on;
    holdSim = !!on;
    match.paused = false;
  },
  step(dt = 1 / 60, renderNow = true) {
    input.beginFrame();
    const pad = online.isHost() ? online.hostInput() : input;
    match.update(dt, pad);
    online.tick(dt);
    match.updateCamera(dt);
    if (renderNow) {
      match.renderer.render(match.scene, match.camera);
      updateHud();
      online.paintBadges();
      paintFormationViews();
    }
    input.pressed.clear();
    input.released.clear();
    input.endFrame();
  },
};

setCrt(false);
setMuteLabel();
renderTeams();
audio.setMenuWanted(true);
paintFormationViews();
requestAnimationFrame(frame);

function applyAtmosphere(value) {
  const key = String(value || '').toLowerCase();
  if (key === 'rain') {
    state.weather = 'rain';
    return;
  }
  state.weather = 'clear';
  if (key === 'night') state.timeOfDay = 'night';
  else if (key === 'dusk' || key === 'evening') state.timeOfDay = 'evening';
  else state.timeOfDay = 'day';
}

function bootAtmosphereFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const weather = (params.get('weather') || params.get('time') || '').toLowerCase();
    if (!weather) return;
    applyAtmosphere(weather);
    if (window.__pitchEleven?.match && window.__pitchEleven.state?.screen === 'match') {
      window.__pitchEleven.match.setTimeOfDay?.(state.timeOfDay);
      window.__pitchEleven.match.setWeather?.(state.weather);
    }
  } catch {
    // Ignore malformed query strings.
  }
}

function bootCpuVsCpuFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get('mode') || '').toLowerCase();
    if (mode === 'cpu_vs_cpu' || mode === 'cpu-vs-cpu' || mode === 'aivsai') {
      const go = () => {
        if (social.locked) {
          window.setTimeout(go, 250);
          return;
        }
        window.__pitchEleven.startCpuVsCpu();
      };
      window.setTimeout(go, 200);
    }
  } catch {
    // Ignore malformed query strings.
  }
}
bootAtmosphereFromUrl();
bootCpuVsCpuFromUrl();
