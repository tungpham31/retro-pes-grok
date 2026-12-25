import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.CAPTURE_URL || 'http://127.0.0.1:4173/play/';
const OUT_DIR = process.env.CAPTURE_DIR || '/tmp/v18-frames';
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
      if (frame === 8) {
        api.state.timeOfDay = 'night';
        api.startMatch();
        api.setCaptureMode(true);
      }
      if (frame === 28) api.match.finishLineup();
      if (frame === 34) api.match.skipToPlay();
      if (frame >= 34 && frame < 38) {
        api.match.camPos.set(0, 13.6, 27.4);
        api.match.look.set(-6, 4.2, -18);
        api.match.camera.position.copy(api.match.camPos);
        api.match.camera.lookAt(api.match.look);
      }
      if (frame === 38) api.match.stageNightBreakaway();
      if (frame === 54 && api.match.phase === 'play') {
        api.match.ball.x = 53.15;
        api.match.ball.y = 0.92;
        api.match.ball.z = 0.35;
        api.match.ball.vx = 14.5;
        api.match.ball.vy = 0.4;
        api.match.ball.vz = 0.1;
        api.match.awardGoal(0);
        api.match.callout = '';
        api.match.calloutT = 0;
        api.match.banner = 'GOAL';
      }
      if (frame === 86 && api.match.phase === 'goal') api.match.startInstantReplay();
      if (frame === 148 && api.match.phase === 'replay') api.match.finishReplay();
      if (api.match.mode === 'match' && api.state.screen === 'match') {
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, false);
        api.step(1 / 60, true);
      } else {
        api.match.render(1 / 15);
      }
      if (frame >= 34 && frame < 38) {
        api.match.camPos.set(0, 13.6, 27.4);
        api.match.look.set(-6, 4.2, -18);
        api.match.camera.position.copy(api.match.camPos);
        api.match.camera.lookAt(api.match.look);
        api.match.renderer.render(api.match.scene, api.match.camera);
      }
      if (api.match.phase === 'goal') {
        api.match.camPos.set(58.6, 3.15, 5.4);
        api.match.look.set(53.1, 1.22, 0.15);
        api.match.camera.position.copy(api.match.camPos);
        api.match.camera.lookAt(api.match.look);
        api.match.renderer.render(api.match.scene, api.match.camera);
      }
    }, i);

    const file = path.join(OUT_DIR, `frame_${String(i).padStart(4, '0')}.jpg`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 74 });
    await writeFile(file, Buffer.from(shot.data, 'base64'));
  }

  const badge = await page.evaluate(() => ({
    title: document.querySelector('.title-ver')?.textContent,
    corner: document.getElementById('build-ver')?.textContent,
    brand: document.querySelector('.game-title')?.textContent,
    phase: window.__pitchEleven.match.phase,
    screen: window.__pitchEleven.state.screen,
    night: window.__pitchEleven.match.timeOfDay,
    scoreboard: !!window.__pitchEleven.match.world?.scoreboard,
    replay: document.getElementById('replay-label')?.classList.contains('hidden') === false,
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
