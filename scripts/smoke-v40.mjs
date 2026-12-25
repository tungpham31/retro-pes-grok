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

async function makeContext(browser, username) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript((name) => {
    localStorage.setItem('retro-pes-username', name);
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-difficulty', 'regular');
  }, username);
  return { page, errors };
}

async function boot(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));
}

function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
}

function box(rect) {
  return rect ? { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom } : null;
}

async function main() {
  await waitForServer(BASE);
  const launch = {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  };
  const hostBrowser = await chromium.launch(launch);
  const guestBrowser = await chromium.launch(launch);

  const host = await makeContext(hostBrowser, 'Steven');
  const guest = await makeContext(guestBrowser, 'Friend');
  await boot(host.page, BASE);

  const title = await host.page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    setup: document.querySelector('#screen-setup h2')?.textContent,
    onlineBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((btn) => /ONLINE MULTIPLAYER/.test(btn.textContent)),
  }));

  await host.page.evaluate(() => document.querySelector('#screen-title [data-action="online"]')?.click());
  await host.page.evaluate(() => document.querySelector('[data-action="online-create"]')?.click());
  await host.page.waitForFunction(() => window.__pitchEleven.online.debug().code, null, { timeout: 15000 });
  const created = await host.page.evaluate(() => window.__pitchEleven.online.debug());
  const code = created.code;
  const guestUrl = `${new URL(BASE).origin}/?room=${code}`;
  await boot(guest.page, guestUrl);
  await guest.page.waitForFunction(() => window.__pitchEleven.online.debug().role === 'guest', null, { timeout: 30000 });
  await host.page.waitForFunction(() => !!window.__pitchEleven.online.debug().room?.guest, null, { timeout: 30000 });

  await host.page.evaluate(() => document.getElementById('lobby-kickoff')?.click());
  await host.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await guest.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });

  await host.page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
  });
  await guest.page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.setCaptureMode(true);
  });

  await host.page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', bubbles: true }));
    window.__pitchEleven.step(1 / 30, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit1', key: '1', bubbles: true }));
  });
  const tactics = await host.page.evaluate(() => ({
    strategy: window.__pitchEleven.match.strategyOf(0),
    pill: document.getElementById('hud-home-strategy')?.textContent || '',
    hidden: document.getElementById('hud-home-strategy')?.classList.contains('hidden'),
  }));

  await host.page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2', bubbles: true }));
    window.__pitchEleven.step(1 / 30, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit2', key: '2', bubbles: true }));
  });
  const wing = await host.page.evaluate(() => window.__pitchEleven.match.strategyOf(0));

  await host.page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit3', key: '3', bubbles: true }));
    window.__pitchEleven.step(1 / 30, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit3', key: '3', bubbles: true }));
  });
  const allout = await host.page.evaluate(() => window.__pitchEleven.match.strategyOf(0));

  await host.page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.skipToPlay();
    const carrier = match.players.find((p) => p.team === 1 && p.role !== 'gk');
    match.giveBall(carrier);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit4', key: '4', bubbles: true }));
    window.__pitchEleven.step(1 / 30, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit4', key: '4', bubbles: true }));
  });
  const trap = await host.page.evaluate(() => ({
    t: window.__pitchEleven.match.offsideTrapT,
    banner: window.__pitchEleven.match.banner,
    callout: window.__pitchEleven.match.callout,
  }));

  await host.page.evaluate(() => {
    window.__pitchEleven.match.stageFirstTouch(true);
    window.__pitchEleven.step(1 / 30, true);
  });
  const knock = await host.page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const receiver = match.players.find((p) => p.team === 0 && p.slot === 9);
    return {
      owner: !!match.ball.owner,
      dist: receiver ? Math.hypot(match.ball.x - receiver.x, match.ball.z - receiver.z) : 0,
      banner: match.banner,
    };
  });

  await host.page.evaluate(() => {
    window.__pitchEleven.match.stageFirstTouch(false);
    window.__pitchEleven.step(1 / 30, true);
  });
  const cushion = await host.page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const receiver = match.players.find((p) => p.team === 0 && p.slot === 9);
    return {
      owner: match.ball.owner === receiver,
      dist: receiver ? Math.hypot(match.ball.x - receiver.x, match.ball.z - receiver.z) : 99,
      trapT: receiver?.trapT || 0,
      banner: match.banner,
    };
  });

  await host.page.evaluate(() => {
    window.__pitchEleven.match.stageDirectFreeKick(23.4);
    window.__pitchEleven.match.fkCurl = 0.72;
    window.__pitchEleven.step(1 / 30, true);
  });
  const curlAim = await host.page.evaluate(() => ({
    visible: !!window.__pitchEleven.match.world?.curlTrajectory?.visible,
    phase: window.__pitchEleven.match.phase,
    message: window.__pitchEleven.match.message,
    curl: window.__pitchEleven.match.fkCurl,
  }));

  const hudLayout = await host.page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.toggleStrategy('counter', 0);
    window.__pitchEleven.step(1 / 30, true);
    const grab = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    return {
      badge: grab('#hud-online-badge'),
      board: grab('.scoreboard'),
      clock: grab('.clock-block'),
      strategy: grab('#hud-home-strategy'),
      badgeText: document.getElementById('hud-online-badge')?.textContent || '',
    };
  });
  const overlaps = {
    badgeBoard: rectsOverlap(hudLayout.badge, hudLayout.board),
    badgeClock: rectsOverlap(hudLayout.badge, hudLayout.clock),
    strategyClock: rectsOverlap(hudLayout.strategy, hudLayout.clock),
    strategyBadge: rectsOverlap(hudLayout.strategy, hudLayout.badge),
    strategyBoard: rectsOverlap(hudLayout.strategy, hudLayout.board),
  };

  await host.page.evaluate(() => window.__pitchEleven.online.forceGoal());
  for (let i = 0; i < 12; i++) {
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
    await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
  }
  const goalFx = await host.page.evaluate(() => ({
    score: window.__pitchEleven.match.score.slice(),
    flash: window.__pitchEleven.match.cameraFlashT,
    wave: window.__pitchEleven.match.crowdWaveT,
    flashesVisible: !!window.__pitchEleven.match.world?.cameraFlashes?.visible,
  }));

  await host.page.evaluate(() => {
    window.__pitchEleven.match.stageFullTime();
    window.__pitchEleven.step(1 / 30, true);
  });
  for (let i = 0; i < 16; i++) {
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
    await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
    await sleep(40);
  }
  await host.page.waitForFunction(() => window.__pitchEleven.state.screen === 'full', null, { timeout: 8000 });
  await guest.page.evaluate(() => {
    if (window.__pitchEleven.match.phase !== 'fulltime') window.__pitchEleven.match.phase = 'fulltime';
    window.__pitchEleven.show('full');
  });
  await guest.page.waitForFunction(() => window.__pitchEleven.state.screen === 'full', null, { timeout: 8000 });

  await host.page.evaluate(() => document.querySelector('#screen-full [data-action="rematch"]')?.click());
  await host.page.waitForFunction(() => window.__pitchEleven.online.debug().room?.rematchReady?.host, null, { timeout: 8000 });
  const hostReady = await host.page.evaluate(() => ({
    host: document.getElementById('full-host-ready')?.textContent || '',
    guest: document.getElementById('full-guest-ready')?.textContent || '',
    room: window.__pitchEleven.online.debug().room?.rematchReady,
    code: window.__pitchEleven.online.debug().code,
  }));

  await guest.page.evaluate(() => document.querySelector('#screen-full [data-action="rematch"]')?.click());
  for (let i = 0; i < 20; i++) {
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
    await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
    await sleep(50);
  }
  await host.page.waitForFunction(() => window.__pitchEleven.online.debug().room?.phase === 'match' && window.__pitchEleven.online.debug().room?.kickoff, null, { timeout: 12000 });
  await guest.page.waitForFunction(() => window.__pitchEleven.online.debug().room?.phase === 'match' && window.__pitchEleven.online.debug().room?.kickoff, null, { timeout: 12000 });
  await host.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 20000 });
  await guest.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 20000 });
  const rematch = await host.page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    code: window.__pitchEleven.online.debug().code,
    phase: window.__pitchEleven.online.debug().room?.phase,
    kickoff: window.__pitchEleven.online.debug().room?.kickoff,
  }));
  const guestRematch = await guest.page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    code: window.__pitchEleven.online.debug().code,
    role: window.__pitchEleven.online.debug().role,
  }));

  await hostBrowser.close();
  await guestBrowser.close();
  const errors = [...host.errors, ...guest.errors];
  const report = {
    title, created, tactics, wing, allout, trap, knock, cushion, curlAim,
    hudLayout: {
      badge: box(hudLayout.badge),
      board: box(hudLayout.board),
      clock: box(hudLayout.clock),
      strategy: box(hudLayout.strategy),
      badgeText: hudLayout.badgeText,
    },
    overlaps, goalFx, hostReady, rematch, guestRematch, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V40' || title.corner !== 'V40' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V40' || !title.onlineBtn) process.exitCode = 1;
  if (!/V40/.test(title.setup || '')) process.exitCode = 1;
  if (tactics.strategy !== 'counter' || tactics.hidden || tactics.pill !== 'COUNTER') process.exitCode = 1;
  if (wing !== 'wing' || allout !== 'allout') process.exitCode = 1;
  if (!(trap.t > 2.2) || !/OFFSIDE TRAP/.test(`${trap.banner} ${trap.callout}`)) process.exitCode = 1;
  if (knock.owner || !(knock.dist > 1.05)) process.exitCode = 1;
  if (!cushion.owner || !(cushion.dist < 0.45) || !(cushion.trapT > 0)) process.exitCode = 1;
  if (!curlAim.visible || curlAim.message !== 'FREE KICK') process.exitCode = 1;
  if (overlaps.badgeBoard || overlaps.badgeClock || overlaps.strategyClock || overlaps.strategyBadge) process.exitCode = 1;
  if (!(goalFx.score[0] >= 1) || !(goalFx.flash > 0) || !(goalFx.wave > 0) || !goalFx.flashesVisible) process.exitCode = 1;
  if (!/HOST READY/.test(hostReady.host) || hostReady.code !== code) process.exitCode = 1;
  if (rematch.screen !== 'match' || rematch.code !== code || guestRematch.screen !== 'match' || guestRematch.code !== code) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
