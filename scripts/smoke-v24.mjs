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
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('name-modal')?.classList.add('hidden'));

  const title = await page.evaluate(() => ({
    brand: document.querySelector('.game-title')?.textContent,
    ver: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    htmlTitle: document.title,
    musicBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'toggle-music'),
    sfxBtn: [...document.querySelectorAll('#screen-title .menu-btn')].some((b) => b.dataset.action === 'toggle-sfx'),
    titleBox: document.querySelector('#screen-title .title-wrap')?.getBoundingClientRect(),
  }));

  await page.evaluate(() => window.__pitchEleven.show('setup'));
  await sleep(80);
  const setup = await page.evaluate(() => {
    const panel = document.querySelector('#screen-setup .panel')?.getBoundingClientRect();
    const canvas = document.getElementById('setup-formation-pitch');
    return {
      title: document.querySelector('#screen-setup h2')?.textContent,
      canvas: !!canvas,
      labels: canvas ? canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v > 0) : false,
      panel,
      clipped: !!(panel && (panel.bottom > 722 || panel.top < -2 || panel.height > 720)),
      actionsBottom: document.querySelector('#screen-setup .panel-actions')?.getBoundingClientRect().bottom,
    };
  });

  const formations = [];
  for (const id of ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1']) {
    await page.evaluate((form) => {
      document.querySelector(`#form-row [data-form="${form}"]`)?.click();
    }, id);
    await sleep(240);
    formations.push(await page.evaluate((form) => ({
      form,
      selected: window.__pitchEleven.state.formation,
      canvas: !!document.getElementById('setup-formation-pitch'),
    }), id));
  }

  await page.evaluate(() => window.__pitchEleven.controls.open('setup'));
  await sleep(80);
  const controls = await page.evaluate(() => document.querySelector('#controls-modal h2')?.textContent);
  await page.evaluate(() => window.__pitchEleven.controls.close());

  await page.evaluate(() => window.__pitchEleven.show('leaderboard'));
  await sleep(200);
  const leaderboard = await page.evaluate(() => document.querySelector('#screen-leaderboard h2')?.textContent);

  await page.evaluate(() => {
    window.__pitchEleven.state.homeId = 'cro';
    window.__pitchEleven.state.awayId = 'cmr';
    window.__pitchEleven.startMatch();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.skipToPlay();
  });
  for (let i = 0; i < 8; i++) await page.evaluate(() => window.__pitchEleven.step(1 / 60, true));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageBicycleKick();
    window.__pitchEleven.step(1 / 60, true);
  });
  const bicycle = await page.evaluate(() => {
    const p = window.__pitchEleven.match.players.find((pl) => pl.team === 0 && pl.slot === 9);
    const boots = [];
    p?.mesh?.traverse((obj) => {
      if (obj.name === 'BootL' || obj.name === 'BootR') {
        boots.push({
          name: obj.name,
          sx: obj.scale.x,
          sy: obj.scale.y,
          sz: obj.scale.z,
          parent: obj.parent?.name || '',
        });
      }
    });
    const banner = document.getElementById('banner');
    const callout = document.getElementById('callout');
    return {
      banner: window.__pitchEleven.match.banner,
      callout: window.__pitchEleven.match.callout,
      bannerText: banner?.textContent,
      calloutHidden: callout?.classList.contains('hidden') !== false,
      stacked: (banner?.textContent || '').includes('BICYCLE') && !(callout?.classList.contains('hidden')) && /BICYCLE/.test(callout?.textContent || ''),
      t: p?.bicycleT,
      boots,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageDivingHeader();
    window.__pitchEleven.step(1 / 60, true);
  });
  const dive = await page.evaluate(() => ({
    banner: window.__pitchEleven.match.banner,
    callout: window.__pitchEleven.match.callout,
    t: window.__pitchEleven.match.players.find((p) => p.team === 0 && p.slot === 9)?.diveHeaderT,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.stageAdvantage(false);
    window.__pitchEleven.step(1 / 60, true);
  });
  const advantage = await page.evaluate(() => {
    const badge = document.getElementById('advantage-badge');
    const board = document.querySelector('.scoreboard');
    const badgeBox = badge?.getBoundingClientRect();
    const boardBox = board?.getBoundingClientRect();
    return {
      phase: window.__pitchEleven.match.phase,
      active: !!window.__pitchEleven.match.advantage,
      badge: badge?.classList.contains('hidden') === false,
      text: badge?.textContent,
      belowBoard: !!(badgeBox && boardBox && badgeBox.top >= boardBox.bottom - 2),
      ownerTeam: window.__pitchEleven.match.ball.owner?.team,
    };
  });

  await page.evaluate(() => {
    window.__pitchEleven.match.stageAdvantage(true);
    window.__pitchEleven.step(1 / 60, true);
  });
  const pullback = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    pending: !!window.__pitchEleven.match.pendingFoul,
    yellow: !!window.__pitchEleven.match.yellowCard,
    advantage: !!window.__pitchEleven.match.advantage,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.match.skipToPlay();
    window.__pitchEleven.match.stageYellowCard(1, 2);
    window.__pitchEleven.step(1 / 60, true);
  });
  const card = await page.evaluate(() => ({
    phase: window.__pitchEleven.match.phase,
    yellow: !!window.__pitchEleven.match.yellowCard,
  }));

  await page.evaluate(() => window.__pitchEleven.show('pause'));
  await sleep(60);
  const pause = await page.evaluate(() => ({
    title: document.querySelector('#screen-pause h2')?.textContent,
    music: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-music'),
    sfx: [...document.querySelectorAll('#screen-pause .menu-btn')].some((b) => b.dataset.action === 'toggle-sfx'),
    canvas: !!document.getElementById('pause-formation-pitch'),
    panel: document.querySelector('#screen-pause .pause-panel')?.getBoundingClientRect(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.openSubs('pause');
  });
  await sleep(60);
  const subs = await page.evaluate(() => ({
    title: document.querySelector('#screen-subs h2')?.textContent,
    canvas: !!document.getElementById('subs-formation-pitch'),
    panel: document.querySelector('#screen-subs .panel')?.getBoundingClientRect(),
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startLeague('cro');
  });
  await sleep(80);
  const league = await page.evaluate(() => ({
    screen: window.__pitchEleven.state.screen,
    rows: document.querySelectorAll('#league-table .league-row').length,
  }));

  await page.evaluate(() => {
    window.__pitchEleven.startCup('jpn', 'clear');
  });
  const cup = await page.evaluate(() => window.__pitchEleven.state.screen);

  await page.evaluate(() => {
    window.__pitchEleven.state.cup = null;
    window.__pitchEleven.startShootout();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup?.();
    window.__pitchEleven.match.skipToPlay?.();
  });
  const shootout = await page.evaluate(() => !!window.__pitchEleven.match.shootout?.active);

  await page.evaluate(() => {
    window.__pitchEleven.startTraining();
    window.__pitchEleven.setCaptureMode(true);
  });
  const training = await page.evaluate(() => !!window.__pitchEleven.match.training);

  await page.evaluate(() => {
    window.__pitchEleven.startVersus();
    window.__pitchEleven.setCaptureMode(true);
    window.__pitchEleven.match.finishLineup();
    window.__pitchEleven.match.stageVersusPlay();
  });
  const versus = await page.evaluate(() => !!window.__pitchEleven.match.versus);

  const audio = await page.evaluate(() => {
    window.__pitchEleven.show('title');
    return {
      music: window.__pitchEleven.state.screen,
      sfxOn: true,
    };
  });

  const apiLeaderboard = await page.evaluate(async () => {
    const res = await fetch('/api/leaderboard');
    return { ok: res.ok, status: res.status };
  });

  await browser.close();
  const report = {
    title, setup, formations, controls, leaderboard, bicycle, dive, advantage, pullback, card, pause, subs, league, cup, shootout, training, versus, audio, apiLeaderboard, errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  if (title.ver !== 'V24' || title.corner !== 'V24' || title.brand !== 'UBUNBUN' || !title.musicBtn || !title.sfxBtn) process.exitCode = 1;
  if (title.titleBox && title.titleBox.bottom > 720) process.exitCode = 1;
  if (!setup.canvas || setup.clipped || !(setup.actionsBottom <= 720)) process.exitCode = 1;
  if (formations.some((f) => f.selected !== f.form)) process.exitCode = 1;
  if (bicycle.banner !== 'BICYCLE KICK' || bicycle.callout || bicycle.stacked || !(bicycle.t > 0)) process.exitCode = 1;
  if (bicycle.boots.length < 2 || bicycle.boots.some((b) => b.sx !== 1 || b.sy !== 1 || b.sz !== 1)) process.exitCode = 1;
  if (dive.banner !== 'DIVING HEADER' || dive.callout || !(dive.t > 0)) process.exitCode = 1;
  if (advantage.phase !== 'play' || !advantage.active || !advantage.badge || !advantage.belowBoard) process.exitCode = 1;
  if (pullback.phase !== 'foul' || !pullback.pending || pullback.advantage) process.exitCode = 1;
  if (card.phase !== 'foul' || !card.yellow) process.exitCode = 1;
  if (!pause.music || !pause.sfx || !pause.canvas || (pause.panel && pause.panel.height > 720)) process.exitCode = 1;
  if (!subs.canvas || (subs.panel && subs.panel.height > 720)) process.exitCode = 1;
  if (league.screen !== 'league' || league.rows < 5) process.exitCode = 1;
  if (cup !== 'cup' || !shootout || !training || !versus) process.exitCode = 1;
  if (!apiLeaderboard.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
