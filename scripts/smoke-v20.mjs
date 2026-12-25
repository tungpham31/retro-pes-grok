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
  }));

  await page.evaluate(() => window.__pitchEleven.show('setup'));
  await sleep(80);
  const setup = await page.evaluate(() => document.querySelector('#screen-setup h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.controls.open('setup');
  });
  await sleep(80);
  const controls = await page.evaluate(() => document.querySelector('#controls-modal h2')?.textContent);
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.show('title');
    window.__pitchEleven.startCup('bra', 'clear');
  });
  await sleep(80);
  const cup = await page.evaluate(() => document.querySelector('#screen-cup h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.startShootout();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
  });
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const shootout = await page.evaluate(() => ({
    mode: window.__pitchEleven.match.mode,
    shootout: !!window.__pitchEleven.match.shootout?.active,
    phase: window.__pitchEleven.match.phase,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.timeOfDay = 'night';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
  });
  const lineup = await page.evaluate(() => {
    const cards = window.__pitchEleven.match.lineupCards();
    return {
      phase: window.__pitchEleven.match.phase,
      arrows: cards.home.map((p) => p.formArrow),
      forms: cards.home.map((p) => p.form),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.seedBroadcastStats();
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(80);
  const subs = await page.evaluate(() => ({
    title: document.querySelector('#screen-subs h2')?.textContent,
    arrows: [...document.querySelectorAll('#subs-xi .form-arrow')].map((el) => el.textContent),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.show('pause');
  });
  await sleep(60);
  const pause = await page.evaluate(() => {
    const panel = document.querySelector('#screen-pause .panel');
    const resume = document.querySelector('#screen-pause [data-action="resume"]');
    const quit = document.querySelector('#screen-pause [data-action="quit-teams"]');
    const box = panel?.getBoundingClientRect();
    const resumeBox = resume?.getBoundingClientRect();
    const quitBox = quit?.getBoundingClientRect();
    return {
      stats: document.querySelectorAll('#pause-stats .stat-bar-row').length,
      title: document.querySelector('#screen-pause h2')?.textContent,
      quit: quit?.textContent,
      panelBottom: box ? Math.round(box.bottom) : 0,
      resumeBottom: resumeBox ? Math.round(resumeBox.bottom) : 0,
      quitBottom: quitBox ? Math.round(quitBox.bottom) : 0,
      clipped: !!(quitBox && quitBox.bottom > 718) || !!(resumeBox && resumeBox.bottom > 718),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.paused = false;
    window.__pitchEleven.match.stageCornerKick(1, 1);
  });
  for (let i = 0; i < 18; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const corner = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    callout: window.__pitchEleven.match.callout,
    banner: window.__pitchEleven.match.banner,
    bannerText: document.getElementById('banner')?.textContent,
    calloutText: document.getElementById('callout')?.classList.contains('hidden') ? '' : document.getElementById('callout')?.textContent,
    aim: !!window.__pitchEleven.match.world.aim?.visible,
    owner: window.__pitchEleven.match.ball.owner?.team,
  }));

  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.takeSetPiece(match.ball.owner, 0.74);
  });
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }

  await page.evaluate(() => {
    window.__pitchEleven.match.stageThrowIn(1);
  });
  for (let i = 0; i < 16; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const throwIn = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    callout: window.__pitchEleven.match.callout,
    banner: window.__pitchEleven.match.banner,
    calloutText: document.getElementById('callout')?.classList.contains('hidden') ? '' : document.getElementById('callout')?.textContent,
    ballY: window.__pitchEleven.match.ball.y,
    mate: !!window.__pitchEleven.match.throwMate,
  }));

  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.throwLong = false;
    match.takeSetPiece(match.ball.owner, 0.42);
    match.stageDirectFreeKick();
  });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const freeKick = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    dist: window.__pitchEleven.match.freeKickDist,
    wall: window.__pitchEleven.match.wallPlayers?.length || 0,
    cam: !!window.__pitchEleven.match.directFkCam,
    hud: document.getElementById('setpiece-hud')?.textContent,
    camY: window.__pitchEleven.match.camera.position.y,
  }));

  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.fkCurl = 0.55;
    match.fkDip = 0.35;
    match.takeSetPiece(match.ball.owner, 0.78);
  });
  for (let i = 0; i < 18; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const afterKick = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    jump: (window.__pitchEleven.match.wallPlayers || []).some((p) => (p.wallJumpT || 0) > 0),
    curl: window.__pitchEleven.match.ball.curl,
    nan: window.__pitchEleven.match.players.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.z)),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageRedCard(1, 2);
  });
  const redFoul = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    red: window.__pitchEleven.match.redCard,
    banner: window.__pitchEleven.match.banner,
  }));
  for (let i = 0; i < 160; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const tenMan = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const onPitch = match.players.filter((p) => p.team === 1 && !p.sentOff && !p.hidden);
    return {
      sent: match.players.filter((p) => p.sentOff).map((p) => p.name),
      count: onPitch.length,
      reds: match.redCards,
      pip: !document.getElementById('hud-away-red')?.classList.contains('hidden'),
      nan: match.players.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.z)),
      phase: match.phase,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.startTraining();
    window.__pitchEleven.setCaptureMode(true);
  });
  for (let i = 0; i < 16; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const training = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    return {
      training: !!match.training,
      phase: match.phase,
      onPitch: match.players.filter((p) => !p.hidden && !p.sentOff).length,
      hint: document.getElementById('training-hint')?.classList.contains('hidden') ? '' : document.getElementById('training-hint')?.textContent,
      owner: match.ball.owner?.slot,
    };
  });
  await page.evaluate(() => window.__pitchEleven.match.toggleTrainingWall());
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const trainingWall = await page.evaluate(() => ({
    wall: window.__pitchEleven.match.trainingWall,
    message: window.__pitchEleven.match.message,
    wallCount: window.__pitchEleven.match.wallPlayers?.length || 0,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageNetClearance();
  });
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const afterGoal = await page.evaluate(() => {
    const goal = window.__pitchEleven.match.world.goals[1];
    const ads = [];
    window.__pitchEleven.match.world.ads?.children?.forEach((board) => {
      if (Math.abs(board.position.x) > 50) ads.push(board.position.x);
    });
    return {
      phase: window.__pitchEleven.match.phase,
      score: window.__pitchEleven.match.score,
      ripple: goal?.userData?.rippleT,
      adX: ads,
    };
  });

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, controls, leaderboard, cup, shootout, lineup, subs, pause,
    corner, throwIn, freeKick, afterKick, redFoul, tenMan, training, trainingWall,
    afterGoal, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V20' || title.corner !== 'V20' || title.brand !== 'UBUNBUN' || !title.trainingBtn) process.exitCode = 1;
  if (corner.message !== 'CORNER KICK' || throwIn.message !== 'THROW IN') process.exitCode = 1;
  if (corner.callout || throwIn.callout || corner.calloutText || throwIn.calloutText) process.exitCode = 1;
  if (!subs.arrows.length || pause.stats < 6 || pause.clipped) process.exitCode = 1;
  if (!freeKick.cam || freeKick.wall < 3) process.exitCode = 1;
  if (tenMan.count !== 10 || tenMan.nan || !tenMan.pip) process.exitCode = 1;
  if (!training.training || training.onPitch < 4) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
