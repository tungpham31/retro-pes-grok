import { chromium } from 'playwright-core';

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
  await page.evaluate((count) => {
    for (let i = 0; i < count; i++) window.__pitchEleven.step(1 / 60, true);
  }, n);
}

async function placeFlankCarrier(page) {
  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.skipToPlay();
    const dir = match.attackDir(0);
    const crosser = match.players.find((p) => p.team === 0 && (p.pos === 'RM' || p.pos === 'RW' || p.slot === 7))
      || match.players.find((p) => p.team === 0 && p.role !== 'gk');
    crosser.x = match.oppGoalX(0) - dir * 16.2;
    crosser.z = 24.4;
    crosser.facing = dir > 0 ? -1.15 : Math.PI + 1.15;
    match.giveBall(crosser);
    match.controlled = crosser.id;
  });
}

async function main() {
  await waitForServer(BASE);
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    localStorage.setItem('retro-pes-username', 'Smoke');
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-difficulty', 'regular');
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
  const setup = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('#diff-row .choice')].map((btn) => ({
      id: btn.dataset.diff,
      label: btn.textContent.trim(),
      selected: btn.classList.contains('selected'),
    }));
    const actions = [...document.querySelectorAll('#screen-setup .panel-actions .menu-btn')];
    const bottoms = actions.map((btn) => btn.getBoundingClientRect().bottom);
    const kick = document.querySelector('#screen-setup [data-action="kickoff"]');
    const row = document.getElementById('diff-row');
    return {
      count: buttons.length,
      selected: buttons.find((btn) => btn.selected)?.id || '',
      labels: buttons.map((btn) => btn.label),
      stored: localStorage.getItem('ubunbun-difficulty'),
      wrap: getComputedStyle(row).flexWrap,
      cols: getComputedStyle(row).gridTemplateColumns.split(' ').length,
      kickBottom: kick?.getBoundingClientRect().bottom ?? 999,
      maxBottom: Math.max(...bottoms, 0),
      legend: document.querySelector('#screen-setup [data-controls-legend="setup"]')?.textContent || '',
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'bra';
    window.__pitchEleven.state.awayId = 'ita';
    window.__pitchEleven.state.stadium = 'sansiro';
    window.__pitchEleven.state.timeOfDay = 'night';
    window.__pitchEleven.state.weather = 'clear';
    window.__pitchEleven.state.difficulty = 'top';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
  });
  await steps(page, 6);
  const lineup = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    hidden: document.getElementById('lineup-sweep')?.classList.contains('hidden'),
    home: document.getElementById('lineup-home-name')?.textContent || '',
    away: document.getElementById('lineup-away-name')?.textContent || '',
    homeForm: document.getElementById('lineup-home-form')?.textContent || '',
    awayForm: document.getElementById('lineup-away-form')?.textContent || '',
    skip: document.querySelector('#lineup-sweep .lineup-skip')?.textContent || '',
    homePitch: !!document.getElementById('lineup-home-pitch'),
    awayPitch: !!document.getElementById('lineup-away-pitch'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });

  const difficulty = await page.evaluate(() => ({
    key: window.__pitchEleven.match.diffKey(),
    profile: window.__pitchEleven.match.diffProfile(),
    config: window.__pitchEleven.match.config?.difficulty,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.setMentality(2);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketRight', key: ']', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'BracketRight', key: ']', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Equal', key: '=', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Equal', key: '=', bubbles: true }));
  });
  const mentality = await page.evaluate(() => ({
    level: window.__pitchEleven.match.mentality[0],
    pill: document.getElementById('mentality-pill')?.textContent || '',
    hidden: document.getElementById('mentality-pill')?.classList.contains('hidden'),
    pips: document.querySelectorAll('#hud-home-ment i.on').length,
    jumbo: !!window.__pitchEleven.match.world.jumbotron?.visible,
  }));

  await placeFlankCarrier(page);
  await tap(page, 'KeyA');
  await steps(page, 4);
  await tap(page, 'KeyA');
  await steps(page, 18);
  const driven = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner || '',
    callout: window.__pitchEleven.match.callout || '',
    pill: document.getElementById('driven-cross-pill')?.textContent || '',
    hidden: document.getElementById('driven-cross-pill')?.classList.contains('hidden'),
    owner: !!window.__pitchEleven.match.ball.owner,
    peakHint: window.__pitchEleven.match.ball.y,
    vy: window.__pitchEleven.match.ball.vy,
  }));

  await placeFlankCarrier(page);
  await tap(page, 'KeyA');
  await steps(page, 3);
  await tap(page, 'KeyA');
  await steps(page, 3);
  await tap(page, 'KeyA');
  await steps(page, 4);
  const cutback = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner || '',
    callout: window.__pitchEleven.match.callout || '',
    pill: document.getElementById('cutback-pill')?.textContent || '',
    hidden: document.getElementById('cutback-pill')?.classList.contains('hidden'),
    owner: !!window.__pitchEleven.match.ball.owner,
    y: window.__pitchEleven.match.ball.y,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageLinesmanOffside();
    window.__pitchEleven.step(1 / 60, true);
  });
  await steps(page, 8);
  const offside = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    flag: (window.__pitchEleven.match.linesmen || []).some((ar) => (ar.flagT || 0) > 0),
    line: !!window.__pitchEleven.match.offsideLine?.visible,
    chyronHidden: document.getElementById('offside-chyron')?.classList.contains('hidden'),
    meta: document.getElementById('offside-chyron-meta')?.textContent || '',
    camY: window.__pitchEleven.match.camera.position.y,
  }));

  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  });
  const offsideSkip = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageTacticalCorner('near');
    window.__pitchEleven.step(1 / 60, true);
  });
  const corner = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    zone: window.__pitchEleven.match.cornerZone,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageBackheel();
    window.__pitchEleven.step(1 / 60, true);
  });
  const backheel = await page.evaluate(() => ({
    pill: document.getElementById('backheel-pill')?.textContent || '',
    hidden: document.getElementById('backheel-pill')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRabona();
    window.__pitchEleven.step(1 / 60, true);
  });
  const rabona = await page.evaluate(() => ({
    pill: document.getElementById('rabona-pill')?.textContent || '',
    hidden: document.getElementById('rabona-pill')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageSubstitution();
    window.__pitchEleven.step(1 / 60, true);
  });
  const sub = await page.evaluate(() => ({
    barHidden: document.getElementById('sub-bar')?.classList.contains('hidden'),
    out: document.getElementById('sub-out')?.textContent || '',
    inn: document.getElementById('sub-in')?.textContent || '',
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageBehindGoalReplay();
    window.__pitchEleven.step(1 / 60, true);
    window.__pitchEleven.match.updateCamera(1 / 30);
    window.__pitchEleven.match.syncMeshes(1 / 30);
  });
  const replay = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    cam: window.__pitchEleven.match.replayCam,
    slow: !!window.__pitchEleven.match.replaySlow,
    vcr: document.getElementById('replay-vcr')?.textContent || '',
    vcrHidden: document.getElementById('replay-vcr')?.classList.contains('hidden'),
    camY: window.__pitchEleven.match.camera.position.y,
    poseY: window.__pitchEleven.match.replayCamPose().ty,
    lookX: window.__pitchEleven.match.replayCamPose().lookX,
    lookY: window.__pitchEleven.match.replayCamPose().lookY,
    netOpacity: window.__pitchEleven.match.world.goals?.[0]?.userData?.netMat?.opacity ?? 1,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.stageHalfTime();
    window.__pitchEleven.step(1 / 60, true);
  });
  const half = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    title: document.getElementById('half-title')?.textContent || '',
  }));

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.stageFullTime();
    window.__pitchEleven.step(1 / 60, true);
  });
  const mom = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    banner: document.getElementById('full-motm')?.textContent || '',
    badge: document.querySelector('#full-ratings .mom-badge')?.textContent || '',
    motmRow: !!document.querySelector('#full-ratings .rating-row.motm'),
  }));

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, lineup, difficulty, mentality, driven, cutback, offside, offsideSkip, corner, backheel, rabona, sub, replay, half, mom, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V37' || title.corner !== 'V37' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V37') process.exitCode = 1;
  if (setup.count !== 5 || setup.selected !== 'regular' || setup.cols !== 5) process.exitCode = 1;
  if (!(setup.kickBottom <= 716) || !(setup.maxBottom <= 716)) process.exitCode = 1;
  if (!/A×2 DRIVEN/.test(setup.legend) || !/A×3 CUTBACK/.test(setup.legend)) process.exitCode = 1;
  if (lineup.phase !== 'lineup' || lineup.hidden || !/BRAZIL/.test(lineup.home) || !/ITALY/.test(lineup.away) || !lineup.homePitch || !/SKIP/.test(lineup.skip)) process.exitCode = 1;
  if (difficulty.key !== 'top' || difficulty.config !== 'top' || !(difficulty.profile?.oneTouch > 0.4)) process.exitCode = 1;
  if (mentality.level !== 4 || mentality.hidden || mentality.pill !== 'ALL-OUT ATTACK' || mentality.pips !== 5 || !mentality.jumbo) process.exitCode = 1;
  if (driven.hidden || driven.pill !== 'DRIVEN CROSS!' || driven.owner || !/DRIVEN CROSS/.test(driven.banner)) process.exitCode = 1;
  if (cutback.hidden || cutback.pill !== 'LOW CUTBACK!' || cutback.owner || !/LOW CUTBACK/.test(cutback.banner) || !(cutback.y <= 0.35)) process.exitCode = 1;
  if (offside.phase !== 'offside' || !offside.flag || !offside.line || offside.chyronHidden || !/0\.6m/.test(offside.meta)) process.exitCode = 1;
  if (offsideSkip.phase !== 'restart' || offsideSkip.message !== 'INDIRECT FREE KICK') process.exitCode = 1;
  if (corner.phase !== 'restart' || corner.message !== 'CORNER KICK' || corner.zone !== 'near') process.exitCode = 1;
  if (backheel.hidden || backheel.pill !== 'BACKHEEL!') process.exitCode = 1;
  if (rabona.hidden || rabona.pill !== 'RABONA!') process.exitCode = 1;
  if (sub.barHidden || !/OUT/.test(sub.out) || !/IN/.test(sub.inn)) process.exitCode = 1;
  if (replay.phase !== 'replay' || replay.cam !== 2 || !replay.slow || replay.vcrHidden || !/BEHIND GOAL/.test(replay.vcr)) process.exitCode = 1;
  if (!(replay.poseY >= 3.4 && replay.poseY <= 4.25) || !(replay.camY >= 3.3) || !(replay.netOpacity < 0.7)) process.exitCode = 1;
  if (!(Math.abs(replay.lookX) >= 47) || !(replay.lookY <= 1.05)) process.exitCode = 1;
  if (half.screen !== 'half' || half.title !== 'HALF TIME') process.exitCode = 1;
  if (mom.screen !== 'full' || !/MAN OF THE MATCH: #/.test(mom.banner) || mom.badge !== '★ MOM' || !mom.motmRow) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
