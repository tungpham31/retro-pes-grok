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
    return {
      count: buttons.length,
      selected: buttons.find((btn) => btn.selected)?.id || '',
      labels: buttons.map((btn) => btn.label),
      stored: localStorage.getItem('ubunbun-difficulty'),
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
  await steps(page, 8);
  await tap(page, 'KeyW');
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

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageTacticalCorner('near');
    window.__pitchEleven.match.showCommentary('Corner delivered into a packed six-yard box.', 2.4);
    window.__pitchEleven.step(1 / 60, true);
  });
  const corner = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    zone: window.__pitchEleven.match.cornerZone,
    flag: (window.__pitchEleven.match.linesmen || []).some((ar) => (ar.flagT || 0) > 0),
  }));

  const hudGap = await page.evaluate(() => {
    const commentary = document.getElementById('commentary');
    const hint = document.getElementById('setpiece-hud');
    const c = commentary?.getBoundingClientRect();
    const h = hint?.getBoundingClientRect();
    return {
      raised: document.getElementById('hud')?.classList.contains('hint-raised'),
      commentaryHidden: commentary?.classList.contains('hidden'),
      hintHidden: hint?.classList.contains('hidden'),
      gap: c && h ? h.top - c.bottom : -999,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageFingertipSave();
  });
  await steps(page, 8);
  const fingertip = await page.evaluate(() => {
    const gk = window.__pitchEleven.match.players.find((p) => p.team === 1 && p.role === 'gk');
    return {
      tip: !!gk?.tipSave,
      pill: document.getElementById('fingertip-pill')?.textContent || '',
      hidden: document.getElementById('fingertip-pill')?.classList.contains('hidden'),
      banner: window.__pitchEleven.match.banner || '',
      callout: window.__pitchEleven.match.callout || '',
      bannerDom: document.getElementById('banner')?.textContent || '',
      calloutDom: document.getElementById('callout')?.textContent || '',
      calloutHidden: document.getElementById('callout')?.classList.contains('hidden'),
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageWallJump();
    window.__pitchEleven.step(1 / 60, true);
  });
  const wall = await page.evaluate(() => ({
    jump: (window.__pitchEleven.match.wallJumpT || 0) > 0,
    count: (window.__pitchEleven.match.wallPlayers || []).length,
    foam: !!window.__pitchEleven.match.fkFoam?.visible,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRoulette();
    window.__pitchEleven.step(1 / 60, true);
  });
  const roulette = await page.evaluate(() => ({
    t: window.__pitchEleven.match.rouletteT || 0,
    pill: document.getElementById('roulette-pill')?.textContent || '',
    hidden: document.getElementById('roulette-pill')?.classList.contains('hidden'),
    callout: window.__pitchEleven.match.callout || '',
    night: window.__pitchEleven.match.timeOfDay,
    beam: window.__pitchEleven.match.world.floods?.[0]?.userData?.beam?.material?.opacity || 0,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    p.x = 2;
    p.z = 18;
    p.facing = 0;
    p.sprinting = true;
    window.__pitchEleven.match.giveBall(p);
    window.__pitchEleven.match.controlled = p.id;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  });
  const knock = await page.evaluate(() => {
    const owner = window.__pitchEleven.match.ball.owner;
    const carrier = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    return {
      owner: !!owner,
      dist: Math.hypot((window.__pitchEleven.match.ball.x - (carrier?.x || 0)), (window.__pitchEleven.match.ball.z - (carrier?.z || 0))),
      burst: carrier?.knockBurstT || 0,
      pill: document.getElementById('knockon-pill')?.textContent || '',
      hidden: document.getElementById('knockon-pill')?.classList.contains('hidden'),
    };
  });
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }));
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.rouletteT = 0;
    window.__pitchEleven.match.roulettePlayer = null;
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    p.x = 1.2;
    p.z = -0.4;
    p.facing = 0;
    window.__pitchEleven.match.giveBall(p);
    window.__pitchEleven.match.controlled = p.id;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  });
  const combo = await page.evaluate(() => ({
    t: window.__pitchEleven.match.rouletteT || 0,
    pillHidden: document.getElementById('roulette-pill')?.classList.contains('hidden'),
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageLinesmanFoam();
    window.__pitchEleven.match.showCommentary('The referee marks ten yards with vanishing foam.', 2.2);
    window.__pitchEleven.step(1 / 60, true);
  });
  const foam = await page.evaluate(() => ({
    visible: !!window.__pitchEleven.match.fkFoam?.visible,
    wall: !!window.__pitchEleven.match.fkFoam?.userData?.wall,
    arc: !!window.__pitchEleven.match.fkFoam?.userData?.arc,
    linesmen: (window.__pitchEleven.match.linesmen || []).length,
    flag: (window.__pitchEleven.match.linesmen || []).some((ar) => (ar.flagT || 0) > 0 || ar.flagHold),
    farZ: window.__pitchEleven.match.linesmen?.[0]?.z || 0,
  }));
  const fkGap = await page.evaluate(() => {
    const commentary = document.getElementById('commentary');
    const hint = document.getElementById('setpiece-hud');
    const c = commentary?.getBoundingClientRect();
    const h = hint?.getBoundingClientRect();
    return {
      raised: document.getElementById('hud')?.classList.contains('hint-raised'),
      gap: c && h ? h.top - c.bottom : -999,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageLinesmanOffside();
    window.__pitchEleven.step(1 / 60, true);
  });
  const offside = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    flag: (window.__pitchEleven.match.linesmen || []).some((ar) => (ar.flagT || 0) > 0),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageBackheel();
    window.__pitchEleven.step(1 / 60, true);
  });
  const backheel = await page.evaluate(() => ({
    pill: document.getElementById('backheel-pill')?.textContent || '',
    hidden: document.getElementById('backheel-pill')?.classList.contains('hidden'),
    callout: window.__pitchEleven.match.callout || '',
    owner: !!window.__pitchEleven.match.ball.owner,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageRabona();
    window.__pitchEleven.step(1 / 60, true);
  });
  const rabona = await page.evaluate(() => ({
    pill: document.getElementById('rabona-pill')?.textContent || '',
    hidden: document.getElementById('rabona-pill')?.classList.contains('hidden'),
    callout: window.__pitchEleven.match.callout || '',
    tec: window.__pitchEleven.match.teamStats(window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 9)).tec,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageSubstitution();
    window.__pitchEleven.step(1 / 60, true);
  });
  const sub = await page.evaluate(() => {
    const runner = window.__pitchEleven.match.players.find((p) => p.team === 0 && (p.subRunT || 0) > 0);
    return {
      graphic: window.__pitchEleven.match.subGraphic,
      barHidden: document.getElementById('sub-bar')?.classList.contains('hidden'),
      out: document.getElementById('sub-out')?.textContent || '',
      inn: document.getElementById('sub-in')?.textContent || '',
      stamina: runner?.stamina ?? 0,
    fresh: (runner?.stamina ?? 0) > 0.98,
      runT: runner?.subRunT || 0,
      z: runner?.z || 0,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageBehindGoalReplay();
    window.__pitchEleven.step(1 / 60, true);
  });
  const replay = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    cam: window.__pitchEleven.match.replayCam,
    slow: !!window.__pitchEleven.match.replaySlow,
    vcr: document.getElementById('replay-vcr')?.textContent || '',
    vcrHidden: document.getElementById('replay-vcr')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.show('match');
    window.__pitchEleven.match.stageHalfTime();
    window.__pitchEleven.step(1 / 60, true);
  });
  const half = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    title: document.getElementById('half-title')?.textContent || '',
    kickoff: document.getElementById('half-continue')?.textContent || '',
    subs: [...document.querySelectorAll('#screen-half [data-action="subs"]')].map((el) => el.textContent)[0] || '',
    formation: [...document.querySelectorAll('#screen-half [data-action="half-formation"]')].map((el) => el.textContent)[0] || '',
    stamina: document.getElementById('half-stamina')?.textContent || '',
    stats: document.getElementById('half-stats')?.textContent || '',
  }));

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, difficulty, mentality, corner, hudGap, fingertip, wall, roulette, knock, combo, foam, fkGap, offside, backheel, rabona, sub, replay, half, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V36' || title.corner !== 'V36' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V36') process.exitCode = 1;
  if (setup.count !== 5 || setup.selected !== 'regular' || !setup.labels.some((label) => /TOP PLAYER/.test(label)) || !setup.labels.some((label) => /BEGINNER/.test(label))) process.exitCode = 1;
  if (difficulty.key !== 'top' || difficulty.config !== 'top' || !(difficulty.profile?.oneTouch > 0.4)) process.exitCode = 1;
  if (mentality.level !== 4 || mentality.hidden || mentality.pill !== 'ALL-OUT ATTACK' || mentality.pips !== 5 || !mentality.jumbo) process.exitCode = 1;
  if (corner.phase !== 'restart' || corner.message !== 'CORNER KICK' || corner.zone !== 'near' || !corner.flag) process.exitCode = 1;
  if (!hudGap.raised || hudGap.commentaryHidden || hudGap.hintHidden || !(hudGap.gap >= 8)) process.exitCode = 1;
  if (!fingertip.tip || fingertip.hidden || fingertip.pill !== 'FINGERTIP SAVE!' || fingertip.banner !== 'FINGERTIP SAVE!') process.exitCode = 1;
  if (!fingertip.callout || fingertip.callout === fingertip.banner || fingertip.calloutDom === fingertip.bannerDom) process.exitCode = 1;
  if (!wall.foam || wall.count < 3) process.exitCode = 1;
  if (!(roulette.t > 0) || roulette.hidden || roulette.pill !== 'ROULETTE!' || roulette.callout !== 'ROULETTE!' || roulette.night !== 'night' || !(roulette.beam > 0.05)) process.exitCode = 1;
  if (knock.owner || !(knock.dist > 2.2) || !(knock.burst > 0.4) || knock.hidden || knock.pill !== 'KNOCK-ON!') process.exitCode = 1;
  if (!(combo.t > 0) || combo.pillHidden) process.exitCode = 1;
  if (!foam.visible || !foam.wall || !foam.arc || foam.linesmen !== 2 || !foam.flag || !(foam.farZ < -30)) process.exitCode = 1;
  if (!fkGap.raised || !(fkGap.gap >= 8)) process.exitCode = 1;
  if (offside.phase !== 'offside' || !offside.flag) process.exitCode = 1;
  if (backheel.hidden || backheel.pill !== 'BACKHEEL!' || backheel.callout !== 'BACKHEEL!' || backheel.owner) process.exitCode = 1;
  if (rabona.hidden || rabona.pill !== 'RABONA!' || rabona.callout !== 'RABONA!' || !(rabona.tec >= 8)) process.exitCode = 1;
  if (sub.barHidden || !/OUT/.test(sub.out) || !/IN/.test(sub.inn) || !(sub.stamina > 0.99) || !(sub.runT > 0) || !(sub.z < -30)) process.exitCode = 1;
  if (replay.phase !== 'replay' || replay.cam !== 2 || !replay.slow || replay.vcrHidden || !/BEHIND GOAL/.test(replay.vcr) || !/0\.35x/.test(replay.vcr)) process.exitCode = 1;
  if (half.screen !== 'half' || half.title !== 'HALF TIME' || half.kickoff !== '▶ 2ND HALF KICKOFF' || half.subs !== 'SUBSTITUTIONS' || half.formation !== 'FORMATION' || !/STAMINA/.test(half.stamina) || !/POSSESSION/.test(half.stats)) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
