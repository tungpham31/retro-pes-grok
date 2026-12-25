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
  const context = page.context();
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
  return { context, page, errors };
}

async function boot(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));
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
  console.error('booting host');
  await boot(host.page, BASE);
  console.error('host ready');

  const title = await host.page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    onlineBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((btn) => /ONLINE MULTIPLAYER/.test(btn.textContent)),
  }));

  await host.page.evaluate(() => document.querySelector('#screen-title [data-action="online"]')?.click());
  await host.page.evaluate(() => document.querySelector('[data-action="online-create"]')?.click());
  console.error('creating room');
  await host.page.waitForFunction(() => window.__pitchEleven.online.debug().code, null, { timeout: 15000 });
  const created = await host.page.evaluate(() => window.__pitchEleven.online.debug());
  const invite = await host.page.evaluate(() => document.getElementById('lobby-url')?.textContent || '');
  const code = created.code;

  const guestUrl = `${new URL(BASE).origin}/?room=${code}`;
  console.error('guest joining', guestUrl);
  await boot(guest.page, guestUrl);
  await guest.page.waitForFunction(() => window.__pitchEleven.online.debug().role === 'guest', null, { timeout: 30000 });
  console.error('guest joined');
  await host.page.waitForFunction(() => !!window.__pitchEleven.online.debug().room?.guest, null, { timeout: 30000 });

  await guest.page.evaluate(() => {
    const btn = document.querySelector('[data-lobby="guest-next"]');
    btn?.click();
  });
  await sleep(250);
  await guest.page.evaluate(() => {
    const api = window.__pitchEleven;
    if (api.online.debug().room?.guest?.teamId !== 'ita') {
      document.querySelector('[data-lobby="guest-prev"]')?.click();
    }
  });
  await sleep(200);

  const lobby = await host.page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    code: document.getElementById('lobby-code')?.textContent,
    copy: document.getElementById('lobby-copy')?.textContent,
    host: document.getElementById('lobby-host-name')?.textContent,
    guest: document.getElementById('lobby-guest-name')?.textContent,
    badge: document.getElementById('lobby-badge')?.textContent,
    kickDisabled: document.getElementById('lobby-kickoff')?.disabled,
    url: document.getElementById('lobby-url')?.textContent,
    panelBottom: document.querySelector('.lobby-panel')?.getBoundingClientRect().bottom ?? 999,
  }));
  const guestLobby = await guest.page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    role: window.__pitchEleven.online.debug().role,
    guest: document.getElementById('lobby-guest-name')?.textContent,
    badge: document.getElementById('lobby-badge')?.textContent,
    transport: window.__pitchEleven.online.debug().transport,
  }));

  console.error('kicking off');
  await host.page.evaluate(() => document.getElementById('lobby-kickoff')?.click());
  await host.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  await guest.page.waitForFunction(() => window.__pitchEleven.state.screen === 'match', null, { timeout: 60000 });
  console.error('both in match');

  await host.page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
  });
  await guest.page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.setCaptureMode(true);
  });

  console.error('syncing inputs');
  for (let i = 0; i < 24; i++) {
    await guest.page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }));
      window.__pitchEleven.step(1 / 30, false);
    });
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, false));
    await sleep(40);
  }
  await guest.page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true }));
    window.__pitchEleven.step(1 / 30, false);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS', key: 's', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    window.__pitchEleven.step(1 / 30, false);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
  });
  for (let i = 0; i < 18; i++) {
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, false));
    await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, false));
    await sleep(40);
  }

  const hostLive = await host.page.evaluate(() => window.__pitchEleven.online.debug());
  const guestLive = await guest.page.evaluate(() => window.__pitchEleven.online.debug());
  const dx = Math.abs((hostLive.ball?.x || 0) - (guestLive.ball?.x || 0));
  const dz = Math.abs((hostLive.ball?.z || 0) - (guestLive.ball?.z || 0));
  const delta = Math.hypot(dx, dz);

  await host.page.evaluate(() => window.__pitchEleven.online.forceGoal());
  for (let i = 0; i < 12; i++) {
    await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, false));
    await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, false));
    await sleep(50);
  }
  await host.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
  await guest.page.evaluate(() => window.__pitchEleven.step(1 / 30, true));
  const hostGoal = await host.page.evaluate(() => ({
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
    hud: document.getElementById('hud-home-score')?.textContent,
    badge: document.getElementById('hud-online-badge')?.textContent,
    p1: !document.getElementById('hud-p1-tag')?.classList.contains('hidden'),
    p2: !document.getElementById('hud-p2-tag')?.classList.contains('hidden'),
  }));
  const guestGoal = await guest.page.evaluate(() => ({
    score: window.__pitchEleven.match.score.slice(),
    phase: window.__pitchEleven.match.phase,
    hud: document.getElementById('hud-home-score')?.textContent,
    badge: document.getElementById('hud-online-badge')?.textContent,
  }));

  const apiLeaderboard = await host.page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });
  const apiRooms = await host.page.evaluate(async () => {
    const res = await fetch('/api/mp/rooms/');
    return { ok: res.ok, status: res.status };
  });

  await hostBrowser.close();
  await guestBrowser.close();
  const errors = [...host.errors, ...guest.errors];
  const report = {
    title, created, invite, lobby, guestLobby, hostLive, guestLive, delta, hostGoal, guestGoal, apiLeaderboard, apiRooms, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V38' || title.corner !== 'V38' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V38' || !title.onlineBtn) process.exitCode = 1;
  if (!created.code || created.code.length !== 6) process.exitCode = 1;
  if (!invite.includes(`/?room=${created.code}`) && !invite.includes(`room=${created.code}`)) process.exitCode = 1;
  if (lobby.screen !== 'lobby' || lobby.host !== 'Steven' || lobby.guest !== 'Friend' || lobby.kickDisabled) process.exitCode = 1;
  if (!(lobby.panelBottom <= 716)) process.exitCode = 1;
  if (!/ONLINE/.test(lobby.badge || '') || !/ONLINE/.test(guestLobby.badge || '')) process.exitCode = 1;
  if (guestLobby.role !== 'guest' || guestLobby.screen !== 'lobby') process.exitCode = 1;
  if (hostLive.screen !== 'match' && hostGoal.phase == null) process.exitCode = 1;
  if (!(delta < 1.5)) process.exitCode = 1;
  if (hostGoal.score[0] < 1 || guestGoal.score[0] < 1) process.exitCode = 1;
  if (hostGoal.hud !== guestGoal.hud) process.exitCode = 1;
  if (!hostGoal.p1 || !hostGoal.p2) process.exitCode = 1;
  if (!apiLeaderboard.ok || !apiRooms.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
