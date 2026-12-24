import { TEAMS, teamById, resolveKits } from './teams.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { MatchEngine } from './match.js';

const canvas = document.getElementById('view');
const audio = new GameAudio();
const input = new Input();
const match = new MatchEngine(canvas, audio);

const state = {
  screen: 'title',
  titleIndex: 0,
  homeId: 'bra',
  awayId: 'ita',
  teamFocus: 'home',
  difficulty: 'normal',
  minutes: 3,
  setupIndex: 0,
  pauseIndex: 0,
  crt: false,
  last: performance.now(),
};

const titleButtons = [...document.querySelectorAll('#screen-title .menu-btn')];
const pauseButtons = [...document.querySelectorAll('#screen-pause .menu-btn')];

function show(screen) {
  state.screen = screen;
  document.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
  const hud = document.getElementById('hud');
  if (screen === 'match') {
    hud.classList.remove('hidden');
  } else if (screen === 'pause' || screen === 'half' || screen === 'full') {
    hud.classList.remove('hidden');
    document.getElementById(`screen-${screen}`).classList.add('active');
  } else {
    hud.classList.add('hidden');
  }
  if (screen !== 'match' && screen !== 'pause' && screen !== 'half' && screen !== 'full') {
    document.getElementById(`screen-${screen}`).classList.add('active');
  }
  if (screen === 'teams') renderTeams();
  if (screen === 'setup') renderSetup();
  if (screen === 'half') renderSummary('half');
  if (screen === 'full') renderSummary('full');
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
  const on = !audio.muted;
  document.getElementById('mute-btn').textContent = on ? 'SOUND ON' : 'SOUND OFF';
  document.querySelectorAll('[data-action="toggle-mute"]').forEach((btn) => {
    if (btn.closest('#screen-title')) btn.textContent = on ? 'SOUND: ON' : 'SOUND: OFF';
  });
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

function renderSetup() {
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  document.getElementById('setup-fixture').textContent = `${home.code} vs ${away.code}`;
  document.querySelectorAll('#diff-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.diff === state.difficulty);
  });
  document.querySelectorAll('#len-row .choice').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.len) === state.minutes);
  });
}

function renderSummary(which) {
  const hud = match.hud();
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const score = `${home.code}  ${hud.score[0]} - ${hud.score[1]}  ${away.code}`;
  const rows = [
    ['POSSESSION', `${hud.poss[0]}%`, `${hud.poss[1]}%`],
    ['SHOTS', hud.stats[0].shots, hud.stats[1].shots],
    ['ON TARGET', hud.stats[0].onTarget, hud.stats[1].onTarget],
    ['PASSES', hud.stats[0].passes, hud.stats[1].passes],
  ];
  const html = `<div class="row head"><span>${home.code}</span><span></span><span>${away.code}</span></div>`
    + rows.map((r) => `<div class="row"><span>${r[1]}</span><span>${r[0]}</span><span>${r[2]}</span></div>`).join('');
  if (which === 'half') {
    document.getElementById('half-score').textContent = score;
    document.getElementById('half-stats').innerHTML = html;
  } else {
    document.getElementById('full-score').textContent = score;
    document.getElementById('full-stats').innerHTML = html;
    const [hs, as] = hud.score;
    document.getElementById('full-result').textContent = hs === as ? 'DRAW' : hs > as ? `${home.name.toUpperCase()} WIN` : `${away.name.toUpperCase()} WIN`;
  }
}

function startMatch() {
  const home = teamById(state.homeId);
  const away = teamById(state.awayId);
  const kits = resolveKits(home, away);
  match.begin({
    home,
    away,
    homeKit: kits.homeKit,
    awayKit: kits.awayKit,
    homeGk: kits.homeGk,
    awayGk: kits.awayGk,
    difficulty: state.difficulty,
    minutes: state.minutes,
  });
  document.getElementById('hud-home-code').textContent = home.code;
  document.getElementById('hud-away-code').textContent = away.code;
  document.getElementById('hud-home-swatch').style.background = kits.homeKit.shirt;
  document.getElementById('hud-away-swatch').style.background = kits.awayKit.shirt;
  show('match');
}

function cycleTeam(side, dir) {
  const key = side === 'home' ? 'homeId' : 'awayId';
  const idx = TEAMS.findIndex((t) => t.id === state[key]);
  state[key] = TEAMS[(idx + dir + TEAMS.length) % TEAMS.length].id;
  renderTeams();
}

function handleAction(action) {
  audio.ensure();
  if (action === 'start') {
    audio.confirm();
    show('teams');
  } else if (action === 'howto') {
    audio.menu();
    show('howto');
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
    startMatch();
  } else if (action === 'resume') {
    match.paused = false;
    show('match');
  } else if (action === 'quit-teams') {
    match.setMenuMode();
    show('teams');
  } else if (action === 'second-half') {
    match.startSecondHalf();
    show('match');
  } else if (action === 'toggle-crt') {
    setCrt(!state.crt);
    audio.menu();
  } else if (action === 'toggle-mute') {
    audio.toggle();
    setMuteLabel();
  }
}

