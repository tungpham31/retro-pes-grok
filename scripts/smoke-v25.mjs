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
    localStorage.removeItem('ubunbun-league');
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

  await page.evaluate(() => window.__pitchEleven.show('setup'));
  await sleep(80);
  const setup = await page.evaluate(() => {
    const panel = document.querySelector('#screen-setup .panel')?.getBoundingClientRect();
    const canvas = document.getElementById('setup-formation-pitch');
    const legend = document.querySelector('[data-controls-legend="setup"]')?.textContent || '';
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      canvas: !!canvas,
      labels: canvas ? canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v > 0) : false,
      panel,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
      oneTwoHint: legend.includes('ONE-TWO'),
    };
  });

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    skill: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => /ONE-TWO/.test(el.textContent || '')),
    howto: document.querySelector('[data-howto="skill"]')?.textContent || '',
  }));
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'cro';
    window.__pitchEleven.state.awayId = 'cmr';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  for (let i = 0; i < 8; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageBicycleKick();
    window.__pitchEleven.step(1 / 60, true);
  });
  const bicycle = await page.evaluate(() => {
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    const mesh = p?.mesh;
    const boots = [];
    const legs = mesh?.userData?.rigidLegs;
    mesh?.traverse((obj) => {
      if ((obj.name === 'BootL' || obj.name === 'BootR') && obj.visible !== false) {
        const parent = obj.parent;
        boots.push({
          name: obj.name,
          sx: obj.scale.x,
          sy: obj.scale.y,
          sz: obj.scale.z,
          parent: parent?.name || '',
          knee: parent?.name === 'KneeL' || parent?.name === 'KneeR',
          localY: obj.position.y,
        });
      }
    });
    const hierarchy = !!(legs?.L?.hipGroup && legs?.L?.kneeGroup && legs?.L?.bootMesh
      && legs?.R?.hipGroup && legs?.R?.kneeGroup && legs?.R?.bootMesh
      && legs.L.bootMesh.parent === legs.L.kneeGroup
      && legs.R.bootMesh.parent === legs.R.kneeGroup
      && legs.L.kneeGroup.parent === legs.L.hipGroup
      && legs.R.kneeGroup.parent === legs.R.hipGroup);
    return {
      banner: window.__pitchEleven.match.banner,
      t: p?.bicycleT,
      boots,
      hierarchy,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageOneTwoPass();
    for (let i = 0; i < 10; i++) window.__pitchEleven.step(1 / 60, true);
  });
  const oneTwo = await page.evaluate(() => {
    const runner = window.__pitchEleven.match.oneTwoRunner;
    const badge = document.getElementById('one-two-badge');
    return {
      runner: !!runner,
      runT: runner?.runT || 0,
      oneTwoRun: !!runner?.oneTwoRun,
      cue: !!runner?.mesh?.userData?.runCue?.visible,
      badge: badge?.classList.contains('hidden') === false,
      text: badge?.textContent,
      banner: window.__pitchEleven.match.banner,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageCelebration('fist');
    window.__pitchEleven.step(1 / 60, true);
  });
  const celebration = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const scorer = match.celebrationScorer();
    return {
      phase: match.phase,
      style: scorer?.celebStyle,
      flashT: match.cameraFlashT,
      flashes: !!match.world?.cameraFlashes,
      dugouts: (match.world?.dugouts || []).length,
      flags: (match.world?.flags || []).length,
      nearDugout: (match.world?.dugouts || []).some((d) => d.position.z > 0),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageAdvantage(false);
    window.__pitchEleven.step(1 / 60, true);
  });

  await page.evaluate(() => window.__pitchEleven.show('pause'));
  await sleep(60);
  const pause = await page.evaluate(() => ({
    title: document.querySelector('#screen-pause h2')?.textContent,
    music: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-music'),
    sfx: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-sfx'),
    canvas: !!document.getElementById('pause-formation-pitch'),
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
    title, setup, controls, leaderboard, bicycle, oneTwo, celebration, pause, subs, league, cup, shootout, training, versus, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V25' || title.corner !== 'V25' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720) || !setup.oneTwoHint) process.exitCode = 1;
  if (controls.title !== 'CONTROLS' || !/ONE-TWO/.test(controls.howto)) process.exitCode = 1;
  if (bicycle.banner !== 'BICYCLE KICK' || !(bicycle.t > 0) || !bicycle.hierarchy) process.exitCode = 1;
  if (bicycle.boots.length < 2 || bicycle.boots.some((b) => b.sx !== 1 || b.sy !== 1 || b.sz !== 1 || !b.knee)) process.exitCode = 1;
  if (!oneTwo.runner || !(oneTwo.runT > 2.4) || !oneTwo.oneTwoRun || !oneTwo.cue || !oneTwo.badge || oneTwo.text !== '1-2 RUN') process.exitCode = 1;
  if (celebration.phase !== 'goal' || !(celebration.flashT > 0) || celebration.dugouts < 2 || celebration.flags < 4 || celebration.nearDugout) process.exitCode = 1;
  if (!pause.music || !pause.sfx || !pause.canvas) process.exitCode = 1;
  if (!subs.canvas) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5) process.exitCode = 1;
  if (cup !== 'cup' || !shootout || !training || !versus) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
