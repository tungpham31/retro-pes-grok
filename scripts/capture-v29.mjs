import { mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v29-frames';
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
    api.state.homeId = 'ita';
    api.state.awayId = 'fra';
    api.state.homeKitSide = 'home';
    api.state.awayKitSide = 'home';
    api.state.stadium = 'sansiro';
    api.state.weather = 'clear';
    api.state.timeOfDay = 'day';
    api.show('setup');
    api.match.render(1 / 15);
    document.getElementById('gamepad-toast')?.classList.add('hidden');
  });
  await sleep(80);
  const setupShot = path.join(ARTIFACTS, 'v29_away_kits_setup.jpg');
  await page.screenshot({ path: setupShot, type: 'jpeg', quality: 86 });
  stills.setup = setupShot;

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      const tap = (code) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: code, key: code, bubbles: true }));
        api.step(1 / 60, true);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: code, key: code, bubbles: true }));
      };
      if (frame <= 18) {
        api.show('setup');
        api.match.render(1 / 15);
        return;
      }
      if (frame === 19) {
        api.state.homeId = 'ita';
        api.state.awayId = 'fra';
        api.state.homeKitSide = 'home';
        api.state.awayKitSide = 'home';
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 22) api.match.finishLineup();
      if (frame === 24) api.match.skipToPlay();
      if (frame === 28) api.match.stageKeeperHold();
      if (frame === 46) tap('KeyQ');
      if (frame === 58) {
        api.match.skipToPlay();
        api.match.stageDirectFreeKick(23);
        api.match.fkCurl = 0.62;
      }
      if (frame === 70) tap('Tab');
      if (frame === 82) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
        api.step(1 / 60, true);
      }
      if (frame === 90) {
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
        api.step(1 / 60, true);
      }
      if (frame === 112) {
        api.match.skipToPlay();
        api.match.stagePenalty();
        api.match.setPieceT = 0.55;
      }
      if (frame === 122) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', bubbles: true }));
        api.step(1 / 60, true);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
        api.step(1 / 60, true);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
      }
      if (api.state.screen === 'setup') {
        api.match.render(1 / 15);
      } else if (frame >= 28 && frame <= 54) {
        api.step(1 / 60, true);
        const gk = api.match.players.find((p) => p.team === 0 && p.role === 'gk');
        if (gk) {
          api.match.camera.position.set(gk.x + 7.2, 5.4, 15.2);
          api.match.camera.lookAt(gk.x + 3.4, 1.05, gk.z);
          api.match.renderer.render(api.match.scene, api.match.camera);
        }
      } else if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 15);
        api.step(1 / 60, true);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    if (i === 76) stills.taker = file;
    if (i === 130) stills.panenka = file;
  }

  if (stills.taker) await copyFile(stills.taker, path.join(ARTIFACTS, 'v29_set_piece_taker.jpg'));
  if (stills.panenka) await copyFile(stills.panenka, path.join(ARTIFACTS, 'v29_panenka_penalty.jpg'));

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    screen: window.__pitchEleven.state.screen,
    phase: window.__pitchEleven.match.phase,
    callout: window.__pitchEleven.match.callout,
    panenka: !!window.__pitchEleven.match.panenkaLive,
    awayKit: window.__pitchEleven.match.config?.awayKit?.shirt,
    homeKit: window.__pitchEleven.match.config?.homeKit?.shirt,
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
