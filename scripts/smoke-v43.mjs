import { chromium } from 'playwright-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';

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

function box(rect) {
  return rect ? { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null;
}

async function main() {
  await waitForServer(BASE);
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem('retro-pes-username', 'Steven');
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-difficulty', 'regular');
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));

  const title = await page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    setup: document.querySelector('#screen-setup h2')?.textContent,
  }));

  await page.evaluate(() => document.querySelector('#screen-title [data-action="quick-match"]')?.click());
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.step(1 / 30, true);
  });

  const models = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const mesh = match.userPlayer()?.mesh;
    const legs = mesh?.userData?.rigidLegs;
    const thigh = legs?.L?.thighMesh;
    const shin = legs?.L?.shinMesh;
    const boot = legs?.L?.bootMesh;
    const extras = [];
    let kneeCapR = 0;
    let elbow = false;
    let compactHand = false;
    let footShadow = false;
    mesh?.traverse((obj) => {
      if (obj.name === 'HairExtra' || obj.name === 'SockBandL' || obj.name === 'SockBandR') extras.push(obj.name);
      if (obj.name === 'KneeCapL') kneeCapR = obj.geometry?.parameters?.radius || 0;
      if (obj.name === 'ElbowCapL') elbow = true;
      if (obj.name === 'CompactHandL') compactHand = true;
      if (obj.name === 'FootShadowL') footShadow = true;
    });
    const bootBox = boot ? boot.children.map((c) => c.geometry?.type) : [];
    return {
      thighR: thigh?.geometry?.parameters?.radiusTop || 0,
      shinR: shin?.geometry?.parameters?.radiusTop || 0,
      bootKids: boot?.children?.length || 0,
      extras,
      kneeCapR,
      elbow,
      compactHand,
      footShadow,
      bootBox,
      height: mesh?.userData?.model?.scale?.y || 0,
    };
  });

  const physics = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const p = match.userPlayer();
    p.x = 0;
    p.z = 0;
    p.vx = 0;
    p.vz = 0;
    p.facing = 0;
    p.stamina = 1;
    match.drivePlayer(p, 1, 0, false, 1 / 30, true);
    const jogSpeed = Math.hypot(p.vx, p.vz);
    p.vx = 8.2;
    p.vz = 0;
    p.facing = 0;
    match.drivePlayer(p, -1, 0, true, 1 / 30, true);
    const cutFacing = p.facing;
    const cutSpeed = Math.hypot(p.vx, p.vz);
    match.giveBall(p);
    p.vx = 6.3;
    p.vz = 0;
    p.facing = 0;
    p.aimFacing = 0;
    p.close = false;
    p.sprinting = false;
    match.ball.attached = true;
    match.ball.strideT = 1;
    match.maybeReleaseTouch(p, 1 / 30);
    const tapGap = Math.hypot(match.ball.x - p.x, match.ball.z - p.z);
    const released = !!match.ball.released;
    match.giveBall(p);
    p.facing = 0;
    match.groundPass(p, { x: 1, z: 0, mag: 1 }, 8, false, 0.6);
    const passSpeed = Math.hypot(match.ball.vx, match.ball.vz);
    match.skipToPlay();
    p.x = 30;
    p.z = 1.2;
    p.facing = 0;
    match.giveBall(p);
    match.shoot(p, 0.22, 8, false, false);
    const lowVy = match.ball.vy;
    match.skipToPlay();
    match.giveBall(p);
    match.shoot(p, 0.66, 8, false, false);
    const sweetVy = match.ball.vy;
    match.skipToPlay();
    match.giveBall(p);
    match.shoot(p, 0.96, 8, false, false);
    const skyVy = match.ball.vy;

    const bounce = (spin) => {
      match.ball.owner = null;
      match.ball.carrier = null;
      match.ball.attached = false;
      match.ball.released = true;
      match.ball.x = 0;
      match.ball.z = 0;
      match.ball.y = 0.55;
      match.ball.vx = 8;
      match.ball.vy = -4.2;
      match.ball.vz = 0;
      match.ball.wx = spin.wx;
      match.ball.wy = spin.wy;
      match.ball.wz = spin.wz;
      match.ball.spin = 0;
      match.ball.bounceCount = 0;
      for (let i = 0; i < 18; i++) match.updateBall(1 / 60);
      return { vx: match.ball.vx, vz: match.ball.vz, speed: Math.hypot(match.ball.vx, match.ball.vz) };
    };
    const top = bounce({ wx: 0, wy: 0, wz: -18 });
    const back = bounce({ wx: 0, wy: 0, wz: 18 });
    const side = bounce({ wx: 0, wy: 16, wz: 0 });

    match.skipToPlay();
    p.x = 30;
    p.z = 1.2;
    p.facing = -0.18;
    p.foot = 'R';
    match.giveBall(p);
    match.shoot(p, 0.62, 8, false, false);
    const strongSpeed = Math.hypot(match.ball.vx, match.ball.vz);
    match.skipToPlay();
    p.x = 30;
    p.z = 1.2;
    p.facing = -0.72;
    p.foot = 'R';
    match.giveBall(p);
    match.shoot(p, 0.62, 8, false, false);
    const weakSpeed = Math.hypot(match.ball.vx, match.ball.vz);
    p.foot = 'R';
    p.facing = 0;

    match.skipToPlay();
    const owner = match.userPlayer();
    const tackler = match.players.find((pl) => pl.team === 1 && pl.role !== 'gk');
    owner.x = 0;
    owner.z = 0;
    owner.facing = 0;
    match.giveBall(owner);
    match.ball.x = 0.55;
    match.ball.z = 0.04;
    tackler.x = -0.15;
    tackler.z = 0.02;
    tackler.facing = 0;
    tackler.tackleT = 0.4;
    tackler.slide = true;
    tackler.recoverT = 0;
    owner.possessT = 0;
    match.graceT = 0;
    const beforeOwner = match.ball.owner;
    for (let n = 0; n < 24 && match.ball.owner; n++) {
      tackler.tackleT = 0.4;
      match.tryTackleSteal();
    }
    const tacklePop = Math.hypot(match.ball.vx, match.ball.vz);
    const tackleOwner = match.ball.owner;

    return {
      jogSpeed, cutFacing, cutSpeed, tapGap, released, passSpeed, lowVy, sweetVy, skyVy,
      topSpeed: top.speed, backSpeed: back.speed, sideVz: side.vz,
      strongSpeed, weakSpeed, tacklePop, hadOwner: !!beforeOwner, tackleOwner: !!tackleOwner,
    };
  });

  const anim = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.stageV43Closeup();
    for (let i = 0; i < 8; i++) window.__pitchEleven.step(1 / 30, true);
    const mesh = match.userPlayer()?.mesh;
    const bones = mesh?.userData?.bones || {};
    const elbowL = bones.lowerArmL?.rotation?.x || 0;
    const elbowR = bones.lowerArmR?.rotation?.x || 0;
    const upperZL = Math.abs(bones.upperArmL?.rotation?.z || 0);
    const upperZR = Math.abs(bones.upperArmR?.rotation?.z || 0);
    return { elbowL, elbowR, upperZL, upperZR, blended: !!mesh?.userData?.blendPose };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageV43Touchline();
    window.__pitchEleven.match.updateCamera(1 / 20);
    window.__pitchEleven.step(1 / 30, true);
  });
  const touchline = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const ball = match.projectToScreen(match.ball.x, 0.2, match.ball.z);
    const carrier = match.userPlayer();
    const player = match.projectToScreen(carrier.x, 1.0, carrier.z);
    const plate = document.querySelector('.nameplate.home')?.getBoundingClientRect();
    const radar = document.getElementById('radar')?.getBoundingClientRect();
    return {
      ballY: ball.y,
      playerY: player.y,
      ballZ: match.ball.z,
      camZ: match.camera.position.z,
      camY: match.camera.position.y,
      plateTop: plate?.top || 0,
      radarTop: radar?.top || 0,
      plateH: plate?.height || 0,
      radarH: radar?.height || 0,
    };
  });

  const hud = await page.evaluate(() => {
    const grab = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    return {
      plate: grab('.nameplate.home'),
      radar: grab('#radar'),
      corner: document.getElementById('build-ver')?.textContent,
    };
  });

  await browser.close();
  const report = {
    title,
    models,
    physics,
    anim,
    touchline,
    hud: { plate: box(hud.plate), radar: box(hud.radar), corner: hud.corner },
    errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V43' || title.corner !== 'V43' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V43') process.exitCode = 1;
  if (!/V43/.test(title.setup || '')) process.exitCode = 1;
  if (!(models.thighR >= 0.19) || !(models.shinR >= 0.14) || models.bootKids < 6) process.exitCode = 1;
  if (!models.extras.includes('SockBandL')) process.exitCode = 1;
  if (!(models.kneeCapR >= 0.15) || !models.elbow || !models.compactHand || !models.footShadow) process.exitCode = 1;
  if (!(physics.jogSpeed > 0.4) || !(physics.cutSpeed < 7.4) || !(physics.tapGap >= 0.50) || !physics.released) process.exitCode = 1;
  if (!(physics.passSpeed >= 12.5) || !(physics.lowVy < physics.sweetVy) || !(physics.skyVy > physics.sweetVy)) process.exitCode = 1;
  if (!(physics.topSpeed > physics.backSpeed) || !(Math.abs(physics.sideVz) > 0.15)) process.exitCode = 1;
  if (!(physics.strongSpeed > physics.weakSpeed)) process.exitCode = 1;
  if (!(physics.tacklePop > 3.2) || physics.tackleOwner) process.exitCode = 1;
  if (!(Math.abs(anim.elbowL) > 0.9) || !(Math.abs(anim.elbowR) > 0.9) || !anim.blended) process.exitCode = 1;
  if (!(touchline.ballZ > 30) || !(touchline.ballY < touchline.plateTop - 18) || !(touchline.playerY < touchline.plateTop - 12)) process.exitCode = 1;
  if (!(touchline.camZ > 42) || !(touchline.camY < 21.2) || !(hud.plate?.height < 62) || !(hud.radar?.height < 80)) process.exitCode = 1;
  if (!(touchline.ballY > 280) || !(touchline.playerY > 260)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
