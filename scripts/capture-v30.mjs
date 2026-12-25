import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v30-frames';
const ARTIFACTS = process.env.ARTIFACT_DIR || '/opt/cursor/artifacts';
const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 168;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server is still coming up.
    }
    await sleep(250);
  }
  throw new Error(`Server not ready at ${url}`);
}

async function main() {
  const started = Date.now();
  await waitForServer(BASE);
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(ARTIFACTS, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${WIDTH},${HEIGHT}`,
    ],
  });

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('retro-pes-username', 'Capture');
    localStorage.removeItem('ubunbun-league');
    localStorage.setItem('ubunbun-commentary', '1');
    localStorage.setItem('ubunbun-match-record', JSON.stringify({
      w: 5, d: 2, l: 1, gf: 14, ga: 6, trophies: 3, streak: 4, streakKind: 'W',
    }));
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  const cdp = await page.target().createCDPSession();
  const stills = {};

  await page.evaluate(() => {
    const api = window.__pitchEleven;
    api.state.homeId = 'bra';
    api.state.awayId = 'ita';
    api.state.homeKitSide = 'home';
    api.state.awayKitSide = 'away';
    api.state.stadium = 'sansiro';
    api.state.weather = 'clear';
    api.state.timeOfDay = 'evening';
    api.show('setup');
    api.match.render(1 / 15);
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await sleep(80);

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      if (frame <= 18) {
        api.state.timeOfDay = 'evening';
        api.show('setup');
        api.match.render(1 / 15);
        return;
      }
      if (frame === 19) {
        api.state.homeId = 'bra';
        api.state.awayId = 'ita';
        api.state.timeOfDay = 'evening';
        api.state.weather = 'clear';
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 22) api.match.finishLineup();
      if (frame === 24) api.match.skipToPlay();
      if (frame === 28) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.stageShielding();
        api.match.time = 11.35;
      }
      if (frame >= 28 && frame <= 92) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        const carrier = api.match.ball.owner;
        const presser = api.match.players.find((p) => p.team === 1 && p.role === 'def')
          || api.match.players.find((p) => p.team === 1 && p.role !== 'gk');
        if (carrier) {
          carrier.close = true;
          carrier.vx = 0;
          carrier.vz = 0;
          carrier.x = 2.4;
          carrier.z = 1.1;
        }
        if (presser && carrier) {
          presser.x = carrier.x + 1.28;
          presser.z = carrier.z + 0.08;
          presser.vx = 0;
          presser.vz = 0;
        }
        api.step(1 / 60, true);
        api.step(1 / 60, true);
        if (carrier) {
          carrier.close = true;
          api.match.camera.position.set(carrier.x - 6.1, 5.05, 11.8);
          api.match.camera.lookAt(carrier.x + 0.85, 1.22, carrier.z - 0.35);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
        return;
      }
      if (frame === 93) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c', bubbles: true }));
        api.match.stageTrophyCeremony('BRAZIL');
      }
      if (api.match.phase === 'trophy') {
        api.step(1 / 60, true);
        api.match.camera.position.set(0.1, 3.55, 8.8);
        api.match.camera.lookAt(0, 1.85, 0.05);
        api.match.renderer.render(api.match.scene, api.match.camera);
        return;
      }
      if (api.state.screen === 'setup') {
        api.match.render(1 / 15);
      } else {
        api.step(1 / 60, true);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 36) stills.shield = file;
    if (i === 118) stills.trophy = file;
  }

  if (stills.shield) await copyFile(stills.shield, path.join(ARTIFACTS, 'v30_evening_shielding.jpg'));
  if (stills.trophy) await copyFile(stills.trophy, path.join(ARTIFACTS, 'v30_trophy_ceremony.jpg'));

  await page.evaluate(() => {
    window.__pitchEleven.show('leaderboard');
  });
  await sleep(280);
  const boardShot = path.join(ARTIFACTS, 'v30_leaderboard_record.jpg');
  await page.screenshot({ path: boardShot, type: 'jpeg', quality: 86 });
  stills.leaderboard = boardShot;

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    timeOfDay: window.__pitchEleven.match.timeOfDay,
    trophy: !!window.__pitchEleven.match.trophyCeremony,
    record: document.getElementById('leaderboard-record')?.textContent || '',
  }));

  await browser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ errors, badge, elapsedMs, stills }, null, 2));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ frames: FRAMES, badge, errors, elapsedMs }, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
