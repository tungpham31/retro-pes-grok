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

function overlaps(a, b) {
  if (!a || !b) return false;
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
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
    window.__pitchEleven.match.callout = 'ONE-TWO';
    window.__pitchEleven.match.calloutT = 2;
    window.__pitchEleven.step(1 / 30, true);
  });

  const models = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const mesh = match.players.find((p) => p.role !== 'gk')?.mesh;
    const extras = [];
    let welded = false;
    let skinned = false;
    let bones = 0;
    let triangles = 0;
    let hair = false;
    let shortsSleeve = false;
    let smoothTorso = false;
    let stacked = false;
    mesh?.traverse((obj) => {
      if (obj.name === 'HairExtra' || obj.name === 'WeldedHair') hair = true;
      if (obj.name === 'ShortsSleeveL' || obj.name === 'SmoothTorso' || obj.name === 'SmoothHead' || obj.name === 'KneeCapL') stacked = true;
      if (obj.name === 'ShortsSleeveL') shortsSleeve = true;
      if (obj.name === 'SmoothTorso') smoothTorso = true;
      if (obj.name === 'WeldedFootballerDisplay') welded = welded || true;
      if (obj.name === 'WeldedFootballer' && obj.isSkinnedMesh) {
        welded = true;
        skinned = !!obj.skeleton;
        bones = obj.skeleton?.bones?.length || 0;
        const geo = obj.geometry;
        triangles = geo?.index ? geo.index.count / 3 : (geo?.attributes?.position?.count || 0) / 3;
      }
      if (obj.name === 'SmoothUpperArmL' || obj.name === 'ThighL') extras.push(obj.name);
    });
    return {
      welded,
      skinned,
      bones,
      triangles,
      hair,
      shortsSleeve,
      smoothTorso,
      stacked,
      extras,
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

  const broadcastHud = await page.evaluate(() => {
    const grab = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const match = window.__pitchEleven.match;
    match.skipToPlay?.();
    match.ball.x = 0;
    match.ball.z = 0;
    if (match.ball.owner) {
      match.ball.owner.x = 0.4;
      match.ball.owner.z = 0.2;
    }
    match.cameraMode = 'wide';
    for (let i = 0; i < 24; i++) match.updateCamera(1 / 20);
    window.__pitchEleven.step(1 / 30, true);
    const jumbo = match.world?.jumbotron;
    const jumboScreen = jumbo ? match.projectToScreen(jumbo.position.x, jumbo.position.y, jumbo.position.z) : null;
    const jumboTop = jumbo ? match.projectToScreen(jumbo.position.x, jumbo.position.y + 3.2, jumbo.position.z) : null;
    const jumboBot = jumbo ? match.projectToScreen(jumbo.position.x, jumbo.position.y - 3.2, jumbo.position.z) : null;
    const jumboLeft = jumbo ? match.projectToScreen(jumbo.position.x - 9.3, jumbo.position.y, jumbo.position.z) : null;
    const jumboRight = jumbo ? match.projectToScreen(jumbo.position.x + 9.3, jumbo.position.y, jumbo.position.z) : null;
    return {
      badge: grab('#cpu-vs-cpu-badge'),
      spec: grab('#cpu-spectator-bar'),
      jumboY: jumboScreen?.y || 0,
      jumboBox: jumbo ? {
        top: Math.min(jumboTop.y, jumboBot.y),
        bottom: Math.max(jumboTop.y, jumboBot.y),
        left: Math.min(jumboLeft.x, jumboRight.x),
        right: Math.max(jumboLeft.x, jumboRight.x),
      } : null,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.callout = 'BACKHEEL!';
    window.__pitchEleven.match.calloutT = 2;
    window.__pitchEleven.match.stageV61Touchline();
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
    const match = window.__pitchEleven.match;
    const jumbo = match.world?.jumbotron;
    const jumboScreen = jumbo ? match.projectToScreen(jumbo.position.x, jumbo.position.y, jumbo.position.z) : null;
    return {
      plate: grab('.nameplate.home'),
      radar: grab('#radar'),
      badge: grab('#cpu-vs-cpu-badge'),
      spec: grab('#cpu-spectator-bar'),
      callout: grab('#callout'),
      banner: grab('#banner'),
      corner: document.getElementById('build-ver')?.textContent,
      calloutHidden: document.getElementById('callout')?.classList.contains('hidden'),
      jumboY: jumboScreen?.y || 0,
      atmosphere: [...document.querySelectorAll('#atmosphere-row .choice')].map((b) => b.dataset.atmosphere),
      timeLabels: [...document.querySelectorAll('#time-row .choice')].map((b) => b.textContent.trim()),
    };
  });


  const possession = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.finishLineup?.();
    match.skipToPlay?.();
    const dt = 1 / 60;
    const frames = 60 * 30;
    let holdOwner = match.ball.owner?.id ?? null;
    let holdFrames = 0;
    let maxHold = 0;
    let gkHoldMax = 0;
    let gkHold = 0;
    for (let i = 0; i < frames; i++) {
      window.__pitchEleven.step(dt, false);
      if (match.phase !== 'play') {
        maxHold = Math.max(maxHold, holdFrames);
        gkHoldMax = Math.max(gkHoldMax, gkHold);
        holdOwner = null;
        holdFrames = 0;
        gkHold = 0;
        continue;
      }
      const owner = match.ball.owner;
      if (owner) {
        if (holdOwner === owner.id) holdFrames += 1;
        else {
          maxHold = Math.max(maxHold, holdFrames);
          holdOwner = owner.id;
          holdFrames = 1;
        }
        if (owner.role === 'gk') gkHold += 1;
        else {
          gkHoldMax = Math.max(gkHoldMax, gkHold);
          gkHold = 0;
        }
      } else {
        maxHold = Math.max(maxHold, holdFrames);
        gkHoldMax = Math.max(gkHoldMax, gkHold);
        holdOwner = null;
        holdFrames = 0;
        gkHold = 0;
      }
    }
    maxHold = Math.max(maxHold, holdFrames);
    gkHoldMax = Math.max(gkHoldMax, gkHold);
    match.skipToPlay?.();
    const gk = match.players.find((p) => p.team === 1 && p.role === 'gk');
    gk.x = match.ownGoalX(1) + match.attackDir(1) * 2.4;
    gk.z = 0.3;
    gk._held = false;
    gk.holdT = 0;
    gk.holdAge = 0;
    match.giveBall(gk);
    let forcedHold = 0;
    let released = false;
    for (let i = 0; i < 180; i++) {
      window.__pitchEleven.step(dt, false);
      if (match.ball.owner === gk) forcedHold += 1;
      else {
        released = true;
        break;
      }
    }
    return {
      maxPossessionFrames: maxHold,
      gkHoldMaxFrames: gkHoldMax,
      forcedGkHoldFrames: forcedHold,
      forcedGkReleased: released,
      tackles: (match.stats?.[0]?.tackles || 0) + (match.stats?.[1]?.tackles || 0),
    };
  });

  await browser.close();
  const report = {
    title,
    models,
    live,
    touchline,
    hud: {
      plate: box(hud.plate),
      radar: box(hud.radar),
      badge: box(hud.badge),
      spec: box(hud.spec),
      callout: box(hud.callout),
      banner: box(hud.banner),
      corner: hud.corner,
      calloutHidden: hud.calloutHidden,
      jumboY: hud.jumboY,
      atmosphere: hud.atmosphere,
      timeLabels: hud.timeLabels,
    },
    broadcastHud: {
      badge: box(broadcastHud.badge),
      spec: box(broadcastHud.spec),
      jumboY: broadcastHud.jumboY,
      jumboBox: broadcastHud.jumboBox,
    },
    possession,
    errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V61' || title.corner !== 'V61' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V61') process.exitCode = 1;
  if (!(possession.maxPossessionFrames <= 240) || !(possession.gkHoldMaxFrames <= 150)) process.exitCode = 1;
  if (!possession.forcedGkReleased || !(possession.forcedGkHoldFrames <= 150)) process.exitCode = 1;
  if (!/V61/.test(title.setup || '') || !title.menu) process.exitCode = 1;
  if (!hud.atmosphere?.includes('day') || !hud.atmosphere?.includes('dusk') || !hud.atmosphere?.includes('night') || !hud.atmosphere?.includes('rain')) process.exitCode = 1;
  if (!(hud.timeLabels || []).includes('DUSK')) process.exitCode = 1;
  const jumboOnScreen = broadcastHud.jumboBox
    && broadcastHud.jumboBox.bottom > 0
    && broadcastHud.jumboBox.top < 720
    && broadcastHud.jumboY > 0
    && broadcastHud.jumboY < 720;
  if (jumboOnScreen && (overlaps(box(broadcastHud.spec), broadcastHud.jumboBox) || overlaps(box(broadcastHud.badge), broadcastHud.jumboBox))) process.exitCode = 1;
  if (title.badge !== 'CPU vs CPU' || title.badgeHidden) process.exitCode = 1;
  if (!models.welded || !models.skinned || models.bones < 16) process.exitCode = 1;
  if (!(models.triangles >= 800 && models.triangles <= 2400)) process.exitCode = 1;
  if (!models.hair || models.stacked || models.shortsSleeve || models.smoothTorso) process.exitCode = 1;
  if (!models.cpuVsCpu || models.humanHome || models.humanAway || models.difficulty !== 'top') process.exitCode = 1;
  if (!(live.moved > 0.4) && live.phase !== 'play') process.exitCode = 1;
  if (!(touchline.ballZ > 30) || !(touchline.ballY < touchline.plateTop - 18) || !(touchline.playerY < touchline.plateTop - 12)) process.exitCode = 1;
  if (!(touchline.camZ > 42) || !(touchline.camY < 21.2) || !(hud.plate?.height < 62) || !(hud.radar?.height < 80)) process.exitCode = 1;
  if (!(touchline.ballY > 280) || !(touchline.playerY > 260)) process.exitCode = 1;
  if (overlaps(box(hud.callout), box(hud.spec)) || overlaps(box(hud.callout), box(hud.badge))) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
