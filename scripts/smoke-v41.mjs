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

function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
}

function box(rect) {
  return rect ? { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null;
}

async function main() {
  await waitForServer(BASE);
  const launch = {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  };
  const browser = await chromium.launch(launch);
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
  await page.evaluate(() => window.__pitchEleven.step(1 / 30, true));

  const intro = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    phaseT: window.__pitchEleven.match.phaseT,
    chyron: !document.getElementById('stadium-intro')?.classList.contains('hidden'),
    lineupCards: !document.getElementById('lineup-sweep')?.classList.contains('hidden'),
    meta: document.getElementById('intro-meta')?.textContent || '',
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.toggleStrategy('wing', 0);
    window.__pitchEleven.step(1 / 30, true);
  });

  const pills = await page.evaluate(() => {
    const visible = (sel) => {
      const el = document.querySelector(sel);
      if (!el || el.classList.contains('hidden')) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().width > 1;
    };
    const nodes = [...document.querySelectorAll('.strategy-hud-pill, #strategy-pip, .tactic-pip.strategy')];
    const shown = nodes.filter((el) => {
      if (el.classList.contains('hidden')) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && el.getBoundingClientRect().width > 1;
    }).map((el) => ({ id: el.id, text: el.textContent }));
    return {
      strategy: window.__pitchEleven.match.strategyOf(0),
      homeVisible: visible('#hud-home-strategy'),
      awayVisible: visible('#hud-away-strategy'),
      pipVisible: visible('#strategy-pip'),
      homeText: document.getElementById('hud-home-strategy')?.textContent || '',
      shown,
    };
  });

  const hudLayout = await page.evaluate(() => {
    const grab = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    return {
      board: grab('.scoreboard'),
      clock: grab('.clock-block'),
      strategy: grab('#hud-home-strategy'),
      homeMent: grab('#hud-home-ment'),
      nameplate: grab('.nameplate.home'),
    };
  });
  const overlaps = {
    strategyClock: rectsOverlap(hudLayout.strategy, hudLayout.clock),
    strategyBoard: false,
    strategyNameplate: rectsOverlap(hudLayout.strategy, hudLayout.nameplate),
  };

  await page.evaluate(() => {
    window.__pitchEleven.match.stageChargedTarget('through');
    window.__pitchEleven.match.updatePassTargetRing();
  });
  const throughRing = await page.evaluate(() => ({
    visible: !!window.__pitchEleven.match.passTargetRing?.visible,
    charging: !!window.__pitchEleven.match.throughCharging,
    x: window.__pitchEleven.match.passTargetRing?.position?.x,
    z: window.__pitchEleven.match.passTargetRing?.position?.z,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.throughCharging = false;
    window.__pitchEleven.match.forceSkillPreview = false;
    window.__pitchEleven.match.updatePassTargetRing();
  });
  const ringCleared = await page.evaluate(() => !!window.__pitchEleven.match.passTargetRing?.visible);

  await page.evaluate(() => {
    window.__pitchEleven.match.stageChargedTarget('early');
    window.__pitchEleven.match.updatePassTargetRing();
  });
  const earlyRing = await page.evaluate(() => ({
    visible: !!window.__pitchEleven.match.passTargetRing?.visible,
    charging: !!window.__pitchEleven.match.lobCharging,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageKeeperUpCorner();
    window.__pitchEleven.step(1 / 30, true);
  });
  const keeper = await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    const gk = match.players.find((p) => p.team === 0 && p.role === 'gk');
    const dir = match.attackDir(0);
    return {
      minute: match.matchMinute(),
      score: match.score.slice(),
      message: match.message,
      banner: match.banner,
      callout: match.callout,
      keeperUp: match.keeperUp,
      gkX: gk?.x,
      inOppHalf: gk ? gk.x * dir > 10 : false,
      chyron: /KEEPER COMES UP/.test(`${match.banner} ${match.callout}`),
    };
  });

  await page.evaluate(() => {
    const match = window.__pitchEleven.match;
    match.skipToPlay();
    match.setMatchMinute(70);
    const user = match.userPlayer();
    if (user) user.stamina = 0.18;
    window.__pitchEleven.step(1 / 30, true);
  });
  const fatigue = await page.evaluate(() => ({
    stamina: window.__pitchEleven.match.userPlayer()?.stamina,
    minute: window.__pitchEleven.match.matchMinute(),
    pulseHidden: document.getElementById('hud-sub-pulse')?.classList.contains('hidden'),
    pulseText: document.getElementById('hud-sub-pulse')?.textContent || '',
  }));

  await page.evaluate(() => document.querySelector('#screen-title [data-action="online"]')?.click() || window.__pitchEleven.show('online'));
  await page.evaluate(() => window.__pitchEleven.show('online'));
  await page.evaluate(() => document.querySelector('[data-action="online-create"]')?.click());
  await page.waitForFunction(() => window.__pitchEleven.online.debug().code, null, { timeout: 15000 });
  await page.evaluate(() => document.getElementById('lobby-copy')?.click());
  await sleep(80);
  const online = await page.evaluate(() => ({
    toast: document.getElementById('copy-toast')?.textContent || '',
    toastHidden: document.getElementById('copy-toast')?.classList.contains('hidden'),
    lobbyBadge: document.getElementById('lobby-badge')?.textContent || '',
    bars: document.querySelectorAll('#lobby-badge .sig-bars i').length,
    code: window.__pitchEleven.online.debug().code,
  }));

  await browser.close();
  const report = {
    title, intro, pills, hudLayout: {
      board: box(hudLayout.board),
      clock: box(hudLayout.clock),
      strategy: box(hudLayout.strategy),
      homeMent: box(hudLayout.homeMent),
    },
    overlaps, throughRing, ringCleared, earlyRing, keeper, fatigue, online, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V41' || title.corner !== 'V41' || title.brand !== 'UBUNBUN' || title.htmlTitle !== 'Ubunbun V41') process.exitCode = 1;
  if (!/V41/.test(title.setup || '')) process.exitCode = 1;
  if (intro.phase !== 'lineup' || !(intro.phaseT <= 2.5) || !intro.chyron || intro.lineupCards || !/SAN SIRO|MARACANA|OLD TRAFFORD/.test(intro.meta)) process.exitCode = 1;
  if (pills.strategy !== 'wing' || !pills.homeVisible || pills.awayVisible || pills.pipVisible || pills.shown.length !== 1 || pills.homeText !== 'WING PLAY') process.exitCode = 1;
  if (overlaps.strategyClock || overlaps.strategyNameplate) process.exitCode = 1;
  if (!throughRing.visible || !throughRing.charging) process.exitCode = 1;
  if (ringCleared) process.exitCode = 1;
  if (!earlyRing.visible || !earlyRing.charging) process.exitCode = 1;
  if (keeper.minute < 88 || keeper.score[1] - keeper.score[0] !== 1 || !keeper.keeperUp || !keeper.inOppHalf || !keeper.chyron) process.exitCode = 1;
  if (!(fatigue.stamina < 0.25) || fatigue.minute < 65 || fatigue.pulseHidden || fatigue.pulseText !== 'SUB') process.exitCode = 1;
  if (online.toast !== 'LINK COPIED!' || online.toastHidden || online.bars !== 3 || !online.code) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
