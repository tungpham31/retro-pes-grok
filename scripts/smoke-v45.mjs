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
  await page.goto(`${BASE}?mode=cpu_vs_cpu`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));
  await page.waitForFunction(() => window.__pitchEleven.state.screen === 'match' && window.__pitchEleven.match.cpuVsCpu, null, { timeout: 180000 });

  const title = await page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    setup: document.querySelector('#screen-setup h2')?.textContent,
    menu: !!document.querySelector('#screen-title [data-action="cpu-vs-cpu"]'),
    badge: document.getElementById('cpu-vs-cpu-badge')?.textContent,
    badgeHidden: document.getElementById('cpu-vs-cpu-badge')?.classList.contains('hidden'),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.step(1 / 30, true);
  });

  const models = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const mesh = match.players.find((p) => p.role !== 'gk')?.mesh;
    const legs = mesh?.userData?.rigidLegs;
    const thigh = legs?.L?.thighMesh;
    const shin = legs?.L?.shinMesh;
    const boot = legs?.L?.bootMesh;
    const extras = [];
    let kneeCapR = 0;
    let compactHand = false;
    let footShadow = false;
    let shortsSleeve = false;
    let shortsSleeveR = 0;
    let smoothTorso = false;
    let athleticTorso = false;
    let ovalHead = false;
    let ears = false;
    let nose = false;
    let hair = false;
    let yoke = false;
    let smoothArm = false;
    let flat = false;
    mesh?.traverse((obj) => {
      if (obj.name === 'HairExtra' || obj.name === 'SockBandL' || obj.name === 'ShortsSleeveL') extras.push(obj.name);
      if (obj.name === 'KneeCapL') kneeCapR = obj.geometry?.parameters?.radius || 0;
      if (obj.name === 'CompactHandL') compactHand = true;
      if (obj.name === 'FootShadowL') footShadow = true;
      if (obj.name === 'ShortsSleeveL') {
        shortsSleeve = true;
        shortsSleeveR = obj.geometry?.parameters?.radiusTop || 0;
      }
      if (obj.name === 'SmoothTorso') {
        smoothTorso = true;
        athleticTorso = !!obj.geometry?.userData?.athleticTorso || obj.geometry?.type === 'BufferGeometry';
      }
      if (obj.name === 'SmoothHead') ovalHead = !!obj.geometry?.userData?.ovalHead;
      if (obj.name === 'SmoothEarL' || obj.name === 'SmoothEarR') ears = true;
      if (obj.name === 'SmoothNose') nose = true;
      if (obj.name === 'SmoothHair' || obj.name === 'HairExtra') hair = true;
      if (obj.name === 'SmoothYoke') yoke = true;
      if (obj.name === 'SmoothUpperArmL') smoothArm = true;
      if (obj.material?.flatShading) flat = true;
    });
    return {
      thighR: thigh?.geometry?.parameters?.radiusTop || 0,
      shinR: shin?.geometry?.parameters?.radiusTop || 0,
      bootKids: boot?.children?.length || 0,
      extras,
      kneeCapR,
      compactHand,
      footShadow,
      shortsSleeve,
      shortsSleeveR,
      smoothTorso,
      athleticTorso,
      ovalHead,
      ears,
      nose,
      hair,
      yoke,
      smoothArm,
      flat,
      height: mesh?.userData?.model?.scale?.y || 0,
      cpuVsCpu: !!match.cpuVsCpu,
      humanHome: match.isHumanTeam(0),
      humanAway: match.isHumanTeam(1),
      difficulty: match.config?.difficulty,
    };
  });

  const live = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const before = { x: match.ball.x, z: match.ball.z, owner: match.ball.owner?.id ?? null };
    for (let i = 0; i < 90; i++) window.__pitchEleven.step(1 / 30, false);
    return {
      moved: Math.hypot(match.ball.x - before.x, match.ball.z - before.z),
      ownerChanged: (match.ball.owner?.id ?? null) !== before.owner,
      phase: match.phase,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageV45Touchline();
    window.__pitchEleven.match.updateCamera(1 / 20);
    window.__pitchEleven.step(1 / 30, true);
  });
  const touchline = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const ball = match.projectToScreen(match.ball.x, 0.2, match.ball.z);
    const carrier = match.players.find((p) => p.role !== 'gk');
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
    live,
    touchline,
    hud: { plate: box(hud.plate), radar: box(hud.radar), corner: hud.corner },
    errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V45' || title.corner !== 'V45' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V45') process.exitCode = 1;
  if (!/V45/.test(title.setup || '') || !title.menu) process.exitCode = 1;
  if (title.badge !== 'CPU vs CPU' || title.badgeHidden) process.exitCode = 1;
  if (!(models.thighR >= 0.19) || !(models.shinR >= 0.14) || models.bootKids < 6) process.exitCode = 1;
  if (!models.shortsSleeve || !(models.shortsSleeveR > models.thighR) || !models.smoothTorso || !models.athleticTorso) process.exitCode = 1;
  if (!models.ovalHead || !models.ears || !models.nose || !models.hair || models.yoke || !models.smoothArm || models.flat) process.exitCode = 1;
  if (!models.cpuVsCpu || models.humanHome || models.humanAway || models.difficulty !== 'top') process.exitCode = 1;
  if (!(live.moved > 0.4) && live.phase !== 'play') process.exitCode = 1;
  if (!(touchline.ballZ > 30) || !(touchline.ballY < touchline.plateTop - 18) || !(touchline.playerY < touchline.plateTop - 12)) process.exitCode = 1;
  if (!(touchline.camZ > 42) || !(touchline.camY < 21.2) || !(hud.plate?.height < 62) || !(hud.radar?.height < 80)) process.exitCode = 1;
  if (!(touchline.ballY > 280) || !(touchline.playerY > 260)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