document.getElementById('ui').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action], .team-card, .choice');
  if (!btn) return;
  if (btn.dataset.action) handleAction(btn.dataset.action);
  if (btn.dataset.side) {
    state[btn.dataset.side === 'home' ? 'homeId' : 'awayId'] = btn.dataset.id;
    state.teamFocus = btn.dataset.side;
    audio.menu();
    renderTeams();
  }
  if (btn.dataset.diff) {
    state.difficulty = btn.dataset.diff;
    audio.menu();
    renderSetup();
  }
  if (btn.dataset.len) {
    state.minutes = Number(btn.dataset.len);
    audio.menu();
    renderSetup();
  }
});

document.getElementById('mute-btn').addEventListener('click', () => {
  audio.ensure();
  audio.toggle();
  setMuteLabel();
});

function updateMenus() {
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
  } else if (state.screen === 'setup') {
    if (m.left || m.right) {
      const diffs = ['easy', 'normal', 'hard'];
      const i = diffs.indexOf(state.difficulty);
      state.difficulty = diffs[(i + (m.right ? 1 : -1) + 3) % 3];
      renderSetup();
    }
    if (m.up || m.down) {
      const lens = [2, 3, 5];
      const i = lens.indexOf(state.minutes);
      state.minutes = lens[(i + (m.down ? 1 : -1) + 3) % 3];
      renderSetup();
    }
    if (m.confirm) handleAction('kickoff');
    if (m.back) handleAction('back-teams');
  } else if (state.screen === 'pause') {
    if (m.up) state.pauseIndex = (state.pauseIndex + pauseButtons.length - 1) % pauseButtons.length;
    if (m.down) state.pauseIndex = (state.pauseIndex + 1) % pauseButtons.length;
    pauseButtons.forEach((b, i) => b.classList.toggle('selected', i === state.pauseIndex));
    if (m.confirm) handleAction(pauseButtons[state.pauseIndex].dataset.action);
    if (m.back) handleAction('resume');
  } else if (state.screen === 'half') {
    if (m.confirm) handleAction('second-half');
  } else if (state.screen === 'full') {
    if (m.confirm) handleAction('rematch');
    if (m.back) handleAction('quit-teams');
  }
}

function drawRadar(hud) {
  const c = document.getElementById('radar');
  const g = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(18, 28, 22, 0.28)';
  g.fillRect(6, 6, w - 12, h - 12);
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 2;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.beginPath();
  g.moveTo(w / 2, 8);
  g.lineTo(w / 2, h - 8);
  g.stroke();
  g.beginPath();
  g.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
  g.stroke();
  g.strokeRect(8, h * 0.28, 28, h * 0.44);
  g.strokeRect(w - 36, h * 0.28, 28, h * 0.44);

  const mapX = (x) => 8 + ((x + 52.5) / 105) * (w - 16);
  const mapZ = (z) => 8 + ((z + 34) / 68) * (h - 16);
  for (const p of hud.players) {
    g.fillStyle = p.team === 0
      ? (document.getElementById('hud-home-swatch').style.background || '#f5d000')
      : (document.getElementById('hud-away-swatch').style.background || '#60a5fa');
    g.beginPath();
    g.arc(mapX(p.x), mapZ(p.z), p.id === match.controlled ? 4.2 : 3, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(mapX(hud.ball.x), mapZ(hud.ball.z), 2.6, 0, Math.PI * 2);
  g.fill();
}

function updateHud() {
  if (match.mode !== 'match') return;
  const hud = match.hud();
  document.getElementById('hud-home-score').textContent = String(hud.score[0]);
  document.getElementById('hud-away-score').textContent = String(hud.score[1]);
  document.getElementById('hud-half').textContent = hud.half === 1 ? '1st' : '2nd';
  document.getElementById('hud-clock').textContent = hud.clock;
  document.getElementById('hud-player-name').textContent = hud.player;
  document.getElementById('hud-player-pos').textContent = hud.playerPos;
  document.getElementById('hud-stamina').style.width = `${Math.round(hud.stamina * 100)}%`;
  document.getElementById('hud-power').style.width = `${Math.round(hud.power * 100)}%`;
  document.getElementById('hud-opp-name').textContent = hud.opponent;
  document.getElementById('hud-opp-pos').textContent = hud.opponentPos;
  document.getElementById('hud-opp-stamina').style.width = `${Math.round(hud.opponentStamina * 100)}%`;
  const banner = document.getElementById('banner');
  if (hud.banner && state.screen === 'match') {
    banner.textContent = hud.banner;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  drawRadar(hud);

  if (hud.phase === 'halftime' && state.screen === 'match') show('half');
  if (hud.phase === 'fulltime' && state.screen === 'match') show('full');
}

function frame(now) {
  const rawDt = Math.min(0.1, (now - state.last) / 1000 || 0.016);
  state.last = now;
  input.beginFrame();
  input.pollGamepadMenu();

  if (input.mutePressed()) {
    audio.ensure();
    audio.toggle();
    setMuteLabel();
  }

  if (state.screen === 'match') {
    if (input.pausePressed()) {
      match.paused = true;
      state.pauseIndex = 0;
      show('pause');
    } else {
      let remaining = rawDt;
      let first = true;
      while (remaining > 0.0001) {
        const step = Math.min(1 / 60, remaining);
        match.update(step, input);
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
  }

  match.render(rawDt);
  updateHud();
  input.endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => match.resize());

window.__pitchEleven = {
  state,
  match,
  startMatch,
  show,
};

setCrt(false);
setMuteLabel();
renderTeams();
requestAnimationFrame(frame);
