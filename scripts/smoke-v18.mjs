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
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(80);
  const subs = await page.evaluate(() => document.querySelector('#screen-subs h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.paused = false;
    window.__pitchEleven.match.stageNightBreakaway();
  });
  for (let i = 0; i < 90; i++) {
    await page.evaluate((frame) => {
      const match = window.__pitchEleven.match;
      if (match.phase === 'play' && Math.abs(match.ball.x) > 52.2 && Math.abs(match.ball.z) < 3.6) match.awardGoal(0);
      window.__pitchEleven.step(1 / 60, frame % 3 === 0);
    }, i);
  }
  const afterGoal = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    score: window.__pitchEleven.match.score,
    night: window.__pitchEleven.match.timeOfDay,
    ripple: window.__pitchEleven.match.world.goals[1]?.userData?.rippleT,
  }));

  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    if (match.phase === 'goal' || match.phase === 'replay') match.finishReplay?.();
    match.skipToPlay();
    match.startInstantReplay();
  });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  }
  const replay = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    label: document.getElementById('replay-label')?.textContent,
    hidden: document.getElementById('replay-label')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => window.__pitchEleven.match.finishReplay());
  const resumed = await page.evaluate(() => window.__pitchEleven.match.phase);

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = { title, setup, controls, leaderboard, cup, shootout, subs, afterGoal, replay, resumed, apiLeaderboard, errors };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V18' || title.corner !== 'V18' || title.brand !== 'UBUNBUN') process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
