import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // still booting
    }
    await sleep(250);
  }
  throw new Error(`Server not ready at ${url}`);
}

async function tap(page, code) {
  await page.evaluate((key) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: key, key, bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: key, key, bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  }, code);
}

async function steps(page, n) {
  for (let i = 0; i < n; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
}

async function main() {
  await waitForServer(BASE);
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('retro-pes-username', 'Smoke');
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-match-record', JSON.stringify({
      w: 4, d: 1, l: 2, gf: 11, ga: 7, trophies: 2, streak: 3, streakKind: 'W',
    }));
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));

  const title = await page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    musicBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'toggle-music'),
    sfxBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'toggle-sfx'),
    titleBox: (() => {
      const box = document.querySelector('#screen-title .title-wrap')?.getBoundingClientRect();
      return box ? { top: box.top, bottom: box.bottom, height: box.height } : null;
    })(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'ita';
    window.__pitchEleven.state.awayId = 'fra';
    window.__pitchEleven.state.homeKitSide = 'home';
    window.__pitchEleven.state.awayKitSide = 'home';
    window.__pitchEleven.show('setup');
  });
  await sleep(80);
  const setup = await page.evaluate(() => {
    const panel = document.querySelector('#screen-setup .panel')?.getBoundingClientRect();
    const canvas = document.getElementById('setup-formation-pitch');
    const home = document.getElementById('setup-home-ratings')?.textContent || '';
    const away = document.getElementById('setup-away-ratings')?.textContent || '';
    const times = [...document.querySelectorAll('#time-row .choice')].map((b) => b.dataset.time);
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      fixture: document.getElementById('setup-fixture')?.textContent,
      canvas: !!canvas,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
      ratingsVisible: home.includes('ATT') && home.includes('TEC') && away.includes('DEF') && away.includes('SPD'),
      times,
    };
  });

  await page.click('#time-row [data-time="evening"]');
  await sleep(40);
  const eveningPick = await page.evaluate(() => ({
    time: window.__pitchEleven.state.timeOfDay,
    selected: document.querySelector('#time-row [data-time="evening"]')?.classList.contains('selected'),
  }));

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    tactics: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /1\/2\/3\/4 TACTICS/.test(el.textContent || '')),
    camera: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /V CAMERA/.test(el.textContent || '')),
    keeper: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /KEEPER DISTRIBUTION/.test(el.textContent || '')),
    panenka: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /PANENKA/.test(el.textContent || '')),
    taker: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /SET-PIECE TAKER/.test(el.textContent || '')),
    shield: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /BALL SHIELD/.test(el.textContent || '')),
  }));
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(250);
  const leaderboard = await page.evaluate(() => {
    const panel = document.querySelector('#screen-leaderboard .panel')?.getBoundingClientRect();
    const record = document.getElementById('leaderboard-record');
    const list = document.getElementById('leaderboard-list');
    const recordBox = record?.getBoundingClientRect();
    const listBox = list?.getBoundingClientRect();
    return {
      title: document.querySelector('#screen-leaderboard h2')?.textContent,
      recordText: record?.textContent || '',
      wdl: /4-1-2/.test(record?.textContent || ''),
      goals: /11\s*\/\s*7/.test(record?.textContent || ''),
      trophies: /CUPS/.test(record?.textContent || '') && /2/.test(record?.textContent || ''),
      streak: /W3/.test(record?.textContent || ''),
      aboveTable: !!(recordBox && listBox && recordBox.bottom <= listBox.top + 2),
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2)),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'ita';
    window.__pitchEleven.state.awayId = 'fra';
    window.__pitchEleven.state.homeKitSide = 'home';
    window.__pitchEleven.state.awayKitSide = 'home';
    window.__pitchEleven.state.weather = 'clear';
    window.__pitchEleven.state.timeOfDay = 'evening';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  await steps(page, 6);

  const eveningMatch = await page.evaluate(() => ({
    timeOfDay: window.__pitchEleven.match.timeOfDay,
    worldTime: window.__pitchEleven.match.world.timeOfDay,
    sky: !!window.__pitchEleven.match.world.eveningSky,
  }));

  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.match.stageShielding();
  });
  await steps(page, 8);
  const shielding = await page.evaluate(() => ({
    shield: !!window.__pitchEleven.match.shielding,
    ownerClose: !!window.__pitchEleven.match.ball.owner?.close,
    ownerShield: !!window.__pitchEleven.match.ball.owner?.shield,
    pill: document.getElementById('shield-pill')?.textContent || '',
    hidden: document.getElementById('shield-pill')?.classList.contains('hidden'),
    presserD: (() => {
      const owner = window.__pitchEleven.match.ball.owner;
      if (!owner) return 99;
      let best = 99;
      for (const p of window.__pitchEleven.match.players) {
        if (p.team === owner.team) continue;
        const d = Math.hypot(p.x - owner.x, p.z - owner.z);
        if (d < best) best = d;
      }
      return best;
    })(),
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
  });

  const adsBefore = await page.evaluate(() => {
    const board = window.__pitchEleven.match.world.ads?.children?.[0];
    return { index: board?.userData?.adIndex ?? -1, rot: board?.rotation?.y ?? 0 };
  });
  await page.evaluate(() => {
    window.__pitchEleven.match.time = 11.45;
    window.__pitchEleven.match.syncMeshes(1 / 60);
  });
  const adsAfter = await page.evaluate(() => {
    const board = window.__pitchEleven.match.world.ads?.children?.[0];
    return { index: board?.userData?.adIndex ?? -1, rot: board?.rotation?.y ?? 0, spin: board?.userData?.adSpin ?? 0 };
  });

  await tap(page, 'Digit1');
  const counter = await page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategy,
    pill: document.getElementById('strategy-pip')?.textContent,
    hidden: document.getElementById('strategy-pip')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageKeeperHold();
  });
  await steps(page, 4);
  const gkHold = await page.evaluate(() => {
    const hint = document.getElementById('gk-dist-hint');
    const radar = document.getElementById('radar');
    const hintBox = hint?.getBoundingClientRect();
    const radarBox = radar?.getBoundingClientRect();
    return {
      owner: window.__pitchEleven.match.ball.owner?.role,
      hint: hint?.textContent || '',
      hidden: hint?.classList.contains('hidden'),
      gap: (radarBox?.top || 0) - (hintBox?.bottom || 0),
    };
  });
  await tap(page, 'KeyS');
  const gkRoll = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    owner: window.__pitchEleven.match.ball.owner?.role || null,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageDirectFreeKick(24);
  });
  await steps(page, 4);
  const fkBefore = await page.evaluate(() => ({
    message: window.__pitchEleven.match.message,
    id: window.__pitchEleven.match.ball.owner?.id,
    ratings: document.getElementById('setpiece-taker-ratings')?.textContent || '',
    hidden: document.getElementById('setpiece-taker')?.classList.contains('hidden'),
    pill: document.getElementById('setpiece-tab-pill')?.textContent || '',
  }));
  await tap(page, 'Tab');
  const fkAfter = await page.evaluate(() => ({
    id: window.__pitchEleven.match.ball.owner?.id,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageQuickFreeKick();
  });
  await steps(page, 3);
  const quickFk = await page.evaluate(() => ({
    quick: !!window.__pitchEleven.match.quickFk,
    dist: window.__pitchEleven.match.freeKickDist,
    hud: document.getElementById('setpiece-hud')?.textContent || '',
    wall: (window.__pitchEleven.match.wallPlayers || []).length,
  }));
  await tap(page, 'KeyS');
  const quickTaken = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.show('match');
  });
  await page.evaluate(() => window.__pitchEleven.show('pause'));
  await sleep(60);
  const pause = await page.evaluate(() => ({
    title: document.querySelector('#screen-pause h2')?.textContent,
    music: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-music'),
    sfx: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-sfx'),
    canvas: !!document.getElementById('pause-formation-pitch'),
    panel: (() => {
      const box = document.querySelector('#screen-pause .panel')?.getBoundingClientRect();
      return box ? { top: box.top, bottom: box.bottom, height: box.height } : null;
    })(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(60);
  const subs = await page.evaluate(() => ({
    title: document.querySelector('#screen-subs h2')?.textContent,
    canvas: !!document.getElementById('subs-formation-pitch'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startLeague('cro');
  });
  await sleep(80);
  const league = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    rows: document.querySelectorAll('#league-table .league-row').length,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startCup('jpn', 'clear');
  });
  const cup = await page.evaluate(() => window.__pitchEleven.state.screen);

  await page.evaluate(() => {
    window.__pitchEleven.state.cup = null;
    window.__pitchEleven.startShootout();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.match.stagePenalty();
    window.__pitchEleven.match.setPieceT = 0.5;
  });
  await steps(page, 3);
  const penaltyHint = await page.evaluate(() => document.getElementById('penalty-hud')?.textContent || '');
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  });
  await steps(page, 10);
  const panenka = await page.evaluate(() => ({
    live: !!window.__pitchEleven.match.panenkaLive || window.__pitchEleven.match.callout === 'PANENKA!' || /PANENKA/.test(window.__pitchEleven.match.commentary || ''),
    shootout: !!window.__pitchEleven.match.shootout?.active,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startTraining();
    window.__pitchEleven.setCaptureMode(true);
  });
  const training = await page.evaluate(() => !!window.__pitchEleven.match.training);

  await page.evaluate(() => {
    window.__pitchEleven.startVersus();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.stageVersusPlay();
  });
  const versus = await page.evaluate(() => !!window.__pitchEleven.match.versus);

  await page.evaluate(() => {
    window.__pitchEleven.state.versus = false;
    window.__pitchEleven.state.timeOfDay = 'evening';
    window.__pitchEleven.startMatch({ versus: false });
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.state.pendingChampion = 'cup';
    window.__pitchEleven.match.stageTrophyCeremony('ITALY');
  });
  await steps(page, 28);
  const trophy = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    team: window.__pitchEleven.match.trophyCeremony?.teamName,
    captain: window.__pitchEleven.match.trophyCeremony?.captain?.name || '',
    mesh: !!window.__pitchEleven.match.trophyMesh,
    confetti: !!window.__pitchEleven.match.confetti?.visible,
    banner: document.getElementById('champions-banner')?.textContent || '',
    bannerHidden: document.getElementById('champions-banner')?.classList.contains('hidden'),
    letterbox: document.getElementById('letterbox')?.classList.contains('on'),
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }));
    for (let i = 0; i < 4; i++) window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }));
  });
  const trophySkip = await page.evaluate(() => ({
    done: !!window.__pitchEleven.match.trophyCeremony?.done
      || window.__pitchEleven.state.screen === 'cup-champion'
      || window.__pitchEleven.match.phase !== 'trophy',
    phase: window.__pitchEleven.match.phase,
    screen: window.__pitchEleven.state.screen,
    skipLock: window.__pitchEleven.match.trophyCeremony?.skipLock ?? null,
  }));

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, eveningPick, controls, leaderboard, eveningMatch, shielding, adsBefore, adsAfter,
    counter, gkHold, gkRoll, fkBefore, fkAfter, quickFk, quickTaken, pause, subs, league, cup,
    penaltyHint, panenka, training, versus, trophy, trophySkip, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V30' || title.corner !== 'V30' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720) || !setup.ratingsVisible) process.exitCode = 1;
  if (!setup.times.includes('day') || !setup.times.includes('evening') || !setup.times.includes('night')) process.exitCode = 1;
  if (eveningPick.time !== 'evening' || !eveningPick.selected) process.exitCode = 1;
  if (controls.title !== 'CONTROLS' || !controls.tactics || !controls.camera || !controls.keeper || !controls.panenka || !controls.taker || !controls.shield) process.exitCode = 1;
  if (!leaderboard.wdl || !leaderboard.goals || !leaderboard.trophies || !leaderboard.streak || !leaderboard.aboveTable || leaderboard.clipped) process.exitCode = 1;
  if (eveningMatch.timeOfDay !== 'evening' || eveningMatch.worldTime !== 'evening') process.exitCode = 1;
  if (!shielding.shield || !shielding.ownerShield || shielding.hidden || shielding.pill !== 'SHIELD' || !(shielding.presserD < 2.3)) process.exitCode = 1;
  if (!(adsAfter.spin === 1 || adsAfter.index !== adsBefore.index || Math.abs(adsAfter.rot - adsBefore.rot) > 0.2)) process.exitCode = 1;
  if (counter.strategy !== 'counter' || counter.pill !== 'COUNTER' || counter.hidden) process.exitCode = 1;
  if (gkHold.owner !== 'gk' || gkHold.hidden || !/S ROLL/.test(gkHold.hint) || !(gkHold.gap >= 4)) process.exitCode = 1;
  if (gkRoll.banner !== 'ROLL' || gkRoll.owner === 'gk') process.exitCode = 1;
  if (fkBefore.message !== 'FREE KICK' || fkBefore.hidden || !/PWR/.test(fkBefore.ratings) || !/TAB: SWITCH TAKER/.test(fkBefore.pill)) process.exitCode = 1;
  if (fkAfter.id === fkBefore.id) process.exitCode = 1;
  if (!quickFk.quick || !(quickFk.dist > 35) || quickFk.wall !== 0 || !/S QUICK FREE KICK/.test(quickFk.hud)) process.exitCode = 1;
  if (quickTaken.phase !== 'play') process.exitCode = 1;
  if (!pause.music || !pause.sfx || !pause.canvas) process.exitCode = 1;
  if (pause.panel && pause.panel.bottom > 722) process.exitCode = 1;
  if (!subs.canvas) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5) process.exitCode = 1;
  if (cup !== 'cup' || !training || !versus) process.exitCode = 1;
  if (!/C\+D PANENKA/.test(penaltyHint) || !panenka.live || !panenka.shootout) process.exitCode = 1;
  if (trophy.phase !== 'trophy' || !trophy.mesh || !trophy.confetti || trophy.bannerHidden || !/CHAMPIONS/.test(trophy.banner) || !trophy.letterbox) process.exitCode = 1;
  if (!trophySkip.done || trophySkip.screen !== 'cup-champion') process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
