import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v16-frames';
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
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__pitchEleven?.match, { timeout: 30000 });
  await page.evaluate(() => {
    document.getElementById('name-modal')?.classList.add('hidden');
  });
  const cdp = await page.target().createCDPSession();

  for (let i = 0; i < FRAMES; i++) {
    await page.evaluate((frame) => {
      const api = window.__pitchEleven;
      if (frame === 18) api.show('setup');
      if (frame === 32) {
        api.startMatch();
        api.setCaptureMode(true);
        api.match.skipToPlay();
        api.match.setWeather('rain');
        api.match.phase = 'play';
        const alves = api.match.players.find((p) => p.team === 0 && p.slot === 9);
        if (alves) {
          alves.stamina = 0.38;
          alves.x = -2.4;
          alves.z = -1.6;
        }
        const nunes = api.match.players.find((p) => p.team === 0 && p.slot === 6);
        if (nunes) nunes.yellow = true;
        api.match.ball.x = 0.4;
        api.match.ball.z = 0.2;
      }
      if (frame === 48) {
        api.match.paused = true;
        api.state.subsSlot = 9;
        api.state.subsBench = 4;
        api.openSubs('pause');
      }
      if (frame === 78) {
        api.confirmSub();
        api.match.paused = false;
        api.show('match');
      }
      if (frame === 108) api.match.stageFakeShot();
      if (frame === 128) api.setCameraMode('dynamic');
      if (frame === 146) {
        api.match.stageFullTime();
        api.show('full');
      }
      if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 30);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
  }

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    motm: document.getElementById('full-motm')?.textContent,
    subOut: document.getElementById('sub-out')?.textContent,
    weather: window.__pitchEleven.match.weather,
    camera: window.__pitchEleven.match.cameraMode,
    phase: window.__pitchEleven.match.phase,
    screen: window.__pitchEleven.state.screen,
  }));

  await browser.close();
  const elapsedMs = Date.now() - started;
  await writeFile(path.join(OUT_DIR, 'meta.json'), JSON.stringify({ errors, badge, elapsedMs }, null, 2));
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
