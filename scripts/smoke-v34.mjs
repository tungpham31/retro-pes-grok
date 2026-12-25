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
  }));

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'bra';
    window.__pitchEleven.state.awayId = 'ita';
    window.__pitchEleven.state.stadium = 'sansiro';
    window.__pitchEleven.state.timeOfDay = 'evening';
    window.__pitchEleven.state.weather = 'clear';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
  });
  await steps(page, 8);
  const intro = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    overlayHidden: document.getElementById('stadium-intro')?.classList.contains('hidden'),
    meta: document.getElementById('intro-meta')?.textContent || '',
    skip: document.querySelector('.intro-skip')?.textContent || '',
  }));
  await tap(page, 'KeyW');
  const introSkip = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    overlayHidden: document.getElementById('stadium-intro')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.match.stageShielding();
  });
  await steps(page, 8);
  const shielding = await page.evaluate(() => {
    const owner = window.__pitchEleven.match.ball.owner;
    const mesh = owner?.mesh;
    const bones = mesh?.userData?.bones;
    owner.mesh.updateMatrixWorld(true);
    const palmL = bones?.palmL?.getWorldPosition(owner.mesh.position.clone());
    const palmR = bones?.palmR?.getWorldPosition(owner.mesh.position.clone());
    const head = bones?.head?.getWorldPosition(owner.mesh.position.clone());
    const fx = Math.cos(owner.facing);
    const fz = Math.sin(owner.facing);
    const measure = (palm) => {
      if (!palm) return { fwd: -9, lat: 0, y: 99 };
      const dx = palm.x - owner.x;
      const dz = palm.z - owner.z;
      return {
        fwd: dx * fx + dz * fz,
        lat: Math.abs(-dx * fz + dz * fx),
        y: palm.y,
      };
    };
    const left = measure(palmL);
    const right = measure(palmR);
    return {
      shield: !!window.__pitchEleven.match.shielding,
      ownerShield: !!owner?.shield,
      pill: document.getElementById('shield-pill')?.textContent || '',
      hidden: document.getElementById('shield-pill')?.classList.contains('hidden'),
      elbowL: bones?.lowerArmL?.rotation?.x ?? 0,
      elbowR: bones?.lowerArmR?.rotation?.x ?? 0,
      palmLY: left.y,
      headY: head?.y ?? 0,
      palmFwdL: left.fwd,
      palmFwdR: right.fwd,
      palmLatL: left.lat,
      palmLatR: right.lat,
    };
  });
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
  });

  const adsBefore = await page.evaluate(() => {
    const board = window.__pitchEleven.match.world.ads?.children?.[0];
    return {
      index: board?.userData?.adIndex ?? -1,
      rot: board?.rotation?.y ?? 0,
      rotX: board?.rotation?.x ?? 0,
    };
  });
  await page.evaluate(() => {
    window.__pitchEleven.match.time = 11.78;
    window.__pitchEleven.match.syncMeshes(1 / 60);
  });
  const adsAfter = await page.evaluate(() => {
    const board = window.__pitchEleven.match.world.ads?.children?.[0];
    return {
      index: board?.userData?.adIndex ?? -1,
      rot: board?.rotation?.y ?? 0,
      rotX: board?.rotation?.x ?? 0,
      spin: board?.userData?.adSpin ?? 0,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    const marker = window.__pitchEleven.match.players.find((pl) => pl.team === 1 && pl.role === 'def');
    p.x = 4.2;
    p.z = -0.6;
    p.facing = 0;
    window.__pitchEleven.match.giveBall(p);
    window.__pitchEleven.match.controlled = p.id;
    if (marker) {
      marker.x = p.x + 2.1;
      marker.z = p.z + 0.2;
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS', key: 's', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
  });
  const fake = await page.evaluate(() => {
    const owner = window.__pitchEleven.match.ball.owner;
    const marker = window.__pitchEleven.match.players.find((pl) => pl.team === 1 && pl.role === 'def');
    return {
      ownerTeam: owner?.team,
      fakeT: window.__pitchEleven.match.fakeShotT || 0,
      pillHidden: document.getElementById('fake-shot-pill')?.classList.contains('hidden'),
      pill: document.getElementById('fake-shot-pill')?.textContent || '',
      stumble: marker?.stumbleT || 0,
      recover: marker?.recoverT || 0,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageGkRush();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true }));
  });
  await steps(page, 10);
  const gkRush = await page.evaluate(() => ({
    hold: !!window.__pitchEleven.match.gkRushHold,
    pipHidden: document.getElementById('gk-rush-pip')?.classList.contains('hidden'),
    pip: document.getElementById('gk-rush-pip')?.textContent || '',
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', key: 'q', bubbles: true }));
  });
  await steps(page, 20);
  const gkRelease = await page.evaluate(() => ({
    hold: !!window.__pitchEleven.match.gkRushHold,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    p.x = 8;
    p.z = 0;
    p.facing = 0;
    window.__pitchEleven.match.giveBall(p);
    window.__pitchEleven.match.controlled = p.id;
    window.__pitchEleven.match.charging = true;
    window.__pitchEleven.match.charge = 0.44;
    window.__pitchEleven.match.oneTouch = [{ action: 'pass', t: 0.3 }, null];
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
  });
  const superCancel = await page.evaluate(() => ({
    charging: !!window.__pitchEleven.match.charging,
    charge: window.__pitchEleven.match.charge || 0,
    oneTouch: window.__pitchEleven.match.oneTouch?.[0] || null,
    pill: document.getElementById('super-cancel-pill')?.textContent || '',
    hidden: document.getElementById('super-cancel-pill')?.classList.contains('hidden'),
    t: window.__pitchEleven.match.superCancelT || 0,
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const dir = window.__pitchEleven.match.attackDir(0);
    const shooter = window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 9);
    shooter.x = window.__pitchEleven.match.oppGoalX(0) - dir * 13.5;
    shooter.z = 0.8;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    window.__pitchEleven.match.giveBall(shooter);
    window.__pitchEleven.match.controlled = shooter.id;
    const gk = window.__pitchEleven.match.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = window.__pitchEleven.match.ownGoalX(1) + window.__pitchEleven.match.attackDir(1) * 6.2;
      gk.z = 0.1;
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
  });
  const chip = await page.evaluate(() => ({
    owner: !!window.__pitchEleven.match.ball.owner,
    vy: window.__pitchEleven.match.ball.vy,
    y: window.__pitchEleven.match.ball.y,
    pill: document.getElementById('chip-shot-pill')?.textContent || '',
    hidden: document.getElementById('chip-shot-pill')?.classList.contains('hidden'),
    commentary: window.__pitchEleven.match.commentary || '',
    banner: window.__pitchEleven.match.banner || '',
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const dir = window.__pitchEleven.match.attackDir(0);
    const shooter = window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 9);
    shooter.x = window.__pitchEleven.match.oppGoalX(0) - dir * 16.2;
    shooter.z = 1.4;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    window.__pitchEleven.match.giveBall(shooter);
    window.__pitchEleven.match.controlled = shooter.id;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
  });
  const finesse = await page.evaluate(() => ({
    owner: !!window.__pitchEleven.match.ball.owner,
    curl: Math.abs(window.__pitchEleven.match.ball.curl || 0),
    pill: document.getElementById('finesse-pill')?.textContent || '',
    hidden: document.getElementById('finesse-pill')?.classList.contains('hidden'),
    commentary: window.__pitchEleven.match.commentary || '',
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    const carrier = window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 8)
      || window.__pitchEleven.match.userPlayer();
    const runner = window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 9);
    carrier.x = -6;
    carrier.z = 0;
    window.__pitchEleven.match.giveBall(carrier);
    window.__pitchEleven.match.controlled = carrier.id;
    if (runner) {
      runner.x = 38;
      runner.z = 18;
    }
    window.__pitchEleven.match.camera.position.set(carrier.x - 8, 8, 18);
    window.__pitchEleven.match.camera.lookAt(carrier.x, 1, carrier.z);
    window.__pitchEleven.step(1 / 60, true);
  });
  const radar = await page.evaluate(() => {
    const hud = window.__pitchEleven.match.hud();
    return {
      runner: hud.runnerHint,
      arrowHidden: document.getElementById('runner-arrow')?.classList.contains('hidden'),
      arrowText: document.getElementById('runner-arrow')?.textContent || '',
      gks: hud.players.filter((p) => p.role === 'gk').length,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageCelebration('fist');
  });
  await steps(page, 8);
  const net = await page.evaluate(() => {
    const goal = window.__pitchEleven.match.world.goals[1];
    const back = goal?.userData?.net;
    const disp = back?.userData?.disp;
    let max = 0;
    if (disp) {
      for (let i = 0; i < disp.length; i++) max = Math.max(max, Math.abs(disp[i]));
    }
    return {
      phase: window.__pitchEleven.match.phase,
      maxDisp: max,
      score: window.__pitchEleven.match.score[0],
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageSecondMan();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
  });
  await steps(page, 12);
  const press = await page.evaluate(() => {
    const presser = window.__pitchEleven.match.secondPresser;
    return {
      active: !!presser,
      pill: document.getElementById('team-press-pill')?.textContent || '',
      hidden: document.getElementById('team-press-pill')?.classList.contains('hidden'),
      cue: !!presser?.mesh?.userData?.pressCue?.visible,
      stamina: presser?.stamina ?? 1,
    };
  });
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
    const tackler = window.__pitchEleven.match.players.find((p) => p.team === 0 && p.role === 'def');
    if (tackler) window.__pitchEleven.match.tackle(tackler, true);
  });
  await steps(page, 10);
  const divots = await page.evaluate(() => ({
    count: window.__pitchEleven.match.turf?.divotCount?.() || 0,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageKnuckleball();
  });
  await steps(page, 8);
  const knuckle = await page.evaluate(() => ({
    live: !!window.__pitchEleven.match.ball.knuckle,
    pill: document.getElementById('knuckle-pill')?.textContent || '',
    hidden: document.getElementById('knuckle-pill')?.classList.contains('hidden'),
    commentary: window.__pitchEleven.match.commentary || '',
    y: window.__pitchEleven.match.ball.y,
    trail: !!window.__pitchEleven.match.knuckleTrail?.visible,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageStoppage(2);
  });
  await steps(page, 6);
  const stoppage = await page.evaluate(() => ({
    added: window.__pitchEleven.match.stoppage?.added || 0,
    badge: document.getElementById('hud-stoppage')?.textContent || '',
    hidden: document.getElementById('hud-stoppage')?.classList.contains('hidden'),
    official: !!window.__pitchEleven.match.fourthOfficial?.visible,
    clock: document.getElementById('hud-clock')?.textContent || '',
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
    cls: document.getElementById('hud-home-ment')?.className || '',
    jumbo: !!window.__pitchEleven.match.world.jumbotron?.visible,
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
    label: window.__pitchEleven.match.cornerZoneLabel(),
    ring: !!window.__pitchEleven.match.cornerRing?.visible,
    pill: document.getElementById('corner-zone-pill')?.textContent || '',
    hidden: document.getElementById('corner-zone-pill')?.classList.contains('hidden'),
  }));
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
    window.__pitchEleven.step(1 / 60, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
  });
  const cornerCycle = await page.evaluate(() => ({
    zone: window.__pitchEleven.match.cornerZone,
    label: window.__pitchEleven.match.cornerZoneLabel(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageFingertipSave();
  });
  await steps(page, 10);
  const fingertip = await page.evaluate(() => {
    const gk = window.__pitchEleven.match.players.find((p) => p.team === 1 && p.role === 'gk');
    return {
      tip: !!gk?.tipSave,
      dive: (gk?.diveT || 0) > 0,
      pill: document.getElementById('fingertip-pill')?.textContent || '',
      hidden: document.getElementById('fingertip-pill')?.classList.contains('hidden'),
      commentary: window.__pitchEleven.match.commentary || '',
      banner: window.__pitchEleven.match.banner || '',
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
    pill: document.getElementById('wall-jump-pill')?.textContent || '',
    hidden: document.getElementById('wall-jump-pill')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageFullTime();
    window.__pitchEleven.step(1 / 60, true);
  });
  const full = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    highlights: document.getElementById('full-goal-replays')?.textContent || '',
    highlightsDisabled: !!document.getElementById('full-goal-replays')?.disabled,
    rematch: [...document.querySelectorAll('#screen-full [data-action="rematch"]')].map((el) => el.textContent)[0] || '',
    swap: document.getElementById('full-swap-sides')?.textContent || '',
    shotMap: !!document.getElementById('full-shot-map'),
    ratings: document.getElementById('full-ratings')?.textContent || '',
  }));

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, intro, introSkip, shielding, adsBefore, adsAfter, fake, gkRush, gkRelease,
    superCancel, chip, finesse, radar, net, press, divots, knuckle, stoppage, full,
    mentality, corner, cornerCycle, fingertip, wall,
    apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V34' || title.corner !== 'V34' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V34') process.exitCode = 1;
  if (intro.phase !== 'lineup' || intro.overlayHidden || !/SAN SIRO/.test(intro.meta) || !/EVENING/.test(intro.meta) || !/CLEAR/.test(intro.meta) || !/PRESS ANY KEY TO SKIP/.test(intro.skip)) process.exitCode = 1;
  if (introSkip.phase === 'lineup' || !introSkip.overlayHidden) process.exitCode = 1;
  if (!shielding.shield || !shielding.ownerShield || shielding.hidden || shielding.pill !== 'SHIELD') process.exitCode = 1;
  if (!(shielding.palmLY < shielding.headY - 0.02 && shielding.palmLY > 1.18)) process.exitCode = 1;
  if (!(shielding.elbowL < -0.8 && shielding.elbowR < -0.8)) process.exitCode = 1;
  if (!(shielding.palmLatL > 0.28 && shielding.palmLatR > 0.18)) process.exitCode = 1;
  if (!(Math.max(shielding.palmFwdL, shielding.palmFwdR) > -0.05)) process.exitCode = 1;
  if (!(Math.abs(adsAfter.rot - adsBefore.rot) < 0.02) || !(Math.abs(adsAfter.rotX) < 0.02)) process.exitCode = 1;
  if (!(adsAfter.spin === 1 || adsAfter.index !== adsBefore.index)) process.exitCode = 1;
  if (fake.ownerTeam !== 0 || !(fake.fakeT > 0) || fake.pillHidden || fake.pill !== 'FAKE SHOT' || !(fake.stumble > 0 || fake.recover > 0)) process.exitCode = 1;
  if (!gkRush.hold || gkRush.pipHidden || gkRush.pip !== 'GK RUSH') process.exitCode = 1;
  if (gkRelease.hold) process.exitCode = 1;
  if (superCancel.charging || superCancel.oneTouch || superCancel.hidden || superCancel.pill !== 'SUPER CANCEL' || !(superCancel.t > 0)) process.exitCode = 1;
  if (chip.owner || !(chip.vy > 5.5) || chip.hidden || chip.pill !== 'CHIP SHOT!' || !/chip/i.test(`${chip.commentary} ${chip.banner}`)) process.exitCode = 1;
  if (finesse.owner || !(finesse.curl > 4) || finesse.hidden || finesse.pill !== 'FINESSE!' || !/finesse|curl/i.test(finesse.commentary)) process.exitCode = 1;
  if (!radar.runner || radar.arrowHidden || radar.gks < 2) process.exitCode = 1;
  if (net.phase !== 'goal' || !(net.maxDisp > 0.04) || !(net.score >= 1)) process.exitCode = 1;
  if (!press.active || press.hidden || press.pill !== 'TEAM PRESS' || !press.cue) process.exitCode = 1;
  if (!(divots.count >= 1)) process.exitCode = 1;
  if (!knuckle.live || knuckle.hidden || knuckle.pill !== 'KNUCKLEBALL!' || !/knuckle/i.test(knuckle.commentary) || !knuckle.trail) process.exitCode = 1;
  if (stoppage.added !== 2 || stoppage.hidden || stoppage.badge !== '+2' || !stoppage.official || stoppage.clock !== '45:00') process.exitCode = 1;
  if (full.screen !== 'full' || full.highlights !== 'WATCH HIGHLIGHTS' || full.highlightsDisabled || full.rematch !== 'REMATCH' || full.swap !== 'SWAP SIDES' || !full.shotMap) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
  if (mentality.level !== 4 || mentality.hidden || mentality.pill !== 'ALL-OUT ATTACK' || mentality.pips !== 5 || !/m4/.test(mentality.cls) || !mentality.jumbo) process.exitCode = 1;
  if (corner.phase !== 'restart' || corner.message !== 'CORNER KICK' || corner.zone !== 'near' || corner.label !== 'NEAR POST' || !corner.ring || corner.hidden || corner.pill !== 'NEAR POST') process.exitCode = 1;
  if (cornerCycle.zone !== 'far' || cornerCycle.label !== 'FAR POST') process.exitCode = 1;
  if (!fingertip.tip || fingertip.hidden || fingertip.pill !== 'FINGERTIP SAVE!' || !/fingertip/i.test(`${fingertip.commentary} ${fingertip.banner}`)) process.exitCode = 1;
  if (!wall.jump || wall.count < 3 || wall.hidden || wall.pill !== 'WALL JUMP') process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
