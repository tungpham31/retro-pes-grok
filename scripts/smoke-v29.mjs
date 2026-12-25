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
    const homeToggle = document.querySelector('#setup-home .kit-toggle')?.textContent || '';
    const awayToggle = document.querySelector('#setup-away .kit-toggle')?.textContent || '';
    const awayStrip = [...document.querySelectorAll('#setup-away .kit-strip i')].map((el) => el.style.background);
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      fixture: document.getElementById('setup-fixture')?.textContent,
      canvas: !!canvas,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
      ratingsVisible: home.includes('ATT') && home.includes('TEC') && away.includes('DEF') && away.includes('SPD'),
      homeToggle,
      awayToggle,
      homeKitSide: window.__pitchEleven.state.homeKitSide,
      awayKitSide: window.__pitchEleven.state.awayKitSide,
      awayShirt: awayStrip[0] || '',
      toggles: document.querySelectorAll('#screen-setup .kit-toggle').length,
    };
  });

  await page.click('#setup-home .kit-toggle');
  await sleep(40);
  const kitToggle = await page.evaluate(() => ({
    home: document.querySelector('#setup-home .kit-toggle')?.textContent || '',
    away: document.querySelector('#setup-away .kit-toggle')?.textContent || '',
    homeKitSide: window.__pitchEleven.state.homeKitSide,
    awayKitSide: window.__pitchEleven.state.awayKitSide,
  }));
  await page.evaluate(() => {
    window.__pitchEleven.state.homeKitSide = 'home';
    window.__pitchEleven.state.awayKitSide = 'home';
    window.__pitchEleven.show('setup');
  });

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    tactics: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /1\/2\/3\/4 TACTICS/.test(el.textContent || '')),
    camera: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /V CAMERA/.test(el.textContent || '')),
    keeper: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /KEEPER DISTRIBUTION/.test(el.textContent || '')),
    panenka: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /PANENKA/.test(el.textContent || '')),
    taker: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /SET-PIECE TAKER/.test(el.textContent || '')),
  }));
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'ita';
    window.__pitchEleven.state.awayId = 'fra';
    window.__pitchEleven.state.homeKitSide = 'home';
    window.__pitchEleven.state.awayKitSide = 'home';
    window.__pitchEleven.state.weather = 'clear';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  await steps(page, 6);

  const kits = await page.evaluate(() => ({
    home: window.__pitchEleven.match.config.homeKit.shirt,
    away: window.__pitchEleven.match.config.awayKit.shirt,
    homeSide: window.__pitchEleven.state.homeKitSide,
    awaySide: window.__pitchEleven.state.awayKitSide,
  }));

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
      hintBottom: hintBox?.bottom || 0,
      radarTop: radarBox?.top || 0,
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
    taker: window.__pitchEleven.match.ball.owner?.name,
    id: window.__pitchEleven.match.ball.owner?.id,
    card: document.getElementById('setpiece-taker-name')?.textContent || '',
    ratings: document.getElementById('setpiece-taker-ratings')?.textContent || '',
    hidden: document.getElementById('setpiece-taker')?.classList.contains('hidden'),
    pill: document.getElementById('setpiece-tab-pill')?.textContent || '',
    wallKits: (window.__pitchEleven.match.wallPlayers || []).map((p) => p.kit?.shirt),
  }));
  await tap(page, 'Tab');
  const fkAfter = await page.evaluate(() => ({
    taker: window.__pitchEleven.match.ball.owner?.name,
    id: window.__pitchEleven.match.ball.owner?.id,
    card: document.getElementById('setpiece-taker-name')?.textContent || '',
    ratings: document.getElementById('setpiece-taker-ratings')?.textContent || '',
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
    owner: window.__pitchEleven.match.ball.owner?.role || null,
    banner: window.__pitchEleven.match.banner,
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
    callout: window.__pitchEleven.match.callout,
    commentary: window.__pitchEleven.match.commentary,
    shootout: !!window.__pitchEleven.match.shootout?.active,
    ballY: window.__pitchEleven.match.ball.y,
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

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, kitToggle, controls, leaderboard, kits, counter, gkHold, gkRoll, fkBefore, fkAfter, quickFk, quickTaken, pause, subs, league, cup, penaltyHint, panenka, training, versus, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V29' || title.corner !== 'V29' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720) || !setup.ratingsVisible) process.exitCode = 1;
  if (setup.toggles !== 2 || setup.awayKitSide !== 'away' || setup.awayToggle !== 'AWAY') process.exitCode = 1;
  if (!/255,\s*248,\s*250|#f8fafc/i.test(setup.awayShirt) && setup.awayShirt !== 'rgb(248, 250, 252)') process.exitCode = 1;
  if (kitToggle.homeKitSide === 'home' && kitToggle.awayKitSide === 'away' && kitToggle.home === 'HOME') process.exitCode = 1;
  if (controls.title !== 'CONTROLS' || !controls.tactics || !controls.camera || !controls.keeper || !controls.panenka || !controls.taker) process.exitCode = 1;
  if (kits.awaySide !== 'away' || kits.away === kits.home) process.exitCode = 1;
  if (counter.strategy !== 'counter' || counter.pill !== 'COUNTER' || counter.hidden) process.exitCode = 1;
  if (gkHold.owner !== 'gk' || gkHold.hidden || !/S ROLL/.test(gkHold.hint) || !(gkHold.gap >= 4)) process.exitCode = 1;
  if (gkRoll.banner !== 'ROLL' || gkRoll.owner === 'gk') process.exitCode = 1;
  if (fkBefore.message !== 'FREE KICK' || fkBefore.hidden || !/PWR/.test(fkBefore.ratings) || !/CURL/.test(fkBefore.ratings) || !/TAB: SWITCH TAKER/.test(fkBefore.pill)) process.exitCode = 1;
  if (fkAfter.id === fkBefore.id) process.exitCode = 1;
  if (!quickFk.quick || !(quickFk.dist > 35) || quickFk.wall !== 0 || !/S QUICK FREE KICK/.test(quickFk.hud)) process.exitCode = 1;
  if (quickTaken.phase !== 'play') process.exitCode = 1;
  if (!pause.music || !pause.sfx || !pause.canvas) process.exitCode = 1;
  if (pause.panel && pause.panel.bottom > 722) process.exitCode = 1;
  if (!subs.canvas) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5) process.exitCode = 1;
  if (cup !== 'cup' || !training || !versus) process.exitCode = 1;
  if (!/C\+D PANENKA/.test(penaltyHint) || !panenka.live || !panenka.shootout) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
