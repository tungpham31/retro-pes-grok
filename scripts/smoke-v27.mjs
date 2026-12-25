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
    const homeBars = document.querySelectorAll('#setup-home-ratings .setup-stat').length;
    const awayBars = document.querySelectorAll('#setup-away-ratings .setup-stat').length;
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      canvas: !!canvas,
      labels: canvas ? canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v > 0) : false,
      panel,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
      home,
      away,
      homeBars,
      awayBars,
      ratingsVisible: home.includes('ATT') && home.includes('TEC') && away.includes('DEF') && away.includes('SPD'),
    };
  });

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    tactics: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /1\/2\/3\/4 TACTICS/.test(el.textContent || '')),
    stepover: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /STEP-OVER/.test(el.textContent || '')),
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
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));

  await tap(page, 'Digit1');
  const counter = await page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategy,
    pill: document.getElementById('strategy-pip')?.textContent,
    hidden: document.getElementById('strategy-pip')?.classList.contains('hidden'),
    banner: window.__pitchEleven.match.banner,
  }));
  await tap(page, 'Digit2');
  const wing = await page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategy,
    pill: document.getElementById('strategy-pip')?.textContent,
    hidden: document.getElementById('strategy-pip')?.classList.contains('hidden'),
  }));
  await tap(page, 'Digit4');
  const low = await page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategy,
    pill: document.getElementById('strategy-pip')?.textContent,
    hidden: document.getElementById('strategy-pip')?.classList.contains('hidden'),
  }));
  await tap(page, 'Digit4');
  const cleared = await page.evaluate(() => window.__pitchEleven.match.strategy);

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageStepOver();
    for (let i = 0; i < 8; i++) window.__pitchEleven.step(1 / 60, true);
  });
  const stagedStep = await page.evaluate(() => ({
    callout: window.__pitchEleven.match.callout,
    commentary: window.__pitchEleven.match.commentary,
    hud: document.getElementById('callout')?.textContent || '',
    stepOverT: window.__pitchEleven.match.stepOverT,
    owner: !!window.__pitchEleven.match.ball.owner,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const p = window.__pitchEleven.match.userPlayer();
    window.__pitchEleven.match.giveBall(p);
    window.__pitchEleven.match.controlled = p.id;
    window.__pitchEleven.match.closeTapT = [0, 0];
  });
  await tap(page, 'KeyC');
  await tap(page, 'KeyC');
  const liveStep = await page.evaluate(() => ({
    callout: window.__pitchEleven.match.callout,
    commentary: window.__pitchEleven.match.commentary,
    hud: document.getElementById('callout')?.textContent || '',
    stepOverT: window.__pitchEleven.match.userPlayer()?.stepOverT || window.__pitchEleven.match.stepOverT,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRainBounce();
    for (let i = 0; i < 18; i++) window.__pitchEleven.step(1 / 60, true);
  });
  const rain = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const water = match.turf?.mesh;
    return {
      weather: match.weather,
      raining: !!match.world?.raining,
      roughness: match.world?.pitch?.material?.roughness,
      rainVisible: !!match.rain?.lines?.visible,
      bounceCount: match.ball.bounceCount || 0,
      y: match.ball.y,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageFullTime();
    window.__pitchEleven.match.stats[0].tackles = 0;
    window.__pitchEleven.match.stats[1].tackles = 0;
    window.__pitchEleven.match.stats[0].corners = 0;
    window.__pitchEleven.match.stats[1].corners = 0;
    window.__pitchEleven.show('full');
  });
  await sleep(80);
  const full = await page.evaluate(() => {
    const panel = document.querySelector('#screen-full .panel')?.getBoundingClientRect();
    const rows = [...document.querySelectorAll('#full-stats .stat-bar-row')];
    const tackle = rows.find((row) => /TACKLES/.test(row.textContent || ''));
    const bar = tackle?.querySelector('.stat-bar');
    const homeW = tackle?.querySelector('.stat-bar i.home')?.style.width;
    const awayW = tackle?.querySelector('.stat-bar i.away')?.style.width;
    return {
      screen: window.__pitchEleven.state.screen,
      map: !!document.getElementById('full-shot-map'),
      ratings: document.getElementById('full-ratings')?.textContent || '',
      motm: document.getElementById('full-motm')?.textContent || '',
      panel,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-full .panel-actions')?.getBoundingClientRect().bottom,
      tackleText: tackle?.textContent || '',
      neutral: !!bar?.classList.contains('neutral'),
      homeW,
      awayW,
    };
  });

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
    title, setup, controls, leaderboard, counter, wing, low, cleared, stagedStep, liveStep, rain, full, pause, subs, league, cup, shootout, training, versus, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V27' || title.corner !== 'V27' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720) || !setup.ratingsVisible || setup.homeBars !== 4 || setup.awayBars !== 4) process.exitCode = 1;
  if (controls.title !== 'CONTROLS' || !controls.tactics || !controls.stepover) process.exitCode = 1;
  if (counter.strategy !== 'counter' || counter.pill !== 'COUNTER' || counter.hidden) process.exitCode = 1;
  if (wing.strategy !== 'wing' || wing.pill !== 'WING ATK' || wing.hidden) process.exitCode = 1;
  if (low.strategy !== 'defend' || low.pill !== 'LOW BLOCK' || low.hidden) process.exitCode = 1;
  if (cleared) process.exitCode = 1;
  if (!/STEP-OVER/.test(stagedStep.callout + stagedStep.hud) || !/step-over/i.test(stagedStep.commentary)) process.exitCode = 1;
  if (!/STEP-OVER/.test(liveStep.callout + liveStep.hud + liveStep.commentary)) process.exitCode = 1;
  if (rain.weather !== 'rain' || !rain.raining || !rain.rainVisible || !(rain.roughness < 0.5)) process.exitCode = 1;
  if (full.screen !== 'full' || !full.map || full.clipped || !(full.actionsBottom <= 720) || !full.neutral || full.homeW !== '50%' || full.awayW !== '50%') process.exitCode = 1;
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
