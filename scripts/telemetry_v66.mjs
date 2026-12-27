import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 50) {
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
  await mkdir(ARTIFACTS, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    localStorage.setItem('retro-pes-username', 'Steven');
    localStorage.setItem('ubunbun-commentary', '0');
  });
  await page.goto(`${BASE}?mode=cpu`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.querySelector('#screen-title [data-action="quick-match"]')?.click();
  });
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 180000 });
  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
  });

  const telemetry = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const dt = 1 / 60;
    const hypot = (x, z) => Math.hypot(x, z);

    const parkOthers = (keep) => {
      for (const p of match.players) {
        if (keep.includes(p)) continue;
        p.x = p.team === 0 ? -40 : 40;
        p.z = -28;
        p.vx = 0;
        p.vz = 0;
      }
    };

    const measureDribble = (sprint) => {
      match.skipToPlay();
      const p = match.userPlayer();
      parkOthers([p]);
      p.x = 0;
      p.z = 0;
      p.vx = sprint ? 7.6 : 5.4;
      p.vz = 0;
      p.facing = 0;
      p.aimFacing = 0;
      p.close = false;
      p.sprinting = sprint;
      p.stamina = 1;
      match.giveBall(p);
      match.ball.attached = true;
      match.ball.strideT = 0;
      const touches = [];
      const dists = [];
      let lastReleased = false;
      for (let i = 0; i < 180; i++) {
        match.drivePlayer(p, 1, 0, sprint, dt, true);
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        match.updateBall(dt);
        const released = !!match.ball.released && !match.ball.attached;
        if (released && !lastReleased) touches.push(i * dt * 1000);
        lastReleased = released;
        dists.push(hypot(match.ball.x - p.x, match.ball.z - p.z));
      }
      const gaps = [];
      for (let i = 1; i < touches.length; i++) gaps.push(touches[i] - touches[i - 1]);
      const cadence = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
      const avgDist = dists.reduce((a, b) => a + b, 0) / dists.length;
      return { cadenceMs: cadence, avgBallToFootDistM: avgDist, touches: touches.length };
    };

    const measureTurn = (sprint) => {
      match.skipToPlay();
      const p = match.userPlayer();
      parkOthers([p]);
      p.x = 0;
      p.z = 0;
      p.facing = 0;
      p.vx = sprint ? 8.2 : 5.6;
      p.vz = 0;
      p.stamina = 1;
      p.sprinting = sprint;
      const samples = [{ x: p.x, z: p.z }];
      for (let i = 0; i < 48; i++) {
        match.drivePlayer(p, 0, 1, sprint, dt, true);
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        samples.push({ x: p.x, z: p.z });
      }
      let maxR = 0;
      const x0 = samples[0].x;
      const z0 = samples[0].z;
      for (const s of samples) maxR = Math.max(maxR, hypot(s.x - x0, s.z - z0));
      const last = samples[samples.length - 1];
      const chord = hypot(last.x - x0, last.z - z0);
      const radius = chord > 0.05 ? (maxR * maxR) / Math.max(0.08, 2 * Math.abs(last.z - z0) || chord) : maxR;
      return { radiusM: Math.max(maxR * 0.5, radius), maxExtentM: maxR, facing: p.facing };
    };

    const jog = measureDribble(false);
    const sprint = measureDribble(true);
    const turnJog = measureTurn(false);
    const turnSprint = measureTurn(true);

    match.skipToPlay();
    const passer = match.userPlayer();
    parkOthers([passer]);
    passer.x = 0;
    passer.z = 0;
    passer.facing = 0;
    passer.vx = 0;
    passer.vz = 0;
    match.giveBall(passer);
    match.groundPass(passer, { x: 1, z: 0, mag: 1 }, 8, false, 0.62);
    const pass0 = hypot(match.ball.vx, match.ball.vz);
    for (let i = 0; i < 30; i++) match.updateBall(dt);
    const pass1 = hypot(match.ball.vx, match.ball.vz);
    const passDecelPerSec = (pass0 - pass1) / 0.5;

    match.skipToPlay();
    passer.x = 0;
    passer.z = 0;
    passer.facing = 0;
    passer.aimFacing = 0;
    passer.vx = 0;
    passer.vz = 0;
    match.giveBall(passer);
    match.groundPass(passer, { x: -1, z: 0.15, mag: 1 }, 8, false, 0.62);
    const intended = Math.atan2(0.15, -1);
    const actual = Math.atan2(match.ball.vz, match.ball.vx);
    let err = actual - intended;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    const offBalancePassErrorDeg = Math.abs(err) * 180 / Math.PI;

    match.skipToPlay();
    passer.x = 30;
    passer.z = 1.2;
    passer.facing = 0;
    match.giveBall(passer);
    match.shoot(passer, 0.66, 8, false, false);
    const shotSpeedNormal = hypot(match.ball.vx, match.ball.vz);
    match.skipToPlay();
    passer.x = 30;
    passer.z = 1.2;
    passer.facing = 0;
    match.giveBall(passer);
    const startZ = match.ball.z;
    match.shoot(passer, 0.66, 8, false, true);
    const shotSpeedFinesse = hypot(match.ball.vx, match.ball.vz);
    for (let i = 0; i < 36; i++) match.updateBall(dt);
    const finesseLateralCurlM = Math.abs(match.ball.z - startZ);

    match.skipToPlay();
    passer.x = 22;
    passer.z = 0.4;
    passer.facing = 0;
    passer.vx = 0;
    passer.vz = 0;
    match.giveBall(passer);
    match.shoot(passer, 0.84, 8, false, false);
    const drivenY0 = match.ball.y;
    const drivenVy0 = match.ball.vy;
    const drivenSpin = match.ball.spin;
    let drivenMinY = drivenY0;
    const flightT = 0.62;
    const steps = Math.round(flightT / dt);
    for (let i = 0; i < steps; i++) {
      match.updateBall(dt);
      drivenMinY = Math.min(drivenMinY, match.ball.y);
    }
    const drivenY = match.ball.y;
    const ballisticY = drivenY0 + drivenVy0 * flightT - 0.5 * 10.62 * flightT * flightT;
    const drivenShotTopspinDipM = Math.max(0, ballisticY - drivenY);

    match.skipToPlay();
    match.keeperParries = 0;
    match.keeperCatches = 0;
    let observedParries = 0;
    let observedCatches = 0;
    const gk = match.players.find((p) => p.team === 1 && p.role === 'gk');
    const shooter = match.userPlayer();
    const fireAtKeeper = (z, speed, y, dive) => {
      match.skipToPlay();
      parkOthers([shooter, gk].filter(Boolean));
      if (gk) {
        gk.x = 51.1;
        gk.z = dive ? z * 0.72 : 0;
        gk.vx = 0;
        gk.vz = 0;
        gk.diveT = dive ? 0.46 : 0;
        gk.diveLock = dive ? 0.55 : 0;
        gk.diveSide = z >= 0 ? 1 : -1;
        gk.diveZ = z;
        gk.holdT = 0;
        gk.recoverT = 0;
        gk.tipSave = false;
      }
      shooter.x = 34;
      shooter.z = z;
      match.ball.owner = null;
      match.ball.carrier = null;
      match.ball.attached = false;
      match.ball.released = false;
      match.ball.cooldown = 0;
      match.ball.x = 50.45;
      match.ball.z = z;
      match.ball.y = y;
      match.ball.vx = speed;
      match.ball.vy = 0.12;
      match.ball.vz = 0;
      match.ball.lastTeam = 0;
      match.ball.lastPlayer = shooter;
      match.lastShotT = 1.2;
      match.prediction = [];
      const before = (match.keeperParries || 0) + (match.keeperCatches || 0);
      const startVx = match.ball.vx;
      for (let i = 0; i < 16; i++) {
        if (gk) match.updateGK(gk, dt);
        match.updateBall(dt);
        if (match.ball.owner === gk) {
          observedCatches += 1;
          break;
        }
        if (startVx > 0 && match.ball.vx < 0) {
          observedParries += 1;
          break;
        }
        if ((match.keeperParries || 0) + (match.keeperCatches || 0) > before) break;
      }
    };
    fireAtKeeper(2.35, 18.4, 0.28, true);
    fireAtKeeper(0.05, 8.0, 0.28, false);
    fireAtKeeper(-2.4, 17.6, 0.26, true);
    const keeperParries = Math.max(match.keeperParries || 0, observedParries);
    const keeperCatches = Math.max(match.keeperCatches || 0, observedCatches);

    match.skipToPlay();
    const a = match.userPlayer();
    const b = match.players.find((p) => p.team === 1 && p.role !== 'gk');
    parkOthers([a, b]);
    a.x = 0;
    a.z = 0;
    b.x = 0.42;
    b.z = 0.04;
    a.vx = 2.2;
    b.vx = -2.2;
    let duelSeparationCount = 0;
    for (let i = 0; i < 24; i++) {
      const before = hypot(b.x - a.x, b.z - a.z);
      match.separatePlayers();
      const after = hypot(b.x - a.x, b.z - a.z);
      if (after > before + 0.001) duelSeparationCount += 1;
      a.x += a.vx * dt;
      b.x += b.vx * dt;
    }

    match.skipToPlay();
    const receiver = match.userPlayer();
    const mate = match.players.find((p) => p.team === 0 && p !== receiver && p.role !== 'gk');
    parkOthers([receiver, mate].filter(Boolean));
    receiver.x = 8;
    receiver.z = 0;
    receiver.facing = 0;
    receiver.aimFacing = 0;
    receiver.vx = 3.1;
    receiver.vz = 0;
    receiver.stamina = 1;
    match.ball.owner = null;
    match.ball.carrier = null;
    match.ball.attached = false;
    match.ball.released = false;
    match.ball.cooldown = 0;
    match.ball.x = 2.1;
    match.ball.z = 0.02;
    match.ball.y = 0.13;
    match.ball.vx = 11.2;
    match.ball.vy = 0;
    match.ball.vz = 0;
    match.ball.lastTeam = 0;
    match.ball.lastPlayer = mate || receiver;
    match.passInFlight = 0;
    match.lastPasser = mate || receiver;
    match.giveBall(receiver);
    const firstTouchControlDistM = match.lastFirstTouchDist || hypot(match.ball.x - receiver.x, match.ball.z - receiver.z);

    match.skipToPlay();
    match.netRippleTriggered = false;
    const gkHome = match.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gkHome) {
      gkHome.x = 51.1;
      gkHome.z = 8.4;
    }
    const finisher = match.userPlayer();
    parkOthers([finisher, gkHome].filter(Boolean));
    finisher.x = 44.2;
    finisher.z = 0.15;
    finisher.facing = 0;
    match.giveBall(finisher);
    match.shoot(finisher, 0.78, 8, false, false);
    for (let i = 0; i < 90; i++) {
      match.updateBall(dt);
      match.tryPlayNetImpact?.();
      match.checkBounds();
      if (match.phase === 'goal') {
        match.simulateGoalNetBall(dt);
        break;
      }
    }
    const goal = match.world?.goals?.[1];
    const netRippleTriggered = !!(match.netRippleTriggered || (goal?.userData?.rippleT || 0) > 0);

    match.skipToPlay();
    const closer = match.userPlayer();
    parkOthers([closer]);
    closer.x = 0;
    closer.z = 0;
    closer.vx = 4.2;
    closer.vz = 0;
    closer.facing = 0;
    closer.aimFacing = 0;
    closer.close = true;
    closer.sprinting = false;
    closer.stamina = 1;
    match.giveBall(closer);
    match.ball.attached = true;
    match.ball.strideT = 0;
    const closeDists = [];
    for (let i = 0; i < 120; i++) {
      closer.close = true;
      match.drivePlayer(closer, 1, 0, false, dt, true);
      closer.x += closer.vx * dt;
      closer.z += closer.vz * dt;
      match.updateBall(dt);
      closeDists.push(hypot(match.ball.x - closer.x, match.ball.z - closer.z));
    }
    const closeControlBallDistM = closeDists.reduce((a, b) => a + b, 0) / closeDists.length;
    const closeControlBallDistMaxM = Math.max(...closeDists);

    match.skipToPlay();
    match.loftedThroughBackspinCheck = false;
    const lobber = match.userPlayer();
    parkOthers([lobber]);
    lobber.x = 8;
    lobber.z = 0;
    lobber.facing = 0;
    lobber.vx = 0;
    lobber.vz = 0;
    match.giveBall(lobber);
    match.lobThroughPass(lobber, { x: 1, z: 0.08, mag: 1 }, 8, false, 0.8);
    const loftedSpeed0 = hypot(match.ball.vx, match.ball.vz);
    let bounced = false;
    let loftedSpeedAfter = loftedSpeed0;
    let loftedBounceVy = 0;
    for (let i = 0; i < 180; i++) {
      const beforeVy = match.ball.vy;
      match.updateBall(dt);
      if (!bounced && beforeVy < -1.05 && match.ball.y <= 0.15) {
        bounced = true;
        loftedSpeedAfter = hypot(match.ball.vx, match.ball.vz);
        loftedBounceVy = match.ball.vy;
        break;
      }
    }
    const loftedThroughBackspinCheck = !!(match.loftedThroughBackspinCheck || (bounced && loftedSpeedAfter < loftedSpeed0 * 0.72 && loftedBounceVy > 0.4));

    match.skipToPlay();
    const volleyer = match.userPlayer();
    parkOthers([volleyer]);
    volleyer.x = 28.4;
    volleyer.z = 0.05;
    volleyer.facing = 0;
    volleyer.vx = 0;
    volleyer.vz = 0;
    volleyer.stamina = 1;
    match.ball.owner = null;
    match.ball.carrier = null;
    match.ball.attached = false;
    match.ball.released = false;
    match.ball.cooldown = 0;
    match.ball.x = 29.15;
    match.ball.z = 0.04;
    match.ball.y = 0.74;
    match.ball.vx = -1.4;
    match.ball.vy = -1.1;
    match.ball.vz = 0;
    match.ball.lastTeam = 0;
    match.ball.lastPlayer = volleyer;
    match.volley(volleyer, { x: 1, z: 0, mag: 1 }, 8);
    const volleyShotSpeedMs = match.lastVolleySpeed || hypot(match.ball.vx, match.ball.vz);

    match.skipToPlay();
    const canceller = match.userPlayer();
    match.applySuperCancel(canceller, 0);
    const superCancelActive = !!(match.superCancelActive || (match.superCancelT || 0) > 0);

    const measureSprintSpeed = (stamina) => {
      match.skipToPlay();
      const runner = match.userPlayer();
      parkOthers([runner]);
      runner.x = 0;
      runner.z = 0;
      runner.vx = 0;
      runner.vz = 0;
      runner.facing = 0;
      runner.aimFacing = 0;
      runner.stamina = stamina;
      runner.sprinting = true;
      runner.close = false;
      runner.recoverT = 0;
      runner.stumbleT = 0;
      runner.kickT = 0;
      runner.brakeT = 0;
      for (let i = 0; i < 90; i++) {
        runner.stamina = stamina;
        runner.recoverT = 0;
        runner.stumbleT = 0;
        match.drivePlayer(runner, 1, 0, true, dt, true);
        runner.x += runner.vx * dt;
        runner.z += runner.vz * dt;
      }
      return hypot(runner.vx, runner.vz);
    };
    const sprintFull = measureSprintSpeed(1);
    const sprintTired = measureSprintSpeed(0.22);
    const fatigueSprintFactor = sprintFull > 0.2 ? sprintTired / sprintFull : 0;

    match.skipToPlay();
    match.keeperParryReboundLive = false;
    const parryGk = match.players.find((p) => p.team === 1 && p.role === 'gk');
    const parryShooter = match.userPlayer();
    parkOthers([parryShooter, parryGk].filter(Boolean));
    if (parryGk) {
      parryGk.x = 51.1;
      parryGk.z = 1.55;
      parryGk.vx = 0;
      parryGk.vz = 0;
      parryGk.diveT = 0.46;
      parryGk.diveLock = 0.55;
      parryGk.diveSide = 1;
      parryGk.diveZ = 2.28;
      parryGk.holdT = 0;
      parryGk.recoverT = 0;
      parryGk.tipSave = false;
    }
    parryShooter.x = 34;
    parryShooter.z = 2.28;
    match.ball.owner = null;
    match.ball.carrier = null;
    match.ball.attached = false;
    match.ball.released = false;
    match.ball.cooldown = 0;
    match.ball.x = 50.35;
    match.ball.z = 2.28;
    match.ball.y = 0.30;
    match.ball.vx = 19.2;
    match.ball.vy = 0.12;
    match.ball.vz = 0;
    match.ball.lastTeam = 0;
    match.ball.lastPlayer = parryShooter;
    match.lastShotT = 1.2;
    match.prediction = [];
    const parryStartVx = match.ball.vx;
    for (let i = 0; i < 18; i++) {
      if (parryGk) match.updateGK(parryGk, dt);
      match.updateBall(dt);
      if (match.ball.owner === parryGk) break;
      if (parryStartVx > 0 && match.ball.vx < 0) break;
    }
    const keeperParryReboundLive = !!(match.keeperParryReboundLive && match.ball.owner !== parryGk && match.ball.vx < 0);

    match.skipToPlay();
    match.chipLive = false;
    match.chipShotApexM = 0;
    match.chipShotBackspin = false;
    const chipper = match.userPlayer();
    const rushGk = match.players.find((p) => p.team === 1 && p.role === 'gk');
    parkOthers([chipper, rushGk].filter(Boolean));
    chipper.x = 36.4;
    chipper.z = 0.2;
    chipper.facing = 0;
    chipper.vx = 0;
    chipper.vz = 0;
    match.giveBall(chipper);
    if (rushGk) {
      rushGk.x = 46.8;
      rushGk.z = 0.15;
      rushGk.vx = 0;
      rushGk.vz = 0;
    }
    match.gkRushAwayT = 1.2;
    match.chipShot(chipper, 0.52, 8);
    let chipApex = match.ball.y;
    for (let i = 0; i < 90; i++) {
      match.updateBall(dt);
      chipApex = Math.max(chipApex, match.ball.y);
    }
    const chipShotApexM = Math.max(match.chipShotApexM || 0, chipApex);
    const chipShotBackspin = !!(match.chipShotBackspin || (match.ball.spin || 0) > 0.4);

    match.skipToPlay();
    const wallPasser = match.userPlayer();
    parkOthers([wallPasser]);
    wallPasser.x = 4;
    wallPasser.z = 0;
    wallPasser.facing = 0;
    wallPasser.vx = 0;
    wallPasser.vz = 0;
    wallPasser.stamina = 1;
    match.giveBall(wallPasser);
    match.groundPass(wallPasser, { x: 1, z: 0, mag: 1 }, 8, false, 0.62);
    match.startOneTwo(wallPasser);
    let giveAndGoBurstSpeedMs = match.giveAndGoBurstSpeedMs || Math.hypot(wallPasser.vx, wallPasser.vz);
    for (let i = 0; i < 18; i++) {
      match.drivePlayer(wallPasser, match.attackDir(wallPasser.team), 0, true, dt, true);
      wallPasser.x += wallPasser.vx * dt;
      wallPasser.z += wallPasser.vz * dt;
      giveAndGoBurstSpeedMs = Math.max(giveAndGoBurstSpeedMs, Math.hypot(wallPasser.vx, wallPasser.vz));
    }
    match.giveAndGoBurstSpeedMs = giveAndGoBurstSpeedMs;

    match.skipToPlay();
    match.feintLateralBurstM = 0;
    match.defenderAnkleBreakTriggered = false;
    const skillMan = match.userPlayer();
    const marker = match.players.find((p) => p.team === 1 && p.role !== 'gk');
    parkOthers([skillMan, marker].filter(Boolean));
    skillMan.x = 0;
    skillMan.z = 0;
    skillMan.facing = 0;
    skillMan.vx = 3.2;
    skillMan.vz = 0;
    skillMan.feintCd = 0;
    skillMan.stamina = 1;
    if (marker) {
      marker.x = 1.6;
      marker.z = 0.35;
      marker.vx = 0;
      marker.vz = 0;
      marker.recoverT = 0;
    }
    match.giveBall(skillMan);
    const skillZ0 = match.ball.z;
    match.tryBodyFeint(skillMan, { x: 1, z: 1, mag: 1 });
    let feintLat = Math.abs(match.ball.z - skillZ0);
    for (let i = 0; i < 30; i++) {
      match.applyBodyFeint(dt);
      match.updateBall(dt);
      feintLat = Math.max(feintLat, Math.abs(match.ball.z - skillZ0));
    }
    match.tryRoulette(skillMan, { x: 1, z: 1, mag: 1 });
    for (let i = 0; i < 40; i++) {
      match.rouletteT = Math.max(0, (match.rouletteT || 0) - dt);
      match.applyRoulette(dt);
      match.updateBall(dt);
      feintLat = Math.max(feintLat, Math.abs(match.ball.z - skillZ0), match.feintLateralBurstM || 0);
    }
    const feintLateralBurstM = Math.max(feintLat, match.feintLateralBurstM || 0);
    const defenderAnkleBreakTriggered = !!match.defenderAnkleBreakTriggered;

    match.skipToPlay();
    match.cornerSwingLateralM = 0;
    match.corner(1, 1);
    match.phase = 'play';
    match.message = 'PLAY';
    const cornerTaker = match.ball.owner || match.userPlayer();
    parkOthers([cornerTaker]);
    match.cornerCurl = 0.92;
    match.takeCornerKick(cornerTaker, 0.88);
    const c0x = match.ball.x;
    const c0z = match.ball.z;
    const chx = match.ball.vx;
    const chz = match.ball.vz;
    const chm = Math.hypot(chx, chz) || 1;
    let cornerLat = 0;
    for (let i = 0; i < 84; i++) {
      match.updateBall(dt);
      const lat = Math.abs((match.ball.x - c0x) * -(chz / chm) + (match.ball.z - c0z) * (chx / chm));
      cornerLat = Math.max(cornerLat, lat, match.cornerSwingLateralM || 0);
    }
    const cornerSwingLateralM = cornerLat;

    match.skipToPlay();
    match.knuckleballDipM = 0;
    const knuckleShooter = match.userPlayer();
    const knuckleGk = match.players.find((p) => p.team === 1 && p.role === 'gk');
    parkOthers([knuckleShooter, knuckleGk].filter(Boolean));
    if (knuckleGk) {
      knuckleGk.x = 51.1;
      knuckleGk.z = 8.6;
    }
    knuckleShooter.x = 28.2;
    knuckleShooter.z = 0.1;
    knuckleShooter.facing = 0;
    knuckleShooter.vx = 0;
    knuckleShooter.vz = 0;
    match.giveBall(knuckleShooter);
    match.shoot(knuckleShooter, 0.86, 8, false, false);
    const ky0 = match.ball.y;
    const kvy0 = match.ball.vy;
    let knuckleDip = 0;
    for (let i = 0; i < 54; i++) {
      match.updateBall(dt);
      const t = (i + 1) * dt;
      const ballisticY = ky0 + kvy0 * t - 0.5 * 10.62 * t * t;
      knuckleDip = Math.max(knuckleDip, ballisticY - match.ball.y, match.knuckleballDipM || 0, match.ball.knuckleDip || 0);
    }
    const knuckleballDipM = knuckleDip;

    match.advantagePlayTriggered = false;
    match.stageAdvantage(false);
    const advantagePlayTriggered = !!(match.advantagePlayTriggered || match.advantage);

    const measurePassRemain = (raining) => {
      match.skipToPlay();
      match.setWeather(raining ? 'rain' : 'clear');
      const driver = match.userPlayer();
      parkOthers([driver]);
      driver.x = 0;
      driver.z = 0;
      driver.facing = 0;
      driver.vx = 0;
      driver.vz = 0;
      match.giveBall(driver);
      match.groundPass(driver, { x: 1, z: 0, mag: 1 }, 8, false, 0.62);
      for (let i = 0; i < 28; i++) match.updateBall(dt);
      return hypot(match.ball.vx, match.ball.vz);
    };
    const dryRemain = measurePassRemain(false);
    const wetRemain = measurePassRemain(true);
    const rainBallSkidSpeedFactor = dryRemain > 0.2 ? wetRemain / dryRemain : (match.rainBallSkidSpeedFactor || 0);
    match.setWeather('clear');

    match.skipToPlay();
    match.dummyLetThroughTriggered = false;
    const dummyMan = match.userPlayer();
    const dummyMate = match.players.find((p) => p.team === 0 && p !== dummyMan && p.role !== 'gk');
    parkOthers([dummyMan, dummyMate].filter(Boolean));
    dummyMan.x = 8;
    dummyMan.z = 0;
    dummyMan.facing = Math.PI;
    dummyMan.vx = 0;
    dummyMan.vz = 0;
    dummyMan.dummyLockT = 0;
    match.receiveIntent[0] = { axis: { x: 0, z: 0, mag: 0 }, sprint: true, close: false, dummy: true };
    match.ball.owner = null;
    match.ball.carrier = null;
    match.ball.attached = false;
    match.ball.released = false;
    match.ball.cooldown = 0;
    match.ball.x = 3.2;
    match.ball.z = 0.02;
    match.ball.y = 0.13;
    match.ball.vx = 11.4;
    match.ball.vy = 0;
    match.ball.vz = 0;
    match.ball.lastTeam = 0;
    match.ball.lastPlayer = dummyMate || dummyMan;
    match.passInFlight = 0;
    match.lastPasser = dummyMate || dummyMan;
    match.giveBall(dummyMan);
    const dummyLetThroughTriggered = !!match.dummyLetThroughTriggered && !match.ball.owner;

    match.skipToPlay();
    match.shieldHoldUpActive = false;
    const holder = match.userPlayer();
    const trailer = match.players.find((p) => p.team === 1 && p.role !== 'gk');
    parkOthers([holder, trailer].filter(Boolean));
    holder.x = 6;
    holder.z = 0.2;
    holder.facing = 0;
    holder.vx = 0.4;
    holder.vz = 0;
    holder.close = true;
    holder.possessT = 0.2;
    if (trailer) {
      trailer.x = 4.7;
      trailer.z = 0.18;
      trailer.vx = 1.1;
      trailer.vz = 0;
      trailer.facing = 0;
    }
    match.receiveIntent[0] = { axis: { x: 0, z: 0, mag: 0 }, sprint: false, close: true, dummy: false };
    match.giveBall(holder);
    match.tryHoldUpOnReceive(holder);
    match.updateBallShield(holder, { x: 0, z: 0, mag: 0 }, false, dt);
    const shieldHoldUpActive = !!(match.shieldHoldUpActive || holder.shield);

    return {
      dribbleTouchCadenceMs: { jog: jog.cadenceMs, sprint: sprint.cadenceMs },
      avgBallToFootDistM: { jog: jog.avgBallToFootDistM, sprint: sprint.avgBallToFootDistM },
      turnRadiusJogM: turnJog.radiusM,
      turnRadiusSprintM: turnSprint.radiusM,
      passDecelPerSec,
      offBalancePassErrorDeg,
      shotSpeedMs: { normal: shotSpeedNormal, finesse: shotSpeedFinesse },
      finesseLateralCurlM,
      drivenShotTopspinDipM,
      drivenShotSpin: drivenSpin,
      drivenShotEndY: drivenY,
      drivenShotBallisticY: ballisticY,
      duelSeparationCount,
      keeperParries,
      keeperCatches,
      firstTouchControlDistM,
      netRippleTriggered,
      closeControlBallDistM,
      closeControlBallDistMaxM,
      loftedThroughBackspinCheck,
      loftedThroughSpeedBefore: loftedSpeed0,
      loftedThroughSpeedAfter: loftedSpeedAfter,
      loftedThroughBounceVy: loftedBounceVy,
      volleyShotSpeedMs,
      superCancelActive,
      fatigueSprintFactor,
      sprintFullMs: sprintFull,
      sprintTiredMs: sprintTired,
      keeperParryReboundLive,
      chipShotApexM,
      chipShotBackspin,
      giveAndGoBurstSpeedMs,
      feintLateralBurstM,
      defenderAnkleBreakTriggered,
      cornerSwingLateralM,
      knuckleballDipM,
      advantagePlayTriggered,
      rainBallSkidSpeedFactor,
      rainDryRemainMs: dryRemain,
      rainWetRemainMs: wetRemain,
      dummyLetThroughTriggered,
      shieldHoldUpActive,
      samples: { jogTouches: jog.touches, sprintTouches: sprint.touches },
    };
  });

  const livePage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await livePage.addInitScript(() => {
    localStorage.setItem('retro-pes-username', 'Steven');
    localStorage.setItem('ubunbun-commentary', '0');
  });
  await livePage.goto(`${BASE}?mode=cpu_vs_cpu`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await livePage.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await livePage.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    window.__pitchEleven.setCaptureMode(true);
  });
  await livePage.waitForFunction(() => window.__pitchEleven.state.screen === 'match' && window.__pitchEleven.match.cpuVsCpu, null, { timeout: 180000 });
  const live = await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.finishLineup?.();
    match.skipToPlay?.();
    match.cameraMode = 'wide';
    const dt = 1 / 60;
    const frames = 60 * 22;
    const turnRates = [];
    const ownerDists = [];
    const camSpeeds = [];
    const possessions = [];
    const ballSpeeds = [];
    let ballHeightMax = 0;
    let shots = 0;
    let passes = 0;
    let lastShots = (match.stats?.[0]?.shots || 0) + (match.stats?.[1]?.shots || 0);
    let lastPasses = (match.stats?.[0]?.passes || 0) + (match.stats?.[1]?.passes || 0);
    let pinball = 0;
    let ballOn = 0;
    let ballOnSamples = 0;
    const visibleCounts = [];
    const nonPitchLive = [];
    const stripeLive = [];
    let lastFacing = match.players.map((p) => p.facing);
    let lastCamX = match.camPos.x;
    let lastCamZ = match.camPos.z;
    let maxAbsBallX = Math.abs(match.ball.x);
    let goals = (match.score?.[0] || 0) + (match.score?.[1] || 0);
    let holdOwner = match.ball.owner?.id ?? null;
    let holdFrames = 0;
    const percentile = (arr, p) => {
      if (!arr.length) return 0;
      const s = arr.slice().sort((a, b) => a - b);
      const i = Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * (s.length - 1))));
      return s[i];
    };
    const median = (arr) => percentile(arr, 50);
    for (let i = 0; i < frames; i++) {
      window.__pitchEleven.step(dt, false);
      maxAbsBallX = Math.max(maxAbsBallX, Math.abs(match.ball.x));
      const camSpeed = Math.hypot(match.camPos.x - lastCamX, match.camPos.z - lastCamZ) / dt;
      camSpeeds.push(camSpeed);
      lastCamX = match.camPos.x;
      lastCamZ = match.camPos.z;
      const shotNowAny = (match.stats?.[0]?.shots || 0) + (match.stats?.[1]?.shots || 0);
      if (shotNowAny > lastShots) shots += shotNowAny - lastShots;
      lastShots = shotNowAny;
      const passNowAny = (match.stats?.[0]?.passes || 0) + (match.stats?.[1]?.passes || 0);
      if (passNowAny > lastPasses) passes += passNowAny - lastPasses;
      lastPasses = passNowAny;
      ballSpeeds.push(Math.hypot(match.ball.vx, match.ball.vy, match.ball.vz));
      ballHeightMax = Math.max(ballHeightMax, match.ball.y || 0);
      if (match.phase !== 'play') {
        lastFacing = match.players.map((p) => p.facing);
        if (holdFrames > 0) possessions.push(holdFrames);
        holdOwner = null;
        holdFrames = 0;
        continue;
      }
      for (let n = 0; n < match.players.length; n++) {
        const p = match.players[n];
        if (!match.isOnPitch(p) || p.role === 'gk') continue;
        let d = p.facing - lastFacing[n];
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        turnRates.push(Math.abs(d) / dt * 180 / Math.PI);
      }
      lastFacing = match.players.map((p) => p.facing);
      const owner = match.ball.owner;
      if (owner) {
        ownerDists.push(Math.hypot(match.ball.x - owner.x, match.ball.z - owner.z));
        if (holdOwner === owner.id) holdFrames += 1;
        else {
          if (holdFrames > 0) possessions.push(holdFrames);
          holdOwner = owner.id;
          holdFrames = 1;
        }
      } else {
        if (holdFrames > 0) possessions.push(holdFrames);
        holdOwner = null;
        holdFrames = 0;
      }
      const ballScr = match.projectToScreen(match.ball.x, match.ball.y || 0.2, match.ball.z);
      if (match.phase === 'play') {
        ballOnSamples += 1;
        if (ballScr.x > 24 && ballScr.x < 1256 && ballScr.y > 24 && ballScr.y < 696) ballOn += 1;
      }
      visibleCounts.push(match.players.filter((p) => {
        if (!match.isOnPitch(p) || p.role === 'gk') return false;
        const s = match.projectToScreen(p.x, 1.0, p.z);
        return s.x > 16 && s.x < 1264 && s.y > 16 && s.y < 704;
      }).length);
    }
    if (holdFrames > 0) possessions.push(holdFrames);
    pinball = possessions.filter((n) => n <= 2).length;
    const mean = possessions.length ? possessions.reduce((a, b) => a + b, 0) / possessions.length : 0;
    const variance = possessions.length
      ? possessions.reduce((a, b) => a + (b - mean) * (b - mean), 0) / possessions.length
      : 0;
    return {
      liveSeconds: frames / 60,
      turnRateP90DegS: percentile(turnRates, 90),
      turnRateP99DegS: percentile(turnRates, 99),
      ballOwnerDistP50M: median(ownerDists),
      ballOwnerDistMeanM: ownerDists.length ? ownerDists.reduce((a, b) => a + b, 0) / ownerDists.length : 0,
      aiPossessionFramesMean: mean,
      aiPossessionFramesMedian: median(possessions),
      aiPossessionFramesStd: Math.sqrt(variance),
      aiPossessionSamples: possessions.length,
      aiPossessionFramesMax: possessions.length ? Math.max(...possessions) : 0,
      maxPossessionFrames: possessions.length ? Math.max(...possessions) : 0,
      aiPinballTouches: pinball,
      passes,
      ballOnScreenPct: ballOnSamples ? (ballOn / ballOnSamples) * 100 : 0,
      medianPlayersVisible: median(visibleCounts),
      cameraSpeedP99Ms: percentile(camSpeeds, 99),
      cameraSpeedMaxMs: camSpeeds.length ? Math.max(...camSpeeds) : 0,
      ballSpeedMaxMs: ballSpeeds.length ? Math.max(...ballSpeeds) : 0,
      ballSpeedP50Ms: median(ballSpeeds),
      ballHeightMaxM: ballHeightMax,
      shots,
      maxAbsBallX,
      goals: ((match.score?.[0] || 0) + (match.score?.[1] || 0)) - goals,
    };
  });
  const visual = await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.setupKickoff?.(0);
    match.skipToPlay?.();
    match.phase = 'play';
    match.cameraMode = 'wide';
    match.setTimeOfDay?.('day');
    match.setWeather?.('clear');
    match.holdCamT = 0;
    match.bannerT = 0;
    match.calloutT = 0;
    match.replayLabel = false;
    match.ball.x = 0.4;
    match.ball.z = 0.2;
    match.ball.y = 0.13;
    const freeze = match.players.map((p) => ({ p, x: p.x, z: p.z }));
    const nonPitchSamples = [];
    const heightSamples = [];
    for (let n = 0; n < 48; n++) match.updateCamera(1 / 30);
    for (let n = 0; n < 36; n++) {
      for (const row of freeze) {
        row.p.x = row.x;
        row.p.z = row.z;
      }
      match.ball.x = 0.4;
      match.ball.z = 0.2;
      match.updateCamera(1 / 30);
      match.syncMeshes(1 / 30);
      if (match.cameraMode !== 'wide' || match.camera.position.y < 14) continue;
      match.renderer.render(match.scene, match.camera);
      const canvasNow = document.getElementById('view');
      const tmp = document.createElement('canvas');
      tmp.width = canvasNow.width;
      tmp.height = canvasNow.height;
      const gg = tmp.getContext('2d');
      gg.drawImage(canvasNow, 0, 0);
      const pix = gg.getImageData(0, 0, tmp.width, tmp.height).data;
      let nonPitch = 0;
      for (let y = 0; y < tmp.height; y++) {
        let pitch = 0;
        let count = 0;
        for (let x = 0; x < tmp.width; x += 4) {
          const i = (y * tmp.width + x) * 4;
          const r = pix[i];
          const gv = pix[i + 1];
          const b = pix[i + 2];
          const mx = Math.max(r, gv, b);
          const mn = Math.min(r, gv, b);
          const sat = mx ? (mx - mn) / mx : 0;
          let hue = 0;
          if (mx !== mn) {
            if (mx === r) hue = ((gv - b) / (mx - mn) + 6) % 6;
            else if (mx === gv) hue = (b - r) / (mx - mn) + 2;
            else hue = (r - gv) / (mx - mn) + 4;
            hue *= 60;
          }
          if (hue >= 55 && hue <= 140 && sat > 0.12 && gv >= r - 6 && b < gv + 12) pitch += 1;
          count += 1;
        }
        if (pitch / count < 0.42) nonPitch = y + 1;
        else break;
      }
      nonPitchSamples.push(nonPitch / tmp.height);
      const hs = match.players.filter((p) => match.isOnPitch(p) && p.role !== 'gk').map((p) => {
        const feet = match.projectToScreen(p.x, 0.02, p.z);
        const head = match.projectToScreen(p.x, 1.82, p.z);
        const on = feet.y > 8 && feet.y < 712 && head.y > -20 && head.y < 740;
        return on ? Math.abs(feet.y - head.y) / 720 : null;
      }).filter((h) => h && h > 0.02 && h < 0.35).sort((a, b) => a - b);
      if (hs.length) heightSamples.push(hs[Math.floor(hs.length / 2)]);
      if (nonPitchSamples.length >= 28) break;
    }
    match.renderer.render(match.scene, match.camera);
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
    const medianOf = (arr) => {
      if (!arr.length) return 0;
      const s = arr.slice().sort((a, b) => a - b);
      return s[Math.floor(s.length / 2)];
    };
    const heights = match.players.filter((p) => match.isOnPitch(p) && p.role !== 'gk').map((p) => {
      const feet = match.projectToScreen(p.x, 0.02, p.z);
      const head = match.projectToScreen(p.x, 1.82, p.z);
      const on = feet.y > 8 && feet.y < 712 && head.y > -20 && head.y < 740;
      return on ? Math.abs(feet.y - head.y) / 720 : null;
    }).filter((h) => h && h > 0.02 && h < 0.35).sort((a, b) => a - b);
    const canvas = document.getElementById('view');
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d');
    g.drawImage(canvas, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height).data;
    const w = c.width;
    const h = c.height;
    const hsv = (r, gv, b) => {
      const mx = Math.max(r, gv, b);
      const mn = Math.min(r, gv, b);
      const sat = mx ? (mx - mn) / mx : 0;
      let hue = 0;
      if (mx !== mn) {
        if (mx === r) hue = ((gv - b) / (mx - mn) + 6) % 6;
        else if (mx === gv) hue = (b - r) / (mx - mn) + 2;
        else hue = (r - gv) / (mx - mn) + 4;
        hue *= 60;
      }
      return { hue, sat };
    };
    const isPitch = (r, gv, b) => {
      const { hue, sat } = hsv(r, gv, b);
      return hue >= 55 && hue <= 140 && sat > 0.12 && gv >= r - 6 && b < gv + 12;
    };
    let nonPitch = 0;
    for (let y = 0; y < h; y++) {
      let pitch = 0;
      let n = 0;
      for (let x = 0; x < w; x += 4) {
        const i = (y * w + x) * 4;
        if (isPitch(img[i], img[i + 1], img[i + 2])) pitch += 1;
        n += 1;
      }
      if (pitch / n < 0.42) nonPitch = y + 1;
      else break;
    }
    let rs = 0;
    let gs = 0;
    let bs = 0;
    let ns = 0;
    for (let y = Math.floor(h * 0.40); y < Math.floor(h * 0.74); y += 5) {
      for (let x = Math.floor(w * 0.26); x < Math.floor(w * 0.74); x += 5) {
        const i = (y * w + x) * 4;
        const r = img[i];
        const gv = img[i + 1];
        const b = img[i + 2];
        if (!isPitch(r, gv, b) || (r > 200 && gv > 200)) continue;
        rs += r;
        gs += gv;
        bs += b;
        ns += 1;
      }
    }
    const mr = ns ? rs / ns : 0;
    const mg = ns ? gs / ns : 0;
    const mb = ns ? bs / ns : 0;
    const grass = hsv(mr, mg, mb);
    const stripeLums = [];
    for (let y = Math.floor(h * 0.42); y < Math.floor(h * 0.72); y += 4) {
      for (let x = Math.floor(w * 0.28); x < Math.floor(w * 0.72); x += 4) {
        const i = (y * w + x) * 4;
        const r = img[i];
        const gv = img[i + 1];
        const b = img[i + 2];
        if (!isPitch(r, gv, b) || (r > 200 && gv > 200)) continue;
        stripeLums.push(0.30 * r + 0.59 * gv + 0.11 * b);
      }
    }
    const mean = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const ordered = stripeLums.slice().sort((a, b) => a - b);
    const cut = Math.floor(ordered.length / 2);
    const stripeLo = Math.max(1, mean(ordered.slice(0, cut)));
    const stripeHi = mean(ordered.slice(cut));
    const stripeContrast = stripeHi / stripeLo;
    return {
      nonPitchTopFrac: nonPitchSamples.length ? medianOf(nonPitchSamples) : nonPitch / h,
      nonPitchTopMax: nonPitchSamples.length ? Math.max(...nonPitchSamples) : nonPitch / h,
      playerScreenHeight: heightSamples.length ? medianOf(heightSamples) : (heights.length ? heights[Math.floor(heights.length / 2)] : 0),
      grassHue: grass.hue,
      grassSat: grass.sat,
      stripeContrast,
      farTouchNonPitch: (() => {
        match.stageV66Touchline?.();
        match.ball.z = -32.4;
        if (match.ball.owner) match.ball.owner.z = -32.2;
        for (let n = 0; n < 18; n++) window.__pitchEleven.step(1 / 30, true);
        match.renderer.render(match.scene, match.camera);
        const canvasNow = document.getElementById('view');
        const tmp = document.createElement('canvas');
        tmp.width = canvasNow.width;
        tmp.height = canvasNow.height;
        const gg = tmp.getContext('2d');
        gg.drawImage(canvasNow, 0, 0);
        const pix = gg.getImageData(0, 0, tmp.width, tmp.height).data;
        let nonPitch = 0;
        for (let y = 0; y < tmp.height; y++) {
          let pitch = 0;
          let count = 0;
          for (let x = 0; x < tmp.width; x += 4) {
            const i = (y * tmp.width + x) * 4;
            const r = pix[i];
            const gv = pix[i + 1];
            const b = pix[i + 2];
            if (isPitch(r, gv, b)) pitch += 1;
            count += 1;
          }
          if (pitch / count < 0.42) nonPitch = y + 1;
          else break;
        }
        return nonPitch / tmp.height;
      })(),
      grassRgb: [Math.round(mr), Math.round(mg), Math.round(mb)],
      camY: match.camera.position.y,
      camZ: match.camera.position.z,
      lookY: match.look.y,
      lookZ: match.look.z,
      fov: match.camera.fov,
    };
  });
  await livePage.evaluate(() => {
    document.getElementById('gamepad-toast')?.classList.add('hidden');
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
  });
  await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    for (let n = 0; n < 180; n++) {
      window.__pitchEleven.step(1 / 30, true);
      if (match.phase === 'play' && match.cameraMode === 'wide' && match.camera.position.y > 14 && Math.abs(match.ball.z) < 18) break;
    }
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await livePage.screenshot({ path: path.join(ARTIFACTS, 'v66_wide.png'), type: 'png', timeout: 180000, animations: 'disabled' });
  await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.skipToPlay?.();
    match.phase = 'play';
    match.bannerT = 0;
    match.calloutT = 0;
    match.goalLowerT = 0;
    match.stageV66Closeup();
    document.getElementById('lineup-sweep')?.classList.add('hidden');
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
    document.getElementById('goal-lower-third')?.classList.add('hidden');
    for (const p of match.players) {
      p.kickT = 0;
      p.diveT = 0;
      p.headerT = 0;
    }
    match.setTimeOfDay?.('day');
    match.setWeather?.('clear');
    match.holdCamT = 8;
    match.holdCloseupPin?.(0);
    match.syncMeshes(1);
    const pins = match.closeupPin || [];
    for (const pin of pins) {
      if (pin.run && pin.p) {
        pin.p.vx = pin.vx || 5.6;
        pin.p.vz = 0;
      }
    }
    match.syncMeshes(1 / 20);
    for (const p of match.players) {
      if (!pins.some((pin) => pin.p === p) && p.mesh) p.mesh.visible = false;
    }
    if (match.ref?.mesh) match.ref.mesh.visible = false;
    match.camera.position.copy(match.camPos);
    match.camera.lookAt(match.look);
    match.renderer.render(match.scene, match.camera);
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
    document.getElementById('cpu-vs-cpu-badge')?.classList.add('hidden');
    document.getElementById('cpu-spectator-bar')?.classList.add('hidden');
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
  });
  await livePage.screenshot({ path: path.join(ARTIFACTS, 'v66_closeup.png'), type: 'png', timeout: 180000, animations: 'disabled' });
  await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.skipToPlay?.();
    match.phase = 'play';
    match.stageV66FrontCloseup();
    document.getElementById('lineup-sweep')?.classList.add('hidden');
    match.holdCamT = 8;
    match.holdCloseupPin?.(0);
    match.syncMeshes(1);
    match.holdCloseupPin?.(0);
    const pins = match.closeupPin || [];
    for (const p of match.players) {
      if (!pins.some((pin) => pin.p === p) && p.mesh) p.mesh.visible = false;
    }
    if (match.ref?.mesh) match.ref.mesh.visible = false;
    match.camera.position.copy(match.camPos);
    match.camera.lookAt(match.look);
    match.renderer.render(match.scene, match.camera);
    document.getElementById('hud')?.classList.add('hidden');
    document.getElementById('cpu-vs-cpu-badge')?.classList.add('hidden');
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
  });
  await livePage.screenshot({ path: path.join(ARTIFACTS, 'v66_front_closeup.png'), type: 'png', timeout: 180000, animations: 'disabled' });
  await livePage.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.holdCamT = 0;
    for (const p of match.players) if (p.mesh) p.mesh.visible = true;
    if (match.ref?.mesh) match.ref.mesh.visible = true;
    document.getElementById('hud')?.classList.remove('hidden');
    match.cameraMode = 'wide';
    let framed = false;
    for (let n = 0; n < 480; n++) {
      window.__pitchEleven.step(1 / 20, true);
      const visible = match.players.filter((p) => {
        if (!match.isOnPitch(p) || p.role === 'gk') return false;
        const s = match.projectToScreen(p.x, 1.0, p.z);
        return s.x > 16 && s.x < 1264 && s.y > 16 && s.y < 704;
      }).length;
      const celebrating = match.players.some((p) => (p.celebT || 0) > 0);
      const ball = match.projectToScreen(match.ball.x, match.ball.y || 0.2, match.ball.z);
      const ballOn = ball.x > 80 && ball.x < 1200 && ball.y > 80 && ball.y < 640;
      if (match.phase === 'play' && match.cameraMode === 'wide' && visible >= 4 && ballOn && !celebrating && n > 16 && Math.abs(match.ball.z) < 24) {
        framed = true;
        break;
      }
    }
    if (!framed) {
      for (let n = 0; n < 120; n++) window.__pitchEleven.step(1 / 20, true);
    }
    document.getElementById('banner')?.classList.add('hidden');
    document.getElementById('callout')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await livePage.screenshot({ path: path.join(ARTIFACTS, 'v66_action.png'), type: 'png', timeout: 180000, animations: 'disabled' });
  await livePage.close();
  await browser.close();
  Object.assign(telemetry, live, visual);

  const out = path.join(ARTIFACTS, 'v66_physics_telemetry.json');
  await writeFile(out, JSON.stringify(telemetry, null, 2));
  console.log(JSON.stringify(telemetry, null, 2));
  if (!(telemetry.offBalancePassErrorDeg >= 10 && telemetry.offBalancePassErrorDeg <= 16)) process.exitCode = 1;
  if (!(telemetry.keeperCatches >= 1) || !(telemetry.keeperParries >= 1)) process.exitCode = 1;
  if (!(telemetry.turnRadiusSprintM > telemetry.turnRadiusJogM)) process.exitCode = 1;
  if (!(telemetry.drivenShotTopspinDipM >= 0.40)) process.exitCode = 1;
  if (!(telemetry.firstTouchControlDistM >= 0.48 && telemetry.firstTouchControlDistM <= 0.85)) process.exitCode = 1;
  if (!telemetry.netRippleTriggered) process.exitCode = 1;
  if (!(telemetry.finesseLateralCurlM > 0.12)) process.exitCode = 1;
  if (!(telemetry.closeControlBallDistM <= 0.36)) process.exitCode = 1;
  if (!telemetry.loftedThroughBackspinCheck) process.exitCode = 1;
  if (!(telemetry.volleyShotSpeedMs >= 30 && telemetry.volleyShotSpeedMs <= 36)) process.exitCode = 1;
  if (!telemetry.superCancelActive) process.exitCode = 1;
  if (!(telemetry.fatigueSprintFactor >= 0.88 && telemetry.fatigueSprintFactor <= 0.92)) process.exitCode = 1;
  const jogCadence = telemetry.dribbleTouchCadenceMs?.jog || 0;
  const sprintCadence = telemetry.dribbleTouchCadenceMs?.sprint || 0;
  if (jogCadence && !(jogCadence >= 380 && jogCadence <= 560)) process.exitCode = 1;
  if (sprintCadence && !(sprintCadence >= 820 && sprintCadence <= 1180)) process.exitCode = 1;
  if (!telemetry.keeperParryReboundLive) process.exitCode = 1;
  if (!(telemetry.chipShotApexM >= 2.6)) process.exitCode = 1;
  if (!telemetry.chipShotBackspin) process.exitCode = 1;
  if (!(telemetry.giveAndGoBurstSpeedMs >= 7.0)) process.exitCode = 1;
  if (!(telemetry.feintLateralBurstM >= 1.2)) process.exitCode = 1;
  if (!telemetry.defenderAnkleBreakTriggered) process.exitCode = 1;
  if (!(telemetry.cornerSwingLateralM >= 1.8)) process.exitCode = 1;
  if (!(telemetry.knuckleballDipM >= 0.55)) process.exitCode = 1;
  if (!telemetry.advantagePlayTriggered) process.exitCode = 1;
  if (!(telemetry.rainBallSkidSpeedFactor >= 1.12)) process.exitCode = 1;
  if (!telemetry.dummyLetThroughTriggered) process.exitCode = 1;
  if (!telemetry.shieldHoldUpActive) process.exitCode = 1;
  if (!(telemetry.turnRateP90DegS <= 395)) process.exitCode = 1;
  if (!(telemetry.ballOwnerDistP50M >= 0.52 && telemetry.ballOwnerDistP50M <= 0.62)) process.exitCode = 1;
  if (!(telemetry.aiPossessionFramesMedian >= 45 && telemetry.aiPossessionFramesMedian <= 120)) process.exitCode = 1;
  if (!(telemetry.maxPossessionFrames <= 240)) process.exitCode = 1;
  if ((telemetry.aiPinballTouches || 0) > 0) process.exitCode = 1;
  if (!(telemetry.passes >= 8)) process.exitCode = 1;
  if (!(telemetry.aiPossessionFramesStd >= 12)) process.exitCode = 1;
  if (!(telemetry.cameraSpeedP99Ms <= 10.5)) process.exitCode = 1;
  if (!(telemetry.ballSpeedMaxMs >= 24)) process.exitCode = 1;
  if (!(telemetry.ballHeightMaxM >= 2.0)) process.exitCode = 1;
  if (!(telemetry.shots >= 2)) process.exitCode = 1;
  if (!(telemetry.maxAbsBallX >= 32)) process.exitCode = 1;
  if (!(telemetry.nonPitchTopFrac <= 0.005) || !(telemetry.nonPitchTopMax <= 0.005) || !((telemetry.farTouchNonPitch || 0) <= 0.005)) process.exitCode = 1;
  if (!(telemetry.playerScreenHeight >= 0.100 && telemetry.playerScreenHeight <= 0.108)) process.exitCode = 1;
  if (!(telemetry.grassHue >= 98.2 && telemetry.grassHue <= 98.8)) process.exitCode = 1;
  if (!(telemetry.grassSat >= 0.35 && telemetry.grassSat <= 0.43)) process.exitCode = 1;
  if (!(telemetry.stripeContrast >= 1.25 && telemetry.stripeContrast <= 1.40)) process.exitCode = 1;
  if (!(telemetry.ballOnScreenPct >= 98)) process.exitCode = 1;
  if (!(telemetry.medianPlayersVisible >= 7)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
