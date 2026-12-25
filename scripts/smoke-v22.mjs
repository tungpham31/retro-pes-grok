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
    leagueBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'league'),
    trainingBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'training'),
    versusBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'versus'),
  }));

  await page.evaluate(() => window.__pitchEleven.show('setup'));
  await sleep(80);
  const setup = await page.evaluate(() => ({
    title: document.querySelector('#screen-setup h2')?.textContent,
    stadium: [...document.querySelectorAll('#stadium-row .choice')].map((b) => b.dataset.stadium),
    teams: window.__pitchEleven.state ? null : null,
  }));
  const teamCount = await page.evaluate(() => {
    window.__pitchEleven.show('teams');
    return document.querySelectorAll('#home-list .team-card').length;
  });

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => ({
    title: document.querySelector('#controls-modal h2')?.textContent,
    gkRush: [...document.querySelectorAll('#controls-list .controls-row span')].some((el) => el.textContent.includes('GK RUSH')),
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
  for (let i = 0; i < 10; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  const croatia = await page.evaluate(() => ({
    home: window.__pitchEleven.match.config.home.code,
    away: window.__pitchEleven.match.config.away.code,
    pattern: window.__pitchEleven.match.config.homeKit.pattern,
    gloves: !!window.__pitchEleven.match.players.find((p) => p.role === 'gk')?.mesh?.userData?.gloves?.length,
    armband: !!window.__pitchEleven.match.players.find((p) => p.slot === 9 && p.team === 0)?.mesh?.userData?.armband,
    card: !!window.__pitchEleven.match.ref?.mesh?.userData?.card,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'por';
    window.__pitchEleven.state.awayId = 'jpn';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageGkRush();
  });
  await page.evaluate(() => {
    window.__pitchEleven.input.keys.add('KeyG');
    for (let i = 0; i < 12; i++) window.__pitchEleven.step(1 / 60, true);
  });
  const rush = await page.evaluate(() => ({
    hold: !!window.__pitchEleven.match.gkRushHold,
    t: window.__pitchEleven.match.gkRushT,
    pip: document.getElementById('gk-rush-pip')?.classList.contains('hidden') === false,
    gkX: window.__pitchEleven.match.players.find((p) => p.team === 0 && p.role === 'gk')?.x,
  }));
  await page.evaluate(() => window.__pitchEleven.input.keys.delete('KeyG'));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageOffsideTrap();
    window.__pitchEleven.step(1 / 60, true);
  });
  const trap = await page.evaluate(() => ({
    t: window.__pitchEleven.match.offsideTrapT,
    pip: document.getElementById('offside-trap-pip')?.classList.contains('hidden') === false,
    banner: window.__pitchEleven.match.banner,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageYellowCard(1, 2);
    window.__pitchEleven.step(1 / 60, true);
  });
  const card = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    yellow: !!window.__pitchEleven.match.yellowCard,
    raised: !!window.__pitchEleven.match.ref?.mesh?.userData?.card?.visible,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startLeague('cro');
  });
  await sleep(80);
  const league = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    rows: document.querySelectorAll('#league-table .league-row').length,
    next: document.getElementById('league-next-fixture')?.textContent,
    stored: !!localStorage.getItem('ubunbun-league'),
  }));
  await page.evaluate(() => {
    window.__pitchEleven.playLeagueMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.score = [2, 0];
    window.__pitchEleven.match.phase = 'fulltime';
  });
  await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
  const afterMd1 = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    matchday: window.__pitchEleven.state.league?.matchday,
    played: window.__pitchEleven.state.league?.fixtures?.filter((f) => f.played).length,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startCup('jpn', 'clear');
    window.__pitchEleven.playCupMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  const cup = await page.evaluate(() => ({
    cup: !!window.__pitchEleven.state.cup,
    home: window.__pitchEleven.match.config.home.code,
    teams: window.__pitchEleven.state.cup.qf.flatMap((t) => [t.home, t.away]).length,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.cup = null;
    window.__pitchEleven.state.leagueMatch = false;
    window.__pitchEleven.startShootout();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
  });
  for (let i = 0; i < 8; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));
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
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(60);
  const subs = await page.evaluate(() => document.querySelector('#screen-subs h2')?.textContent);
  await page.evaluate(() => window.__pitchEleven.show('pause'));
  const pause = await page.evaluate(() => document.querySelector('#screen-pause h2')?.textContent);

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, teamCount, controls, leaderboard, croatia, rush, trap, card, league, afterMd1, cup, shootout, training, subs, pause, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V22' || title.corner !== 'V22' || title.brand !== 'UBUNBUN' || !title.leagueBtn) process.exitCode = 1;
  if (teamCount !== 12) process.exitCode = 1;
  if (!controls.gkRush) process.exitCode = 1;
  if (croatia.home !== 'CRO' || croatia.away !== 'CMR' || croatia.pattern !== 'chequered' || !croatia.gloves || !croatia.armband || !croatia.card) process.exitCode = 1;
  if (!rush.hold || !rush.pip) process.exitCode = 1;
  if (!(trap.t > 0) || !trap.pip) process.exitCode = 1;
  if (card.phase !== 'foul' || !card.yellow || !card.raised) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5 || !league.stored) process.exitCode = 1;
  if (afterMd1.screen !== 'league' || afterMd1.matchday !== 2 || afterMd1.played !== 2) process.exitCode = 1;
  if (!cup.cup || cup.home !== 'JPN') process.exitCode = 1;
  if (!shootout || !training) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
