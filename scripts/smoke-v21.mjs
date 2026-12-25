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
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));

  const title = await page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    trainingBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'training'),
    versusBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'versus'),
  }));

  await page.evaluate(() => window.__pitchEleven.show('setup'));
  await sleep(80);
  const setup = await page.evaluate(() => ({
    title: document.querySelector('#screen-setup h2')?.textContent,
    stadium: [...document.querySelectorAll('#stadium-row .choice')].map((b) => b.dataset.stadium),
    mode: [...document.querySelectorAll('#mode-row .choice')].map((b) => b.dataset.mode),
    extra: [...document.querySelectorAll('#et-row .choice')].map((b) => b.dataset.et),
  }));

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => document.querySelector('#controls-modal h2')?.textContent);
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  const stadiums = {};
  for (const id of ['sansiro', 'maracana', 'oldtrafford']) {
    await page.evaluate((stadium) => {
      window.__pitchEleven.state.stadium = stadium;
      window.__pitchEleven.state.versus = false;
      window.__pitchEleven.startMatch();
      window.__pitchEleven.setCaptureMode(true);
      window.__pitchEleven.match.finishLineup();
      window.__pitchEleven.match.skipToPlay();
    }, id);
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
    }
    stadiums[id] = await page.evaluate(() => {
      const match = window.__pitchEleven.match;
      const near = match.world.nearStand;
      const decoNear = (match.world.stadiumDeco || []).filter((item) => item.userData?.nearSide);
      return {
        stadium: match.stadium,
        nearVisible: !!near?.visible,
        nearAds: !!match.world.nearAds?.visible,
        decoNearVisible: decoNear.some((item) => item.visible),
        camZ: match.camera.position.z,
      };
    });
  }

  await page.evaluate(() => {
    window.__pitchEleven.startCup('bra', 'clear');
    window.__pitchEleven.playCupMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.stageExtraTime();
  });
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const extra = await page.evaluate(() => ({
    extraTime: !!window.__pitchEleven.match.extraTime,
    half: window.__pitchEleven.match.half,
    label: document.getElementById('hud-half')?.textContent,
    banner: window.__pitchEleven.match.banner,
    score: window.__pitchEleven.match.score,
    clock: document.getElementById('hud-clock')?.textContent,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.half = 4;
    window.__pitchEleven.match.elapsed = window.__pitchEleven.match.duration + 60;
    window.__pitchEleven.match.score = [1, 1];
    window.__pitchEleven.match.phase = 'fulltime';
  });
  await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  const afterEt = await page.evaluate(() => ({
    shootout: !!window.__pitchEleven.match.shootout?.active,
    phase: window.__pitchEleven.match.phase,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.cup = null;
    window.__pitchEleven.startShootout();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
  });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const shootout = await page.evaluate(() => ({
    shootout: !!window.__pitchEleven.match.shootout?.active,
    phase: window.__pitchEleven.match.phase,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(80);
  const subs = await page.evaluate(() => document.querySelector('#screen-subs h2')?.textContent);
  await page.evaluate(() => window.__pitchEleven.show('pause'));
  await sleep(60);
  const pause = await page.evaluate(() => document.querySelector('#screen-pause h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.startTraining();
    window.__pitchEleven.setCaptureMode(true);
  });
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const training = await page.evaluate(() => {
    const hint = document.getElementById('training-hint');
    const mute = document.getElementById('mute-btn');
    const hintBox = hint?.getBoundingClientRect();
    const muteBox = mute?.getBoundingClientRect();
    return {
      training: !!window.__pitchEleven.match.training,
      hintHidden: hint?.classList.contains('hidden'),
      overlap: !!(hintBox && muteBox && hintBox.top < muteBox.bottom && hintBox.bottom > muteBox.top && hintBox.left < muteBox.right && hintBox.right > muteBox.left),
      hintTop: hintBox ? Math.round(hintBox.top) : 0,
      muteBottom: muteBox ? Math.round(muteBox.bottom) : 0,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRedCard(1, 2);
  });
  await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  const red = await page.evaluate(() => {
    const banner = document.getElementById('banner');
    const callout = document.getElementById('callout');
    const card = document.getElementById('red-card');
    const b = banner?.getBoundingClientRect();
    const c = callout?.getBoundingClientRect();
    const r = card?.getBoundingClientRect();
    const overlap = (a, d) => !!(a && d && a.top < d.bottom && a.bottom > d.top && a.left < d.right && a.right > d.left);
    return {
      banner: banner?.textContent,
      callout: callout?.classList.contains('hidden') ? '' : callout?.textContent,
      card: card?.classList.contains('hidden') ? '' : document.getElementById('red-card-name')?.textContent,
      bannerCallout: overlap(b, c),
      bannerCard: overlap(b, r),
      calloutCard: overlap(c, r),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.state.stadium = 'maracana';
    window.__pitchEleven.startVersus();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.stageVersusPlay();
  });
  const before = await page.evaluate(() => {
    const home = window.__pitchEleven.match.userPlayer(0);
    const away = window.__pitchEleven.match.userPlayer(1);
    return { hx: home.x, hz: home.z, ax: away.x, az: away.z };
  });
  await page.evaluate(() => {
    const input = window.__pitchEleven.input;
    input.keys.add('ArrowRight');
    input.keys.add('KeyL');
    for (let i = 0; i < 18; i++) window.__pitchEleven.step(1 / 60, true);
    input.keys.delete('ArrowRight');
    input.keys.delete('KeyL');
    input.pressed.add('KeyS');
    window.__pitchEleven.step(1 / 60, true);
    input.pressed.delete('KeyS');
  });
  const versus = await page.evaluate((start) => {
    const match = window.__pitchEleven.match;
    const home = match.userPlayer(0);
    const away = match.userPlayer(1);
    const homeMesh = match.meshes[home.id];
    const awayMesh = match.meshes[away.id];
    return {
      versus: !!match.versus,
      p1: document.getElementById('hud-p1-tag')?.classList.contains('hidden') === false,
      p2: document.getElementById('hud-p2-tag')?.classList.contains('hidden') === false,
      homeMoved: Math.hypot(home.x - start.hx, home.z - start.hz) > 0.15,
      awayMoved: Math.hypot(away.x - start.ax, away.z - start.az) > 0.15,
      homeCursor: !!homeMesh?.userData?.cursor?.visible,
      awayCursor: !!awayMesh?.userData?.cursor?.visible,
      homeColor: homeMesh?.userData?.cursor?.material?.color?.getHex?.(),
      awayColor: awayMesh?.userData?.cursor?.material?.color?.getHex?.(),
      stadium: match.stadium,
    };
  }, before);

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, controls, leaderboard, stadiums, extra, afterEt, shootout, subs, pause, training, red, versus, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V21' || title.corner !== 'V21' || title.brand !== 'UBUNBUN' || !title.trainingBtn || !title.versusBtn) process.exitCode = 1;
  if (!setup.stadium?.includes('oldtrafford') || !setup.mode?.includes('versus') || !setup.extra?.includes('on')) process.exitCode = 1;
  for (const id of ['sansiro', 'maracana', 'oldtrafford']) {
    if (stadiums[id].stadium !== id || stadiums[id].nearVisible || stadiums[id].nearAds || stadiums[id].decoNearVisible) process.exitCode = 1;
  }
  if (!extra.extraTime || extra.half !== 3 || extra.label !== 'ET 1st') process.exitCode = 1;
  if (!afterEt.shootout) process.exitCode = 1;
  if (!shootout.shootout) process.exitCode = 1;
  if (training.overlap || training.hintTop < training.muteBottom) process.exitCode = 1;
  if (red.bannerCallout || red.bannerCard || red.calloutCard) process.exitCode = 1;
  if (!versus.versus || !versus.p1 || !versus.p2 || !versus.homeMoved || !versus.awayMoved || !versus.homeCursor || !versus.awayCursor) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
