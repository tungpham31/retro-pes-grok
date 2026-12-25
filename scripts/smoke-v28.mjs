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
    titleBox: document.querySelector('#screen-title .title-wrap')?.getBoundingClientRect(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'bra';
    window.__pitchEleven.state.awayId = 'ita';
    window.__pitchEleven.show('setup');
  });
  await sleep(80);
  const setup = await page.evaluate(() => {
    const panel = document.querySelector('#screen-setup .panel')?.getBoundingClientRect();
    const canvas = document.getElementById('setup-formation-pitch');
    const home = document.getElementById('setup-home-ratings')?.textContent || '';
    const away = document.getElementById('setup-away-ratings')?.textContent || '';
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      canvas: !!canvas,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
      ratingsVisible: home.includes('ATT') && home.includes('TEC') && away.includes('DEF') && away.includes('SPD'),
    };
  });

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    tactics: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /1\/2\/3\/4 TACTICS/.test(el.textContent || '')),
    camera: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /V CAMERA/.test(el.textContent || '')),
    keeper: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /KEEPER DISTRIBUTION/.test(el.textContent || '')),
    combo: [...document.querySelectorAll('#controls-list .controls-row b')].map((el) => el.textContent).join(' '),
  }));
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'bra';
    window.__pitchEleven.state.awayId = 'cmr';
    window.__pitchEleven.state.weather = 'clear';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  await steps(page, 6);

  await tap(page, 'Digit1');
  const counter = await page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategy,
    pill: document.getElementById('strategy-pip')?.textContent,
    hidden: document.getElementById('strategy-pip')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRainBounce();
  });
  await steps(page, 18);
  const rain = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    return {
      weather: match.weather,
      raining: !!match.world?.raining,
      roughness: match.world?.pitch?.material?.roughness,
      metalness: match.world?.pitch?.material?.metalness,
      rainVisible: !!match.rain?.lines?.visible,
      bounceCount: match.ball.bounceCount || 0,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageKeeperHold();
  });
  await steps(page, 4);
  const gkHold = await page.evaluate(() => ({
    owner: window.__pitchEleven.match.ball.owner?.role,
    hint: document.getElementById('gk-dist-hint')?.textContent || '',
    hidden: document.getElementById('gk-dist-hint')?.classList.contains('hidden'),
    holdAge: window.__pitchEleven.match.ball.owner?.holdAge || 0,
  }));
  await tap(page, 'KeyS');
  const gkRoll = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    owner: window.__pitchEleven.match.ball.owner?.role || null,
    hintHidden: document.getElementById('gk-dist-hint')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => window.__pitchEleven.match.stageKeeperHold());
  await steps(page, 3);
  await tap(page, 'KeyQ');
  const gkThrow = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    callout: window.__pitchEleven.match.callout,
    owner: window.__pitchEleven.match.ball.owner?.role || null,
  }));

  await page.evaluate(() => window.__pitchEleven.match.stageKeeperHold());
  await steps(page, 3);
  await tap(page, 'KeyD');
  const gkPunt = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    owner: window.__pitchEleven.match.ball.owner?.role || null,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageOneTouch();
  });
  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const receiver = match.players.find((p) => p.team === 0 && p.slot === 9);
    for (let i = 0; i < 50; i++) {
      window.__pitchEleven.step(1 / 60, true);
      if (match.controlled === receiver.id && match.incomingPassFor(receiver)) break;
    }
  });
  await tap(page, 'KeyS');
  await steps(page, 24);
  const oneTouch = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    lastPasser: window.__pitchEleven.match.lastPasser?.slot ?? null,
    owner: window.__pitchEleven.match.ball.owner?.slot ?? null,
    queued: window.__pitchEleven.match.oneTouch?.[0] || null,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.setCameraMode('wide');
    window.__pitchEleven.state.cameraMode = 'wide';
  });
  await tap(page, 'KeyV');
  const camLong = await page.evaluate(() => ({
    mode: window.__pitchEleven.match.cameraMode,
    toast: document.getElementById('camera-toast')?.textContent || '',
    hidden: document.getElementById('camera-toast')?.classList.contains('hidden'),
  }));
  await tap(page, 'KeyV');
  const camDyn = await page.evaluate(() => window.__pitchEleven.match.cameraMode);
  await tap(page, 'KeyV');
  const camWide = await page.evaluate(() => window.__pitchEleven.match.cameraMode);

  await page.evaluate(() => {
    window.__pitchEleven.match.stageGoalReplayTelemetry();
  });
  await steps(page, 8);
  const replay = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    label: document.getElementById('replay-label')?.textContent || '',
    labelHidden: document.getElementById('replay-label')?.classList.contains('hidden'),
    telemetry: document.getElementById('replay-telemetry')?.textContent || '',
    telemetryHidden: document.getElementById('replay-telemetry')?.classList.contains('hidden'),
    kmh: window.__pitchEleven.match.replayTelemetry?.kmh || 0,
    dist: window.__pitchEleven.match.replayTelemetry?.dist || 0,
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
    panel: document.querySelector('#screen-pause .panel')?.getBoundingClientRect(),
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
  });
  const shootout = await page.evaluate(() => !!window.__pitchEleven.match.shootout?.active);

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
    title, setup, controls, leaderboard, counter, rain, gkHold, gkRoll, gkThrow, gkPunt, oneTouch, camLong, camDyn, camWide, replay, pause, subs, league, cup, shootout, training, versus, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V28' || title.corner !== 'V28' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720) || !setup.ratingsVisible) process.exitCode = 1;
  if (controls.title !== 'CONTROLS' || !controls.tactics || !controls.camera || !controls.keeper) process.exitCode = 1;
  if (counter.strategy !== 'counter' || counter.pill !== 'COUNTER' || counter.hidden) process.exitCode = 1;
  if (rain.weather !== 'rain' || !rain.raining || !rain.rainVisible || !(rain.roughness >= 0.8) || !(rain.metalness <= 0.08)) process.exitCode = 1;
  if (gkHold.owner !== 'gk' || gkHold.hidden || !/S ROLL/.test(gkHold.hint) || !/Q THROW/.test(gkHold.hint) || !/A\/D PUNT/.test(gkHold.hint)) process.exitCode = 1;
  if (gkRoll.banner !== 'ROLL' || gkRoll.owner === 'gk') process.exitCode = 1;
  if (gkThrow.banner !== 'THROW' || gkThrow.owner === 'gk') process.exitCode = 1;
  if (gkPunt.banner !== 'PUNT' || gkPunt.owner === 'gk') process.exitCode = 1;
  if (oneTouch.lastPasser !== 9 && oneTouch.banner !== 'ONE-TOUCH') process.exitCode = 1;
  if (camLong.mode !== 'long' || camLong.hidden || !/CAM: NORMAL LONG/.test(camLong.toast)) process.exitCode = 1;
  if (camDyn !== 'dynamic' || camWide !== 'wide') process.exitCode = 1;
  if (replay.phase !== 'replay' || replay.label !== 'REPLAY' || replay.labelHidden || replay.telemetryHidden || !/km\/h/.test(replay.telemetry) || !/m/.test(replay.telemetry) || !(replay.kmh > 0) || !(replay.dist > 0)) process.exitCode = 1;
  if (!pause.music || !pause.sfx || !pause.canvas) process.exitCode = 1;
  if (pause.panel && pause.panel.bottom > 722) process.exitCode = 1;
  if (!subs.canvas) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5) process.exitCode = 1;
  if (cup !== 'cup' || !shootout || !training || !versus) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
